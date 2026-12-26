import re
from dataclasses import dataclass
from difflib import SequenceMatcher
from typing import Any, Optional
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.schemas import StudentMatchCandidate, StudentMatchingResult
from app.services import mock_store

WEEKDAY_ALIASES = {
    "mon": "mon",
    "monday": "mon",
    "tue": "tue",
    "tues": "tue",
    "tuesday": "tue",
    "wed": "wed",
    "wednesday": "wed",
    "thu": "thu",
    "thur": "thu",
    "thurs": "thu",
    "thursday": "thu",
    "fri": "fri",
    "friday": "fri",
    "sat": "sat",
    "saturday": "sat",
    "sun": "sun",
    "sunday": "sun",
}

SPELLING_SIMILARITY_THRESHOLD = 0.78


@dataclass(frozen=True)
class RegisteredStudentRecord:
    id: str
    student_code: str
    student_name: str
    class_level: str
    batch_id: str
    batch_name: str
    class_days: str
    is_active: bool = True


def normalize_whitespace(value: Optional[str]) -> str:
    return re.sub(r"\s+", " ", (value or "").strip())


def normalize_name(value: Optional[str]) -> str:
    return normalize_whitespace(value).lower()


def normalize_class(value: Optional[str]) -> str:
    cleaned = normalize_name(value).replace("class", "").strip()
    if cleaned in {"11", "11th", "xi"}:
        return "11th"
    if cleaned in {"12", "12th", "xii"}:
        return "12th"
    return cleaned


def normalize_batch(value: Optional[str]) -> str:
    cleaned = normalize_name(value)
    return re.sub(r"\s+", "", cleaned)


def normalize_days(value: Optional[str | list[str]]) -> set[str]:
    if not value:
        return set()
    if isinstance(value, list):
        raw_tokens = value
    else:
        normalized_sep = re.sub(r"[–—-]", " to ", str(value))
        raw_tokens = re.split(r"[,/&|\s]+", normalized_sep)

    days: set[str] = set()
    for token in raw_tokens:
        key = token.strip().lower()
        if key in WEEKDAY_ALIASES:
            days.add(WEEKDAY_ALIASES[key])
    return days


def _name_similarity(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    full_ratio = SequenceMatcher(None, a, b).ratio()
    a_parts = a.split()
    b_parts = b.split()
    # Guard against matching completely unrelated surnames when first names differ too much
    if len(a_parts) >= 2 and len(b_parts) >= 2:
        first_ratio = SequenceMatcher(None, a_parts[0], b_parts[0]).ratio()
        last_ratio = SequenceMatcher(None, a_parts[-1], b_parts[-1]).ratio()
        if first_ratio >= 0.72 and last_ratio >= 0.72:
            return max(full_ratio, (first_ratio + last_ratio) / 2.0)
        if first_ratio < 0.65 or last_ratio < 0.60:
            return min(full_ratio, 0.65)
    return full_ratio


def fetch_active_students_from_supabase(
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> list[RegisteredStudentRecord]:
    """
    Query registered active students and their batch metadata from the Supabase `students` table,
    strictly scoped to the owning teacher (`owner_id`).
    """
    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()

    if client is not None and not settings.use_mock_data:
        if not owner_id:
            return []
        res = (
            client.table("students")
            .select("id, owner_id, student_code, student_name, class, class_days, batch_id, is_active")
            .eq("owner_id", owner_id)
            .eq("is_active", True)
            .execute()
        )
        rows = getattr(res, "data", None) or []
        batch_rows = (
            getattr(
                client.table("batches")
                .select("id, batch_name, class, days")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        batches_by_id = {str(b["id"]): b for b in batch_rows}
        records: list[RegisteredStudentRecord] = []
        for row in rows:
            batch_info: dict[str, Any] = batches_by_id.get(str(row.get("batch_id") or "")) or {}
            days_val = batch_info.get("days") or []
            days_str = str(row.get("class_days") or (", ".join(days_val) if isinstance(days_val, list) else str(days_val or "")))
            records.append(
                RegisteredStudentRecord(
                    id=str(row["id"]),
                    student_code=str(row.get("student_code") or ""),
                    student_name=str(row.get("student_name") or ""),
                    class_level=str(row.get("class") or "11th"),
                    batch_id=str(row.get("batch_id") or ""),
                    batch_name=str(batch_info.get("batch_name") or "Unassigned"),
                    class_days=days_str,
                    is_active=bool(row.get("is_active", True)),
                )
            )
        return records

    records = []
    for stu in mock_store.STUDENTS:
        if stu.get("status") != "active":
            continue
        if owner_id is not None and stu.get("owner_id") != owner_id:
            continue
        batch = mock_store.BATCHES.get(stu["batch_id"], {})
        records.append(
            RegisteredStudentRecord(
                id=stu["id"],
                student_code=stu["student_id"],
                student_name=stu["full_name"],
                class_level=stu["class_level"],
                batch_id=stu["batch_id"],
                batch_name=batch.get("name", "Unassigned"),
                class_days=stu.get("class_days", ""),
                is_active=True,
            )
        )
    return records


def match_student_records(
    *,
    student_name: Optional[str],
    class_level: Optional[str],
    batch_name: Optional[str],
    class_days: Optional[str | list[str]],
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
    students_catalog: Optional[list[RegisteredStudentRecord]] = None,
) -> StudentMatchingResult:
    """
    Deterministic multi-signal student matching scoped strictly to `owner_id`:
    1. Exact student name
    2. Normalized student name (whitespace/case) + careful spelling variation
    3. Class match
    4. Batch match
    5. Class days match

    Never auto-creates new students, never leaks another teacher's student list,
    and never trusts AI confidence alone.
    """
    catalog = [
        s
        for s in (
            students_catalog
            if students_catalog is not None
            else fetch_active_students_from_supabase(owner_id=owner_id, access_token=access_token)
        )
        if s.is_active
    ]

    raw_name = normalize_whitespace(student_name)
    norm_name = normalize_name(student_name)
    norm_class = normalize_class(class_level)
    norm_batch = normalize_batch(batch_name)
    ext_days = normalize_days(class_days)

    scored_entries: list[dict[str, Any]] = []

    for stu in catalog:
        stu_raw_name = normalize_whitespace(stu.student_name)
        stu_norm_name = normalize_name(stu.student_name)
        stu_norm_class = normalize_class(stu.class_level)
        stu_norm_batch = normalize_batch(stu.batch_name)
        stu_days = normalize_days(stu.class_days)

        reasons: list[str] = []
        mismatches: list[str] = []
        score = 0
        name_tier = "none"  # exact | normalized | spelling | none

        # Priority 1 & 2: Name matching
        if norm_name:
            if raw_name == stu_raw_name:
                name_tier = "exact"
                score += 100
                reasons.append("Exact student name match")
            elif norm_name == stu_norm_name:
                name_tier = "normalized"
                score += 90
                reasons.append("Normalized student name match (case/spacing)")
            else:
                similarity = _name_similarity(norm_name, stu_norm_name)
                if similarity >= SPELLING_SIMILARITY_THRESHOLD:
                    name_tier = "spelling"
                    score += int(round(similarity * 70))
                    reasons.append(f"Minor spelling variation ({round(similarity * 100)}% similarity)")

            # Do not treat completely unrelated names as matches just because class/batch match
            if name_tier == "none":
                continue

        # Priority 3: Class match
        if norm_class:
            if norm_class == stu_norm_class:
                score += 20
                reasons.append("Class match")
            else:
                score -= 10
                mismatches.append(
                    f"Class mismatch: extracted '{class_level}' vs registered '{stu.class_level}'."
                )

        # Priority 4: Batch match
        if norm_batch:
            if norm_batch == stu_norm_batch:
                score += 18
                reasons.append("Batch match")
            else:
                score -= 8
                mismatches.append(
                    f"Batch mismatch: extracted '{batch_name}' vs registered '{stu.batch_name}'."
                )

        # Priority 5: Class days match
        if ext_days and stu_days:
            if ext_days == stu_days:
                score += 12
                reasons.append("Class days match")
            elif ext_days & stu_days:
                score += 4
                reasons.append("Partial class days overlap")
                mismatches.append(
                    f"Class days differ: extracted '{class_days}' vs registered '{stu.class_days}'."
                )
            else:
                score -= 5
                mismatches.append(
                    f"Class days mismatch: extracted '{class_days}' vs registered '{stu.class_days}'."
                )

        # If student_name was missing/unreadable, require both class & batch match to suggest
        if not norm_name and not (
            norm_class == stu_norm_class and norm_batch and norm_batch == stu_norm_batch
        ):
            continue

        scored_entries.append(
            {
                "student": stu,
                "name_tier": name_tier,
                "score": max(0, score),
                "reasons": reasons,
                "mismatches": mismatches,
            }
        )

    scored_entries.sort(key=lambda e: e["score"], reverse=True)

    if not scored_entries:
        return StudentMatchingResult(
            match_status="no_match",
            requires_manual_selection=True,
            warnings=[
                "No matching registered student found in the database. Select a registered student manually (new students are never created automatically)."
            ],
            candidates=[],
        )

    # Determine deterministic confidence & ambiguity status
    warnings: list[str] = []
    exact_or_norm = [e for e in scored_entries if e["name_tier"] in {"exact", "normalized"}]

    if len(scored_entries) > 1 and (len(exact_or_norm) > 1 or not norm_name or scored_entries[0]["score"] - scored_entries[1]["score"] <= 15):
        match_status = "ambiguous_match"
        requires_manual = True
        warnings.append(
            f"Ambiguous match: {len(scored_entries)} registered students share similar details. Please select the correct student manually."
        )
    elif len(scored_entries) == 1:
        top = scored_entries[0]
        if top["name_tier"] in {"exact", "normalized"} and not top["mismatches"]:
            match_status = "high_confidence"
            requires_manual = False
        else:
            match_status = "possible_match"
            requires_manual = True
            if top["name_tier"] == "spelling":
                warnings.append(
                    f"Possible match via minor spelling variation ('{raw_name}' vs '{top['student'].student_name}'). Confirm before posting."
                )
    else:
        # Clear score separation with top candidate exact/normalized and no mismatches
        top = scored_entries[0]
        if top["name_tier"] in {"exact", "normalized"} and not top["mismatches"]:
            match_status = "high_confidence"
            requires_manual = False
        else:
            match_status = "possible_match"
            requires_manual = True

    for entry in scored_entries:
        for mismatch_msg in entry["mismatches"]:
            tagged = f"[{entry['student'].student_code}] {mismatch_msg}"
            if tagged not in warnings:
                warnings.append(tagged)

    candidates = [
        StudentMatchCandidate(
            student_id=e["student"].id,
            roll_no=e["student"].student_code,
            full_name=e["student"].student_name,
            class_level=e["student"].class_level,
            batch_id=e["student"].batch_id,
            batch_name=e["student"].batch_name,
            class_days=e["student"].class_days,
            match_score=e["score"],
            reasons=e["reasons"],
            mismatch_warnings=e["mismatches"],
        )
        for e in scored_entries
    ]

    return StudentMatchingResult(
        match_status=match_status,
        requires_manual_selection=requires_manual,
        warnings=warnings,
        candidates=candidates,
    )

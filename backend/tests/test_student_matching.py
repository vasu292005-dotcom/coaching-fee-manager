import unittest
from app.services.student_matching_service import (
    RegisteredStudentRecord,
    match_student_records,
)

SAMPLE_CATALOG = [
    RegisteredStudentRecord(
        id="stu-103",
        student_code="ASA-11-003",
        student_name="Kabir Verma",
        class_level="11th",
        batch_id="batch-11a",
        batch_name="Batch 11A",
        class_days="Monday, Wednesday, Friday",
    ),
    RegisteredStudentRecord(
        id="stu-101",
        student_code="ASA-11-001",
        student_name="Aarav Sharma",
        class_level="11th",
        batch_id="batch-11a",
        batch_name="Batch 11A",
        class_days="Monday, Wednesday, Friday",
    ),
    RegisteredStudentRecord(
        id="stu-201",
        student_code="ASA-12-001",
        student_name="Aarav Sharma",
        class_level="12th",
        batch_id="batch-12a",
        batch_name="Batch 12A",
        class_days="Monday, Wednesday, Friday",
    ),
    RegisteredStudentRecord(
        id="stu-104",
        student_code="ASA-11-004",
        student_name="Ishita Sengupta",
        class_level="11th",
        batch_id="batch-11b",
        batch_name="Batch 11B",
        class_days="Tuesday, Thursday, Saturday",
    ),
]


class StudentMatchingTests(unittest.TestCase):
    def test_1_exact_name_match(self) -> None:
        result = match_student_records(
            student_name="Kabir Verma",
            class_level="11th",
            batch_name="Batch 11A",
            class_days="Monday, Wednesday, Friday",
            students_catalog=SAMPLE_CATALOG,
        )
        self.assertEqual(result.match_status, "high_confidence")
        self.assertFalse(result.requires_manual_selection)
        self.assertEqual(len(result.candidates), 1)
        self.assertEqual(result.candidates[0].student_id, "stu-103")
        self.assertIn("Exact student name match", result.candidates[0].reasons)
        self.assertEqual(result.candidates[0].mismatch_warnings, [])

    def test_2_different_capitalization_and_whitespace(self) -> None:
        result = match_student_records(
            student_name="   kAbIr    vErMa  ",
            class_level="Class 11",
            batch_name="  batch 11 a ",
            class_days="mon, wed, fri",
            students_catalog=SAMPLE_CATALOG,
        )
        self.assertEqual(result.match_status, "high_confidence")
        self.assertFalse(result.requires_manual_selection)
        self.assertEqual(len(result.candidates), 1)
        self.assertEqual(result.candidates[0].student_id, "stu-103")
        self.assertIn("Normalized student name match (case/spacing)", result.candidates[0].reasons)
        self.assertIn("Class match", result.candidates[0].reasons)
        self.assertIn("Batch match", result.candidates[0].reasons)
        self.assertIn("Class days match", result.candidates[0].reasons)

    def test_3_spelling_variation_with_matching_class_and_batch(self) -> None:
        result = match_student_records(
            student_name="Kabeer Varma",
            class_level="11th",
            batch_name="Batch 11A",
            class_days="Monday, Wednesday, Friday",
            students_catalog=SAMPLE_CATALOG,
        )
        self.assertEqual(result.match_status, "possible_match")
        self.assertTrue(result.requires_manual_selection)
        self.assertEqual(len(result.candidates), 1)
        self.assertEqual(result.candidates[0].student_id, "stu-103")
        self.assertTrue(any("spelling variation" in r.lower() for r in result.candidates[0].reasons))
        self.assertTrue(any("possible match" in w.lower() for w in result.warnings))

    def test_4_duplicate_student_names_returns_ambiguous_candidates(self) -> None:
        result = match_student_records(
            student_name="Aarav Sharma",
            class_level=None,
            batch_name=None,
            class_days=None,
            students_catalog=SAMPLE_CATALOG,
        )
        self.assertEqual(result.match_status, "ambiguous_match")
        self.assertTrue(result.requires_manual_selection)
        self.assertEqual(len(result.candidates), 2)
        returned_ids = {c.student_id for c in result.candidates}
        self.assertEqual(returned_ids, {"stu-101", "stu-201"})
        self.assertTrue(any("ambiguous match" in w.lower() for w in result.warnings))

    def test_5_wrong_batch_surfaces_mismatch_warning(self) -> None:
        result = match_student_records(
            student_name="Kabir Verma",
            class_level="11th",
            batch_name="Batch 11B",
            class_days="Monday, Wednesday, Friday",
            students_catalog=SAMPLE_CATALOG,
        )
        self.assertEqual(result.match_status, "possible_match")
        self.assertTrue(result.requires_manual_selection)
        self.assertEqual(len(result.candidates), 1)
        self.assertEqual(result.candidates[0].student_id, "stu-103")
        self.assertTrue(
            any("Batch mismatch" in w for w in result.candidates[0].mismatch_warnings)
        )
        self.assertTrue(any("Batch mismatch" in w for w in result.warnings))

    def test_6_wrong_class_surfaces_mismatch_warning(self) -> None:
        result = match_student_records(
            student_name="Kabir Verma",
            class_level="12th",
            batch_name="Batch 11A",
            class_days="Monday, Wednesday, Friday",
            students_catalog=SAMPLE_CATALOG,
        )
        self.assertEqual(result.match_status, "possible_match")
        self.assertTrue(result.requires_manual_selection)
        self.assertEqual(len(result.candidates), 1)
        self.assertEqual(result.candidates[0].student_id, "stu-103")
        self.assertTrue(
            any("Class mismatch" in w for w in result.candidates[0].mismatch_warnings)
        )
        self.assertTrue(any("Class mismatch" in w for w in result.warnings))

    def test_7_no_matching_student_never_creates_new_student(self) -> None:
        catalog_size_before = len(SAMPLE_CATALOG)
        result = match_student_records(
            student_name="Zayn Qureshi",
            class_level="11th",
            batch_name="Batch 11A",
            class_days="Monday, Wednesday, Friday",
            students_catalog=SAMPLE_CATALOG,
        )
        self.assertEqual(result.match_status, "no_match")
        self.assertTrue(result.requires_manual_selection)
        self.assertEqual(result.candidates, [])
        self.assertEqual(len(SAMPLE_CATALOG), catalog_size_before)
        self.assertTrue(any("no matching registered student" in w.lower() for w in result.warnings))


if __name__ == "__main__":
    unittest.main()

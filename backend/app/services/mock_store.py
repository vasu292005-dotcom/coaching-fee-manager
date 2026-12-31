from datetime import date

SESSION_MONTHS = [
    "2026-04",
    "2026-05",
    "2026-06",
    "2026-07",
    "2026-08",
    "2026-09",
    "2026-10",
    "2026-11",
    "2026-12",
]

MOCK_TEACHER_A_ID = "11111111-1111-4111-8111-111111111111"
MOCK_TEACHER_B_ID = "22222222-2222-4222-8222-222222222222"

TEACHER_PROFILES: dict[str, dict] = {
    MOCK_TEACHER_A_ID: {
        "id": MOCK_TEACHER_A_ID,
        "email": "meera.iyer@apexscholars.in",
        "full_name": "Dr. Meera Iyer",
        "role": "teacher",
        "is_active": True,
    },
    MOCK_TEACHER_B_ID: {
        "id": MOCK_TEACHER_B_ID,
        "email": "rajesh.sharma@apexscholars.in",
        "full_name": "Rajesh Sharma",
        "role": "teacher",
        "is_active": True,
    },
}

BATCHES = {
    "batch-11a": {
        "id": "batch-11a",
        "owner_id": MOCK_TEACHER_A_ID,
        "code": "BATCH-11A",
        "name": "Batch 11A",
        "class_level": "11th",
        "stream": "Science (PCM)",
        "subjects": ["Physics", "Chemistry", "Mathematics"],
        "days_of_classes": ["Monday", "Wednesday", "Friday"],
        "start_time": "16:00",
        "end_time": "18:00",
        "monthly_fee": 4500,
        "capacity": 30,
        "room": "Hall A (201)",
        "status": "active",
        "invite_token": "mock-invite-batch-11a",
        "invite_enabled": True,
    },
    "batch-11b": {
        "id": "batch-11b",
        "owner_id": MOCK_TEACHER_A_ID,
        "code": "BATCH-11B",
        "name": "Batch 11B",
        "class_level": "11th",
        "stream": "Science (PCB)",
        "subjects": ["Physics", "Chemistry", "Biology"],
        "days_of_classes": ["Tuesday", "Thursday", "Saturday"],
        "start_time": "16:30",
        "end_time": "18:30",
        "monthly_fee": 4500,
        "capacity": 25,
        "room": "Room B (202)",
        "status": "active",
        "invite_token": "mock-invite-batch-11b",
        "invite_enabled": True,
    },
    "batch-12a": {
        "id": "batch-12a",
        "owner_id": MOCK_TEACHER_A_ID,
        "code": "BATCH-12A",
        "name": "Batch 12A",
        "class_level": "12th",
        "stream": "Science (PCM)",
        "subjects": ["Physics", "Chemistry", "Mathematics"],
        "days_of_classes": ["Monday", "Wednesday", "Friday"],
        "start_time": "18:15",
        "end_time": "20:15",
        "monthly_fee": 5000,
        "capacity": 30,
        "room": "Hall A (201)",
        "status": "active",
        "invite_token": "mock-invite-batch-12a",
        "invite_enabled": True,
    },
    "batch-12b": {
        "id": "batch-12b",
        "owner_id": MOCK_TEACHER_A_ID,
        "code": "BATCH-12B",
        "name": "Batch 12B",
        "class_level": "12th",
        "stream": "Science (PCB)",
        "subjects": ["Physics", "Chemistry", "Biology"],
        "days_of_classes": ["Tuesday", "Thursday", "Saturday"],
        "start_time": "18:15",
        "end_time": "20:15",
        "monthly_fee": 5000,
        "capacity": 25,
        "room": "Room B (202)",
        "status": "active",
        "invite_token": "mock-invite-batch-12b",
        "invite_enabled": True,
    },
}

STUDENTS: list[dict] = [
    {
        "id": "stu-101",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-11-001",
        "full_name": "Aarav Malhotra",
        "class_level": "11th",
        "batch_id": "batch-11a",
        "class_days": "Monday, Wednesday, Friday",
        "parent_name": "Sanjay Malhotra",
        "parent_phone": "+91 98114 23090",
        "monthly_fee": 4500,
        "joining_date": date(2026, 4, 5),
        "status": "active",
    },
    {
        "id": "stu-102",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-11-002",
        "full_name": "Diya Kulkarni",
        "class_level": "11th",
        "batch_id": "batch-11a",
        "class_days": "Monday, Wednesday, Friday",
        "parent_name": "Prakash Kulkarni",
        "parent_phone": "+91 98712 44100",
        "monthly_fee": 4000,
        "joining_date": date(2026, 4, 5),
        "status": "active",
    },
    {
        "id": "stu-103",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-11-003",
        "full_name": "Kabir Verma",
        "class_level": "11th",
        "batch_id": "batch-11a",
        "class_days": "Monday, Wednesday, Friday",
        "parent_name": "Neha Verma",
        "parent_phone": "+91 99100 56230",
        "monthly_fee": 4500,
        "joining_date": date(2026, 5, 1),
        "status": "active",
    },
    {
        "id": "stu-104",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-11-004",
        "full_name": "Ishita Sengupta",
        "class_level": "11th",
        "batch_id": "batch-11b",
        "class_days": "Tuesday, Thursday, Saturday",
        "parent_name": "Subir Sengupta",
        "parent_phone": "+91 98185 33910",
        "monthly_fee": 4500,
        "joining_date": date(2026, 4, 6),
        "status": "active",
    },
    {
        "id": "stu-201",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-12-001",
        "full_name": "Vihaan Saxena",
        "class_level": "12th",
        "batch_id": "batch-12a",
        "class_days": "Monday, Wednesday, Friday",
        "parent_name": "Alok Saxena",
        "parent_phone": "+91 98103 19820",
        "monthly_fee": 5000,
        "joining_date": date(2026, 4, 2),
        "status": "active",
    },
    {
        "id": "stu-203",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-12-003",
        "full_name": "Arjun Deswal",
        "class_level": "12th",
        "batch_id": "batch-12a",
        "class_days": "Monday, Wednesday, Friday",
        "parent_name": "Harish Deswal",
        "parent_phone": "+91 98119 66400",
        "monthly_fee": 5000,
        "joining_date": date(2026, 4, 4),
        "status": "active",
    },
    {
        "id": "stu-204",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-12-004",
        "full_name": "Sanya Bhatia",
        "class_level": "12th",
        "batch_id": "batch-12b",
        "class_days": "Tuesday, Thursday, Saturday",
        "parent_name": "Rajiv Bhatia",
        "parent_phone": "+91 98107 51889",
        "monthly_fee": 5000,
        "joining_date": date(2026, 4, 3),
        "status": "active",
    },
    {
        "id": "stu-206",
        "owner_id": MOCK_TEACHER_A_ID,
        "student_id": "ASA-12-006",
        "full_name": "Tanvi Agarwal",
        "class_level": "12th",
        "batch_id": "batch-12b",
        "class_days": "Tuesday, Thursday, Saturday",
        "parent_name": "Manish Agarwal",
        "parent_phone": "+91 98718 82340",
        "monthly_fee": 3800,
        "joining_date": date(2026, 4, 8),
        "status": "active",
    },
]


def _build_initial_payments() -> list[dict]:
    records: list[dict] = []
    seq = 1001
    nov_unpaid = {"stu-103", "stu-203"}
    dec_paid = {"stu-101", "stu-104", "stu-201", "stu-206"}
    dec_partial = {"stu-102": 2000}

    for idx, stu in enumerate(STUDENTS):
        joined_month = stu["joining_date"].strftime("%Y-%m")
        for m_idx, month_key in enumerate(SESSION_MONTHS):
            if month_key < joined_month:
                continue
            if month_key == "2026-11" and stu["id"] in nov_unpaid:
                continue
            if month_key == "2026-12":
                if stu["id"] in dec_partial:
                    records.append(
                        {
                            "id": f"pay-{seq}",
                            "owner_id": stu["owner_id"],
                            "payment_id": f"PAY-{seq}",
                            "student_id": stu["id"],
                            "batch_id": stu["batch_id"],
                            "amount": dec_partial[stu["id"]],
                            "transaction_id": "Cash (N/A)",
                            "payment_date": date(2026, 12, 6),
                            "fee_month": month_key,
                            "payment_method": "Cash",
                            "recorded_by": "Dr. Meera Iyer",
                            "recorded_by_id": stu["owner_id"],
                            "status": "recorded",
                            "has_screenshot": False,
                            "notes": "Partial desk cash receipt",
                        }
                    )
                    seq += 1
                if stu["id"] not in dec_paid:
                    continue

            mode = "UPI" if (idx + m_idx) % 3 != 0 else "Cash"
            yr, mo = map(int, month_key.split("-"))
            day = 12 if (month_key == "2026-12" and stu["id"] == "stu-206") else min(10, 3 + ((idx + m_idx) % 7))
            records.append(
                {
                    "id": f"pay-{seq}",
                    "owner_id": stu["owner_id"],
                    "payment_id": f"PAY-{seq}",
                    "student_id": stu["id"],
                    "batch_id": stu["batch_id"],
                    "amount": stu["monthly_fee"],
                    "transaction_id": "" if mode == "Cash" else f"{yr}{mo:02d}{410000 + seq}",
                    "payment_date": date(yr, mo, day),
                    "fee_month": month_key,
                    "payment_method": mode,
                    "recorded_by": "Dr. Meera Iyer",
                    "recorded_by_id": stu["owner_id"],
                    "status": "recorded" if month_key == "2026-12" and day == 12 else "reconciled",
                    "has_screenshot": mode == "UPI" and m_idx >= 7,
                    "notes": "Verified fee installment",
                }
            )
            seq += 1

    records.append(
        {
            "id": f"pay-{seq}",
            "owner_id": MOCK_TEACHER_A_ID,
            "payment_id": f"PAY-{seq}",
            "student_id": "stu-103",
            "batch_id": "batch-11a",
            "amount": 4500,
            "transaction_id": "634719820411",
            "payment_date": date(2026, 12, 12),
            "fee_month": "2026-12",
            "payment_method": "UPI",
            "recorded_by": "Dr. Meera Iyer",
            "recorded_by_id": MOCK_TEACHER_A_ID,
            "status": "needs_verification",
            "has_screenshot": True,
            "notes": "WhatsApp screenshot uploaded; requires bank verification.",
        }
    )
    return sorted(records, key=lambda r: r["payment_date"], reverse=True)


PAYMENTS: list[dict] = _build_initial_payments()


def _build_initial_fee_dues() -> list[dict]:
    dues: list[dict] = []
    seq = 1
    for stu in STUDENTS:
        if stu["status"] != "active":
            continue
        joined_month = stu["joining_date"].strftime("%Y-%m")
        for month_key in SESSION_MONTHS:
            if month_key < joined_month:
                continue
            dues.append(
                {
                    "id": f"due-{seq}",
                    "owner_id": stu["owner_id"],
                    "student_id": stu["id"],
                    "fee_month": month_key,
                    "amount_due": stu["monthly_fee"],
                }
            )
            seq += 1
    return dues


FEE_DUES: list[dict] = _build_initial_fee_dues()


def _build_initial_allocations() -> list[dict]:
    due_lookup = {(d["student_id"], d["fee_month"]): d["id"] for d in FEE_DUES}
    allocs: list[dict] = []
    seq = 1
    for p in PAYMENTS:
        due_id = due_lookup.get((p["student_id"], p["fee_month"]))
        if not due_id:
            continue
        allocs.append(
            {
                "id": f"alloc-{seq}",
                "owner_id": p["owner_id"],
                "payment_id": p["id"],
                "fee_due_id": due_id,
                "fee_month": p["fee_month"],
                "allocated_amount": p["amount"],
            }
        )
        seq += 1
    return allocs


PAYMENT_ALLOCATIONS: list[dict] = _build_initial_allocations()
UPLOADS: list[dict] = []
SCHEDULES: list[dict] = []
AUDIT_LOGS: list[dict] = []

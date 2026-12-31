import re
from datetime import date
from typing import Annotated, Literal, Optional
from pydantic import BaseModel, Field, StringConstraints, field_validator

ClassLevel = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
StudentStatus = Literal["active", "inactive"]
FeePattern = Literal["monthly", "quarterly", "half_yearly", "annual"]
PaymentStatus = Literal["recorded", "needs_verification", "reconciled", "reversed"]
ConfirmablePaymentStatus = Literal["recorded", "needs_verification"]
PaymentMethod = Literal["UPI", "Cash", "Bank Transfer"]


def _validate_indian_phone(value: str) -> str:
    cleaned = re.sub(r"[\s-]", "", value.strip())
    if cleaned.startswith("+91"):
        cleaned = cleaned[3:]
    if not re.fullmatch(r"[6-9]\d{9}", cleaned):
        raise ValueError("Enter a valid 10-digit Indian mobile number.")
    return value.strip()


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str
    version: str = "0.2.0"
    environment: str
    mock_mode: bool
    supabase_configured: bool
    gemini_configured: bool
    checks: dict[str, str] = Field(default_factory=dict)
    pool: dict[str, object] = Field(default_factory=dict)
    feature_flags: dict[str, bool] = Field(default_factory=dict)


class StudentCreate(BaseModel):
    student_id: str = Field(..., min_length=3, max_length=32, description="Unique student code")
    full_name: str = Field(..., min_length=2, max_length=120)
    class_level: ClassLevel
    batch_id: str = Field(..., min_length=1)
    class_days: str = Field(..., min_length=3, max_length=120)
    parent_name: str = Field(..., min_length=2, max_length=120)
    parent_phone: str = Field(..., min_length=10, max_length=20)
    monthly_fee: int = Field(..., gt=0, le=500000)
    fee_pattern: FeePattern = "monthly"
    joining_date: date
    status: StudentStatus = "active"

    @field_validator("student_id")
    @classmethod
    def normalize_student_id(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("parent_phone")
    @classmethod
    def check_parent_phone(cls, value: str) -> str:
        return _validate_indian_phone(value)


class StudentResponse(BaseModel):
    id: str
    student_id: str
    full_name: str
    class_level: ClassLevel
    batch_id: str
    batch_name: str
    class_days: str
    parent_name: str
    parent_phone: str
    monthly_fee: int
    fee_pattern: FeePattern = "monthly"
    joining_date: date
    status: StudentStatus
    total_paid: int
    pending_fees: int


class StudentListResponse(BaseModel):
    total: int
    items: list[StudentResponse]


class StudentUpdate(BaseModel):
    student_id: Optional[str] = Field(default=None, min_length=3, max_length=32)
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    class_level: Optional[ClassLevel] = None
    batch_id: Optional[str] = Field(default=None, min_length=1)
    class_days: Optional[str] = Field(default=None, min_length=3, max_length=120)
    parent_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    parent_phone: Optional[str] = Field(default=None, min_length=10, max_length=20)
    monthly_fee: Optional[int] = Field(default=None, gt=0, le=500000)
    fee_pattern: Optional[FeePattern] = None
    joining_date: Optional[date] = None
    status: Optional[StudentStatus] = None

    @field_validator("student_id")
    @classmethod
    def normalize_student_id(cls, value: Optional[str]) -> Optional[str]:
        return value.strip().upper() if value is not None else None

    @field_validator("parent_phone")
    @classmethod
    def check_parent_phone(cls, value: Optional[str]) -> Optional[str]:
        return _validate_indian_phone(value) if value is not None else None


class BatchCreate(BaseModel):
    code: Optional[str] = Field(default=None, min_length=3, max_length=32)
    name: str = Field(..., min_length=2, max_length=100)
    class_level: ClassLevel
    stream: str = Field(default="Science", max_length=80)
    subjects: list[str] = Field(default_factory=list)
    days_of_classes: list[str] = Field(default_factory=list)
    start_time: str = Field(default="16:00", pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(default="18:00", pattern=r"^\d{2}:\d{2}$")
    monthly_fee: int = Field(..., gt=0, le=500000)
    fee_pattern: FeePattern = "monthly"
    capacity: int = Field(default=30, gt=0, le=500)
    room: str = Field(default="Hall A (201)", max_length=80)


class BatchUpdate(BaseModel):
    code: Optional[str] = Field(default=None, min_length=3, max_length=32)
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    class_level: Optional[ClassLevel] = None
    stream: Optional[str] = Field(default=None, max_length=80)
    subjects: Optional[list[str]] = None
    days_of_classes: Optional[list[str]] = None
    start_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    end_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    monthly_fee: Optional[int] = Field(default=None, gt=0, le=500000)
    fee_pattern: Optional[FeePattern] = None
    capacity: Optional[int] = Field(default=None, gt=0, le=500)
    room: Optional[str] = Field(default=None, max_length=80)
    status: Optional[StudentStatus] = None


class BatchResponse(BaseModel):
    id: str
    code: str
    name: str
    class_level: ClassLevel
    stream: str = "Science"
    subjects: list[str] = Field(default_factory=list)
    days_of_classes: list[str] = Field(default_factory=list)
    start_time: str = "16:00"
    end_time: str = "18:00"
    monthly_fee: int
    fee_pattern: FeePattern = "monthly"
    capacity: int = 30
    room: str = "Hall A (201)"
    status: StudentStatus = "active"
    student_count: int = 0
    invite_token: Optional[str] = None
    invite_enabled: bool = True


class BatchListResponse(BaseModel):
    total: int
    items: list[BatchResponse]


class BatchInviteResponse(BaseModel):
    batch_id: str
    batch_code: str = ""
    batch_name: str
    centre_name: str = "Coaching Fee Manager"
    invite_token: str
    invite_enabled: bool = True
    invite_path: str


class BatchInviteUpdateRequest(BaseModel):
    invite_enabled: bool


class PublicBatchInviteResponse(BaseModel):
    """Minimal, non-sensitive batch preview exposed to students opening /join/:token."""

    batch_code: str = ""
    batch_name: str
    class_level: ClassLevel
    stream: str = "Science"
    subjects: list[str] = Field(default_factory=list)
    days_of_classes: list[str] = Field(default_factory=list)
    start_time: str = "16:00"
    end_time: str = "18:00"
    monthly_fee: int
    fee_pattern: FeePattern = "monthly"
    room: str = "Hall A (201)"
    capacity: int = 30
    seats_remaining: int = 0
    is_full: bool = False
    centre_name: str = "Coaching Fee Manager"


class PublicStudentRegisterRequest(BaseModel):
    """
    Strictly limited student self-registration payload.
    Never accepts owner_id, batch_id, monthly_fee, fee_pattern, status, or role.
    """

    full_name: str = Field(..., min_length=2, max_length=120)
    class_level: Optional[ClassLevel] = None
    parent_name: str = Field(..., min_length=2, max_length=120)
    parent_phone: str = Field(..., min_length=10, max_length=20)
    fee_pattern: Optional[FeePattern] = None
    joining_date: Optional[date] = None
    guardian_consent: bool = Field(..., description="Parent/guardian consent confirmation")
    website: Optional[str] = Field(default="", max_length=120, description="Honeypot spam field")

    @field_validator("parent_phone")
    @classmethod
    def check_parent_phone(cls, value: str) -> str:
        return _validate_indian_phone(value)

    @field_validator("guardian_consent")
    @classmethod
    def check_consent(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Parent or guardian consent is required to register.")
        return value


class PublicStudentRegisterResponse(BaseModel):
    student_code: str
    full_name: str
    class_level: ClassLevel
    batch_code: str = ""
    batch_name: str
    centre_name: str
    joining_date: date
    monthly_fee: int
    fee_pattern: FeePattern = "monthly"
    message: str


class PaymentResponse(BaseModel):
    id: str
    payment_id: str
    student_id: str
    student_name: str
    class_level: ClassLevel
    batch_id: str
    batch_name: str
    amount: int
    transaction_id: str
    payment_date: date
    fee_month: str
    payment_method: PaymentMethod
    recorded_by: str
    status: PaymentStatus
    has_screenshot: bool = False
    screenshot_path: Optional[str] = None
    correction_reason: Optional[str] = None
    corrected_by: Optional[str] = None
    allocations: list["AllocationLineResponse"] = Field(default_factory=list)
    notes: Optional[str] = None


class PaymentListResponse(BaseModel):
    total: int
    items: list[PaymentResponse]


class ExtractedStudentDetails(BaseModel):
    student_name: Optional[str] = None
    class_level: Optional[str] = Field(default=None, serialization_alias="class", alias="class")
    batch_name: Optional[str] = None
    class_days: Optional[str] = None

    model_config = {"populate_by_name": True}


class ExtractedPaymentDetails(BaseModel):
    amount: Optional[float] = None
    transaction_id: Optional[str] = None
    transaction_date: Optional[date] = None
    payment_status_as_shown: Optional[str] = None
    payment_status: ConfirmablePaymentStatus = "needs_verification"
    sender_name: Optional[str] = None
    payment_method: Optional[PaymentMethod] = None


MatchStatus = Literal["high_confidence", "possible_match", "ambiguous_match", "no_match"]


class StudentMatchCandidate(BaseModel):
    student_id: str
    roll_no: str
    full_name: str
    class_level: ClassLevel
    batch_id: str
    batch_name: str
    class_days: str = ""
    match_score: int
    reasons: list[str]
    mismatch_warnings: list[str] = Field(default_factory=list)


class StudentMatchingResult(BaseModel):
    match_status: MatchStatus
    requires_manual_selection: bool
    warnings: list[str] = Field(default_factory=list)
    candidates: list[StudentMatchCandidate] = Field(default_factory=list)


class ScreenshotAnalysisResponse(BaseModel):
    upload_id: str
    screenshot_path: str
    file_name: str
    analysis_mode: Literal["mock", "gemini"] = "mock"
    confidence: float
    match_status: MatchStatus = "no_match"
    requires_manual_selection: bool = True
    warnings: list[str]
    duplicate_transaction_id: bool
    duplicate_screenshot: bool = False
    duplicate_screenshot_reason: Optional[str] = None
    matched_previous_payment_id: Optional[str] = None
    whatsapp_text_summary: Optional[str] = None
    receipt_summary: Optional[str] = None
    student_details: ExtractedStudentDetails
    payment_details: ExtractedPaymentDetails
    matching_students: list[StudentMatchCandidate]
    suggested_fee_month: str


class SignedUrlResponse(BaseModel):
    bucket: str = "payment-screenshots"
    screenshot_path: str
    signed_url: str
    expires_in_seconds: int


class AllocationLineRequest(BaseModel):
    fee_month: str = Field(..., pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    allocated_amount: int = Field(..., gt=0, le=500000)


class AllocationLineResponse(BaseModel):
    id: str
    fee_due_id: str
    fee_month: str
    allocated_amount: int


class FeeObligationItem(BaseModel):
    fee_due_id: str
    student_id: str
    fee_month: str
    amount_due: int
    amount_paid: int
    pending_verification_amount: int = 0
    outstanding_amount: int
    status: Literal["paid", "partial", "unpaid"]


class StudentObligationsResponse(BaseModel):
    student_id: str
    monthly_fee: int
    fee_pattern: FeePattern = "monthly"
    joining_date: date
    suggested_fee_month: str
    total_due: int
    total_paid: int
    total_outstanding: int
    outstanding_months: list[FeeObligationItem]
    all_obligations: list[FeeObligationItem]


class SuggestAllocationRequest(BaseModel):
    student_id: str = Field(..., min_length=1)
    payment_amount: int = Field(..., gt=0, le=500000)
    payment_date: date
    selected_months: Optional[list[str]] = None


class SuggestAllocationResponse(BaseModel):
    student_id: str
    payment_date: date
    payment_amount: int
    suggested_fee_month: str
    outstanding_months: list[FeeObligationItem]
    proposed_allocations: list[AllocationLineRequest]
    total_allocated: int
    remaining_payment_amount: int


class PaymentConfirmRequest(BaseModel):
    student_id: str = Field(..., min_length=1)
    fee_month: Optional[str] = Field(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    allocations: Optional[list[AllocationLineRequest]] = None
    amount: int = Field(..., gt=0, le=500000)
    transaction_id: Optional[str] = Field(default=None, max_length=64)
    transaction_date: date
    sender_name: Optional[str] = Field(default=None, max_length=120)
    payment_method: PaymentMethod = "UPI"
    payment_status: ConfirmablePaymentStatus = "needs_verification"
    screenshot_path: Optional[str] = Field(default=None, max_length=300)
    upload_id: Optional[str] = Field(default=None, max_length=80)
    image_sha256: Optional[str] = Field(default=None, max_length=128)
    notes: Optional[str] = Field(default=None, max_length=400)


class PaymentStatusUpdateRequest(BaseModel):
    status: Literal["recorded", "needs_verification", "reconciled"]
    note: Optional[str] = Field(default=None, max_length=400)


class PaymentConfirmResponse(BaseModel):
    message: str
    payment: PaymentResponse
    allocations: list[AllocationLineResponse] = Field(default_factory=list)
    remaining_balance_for_month: int
    total_student_outstanding: int = 0


class PaymentReverseRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=400)


class MonthlyReportRow(BaseModel):
    month_key: str
    month_label: str
    expected_amount: int
    collected_amount: int
    pending_amount: int
    collection_rate_pct: int


class MonthlyReportResponse(BaseModel):
    total_expected: int
    total_collected: int
    total_pending: int
    collection_rate_pct: int
    items: list[MonthlyReportRow]


class PendingFeeRow(BaseModel):
    student_id: str
    roll_no: str
    student_name: str
    class_level: ClassLevel
    batch_id: str
    batch_name: str
    fee_month: str
    total_due: int
    amount_paid: int
    remaining_balance: int
    last_payment_date: Optional[date]
    status: Literal["pending", "partial", "overdue"]


class PendingReportResponse(BaseModel):
    total_pending_amount: int
    total_installments: int
    items: list[PendingFeeRow]


class UserProfileResponse(BaseModel):
    id: str
    email: Optional[str] = None
    full_name: str
    role: Literal["teacher"] = "teacher"
    is_active: bool = True
    avatar_path: Optional[str] = None
    avatar_url: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)

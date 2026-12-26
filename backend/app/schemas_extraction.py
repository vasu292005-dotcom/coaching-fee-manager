from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class GeminiExtractedStudent(BaseModel):
    """Student information extracted from the WhatsApp conversation portion."""

    student_name: Optional[str] = Field(
        default=None,
        description="Student full name mentioned in the WhatsApp text, or null if not clearly visible.",
    )
    class_level: Optional[str] = Field(
        default=None,
        alias="class",
        description="Student class ('11th' or '12th') if explicitly stated, otherwise null.",
    )
    batch_name: Optional[str] = Field(
        default=None,
        description="Batch name (e.g., 'Batch 11A') if visible, otherwise null.",
    )
    class_days: Optional[str] = Field(
        default=None,
        description="Days of classes mentioned in chat (e.g., 'Monday, Wednesday, Friday'), otherwise null.",
    )

    model_config = {"populate_by_name": True}

    @field_validator("student_name", "class_level", "batch_name", "class_days", mode="before")
    @classmethod
    def clean_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        text = str(value).strip()
        if not text or text.lower() in {"null", "none", "n/a", "unknown", "not visible"}:
            return None
        return text


class GeminiExtractedPayment(BaseModel):
    """Payment receipt information extracted strictly from the UPI receipt portion."""

    amount: Optional[float] = Field(
        default=None,
        description="Exact numeric payment amount shown on the receipt (positive number), or null if unreadable.",
    )
    transaction_id: Optional[str] = Field(
        default=None,
        description="Original UPI transaction ID / UTR exactly as shown, or null if unreadable/cropped.",
    )
    transaction_date: Optional[date] = Field(
        default=None,
        description="Transaction date in YYYY-MM-DD format if clearly readable, otherwise null.",
    )
    payment_status_as_shown: Optional[str] = Field(
        default=None,
        description="Status label shown on the receipt image (e.g., 'Paid', 'Completed', 'Pending'), or null.",
    )
    sender_name: Optional[str] = Field(
        default=None,
        description="Account holder / parent name who sent the payment on the receipt, separate from student_name.",
    )
    payment_method: Optional[Literal["UPI", "Bank Transfer", "Cash"]] = Field(
        default=None,
        description="Payment method ('UPI', 'Bank Transfer', 'Cash') if identifiable, else null.",
    )

    @field_validator("amount", mode="before")
    @classmethod
    def clean_optional_amount(cls, value: Optional[float | int | str]) -> Optional[float]:
        if value is None:
            return None
        if isinstance(value, str):
            text = value.strip().replace(",", "").replace("₹", "").replace("Rs.", "").replace("Rs", "").strip()
            if not text or text.lower() in {"null", "none", "n/a", "unknown", "not visible"}:
                return None
            num = float(text)
        else:
            num = float(value)
        if num <= 0:
            raise ValueError("Payment amount must be greater than zero.")
        return num

    @field_validator("transaction_id", "payment_status_as_shown", "sender_name", mode="before")
    @classmethod
    def clean_payment_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        text = str(value).strip()
        if not text or text.lower() in {"null", "none", "n/a", "unknown", "not visible"}:
            return None
        return text

    @field_validator("transaction_date", mode="before")
    @classmethod
    def clean_optional_date(cls, value: Optional[str | date]) -> Optional[str | date]:
        if value is None:
            return None
        if isinstance(value, date):
            return value
        text = str(value).strip()
        if not text or text.lower() in {"null", "none", "n/a", "unknown"}:
            return None
        return text


class GeminiExtractionPayload(BaseModel):
    """Structured JSON schema passed directly to Gemini response_schema."""

    whatsapp_text_summary: Optional[str] = Field(
        default=None,
        description="Verbatim/summarized WhatsApp chat message text distinct from the UPI receipt card.",
    )
    receipt_summary: Optional[str] = Field(
        default=None,
        description="Text summary from the UPI payment receipt card separate from WhatsApp chat bubbles.",
    )
    student: GeminiExtractedStudent
    payment: GeminiExtractedPayment
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    warnings: list[str] = Field(default_factory=list)

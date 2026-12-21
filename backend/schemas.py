from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Literal, Union
from datetime import datetime


class ClientCreate(BaseModel):
    client_name: str
    client_email: Optional[str] = None
    client_address: Optional[str] = None
    service_type: Optional[str] = None
    billing_cycle: Optional[str] = None
    expiry_date: Optional[str] = None
    description: Optional[str] = None
    unit: Optional[str] = None
    rate: Optional[str] = None
    amount: Optional[str] = None
    currency: Optional[str] = "NPR"
    last_reminder_sent: Optional[str] = None
    payment_status: Optional[str] = "Unpaid"

    model_config = {"from_attributes": True}


class ClientUpdate(BaseModel):
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    client_address: Optional[str] = None
    service_type: Optional[str] = None
    billing_cycle: Optional[str] = None
    expiry_date: Optional[str] = None
    description: Optional[str] = None
    unit: Optional[str] = None
    rate: Optional[str] = None
    amount: Optional[str] = None
    currency: Optional[str] = None
    last_reminder_sent: Optional[str] = None
    payment_status: Optional[str] = None

    model_config = {"from_attributes": True}

    def normalize_payment_status(self) -> "ClientUpdate":
        if self.payment_status is not None:
            ps = self.payment_status.strip().lower()
            if ps in ("paid", "1", "true"):
                self.payment_status = "Paid"
            elif ps in ("unpaid", "0", "false"):
                self.payment_status = "Unpaid"
        return self


class Client(ClientCreate):
    id: int
    sheet_row_number: int
    created_at: Optional[Union[datetime, str]] = None
    updated_at: Optional[Union[datetime, str]] = None

    model_config = {"from_attributes": True}


class AuthRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    id: int
    email: EmailStr
    is_active: bool

    model_config = {"from_attributes": True}
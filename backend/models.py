from sqlalchemy import Boolean, Column, DateTime, Integer, String, func
from database import Base


class Client(Base):
    __tablename__ = "clients"

    id = Column(Integer, primary_key=True, index=True)
    client_name = Column(String, nullable=False)
    client_email = Column(String)
    client_address = Column(String)
    service_type = Column(String)
    billing_cycle = Column(String)
    expiry_date = Column(String)
    description = Column(String)
    unit = Column(String)
    rate = Column(String)
    amount = Column(String)
    currency = Column(String, default="NPR")
    last_reminder_sent = Column(String)
    payment_status = Column(String, default="Unpaid")
    sheet_row_number = Column(Integer, unique=True, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
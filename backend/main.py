import re
import os
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import cast, Numeric, or_, func
from typing import Optional, List

from database import get_db, SessionLocal, Base, engine
from sheets_sync import (
    get_google_sheet_client,
    sync_to_postgresql,
    find_client_by_id,
)
from schemas import Client, ClientCreate, ClientUpdate
from auth import get_current_user
from auth_routes import router as auth_router
from ai_routes import router as ai_router

# Register models with Base.metadata so create_all() works
import models  # noqa: F401 (registers Client with Base.metadata)

SHEET_HEADERS = [
    "client_name",
    "client_email",
    "client_address",
    "service_type",
    "billing_cycle",
    "expiry_date",
    "description",
    "unit",
    "rate",
    "amount",
    "currency",
    "last_reminder_sent",
    "payment_status",
]


def _col_letter(col_index_1_based: int) -> str:
    """Convert a 1-based column index (1 -> A, 13 -> M) to an A1 column label."""
    result = ""
    num = col_index_1_based
    while num > 0:
        num, rem = divmod(num - 1, 26)
        result = chr(65 + rem) + result
    return result


def _serialize_sheet_row(client_obj) -> List[str]:
    """Serialize a Client ORM instance into ordered Google Sheet cell values."""
    row_values = []
    for header in SHEET_HEADERS:
        val = getattr(client_obj, header, None)
        row_values.append("" if val is None else str(val))
    return row_values


def _get_worksheet(sheet_name: str):
    sheet_id = os.getenv("GOOGLE_SHEET_ID", "").strip()
    if not sheet_id:
        raise RuntimeError("GOOGLE_SHEET_ID is not configured")
    gc = get_google_sheet_client()
    spreadsheet = gc.open_by_key(sheet_id)
    return spreadsheet.worksheet(sheet_name)


app = FastAPI(title="Accounts & Renewals Dashboard API")

# CORS Configuration
cors_origins_str = os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://localhost:3000"
)
cors_origins = [origin.strip() for origin in cors_origins_str.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(ai_router)

# Ensure PostgreSQL tables exist on application startup
Base.metadata.create_all(bind=engine, checkfirst=True)


@app.get("/health")
async def health_check():
    return {"status": "ok"}


@app.get("/api/clients", response_model=List[Client], dependencies=[Depends(get_current_user)])
async def list_clients(
    q: Optional[str] = None,
    payment_status: Optional[str] = None,
    status: Optional[str] = None,
    service_type: Optional[str] = None,
    billing_cycle: Optional[str] = None,
    currency: Optional[str] = None,
    expiry_before: Optional[str] = None,
    expiry_after: Optional[str] = None,
    sort_by: Optional[str] = None,
    order: Optional[str] = "asc",
    sync_from_sheet: bool = True,
    db: Session = Depends(get_db),
):
    """Get clients with optional filtering and sync from Google Sheet."""
    if sync_from_sheet:
        sheet_id = os.getenv("GOOGLE_SHEET_ID", "")
        sheet_name = os.getenv("GOOGLE_SHEET_NAME", "Clients")

        if not sheet_id:
            print("WARNING: GOOGLE_SHEET_ID not configured. Sync skipped.")
        else:
            try:
                gc = get_google_sheet_client()
                sheet = gc.open_by_key(sheet_id)
                sync_to_postgresql(db, sheet, sheet_name)
            except Exception:
                import traceback

                print("Sheet sync warning: error occurred")
                traceback.print_exc()

    from models import Client as ClientModel

    query = db.query(ClientModel)

    if q:
        search_term = f"%{q}%"
        query = query.filter(
            or_(
                ClientModel.client_name.ilike(search_term),
                ClientModel.client_email.ilike(search_term),
                ClientModel.client_address.ilike(search_term),
                ClientModel.description.ilike(search_term),
            )
        )

    ps_filter = payment_status or status
    if ps_filter:
        query = query.filter(
            func.lower(ClientModel.payment_status) == ps_filter.strip().lower()
        )

    if service_type:
        query = query.filter(
            func.lower(ClientModel.service_type) == service_type.strip().lower()
        )

    if billing_cycle:
        query = query.filter(
            func.lower(ClientModel.billing_cycle) == billing_cycle.strip().lower()
        )

    if currency:
        query = query.filter(
            func.lower(ClientModel.currency) == currency.strip().lower()
        )

    if expiry_before:
        query = query.filter(ClientModel.expiry_date <= expiry_before)
    if expiry_after:
        query = query.filter(ClientModel.expiry_date >= expiry_after)

    if sort_by:
        sort_column = getattr(ClientModel, sort_by, None)
        if sort_column is not None:
            if sort_by == "amount":
                if order == "asc":
                    query = query.order_by(
                        cast(func.nullif(ClientModel.amount, ""), Numeric).asc()
                    )
                else:
                    query = query.order_by(
                        cast(func.nullif(ClientModel.amount, ""), Numeric).desc()
                    )
            else:
                if order == "asc":
                    query = query.order_by(sort_column.asc())
                else:
                    query = query.order_by(sort_column.desc())

    try:
        return query.all()
    except Exception:
        import traceback

        print("Error fetching clients from database:")
        traceback.print_exc()
        return []


@app.get("/api/clients/{record_id}", response_model=Client, dependencies=[Depends(get_current_user)])
async def get_client(record_id: int, db: Session = Depends(get_db)):
    """Get a single client by ID. Returns 404 if not found."""
    from models import Client as ClientModel

    client = db.query(ClientModel).filter(ClientModel.id == record_id).first()
    if not client:
        raise HTTPException(
            status_code=404, detail=f"Client with id {record_id} not found"
        )
    return client


@app.delete("/api/clients/{record_id}", dependencies=[Depends(get_current_user)])
async def delete_client(record_id: int, db: Session = Depends(get_db)):
    """Delete a client by ID from Google Sheets (if linked) and PostgreSQL."""
    from models import Client as ClientModel

    client = db.query(ClientModel).filter(ClientModel.id == record_id).first()
    if not client:
        raise HTTPException(
            status_code=404, detail=f"Client with id {record_id} not found"
        )

    deleted_sheet_row = client.sheet_row_number
    sheet_id = os.getenv("GOOGLE_SHEET_ID", "").strip()
    sheet_name = os.getenv("GOOGLE_SHEET_NAME", "Clients")

    if deleted_sheet_row is not None and deleted_sheet_row >= 2 and sheet_id:
        try:
            worksheet = _get_worksheet(sheet_name)
            worksheet.delete_rows(deleted_sheet_row)
        except Exception as e:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to delete row {deleted_sheet_row} from Google Sheets: {str(e)}",
            )

    try:
        db.delete(client)
        db.flush()

        if deleted_sheet_row is not None and deleted_sheet_row >= 2:
            clients_below = (
                db.query(ClientModel)
                .filter(ClientModel.sheet_row_number > deleted_sheet_row)
                .order_by(ClientModel.sheet_row_number.asc())
                .all()
            )
            for below_client in clients_below:
                below_client.sheet_row_number = below_client.sheet_row_number - 1

        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error deleting client from database: {str(e)}",
        )

    return {"detail": f"Client with id {record_id} deleted successfully"}


@app.post("/api/clients", response_model=Client, dependencies=[Depends(get_current_user)])
async def create_client(
    client_in: ClientCreate,
    db: Session = Depends(get_db),
):
    """Append a new row to Google Sheets and save the record in PostgreSQL."""
    sheet_id = os.getenv("GOOGLE_SHEET_ID", "").strip()
    sheet_name = os.getenv("GOOGLE_SHEET_NAME", "Clients")

    if not sheet_id:
        raise HTTPException(status_code=500, detail="GOOGLE_SHEET_ID not configured")

    try:
        worksheet = _get_worksheet(sheet_name)

        row_data = [
            client_in.client_name,
            client_in.client_email,
            client_in.client_address,
            client_in.service_type,
            client_in.billing_cycle,
            client_in.expiry_date,
            client_in.description,
            client_in.unit,
            client_in.rate,
            client_in.amount,
            client_in.currency or "NPR",
            client_in.last_reminder_sent,
            client_in.payment_status or "Unpaid",
        ]

        new_row_index = worksheet.append_row(row_data)

        new_sheet_row_number = None
        if isinstance(new_row_index, dict):
            updates = new_row_index.get("updates", {})
            if updates:
                range_str = updates.get("updatedRange", "")
                match = re.search(r":?[A-Z]+(\d+)$", range_str)
                if match:
                    new_sheet_row_number = int(match.group(1))

        if new_sheet_row_number is None:
            all_values = worksheet.get_all_values()
            new_sheet_row_number = len(all_values)

        if new_sheet_row_number is not None and new_sheet_row_number < 2:
            new_sheet_row_number = 2

        from models import Client as ClientModel

        db_session = SessionLocal()
        try:
            new_client = ClientModel(
                sheet_row_number=new_sheet_row_number,
                client_name=client_in.client_name,
                client_email=client_in.client_email,
                client_address=client_in.client_address,
                service_type=client_in.service_type,
                billing_cycle=client_in.billing_cycle,
                expiry_date=client_in.expiry_date,
                description=client_in.description,
                unit=client_in.unit,
                rate=client_in.rate,
                amount=client_in.amount,
                currency=client_in.currency or "NPR",
                last_reminder_sent=client_in.last_reminder_sent,
                payment_status=client_in.payment_status or "Unpaid",
            )
            db_session.add(new_client)
            db_session.commit()
            db_session.refresh(new_client)
        finally:
            db_session.close()

        return new_client

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error creating client: {str(e)}")


@app.patch("/api/clients/{record_id}", response_model=Client, dependencies=[Depends(get_current_user)])
async def update_client(
    record_id: int,
    client_in: ClientUpdate,
    db: Session = Depends(get_db),
):
    """Update partial fields or renewals in PostgreSQL and sync the row to Google Sheets."""
    result = find_client_by_id(db, record_id)
    if not result:
        raise HTTPException(
            status_code=404, detail=f"Client with id {record_id} not found"
        )

    client_model, found_sheet_row = result
    target_row = client_model.sheet_row_number or found_sheet_row

    update_data = client_in.model_dump(exclude_unset=True)
    if not update_data:
        return client_model

    if "payment_status" in update_data and update_data["payment_status"] is not None:
        ps = str(update_data["payment_status"]).strip().lower()
        if ps in ("paid", "1", "true"):
            update_data["payment_status"] = "Paid"
        elif ps in ("unpaid", "0", "false"):
            update_data["payment_status"] = "Unpaid"

    for key, value in update_data.items():
        setattr(client_model, key, value)

    try:
        db.add(client_model)
        db.commit()
        db.refresh(client_model)
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to save client update in database: {str(e)}",
        )

    sheet_id = os.getenv("GOOGLE_SHEET_ID", "").strip()
    sheet_name = os.getenv("GOOGLE_SHEET_NAME", "Clients")

    if sheet_id and target_row is not None and target_row >= 2:
        try:
            worksheet = _get_worksheet(sheet_name)
            end_col_letter = _col_letter(len(SHEET_HEADERS))
            cell_range = f"A{target_row}:{end_col_letter}{target_row}"
            row_values = _serialize_sheet_row(client_model)
            worksheet.update(
                range_name=cell_range,
                values=[row_values],
                value_input_option="USER_ENTERED",
            )
        except Exception as e:
            raise HTTPException(
                status_code=502,
                detail=(
                    f"Client updated in database, but Google Sheets sync failed "
                    f"for row {target_row}: {str(e)}"
                ),
            )

    return client_model
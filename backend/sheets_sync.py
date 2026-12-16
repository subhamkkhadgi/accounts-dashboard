import json
import os
import traceback
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))

import gspread
from google.oauth2.service_account import Credentials
from sqlalchemy.orm import Session
from typing import List, Dict, Optional, Tuple

from .models import Client, Client as ClientModel

SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive",
]


def get_google_sheet_client() -> gspread.Spreadsheet:
    """Authorize and return a gspread Client object."""
    service_account_json = os.getenv("GOOGLE_SERVICE_ACCOUNT_JSON")
    if service_account_json:
        info = json.loads(service_account_json)
        if isinstance(info.get("private_key"), str):
            info["private_key"] = info["private_key"].replace("\\n", "\n")
        creds = Credentials.from_service_account_info(info, scopes=SCOPES)
        return gspread.authorize(creds)

    service_account_file = os.getenv(
        "GOOGLE_SERVICE_ACCOUNT_FILE", "./service-account.json"
    )

    if not os.path.isabs(service_account_file) and not os.path.exists(
        service_account_file
    ):
        resolved_path = os.path.join(
            os.path.dirname(os.path.abspath(__file__)), service_account_file
        )
        if os.path.exists(resolved_path):
            service_account_file = resolved_path

    gc = gspread.service_account(filename=service_account_file)
    return gc


def fetch_sheet_rows(
    sheet: gspread.Spreadsheet, sheet_name: str
) -> List[Dict]:
    """Fetch all rows from a Google Sheet, returning dicts with sheet_row_number.

    Row 1 is headers. Data starts at row 2.
    """
    try:
        worksheet = sheet.worksheet(sheet_name)
    except gspread.WorksheetNotFound:
        worksheet = sheet.add_worksheet(
            title=sheet_name, rows="1000", cols="20"
        )

    all_values = worksheet.get_all_values()

    if not all_values or len(all_values) < 2:
        return []

    headers = [h.strip() for h in all_values[0]]
    rows_data = []

    for idx, row in enumerate(all_values[1:], start=2):
        if not any(cell.strip() for cell in row):
            continue

        row_dict = {}
        for col_idx, header in enumerate(headers):
            if not header:
                continue
            raw_val = row[col_idx] if col_idx < len(row) else ""
            row_dict[header] = raw_val.strip() if isinstance(raw_val, str) else raw_val

        row_dict["sheet_row_number"] = idx

        if row_dict.get("payment_status"):
            ps = str(row_dict["payment_status"]).strip().lower()
            if ps in ("paid", "1", "true"):
                row_dict["payment_status"] = "Paid"
            elif ps in ("unpaid", "0", "false"):
                row_dict["payment_status"] = "Unpaid"

        rows_data.append(row_dict)

    return rows_data


def sync_to_postgresql(
    db: Session, sheet: gspread.Spreadsheet, sheet_name: str
) -> int:
    """Sync Google Sheet rows into PostgreSQL using the request session."""
    rows = fetch_sheet_rows(sheet, sheet_name)
    if not rows:
        return 0

    valid_columns = {c.name for c in ClientModel.__table__.columns} - {"id"}
    synced = 0

    try:
        for row_dict in rows:
            sheet_row_number = row_dict.pop("sheet_row_number")
            filtered_data = {
                k: (None if v == "" else v)
                for k, v in row_dict.items()
                if k in valid_columns
            }

            existing = (
                db.query(ClientModel)
                .filter(ClientModel.sheet_row_number == sheet_row_number)
                .first()
            )

            if existing:
                for key, value in filtered_data.items():
                    setattr(existing, key, value)
            else:
                new_client = ClientModel(
                    sheet_row_number=sheet_row_number, **filtered_data
                )
                db.add(new_client)

            synced += 1

        db.commit()
    except Exception:
        db.rollback()
        raise

    return synced


def find_client_by_id(
    db: Session, record_id: int
) -> Optional[Tuple[Client, Optional[int]]]:
    """Find a client by PostgreSQL id using the provided session."""
    client = db.query(ClientModel).filter(ClientModel.id == record_id).first()
    if client:
        return client, client.sheet_row_number
    return None


def get_clients_from_postgresql(
    db: Session,
    status: Optional[str] = None,
    currency: Optional[str] = None,
) -> List[Client]:
    """Get clients from PostgreSQL with optional filtering by payment_status and currency."""
    try:
        query = db.query(ClientModel)

        if status:
            query = query.filter(ClientModel.payment_status == status)

        if currency:
            query = query.filter(ClientModel.currency == currency)

        return query.all()
    except Exception:
        traceback.print_exc()
        return []
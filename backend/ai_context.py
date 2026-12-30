from collections import defaultdict
from datetime import date, datetime
import math
import re


def _parse_iso_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return datetime.strptime(str(value).strip()[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def _to_float(value) -> float:
    if value is None or value == "":
        return 0.0
    try:
        num = float(str(value).replace(",", "").strip())
        return num if math.isfinite(num) else 0.0
    except (ValueError, TypeError):
        return 0.0


def _clean_text(value, fallback: str = "-") -> str:
    if value is None:
        return fallback
    cleaned = re.sub(r"\s+", " ", str(value)).replace("|", "/").strip()
    return cleaned or fallback


def build_client_context(
    clients: list[dict],
    urgent_days: int = 15,
    max_rows: int = 50,
) -> str:
    today = date.today()
    paid_by_cur = defaultdict(float)
    unpaid_by_cur = defaultdict(float)
    overdue = []
    due_soon = []
    rows = []

    for c in clients:
        name = _clean_text(c.get("client_name"), "Unnamed")
        status = _clean_text(c.get("payment_status"), "Unpaid")
        is_paid = status.lower() == "paid"
        cur = _clean_text(c.get("currency"), "NPR").upper()
        amount = _to_float(c.get("amount"))
        expiry_str = _clean_text(c.get("expiry_date"), "")
        expiry_date = _parse_iso_date(expiry_str)

        if is_paid:
            paid_by_cur[cur] += amount
        else:
            unpaid_by_cur[cur] += amount

        if expiry_date:
            diff = (expiry_date - today).days
            if diff < 0:
                overdue.append(f"{name} ({expiry_str}, {status}, {cur} {amount:,.0f})")
            elif diff <= urgent_days:
                due_soon.append(f"{name} ({diff}d left, {status}, {cur} {amount:,.0f})")

        if len(rows) < max_rows:
            rows.append(
                f"- {name} | {_clean_text(c.get('service_type'))} | "
                f"{_clean_text(c.get('billing_cycle'))} | Due: {expiry_str or '-'} | "
                f"{cur} {amount:,.0f} | {status}"
            )

    def fmt(totals: dict[str, float]) -> str:
        if not totals:
            return "0"
        return ", ".join(f"{cur} {val:,.2f}" for cur, val in sorted(totals.items()))

    return (
        f"Today: {today.isoformat()}\n"
        f"Total clients: {len(clients)}\n"
        f"Total Paid: {fmt(paid_by_cur)}\n"
        f"Total Unpaid: {fmt(unpaid_by_cur)}\n"
        f"Overdue ({len(overdue)}): {', '.join(overdue) or 'None'}\n"
        f"Due within {urgent_days} days ({len(due_soon)}): {', '.join(due_soon) or 'None'}\n\n"
        f"Client list (showing {len(rows)} of {len(clients)}):\n" + "\n".join(rows)
    )
function escapeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  const str = String(value);
  // Allow explicit Excel text formulas like ="2026-12-20", otherwise guard leading formula triggers
  const safeStr =
    /^="[^"]*"$/.test(str) || !/^[=+\-@\t\r]/.test(str) ? str : `'${str}`;
  return `"${safeStr.replace(/"/g, '""')}"`;
}

function formatExpiryForCsv(expiryDateStr) {
  if (!expiryDateStr) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(expiryDateStr).trim());
  const cleanDate = match ? match[1] : String(expiryDateStr).trim();
  // Forces Excel to keep YYYY-MM-DD as literal text instead of reformatting into ######
  return `="${cleanDate}"`;
}

function buildCurrencySummaryRows(clients) {
  const totalsByCurrency = {};

  for (const c of clients) {
    const num = Number(c.amount);
    if (Number.isNaN(num)) continue;
    const cur = c.currency || "NPR";
    const isPaid = String(c.payment_status || "").toLowerCase() === "paid";

    if (!totalsByCurrency[cur]) {
      totalsByCurrency[cur] = { paid: 0, due: 0, total: 0 };
    }

    totalsByCurrency[cur].total += num;
    if (isPaid) {
      totalsByCurrency[cur].paid += num;
    } else {
      totalsByCurrency[cur].due += num;
    }
  }

  const currencies = Object.keys(totalsByCurrency);
  if (currencies.length === 0) return [];

  const summaryRows = [
    [],
    ["SUMMARY BY CURRENCY", "Paid", "Due", "Total"],
  ];

  for (const cur of currencies) {
    const t = totalsByCurrency[cur];
    summaryRows.push([cur, t.paid, t.due, t.total]);
  }

  return summaryRows;
}

export function exportClientsToCsv(clients, filename = null) {
  const headers = [
    "#",
    "Name",
    "Email",
    "Address",
    "Service Type",
    "Billing Cycle",
    "Expiry Date",
    "Description",
    "Unit",
    "Rate",
    "Amount",
    "Currency",
    "Payment Status",
  ];

  const dataRows = (clients || []).map((c, idx) => [
    idx + 1,
    c.client_name ?? c.name ?? "",
    c.email ?? "",
    c.address ?? "",
    c.service_type ?? "",
    c.billing_cycle ?? "",
    formatExpiryForCsv(c.expiry_date),
    c.description ?? "",
    c.unit ?? "",
    c.rate ?? "",
    c.amount ?? "",
    c.currency ?? "NPR",
    c.payment_status ?? "",
  ]);

  const summaryRows = buildCurrencySummaryRows(clients || []);
  const allRows = [headers, ...dataRows, ...summaryRows];

  const csvContent = allRows
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const today = new Date().toISOString().slice(0, 10);
  const resolvedName = filename || `clients-billing-${today}.csv`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", resolvedName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
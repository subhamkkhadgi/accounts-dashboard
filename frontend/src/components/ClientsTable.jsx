import React, { useState, useEffect } from "react";
import { EditClientModal } from "./EditClientModal";

const thStyle = {
  padding: "11px 14px",
  fontSize: 11.5,
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  color: "var(--muted, var(--text-muted, #94a3b8))",
  borderBottom: "1px solid var(--border, #23304a)",
  whiteSpace: "nowrap",
  background: "var(--surface-elevated, var(--bg))",
};

const tdStyle = {
  padding: "10px 14px",
  fontSize: 13,
  lineHeight: 1.45,
  color: "var(--text, #f1f5f9)",
  verticalAlign: "middle",
};

const stickyColWidth = 46;

const stickyHeaderBase = {
  position: "sticky",
  zIndex: 3,
  background: "var(--surface-elevated, #111827)",
};

const stickyCellBase = {
  position: "sticky",
  zIndex: 2,
};

function formatNumber(value) {
  if (value === null || value === undefined || value === "") return "-";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return num.toLocaleString();
}

function formatDateIso(year, monthIndex, day) {
  const maxDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDay);
  const y = String(year).padStart(4, "0");
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(clampedDay).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function advanceExpiryDate(currentExpiry, billingCycle) {
  const normalizedCycle = String(billingCycle || "").trim().toLowerCase();
  let monthsToAdd = 0;
  if (normalizedCycle === "monthly") monthsToAdd = 1;
  else if (normalizedCycle === "quarterly") monthsToAdd = 3;
  else if (normalizedCycle === "yearly" || normalizedCycle === "annually") {
    monthsToAdd = 12;
  }

  if (!monthsToAdd) return null;

  let year;
  let monthIndex;
  let day;

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(currentExpiry || "").trim());
  if (match) {
    year = Number(match[1]);
    monthIndex = Number(match[2]) - 1;
    day = Number(match[3]);
  } else {
    const now = new Date();
    year = now.getFullYear();
    monthIndex = now.getMonth();
    day = now.getDate();
  }

  const totalMonths = year * 12 + monthIndex + monthsToAdd;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonthIndex = totalMonths % 12;

  return formatDateIso(nextYear, nextMonthIndex, day);
}

function buildRenewalPatch(client) {
  const nextExpiry = advanceExpiryDate(client.expiry_date, client.billing_cycle);
  if (!nextExpiry) return null;

  const patch = {
    expiry_date: nextExpiry,
    payment_status: "Unpaid",
  };

  const u = Number(client.unit);
  const r = Number(client.rate);
  if (
    client.unit !== null &&
    client.unit !== undefined &&
    String(client.unit).trim() !== "" &&
    client.rate !== null &&
    client.rate !== undefined &&
    String(client.rate).trim() !== "" &&
    !Number.isNaN(u) &&
    !Number.isNaN(r)
  ) {
    patch.unit = String(u);
    patch.rate = String(r);
    patch.amount = String(u * r);
  }

  return patch;
}

function getExpiryUrgency(expiryDateStr) {
  if (!expiryDateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(expiryDateStr).trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const expiryUtc = Date.UTC(year, month, day);

  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((expiryUtc - todayUtc) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      label: "Overdue",
      color: "#f87171",
      bg: "rgba(239, 68, 68, 0.14)",
      border: "rgba(239, 68, 68, 0.35)",
    };
  }
  if (diffDays <= 15) {
    return {
      label: diffDays === 0 ? "Today" : `${diffDays}d left`,
      color: "#fbbf24",
      bg: "rgba(245, 158, 11, 0.14)",
      border: "rgba(245, 158, 11, 0.35)",
    };
  }
  return null;
}

function PaymentBadge({ status, onClick, disabled, isUpdating }) {
  const normalized = String(status || "").toLowerCase();
  const isPaid = normalized === "paid";
  const label = isUpdating ? "Updating..." : status || "-";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      title={onClick ? `Click to mark as ${isPaid ? "Unpaid" : "Paid"}` : undefined}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: "nowrap",
        cursor: onClick && !disabled ? "pointer" : "default",
        opacity: disabled ? 0.65 : 1,
        color: isPaid ? "#34d399" : "#fbbf24",
        background: isPaid
          ? "rgba(16, 185, 129, 0.14)"
          : "rgba(245, 158, 11, 0.14)",
        border: `1px solid ${
          isPaid ? "rgba(16, 185, 129, 0.35)" : "rgba(245, 158, 11, 0.35)"
        }`,
        transition: "opacity 0.15s ease, transform 0.1s ease",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: isPaid ? "#10b981" : "#f59e0b",
        }}
      />
      {label}
    </button>
  );
}

function BillingBadge({ cycle }) {
  if (!cycle) return <span style={{ opacity: 0.5 }}>-</span>;
  return (
    <span
      style={{
        display: "inline-block",
        padding: "3px 9px",
        borderRadius: 6,
        fontSize: 12,
        fontWeight: 500,
        whiteSpace: "nowrap",
        color: "var(--text, #f1f5f9)",
        background: "rgba(148, 163, 184, 0.12)",
        border: "1px solid var(--border, rgba(148, 163, 184, 0.25))",
      }}
    >
      {cycle}
    </span>
  );
}

export function ClientsTable({
  clients = [],
  loading,
  error,
  onToggleStatus,
  onUpdateField,
  onDelete,
}) {
  const [hoveredId, setHoveredId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [pendingDeleteClient, setPendingDeleteClient] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [renewingId, setRenewingId] = useState(null);
  const [editingClient, setEditingClient] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    setEditingClient(null);
    setPendingDeleteClient(null);
  }, [clients]);

  useEffect(() => {
    if (!pendingDeleteClient) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && deletingId === null) {
        setPendingDeleteClient(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingDeleteClient, deletingId]);

  const handleToggle = async (client) => {
    if (!onToggleStatus || !client || client.id === undefined || client.id === null) {
      return;
    }
    setTogglingId(client.id);
    try {
      await onToggleStatus(client);
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    const id = pendingDeleteClient?.id;
    if (!onDelete || id === undefined || id === null) return;
    setDeletingId(id);
    try {
      await onDelete(id);
      setPendingDeleteClient(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleRenew = async (client) => {
    if (!onUpdateField || !client || client.id === undefined || client.id === null) {
      return;
    }
    const renewalPatch = buildRenewalPatch(client);
    if (!renewalPatch) return;

    setRenewingId(client.id);
    try {
      await onUpdateField(client.id, renewalPatch, client);
    } finally {
      setRenewingId(null);
    }
  };

  const handleOpenEdit = (client) => {
    if (!client || client.id === undefined || client.id === null) return;
    setPendingDeleteClient(null);
    setEditingClient(client);
  };

  const handleSaveModalEdit = async (client, patch) => {
    if (!client || !onUpdateField) {
      setEditingClient(null);
      return;
    }

    setSavingEdit(true);
    try {
      await onUpdateField(client.id, patch, client);
      setEditingClient(null);
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          padding: 36,
          textAlign: "center",
          fontSize: 13.5,
          color: "var(--muted, var(--text-muted, #94a3b8))",
        }}
      >
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          padding: 24,
          textAlign: "center",
          fontSize: 13.5,
          color: "var(--danger, #ef4444)",
        }}
      >
        {error}
      </div>
    );
  }

  if (!Array.isArray(clients) || clients.length === 0) {
    return (
      <div
        style={{
          padding: 36,
          textAlign: "center",
          fontSize: 13.5,
          color: "var(--muted, var(--text-muted, #94a3b8))",
        }}
      >
        No clients found
      </div>
    );
  }

  return (
    <>
      <div
        style={{
          overflowX: "auto",
          border: "1px solid var(--border, #23304a)",
          borderRadius: 8,
          background: "var(--surface, var(--bg))",
        }}
      >
        <table
          style={{
            width: "100%",
            borderCollapse: "separate",
            borderSpacing: 0,
            tableLayout: "auto",
            minWidth: 1180,
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  ...thStyle,
                  ...stickyHeaderBase,
                  textAlign: "left",
                  width: stickyColWidth,
                  minWidth: stickyColWidth,
                  left: 0,
                }}
              >
                #
              </th>
              <th
                style={{
                  ...thStyle,
                  ...stickyHeaderBase,
                  textAlign: "left",
                  left: stickyColWidth,
                  borderRight: "1px solid var(--border, #23304a)",
                  boxShadow: "4px 0 10px rgba(0, 0, 0, 0.22)",
                }}
              >
                Name
              </th>
              <th style={{ ...thStyle, textAlign: "left" }}>Email</th>
              <th style={{ ...thStyle, textAlign: "left" }}>Address</th>
              <th style={{ ...thStyle, textAlign: "left" }}>Service Type</th>
              <th style={{ ...thStyle, textAlign: "left" }}>Billing Cycle</th>
              <th style={{ ...thStyle, textAlign: "left" }}>Expiry Date</th>
              <th style={{ ...thStyle, textAlign: "left" }}>Description</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Unit</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Rate</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Amount</th>
              <th style={{ ...thStyle, textAlign: "center" }}>Currency</th>
              <th style={{ ...thStyle, textAlign: "left" }}>Payment Status</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client, index) => {
              const seqIndex = index + 1;
              const rowKey = client.id ?? seqIndex;
              const isHovered = hoveredId === rowKey;
              const isToggling = togglingId === client.id;
              const isDeleting = deletingId === client.id;
              const isRenewing = renewingId === client.id;
              const isRowBeingEdited = editingClient?.id === client.id;
              const rowBusy = isToggling || isDeleting || isRenewing || savingEdit;

              const nextRenewalDate = advanceExpiryDate(
                client.expiry_date,
                client.billing_cycle
              );
              const canRenew = Boolean(nextRenewalDate && onUpdateField);

              const rowBg = isRowBeingEdited
                ? "#151b33"
                : isHovered
                ? "#161e31"
                : "#0f1624";

              const rowBorderTop =
                index === 0 ? "none" : "1px solid var(--border, #23304a)";
              const expiryUrgency = getExpiryUrgency(client.expiry_date);

              return (
                <tr
                  key={rowKey}
                  data-client-id={client.id}
                  onMouseEnter={() => setHoveredId(rowKey)}
                  onMouseLeave={() => setHoveredId(null)}
                  style={{
                    background: isRowBeingEdited
                      ? "rgba(99, 102, 241, 0.08)"
                      : isHovered
                      ? "var(--surface-hover, rgba(255, 255, 255, 0.03))"
                      : "transparent",
                    color: "var(--text, #f1f5f9)",
                    transition: "background 0.15s ease",
                  }}
                >
                  {/* Sticky # */}
                  <td
                    style={{
                      ...tdStyle,
                      ...stickyCellBase,
                      textAlign: "left",
                      width: stickyColWidth,
                      minWidth: stickyColWidth,
                      left: 0,
                      background: rowBg,
                      borderTop: rowBorderTop,
                      color: "var(--muted, var(--text-muted, #94a3b8))",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {seqIndex}
                  </td>

                  {/* Sticky Name */}
                  <td
                    style={{
                      ...tdStyle,
                      ...stickyCellBase,
                      textAlign: "left",
                      left: stickyColWidth,
                      background: rowBg,
                      borderTop: rowBorderTop,
                      borderRight: "1px solid var(--border, #23304a)",
                      boxShadow: "4px 0 10px rgba(0, 0, 0, 0.22)",
                      fontWeight: 600,
                    }}
                  >
                    <div style={{ maxWidth: 185 }}>{client.client_name ?? "-"}</div>
                  </td>

                  {/* Email */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "left",
                      color: "var(--muted, var(--text-muted, #cbd5e1))",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {client.client_email ?? "-"}
                  </td>

                  {/* Address */}
                  <td style={{ ...tdStyle, borderTop: rowBorderTop, textAlign: "left" }}>
                    <div style={{ maxWidth: 160 }}>{client.client_address ?? "-"}</div>
                  </td>

                  {/* Service Type */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "left",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {client.service_type ?? "-"}
                  </td>

                  {/* Billing Cycle */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "left",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <BillingBadge cycle={client.billing_cycle} />
                  </td>

                  {/* Expiry Date + Urgency Badge */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "left",
                      whiteSpace: "nowrap",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <span>{client.expiry_date ?? "-"}</span>
                      {expiryUrgency && (
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: expiryUrgency.color,
                            background: expiryUrgency.bg,
                            border: `1px solid ${expiryUrgency.border}`,
                          }}
                        >
                          {expiryUrgency.label}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Description */}
                  <td style={{ ...tdStyle, borderTop: rowBorderTop, textAlign: "left" }}>
                    <div
                      title={client.description || undefined}
                      style={{
                        maxWidth: 230,
                        color: "var(--muted, var(--text-muted, #cbd5e1))",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {client.description ?? "-"}
                    </div>
                  </td>

                  {/* Unit */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatNumber(client.unit)}
                  </td>

                  {/* Rate */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatNumber(client.rate)}
                  </td>

                  {/* Amount */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "right",
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatNumber(client.amount)}
                  </td>

                  {/* Currency */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "center",
                      fontSize: 12,
                      fontWeight: 600,
                      color: "var(--muted, var(--text-muted, #94a3b8))",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {client.currency ?? "-"}
                  </td>

                  {/* Payment Status */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "left",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <PaymentBadge
                      status={client.payment_status}
                      onClick={onToggleStatus ? () => handleToggle(client) : undefined}
                      disabled={rowBusy}
                      isUpdating={isToggling}
                    />
                  </td>

                  {/* Actions */}
                  <td
                    style={{
                      ...tdStyle,
                      borderTop: rowBorderTop,
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      {canRenew && (
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => handleRenew(client)}
                          title={`Renew expiry to ${nextRenewalDate} and mark Unpaid`}
                          style={{
                            padding: "5px 10px",
                            border: "1px solid rgba(16, 185, 129, 0.35)",
                            borderRadius: 6,
                            background: "rgba(16, 185, 129, 0.12)",
                            color: "#34d399",
                            fontSize: 12,
                            fontWeight: 500,
                            cursor: rowBusy ? "not-allowed" : "pointer",
                            opacity: rowBusy ? 0.55 : 1,
                          }}
                        >
                          {isRenewing ? "Renewing..." : "Renew"}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={rowBusy || !onUpdateField}
                        onClick={() => handleOpenEdit(client)}
                        style={{
                          padding: "5px 10px",
                          border: "1px solid var(--border, #334568)",
                          borderRadius: 6,
                          background: "rgba(99, 102, 241, 0.1)",
                          color: "var(--text, #f1f5f9)",
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: rowBusy || !onUpdateField ? "not-allowed" : "pointer",
                          opacity: rowBusy || !onUpdateField ? 0.55 : 1,
                        }}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => setPendingDeleteClient(client)}
                        style={{
                          padding: "5px 11px",
                          border: "1px solid rgba(239, 68, 68, 0.35)",
                          borderRadius: 6,
                          background: "rgba(239, 68, 68, 0.1)",
                          color: "var(--danger, #f87171)",
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: rowBusy ? "not-allowed" : "pointer",
                          opacity: rowBusy ? 0.6 : 1,
                        }}
                      >
                        {isDeleting ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <EditClientModal
        client={editingClient}
        isSaving={savingEdit}
        onClose={() => {
          if (!savingEdit) setEditingClient(null);
        }}
        onSave={handleSaveModalEdit}
      />

      {pendingDeleteClient && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (deletingId === null) setPendingDeleteClient(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            background: "rgba(0, 0, 0, 0.62)",
            backdropFilter: "blur(2px)",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 400,
              padding: 20,
              borderRadius: 10,
              border: "1px solid var(--border, #23304a)",
              background: "var(--surface-elevated, #111827)",
              color: "var(--text, #f1f5f9)",
              boxShadow: "0 16px 40px rgba(0, 0, 0, 0.45)",
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 650 }}>Delete Client?</div>
            <p
              style={{
                margin: "8px 0 0",
                fontSize: 13.5,
                lineHeight: 1.5,
                color: "var(--muted, #94a3b8)",
              }}
            >
              Are you sure you want to delete{" "}
              <strong style={{ color: "var(--text, #f1f5f9)" }}>
                {pendingDeleteClient.client_name || "this client"}
              </strong>
              ? This action cannot be undone.
            </p>

            <div
              style={{
                marginTop: 18,
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
              }}
            >
              <button
                type="button"
                disabled={deletingId !== null}
                onClick={() => setPendingDeleteClient(null)}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid var(--border, #23304a)",
                  background: "transparent",
                  color: "var(--text, #f1f5f9)",
                  fontSize: 12.5,
                  fontWeight: 500,
                  cursor: deletingId !== null ? "not-allowed" : "pointer",
                  opacity: deletingId !== null ? 0.6 : 1,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingId !== null}
                onClick={handleConfirmDelete}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid rgba(239, 68, 68, 0.55)",
                  background: "rgba(239, 68, 68, 0.22)",
                  color: "var(--danger, #f87171)",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: deletingId !== null ? "not-allowed" : "pointer",
                  opacity: deletingId !== null ? 0.6 : 1,
                }}
              >
                {deletingId !== null ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
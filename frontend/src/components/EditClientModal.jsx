import React, { useState, useEffect } from "react";

const modalInputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "8px 10px",
  borderRadius: 6,
  border: "1px solid var(--border, #2c3e5e)",
  background: "var(--bg, #0b0f17)",
  color: "var(--text, #f1f5f9)",
  fontSize: 13,
  lineHeight: 1.4,
  outline: "none",
};

const modalLabelStyle = {
  display: "block",
  marginBottom: 5,
  fontSize: 12,
  fontWeight: 500,
  color: "var(--muted, #94a3b8)",
};

const NUMERIC_FIELDS = new Set(["unit", "rate", "amount"]);

function createDraftFromClient(client) {
  const rawExpiry = String(client.expiry_date ?? "").trim();
  const dateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(rawExpiry);

  return {
    client_name: client.client_name ?? "",
    client_email: client.client_email ?? "",
    client_address: client.client_address ?? "",
    service_type: client.service_type ?? "",
    billing_cycle: client.billing_cycle ?? "monthly",
    expiry_date: dateMatch ? dateMatch[1] : rawExpiry,
    description: client.description ?? "",
    unit: client.unit !== null && client.unit !== undefined ? String(client.unit) : "1",
    rate: client.rate !== null && client.rate !== undefined ? String(client.rate) : "0",
    amount:
      client.amount !== null && client.amount !== undefined
        ? String(client.amount)
        : "0",
    currency: client.currency ?? "NPR",
  };
}

function normalizeComparable(field, val) {
  if (NUMERIC_FIELDS.has(field)) {
    const trimmed = String(val ?? "").trim();
    if (trimmed === "") return "";
    const num = Number(trimmed);
    return Number.isNaN(num) ? trimmed : String(num);
  }
  return String(val ?? "").trim();
}

function buildRowPatch(client, draft) {
  const patch = {};

  const fields = [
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
  ];

  for (const field of fields) {
    const draftVal = draft[field];
    const origVal = client[field];
    if (normalizeComparable(field, draftVal) !== normalizeComparable(field, origVal)) {
      if (NUMERIC_FIELDS.has(field)) {
        const fallback = field === "unit" ? "1" : "0";
        const trimmed = String(draftVal ?? "").trim();
        patch[field] =
          trimmed === ""
            ? fallback
            : String(Number.isNaN(Number(trimmed)) ? trimmed : Number(trimmed));
      } else if (field === "client_name") {
        const trimmed = String(draftVal ?? "").trim();
        patch[field] = trimmed || client.client_name;
      } else if (field === "currency") {
        patch[field] = draftVal || "NPR";
      } else if (field === "billing_cycle" || field === "expiry_date") {
        patch[field] = draftVal || null;
      } else {
        const trimmed = String(draftVal ?? "").trim();
        patch[field] = trimmed === "" ? null : trimmed;
      }
    }
  }

  for (const numField of NUMERIC_FIELDS) {
    if (numField in patch) {
      patch[numField] = String(patch[numField]);
    }
  }

  return patch;
}

export function EditClientModal({ client, isSaving, onClose, onSave }) {
  const [draft, setDraft] = useState(() => (client ? createDraftFromClient(client) : null));
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    setDraft(client ? createDraftFromClient(client) : null);
    setSubmitError("");
  }, [client]);

  useEffect(() => {
    if (!client) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isSaving) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [client, isSaving, onClose]);

  if (!client || !draft) return null;

  const handleFieldChange = (field, value) => {
    setSubmitError("");
    setDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [field]: value };

      if (field === "unit" || field === "rate") {
        const unitStr = field === "unit" ? value : next.unit;
        const rateStr = field === "rate" ? value : next.rate;
        const u = Number(unitStr);
        const r = Number(rateStr);
        if (
          String(unitStr).trim() !== "" &&
          String(rateStr).trim() !== "" &&
          !Number.isNaN(u) &&
          !Number.isNaN(r)
        ) {
          next.amount = String(u * r);
        }
      }

      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!String(draft.client_name || "").trim()) {
      setSubmitError("Client name is required.");
      return;
    }

    const patch = buildRowPatch(client, draft);
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }

    try {
      await onSave(client, patch);
    } catch (err) {
      setSubmitError(err?.message || "Failed to update client.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-client-modal-title"
      onClick={() => {
        if (!isSaving) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "rgba(0, 0, 0, 0.68)",
        backdropFilter: "blur(3px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 620,
          maxHeight: "90vh",
          overflowY: "auto",
          padding: 22,
          borderRadius: 12,
          border: "1px solid var(--border, #23304a)",
          background: "var(--surface-elevated, #111827)",
          color: "var(--text, #f1f5f9)",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <div>
            <h3 id="edit-client-modal-title" style={{ margin: 0, fontSize: 17, fontWeight: 650 }}>
              Edit Client
            </h3>
            <div style={{ marginTop: 2, fontSize: 12, color: "var(--muted, #94a3b8)" }}>
              ID #{client.id ?? "-"}
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Close modal"
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              border: "1px solid var(--border, #23304a)",
              background: "transparent",
              color: "var(--muted, #94a3b8)",
              fontSize: 14,
              cursor: isSaving ? "not-allowed" : "pointer",
            }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 14,
            }}
          >
            <div>
              <label style={modalLabelStyle} htmlFor="edit-client-name">
                Name
              </label>
              <input
                id="edit-client-name"
                type="text"
                value={draft.client_name}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("client_name", e.target.value)}
                style={modalInputStyle}
                required
              />
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-client-email">
                Email
              </label>
              <input
                id="edit-client-email"
                type="email"
                value={draft.client_email}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("client_email", e.target.value)}
                style={modalInputStyle}
              />
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-client-address">
                Address
              </label>
              <input
                id="edit-client-address"
                type="text"
                value={draft.client_address}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("client_address", e.target.value)}
                style={modalInputStyle}
              />
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-service-type">
                Service Type
              </label>
              <input
                id="edit-service-type"
                type="text"
                value={draft.service_type}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("service_type", e.target.value)}
                style={modalInputStyle}
              />
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-billing-cycle">
                Billing Cycle
              </label>
              <select
                id="edit-billing-cycle"
                value={draft.billing_cycle}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("billing_cycle", e.target.value)}
                style={modalInputStyle}
              >
                <option value="monthly">monthly</option>
                <option value="quarterly">quarterly</option>
                <option value="yearly">yearly</option>
              </select>
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-expiry-date">
                Expiry Date
              </label>
              <input
                id="edit-expiry-date"
                type="date"
                value={draft.expiry_date}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("expiry_date", e.target.value)}
                style={modalInputStyle}
              />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <label style={modalLabelStyle} htmlFor="edit-description">
              Description
            </label>
            <textarea
              id="edit-description"
              rows={3}
              value={draft.description}
              disabled={isSaving}
              onChange={(e) => handleFieldChange("description", e.target.value)}
              style={{ ...modalInputStyle, resize: "vertical" }}
            />
          </div>

          <div
            style={{
              marginTop: 14,
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: 12,
            }}
          >
            <div>
              <label style={modalLabelStyle} htmlFor="edit-unit">
                Unit
              </label>
              <input
                id="edit-unit"
                type="number"
                step="any"
                value={draft.unit}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("unit", e.target.value)}
                style={modalInputStyle}
              />
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-rate">
                Rate
              </label>
              <input
                id="edit-rate"
                type="number"
                step="any"
                value={draft.rate}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("rate", e.target.value)}
                style={modalInputStyle}
              />
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-amount">
                Amount
              </label>
              <input
                id="edit-amount"
                type="number"
                step="any"
                value={draft.amount}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("amount", e.target.value)}
                style={modalInputStyle}
              />
            </div>

            <div>
              <label style={modalLabelStyle} htmlFor="edit-currency">
                Currency
              </label>
              <select
                id="edit-currency"
                value={draft.currency}
                disabled={isSaving}
                onChange={(e) => handleFieldChange("currency", e.target.value)}
                style={modalInputStyle}
              >
                <option value="NPR">NPR</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          {submitError && (
            <div
              style={{
                marginTop: 12,
                fontSize: 12.5,
                color: "var(--danger, #f87171)",
              }}
            >
              {submitError}
            </div>
          )}

          <div
            style={{
              marginTop: 20,
              display: "flex",
              justifyContent: "flex-end",
              gap: 8,
            }}
          >
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              style={{
                padding: "7px 14px",
                borderRadius: 6,
                border: "1px solid var(--border, #23304a)",
                background: "transparent",
                color: "var(--text, #f1f5f9)",
                fontSize: 13,
                fontWeight: 500,
                cursor: isSaving ? "not-allowed" : "pointer",
                opacity: isSaving ? 0.6 : 1,
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !onSave}
              style={{
                padding: "7px 15px",
                borderRadius: 6,
                border: "1px solid var(--accent, #6366f1)",
                background: "var(--accent, #6366f1)",
                color: "#fff",
                fontSize: 13,
                fontWeight: 600,
                cursor: isSaving ? "not-allowed" : "pointer",
                opacity: isSaving ? 0.65 : 1,
              }}
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditClientModal;
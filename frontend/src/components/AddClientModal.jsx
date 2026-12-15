import React, { useState, useEffect } from "react";

const INITIAL_FORM = {
  client_name: "",
  client_email: "",
  client_address: "",
  service_type: "",
  billing_cycle: "monthly",
  expiry_date: "",
  description: "",
  unit: "1",
  rate: "",
  amount: "",
  currency: "NPR",
  payment_status: "Unpaid",
};

const fieldStyle = {
  width: "100%",
  minWidth: 0,
  margin: 0,
  boxSizing: "border-box",
  padding: "7px 10px",
  borderRadius: 6,
  border: "1px solid var(--border)",
  background: "var(--bg)",
  color: "var(--text)",
  fontSize: 13.5,
  lineHeight: 1.35,
  outline: "none",
};

const labelStyle = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  minWidth: 0,
  margin: 0,
  gap: 4,
  fontSize: 12.5,
  fontWeight: 500,
  textAlign: "left",
  color: "var(--text)",
};

const twoColStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 12,
  minWidth: 0,
};

export function AddClientModal({ isOpen, onClose, onCreate }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setForm(INITIAL_FORM);
      setFormError(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "unit" || name === "rate") {
        const u = Number(name === "unit" ? value : next.unit);
        const r = Number(name === "rate" ? value : next.rate);
        const hasUnit =
          name === "unit" ? value !== "" : String(next.unit) !== "";
        const hasRate =
          name === "rate" ? value !== "" : String(next.rate) !== "";
        if (hasUnit && hasRate && !Number.isNaN(u) && !Number.isNaN(r)) {
          next.amount = String(u * r);
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    const numericUnit = Number(form.unit);
    const numericRate = Number(form.rate);
    const computedAmount =
      String(form.unit) !== "" &&
      String(form.rate) !== "" &&
      !Number.isNaN(numericUnit) &&
      !Number.isNaN(numericRate)
        ? String(numericUnit * numericRate)
        : "0";

    const payload = {
      client_name: form.client_name.trim(),
      client_email: form.client_email.trim() || null,
      client_address: form.client_address.trim() || null,
      service_type: form.service_type.trim() || null,
      billing_cycle: form.billing_cycle || null,
      expiry_date: form.expiry_date || null,
      description: form.description.trim() || null,
      unit: String(form.unit ?? "").trim() === "" ? "1" : String(form.unit),
      rate: String(form.rate ?? "").trim() === "" ? "0" : String(form.rate),
      amount:
        String(form.amount ?? "").trim() === ""
          ? computedAmount
          : String(form.amount),
      currency: form.currency || "NPR",
      payment_status: form.payment_status || "Unpaid",
    };

    try {
      await onCreate(payload);
      onClose();
    } catch (err) {
      setFormError(err.message || "Failed to create client");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.7)",
        backdropFilter: "blur(2px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        zIndex: 50,
        boxSizing: "border-box",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-client-title"
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight: "94vh",
          display: "flex",
          flexDirection: "column",
          background: "var(--bg)",
          color: "var(--text)",
          border: "1px solid var(--border)",
          borderRadius: 10,
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55)",
          overflow: "hidden",
          boxSizing: "border-box",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 20px",
            borderBottom: "1px solid var(--border)",
            flexShrink: 0,
          }}
        >
          <div style={{ textAlign: "left" }}>
            <h3 id="add-client-title" style={{ margin: 0, fontSize: 17 }}>
              Add Client
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, opacity: 0.7 }}>
              Create a new client record and billing entry.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              border: "1px solid var(--border)",
              background: "transparent",
              color: "var(--text)",
              fontSize: 18,
              lineHeight: 1,
              cursor: submitting ? "not-allowed" : "pointer",
              flexShrink: 0,
            }}
          >
            &times;
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minHeight: 0,
            minWidth: 0,
          }}
        >
          <div
            style={{
              padding: "14px 20px",
              overflowY: "auto",
              overflowX: "hidden",
              display: "flex",
              flexDirection: "column",
              gap: 11,
              minWidth: 0,
              boxSizing: "border-box",
            }}
          >
            {formError && (
              <div
                style={{
                  padding: "8px 12px",
                  border: "1px solid var(--danger)",
                  background: "var(--danger-light, rgba(239, 68, 68, 0.12))",
                  borderRadius: 6,
                  color: "var(--danger)",
                  fontSize: 12.5,
                  lineHeight: 1.4,
                  textAlign: "left",
                }}
              >
                {formError}
              </div>
            )}

            <label style={labelStyle}>
              <span>
                Client Name <span style={{ color: "var(--danger)" }}>*</span>
              </span>
              <input
                type="text"
                name="client_name"
                required
                placeholder="e.g. Everest Cloud Solutions"
                value={form.client_name}
                onChange={handleChange}
                style={fieldStyle}
              />
            </label>

            <div style={twoColStyle}>
              <label style={labelStyle}>
                <span>Email</span>
                <input
                  type="email"
                  name="client_email"
                  placeholder="accounts@example.com"
                  value={form.client_email}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </label>

              <label style={labelStyle}>
                <span>Address</span>
                <input
                  type="text"
                  name="client_address"
                  placeholder="e.g. Jhamsikhel, Lalitpur"
                  value={form.client_address}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </label>
            </div>

            <div style={twoColStyle}>
              <label style={labelStyle}>
                <span>Service Type</span>
                <input
                  type="text"
                  name="service_type"
                  placeholder="e.g. domain_hosting"
                  value={form.service_type}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </label>

              <label style={labelStyle}>
                <span>Billing Cycle</span>
                <select
                  name="billing_cycle"
                  value={form.billing_cycle}
                  onChange={handleChange}
                  style={fieldStyle}
                >
                  <option value="monthly">monthly</option>
                  <option value="quarterly">quarterly</option>
                  <option value="yearly">yearly</option>
                </select>
              </label>
            </div>

            <div style={twoColStyle}>
              <label style={labelStyle}>
                <span>Expiry Date</span>
                <input
                  type="date"
                  name="expiry_date"
                  value={form.expiry_date}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </label>

              <label style={labelStyle}>
                <span>Payment Status</span>
                <select
                  name="payment_status"
                  value={form.payment_status}
                  onChange={handleChange}
                  style={fieldStyle}
                >
                  <option value="Paid">Paid</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </label>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: 10,
                minWidth: 0,
              }}
            >
              <label style={labelStyle}>
                <span>Unit</span>
                <input
                  type="number"
                  step="any"
                  name="unit"
                  value={form.unit}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </label>

              <label style={labelStyle}>
                <span>Rate</span>
                <input
                  type="number"
                  step="any"
                  name="rate"
                  placeholder="0"
                  value={form.rate}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </label>

              <label style={labelStyle}>
                <span>Amount</span>
                <input
                  type="number"
                  step="any"
                  name="amount"
                  placeholder="0"
                  value={form.amount}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </label>

              <label style={labelStyle}>
                <span>Currency</span>
                <select
                  name="currency"
                  value={form.currency}
                  onChange={handleChange}
                  style={fieldStyle}
                >
                  <option value="NPR">NPR</option>
                  <option value="USD">USD</option>
                </select>
              </label>
            </div>

            <label style={labelStyle}>
              <span>Description</span>
              <textarea
                rows={2}
                name="description"
                placeholder="Notes about hosting, renewal terms, or scope..."
                value={form.description}
                onChange={handleChange}
                style={{ ...fieldStyle, resize: "none" }}
              />
            </label>
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 10,
              padding: "12px 20px",
              borderTop: "1px solid var(--border)",
              background: "var(--bg)",
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              style={{
                padding: "8px 14px",
                borderRadius: 6,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text)",
                fontSize: 13.5,
                cursor: submitting ? "not-allowed" : "pointer",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: "8px 16px",
                borderRadius: 6,
                border: "1px solid var(--accent)",
                background: "var(--accent)",
                color: "#fff",
                fontSize: 13.5,
                fontWeight: 500,
                cursor: submitting ? "not-allowed" : "pointer",
              }}
            >
              {submitting ? "Saving..." : "Save Client"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
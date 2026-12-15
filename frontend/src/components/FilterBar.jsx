import React, { useState, useEffect } from "react";

const FILTER_DEBOUNCE_MS = 300;

const controlStyle = {
  padding: "7px 10px",
  border: "1px solid var(--border)",
  borderRadius: 6,
  background: "var(--surface, var(--bg))",
  color: "var(--text)",
  fontSize: 13,
  lineHeight: 1.35,
  boxSizing: "border-box",
};

const chipBaseStyle = {
  padding: "4px 11px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 500,
  cursor: "pointer",
  transition: "all 0.15s ease",
  lineHeight: 1.3,
};

export function FilterBar({ onFilterChange, onExpiryFilterChange }) {
  const [q, setQ] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [billingCycle, setBillingCycle] = useState("");
  const [currency, setCurrency] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [order, setOrder] = useState("asc");
  const [quickFilter, setQuickFilter] = useState("all"); // "all" | "unpaid" | "expiring"

  const buildParams = (searchValue) => ({
    q: searchValue.trim() ? searchValue.trim() : undefined,
    payment_status: paymentStatus || undefined,
    service_type: serviceType || undefined,
    billing_cycle: billingCycle || undefined,
    currency: currency || undefined,
    sort_by: sortBy || undefined,
    order: sortBy ? order || "asc" : undefined,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      onFilterChange(buildParams(q));
    }, FILTER_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [q, paymentStatus, serviceType, billingCycle, currency, sortBy, order, onFilterChange]);

  useEffect(() => {
    if (typeof onExpiryFilterChange === "function") {
      onExpiryFilterChange(quickFilter === "expiring" ? "urgent" : "all");
    }
  }, [quickFilter, onExpiryFilterChange]);

  const handleSelectChip = (chip) => {
    setQuickFilter(chip);
    if (chip === "all") {
      setPaymentStatus("");
    } else if (chip === "unpaid") {
      setPaymentStatus("Unpaid");
    } else if (chip === "expiring") {
      if (paymentStatus === "Unpaid") {
        setPaymentStatus("");
      }
    }
  };

  const handleStatusDropdownChange = (e) => {
    const nextStatus = e.target.value;
    setPaymentStatus(nextStatus);
    if (nextStatus === "Unpaid") {
      setQuickFilter("unpaid");
    } else if (quickFilter === "unpaid") {
      setQuickFilter("all");
    }
  };

  const handleReset = () => {
    setQ("");
    setPaymentStatus("");
    setServiceType("");
    setBillingCycle("");
    setCurrency("");
    setSortBy("");
    setOrder("asc");
    setQuickFilter("all");
    onFilterChange({});
  };

  const getChipStyle = (isActive) => ({
    ...chipBaseStyle,
    border: isActive
      ? "1px solid var(--accent, #6366f1)"
      : "1px solid var(--border, #23304a)",
    background: isActive
      ? "rgba(99, 102, 241, 0.16)"
      : "transparent",
    color: isActive ? "#a5b4fc" : "var(--text)",
    fontWeight: isActive ? 600 : 500,
  });

  const isAllActive = quickFilter === "all" && !paymentStatus;
  const isUnpaidActive = quickFilter === "unpaid" && paymentStatus === "Unpaid";
  const isExpiringActive = quickFilter === "expiring";

  return (
    <div style={{ background: "var(--bg)", padding: 12, borderRadius: 8 }}>
      {/* Quick Filter Chips Row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 10,
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            color: "var(--muted, #94a3b8)",
            marginRight: 2,
          }}
        >
          Quick Views:
        </span>
        <button
          type="button"
          onClick={() => handleSelectChip("all")}
          style={getChipStyle(isAllActive)}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => handleSelectChip("unpaid")}
          style={getChipStyle(isUnpaidActive)}
        >
          Unpaid
        </button>
        <button
          type="button"
          onClick={() => handleSelectChip("expiring")}
          style={getChipStyle(isExpiringActive)}
        >
          Overdue / Due Soon
        </button>
      </div>

      {/* Main Filter & Sort Row */}
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          placeholder="Search..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{
            ...controlStyle,
            flex: "1 1 160px",
            minWidth: 150,
          }}
        />

        <select
          value={paymentStatus}
          onChange={handleStatusDropdownChange}
          style={{ ...controlStyle, width: 136 }}
        >
          <option value="">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Unpaid">Unpaid</option>
        </select>

        <select
          value={serviceType}
          onChange={(e) => setServiceType(e.target.value)}
          style={{ ...controlStyle, width: 150 }}
        >
          <option value="">All Services</option>
          <option value="Web Design">Web Design</option>
          <option value="App Development">App Development</option>
          <option value="Consulting">Consulting</option>
        </select>

        <select
          value={billingCycle}
          onChange={(e) => setBillingCycle(e.target.value)}
          style={{ ...controlStyle, width: 154 }}
        >
          <option value="">All Billing Cycles</option>
          <option value="Monthly">Monthly</option>
          <option value="Quarterly">Quarterly</option>
          <option value="Annually">Annually</option>
        </select>

        <select
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          style={{ ...controlStyle, width: 132 }}
        >
          <option value="">All Currencies</option>
          <option value="NPR">NPR</option>
          <option value="USD">USD</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          style={{ ...controlStyle, width: 150 }}
        >
          <option value="">Sort By (Default)</option>
          <option value="client_name">Client Name</option>
          <option value="rate">Rate</option>
          <option value="amount">Amount</option>
          <option value="expiry_date">Expiry Date</option>
        </select>

        <select
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          style={{ ...controlStyle, width: 80 }}
        >
          <option value="asc">asc</option>
          <option value="desc">desc</option>
        </select>

        <button
          type="button"
          onClick={handleReset}
          style={{
            padding: "7px 14px",
            border: "1px solid var(--border)",
            borderRadius: 6,
            background: "transparent",
            color: "var(--text)",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
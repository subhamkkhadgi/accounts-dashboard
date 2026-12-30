import AiChatDrawer from "./components/AiChatDrawer";
import { useState, useEffect, useCallback, useMemo } from "react";
import "./App.css";
import { FilterBar } from "./components/FilterBar";
import { ClientsTable } from "./components/ClientsTable";
import { AddClientModal } from "./components/AddClientModal";
import AuthGate from "./components/AuthGate";
import { exportClientsToCsv } from "./utils/exportCsv";
import { getMe, logout, onUnauthorized } from "./api/auth";
import {
  listClients,
  createClient,
  updateClient,
  deleteClient,
} from "./api/clients";

const cardStyle = {
  background: "var(--surface, var(--bg))",
  border: "1px solid var(--border)",
  borderRadius: 10,
  boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
};

function formatCurrencyTotals(totalsMap) {
  const entries = Object.entries(totalsMap);
  if (entries.length === 0) return "0";
  return entries
    .map(([cur, sum]) => `${cur} ${sum.toLocaleString()}`)
    .join(" · ");
}

function isOverdueOrDueSoon(expiryDateStr, urgentDays = 15) {
  if (!expiryDateStr) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(expiryDateStr).trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const expiryUtc = Date.UTC(year, month, day);

  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((expiryUtc - todayUtc) / (1000 * 60 * 60 * 24));

  return diffDays <= urgentDays;
}

export function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({});
  const [expiryFilter, setExpiryFilter] = useState("all");
  const [isAddOpen, setIsAddOpen] = useState(false);

  useEffect(() => {
    return onUnauthorized(({ message }) => {
      setUser(null);
      setClients([]);
      setError(null);
      setIsAddOpen(false);
      setAuthNotice(message || "Session expired. Please sign in again.");
    });
  }, []);

  useEffect(() => {
    let active = true;
    setAuthLoading(true);
    getMe()
      .then((me) => {
        if (!active) return;
        setUser(me);
        setAuthNotice("");
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const fetchClients = useCallback(
    async (currentFilters, isMountedRef = { current: true }) => {
      setLoading(true);
      try {
        const data = await listClients(currentFilters);
        if (!isMountedRef.current) return;
        const rows = Array.isArray(data)
          ? data
          : data?.items || data?.data || [];
        setClients(rows);
        setError(null);
      } catch (e) {
        if (!isMountedRef.current) return;
        if (e?.status === 401) {
          setUser(null);
          setClients([]);
          setAuthNotice("Session expired. Please sign in again.");
          return;
        }
        setError(e.message || "Failed to load clients");
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!user) {
      setClients([]);
      setLoading(false);
      return;
    }
    const mountedRef = { current: true };
    fetchClients(filters, mountedRef);
    return () => {
      mountedRef.current = false;
    };
  }, [user, filters, fetchClients]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // Clear local session state even if cookie is already expired/missing
    } finally {
      setUser(null);
      setClients([]);
      setError(null);
      setAuthNotice("");
      setIsAddOpen(false);
      setLoggingOut(false);
    }
  };

  const handleFilterChange = useCallback((newFilters) => {
    setFilters(newFilters);
    setError(null);
  }, []);

  const handleCreateClient = async (payload) => {
    try {
      await createClient(payload);
      await fetchClients(filters);
    } catch (e) {
      if (e?.status === 401) {
        setUser(null);
        setAuthNotice("Session expired. Please sign in again.");
        return;
      }
      throw e;
    }
  };

  const handleToggleStatus = async (client) => {
    if (!client || client.id === undefined || client.id === null) return;
    const isPaid =
      String(client.payment_status || "").toLowerCase() === "paid";
    const nextStatus = isPaid ? "Unpaid" : "Paid";

    try {
      const updated = await updateClient(client.id, {
        payment_status: nextStatus,
      });
      setClients((prev) =>
        prev.map((c) =>
          c.id === client.id
            ? {
                ...c,
                ...(updated && typeof updated === "object" ? updated : {}),
                payment_status: updated?.payment_status ?? nextStatus,
              }
            : c
        )
      );
      setError(null);
    } catch (e) {
      if (e?.status === 401) {
        setUser(null);
        setAuthNotice("Session expired. Please sign in again.");
        return;
      }
      setError(e.message || "Failed to update payment status");
    }
  };

  const handleUpdateField = async (id, patchPayload) => {
    if (id === undefined || id === null) return;
    try {
      const updated = await updateClient(id, patchPayload);
      setClients((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                ...(updated && typeof updated === "object" ? updated : {}),
                ...patchPayload,
              }
            : c
        )
      );
      setError(null);
    } catch (e) {
      if (e?.status === 401) {
        setUser(null);
        setAuthNotice("Session expired. Please sign in again.");
        return;
      }
      setError(e.message || "Failed to update client");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteClient(id);
      setClients((prev) => prev.filter((c) => c.id !== id));
      setError(null);
    } catch (e) {
      if (e?.status === 401) {
        setUser(null);
        setAuthNotice("Session expired. Please sign in again.");
        return;
      }
      setError(e.message || "Failed to delete client");
    }
  };

  const visibleClients = useMemo(() => {
    if (expiryFilter !== "urgent") return clients;
    return clients.filter((c) => isOverdueOrDueSoon(c.expiry_date, 15));
  }, [clients, expiryFilter]);

  const summary = useMemo(() => {
    const totalCount = visibleClients.length;
    let paidCount = 0;

    const totalByCurrency = {};
    const paidByCurrency = {};
    const unpaidByCurrency = {};

    for (const c of visibleClients) {
      const isPaid = String(c.payment_status || "").toLowerCase() === "paid";
      if (isPaid) paidCount += 1;

      const num = Number(c.amount);
      if (Number.isNaN(num)) continue;
      const cur = c.currency || "NPR";

      totalByCurrency[cur] = (totalByCurrency[cur] || 0) + num;
      if (isPaid) {
        paidByCurrency[cur] = (paidByCurrency[cur] || 0) + num;
      } else {
        unpaidByCurrency[cur] = (unpaidByCurrency[cur] || 0) + num;
      }
    }

    return {
      totalCount,
      paidCount,
      unpaidCount: totalCount - paidCount,
      formattedTotal: formatCurrencyTotals(totalByCurrency),
      formattedPaid: formatCurrencyTotals(paidByCurrency),
      formattedUnpaid: formatCurrencyTotals(unpaidByCurrency),
    };
  }, [visibleClients]);

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg)",
          color: "var(--text)",
          fontFamily:
            "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          fontSize: 14,
        }}
      >
        Checking session...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        initialError={authNotice}
        onSuccess={(authedUser) => {
          setAuthNotice("");
          setUser(authedUser);
        }}
      />
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        boxSizing: "border-box",
        overflowX: "clip",
        fontFamily:
          "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        background: "var(--bg)",
        color: "var(--text)",
      }}
    >
      <header
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "20px 24px",
          background:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0) 100%)",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div
          style={{
            maxWidth: 1360,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              style={{
                margin: 0,
                fontSize: 22,
                fontWeight: 650,
                letterSpacing: "-0.01em",
              }}
            >
              Client &amp; Billing Dashboard
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.7 }}>
              Manage client accounts, subscriptions, and payment status
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={() => exportClientsToCsv(visibleClients)}
              disabled={visibleClients.length === 0}
              style={{
                padding: "9px 14px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text)",
                fontSize: 13.5,
                fontWeight: 550,
                cursor: visibleClients.length === 0 ? "not-allowed" : "pointer",
                opacity: visibleClients.length === 0 ? 0.5 : 1,
              }}
            >
              Export CSV
            </button>

            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              style={{
                flexShrink: 0,
                padding: "9px 16px",
                borderRadius: 8,
                border: "1px solid var(--accent)",
                background: "var(--accent)",
                color: "#fff",
                fontSize: 13.5,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(0, 0, 0, 0.25)",
              }}
            >
              + Add Client
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              style={{
                padding: "9px 14px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text)",
                fontSize: 13.5,
                fontWeight: 550,
                cursor: loggingOut ? "not-allowed" : "pointer",
                opacity: loggingOut ? 0.6 : 1,
              }}
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </div>
      </header>

      <main
        style={{
          maxWidth: 1360,
          width: "100%",
          margin: "0 auto",
          padding: 24,
          display: "flex",
          flexDirection: "column",
          gap: 18,
          boxSizing: "border-box",
        }}
      >
        {/* Summary Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 14,
          }}
        >
          <div style={{ ...cardStyle, padding: "14px 18px" }}>
            <div style={{ fontSize: 12, opacity: 0.68, fontWeight: 500 }}>
              Total Clients
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                marginTop: 4,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {summary.totalCount}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: "14px 18px" }}>
            <div style={{ fontSize: 12, opacity: 0.68, fontWeight: 500 }}>
              Paid / Unpaid
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 650,
                marginTop: 6,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <span>{summary.paidCount} Paid</span>
              <span style={{ opacity: 0.45, margin: "0 8px" }}>/</span>
              <span>{summary.unpaidCount} Unpaid</span>
            </div>
          </div>

          <div style={{ ...cardStyle, padding: "14px 18px" }}>
            <div style={{ fontSize: 12, opacity: 0.68, fontWeight: 500 }}>
              Total Billed
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 650,
                marginTop: 6,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {summary.formattedTotal}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: "14px 18px" }}>
            <div style={{ fontSize: 12, opacity: 0.68, fontWeight: 500 }}>
              Collected vs. Receivable
            </div>
            <div
              style={{
                fontSize: 13.5,
                fontWeight: 600,
                marginTop: 7,
                lineHeight: 1.45,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <div>Paid: {summary.formattedPaid}</div>
              <div style={{ opacity: 0.85 }}>Due: {summary.formattedUnpaid}</div>
            </div>
          </div>
        </div>

        {/* Filter Card */}
        <div style={{ ...cardStyle, padding: 16 }}>
          <FilterBar
            onFilterChange={handleFilterChange}
            onExpiryFilterChange={setExpiryFilter}
          />
        </div>

        {error && (
          <div
            style={{
              padding: "12px 16px",
              background: "var(--danger-light)",
              border: "1px solid var(--danger)",
              borderRadius: 8,
              color: "var(--danger)",
              fontSize: 13.5,
            }}
          >
            {error}
          </div>
        )}

        {/* Table Card */}
        <div style={{ ...cardStyle, padding: 8, overflowX: "auto" }}>
          <ClientsTable
            clients={visibleClients}
            loading={loading}
            error={error}
            onToggleStatus={handleToggleStatus}
            onUpdateField={handleUpdateField}
            onDelete={handleDelete}
          />
        </div>
      </main>

      <AddClientModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onCreate={handleCreateClient}
      />
      <AiChatDrawer />
    </div>
  );
}

export default App;
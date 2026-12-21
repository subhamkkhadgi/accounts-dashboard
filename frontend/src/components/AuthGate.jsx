import { useState } from "react";
import { login, signup } from "../api/auth";

const styles = {
  page: {
    minHeight: "100vh",
    width: "100%",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    fontFamily:
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    background:
      "radial-gradient(circle at top, rgba(99, 102, 241, 0.14), transparent 52%), var(--bg)",
    color: "var(--text)",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    boxSizing: "border-box",
    background: "var(--surface, var(--bg))",
    border: "1px solid var(--border)",
    borderRadius: 14,
    padding: 28,
    boxShadow: "0 18px 48px rgba(0, 0, 0, 0.35)",
  },
  eyebrow: {
    margin: 0,
    fontSize: 11.5,
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    opacity: 0.65,
  },
  title: {
    margin: "6px 0 0",
    fontSize: 24,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    lineHeight: 1.2,
  },
  subtitle: {
    margin: "6px 0 0",
    fontSize: 13.5,
    opacity: 0.72,
    lineHeight: 1.45,
  },
  switcher: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 4,
    marginTop: 22,
    padding: 4,
    borderRadius: 10,
    background: "rgba(0, 0, 0, 0.25)",
    border: "1px solid var(--border)",
  },
  tab: (active) => ({
    padding: "8px 12px",
    borderRadius: 7,
    border: "none",
    fontSize: 13.5,
    fontWeight: 600,
    cursor: "pointer",
    transition: "background 140ms ease, color 140ms ease",
    background: active ? "var(--surface, rgba(255, 255, 255, 0.08))" : "transparent",
    color: active ? "var(--text)" : "rgba(255, 255, 255, 0.62)",
    boxShadow: active ? "0 2px 8px rgba(0, 0, 0, 0.22)" : "none",
  }),
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    marginTop: 20,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: 550,
    opacity: 0.88,
  },
  input: (focused) => ({
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 9,
    border: `1px solid ${focused ? "var(--accent)" : "var(--border)"}`,
    background: "rgba(0, 0, 0, 0.22)",
    color: "var(--text)",
    fontSize: 14,
    outline: "none",
    transition: "border-color 140ms ease, box-shadow 140ms ease",
    boxShadow: focused ? "0 0 0 3px rgba(99, 102, 241, 0.18)" : "none",
  }),
  errorBox: {
    padding: "10px 12px",
    borderRadius: 9,
    border: "1px solid var(--danger)",
    background: "var(--danger-light, rgba(239, 68, 68, 0.12))",
    color: "var(--danger)",
    fontSize: 13,
    lineHeight: 1.4,
  },
  submitBtn: (disabled) => ({
    width: "100%",
    marginTop: 2,
    padding: "11px 16px",
    borderRadius: 9,
    border: "1px solid var(--accent)",
    background: "var(--accent)",
    color: "#fff",
    fontSize: 14,
    fontWeight: 600,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.65 : 1,
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.28)",
    transition: "opacity 140ms ease, transform 120ms ease",
  }),
};

export default function AuthGate({ onSuccess }) {
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedField, setFocusedField] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const action = mode === "signup" ? signup : login;
      const user = await action(email.trim(), password);
      onSuccess(user);
    } catch (err) {
      setError(err?.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <p style={styles.eyebrow}>Client &amp; Billing Dashboard</p>
        <h1 style={styles.title}>
          {mode === "login" ? "Welcome back" : "Create an account"}
        </h1>
        <p style={styles.subtitle}>
          {mode === "login"
            ? "Sign in to manage client accounts, renewals, and invoices."
            : "Set up your workspace credentials to access the dashboard."}
        </p>

        <div style={styles.switcher} role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => switchMode("login")}
            style={styles.tab(mode === "login")}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => switchMode("signup")}
            style={styles.tab(mode === "signup")}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label htmlFor="auth-email" style={styles.label}>
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField(null)}
              placeholder="name@company.com"
              style={styles.input(focusedField === "email")}
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="auth-password" style={styles.label}>
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === "signup" ? 8 : 1}
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setFocusedField("password")}
              onBlur={() => setFocusedField(null)}
              placeholder={
                mode === "signup" ? "At least 8 characters" : "Enter your password"
              }
              style={styles.input(focusedField === "password")}
            />
          </div>

          {error ? (
            <div role="alert" style={styles.errorBox}>
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            style={styles.submitBtn(submitting)}
          >
            {submitting
              ? mode === "login"
                ? "Signing in..."
                : "Creating account..."
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
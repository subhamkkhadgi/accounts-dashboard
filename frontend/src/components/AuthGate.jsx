import { useEffect, useRef, useState } from "react";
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
    width: "min(420px, 100%)",
    flexShrink: 0,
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
    minHeight: 40, // keeps Login (1 line) and Sign Up (2 lines) aligned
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
  tab: (active, disabled) => ({
    padding: "8px 12px",
    borderRadius: 7,
    border: "none",
    fontSize: 13.5,
    fontWeight: 600,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled && !active ? 0.45 : 1,
    transition: "background 140ms ease, color 140ms ease, opacity 140ms ease",
    background: active
      ? "var(--surface, rgba(255, 255, 255, 0.08))"
      : "transparent",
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
  inputWrap: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  input: (focused, hasToggle = false, disabled = false) => ({
    width: "100%",
    boxSizing: "border-box",
    padding: hasToggle ? "10px 42px 10px 12px" : "10px 12px",
    borderRadius: 9,
    border: `1px solid ${focused ? "var(--accent)" : "var(--border)"}`,
    background: "rgba(0, 0, 0, 0.22)",
    color: "var(--text)",
    fontSize: 14,
    outline: "none",
    opacity: disabled ? 0.65 : 1,
    cursor: disabled ? "not-allowed" : "text",
    transition: "border-color 140ms ease, box-shadow 140ms ease, opacity 140ms ease",
    boxShadow: focused ? "0 0 0 3px rgba(99, 102, 241, 0.18)" : "none",
  }),
  toggleBtn: (hovered, pressed, disabled) => ({
    position: "absolute",
    right: 6,
    width: 30,
    height: 30,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    borderRadius: 6,
    border: `1px solid ${hovered ? "var(--border)" : "transparent"}`,
    background: pressed
      ? "rgba(255, 255, 255, 0.12)"
      : hovered
        ? "rgba(255, 255, 255, 0.06)"
        : "transparent",
    color: "var(--text)",
    opacity: disabled ? 0.4 : hovered ? 1 : 0.72,
    transform: pressed && !disabled ? "scale(0.94)" : "scale(1)",
    cursor: disabled ? "not-allowed" : "pointer",
    transition: "background 120ms ease, border-color 120ms ease, opacity 120ms ease, transform 100ms ease",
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
  submitBtn: (disabled, hovered, pressed) => ({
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
    opacity: disabled ? 0.65 : hovered ? 0.94 : 1,
    transform:
      !disabled && pressed
        ? "translateY(1px) scale(0.99)"
        : !disabled && hovered
          ? "translateY(-1px)"
          : "none",
    boxShadow: hovered && !disabled
      ? "0 10px 22px rgba(0, 0, 0, 0.34)"
      : "0 6px 18px rgba(0, 0, 0, 0.28)",
    transition: "opacity 140ms ease, transform 120ms ease, box-shadow 140ms ease",
  }),
};

function formatAuthError(err, mode) {
  const status = err?.status ?? err?.response?.status;
  const rawMessage = String(err?.message || "").trim();
  const normalized = rawMessage.toLowerCase();

  if (
    normalized.includes("failed to fetch") ||
    normalized.includes("networkerror") ||
    normalized.includes("load failed")
  ) {
    return "Unable to reach the server. Check your connection and try again.";
  }

  if (status === 401 || normalized.includes("invalid credentials")) {
    return "Invalid email or password. Check your credentials and try again.";
  }

  if (
    status === 409 ||
    normalized.includes("already exists") ||
    normalized.includes("already registered")
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (status === 422 || normalized.includes("password")) {
    return mode === "signup"
      ? "Please enter a valid email and a password of at least 8 characters."
      : "Please enter a valid email and password.";
  }

  if (status === 429) {
    return "Too many attempts. Wait a moment and try again.";
  }

  return rawMessage || "Authentication failed. Please try again.";
}

export default function AuthGate({ onSuccess, initialError = "" }) {
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [toggleHover, setToggleHover] = useState(false);
  const [togglePress, setTogglePress] = useState(false);
  const [submitHover, setSubmitHover] = useState(false);
  const [submitPress, setSubmitPress] = useState(false);
  const [error, setError] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef(null);
  const shouldFocusEmailRef = useRef(false);

  useEffect(() => {
    if (initialError) {
      setError(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (!shouldFocusEmailRef.current) return;
    shouldFocusEmailRef.current = false;
    requestAnimationFrame(() => {
      emailRef.current?.focus();
    });
  }, [mode]);

  function switchMode(nextMode) {
    if (nextMode === mode || submitting) return;
    shouldFocusEmailRef.current = true;
    setMode(nextMode);
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setFocusedField(null);
    setTogglePress(false);
    setSubmitPress(false);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    setError("");
    setSubmitting(true);

    try {
      const action = mode === "signup" ? signup : login;
      const user = await action(email.trim(), password);
      onSuccess(user);
    } catch (err) {
      setError(formatAuthError(err, mode));
    } finally {
      setSubmitting(false);
      setSubmitPress(false);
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
            disabled={submitting}
            onClick={() => switchMode("login")}
            style={styles.tab(mode === "login", submitting)}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            disabled={submitting}
            onClick={() => switchMode("signup")}
            style={styles.tab(mode === "signup", submitting)}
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
              ref={emailRef}
              id="auth-email"
              type="email"
              required
              disabled={submitting}
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField(null)}
              placeholder="name@company.com"
              style={styles.input(focusedField === "email", false, submitting)}
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="auth-password" style={styles.label}>
              Password
            </label>
            <div style={styles.inputWrap}>
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                disabled={submitting}
                minLength={mode === "signup" ? 8 : 1}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                onFocus={() => setFocusedField("password")}
                onBlur={() => setFocusedField(null)}
                placeholder={
                  mode === "signup"
                    ? "At least 8 characters"
                    : "Enter your password"
                }
                style={styles.input(focusedField === "password", true, submitting)}
              />
              <button
                type="button"
                disabled={submitting}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                onMouseEnter={() => setToggleHover(true)}
                onMouseLeave={() => {
                  setToggleHover(false);
                  setTogglePress(false);
                }}
                onMouseDown={() => setTogglePress(true)}
                onMouseUp={() => setTogglePress(false)}
                style={styles.toggleBtn(toggleHover, togglePress, submitting)}
              >
                {showPassword ? (
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {error ? (
            <div role="alert" style={styles.errorBox}>
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            onMouseEnter={() => setSubmitHover(true)}
            onMouseLeave={() => {
              setSubmitHover(false);
              setSubmitPress(false);
            }}
            onMouseDown={() => setSubmitPress(true)}
            onMouseUp={() => setSubmitPress(false)}
            style={styles.submitBtn(submitting, submitHover, submitPress)}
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

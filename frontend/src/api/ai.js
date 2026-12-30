const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function sendAiMessage(message, history = []) {
  const res = await fetch(`${API_BASE}/ai/chat`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      history: history.slice(-6),
    }),
  });

  if (res.status === 401) {
    const err = new Error("Session expired. Please sign in again.");
    err.status = 401;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback =
      res.status === 429
        ? "AI rate limit reached. Please wait a moment and try again."
        : "Failed to get AI response";
    const detail =
      typeof data?.detail === "string" && data.detail.trim()
        ? data.detail
        : fallback;
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }

  return data.reply;
}
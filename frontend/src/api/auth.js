const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

const unauthorizedListeners = new Set();

export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function notifyUnauthorized(detail) {
  unauthorizedListeners.forEach((listener) => listener(detail));
}

async function requestAuth(path, options = {}) {
  const { skipUnauthorizedEvent = false, ...fetchOptions } = options;

  const response = await fetch(`${API_BASE}${path}`, {
    ...fetchOptions,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(fetchOptions.headers || {}),
    },
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data.detail === "string"
        ? data.detail
        : Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg).join(", ")
          : "Authentication request failed";
    const error = new Error(message);
    error.status = response.status;

    if (response.status === 401 && !skipUnauthorizedEvent) {
      notifyUnauthorized({
        path,
        message: "Session expired. Please sign in again.",
      });
    }

    throw error;
  }

  return data;
}

export function signup(email, password) {
  return requestAuth("/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipUnauthorizedEvent: true,
  });
}

export function login(email, password) {
  return requestAuth("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipUnauthorizedEvent: true,
  });
}

export function logout() {
  return requestAuth("/auth/logout", {
    method: "POST",
    skipUnauthorizedEvent: true,
  });
}

export function getMe() {
  return requestAuth("/auth/me", {
    method: "GET",
    skipUnauthorizedEvent: true,
  });
}
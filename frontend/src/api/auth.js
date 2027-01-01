const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
const AUTH_TOKEN_KEY = "auth_fallback_token";
export const AI_CHAT_STORAGE_KEY = "billing_ai_chat_history_v1";

const unauthorizedListeners = new Set();
let memoryAuthToken = null;

function readStoredToken() {
  if (memoryAuthToken) {
    return memoryAuthToken;
  }
  try {
    const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
    memoryAuthToken = token || null;
    return memoryAuthToken;
  } catch {
    return null;
  }
}

export function getAuthToken() {
  return readStoredToken();
}

export function setAuthToken(token) {
  memoryAuthToken = token || null;
  try {
    if (token) {
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors (e.g., restricted privacy modes)
  }
}

export function clearAuthToken() {
  setAuthToken(null);
}

export function clearAiChatHistory() {
  try {
    window.sessionStorage.removeItem(AI_CHAT_STORAGE_KEY);
  } catch {
    // Ignore storage errors (e.g., restricted privacy modes)
  }
}

export function getAuthHeaders(extraHeaders = {}) {
  const token = readStoredToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };
}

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
    headers: getAuthHeaders({
      "Content-Type": "application/json",
      ...(fetchOptions.headers || {}),
    }),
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

export async function signup(email, password) {
  const data = await requestAuth("/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipUnauthorizedEvent: true,
  });

  if (data?.token) {
    setAuthToken(data.token);
  }

  return data?.user ?? data;
}

export async function login(email, password) {
  const data = await requestAuth("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipUnauthorizedEvent: true,
  });

  if (data?.token) {
    setAuthToken(data.token);
  }

  return data?.user ?? data;
}

export async function logout() {
  try {
    return await requestAuth("/auth/logout", {
      method: "POST",
      skipUnauthorizedEvent: true,
    });
  } finally {
    clearAuthToken();
    clearAiChatHistory();
  }
}

export function getMe() {
  return requestAuth("/auth/me", {
    method: "GET",
    skipUnauthorizedEvent: true,
  });
}
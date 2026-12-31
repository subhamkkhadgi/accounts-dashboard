import { getAuthHeaders, notifyUnauthorized } from "./auth";

const VITE_API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

function omitUndefinedParams(params = {}) {
  const filtered = { ...params };
  for (const key of Object.keys(filtered)) {
    if (
      filtered[key] === undefined ||
      filtered[key] === null ||
      filtered[key] === ""
    ) {
      delete filtered[key];
    }
  }
  return filtered;
}

function formatApiError(errData, fallback) {
  if (!errData) return fallback;
  if (typeof errData.detail === "string") return errData.detail;
  if (Array.isArray(errData.detail)) {
    return errData.detail
      .map((item) => {
        if (typeof item === "string") return item;
        const field = Array.isArray(item?.loc)
          ? item.loc.slice(1).join(".")
          : "";
        return field
          ? `${field}: ${item.msg}`
          : item?.msg || JSON.stringify(item);
      })
      .join(" | ");
  }
  if (typeof errData.detail === "object" && errData.detail !== null) {
    return errData.detail.msg || JSON.stringify(errData.detail);
  }
  return errData.message || fallback;
}

async function clientRequest(path, options = {}) {
  const { headers, ...fetchOptions } = options;
  const response = await fetch(`${VITE_API_BASE_URL}${path}`, {
    ...fetchOptions,
    credentials: "include",
    headers: getAuthHeaders(headers),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const error = new Error(
      formatApiError(
        errData,
        `HTTP ${response.status} - Error communicating with clients API`
      )
    );
    error.status = response.status;

    if (response.status === 401) {
      notifyUnauthorized({
        path,
        message: "Session expired. Please sign in again.",
      });
    }

    throw error;
  }

  return response;
}

/** GET /api/clients - list clients with optional filtering/sorting */
export async function listClients(params = {}) {
  const url = new URL(`${VITE_API_BASE_URL}/api/clients`);

  const filtered = omitUndefinedParams(params);
  for (const [key, value] of Object.entries(filtered)) {
    url.searchParams.append(key, String(value));
  }

  const response = await clientRequest(
    `${url.pathname}${url.search}`,
    { method: "GET" }
  );

  const data = await response.json();

  if (Array.isArray(data)) {
    return data;
  }
  if (typeof data === "object" && data !== null) {
    return (data.items || data.data || []).filter(Boolean);
  }

  return [];
}

/** GET /api/clients/{id} */
export async function getClient(id) {
  const response = await clientRequest(`/api/clients/${id}`, {
    method: "GET",
  });

  const data = await response.json();

  if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    if (data.id !== undefined) return data;
    throw new Error(`Unexpected response format for client ${id}`);
  }

  return data;
}

/** POST /api/clients */
export async function createClient(clientData) {
  const response = await clientRequest("/api/clients", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(clientData),
  });

  return response.json();
}

/** PATCH /api/clients/{id} */
export async function updateClient(id, clientData) {
  const response = await clientRequest(`/api/clients/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(clientData),
  });

  return response.json();
}

/** DELETE /api/clients/{id} */
export async function deleteClient(id) {
  const response = await clientRequest(`/api/clients/${id}`, {
    method: "DELETE",
  });

  return response.json();
}
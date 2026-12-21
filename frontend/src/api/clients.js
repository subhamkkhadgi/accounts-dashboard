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

/** GET /api/clients - list clients with optional filtering/sorting */
export async function listClients(params = {}) {
  const url = new URL(`${VITE_API_BASE_URL}/api/clients`);

  const filtered = omitUndefinedParams(params);
  for (const [key, value] of Object.entries(filtered)) {
    url.searchParams.append(key, String(value));
  }

  const response = await fetch(url, {
    credentials: "include",
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const error = new Error(
      formatApiError(
        errData,
        `HTTP ${response.status} - Error fetching clients`
      )
    );
    error.status = response.status;
    throw error;
  }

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
  const response = await fetch(`${VITE_API_BASE_URL}/api/clients/${id}`, {
    credentials: "include",
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const error = new Error(
      formatApiError(
        errData,
        `HTTP ${response.status} - Error fetching client ${id}`
      )
    );
    error.status = response.status;
    throw error;
  }

  const data = await response.json();

  if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    if (data.id !== undefined) return data;
    throw new Error(`Unexpected response format for client ${id}`);
  }

  return data;
}

/** POST /api/clients */
export async function createClient(clientData) {
  const response = await fetch(`${VITE_API_BASE_URL}/api/clients`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(clientData),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const error = new Error(
      formatApiError(
        errData,
        `HTTP ${response.status} - Error creating client`
      )
    );
    error.status = response.status;
    throw error;
  }

  return response.json();
}

/** PATCH /api/clients/{id} */
export async function updateClient(id, clientData) {
  const response = await fetch(`${VITE_API_BASE_URL}/api/clients/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(clientData),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const error = new Error(
      formatApiError(
        errData,
        `HTTP ${response.status} - Error updating client ${id}`
      )
    );
    error.status = response.status;
    throw error;
  }

  return response.json();
}

/** DELETE /api/clients/{id} */
export async function deleteClient(id) {
  const response = await fetch(`${VITE_API_BASE_URL}/api/clients/${id}`, {
    method: "DELETE",
    credentials: "include",
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const error = new Error(
      formatApiError(
        errData,
        `HTTP ${response.status} - Error deleting client ${id}`
      )
    );
    error.status = response.status;
    throw error;
  }

  return response.json();
}
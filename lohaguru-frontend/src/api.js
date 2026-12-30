const RAW_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, "");

const TOKEN_KEY = "lohaguru_token";
const USER_KEY = "lohaguru_user";

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(token, user) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredAuth() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore
  }
}

function buildUrl(path) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

function parseDrfError(data, statusCode) {
  if (!data) return `Request failed (${statusCode}).`;
  if (typeof data === "string") return data;
  if (data.detail) {
    return Array.isArray(data.detail) ? data.detail.join(" ") : String(data.detail);
  }
  if (data.non_field_errors) {
    return Array.isArray(data.non_field_errors)
      ? data.non_field_errors.join(" ")
      : String(data.non_field_errors);
  }
  if (typeof data === "object") {
    const parts = [];
    for (const [key, val] of Object.entries(data)) {
      const msg = Array.isArray(val) ? val.join(" ") : typeof val === "object" ? JSON.stringify(val) : String(val);
      parts.push(`${key.replace(/_/g, " ")}: ${msg}`);
    }
    if (parts.length > 0) return parts.join(" • ");
  }
  return `Request failed (${statusCode}).`;
}

function handleUnauthorized(path) {
  const isAuthRoute = path.includes("/auth/");
  if (!isAuthRoute) {
    clearStoredAuth();
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.assign("/login");
    }
  }
}

async function safeFetch(url, init) {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error(
      `Unable to reach the LohaGuru server at ${API_BASE_URL}. Please check that the backend is running and CORS is enabled.`
    );
  }
}

export async function apiJson(path, options = {}) {
  const { headers = {}, body, ...rest } = options;
  const token = getStoredToken();

  const finalHeaders = {
    Accept: "application/json",
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  const response = await safeFetch(buildUrl(path), {
    ...rest,
    headers: finalHeaders,
    body: body !== undefined && typeof body !== "string" ? JSON.stringify(body) : body,
  });

  if (response.status === 401) {
    handleUnauthorized(path);
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => "");
    data = text ? { detail: text } : null;
  }

  if (!response.ok) {
    const err = new Error(parseDrfError(data, response.status));
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export async function apiUpload(path, formData) {
  const token = getStoredToken();
  const response = await safeFetch(buildUrl(path), {
    method: "POST",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  if (response.status === 401) {
    handleUnauthorized(path);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error(parseDrfError(data, response.status));
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function apiBlob(path) {
  const token = getStoredToken();
  const response = await safeFetch(buildUrl(path), {
    method: "GET",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (response.status === 401) {
    handleUnauthorized(path);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const err = new Error(parseDrfError(data, response.status));
    err.status = response.status;
    throw err;
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : "download";
  return {
    blob,
    filename,
    contentType: response.headers.get("content-type") || blob.type,
  };
}

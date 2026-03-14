import { API_BASE_URL } from "./config";

async function request(path, options = {}) {
  const method = options.method || "GET";
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const error = new Error(data?.message || `${method} ${path} failed with ${response.status}`);
    error.status = response.status;
    error.path = path;
    error.method = method;
    throw error;
  }

  return data;
}

export const api = {
  signup: (payload) =>
    request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  login: (payload) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getProfile: (token) =>
    request("/api/profile", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }),

  getNotes: (token) =>
    request("/api/notes", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }),

  createNote: (token, payload) =>
    request("/api/notes", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    }),

  deleteNote: (token, noteId) =>
    request(`/api/notes/${noteId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
};

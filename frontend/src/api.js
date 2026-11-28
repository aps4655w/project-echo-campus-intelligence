const API_ROOT = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail || payload.error || `Request failed (${response.status})`);
  return payload;
}

export const api = {
  dashboard: () => request("/dashboard"),
  health: () => request("/health"),
  submitReport: (data) => request("/reports", { method: "POST", body: JSON.stringify(data) }),
  updateStatus: (id, status, adminKey) => request(`/reports/${id}/status`, {
    method: "PATCH", body: JSON.stringify({ status }),
    headers: adminKey ? { "X-Admin-Key": adminKey } : {},
  }),
  updateIncidentStatus: (id, status, adminKey) => request(`/incidents/${id}/status`, {
    method: "PATCH", body: JSON.stringify({ status }),
    headers: adminKey ? { "X-Admin-Key": adminKey } : {},
  }),
  explainIncident: (id) => request(`/incidents/${id}/insight`, { method: "POST", body: "{}" }),
};

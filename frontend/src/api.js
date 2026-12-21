// All requests go to /api on the same origin. Nginx forwards them to the
// backend container, so the browser never talks to the backend directly.

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Not JSON, for example Nginx's own 502 page when the backend is down.
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

function query(params) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') q.set(key, value);
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

export const api = {
  // Returns the health JSON even when the backend answers 503.
  async health() {
    const res = await fetch('/api/health');
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = { status: 'error', error: `HTTP ${res.status}` };
    }
    return data;
  },
  listTasks: (params = {}) => request(`/tasks${query(params)}`),
  createTask: (task) => request('/tasks', { method: 'POST', body: JSON.stringify(task) }),
  updateTask: (id, changes) => request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(changes) }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};

/**
 * FACADE for the backend API.
 * Components call `api.createTask(...)` and never deal with fetch, URLs, headers, JSON, tokens or the
 * error format. Every failure becomes an ApiError with a message that is safe to show to the user.
 */
const TOKEN_KEY = 'tms.token';
const USER_KEY = 'tms.user';
const BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 = the server could not be reached
  }
}

export const session = {
  token: () => localStorage.getItem(TOKEN_KEY),
  user: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  save({ token, user }) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

async function request(method, path, body) {
  const token = session.token();
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // A rejected token (not a wrong password at login) means the session ended.
    if (response.status === 401 && token) onUnauthorized();
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status);
  }
  return data;
}

export const api = {
  login: (credentials) => request('POST', '/auth/login', credentials),
  listProjects: () => request('GET', '/projects'),
  listTasks: (projectId) => request('GET', `/projects/${projectId}/tasks`),
  createTask: (task) => request('POST', '/tasks', task),
  updateTask: (taskId, changes) => request('PATCH', `/tasks/${taskId}`, changes),
  changeStatus: (taskId, status) => request('PATCH', `/tasks/${taskId}/status`, { status }),
  reopenTask: (taskId) => request('POST', `/tasks/${taskId}/reopen`),
  setDependencies: (taskId, blockedBy) => request('PUT', `/tasks/${taskId}/dependencies`, { blockedBy }),
  listActivity: (taskId) => request('GET', `/tasks/${taskId}/activity`),
  setRecurrence: (taskId, recurrence) => request('PATCH', `/tasks/${taskId}/recurrence`, { recurrence }),
  deleteTask: (taskId) => request('DELETE', `/tasks/${taskId}`),
  listComments: (taskId) => request('GET', `/tasks/${taskId}/comments`),
  addComment: (taskId, text) => request('POST', `/tasks/${taskId}/comments`, { text }),
  listNotifications: () => request('GET', '/notifications'),
  markNotificationRead: (id) => request('PATCH', `/notifications/${id}/read`),
  report: (projectId) => request('GET', `/projects/${projectId}/report`),
  workload: (projectId) => request('GET', `/projects/${projectId}/workload`),
  createShare: (projectId) => request('POST', `/projects/${projectId}/shares`),
  listShares: (projectId) => request('GET', `/projects/${projectId}/shares`),
  revokeShare: (shareId) => request('DELETE', `/shares/${shareId}`),
  sharedProject: (token) => request('GET', `/share/${encodeURIComponent(token)}`),
};

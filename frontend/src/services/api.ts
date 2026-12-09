import axios from 'axios';

const api = axios.create({
  // Dev: '/api' is proxied to the backend by Vite. Prod: set VITE_API_URL.
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // File uploads: drop the default JSON content type so the browser sets
  // multipart/form-data with the correct boundary. (With a JSON content type,
  // axios would serialise the FormData to JSON and the file would be lost.)
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthCall = err.config?.url?.startsWith('/auth/login') || err.config?.url?.startsWith('/auth/register');
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('workspaceId');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

/** Pull a readable message out of an axios error. */
export function errorMessage(err: unknown, fallback = 'Request failed'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; errors?: { msg: string }[] }
      | undefined;
    if (data?.errors?.length) return data.errors.map((e) => e.msg).join('. ');
    if (data?.message) return data.message;
    if (err.code === 'ERR_NETWORK') return 'Cannot reach the server. Is the backend running on port 5000?';
    return err.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

export default api;

import axios from 'axios';

// Centralized axios instance for backend API calls.
// Uses VITE_API_BASE_URL if provided, otherwise defaults to 127.0.0.1:5000/api
// Normalizes schemeless or partial URLs.
function normalizeBaseUrl(input?: string): string {
  let base = (input || '').trim();
  if (!base) base = 'http://127.0.0.1:5000/api';

  // If someone passed only a port path like ":5000/api" or "//localhost:5000/api"
  if (base.startsWith(':')) {
    base = `http://127.0.0.1${base}`;
  }
  if (base.startsWith('//')) {
    base = `http:${base}`;
  }

  // If it's just a host:port without protocol
  if (!/^https?:\/\//i.test(base)) {
    base = `http://${base}`;
  }

  // Ensure it ends with /api
  if (!/\/?api\/?$/i.test(base)) {
    // remove trailing slash
    base = base.replace(/\/+$/,'');
    base = `${base}/api`;
  }
  return base;
}

const baseURL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL as string | undefined);

const api = axios.create({ baseURL });

export default api;

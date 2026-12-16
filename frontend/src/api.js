const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function daysRemaining(endDate) {
  const diff = new Date(endDate).getTime() - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / 86400_000);
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('gd_token');
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Terjadi kesalahan pada server');
    err.code = data.code || 'UNKNOWN_ERROR';
    err.status = res.status;
    throw err;
  }
  return data;
}

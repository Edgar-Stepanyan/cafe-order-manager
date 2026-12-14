const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    throw new Error(payload?.message || `Հարցումը չհաջողվեց (${response.status})։`);
  }
  return payload;
}

export const getMenu = (signal) => apiRequest('/api/menu', { signal });
export const getOrders = (signal) => apiRequest('/api/orders', { signal });
export const getOrder = (id, signal) => apiRequest(`/api/orders/${id}`, { signal });
export const createOrder = (data) => apiRequest('/api/orders', { method: 'POST', body: JSON.stringify(data) });
export const updateOrder = (id, data) => apiRequest(`/api/orders/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteOrder = (id) => apiRequest(`/api/orders/${id}`, { method: 'DELETE' });
export const updateMenuItem = (id, data) => apiRequest(`/api/menu/${id}`, { method: 'PATCH', body: JSON.stringify(data) });

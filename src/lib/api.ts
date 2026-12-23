import type {
  AuthUser,
  CustomerInfo,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  SystemStatusReport,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export interface ApiProductsResponse {
  products: Product[];
  shipping: {
    freeThreshold: number;
    flatFee: number;
  };
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (data as { error?: unknown })?.error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status}).`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getProducts: (params?: { category?: string; search?: string; sort?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'All') qs.set('category', params.category);
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    if (params?.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<ApiProductsResponse>(`/api/products${suffix}`);
  },

  getProduct: (idOrSlug: string) =>
    request<{ product: Product; related: Product[] }>(`/api/products/${encodeURIComponent(idOrSlug)}`),

  createOrder: (
    payload: {
      customer: CustomerInfo;
      items: Array<{ productId: string; quantity: number }>;
      paymentMethod: PaymentMethod;
    },
    token?: string | null,
  ) =>
    request<{ order: Order }>(
      '/api/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  lookupOrder: (reference: string, email: string) =>
    request<{ order: Order }>('/api/orders/lookup', {
      method: 'POST',
      body: JSON.stringify({ reference, email }),
    }),

  register: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: (token: string | null) =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token),

  getMe: (token: string) => request<{ user: AuthUser }>('/api/auth/me', {}, token),

  getMyOrders: (token: string) => request<{ orders: Order[] }>('/api/my-orders', {}, token),

  getAdminStatus: () =>
    request<{ configured: boolean; mode: 'env-passcode' | 'claimed-password' | 'setup-required' }>(
      '/api/auth/admin-status',
    ),

  setupAdmin: (password: string) =>
    request<{ token: string; user: AuthUser }>('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  adminLogin: (password: string) =>
    request<{ token: string; user: AuthUser }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  adminUploadImage: (file: File, token: string) => {
    const form = new FormData();
    form.append('image', file);
    return request<{ url: string; storage: 'cloudinary' | 'local-upload'; key: string }>(
      '/api/admin/upload',
      { method: 'POST', body: form },
      token,
    );
  },

  adminCreateProduct: (payload: Partial<Product>, token: string) =>
    request<{ product: Product }>(
      '/api/admin/products',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  adminUpdateProduct: (id: string, payload: Partial<Product>, token: string) =>
    request<{ product: Product }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    ),

  adminDeleteProduct: (id: string, token: string) =>
    request<{ ok: boolean }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    ),

  adminGetOrders: (token: string) =>
    request<{ orders: Order[] }>('/api/admin/orders', {}, token),

  adminUpdateOrderStatus: (id: string, status: OrderStatus, token: string) =>
    request<{ order: Order }>(
      `/api/admin/orders/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token,
    ),

  adminGetSystemStatus: (token: string) =>
    request<SystemStatusReport>('/api/admin/system-status', {}, token),
};

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

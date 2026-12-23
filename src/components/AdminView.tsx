import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type {
  AuthUser,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  SystemStatusReport,
} from '../types';
import { api, formatCurrency } from '../lib/api';

interface AdminViewProps {
  user: AuthUser | null;
  token: string | null;
  products: Product[];
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  onProductsChanged: () => Promise<void>;
  onNotify: (message: string) => void;
}

const CATEGORIES: ProductCategory[] = ['Lighting', 'Audio', 'Tableware', 'Carry', 'Objects'];
const ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function AdminView({
  user,
  token,
  products,
  onAuthSuccess,
  onLogout,
  onProductsChanged,
  onNotify,
}: AdminViewProps) {
  const [adminMode, setAdminMode] = useState<
    'loading' | 'env-passcode' | 'claimed-password' | 'setup-required'
  >('loading');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState<'products' | 'orders' | 'system'>('products');
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusReport, setStatusReport] = useState<SystemStatusReport | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  // Add Product form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>('Objects');
  const [newPrice, setNewPrice] = useState('95');
  const [newStock, setNewStock] = useState('10');
  const [newSku, setNewSku] = useState('');
  const [newShortDesc, setNewShortDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageSource, setNewImageSource] = useState<
    'cloudinary' | 'external-url' | 'local-upload' | 'local-asset'
  >('local-asset');
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isAdmin = Boolean(token && user?.role === 'admin');

  useEffect(() => {
    api
      .getAdminStatus()
      .then((res) => setAdminMode(res.mode))
      .catch(() => setAdminMode('claimed-password'));
  }, []);

  useEffect(() => {
    if (!isAdmin || !token) return;
    if (tab === 'orders') {
      api
        .adminGetOrders(token)
        .then((res) => setOrders(res.orders))
        .catch(() => {});
    }
    if (tab === 'system') {
      void refreshSystemStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, token, tab]);

  async function refreshSystemStatus() {
    if (!token) return;
    setLoadingStatus(true);
    try {
      const report = await api.adminGetSystemStatus(token);
      setStatusReport(report);
    } catch {
      onNotify('Unable to load system status.');
    } finally {
      setLoadingStatus(false);
    }
  }

  async function handleAdminAuth(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (adminMode === 'setup-required' && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res =
        adminMode === 'setup-required'
          ? await api.setupAdmin(password)
          : await api.adminLogin(password);
      setPassword('');
      setConfirmPassword('');
      setAdminMode('claimed-password');
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function handleImageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setFormError(null);
    setUploading(true);
    try {
      const result = await api.adminUploadImage(file, token);
      setNewImageUrl(result.url);
      setNewImageSource(result.storage);
      onNotify(
        result.storage === 'cloudinary'
          ? 'Image uploaded to Cloudinary.'
          : 'Image stored via local upload fallback.',
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setFormError(null);
    try {
      const trimmedUrl = newImageUrl.trim();
      const resolvedSource = trimmedUrl
        ? newImageSource === 'cloudinary' || newImageSource === 'local-upload'
          ? newImageSource
          : trimmedUrl.startsWith('/')
            ? 'local-asset'
            : 'external-url'
        : 'svg-illustration';

      await api.adminCreateProduct(
        {
          name: newName,
          category: newCategory,
          price: Number(newPrice),
          stock: Number(newStock),
          sku: newSku,
          shortDescription: newShortDesc,
          description: newShortDesc,
          imageUrl: trimmedUrl,
          imageSource: resolvedSource,
        },
        token,
      );
      setNewName('');
      setNewSku('');
      setNewShortDesc('');
      setNewImageUrl('');
      setNewImageSource('local-asset');
      setShowAddForm(false);
      await onProductsChanged();
      onNotify('Product added to catalogue.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create product.');
    }
  }

  async function handleStockAdjust(product: Product, delta: number) {
    if (!token) return;
    const nextStock = Math.max(0, product.stock + delta);
    try {
      await api.adminUpdateProduct(product.id, { stock: nextStock }, token);
      await onProductsChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update stock.');
    }
  }

  async function handleDeleteProduct(product: Product) {
    if (!token) return;
    try {
      await api.adminDeleteProduct(product.id, token);
      await onProductsChanged();
      onNotify(`Removed ${product.name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  }

  async function handleOrderStatus(orderId: string, status: OrderStatus) {
    if (!token) return;
    try {
      const res = await api.adminUpdateOrderStatus(orderId, status, token);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      onNotify(`Order status updated to ${status}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status.');
    }
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-6 py-16">
        <h1 className="font-display text-3xl font-medium text-[#18181B]">Admin Console</h1>
        <p className="mt-2 text-sm text-[#71717A]">
          {adminMode === 'setup-required'
            ? 'First-run setup: create an administrator password to manage inventory, orders, and system diagnostics.'
            : 'Sign in with your administrator password to manage catalogue items, orders, and deployment status.'}
        </p>

        <form
          onSubmit={handleAdminAuth}
          className="mt-8 space-y-4 rounded-lg border border-[#E6E3DD] bg-white p-6"
        >
          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-[#52525B]">
              {adminMode === 'setup-required'
                ? 'Choose administrator password (min 8 characters)'
                : 'Administrator password'}
            </span>
            <input
              type="password"
              required
              minLength={adminMode === 'setup-required' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm"
            />
          </label>

          {adminMode === 'setup-required' && (
            <label className="block">
              <span className="text-xs font-medium text-[#52525B]">Confirm password</span>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={busy || adminMode === 'loading'}
            className="h-11 w-full rounded-md bg-[#18181B] text-sm font-medium text-[#FAF9F7] transition-colors hover:bg-[#B45309] disabled:opacity-60"
          >
            {busy
              ? 'Verifying…'
              : adminMode === 'setup-required'
                ? 'Save administrator password'
                : 'Sign in to Admin'}
          </button>
          <p className="text-xs text-[#71717A]">
            For production Vercel deployments, configure{' '}
            <code className="font-mono text-[11px]">ADMIN_PASSCODE</code> and{' '}
            <code className="font-mono text-[11px]">SESSION_SECRET</code> in project environment
            variables.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DD] pb-6">
        <div>
          <h1 className="font-display text-3xl font-medium text-[#18181B]">Store Administration</h1>
          <p className="mt-1 text-sm text-[#71717A]">
            Manage catalogue inventory, product imagery, orders, and deployment runtime status.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-md border border-[#D4D0C8] bg-white px-4 py-2 text-xs font-medium text-[#18181B] hover:border-[#18181B]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>

      <div className="mt-6 flex w-full max-w-md gap-1 rounded-lg bg-[#F2F0EC] p-1">
        {(
          [
            { id: 'products', label: 'Products' },
            { id: 'orders', label: 'Orders' },
            { id: 'system', label: 'System Status' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex-1 rounded-md py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-white text-[#18181B] shadow-sm'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'products' && (
        <div className="mt-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#18181B]">
              Catalogue inventory ({products.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-4 py-2 text-xs font-medium text-[#FAF9F7] hover:bg-[#B45309]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {showAddForm ? 'Close form' : 'Add product'}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleCreateProduct}
              className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-[#E6E3DD] bg-white p-6 sm:grid-cols-2"
            >
              {formError && (
                <p className="text-sm text-[#991B1B] sm:col-span-2" role="alert">
                  {formError}
                </p>
              )}
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">Name</span>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="R2 Brass Bookends"
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] px-3 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">Category</span>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] bg-white px-3 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">Price (USD)</span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] px-3 font-mono text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">Initial stock</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] px-3 font-mono text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">SKU (optional)</span>
                <input
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                  placeholder="KG-OBJ-009"
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] px-3 font-mono text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">
                  Upload image (Cloudinary / local fallback)
                </span>
                <div className="mt-1 flex items-center gap-3">
                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-[#D4D0C8] bg-[#FAF9F7] px-3 text-xs font-medium text-[#18181B] hover:border-[#18181B]">
                    <UploadCloud className="h-4 w-4" aria-hidden="true" />
                    {uploading ? 'Uploading…' : 'Choose image'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageFile}
                      className="hidden"
                    />
                  </label>
                  {newImageUrl && (
                    <span className="truncate font-mono text-[11px] text-[#52525B]">
                      {newImageSource === 'cloudinary'
                        ? 'Uploaded to Cloudinary'
                        : newImageSource === 'local-upload'
                          ? 'Stored locally'
                          : 'URL set'}
                    </span>
                  )}
                </div>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#52525B]">
                  Or direct image URL (optional)
                </span>
                <input
                  type="url"
                  value={newImageUrl}
                  onChange={(e) => {
                    setNewImageUrl(e.target.value);
                    setNewImageSource(e.target.value.startsWith('/') ? 'local-asset' : 'external-url');
                  }}
                  placeholder="https://example.com/product.jpg"
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] px-3 text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-[#52525B]">Short description</span>
                <input
                  required
                  value={newShortDesc}
                  onChange={(e) => setNewShortDesc(e.target.value)}
                  placeholder="Solid milled brass desk pair with felt underside."
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] px-3 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-md border border-[#D4D0C8] px-4 py-2 text-xs font-medium text-[#52525B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#18181B] px-5 py-2 text-xs font-medium text-[#FAF9F7] hover:bg-[#B45309]"
                >
                  Save product
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 overflow-x-auto rounded-lg border border-[#E6E3DD] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E6E3DD] text-xs text-[#71717A]">
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Image Source</th>
                  <th className="px-4 py-3 text-right font-medium">Price</th>
                  <th className="px-4 py-3 text-right font-medium">Stock</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEDE9]">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-[#18181B]">{p.name}</td>
                    <td className="px-4 py-3 text-[#52525B]">{p.category}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#71717A]">{p.sku}</td>
                    <td className="px-4 py-3 text-xs text-[#52525B]">
                      {p.imageSource === 'cloudinary'
                        ? 'Cloudinary'
                        : p.imageSource === 'external-url'
                          ? 'External URL'
                          : p.imageSource === 'local-upload'
                            ? 'Local upload'
                            : p.imageSource === 'svg-illustration'
                              ? 'SVG visual'
                              : 'Static asset'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#18181B]">
                      {formatCurrency(p.price)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleStockAdjust(p, -1)}
                          className="h-6 w-6 rounded border border-[#D4D0C8] text-xs hover:bg-[#F2F0EC]"
                          aria-label={`Decrease stock for ${p.name}`}
                        >
                          -
                        </button>
                        <span className={`w-7 text-center ${p.stock <= 10 ? 'text-[#B45309]' : ''}`}>
                          {p.stock}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleStockAdjust(p, 1)}
                          className="h-6 w-6 rounded border border-[#D4D0C8] text-xs hover:bg-[#F2F0EC]"
                          aria-label={`Increase stock for ${p.name}`}
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(p)}
                        aria-label={`Delete ${p.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-[#71717A] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="mt-8">
          <h2 className="text-base font-semibold text-[#18181B]">
            Customer orders ({orders.length})
          </h2>
          {orders.length === 0 ? (
            <p className="mt-4 rounded-lg border border-[#E6E3DD] bg-white p-8 text-center text-sm text-[#71717A]">
              No customer orders have been placed yet. Complete a checkout flow to see orders here.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-lg border border-[#E6E3DD] bg-white">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E6E3DD] text-xs text-[#71717A]">
                    <th className="px-4 py-3 font-medium">Reference</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Items</th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEEDE9]">
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-4 py-3 font-mono text-xs text-[#18181B]">
                        {order.reference}
                        <div className="mt-0.5 font-sans text-[11px] text-[#71717A]">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#18181B]">{order.customer.fullName}</div>
                        <div className="text-xs text-[#71717A]">{order.customer.email}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#52525B]">
                        {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#18181B]">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            void handleOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          aria-label={`Order status for ${order.reference}`}
                          className="h-9 rounded-md border border-[#D4D0C8] bg-white px-2.5 text-xs"
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'system' && (
        <div className="mt-8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#18181B]">
                Deployment & runtime report
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Displays actual storage, persistence, and runtime configuration detected by the
                server.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshSystemStatus()}
              disabled={loadingStatus}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D0C8] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] hover:border-[#18181B] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {!statusReport ? (
            <p className="mt-6 text-sm text-[#71717A]">Checking runtime configuration…</p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
              <section className="rounded-lg border border-[#E6E3DD] bg-white p-6">
                <h3 className="text-sm font-semibold text-[#18181B]">Media Storage</h3>
                <p className="mt-1 text-xs text-[#52525B]">{statusReport.storage.message}</p>
                <dl className="mt-4 space-y-2 border-t border-[#EEEDE9] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Provider</dt>
                    <dd className="font-mono text-[#18181B]">{statusReport.storage.provider}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Cloud name</dt>
                    <dd className="font-mono text-[#18181B]">
                      {statusReport.storage.cloudName || 'Not set'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Upload folder</dt>
                    <dd className="font-mono text-[#18181B]">{statusReport.storage.folder}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-lg border border-[#E6E3DD] bg-white p-6">
                <h3 className="text-sm font-semibold text-[#18181B]">Data Persistence & Auth</h3>
                <p className="mt-1 text-xs text-[#52525B]">{statusReport.persistence.message}</p>
                <dl className="mt-4 space-y-2 border-t border-[#EEEDE9] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Persistence mode</dt>
                    <dd className="font-mono text-[#18181B]">{statusReport.persistence.mode}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Durable across restarts</dt>
                    <dd className="font-mono text-[#18181B]">
                      {statusReport.persistence.durableAcrossRestarts ? 'true' : 'false'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">SESSION_SECRET set</dt>
                    <dd className="font-mono text-[#18181B]">
                      {statusReport.persistence.sessionSecretConfigured ? 'true' : 'false'}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-lg border border-[#E6E3DD] bg-white p-6">
                <h3 className="text-sm font-semibold text-[#18181B]">Server Runtime</h3>
                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Target</dt>
                    <dd className="font-mono text-[#18181B]">{statusReport.deploymentTarget}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Region</dt>
                    <dd className="font-mono text-[#18181B]">{statusReport.runtime.region}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Node version</dt>
                    <dd className="font-mono text-[#18181B]">{statusReport.runtime.nodeVersion}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Uptime</dt>
                    <dd className="font-mono tabular-nums text-[#18181B]">
                      {statusReport.runtime.uptimeSeconds}s
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Memory used</dt>
                    <dd className="font-mono tabular-nums text-[#18181B]">
                      {statusReport.runtime.memoryUsedMb} / {statusReport.runtime.memoryTotalMb} MB
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-lg border border-[#E6E3DD] bg-white p-6">
                <h3 className="text-sm font-semibold text-[#18181B]">Store Totals</h3>
                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Active products</dt>
                    <dd className="font-mono tabular-nums text-[#18181B]">
                      {statusReport.totals.products}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Low stock (≤ 10)</dt>
                    <dd className="font-mono tabular-nums text-[#18181B]">
                      {statusReport.totals.lowStockProducts}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Orders placed</dt>
                    <dd className="font-mono tabular-nums text-[#18181B]">
                      {statusReport.totals.orders}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Registered customers</dt>
                    <dd className="font-mono tabular-nums text-[#18181B]">
                      {statusReport.totals.registeredCustomers}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Gross simulated sales</dt>
                    <dd className="font-mono tabular-nums text-[#18181B]">
                      {formatCurrency(statusReport.totals.totalOrderValue)}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, LogOut } from 'lucide-react';
import type { AuthUser, Order } from '../types';
import { api, formatCurrency } from '../lib/api';

interface AccountViewProps {
  user: AuthUser | null;
  token: string | null;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onLogout: () => void;
}

export function AccountView({ user, token, onAuthSuccess, onLogout }: AccountViewProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [lookupRef, setLookupRef] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupResult, setLookupResult] = useState<Order | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !user || user.role !== 'customer') {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    api
      .getMyOrders(token)
      .then((res) => setOrders(res.orders))
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  }, [token, user]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setBusy(true);
    try {
      const result =
        authTab === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, password });
      setPassword('');
      onAuthSuccess(result.token, result.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    try {
      const { order } = await api.lookupOrder(lookupRef, lookupEmail);
      setLookupResult(order);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Order not found.');
    }
  }

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-10 md:py-14">
      <h1 className="font-display text-3xl font-medium text-[#18181B] md:text-4xl">
        Customer Account
      </h1>
      <p className="mt-2 text-sm text-[#71717A]">
        Sign in to review past orders, or look up any guest order by reference code.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {user && user.role === 'customer' ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E3DD] pb-6">
                <div>
                  <h2 className="text-lg font-semibold text-[#18181B]">{user.name}</h2>
                  <p className="text-sm text-[#71717A]">{user.email}</p>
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

              <h3 className="mt-8 text-base font-semibold text-[#18181B]">Order history</h3>
              {ordersLoading ? (
                <p className="mt-4 text-sm text-[#71717A]">Loading your orders…</p>
              ) : orders.length === 0 ? (
                <p className="mt-4 rounded-md border border-[#E6E3DD] bg-white p-6 text-sm text-[#71717A]">
                  You have not placed any orders yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {orders.map((order) => (
                    <li
                      key={order.id}
                      className="rounded-lg border border-[#E6E3DD] bg-white p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-mono font-medium text-[#18181B]">
                          {order.reference}
                        </span>
                        <span className="text-xs text-[#71717A]">
                          {new Date(order.createdAt).toLocaleDateString()} · {order.status}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#52525B]">
                        {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                      </p>
                      <div className="mt-3 flex items-center justify-between border-t border-[#EEEDE9] pt-3 text-sm">
                        <span className="text-xs text-[#71717A]">{order.paymentStatus}</span>
                        <span className="font-mono font-medium tabular-nums text-[#18181B]">
                          {formatCurrency(order.total)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-[#E6E3DD] bg-white p-6 md:p-8">
              <div className="flex gap-1 rounded-md bg-[#F2F0EC] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded py-2 text-xs font-medium transition-colors ${
                    authTab === 'login'
                      ? 'bg-white text-[#18181B] shadow-sm'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded py-2 text-xs font-medium transition-colors ${
                    authTab === 'register'
                      ? 'bg-white text-[#18181B] shadow-sm'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  Create account
                </button>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#991B1B]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
                {authTab === 'register' && (
                  <label className="block">
                    <span className="text-xs font-medium text-[#52525B]">Full name</span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="text-xs font-medium text-[#52525B]">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#52525B]">Password</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 w-full rounded-md bg-[#18181B] text-sm font-medium text-[#FAF9F7] transition-colors hover:bg-[#B45309] disabled:opacity-60"
                >
                  {busy
                    ? 'Please wait…'
                    : authTab === 'login'
                      ? 'Sign in'
                      : 'Create customer account'}
                </button>
              </form>
              <p className="mt-4 text-xs text-[#71717A]">
                Passwords are salted and hashed with scrypt on the server. Session tokens stay in
                memory only.
              </p>
            </div>
          )}
        </div>

        <aside className="lg:col-span-5">
          <div className="rounded-lg border border-[#E6E3DD] bg-[#F2F0EC]/60 p-6">
            <h2 className="text-base font-semibold text-[#18181B]">Guest order lookup</h2>
            <p className="mt-1 text-xs text-[#71717A]">
              Check the status of any order using your reference code and email address.
            </p>
            <form onSubmit={handleLookup} className="mt-5 space-y-3.5">
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">Order reference</span>
                <input
                  type="text"
                  required
                  placeholder="KG-20261223-A1B2"
                  value={lookupRef}
                  onChange={(e) => setLookupRef(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] bg-white px-3 font-mono text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#52525B]">Email used at checkout</span>
                <input
                  type="email"
                  required
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#D4D0C8] bg-white px-3 text-sm"
                />
              </label>
              <button
                type="submit"
                className="h-10 w-full rounded-md bg-[#18181B] text-sm font-medium text-[#FAF9F7] hover:bg-[#B45309]"
              >
                Track order
              </button>
            </form>

            {lookupError && (
              <p className="mt-4 text-xs text-[#991B1B]" role="alert">
                {lookupError}
              </p>
            )}

            {lookupResult && (
              <div className="mt-5 rounded-md border border-[#E6E3DD] bg-white p-4 text-sm">
                <div className="flex justify-between font-mono text-xs text-[#18181B]">
                  <span>{lookupResult.reference}</span>
                  <span>{lookupResult.status}</span>
                </div>
                <p className="mt-2 text-xs text-[#52525B]">
                  {lookupResult.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                </p>
                <p className="mt-2 font-mono text-sm font-medium tabular-nums text-[#18181B]">
                  Total: {formatCurrency(lookupResult.total)}
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

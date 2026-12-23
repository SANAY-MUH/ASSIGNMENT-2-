import { useState, type FormEvent } from 'react';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import type { AuthUser, CartItem, CustomerInfo, Order, PaymentMethod, Product } from '../types';
import { api, formatCurrency } from '../lib/api';
import { ProductVisual } from './ProductVisual';

interface CheckoutViewProps {
  items: CartItem[];
  products: Product[];
  user: AuthUser | null;
  token: string | null;
  freeShippingThreshold: number;
  flatShippingFee: number;
  onBack: () => void;
  onOrderPlaced: (order: Order) => void;
}

export function CheckoutView({
  items,
  products,
  user,
  token,
  freeShippingThreshold,
  flatShippingFee,
  onBack,
  onOrderPlaced,
}: CheckoutViewProps) {
  const [customer, setCustomer] = useState<CustomerInfo>({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
    country: 'United States',
    notes: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      return { ...item, product, lineTotal: product.price * item.quantity };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = subtotal >= freeShippingThreshold || subtotal === 0 ? 0 : flatShippingFee;
  const total = subtotal + shipping;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (lines.length === 0) {
      setError('Your bag is empty.');
      return;
    }
    if (customer.fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (customer.phone.trim().length < 7) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (customer.address.trim().length < 5) {
      setError('Please enter your complete shipping address.');
      return;
    }

    setSubmitting(true);
    try {
      const { order } = await api.createOrder(
        {
          customer,
          items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          paymentMethod,
        },
        token,
      );
      onOrderPlaced(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 md:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#52525B] transition-colors hover:text-[#18181B]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Continue shopping
      </button>

      <h1 className="mt-6 font-display text-3xl font-medium text-[#18181B] md:text-4xl">
        Checkout
      </h1>
      <p className="mt-2 text-sm text-[#71717A]">
        Academic project checkout — payment methods are simulated and no real card data is collected.
      </p>

      {lines.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[#E6E3DD] bg-white p-10 text-center">
          <p className="text-base font-medium text-[#18181B]">No items in your bag</p>
          <p className="mt-1.5 text-sm text-[#71717A]">
            Add a product before completing checkout.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-6 rounded-md bg-[#18181B] px-5 py-2.5 text-sm font-medium text-[#FAF9F7] hover:bg-[#B45309]"
          >
            Browse catalogue
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start"
          noValidate
        >
          <div className="space-y-8 lg:col-span-7">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <section className="border-t border-[#E6E3DD] pt-6">
              <h2 className="text-base font-semibold text-[#18181B]">01. Contact & Shipping</h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-[#52525B]">Full name</span>
                  <input
                    type="text"
                    required
                    value={customer.fullName}
                    onChange={(e) => setCustomer((c) => ({ ...c, fullName: e.target.value }))}
                    placeholder="Alex Rivera"
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm text-[#18181B]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#52525B]">Email address</span>
                  <input
                    type="email"
                    required
                    value={customer.email}
                    onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))}
                    placeholder="you@example.com"
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm text-[#18181B]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#52525B]">Phone number</span>
                  <input
                    type="tel"
                    required
                    value={customer.phone}
                    onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))}
                    placeholder="+1 555 014 2810"
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm text-[#18181B]"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-[#52525B]">Street address</span>
                  <input
                    type="text"
                    required
                    value={customer.address}
                    onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))}
                    placeholder="420 Cedar Avenue, Apt 3B"
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm text-[#18181B]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#52525B]">City</span>
                  <input
                    type="text"
                    required
                    value={customer.city}
                    onChange={(e) => setCustomer((c) => ({ ...c, city: e.target.value }))}
                    placeholder="Portland"
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm text-[#18181B]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#52525B]">Postal code</span>
                  <input
                    type="text"
                    required
                    value={customer.postalCode}
                    onChange={(e) => setCustomer((c) => ({ ...c, postalCode: e.target.value }))}
                    placeholder="97205"
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm text-[#18181B]"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-[#52525B]">Country</span>
                  <input
                    type="text"
                    required
                    value={customer.country}
                    onChange={(e) => setCustomer((c) => ({ ...c, country: e.target.value }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 text-sm text-[#18181B]"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-[#52525B]">
                    Delivery notes (optional)
                  </span>
                  <textarea
                    rows={2}
                    value={customer.notes || ''}
                    onChange={(e) => setCustomer((c) => ({ ...c, notes: e.target.value }))}
                    placeholder="Gate code, preferred drop-off spot, etc."
                    className="mt-1.5 w-full rounded-md border border-[#D4D0C8] bg-white px-3.5 py-2.5 text-sm text-[#18181B]"
                  />
                </label>
              </div>
            </section>

            <section className="border-t border-[#E6E3DD] pt-6">
              <h2 className="text-base font-semibold text-[#18181B]">
                02. Payment Method (Simulated)
              </h2>
              <div className="mt-4 space-y-3">
                {(
                  [
                    {
                      id: 'cash_on_delivery',
                      title: 'Cash on Delivery',
                      desc: 'Pay the courier upon arrival. Order is recorded with simulated pending COD status.',
                    },
                    {
                      id: 'simulated_card',
                      title: 'Simulated Card Authorization',
                      desc: 'Demonstrates an instant authorized checkout flow without collecting card details.',
                    },
                    {
                      id: 'simulated_bank_transfer',
                      title: 'Simulated Bank Transfer',
                      desc: 'Confirms order immediately with reference number for academic demonstration.',
                    },
                  ] as const
                ).map((option) => (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-start gap-3.5 rounded-md border p-4 transition-colors ${
                      paymentMethod === option.id
                        ? 'border-[#B45309] bg-white'
                        : 'border-[#E6E3DD] bg-transparent hover:border-[#A1A1AA]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.id}
                      checked={paymentMethod === option.id}
                      onChange={() => setPaymentMethod(option.id)}
                      className="mt-1 h-4 w-4 accent-[#B45309]"
                    />
                    <div>
                      <p className="text-sm font-medium text-[#18181B]">{option.title}</p>
                      <p className="mt-0.5 text-xs text-[#71717A]">{option.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </section>
          </div>

          <aside className="rounded-lg border border-[#E6E3DD] bg-white p-6 lg:sticky lg:top-24 lg:col-span-5">
            <h2 className="text-base font-semibold text-[#18181B]">Order Summary</h2>
            <ul className="mt-5 divide-y divide-[#EEEDE9]">
              {lines.map(({ product, quantity, lineTotal }) => (
                <li key={product.id} className="flex items-center gap-3.5 py-3.5 first:pt-0">
                  <div className="h-14 w-16 shrink-0 overflow-hidden rounded bg-[#F2F0EC]">
                    <ProductVisual product={product} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#18181B]">{product.name}</p>
                    <p className="text-xs text-[#71717A] tabular-nums">Qty {quantity}</p>
                  </div>
                  <span className="font-mono text-sm tabular-nums text-[#18181B]">
                    {formatCurrency(lineTotal)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2.5 border-t border-[#E6E3DD] pt-4 text-sm">
              <div className="flex justify-between text-[#52525B]">
                <dt>Subtotal</dt>
                <dd className="font-mono tabular-nums text-[#18181B]">{formatCurrency(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-[#52525B]">
                <dt>Shipping</dt>
                <dd className="font-mono tabular-nums text-[#18181B]">
                  {shipping === 0 ? 'Free' : formatCurrency(shipping)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#E6E3DD] pt-3 text-base font-semibold text-[#18181B]">
                <dt>Total</dt>
                <dd className="font-mono tabular-nums">{formatCurrency(total)}</dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 h-12 w-full rounded-md bg-[#18181B] px-5 text-sm font-medium text-[#FAF9F7] transition-colors hover:bg-[#B45309] disabled:opacity-60"
            >
              {submitting ? 'Placing order…' : `Place order · ${formatCurrency(total)}`}
            </button>
            <p className="mt-3 text-center text-[11px] text-[#71717A]">
              Final prices and inventory are verified on the server.
            </p>
          </aside>
        </form>
      )}
    </div>
  );
}

import { CheckCircle2 } from 'lucide-react';
import type { Order } from '../types';
import { formatCurrency } from '../lib/api';

interface OrderConfirmationViewProps {
  order: Order;
  onContinueShopping: () => void;
  onViewAccount: () => void;
}

const PAYMENT_LABEL: Record<Order['paymentMethod'], string> = {
  cash_on_delivery: 'Cash on Delivery (Simulated)',
  simulated_card: 'Simulated Card Authorization',
  simulated_bank_transfer: 'Simulated Bank Transfer',
};

export function OrderConfirmationView({
  order,
  onContinueShopping,
  onViewAccount,
}: OrderConfirmationViewProps) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-14 md:py-20">
      <div className="border-b border-[#E6E3DD] pb-8">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#166534]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          <span>Order confirmed</span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-medium text-[#18181B] md:text-4xl">
          Thank you, {order.customer.fullName.split(' ')[0]}
        </h1>
        <p className="mt-2 text-sm text-[#52525B]">
          Reference <span className="font-mono font-medium text-[#18181B]">{order.reference}</span>{' '}
          · Placed on {new Date(order.createdAt).toLocaleString()}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
        <div>
          <h2 className="text-sm font-semibold text-[#18181B]">Shipping details</h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
            {order.customer.fullName}
            <br />
            {order.customer.address}
            <br />
            {order.customer.city}, {order.customer.postalCode}
            <br />
            {order.customer.country}
            <br />
            {order.customer.email} · {order.customer.phone}
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-[#18181B]">Payment & fulfillment</h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
            Method: {PAYMENT_LABEL[order.paymentMethod]}
            <br />
            Payment status: {order.paymentStatus}
            <br />
            Order status: {order.status}
          </p>
        </div>
      </div>

      <div className="mt-10 rounded-lg border border-[#E6E3DD] bg-white p-6">
        <h2 className="text-sm font-semibold text-[#18181B]">Items ordered</h2>
        <ul className="mt-4 divide-y divide-[#EEEDE9] text-sm">
          {order.items.map((item) => (
            <li key={item.productId} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-medium text-[#18181B]">{item.name}</p>
                <p className="text-xs text-[#71717A] tabular-nums">
                  {item.sku} · Qty {item.quantity} × {formatCurrency(item.unitPrice)}
                </p>
              </div>
              <span className="font-mono tabular-nums text-[#18181B]">
                {formatCurrency(item.lineTotal)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-[#E6E3DD] pt-4 text-sm">
          <div className="flex justify-between text-[#52525B]">
            <dt>Subtotal</dt>
            <dd className="font-mono tabular-nums">{formatCurrency(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-[#52525B]">
            <dt>Shipping</dt>
            <dd className="font-mono tabular-nums">
              {order.shippingFee === 0 ? 'Free' : formatCurrency(order.shippingFee)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-[#E6E3DD] pt-2.5 text-base font-semibold text-[#18181B]">
            <dt>Total</dt>
            <dd className="font-mono tabular-nums">{formatCurrency(order.total)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onContinueShopping}
          className="rounded-md bg-[#18181B] px-5 py-2.5 text-sm font-medium text-[#FAF9F7] hover:bg-[#B45309]"
        >
          Continue shopping
        </button>
        <button
          type="button"
          onClick={onViewAccount}
          className="rounded-md border border-[#D4D0C8] bg-white px-5 py-2.5 text-sm font-medium text-[#18181B] hover:border-[#18181B]"
        >
          Order lookup & account
        </button>
      </div>
    </div>
  );
}

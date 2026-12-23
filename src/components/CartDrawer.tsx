import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Product } from '../types';
import { formatCurrency } from '../lib/api';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  freeShippingThreshold: number;
  flatShippingFee: number;
  onClose: () => void;
  onUpdateQty: (productId: string, nextQty: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: () => void;
  onExplore: () => void;
}

export function CartDrawer({
  open,
  items,
  products,
  freeShippingThreshold,
  flatShippingFee,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout,
  onExplore,
}: CartDrawerProps) {
  if (!open) return null;

  const lines = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      return { ...item, product, lineTotal: product.price * item.quantity };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const shipping = subtotal >= freeShippingThreshold || subtotal === 0 ? 0 : flatShippingFee;
  const total = subtotal + shipping;
  const remainingForFree = Math.max(0, freeShippingThreshold - subtotal);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div
        className="fixed inset-0 bg-[#18181B]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FAF9F7] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6E3DD] px-6 py-5">
          <div>
            <h2 className="font-display text-xl font-medium text-[#18181B]">Shopping Bag</h2>
            <p className="mt-0.5 text-xs text-[#71717A] tabular-nums">
              {lines.reduce((s, l) => s + l.quantity, 0)} item(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="flex h-10 w-10 items-center justify-center rounded-md text-[#52525B] transition-colors hover:bg-[#EEEDE9] hover:text-[#18181B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {lines.length > 0 && (
          <div className="border-b border-[#E6E3DD] bg-[#F2F0EC] px-6 py-3">
            <p className="text-xs text-[#52525B]">
              {remainingForFree === 0
                ? 'Your order qualifies for complimentary standard shipping.'
                : `Add ${formatCurrency(remainingForFree)} more for complimentary standard shipping.`}
            </p>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#DEDAD2]">
              <div
                className="h-full bg-[#B45309] transition-all duration-300"
                style={{
                  width: `${Math.min(100, (subtotal / freeShippingThreshold) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-9 w-9 stroke-[1.25] text-[#A1A1AA]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-medium text-[#18181B]">Your bag is empty</h3>
              <p className="mt-1.5 max-w-xs text-sm text-[#71717A]">
                Explore architectural lighting, audio hardware, tableware, and leather carry goods.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExplore();
                }}
                className="mt-6 rounded-md bg-[#18181B] px-5 py-2.5 text-sm font-medium text-[#FAF9F7] transition-colors hover:bg-[#B45309]"
              >
                Explore catalogue
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E3DD]">
              {lines.map(({ product, quantity, lineTotal }) => (
                <li key={product.id} className="flex gap-4 py-5 first:pt-0">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-md bg-[#F2F0EC]">
                    <ProductVisual product={product} className="h-full w-full" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#18181B]">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#71717A]">
                          {product.category} · {formatCurrency(product.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-[#EEEDE9] hover:text-[#991B1B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="inline-flex items-center rounded-md border border-[#DEDAD2] bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, quantity - 1)}
                          aria-label={`Decrease quantity for ${product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#52525B] hover:text-[#18181B]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs tabular-nums text-[#18181B]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= product.stock}
                          onClick={() => onUpdateQty(product.id, quantity + 1)}
                          aria-label={`Increase quantity for ${product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#52525B] hover:text-[#18181B] disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-medium tabular-nums text-[#18181B]">
                        {formatCurrency(lineTotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-[#E6E3DD] bg-white px-6 py-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-[#52525B]">
                <dt>Subtotal</dt>
                <dd className="font-mono tabular-nums text-[#18181B]">{formatCurrency(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-[#52525B]">
                <dt>Standard shipping</dt>
                <dd className="font-mono tabular-nums text-[#18181B]">
                  {shipping === 0 ? 'Free' : formatCurrency(shipping)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#E6E3DD] pt-2.5 text-base font-semibold text-[#18181B]">
                <dt>Total</dt>
                <dd className="font-mono tabular-nums">{formatCurrency(total)}</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="mt-5 w-full rounded-md bg-[#18181B] px-5 py-3 text-sm font-medium text-[#FAF9F7] transition-colors hover:bg-[#B45309]"
            >
              Proceed to checkout
            </button>
            <p className="mt-2.5 text-center text-[11px] text-[#71717A]">
              Simulated academic checkout — no real charges are processed.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}

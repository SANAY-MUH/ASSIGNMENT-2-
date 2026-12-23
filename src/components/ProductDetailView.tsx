import { useEffect, useState } from 'react';
import { ArrowLeft, Minus, Plus } from 'lucide-react';
import type { Product } from '../types';
import { formatCurrency } from '../lib/api';
import { ProductVisual } from './ProductVisual';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  related: Product[];
  onBack: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onSelectProduct: (product: Product) => void;
}

export function ProductDetailView({
  product,
  related,
  onBack,
  onAddToCart,
  onSelectProduct,
}: ProductDetailViewProps) {
  const images =
    product.gallery && product.gallery.length > 0
      ? product.gallery
      : product.imageUrl
        ? [product.imageUrl]
        : [];
  const [activeImage, setActiveImage] = useState(images[0] || '');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setActiveImage(images[0] || '');
    setQuantity(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  const outOfStock = product.stock <= 0;

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 md:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#52525B] transition-colors hover:text-[#18181B]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to catalogue
      </button>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        {/* Gallery */}
        <div className="lg:col-span-7">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#F2F0EC]">
            <ProductVisual
              product={product}
              overrideUrl={activeImage || undefined}
              className="h-full w-full"
            />
          </div>

          {images.length > 1 && (
            <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
              {images.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  className={`h-20 w-24 shrink-0 overflow-hidden rounded-md border transition-colors ${
                    activeImage === url
                      ? 'border-[#B45309]'
                      : 'border-[#E6E3DD] hover:border-[#A1A1AA]'
                  }`}
                  aria-label={`View image ${idx + 1} for ${product.name}`}
                >
                  <img
                    src={url}
                    alt={`${product.name} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs text-[#71717A]">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{product.sku}</span>
            {product.imageSource === 's3' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Hosted on Amazon S3</span>
              </>
            )}
          </div>

          <h1 className="mt-2.5 font-display text-3xl font-medium tracking-tight text-[#18181B] md:text-4xl">
            {product.name}
          </h1>

          <p className="mt-4 font-mono text-2xl font-medium tabular-nums text-[#18181B]">
            {formatCurrency(product.price)}
          </p>

          <p className="mt-1.5 text-sm text-[#52525B] tabular-nums">
            {outOfStock
              ? 'Currently out of stock'
              : product.stock <= 10
                ? `Low stock · ${product.stock} remaining`
                : `In stock · ${product.stock} available`}
          </p>

          <p className="mt-6 text-[15px] leading-relaxed text-[#3F3F46]">{product.description}</p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex h-11 items-center justify-between rounded-md border border-[#D4D0C8] bg-white sm:w-32">
              <button
                type="button"
                disabled={outOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-full w-10 items-center justify-center text-[#52525B] hover:text-[#18181B] disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono text-sm tabular-nums text-[#18181B]">{quantity}</span>
              <button
                type="button"
                disabled={outOfStock || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                aria-label="Increase quantity"
                className="flex h-full w-10 items-center justify-center text-[#52525B] hover:text-[#18181B] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(product, quantity)}
              className="h-11 flex-1 rounded-md bg-[#18181B] px-6 text-sm font-medium text-[#FAF9F7] transition-colors hover:bg-[#B45309] disabled:cursor-not-allowed disabled:bg-[#E6E3DD] disabled:text-[#71717A]"
            >
              {outOfStock
                ? 'Out of stock'
                : `Add to bag · ${formatCurrency(product.price * quantity)}`}
            </button>
          </div>

          <p className="mt-3 text-xs text-[#71717A]">
            Complimentary standard shipping on orders over $150. 30-day studio returns.
          </p>

          {product.specs && product.specs.length > 0 && (
            <div className="mt-10 border-t border-[#E6E3DD] pt-6">
              <h2 className="text-sm font-semibold text-[#18181B]">Specifications</h2>
              <dl className="mt-4 divide-y divide-[#EEEDE9] text-sm">
                {product.specs.map((spec) => (
                  <div key={spec.label} className="grid grid-cols-3 gap-4 py-3">
                    <dt className="text-[#71717A]">{spec.label}</dt>
                    <dd className="col-span-2 text-[#18181B]">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20 border-t border-[#E6E3DD] pt-14">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-2xl font-medium text-[#18181B]">
              Related objects
            </h2>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onSelect={onSelectProduct}
                onAddToCart={(p) => onAddToCart(p, 1)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

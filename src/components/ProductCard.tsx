import { Plus } from 'lucide-react';
import type { Product } from '../types';
import { formatCurrency } from '../lib/api';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({ product, onSelect, onAddToCart }: ProductCardProps) {
  const outOfStock = product.stock <= 0;

  return (
    <article className="group flex flex-col bg-transparent transition-transform duration-200 ease-out hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#F2F0EC] text-left focus-visible:outline-offset-2"
        aria-label={`View details for ${product.name}`}
      >
        <ProductVisual product={product} className="h-full w-full" />
      </button>

      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#71717A]">
          <div className="flex items-center gap-1.5 truncate">
            <span>{product.category}</span>
            {product.newArrival && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#B45309]">New</span>
              </>
            )}
            {outOfStock && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#991B1B]">Sold out</span>
              </>
            )}
          </div>
          <span className="font-mono text-[11px] tabular-nums text-[#71717A] shrink-0">
            {product.sku}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1.5 text-left text-base font-semibold leading-snug text-[#18181B] transition-colors hover:text-[#B45309]"
        >
          {product.name}
        </button>

        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#52525B]">
          {product.shortDescription}
        </p>

        <div className="mt-auto flex items-center justify-between border-t border-[#E6E3DD] pt-3.5 mt-4">
          <span className="font-mono text-[15px] font-medium tabular-nums text-[#18181B]">
            {formatCurrency(product.price)}
          </span>
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:cursor-not-allowed disabled:text-[#A1A1AA] bg-[#18181B] text-[#FAF9F7] hover:bg-[#B45309] disabled:bg-[#E6E3DD]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {outOfStock ? 'Unavailable' : 'Add to bag'}
          </button>
        </div>
      </div>
    </article>
  );
}

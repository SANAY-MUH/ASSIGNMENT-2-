import { useState } from 'react';
import { Package } from 'lucide-react';
import type { Product } from '../types';

interface ProductVisualProps {
  product: Pick<Product, 'name' | 'category' | 'imageUrl' | 'svgVariant'>;
  overrideUrl?: string;
  className?: string;
}

function ArchitecturalIllustration({ variant }: { variant?: Product['svgVariant'] }) {
  if (variant === 'stand') {
    return (
      <svg
        viewBox="0 0 400 300"
        className="h-full w-full"
        role="img"
        aria-label="Architectural aluminum laptop stand illustration"
      >
        <defs>
          <linearGradient id="bgStand" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EFEDE8" />
            <stop offset="100%" stopColor="#E3E0D9" />
          </linearGradient>
          <linearGradient id="metalTop" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#D4D4D8" />
            <stop offset="55%" stopColor="#E4E4E7" />
            <stop offset="100%" stopColor="#A1A1AA" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bgStand)" />
        <ellipse cx="206" cy="238" rx="126" ry="12" fill="#18181B" opacity="0.08" />
        {/* Back riser */}
        <path d="M128 214 L290 214 L290 228 L120 228 Z" fill="#A1A1AA" />
        <path d="M120 228 L142 126 L158 126 L136 228 Z" fill="#71717A" />
        {/* Top tilted deck */}
        <path d="M108 128 L254 88 L302 152 L156 196 Z" fill="url(#metalTop)" stroke="#71717A" strokeWidth="1" />
        <path d="M108 128 L156 196 L156 206 L108 138 Z" fill="#71717A" />
        {/* Silicone grip strip */}
        <line x1="138" y1="142" x2="254" y2="110" stroke="#27272A" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
        <line x1="162" y1="176" x2="278" y2="144" stroke="#27272A" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }

  if (variant === 'notebooks') {
    return (
      <svg
        viewBox="0 0 400 300"
        className="h-full w-full"
        role="img"
        aria-label="Linen grid folio notebook pair illustration"
      >
        <defs>
          <linearGradient id="bgNote" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F2EFE9" />
            <stop offset="100%" stopColor="#E6E1D6" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bgNote)" />
        <ellipse cx="205" cy="242" rx="120" ry="12" fill="#18181B" opacity="0.09" />
        {/* Back notebook */}
        <g transform="rotate(-6 200 150)">
          <rect x="132" y="62" width="132" height="178" rx="4" fill="#CFC5B4" stroke="#9E927E" strokeWidth="1" />
          <rect x="132" y="62" width="16" height="178" rx="2" fill="#8C7E6A" />
        </g>
        {/* Front notebook */}
        <g transform="rotate(4 205 155)">
          <rect x="148" y="68" width="132" height="178" rx="4" fill="#F5F2EB" stroke="#B7AC9A" strokeWidth="1" />
          <rect x="148" y="68" width="16" height="178" rx="2" fill="#B45309" opacity="0.88" />
          <rect x="184" y="102" width="76" height="44" fill="none" stroke="#9E927E" strokeWidth="0.9" />
          <line x1="196" y1="118" x2="248" y2="118" stroke="#71717A" strokeWidth="1.2" />
          <line x1="196" y1="130" x2="232" y2="130" stroke="#A1A1AA" strokeWidth="1" />
        </g>
      </svg>
    );
  }

  // Default: honed limestone catchall tray
  return (
    <svg
      viewBox="0 0 400 300"
      className="h-full w-full"
      role="img"
      aria-label="Honed limestone catchall valet tray illustration"
    >
      <defs>
        <linearGradient id="bgTray" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F0EEE9" />
          <stop offset="100%" stopColor="#E1DDD5" />
        </linearGradient>
        <linearGradient id="stoneOuter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D6D1C7" />
          <stop offset="100%" stopColor="#B8B1A5" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#bgTray)" />
      <ellipse cx="200" cy="212" rx="134" ry="18" fill="#18181B" opacity="0.09" />
      {/* Outer slab */}
      <rect x="74" y="128" width="252" height="72" rx="14" fill="url(#stoneOuter)" stroke="#A39B8D" strokeWidth="1" />
      {/* Recessed inner well */}
      <rect x="92" y="140" width="216" height="44" rx="8" fill="#E8E4DC" stroke="#BDB6AA" strokeWidth="1" />
      {/* Minimal brass pen */}
      <line x1="126" y1="164" x2="246" y2="154" stroke="#B45309" strokeWidth="5" strokeLinecap="round" />
      <line x1="246" y1="154" x2="256" y2="153" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
      {/* Subtle stone key fob */}
      <circle cx="278" cy="164" r="10" fill="none" stroke="#52525B" strokeWidth="2" />
    </svg>
  );
}

export function ProductVisual({ product, overrideUrl, className = '' }: ProductVisualProps) {
  const [failed, setFailed] = useState(false);
  const src = overrideUrl ?? product.imageUrl;

  if (!src && product.svgVariant) {
    return (
      <div className={`overflow-hidden bg-[#EEEDE9] ${className}`}>
        <ArchitecturalIllustration variant={product.svgVariant} />
      </div>
    );
  }

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#F2F0EC] to-[#E5E2DC] px-6 text-center text-[#52525B] ${className}`}
      >
        <Package className="h-7 w-7 stroke-[1.5] text-[#71717A]" aria-hidden="true" />
        <span className="text-xs font-medium text-[#52525B]">{product.name}</span>
        <span className="text-[11px] text-[#71717A]">{product.category}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#F2F0EC] ${className}`}>
      <img
        src={src}
        alt={product.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}

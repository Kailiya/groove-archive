import { useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { Product } from '../types/index.ts';

interface ProductArtworkProps {
  product: Product;
  imageUrl?: string;
  alt?: string;
  className?: string;
}

export function ProductArtwork({
  product,
  imageUrl,
  alt,
  className = '',
}: ProductArtworkProps) {
  const [errored, setErrored] = useState(false);

  const primaryUrl =
    imageUrl ||
    product.images?.find((img) => img.is_primary)?.image_url ||
    product.images?.[0]?.image_url ||
    '';

  const hasValidImage = Boolean(primaryUrl) && !errored;

  if (hasValidImage) {
    return (
      <div className={`relative overflow-hidden bg-[#1A1918] ${className}`}>
        <img
          src={primaryUrl}
          alt={alt || product.title}
          referrerPolicy="no-referrer"
          onError={() => setErrored(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden bg-[#1D1B1A] p-5 border border-[#F3EDE2]/10 ${className}`}
      aria-label={alt || product.title}
    >
      <div className="flex items-center justify-between text-[11px] font-mono tracking-wider text-[#B0A79A]">
        <span>{product.catalog_number}</span>
        <span className="uppercase">{product.format}</span>
      </div>

      <div className="my-auto flex flex-col items-center py-4 text-center">
        <div className="mb-3 flex h-20 w-20 items-center justify-center rounded-full border border-[#F3EDE2]/15 bg-[#121211]">
          <Disc3 className="h-9 w-9 text-[#B8332A]" strokeWidth={1.5} />
        </div>
        <p className="font-display text-lg leading-snug text-[#F3EDE2] line-clamp-2">
          {product.title}
        </p>
        <p className="mt-1 text-xs text-[#B0A79A]">
          {product.artist?.name || product.label}
        </p>
      </div>

      <div className="flex items-center justify-between border-t border-[#F3EDE2]/10 pt-2.5 text-[11px] text-[#B0A79A]">
        <span>{product.edition}</span>
        <span className="font-mono">{product.release_year ?? 'Archive'}</span>
      </div>
    </div>
  );
}

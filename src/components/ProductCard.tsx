import { Heart, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatIDR, formatMediaLabel } from '../lib/domain.ts';
import type { Product } from '../types/index.ts';
import { ProductArtwork } from './ArtworkFallback.tsx';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, addToCart, toggleWishlist, isInWishlist } = useStore();
  const wishlisted = isInWishlist(product.id);
  const outOfStock = product.stock <= 0;

  return (
    <article className="group flex flex-col border border-[#F3EDE2]/10 bg-[#1A1918] transition-transform duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-square w-full overflow-hidden bg-[#151413]">
        <button
          type="button"
          onClick={() => navigate('product', { productSlug: product.slug })}
          aria-label={`View ${product.title}`}
          className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8332A]"
        >
          <ProductArtwork product={product} className="h-full w-full" />
        </button>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={wishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center bg-[#121211]/85 text-[#F3EDE2] border border-[#F3EDE2]/15 transition-colors hover:border-[#B8332A] hover:text-[#B8332A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8332A]"
        >
          <Heart
            className="h-4 w-4"
            fill={wishlisted ? '#B8332A' : 'none'}
            stroke={wishlisted ? '#B8332A' : 'currentColor'}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#B0A79A]">
            <span className="font-mono uppercase tracking-wider">{formatMediaLabel(product.format)}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.category?.name || 'Archive'}</span>
          </div>

          <button
            type="button"
            onClick={() => navigate('product', { productSlug: product.slug })}
            className="mt-2 block text-left font-display text-lg font-medium leading-snug text-[#F3EDE2] transition-colors hover:text-[#B8332A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8332A]"
          >
            {product.title}
          </button>

          <p className="mt-1 text-sm text-[#B0A79A]">
            {product.artist?.name || 'Various Artists'}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#F3EDE2]/10 pt-4">
          <div>
            <p className="font-mono text-base font-medium text-[#F3EDE2] tabular-nums">
              {formatIDR(product.price)}
            </p>
            <p className="mt-0.5 text-xs text-[#B0A79A]">
              {outOfStock
                ? 'Sold Out'
                : product.stock <= 5
                  ? `Only ${product.stock} left`
                  : `${product.stock} in stock`}
            </p>
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => void addToCart(product, 1)}
            aria-label={`Add ${product.title} to cart`}
            className="inline-flex items-center gap-2 bg-[#B8332A] px-3.5 py-2 text-xs font-medium text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] disabled:cursor-not-allowed disabled:bg-[#2B2927] disabled:text-[#B0A79A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3EDE2]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{outOfStock ? 'Sold Out' : 'Add to Cart'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

import { useEffect, useState } from 'react';
import { ArrowLeft, Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatIDR, formatMediaLabel } from '../lib/domain.ts';
import { storeService } from '../services/storeService.ts';
import type { Review } from '../types/index.ts';
import { ProductArtwork } from './ArtworkFallback.tsx';
import { ProductCard } from './ProductCard.tsx';

export function ProductDetailView() {
  const {
    products,
    selectedProductSlug,
    navigate,
    addToCart,
    toggleWishlist,
    isInWishlist,
    profile,
    notify,
  } = useStore();

  const product =
    products.find((p) => p.slug === selectedProductSlug) ?? products[0] ?? null;

  const [qty, setQty] = useState(1);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setQty(1);
    setSelectedImageIdx(0);
    if (!product) return;
    void storeService
      .fetchProductReviews(product.id)
      .then(setReviews)
      .catch(() => setReviews([]));
  }, [product]);

  if (!product) {
    return (
      <main className="mx-auto max-w-[1280px] px-4 py-16 text-center sm:px-8">
        <p className="font-display text-2xl text-[#F3EDE2]">Release not found</p>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="mt-4 bg-[#B8332A] px-5 py-2.5 text-xs font-semibold text-[#F3EDE2]"
        >
          Back to Catalog
        </button>
      </main>
    );
  }

  const images = product.images ?? [];
  const activeImageUrl = images[selectedImageIdx]?.image_url;
  const wishlisted = isInWishlist(product.id);
  const outOfStock = product.stock <= 0;

  const relatedProducts = products
    .filter(
      (p) =>
        p.id !== product.id &&
        p.is_active &&
        (p.category_id === product.category_id || p.format === product.format),
    )
    .slice(0, 3);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      notify('Please sign in to post a review.', 'info');
      navigate('auth');
      return;
    }
    setSubmittingReview(true);
    try {
      const saved = await storeService.submitReview(
        product.id,
        profile.id,
        profile.full_name,
        rating,
        comment,
      );
      setReviews((prev) => {
        const filtered = prev.filter((r) => r.user_id !== profile.id);
        return [saved, ...filtered];
      });
      setComment('');
      notify('Review published.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-10 sm:px-8">
      <button
        type="button"
        onClick={() => navigate('catalog')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#B0A79A] hover:text-[#F3EDE2]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Catalog</span>
      </button>

      {/* Contiguous Purchase Module */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Artwork Gallery */}
        <div className="lg:col-span-6">
          <div className="aspect-square w-full border border-[#F3EDE2]/10 bg-[#1A1918]">
            <ProductArtwork
              product={product}
              imageUrl={activeImageUrl}
              alt={product.title}
              className="h-full w-full"
            />
          </div>

          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View artwork ${idx + 1} for ${product.title}`}
                  className={`aspect-square border overflow-hidden ${
                    selectedImageIdx === idx
                      ? 'border-[#B8332A]'
                      : 'border-[#F3EDE2]/15 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.image_url}
                    alt={img.alt_text || product.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Metadata + Purchase Controls */}
        <div className="flex flex-col justify-between lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#B0A79A]">
              <span className="font-mono uppercase tracking-wider text-[#B8332A]">
                {product.catalog_number}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatMediaLabel(product.format)}</span>
              <span aria-hidden="true">·</span>
              <span>{product.category?.name || 'Archive'}</span>
              {product.release_year && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{product.release_year}</span>
                </>
              )}
            </div>

            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-[#F3EDE2] sm:text-4xl">
              {product.title}
            </h1>
            <p className="mt-2 text-lg text-[#B0A79A]">
              {product.artist?.name} {product.label ? `— ${product.label}` : ''}
            </p>

            <div className="mt-6 flex items-baseline justify-between border-y border-[#F3EDE2]/10 py-5">
              <div>
                <p className="font-mono text-2xl font-semibold text-[#F3EDE2] tabular-nums">
                  {formatIDR(product.price)}
                </p>
                <p className="mt-1 text-xs text-[#B0A79A]">{product.edition}</p>
              </div>
              <p
                className={`font-mono text-xs font-medium ${
                  outOfStock ? 'text-[#B8332A]' : 'text-[#F3EDE2]'
                }`}
              >
                {outOfStock
                  ? 'Out of Stock'
                  : `${product.stock} copy${product.stock === 1 ? '' : ' copies'} available`}
              </p>
            </div>

            <p className="mt-6 text-sm leading-relaxed text-[#B0A79A]">
              {product.description}
            </p>

            {/* Quantity + Primary CTA + Wishlist */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="flex items-center border border-[#F3EDE2]/15 bg-[#1A1918]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  disabled={outOfStock || qty <= 1}
                  className="flex h-11 w-11 items-center justify-center text-[#F3EDE2] hover:bg-[#23211F] disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center font-mono text-sm tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))}
                  aria-label="Increase quantity"
                  disabled={outOfStock || qty >= product.stock}
                  className="flex h-11 w-11 items-center justify-center text-[#F3EDE2] hover:bg-[#23211F] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => void addToCart(product, qty)}
                className="flex-1 inline-flex items-center justify-center gap-2.5 bg-[#B8332A] px-6 py-3.5 text-sm font-semibold text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] disabled:cursor-not-allowed disabled:bg-[#2B2927] disabled:text-[#B0A79A] whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{outOfStock ? 'Sold Out' : 'Add to Cart'}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className="flex h-12 w-12 items-center justify-center border border-[#F3EDE2]/15 bg-[#1A1918] text-[#F3EDE2] hover:border-[#B8332A]"
              >
                <Heart
                  className="h-5 w-5"
                  fill={wishlisted ? '#B8332A' : 'none'}
                  stroke={wishlisted ? '#B8332A' : 'currentColor'}
                />
              </button>
            </div>
          </div>

          {/* Tracklist / Specifications */}
          {product.tracklist && product.tracklist.length > 0 && (
            <div className="mt-10 border-t border-[#F3EDE2]/10 pt-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-[#B0A79A]">
                Tracklist &amp; Specifications
              </h2>
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {product.tracklist.map((track, idx) => (
                  <li
                    key={idx}
                    className="border-b border-[#F3EDE2]/5 py-1.5 font-mono text-xs text-[#F3EDE2]"
                  >
                    {track}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 border-t border-[#F3EDE2]/10 pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-[#F3EDE2]">
              Listener Notes &amp; Reviews
            </h2>
            <p className="mt-2 text-sm text-[#B0A79A]">
              Share pressing quality, dynamic range, and packaging impressions.
            </p>

            <form onSubmit={handleReviewSubmit} className="mt-6 space-y-4 border border-[#F3EDE2]/10 bg-[#1A1918] p-5">
              <div>
                <label htmlFor="review-rating" className="block text-xs font-medium text-[#B0A79A]">
                  Rating
                </label>
                <select
                  id="review-rating"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2]"
                >
                  <option value={5}>5 Stars — Archival Mint</option>
                  <option value={4}>4 Stars — Very Good+</option>
                  <option value={3}>3 Stars — Good Pressing</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <div>
                <label htmlFor="review-comment" className="block text-xs font-medium text-[#B0A79A]">
                  Your Review
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How does this pressing sound on your system?"
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3 py-2 text-sm text-[#F3EDE2] placeholder:text-[#B0A79A]/50"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="bg-[#B8332A] px-4 py-2.5 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33] disabled:opacity-50"
              >
                {submittingReview ? 'Publishing...' : 'Submit Review'}
              </button>
            </form>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {reviews.length === 0 ? (
              <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6 text-sm text-[#B0A79A]">
                No listener reviews yet. Be the first collector to review this pressing.
              </div>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="border border-[#F3EDE2]/10 bg-[#1A1918] p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-[#F3EDE2]">
                      {rev.profile?.full_name || 'Verified Collector'}
                    </p>
                    <div className="flex items-center gap-1 text-[#B8332A]">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#B0A79A]">
                    {rev.comment}
                  </p>
                  <p className="mt-3 font-mono text-[11px] text-[#B0A79A]/70">
                    {new Date(rev.created_at).toLocaleDateString('id-ID')}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-[#F3EDE2]/10 pt-12">
          <h2 className="font-display text-2xl font-semibold text-[#F3EDE2]">
            Related Releases
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

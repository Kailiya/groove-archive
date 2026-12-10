import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatIDR, formatMediaLabel, getCartTotalsFromCartItems } from '../lib/domain.ts';
import { ProductArtwork } from './ArtworkFallback.tsx';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useStore();

  if (!cartOpen) return null;

  const totals = getCartTotalsFromCartItems(cart);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#F3EDE2]/15 bg-[#121211]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#F3EDE2]/10 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#B8332A]" />
            <h2 className="font-display text-lg font-semibold text-[#F3EDE2]">
              Your Crate ({cart.reduce((s, c) => s + c.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart drawer"
            className="flex h-9 w-9 items-center justify-center border border-[#F3EDE2]/15 text-[#B0A79A] hover:text-[#F3EDE2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {cart.length > 0 && (
          <div className="border-b border-[#F3EDE2]/10 bg-[#1A1918] px-6 py-3 text-xs text-[#B0A79A]">
            {totals.qualifiesForFreeShipping ? (
              <span className="text-[#F3EDE2]">
                Your order qualifies for complimentary insured domestic shipping.
              </span>
            ) : (
              <span>
                Add{' '}
                <span className="font-mono text-[#F3EDE2] tabular-nums">
                  {formatIDR(totals.amountToFreeShipping)}
                </span>{' '}
                more for free domestic shipping.
              </span>
            )}
          </div>
        )}

        {/* Line items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-xl text-[#F3EDE2]">Your crate is empty</p>
              <p className="mt-2 text-sm text-[#B0A79A]">
                Explore curated vinyl LPs, Japanese obi pressings, CDs, and cassettes.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('catalog');
                }}
                className="mt-6 bg-[#B8332A] px-5 py-2.5 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            <ul className="space-y-5">
              {cart.map((item) => (
                <li
                  key={item.product_id}
                  className="flex gap-4 border-b border-[#F3EDE2]/10 pb-5"
                >
                  <div className="h-20 w-20 shrink-0 border border-[#F3EDE2]/10 bg-[#1A1918]">
                    <ProductArtwork product={item.product} className="h-full w-full" />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCartOpen(false);
                            navigate('product', { productSlug: item.product.slug });
                          }}
                          className="text-left font-display text-sm font-medium text-[#F3EDE2] hover:text-[#B8332A]"
                        >
                          {item.product.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeFromCart(item.product_id)}
                          aria-label={`Remove ${item.product.title} from cart`}
                          className="text-[#B0A79A] hover:text-[#B8332A]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-[#B0A79A]">
                        {formatMediaLabel(item.product.format)} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatIDR(item.product.price)}
                        </span>
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center border border-[#F3EDE2]/15 bg-[#1A1918]">
                        <button
                          type="button"
                          onClick={() =>
                            void updateCartQuantity(item.product_id, item.quantity - 1)
                          }
                          aria-label={`Decrease quantity of ${item.product.title}`}
                          className="flex h-7 w-7 items-center justify-center text-[#F3EDE2] hover:bg-[#23211F]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.product.stock}
                          onClick={() =>
                            void updateCartQuantity(item.product_id, item.quantity + 1)
                          }
                          aria-label={`Increase quantity of ${item.product.title}`}
                          className="flex h-7 w-7 items-center justify-center text-[#F3EDE2] hover:bg-[#23211F] disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <p className="font-mono text-sm font-medium text-[#F3EDE2] tabular-nums">
                        {formatIDR(item.product.price * item.quantity)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer Summary */}
        {cart.length > 0 && (
          <div className="border-t border-[#F3EDE2]/10 bg-[#1A1918] p-6">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#B0A79A]">
                <span>Subtotal</span>
                <span className="font-mono text-[#F3EDE2] tabular-nums">
                  {formatIDR(totals.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#B0A79A]">
                <span>Shipping</span>
                <span className="font-mono text-[#F3EDE2] tabular-nums">
                  {totals.shippingCost === 0 ? 'Complimentary' : formatIDR(totals.shippingCost)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#F3EDE2]/10 pt-2 text-base font-semibold text-[#F3EDE2]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatIDR(totals.total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('checkout');
              }}
              className="mt-5 w-full bg-[#B8332A] py-3.5 text-sm font-semibold text-[#F3EDE2] transition-colors hover:bg-[#CD3D33]"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

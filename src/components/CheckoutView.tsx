import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  formatIDR,
  getCartTotalsFromCartItems,
  getOrderStatusLabel,
  isPersistedOrderReceipt,
  validateCheckoutForm,
} from '../lib/domain.ts';
import { storeService } from '../services/storeService.ts';
import type { PaymentMethod } from '../types/index.ts';

export function CheckoutView() {
  const {
    profile,
    cart,
    navigate,
    notify,
    refreshAll,
    lastOrderReceipt,
    setLastOrderReceipt,
  } = useStore();

  const [customerName, setCustomerName] = useState(profile?.full_name || '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(profile?.address || '');
  const [shippingCity, setShippingCity] = useState(profile?.city || '');
  const [postalCode, setPostalCode] = useState(profile?.postal_code || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.full_name || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
      setShippingAddress((prev) => prev || profile.address || '');
      setShippingCity((prev) => prev || profile.city || '');
      setPostalCode((prev) => prev || profile.postal_code || '');
    }
  }, [profile]);

  if (lastOrderReceipt) {
    return (
      <main className="mx-auto max-w-[820px] px-4 py-14 sm:px-8">
        <div className="border border-[#F3EDE2]/15 bg-[#1A1918] p-8 sm:p-10">
          <div className="flex items-center gap-3 text-[#B8332A]">
            <CheckCircle2 className="h-6 w-6" />
            <span className="font-mono text-xs uppercase tracking-[0.18em]">
              {getOrderStatusLabel(lastOrderReceipt.status)}
            </span>
          </div>

          <h1 className="mt-4 font-display text-3xl font-semibold text-[#F3EDE2]">
            Order #{lastOrderReceipt.order_number} Confirmed
          </h1>
          <p className="mt-2 text-sm text-[#B0A79A]">
            Thank you, {lastOrderReceipt.customer_name}. Your archival records have been reserved and stock has been updated.
          </p>

          {lastOrderReceipt.payment_method === 'bank_transfer' && (
            <div className="mt-6 border border-[#F3EDE2]/15 bg-[#121211] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F3EDE2]">
                Manual Bank Transfer Instructions
              </p>
              <p className="mt-2 text-sm text-[#B0A79A]">
                Please transfer{' '}
                <span className="font-mono font-semibold text-[#F3EDE2] tabular-nums">
                  {formatIDR(lastOrderReceipt.total_amount)}
                </span>{' '}
                to one of the accounts below and reference order{' '}
                <span className="font-mono text-[#F3EDE2]">
                  {lastOrderReceipt.order_number}
                </span>
                :
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 font-mono text-xs text-[#F3EDE2] sm:grid-cols-2">
                <div className="border border-[#F3EDE2]/10 p-3">
                  <p className="text-[#B0A79A]">BCA — PT Groove Archive</p>
                  <p className="mt-1 text-sm">4970-8812-34</p>
                </div>
                <div className="border border-[#F3EDE2]/10 p-3">
                  <p className="text-[#B0A79A]">Mandiri — PT Groove Archive</p>
                  <p className="mt-1 text-sm">124-000-9912-881</p>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 border-t border-[#F3EDE2]/10 pt-6">
            <h2 className="font-mono text-xs uppercase tracking-wider text-[#B0A79A]">
              Order Summary
            </h2>
            <ul className="mt-4 space-y-3">
              {(lastOrderReceipt.items ?? []).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between text-sm text-[#F3EDE2]"
                >
                  <span>
                    {item.product_title}{' '}
                    <span className="font-mono text-xs text-[#B0A79A]">
                      × {item.quantity}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatIDR(item.line_total)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-2 border-t border-[#F3EDE2]/10 pt-4 text-sm">
              <div className="flex justify-between text-[#B0A79A]">
                <span>Shipping to {lastOrderReceipt.shipping_city}</span>
                <span className="font-mono text-[#F3EDE2] tabular-nums">
                  {lastOrderReceipt.shipping_cost === 0
                    ? 'Complimentary'
                    : formatIDR(lastOrderReceipt.shipping_cost)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#F3EDE2]">
                <span>Total Amount</span>
                <span className="font-mono tabular-nums">
                  {formatIDR(lastOrderReceipt.total_amount)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                const orderId = lastOrderReceipt.id;
                setLastOrderReceipt(null);
                navigate('order-detail', { orderId });
              }}
              className="bg-[#B8332A] px-5 py-3 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
            >
              View Order Details
            </button>
            <button
              type="button"
              onClick={() => {
                setLastOrderReceipt(null);
                navigate('orders');
              }}
              className="border border-[#F3EDE2]/20 px-5 py-3 text-xs font-medium text-[#F3EDE2] hover:border-[#F3EDE2]/50"
            >
              View Order History
            </button>
            <button
              type="button"
              onClick={() => {
                setLastOrderReceipt(null);
                navigate('catalog');
              }}
              className="border border-[#F3EDE2]/20 px-5 py-3 text-xs font-medium text-[#B0A79A] hover:text-[#F3EDE2]"
            >
              Continue Browsing
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 text-center sm:px-8">
        <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10">
          <h1 className="font-display text-2xl font-semibold text-[#F3EDE2]">
            Sign in required for checkout
          </h1>
          <p className="mt-3 text-sm text-[#B0A79A]">
            Sign in or create a collector account so we can attach your order receipt, track delivery status, and save your shipping address.
          </p>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="mt-6 bg-[#B8332A] px-6 py-3 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
          >
            Sign In / Register
          </button>
        </div>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 text-center sm:px-8">
        <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10">
          <h1 className="font-display text-2xl font-semibold text-[#F3EDE2]">
            Your cart is empty
          </h1>
          <p className="mt-3 text-sm text-[#B0A79A]">
            Add vinyl records, CDs, cassettes, or archival merchandise before proceeding to checkout.
          </p>
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="mt-6 bg-[#B8332A] px-6 py-3 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
          >
            Explore Catalog
          </button>
        </div>
      </main>
    );
  }

  const totals = getCartTotalsFromCartItems(cart);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCheckoutForm({
      customerName,
      customerPhone,
      shippingAddress,
      shippingCity,
      postalCode,
      paymentMethod,
    });
    if (!check.valid) {
      setFieldErrors(check.fieldErrors as Record<string, string>);
      notify('Please correct the highlighted shipping fields.', 'error');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const order = await storeService.submitCheckout(
        profile.id,
        {
          customerName,
          customerPhone,
          shippingAddress,
          shippingCity,
          postalCode,
          paymentMethod,
          notes,
        },
        cart,
      );
      if (!isPersistedOrderReceipt(order)) {
        throw new Error('Transaction persistence could not be verified.');
      }
      setLastOrderReceipt(order);
      await refreshAll();
      notify(`Order ${order.order_number} placed successfully.`, 'success');
    } catch (err) {
      setLastOrderReceipt(null);
      notify(err instanceof Error ? err.message : 'Checkout failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8">
      <button
        type="button"
        onClick={() => navigate('catalog')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#B0A79A] hover:text-[#F3EDE2]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Return to Catalog</span>
      </button>

      <h1 className="mt-6 font-display text-3xl font-semibold text-[#F3EDE2]">
        Checkout &amp; Archival Dispatch
      </h1>

      <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Customer Shipping & Payment */}
        <div className="space-y-8 lg:col-span-7">
          <section className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
            <h2 className="font-display text-xl font-medium text-[#F3EDE2]">
              01. Recipient &amp; Shipping Address
            </h2>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="chk-name" className="block text-xs font-medium text-[#B0A79A]">
                  Full Name
                </label>
                <input
                  id="chk-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
                />
                {fieldErrors.customerName && (
                  <p className="mt-1 text-xs text-[#CD3D33]">{fieldErrors.customerName}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-phone" className="block text-xs font-medium text-[#B0A79A]">
                  Phone / WhatsApp Number
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="081234567890"
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
                />
                {fieldErrors.customerPhone && (
                  <p className="mt-1 text-xs text-[#CD3D33]">{fieldErrors.customerPhone}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-address" className="block text-xs font-medium text-[#B0A79A]">
                  Street Address
                </label>
                <textarea
                  id="chk-address"
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Jl. Kemang Selatan No. 42, RT 02/03"
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
                />
                {fieldErrors.shippingAddress && (
                  <p className="mt-1 text-xs text-[#CD3D33]">{fieldErrors.shippingAddress}</p>
                )}
              </div>

              <div>
                <label htmlFor="chk-city" className="block text-xs font-medium text-[#B0A79A]">
                  City / Regency
                </label>
                <input
                  id="chk-city"
                  type="text"
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  placeholder="Jakarta Selatan"
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
                />
                {fieldErrors.shippingCity && (
                  <p className="mt-1 text-xs text-[#CD3D33]">{fieldErrors.shippingCity}</p>
                )}
              </div>

              <div>
                <label htmlFor="chk-postal" className="block text-xs font-medium text-[#B0A79A]">
                  Postal Code
                </label>
                <input
                  id="chk-postal"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="12730"
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
                />
                {fieldErrors.postalCode && (
                  <p className="mt-1 text-xs text-[#CD3D33]">{fieldErrors.postalCode}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-notes" className="block text-xs font-medium text-[#B0A79A]">
                  Packing Instructions (Optional)
                </label>
                <input
                  id="chk-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Ship disc outside outer jacket"
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
                />
              </div>
            </div>
          </section>

          <section className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
            <h2 className="font-display text-xl font-medium text-[#F3EDE2]">
              02. Payment Method
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('bank_transfer')}
                className={`flex flex-col items-start border p-4 text-left transition-colors ${
                  paymentMethod === 'bank_transfer'
                    ? 'border-[#B8332A] bg-[#23211F]'
                    : 'border-[#F3EDE2]/15 bg-[#121211] hover:border-[#F3EDE2]/35'
                }`}
              >
                <CreditCard className="h-5 w-5 text-[#B8332A]" />
                <span className="mt-3 text-sm font-semibold text-[#F3EDE2]">
                  Bank Transfer (Manual)
                </span>
                <span className="mt-1 text-xs text-[#B0A79A]">
                  BCA or Mandiri transfer. Account details shown on confirmation.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('cod')}
                className={`flex flex-col items-start border p-4 text-left transition-colors ${
                  paymentMethod === 'cod'
                    ? 'border-[#B8332A] bg-[#23211F]'
                    : 'border-[#F3EDE2]/15 bg-[#121211] hover:border-[#F3EDE2]/35'
                }`}
              >
                <Truck className="h-5 w-5 text-[#B8332A]" />
                <span className="mt-3 text-sm font-semibold text-[#F3EDE2]">
                  Cash on Delivery (COD)
                </span>
                <span className="mt-1 text-xs text-[#B0A79A]">
                  Pay directly in cash upon courier arrival at your door.
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 border border-[#F3EDE2]/10 bg-[#1A1918] p-6">
            <h2 className="font-display text-xl font-medium text-[#F3EDE2]">
              Order Summary
            </h2>

            <ul className="mt-5 space-y-3 border-b border-[#F3EDE2]/10 pb-5">
              {cart.map((item) => (
                <li key={item.product_id} className="flex justify-between gap-4 text-sm">
                  <span className="text-[#F3EDE2]">
                    {item.product.title}{' '}
                    <span className="font-mono text-xs text-[#B0A79A]">
                      × {item.quantity}
                    </span>
                  </span>
                  <span className="font-mono text-[#F3EDE2] tabular-nums shrink-0">
                    {formatIDR(item.product.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between text-[#B0A79A]">
                <span>Subtotal</span>
                <span className="font-mono text-[#F3EDE2] tabular-nums">
                  {formatIDR(totals.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#B0A79A]">
                <span>Domestic Courier</span>
                <span className="font-mono text-[#F3EDE2] tabular-nums">
                  {totals.shippingCost === 0 ? 'Complimentary' : formatIDR(totals.shippingCost)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#F3EDE2]/10 pt-3 text-base font-semibold text-[#F3EDE2]">
                <span>Total Due</span>
                <span className="font-mono tabular-nums">{formatIDR(totals.total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 w-full bg-[#B8332A] py-3.5 text-sm font-semibold text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] disabled:opacity-50"
            >
              {submitting ? 'Validating Stock & Creating Order...' : 'Place Order'}
            </button>
          </div>
        </aside>
      </form>
    </main>
  );
}

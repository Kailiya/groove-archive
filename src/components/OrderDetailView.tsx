import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  Disc3,
  MapPin,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  formatIDR,
  formatMediaLabel,
  formatOrderDate,
  getOrderStatusLabel,
  getOrderTotalQuantity,
} from '../lib/domain.ts';
import { storeService } from '../services/storeService.ts';
import type { Order } from '../types/index.ts';

export function OrderDetailView() {
  const { profile, selectedOrderId, navigate } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrderDetail = useCallback(async () => {
    if (!profile || !selectedOrderId) {
      setOrder(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await storeService.fetchCustomerOrderById(profile.id, selectedOrderId);
      setOrder(data);
    } catch (err) {
      setOrder(null);
      setError(
        err instanceof Error ? err.message : 'Unable to load order details from Supabase.',
      );
    } finally {
      setLoading(false);
    }
  }, [profile, selectedOrderId]);

  useEffect(() => {
    void loadOrderDetail();
  }, [loadOrderDetail]);

  if (!profile) {
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 text-center sm:px-8">
        <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10">
          <h1 className="font-display text-2xl font-semibold text-[#F3EDE2]">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-[#B0A79A]">
            Sign in with your collector account to view this order receipt.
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

  return (
    <main className="mx-auto max-w-[1040px] px-4 py-12 sm:px-8">
      <button
        type="button"
        onClick={() => navigate('orders')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#B0A79A] hover:text-[#F3EDE2]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to My Orders</span>
      </button>

      {loading ? (
        <div className="mt-8 border border-[#F3EDE2]/10 bg-[#1A1918] p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B0A79A]">
            Loading order receipt...
          </p>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-8 border border-[#B8332A]/60 bg-[#1F1514] p-6 text-sm text-[#F3EDE2]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B8332A]" />
            <div>
              <p className="font-semibold">Could not load order details</p>
              <p className="mt-1 text-xs text-[#B0A79A]">{error}</p>
              <button
                type="button"
                onClick={() => void loadOrderDetail()}
                className="mt-4 bg-[#B8332A] px-4 py-2 text-xs font-semibold text-[#F3EDE2]"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      ) : !order ? (
        <div className="mt-8 border border-[#F3EDE2]/10 bg-[#1A1918] p-10 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#F3EDE2]">
            Order not found
          </h1>
          <p className="mt-2 text-sm text-[#B0A79A]">
            This transaction does not exist or belongs to another collector account.
          </p>
          <button
            type="button"
            onClick={() => navigate('orders')}
            className="mt-6 bg-[#B8332A] px-5 py-2.5 text-xs font-semibold text-[#F3EDE2]"
          >
            Return to My Orders
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {/* Header Card */}
          <section className="border border-[#F3EDE2]/15 bg-[#1A1918] p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F3EDE2]/10 pb-6">
              <div>
                <div className="flex items-center gap-2 text-[#B8332A]">
                  <PackageCheck className="h-4 w-4" />
                  <span className="font-mono text-xs uppercase tracking-[0.18em]">
                    {getOrderStatusLabel(order.status)}
                  </span>
                </div>
                <h1 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2]">
                  Order #{order.order_number}
                </h1>
                <p className="mt-2 text-sm text-[#B0A79A]">
                  Placed on {formatOrderDate(order.created_at, true)}
                </p>
              </div>

              <div className="border border-[#F3EDE2]/15 bg-[#121211] px-5 py-3.5 text-left sm:text-right">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#B0A79A]">
                  Total Payment
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#F3EDE2] tabular-nums">
                  {formatIDR(order.total_amount)}
                </p>
              </div>
            </div>

            {/* Bank Transfer instructions if still awaiting payment */}
            {order.payment_method === 'bank_transfer' &&
              order.status === 'awaiting_payment' && (
                <div className="mt-6 border border-[#F3EDE2]/15 bg-[#121211] p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#F3EDE2]">
                    Manual Bank Transfer Instructions
                  </p>
                  <p className="mt-2 text-sm text-[#B0A79A]">
                    Transfer{' '}
                    <span className="font-mono font-semibold text-[#F3EDE2] tabular-nums">
                      {formatIDR(order.total_amount)}
                    </span>{' '}
                    with reference{' '}
                    <span className="font-mono text-[#F3EDE2]">{order.order_number}</span>:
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

            {/* Purchased Items */}
            <div className="mt-8">
              <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-[#B0A79A]">
                {(() => {
                  const totalUnits = getOrderTotalQuantity(order.items);
                  return `Purchased Items (${totalUnits} ${totalUnits === 1 ? 'unit' : 'units'})`;
                })()}
              </h2>

              <ul className="mt-4 divide-y divide-[#F3EDE2]/10 border-t border-b border-[#F3EDE2]/10">
                {(order.items ?? []).map((item) => {
                  const thumbUrl =
                    item.product?.images?.find((img) => img.is_primary)?.image_url ||
                    item.product?.images?.[0]?.image_url ||
                    '';
                  const slug = item.product?.slug;

                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center border border-[#F3EDE2]/10 bg-[#121211] overflow-hidden">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={item.product_title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Disc3 className="h-6 w-6 text-[#B8332A]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          {slug ? (
                            <button
                              type="button"
                              onClick={() => navigate('product', { productSlug: slug })}
                              className="text-left font-display text-base font-medium text-[#F3EDE2] hover:text-[#B8332A]"
                            >
                              {item.product_title}
                            </button>
                          ) : (
                            <p className="font-display text-base font-medium text-[#F3EDE2]">
                              {item.product_title}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#B0A79A]">
                            <span>{formatMediaLabel(item.product_format)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Unit Price: {formatIDR(item.unit_price)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Qty: {item.quantity}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="font-mono text-base font-semibold text-[#F3EDE2] tabular-nums shrink-0">
                        {formatIDR(item.line_total)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Shipping + Payment Summary Grid */}
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="border border-[#F3EDE2]/10 bg-[#121211] p-5">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#B0A79A]">
                  <MapPin className="h-3.5 w-3.5 text-[#B8332A]" />
                  <span>Shipping Destination</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-[#F3EDE2]">
                  {order.customer_name}
                </p>
                <p className="mt-1 font-mono text-xs text-[#B0A79A]">
                  {order.customer_phone}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#B0A79A]">
                  {order.shipping_address}
                  <br />
                  {order.shipping_city} {order.postal_code}
                </p>
                {order.notes && (
                  <p className="mt-3 border-t border-[#F3EDE2]/10 pt-2.5 text-xs text-[#B0A79A]">
                    <span className="text-[#F3EDE2]">Note:</span> {order.notes}
                  </p>
                )}
              </div>

              <div className="border border-[#F3EDE2]/10 bg-[#121211] p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#B0A79A]">
                    {order.payment_method === 'bank_transfer' ? (
                      <CreditCard className="h-3.5 w-3.5 text-[#B8332A]" />
                    ) : (
                      <Truck className="h-3.5 w-3.5 text-[#B8332A]" />
                    )}
                    <span>Payment &amp; Totals</span>
                  </div>
                  <p className="mt-3 text-sm text-[#F3EDE2]">
                    {order.payment_method === 'bank_transfer'
                      ? 'Bank Transfer (Manual — BCA / Mandiri)'
                      : 'Cash on Delivery (COD)'}
                  </p>
                </div>

                <div className="mt-5 space-y-2 border-t border-[#F3EDE2]/10 pt-4 text-sm">
                  <div className="flex justify-between text-[#B0A79A]">
                    <span>Items Subtotal</span>
                    <span className="font-mono text-[#F3EDE2] tabular-nums">
                      {formatIDR(order.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#B0A79A]">
                    <span>Domestic Courier</span>
                    <span className="font-mono text-[#F3EDE2] tabular-nums">
                      {order.shipping_cost === 0
                        ? 'Complimentary'
                        : formatIDR(order.shipping_cost)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#F3EDE2]/10 pt-2.5 text-base font-semibold text-[#F3EDE2]">
                    <span>Total Paid</span>
                    <span className="font-mono tabular-nums">
                      {formatIDR(order.total_amount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Disc3,
  Package,
  RefreshCw,
  User,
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

function getOrderStatusTone(status: Order['status']): string {
  switch (status) {
    case 'delivered':
    case 'paid':
      return 'border-[#84B37B]/40 bg-[#84B37B]/10 text-[#84B37B]';
    case 'cancelled':
      return 'border-[#B8332A]/50 bg-[#B8332A]/15 text-[#D67D6D]';
    case 'awaiting_payment':
      return 'border-[#D4A656]/40 bg-[#D4A656]/10 text-[#E5C17B]';
    default:
      return 'border-[#F3EDE2]/20 bg-[#121211] text-[#F3EDE2]';
  }
}

export function OrdersHistoryView() {
  const { profile, navigate } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!profile) {
      setOrders([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await storeService.fetchCustomerOrders(profile.id);
      setOrders(data);
    } catch (err) {
      setOrders([]);
      setError(
        err instanceof Error ? err.message : 'Unable to load your order history from Supabase.',
      );
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  if (!profile) {
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 text-center sm:px-8">
        <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
            Purchase Archive
          </p>
          <h1 className="mt-3 font-display text-2xl font-semibold text-[#F3EDE2]">
            Sign in to view your orders
          </h1>
          <p className="mt-3 text-sm text-[#B0A79A]">
            Your GROOVE ARCHIVE order history, tracking statuses, and itemized receipts are tied securely to your collector account.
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
    <main className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#F3EDE2]/10 pb-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
            Purchase Archive
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2] sm:text-4xl">
            My Orders
          </h1>
          <p className="mt-2 text-sm text-[#B0A79A]">
            Verified transactions for <span className="text-[#F3EDE2]">{profile.full_name}</span> ({profile.email}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadOrders()}
            disabled={loading}
            className="inline-flex items-center gap-2 border border-[#F3EDE2]/20 bg-[#1A1918] px-4 py-2 text-xs font-medium text-[#F3EDE2] hover:border-[#B8332A] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('account')}
            className="inline-flex items-center gap-2 border border-[#F3EDE2]/20 px-4 py-2 text-xs font-medium text-[#B0A79A] hover:text-[#F3EDE2]"
          >
            <User className="h-3.5 w-3.5" />
            <span>Account Overview</span>
          </button>
        </div>
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10 text-center">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B0A79A]">
              Loading your order archive...
            </p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="border border-[#B8332A]/60 bg-[#1F1514] p-6 text-sm text-[#F3EDE2]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B8332A]" />
              <div className="flex-1">
                <p className="font-semibold">Unable to load order history</p>
                <p className="mt-1 text-xs text-[#B0A79A]">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadOrders()}
                  className="mt-4 bg-[#B8332A] px-4 py-2 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
                >
                  Retry
                </button>
              </div>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-12 text-center">
            <Package className="mx-auto h-8 w-8 text-[#B8332A]" />
            <h2 className="mt-4 font-display text-2xl font-medium text-[#F3EDE2]">
              No orders recorded yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#B0A79A]">
              Once you complete checkout, your order number, purchase date, total payment, status, and itemized discs will appear here.
            </p>
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="mt-6 bg-[#B8332A] px-6 py-3 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33]"
            >
              Explore Catalog
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => {
              const items = order.items ?? [];
              const totalUnits = getOrderTotalQuantity(items);
              return (
                <article
                  key={order.id}
                  className="border border-[#F3EDE2]/10 bg-[#1A1918] transition-colors hover:border-[#F3EDE2]/25"
                >
                  {/* Order Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F3EDE2]/10 px-6 py-5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-sm font-semibold text-[#F3EDE2]">
                          {order.order_number}
                        </span>
                        <span
                          className={`border px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider ${getOrderStatusTone(
                            order.status,
                          )}`}
                        >
                          {getOrderStatusLabel(order.status)}
                        </span>
                      </div>
                      <p className="text-xs text-[#B0A79A]">
                        Purchased {formatOrderDate(order.created_at, true)} ·{' '}
                        {order.payment_method === 'bank_transfer'
                          ? 'Bank Transfer (Manual)'
                          : 'Cash on Delivery (COD)'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-6">
                      <div className="text-left sm:text-right">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-[#B0A79A]">
                          Total Payment
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-semibold text-[#F3EDE2] tabular-nums">
                          {formatIDR(order.total_amount)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigate('order-detail', { orderId: order.id })}
                        aria-label={`View details for order ${order.order_number}`}
                        className="inline-flex items-center gap-2 bg-[#B8332A] px-4 py-2.5 text-xs font-semibold text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] whitespace-nowrap"
                      >
                        <span>View Order Details</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Purchased Products List */}
                  <div className="px-6 py-5">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#B0A79A]">
                      Purchased Releases ({totalUnits} {totalUnits === 1 ? 'item' : 'items'})
                    </p>
                    {items.length === 0 ? (
                      <p className="mt-3 text-xs text-[#B0A79A]">
                        No line items attached to this order.
                      </p>
                    ) : (
                      <ul className="mt-3 divide-y divide-[#F3EDE2]/10">
                        {items.map((item) => {
                          const thumbUrl =
                            item.product?.images?.find((img) => img.is_primary)?.image_url ||
                            item.product?.images?.[0]?.image_url ||
                            '';
                          return (
                            <li
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-4 py-3 first:pt-1 last:pb-0"
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#F3EDE2]/10 bg-[#121211] overflow-hidden">
                                  {thumbUrl ? (
                                    <img
                                      src={thumbUrl}
                                      alt={item.product_title}
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <Disc3 className="h-5 w-5 text-[#B8332A]" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate font-display text-sm font-medium text-[#F3EDE2]">
                                    {item.product_title}
                                  </p>
                                  <p className="mt-0.5 text-xs text-[#B0A79A]">
                                    {formatMediaLabel(item.product_format)} ·{' '}
                                    <span className="font-mono tabular-nums">
                                      {item.quantity} × {formatIDR(item.unit_price)}
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <p className="font-mono text-sm font-medium text-[#F3EDE2] tabular-nums shrink-0">
                                {formatIDR(item.line_total)}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3EDE2]/10 bg-[#151413] px-6 py-3 text-xs text-[#B0A79A]">
                    <span>
                      Ship to {order.customer_name} · {order.shipping_city}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('order-detail', { orderId: order.id })}
                      className="font-medium text-[#F3EDE2] underline underline-offset-4 hover:text-[#B8332A]"
                    >
                      Open full receipt
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

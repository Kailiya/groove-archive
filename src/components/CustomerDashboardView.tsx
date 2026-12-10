import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, Heart, LogOut, Package, Shield, User } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatIDR, formatMediaLabel, formatOrderDate, getOrderStatusLabel } from '../lib/domain.ts';
import { storeService } from '../services/storeService.ts';
import type { Order } from '../types/index.ts';
import { ProductCard } from './ProductCard.tsx';

type CustomerTab = 'orders' | 'wishlist' | 'profile';

export function CustomerDashboardView() {
  const { profile, wishlist, navigate, signOut, refreshAll, notify } = useStore();
  const [tab, setTab] = useState<CustomerTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [city, setCity] = useState(profile?.city || '');
  const [postalCode, setPostalCode] = useState(profile?.postal_code || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadCustomerOrders = useCallback(async (userId: string) => {
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const data = await storeService.fetchCustomerOrders(userId);
      setOrders(data);
    } catch (err) {
      setOrders([]);
      setOrdersError(
        err instanceof Error ? err.message : 'Unable to load order history from Supabase.',
      );
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setPhone(profile.phone || '');
    setAddress(profile.address || '');
    setCity(profile.city || '');
    setPostalCode(profile.postal_code || '');
    void loadCustomerOrders(profile.id);
  }, [loadCustomerOrders, profile]);

  if (!profile) {
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 text-center sm:px-8">
        <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10">
          <h1 className="font-display text-2xl font-semibold text-[#F3EDE2]">
            Account Access Required
          </h1>
          <p className="mt-2 text-sm text-[#B0A79A]">
            Please sign in to view your orders, saved wishlist, and shipping profile.
          </p>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="mt-6 bg-[#B8332A] px-6 py-3 text-xs font-semibold text-[#F3EDE2]"
          >
            Sign In / Register
          </button>
        </div>
      </main>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await storeService.updateProfile(profile.id, {
        full_name: fullName,
        phone,
        address,
        city,
        postal_code: postalCode,
      });
      await refreshAll();
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#F3EDE2]/10 pb-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
            Collector Dashboard
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#F3EDE2]">
            {profile.full_name}
          </h1>
          <p className="mt-1 text-sm text-[#B0A79A]">
            {profile.email} · Role: <span className="capitalize text-[#F3EDE2]">{profile.role}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {profile.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex items-center gap-2 border border-[#B8332A] px-4 py-2 text-xs font-semibold text-[#F3EDE2] hover:bg-[#B8332A]"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Open Admin Dashboard</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-2 border border-[#F3EDE2]/20 px-4 py-2 text-xs font-medium text-[#B0A79A] hover:text-[#F3EDE2]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#F3EDE2]/10 pb-4">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium ${
            tab === 'orders'
              ? 'bg-[#B8332A] text-[#F3EDE2]'
              : 'border border-[#F3EDE2]/15 bg-[#1A1918] text-[#B0A79A] hover:text-[#F3EDE2]'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>Order History ({orders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('wishlist')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium ${
            tab === 'wishlist'
              ? 'bg-[#B8332A] text-[#F3EDE2]'
              : 'border border-[#F3EDE2]/15 bg-[#1A1918] text-[#B0A79A] hover:text-[#F3EDE2]'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          <span>Wishlist ({wishlist.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium ${
            tab === 'profile'
              ? 'bg-[#B8332A] text-[#F3EDE2]'
              : 'border border-[#F3EDE2]/15 bg-[#1A1918] text-[#B0A79A] hover:text-[#F3EDE2]'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          <span>Profile &amp; Address</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#B0A79A]">
                Recent transactions linked to your collector account in Supabase.
              </p>
              <button
                type="button"
                onClick={() => navigate('orders')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F3EDE2] underline underline-offset-4 hover:text-[#B8332A]"
              >
                <span>Open Full My Orders Page</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {loadingOrders ? (
              <p className="text-sm text-[#B0A79A]">Loading order history...</p>
            ) : ordersError ? (
              <div
                role="alert"
                className="border border-[#B8332A]/60 bg-[#1F1514] p-5 text-sm text-[#F3EDE2]"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B8332A]" />
                  <div>
                    <p className="font-semibold">Unable to load order history</p>
                    <p className="mt-1 text-xs text-[#B0A79A]">{ordersError}</p>
                    <button
                      type="button"
                      onClick={() => void loadCustomerOrders(profile.id)}
                      className="mt-3 bg-[#B8332A] px-4 py-1.5 text-xs font-semibold text-[#F3EDE2]"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            ) : orders.length === 0 ? (
              <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10 text-center">
                <p className="font-display text-xl text-[#F3EDE2]">No orders yet</p>
                <p className="mt-2 text-sm text-[#B0A79A]">
                  Your archival record purchases and tracking numbers will appear here.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('catalog')}
                  className="mt-5 bg-[#B8332A] px-5 py-2.5 text-xs font-semibold text-[#F3EDE2]"
                >
                  Explore Catalog
                </button>
              </div>
            ) : (
              orders.map((order) => (
                <article
                  key={order.id}
                  className="border border-[#F3EDE2]/10 bg-[#1A1918] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#F3EDE2]">
                        {order.order_number}
                      </p>
                      <p className="mt-1 text-xs text-[#B0A79A]">
                        {formatOrderDate(order.created_at, true)} ·{' '}
                        {order.payment_method === 'bank_transfer' ? 'Bank Transfer' : 'Cash on Delivery'}
                      </p>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs font-medium text-[#B8332A]">
                          {getOrderStatusLabel(order.status)}
                        </p>
                        <p className="mt-0.5 font-mono text-base font-semibold text-[#F3EDE2] tabular-nums">
                          {formatIDR(order.total_amount)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigate('order-detail', { orderId: order.id })}
                        aria-label={`View details for order ${order.order_number}`}
                        className="border border-[#F3EDE2]/20 px-3.5 py-2 text-xs text-[#F3EDE2] hover:border-[#B8332A]"
                      >
                        View Order Details
                      </button>
                    </div>
                  </div>

                  {(order.items ?? []).length > 0 && (
                    <ul className="mt-4 space-y-1.5 border-t border-[#F3EDE2]/10 pt-4 text-xs text-[#B0A79A]">
                      {(order.items ?? []).map((item) => (
                        <li key={item.id} className="flex justify-between gap-3">
                          <span>
                            <span className="text-[#F3EDE2]">{item.product_title}</span> ({formatMediaLabel(item.product_format)}) × {item.quantity}
                          </span>
                          <span className="font-mono text-[#F3EDE2] tabular-nums shrink-0">
                            {formatIDR(item.line_total)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {tab === 'wishlist' && (
          <div>
            {wishlist.length === 0 ? (
              <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-10 text-center">
                <p className="font-display text-xl text-[#F3EDE2]">Your wishlist is empty</p>
                <p className="mt-2 text-sm text-[#B0A79A]">
                  Tap the heart icon on any pressing to save it for later.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {wishlist.map((w) =>
                  w.product ? <ProductCard key={w.id} product={w.product} /> : null,
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl space-y-4 border border-[#F3EDE2]/10 bg-[#1A1918] p-6"
          >
            <h2 className="font-display text-xl font-medium text-[#F3EDE2]">
              Profile &amp; Default Shipping Details
            </h2>
            <div>
              <label htmlFor="prof-name" className="block text-xs text-[#B0A79A]">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2]"
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className="block text-xs text-[#B0A79A]">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2]"
              />
            </div>
            <div>
              <label htmlFor="prof-address" className="block text-xs text-[#B0A79A]">
                Street Address
              </label>
              <textarea
                id="prof-address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-city" className="block text-xs text-[#B0A79A]">
                  City
                </label>
                <input
                  id="prof-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2]"
                />
              </div>
              <div>
                <label htmlFor="prof-postal" className="block text-xs text-[#B0A79A]">
                  Postal Code
                </label>
                <input
                  id="prof-postal"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="bg-[#B8332A] px-6 py-3 text-xs font-semibold text-[#F3EDE2] hover:bg-[#CD3D33] disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

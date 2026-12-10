/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { X } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthView } from './components/AuthView';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { CheckoutView } from './components/CheckoutView';
import { CustomerDashboardView } from './components/CustomerDashboardView';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { OrderDetailView } from './components/OrderDetailView';
import { OrdersHistoryView } from './components/OrdersHistoryView';
import { ProductDetailView } from './components/ProductDetailView';
import { SupabaseSetupModal } from './components/SupabaseSetupModal';
import { StoreProvider, useStore } from './context/StoreContext';

function GrooveArchiveShell() {
  const { view, isLoading, toasts, dismissToast } = useStore();

  return (
    <div className="min-h-screen bg-[#121211] text-[#F3EDE2]">
      <Navbar />

      {isLoading ? (
        <div className="mx-auto max-w-[1280px] px-4 py-24 text-center sm:px-8">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#B0A79A]">
            Loading Groove Archive...
          </p>
        </div>
      ) : (
        <>
          {view === 'home' && <HomeView />}
          {view === 'catalog' && <CatalogView />}
          {view === 'product' && <ProductDetailView />}
          {view === 'checkout' && <CheckoutView />}
          {view === 'auth' && <AuthView />}
          {view === 'account' && <CustomerDashboardView />}
          {view === 'orders' && <OrdersHistoryView />}
          {view === 'order-detail' && <OrderDetailView />}
          {view === 'admin' && <AdminDashboardView />}
        </>
      )}

      <CartDrawer />
      <SupabaseSetupModal />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-sm"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center justify-between gap-3 border px-4 py-3 text-xs shadow-lg ${
                toast.tone === 'error'
                  ? 'border-[#B8332A] bg-[#1F1514] text-[#F3EDE2]'
                  : 'border-[#F3EDE2]/20 bg-[#1A1918] text-[#F3EDE2]'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="text-[#B0A79A] hover:text-[#F3EDE2]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <GrooveArchiveShell />
    </StoreProvider>
  );
}

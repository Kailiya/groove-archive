import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export function Navbar() {
  const {
    view,
    navigate,
    profile,
    cart,
    setCartOpen,
    isLiveSupabase,
    setSetupModalOpen,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleNavClick = (
    targetView: 'home' | 'catalog' | 'account' | 'orders' | 'admin' | 'auth',
    hashId?: string,
  ) => {
    setMobileOpen(false);
    navigate(targetView);
    if (hashId && typeof document !== 'undefined') {
      setTimeout(() => {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  return (
    <div className="sticky top-0 z-40">
      {!isLiveSupabase && !bannerDismissed && (
        <div className="flex h-9 items-center justify-between border-b border-[#F3EDE2]/10 bg-[#1B1A18] px-4 text-xs text-[#B0A79A] sm:px-8">
          <p className="truncate">
            Preview database active. Connect your Supabase project for live PostgreSQL, Auth, and Storage.
          </p>
          <div className="flex items-center gap-4 shrink-0 ml-4">
            <button
              type="button"
              onClick={() => setSetupModalOpen(true)}
              className="font-medium text-[#F3EDE2] underline underline-offset-4 hover:text-[#B8332A] whitespace-nowrap"
            >
              Connect Supabase
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss setup banner"
              className="text-[#B0A79A] hover:text-[#F3EDE2]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="border-b border-[#F3EDE2]/10 bg-[#121211]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-4 sm:px-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="font-display text-lg font-semibold tracking-[0.14em] text-[#F3EDE2] uppercase whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8332A]"
          >
            GROOVE ARCHIVE
          </button>

          {/* Zone 2: 4-5 concise single-line text links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#B0A79A]"
          >
            <button
              type="button"
              onClick={() => handleNavClick('catalog')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#F3EDE2] ${
                view === 'catalog' ? 'text-[#F3EDE2] underline underline-offset-8 decoration-[#B8332A]' : ''
              }`}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('home', 'genres-section')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F3EDE2]"
            >
              Genres
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('home', 'about-section')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F3EDE2]"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => handleNavClick(profile ? 'account' : 'auth')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#F3EDE2] ${
                view === 'account' || view === 'auth'
                  ? 'text-[#F3EDE2] underline underline-offset-8 decoration-[#B8332A]'
                  : ''
              }`}
            >
              {profile ? 'Account' : 'Sign In'}
            </button>
            {profile && (
              <button
                type="button"
                onClick={() => handleNavClick('orders')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#F3EDE2] ${
                  view === 'orders' || view === 'order-detail'
                    ? 'text-[#F3EDE2] underline underline-offset-8 decoration-[#B8332A]'
                    : ''
                }`}
              >
                My Orders
              </button>
            )}
            {profile?.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleNavClick('admin')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#F3EDE2] ${
                  view === 'admin'
                    ? 'text-[#F3EDE2] underline underline-offset-8 decoration-[#B8332A]'
                    : 'text-[#CD3D33]'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="bg-[#B8332A] px-4 py-2 text-xs font-semibold tracking-wide text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3EDE2]"
            >
              Cart ({totalItems})
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="flex h-10 w-10 items-center justify-center border border-[#F3EDE2]/15 text-[#F3EDE2] md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="flex flex-col gap-1 border-t border-[#F3EDE2]/10 bg-[#161514] px-4 py-4 md:hidden"
          >
            <button
              type="button"
              onClick={() => handleNavClick('catalog')}
              className="py-2.5 text-left text-sm font-medium text-[#F3EDE2]"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('home', 'genres-section')}
              className="py-2.5 text-left text-sm font-medium text-[#B0A79A]"
            >
              Genres
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('home', 'about-section')}
              className="py-2.5 text-left text-sm font-medium text-[#B0A79A]"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => handleNavClick(profile ? 'account' : 'auth')}
              className="py-2.5 text-left text-sm font-medium text-[#F3EDE2]"
            >
              {profile ? `Account (${profile.full_name})` : 'Sign In / Register'}
            </button>
            {profile && (
              <button
                type="button"
                onClick={() => handleNavClick('orders')}
                className="py-2.5 text-left text-sm font-medium text-[#F3EDE2]"
              >
                My Orders
              </button>
            )}
            {profile?.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleNavClick('admin')}
                className="py-2.5 text-left text-sm font-medium text-[#CD3D33]"
              >
                Admin Dashboard
              </button>
            )}
          </nav>
        )}
      </header>
    </div>
  );
}

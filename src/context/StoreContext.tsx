import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabaseClient, isSupabaseClientConfigured } from '../lib/supabase.ts';
import { storeService, type SupabaseEnvStatus } from '../services/storeService.ts';
import type {
  Artist,
  CartItem,
  Category,
  Order,
  Product,
  ProductFormat,
  Profile,
  WishlistItem,
} from '../types/index.ts';

export type AppView =
  | 'home'
  | 'catalog'
  | 'product'
  | 'checkout'
  | 'auth'
  | 'account'
  | 'orders'
  | 'order-detail'
  | 'admin';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  view: AppView;
  selectedProductSlug: string | null;
  selectedOrderId: string | null;
  catalogPresetGenre: string;
  catalogPresetFormat: ProductFormat | 'all';
  navigate: (
    view: AppView,
    opts?: {
      productSlug?: string;
      orderId?: string;
      genre?: string;
      format?: ProductFormat | 'all';
    },
  ) => void;

  isLoading: boolean;
  catalogError: string | null;
  isLiveSupabase: boolean;
  serverSupabaseReady: boolean;
  adminBootstrapConfigured: boolean;
  envStatus: SupabaseEnvStatus;
  setupModalOpen: boolean;
  setSetupModalOpen: (open: boolean) => void;

  profile: Profile | null;
  products: Product[];
  categories: Category[];
  artists: Artist[];
  cart: CartItem[];
  wishlist: WishlistItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  lastOrderReceipt: Order | null;
  setLastOrderReceipt: (order: Order | null) => void;

  toasts: ToastMessage[];
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;

  refreshAll: () => Promise<void>;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  updateCartQuantity: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  signOut: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [view, setView] = useState<AppView>('home');
  const [selectedProductSlug, setSelectedProductSlug] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [catalogPresetGenre, setCatalogPresetGenre] = useState<string>('all');
  const [catalogPresetFormat, setCatalogPresetFormat] = useState<ProductFormat | 'all'>('all');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isLiveSupabase, setIsLiveSupabase] = useState<boolean>(() =>
    isSupabaseClientConfigured(),
  );
  const [serverSupabaseReady, setServerSupabaseReady] = useState<boolean>(false);
  const [adminBootstrapConfigured, setAdminBootstrapConfigured] = useState<boolean>(false);
  const [envStatus, setEnvStatus] = useState<SupabaseEnvStatus>({
    VITE_SUPABASE_URL: isSupabaseClientConfigured(),
    VITE_SUPABASE_ANON_KEY: isSupabaseClientConfigured(),
    SUPABASE_SERVICE_ROLE_KEY: false,
    ADMIN_BOOTSTRAP_EMAIL: false,
  });
  const [setupModalOpen, setSetupModalOpen] = useState<boolean>(false);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [lastOrderReceipt, setLastOrderReceipt] = useState<Order | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshAll = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetch config status first so runtime public keys initialize Supabase client before queries
      const status = await storeService.fetchConfigStatus();
      setIsLiveSupabase(
        storeService.isLiveSupabase() || Boolean(status.supabaseClientConfigured),
      );
      setServerSupabaseReady(status.supabaseServerConfigured);
      setAdminBootstrapConfigured(Boolean(status.adminBootstrapConfigured));
      if (status.envStatus) {
        setEnvStatus(status.envStatus);
      }

      const [catalogRes, profileRes] = await Promise.allSettled([
        storeService.fetchCatalog(),
        storeService.getCurrentProfile(),
      ]);

      const activeProfile =
        profileRes.status === 'fulfilled' ? profileRes.value : null;
      setProfile(activeProfile);

      if (catalogRes.status === 'fulfilled') {
        const catalog = catalogRes.value;
        setCatalogError(null);
        setProducts(catalog.products);
        setCategories(catalog.categories);
        setArtists(catalog.artists);

        const userId = activeProfile?.id ?? null;
        const [cartRes, wishRes] = await Promise.allSettled([
          storeService.fetchCart(userId, catalog.products),
          storeService.fetchWishlist(userId, catalog.products),
        ]);
        if (cartRes.status === 'fulfilled') setCart(cartRes.value);
        if (wishRes.status === 'fulfilled') setWishlist(wishRes.value);
      } else {
        const msg =
          catalogRes.reason instanceof Error
            ? catalogRes.reason.message
            : 'Unable to load store catalog.';
        setCatalogError(msg);
        setProducts([]);
        setCategories([]);
        setArtists([]);
        notify(msg, 'error');
      }
    } catch (err) {
      console.error('Failed loading store data:', err);
      const msg = err instanceof Error ? err.message : 'Unable to load store catalog.';
      setCatalogError(msg);
      notify(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void refreshAll();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [isLiveSupabase, refreshAll]);

  const navigate = useCallback(
    (
      nextView: AppView,
      opts?: {
        productSlug?: string;
        orderId?: string;
        genre?: string;
        format?: ProductFormat | 'all';
      },
    ) => {
      if (opts?.productSlug !== undefined) setSelectedProductSlug(opts.productSlug);
      if (opts?.orderId !== undefined) setSelectedOrderId(opts.orderId);
      if (opts?.genre !== undefined) setCatalogPresetGenre(opts.genre);
      else if (nextView === 'catalog' && !opts?.genre) setCatalogPresetGenre('all');

      if (opts?.format !== undefined) setCatalogPresetFormat(opts.format);
      else if (nextView === 'catalog' && !opts?.format) setCatalogPresetFormat('all');

      if (nextView !== 'checkout') setLastOrderReceipt(null);
      setView(nextView);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [],
  );

  const addToCart = useCallback(
    async (product: Product, quantity = 1) => {
      try {
        const existing = cart.find((c) => c.product_id === product.id);
        const targetQty = (existing?.quantity ?? 0) + quantity;
        if (targetQty > product.stock) {
          notify(`Only ${product.stock} unit(s) left for "${product.title}".`, 'error');
          return;
        }
        await storeService.saveCartItem(profile?.id ?? null, product, targetQty);
        const updated = await storeService.fetchCart(profile?.id ?? null, products);
        setCart(updated);
        setCartOpen(true);
        notify(`Added "${product.title}" to cart.`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to add item.', 'error');
      }
    },
    [cart, notify, products, profile?.id],
  );

  const updateCartQuantity = useCallback(
    async (productId: string, quantity: number) => {
      const target = cart.find((c) => c.product_id === productId);
      if (!target) return;
      try {
        await storeService.saveCartItem(profile?.id ?? null, target.product, quantity);
        const updated = await storeService.fetchCart(profile?.id ?? null, products);
        setCart(updated);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to update quantity.', 'error');
      }
    },
    [cart, notify, products, profile?.id],
  );

  const removeFromCart = useCallback(
    async (productId: string) => {
      try {
        await storeService.removeCartItem(profile?.id ?? null, productId);
        const updated = await storeService.fetchCart(profile?.id ?? null, products);
        setCart(updated);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to remove item.', 'error');
      }
    },
    [notify, products, profile?.id],
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!profile) {
        notify('Please sign in to save releases to your wishlist.', 'info');
        navigate('auth');
        return;
      }
      try {
        const added = await storeService.toggleWishlist(profile.id, productId);
        const updated = await storeService.fetchWishlist(profile.id, products);
        setWishlist(updated);
        notify(added ? 'Saved to your wishlist.' : 'Removed from wishlist.', 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Wishlist update failed.', 'error');
      }
    },
    [navigate, notify, products, profile],
  );

  const isInWishlist = useCallback(
    (productId: string) => wishlist.some((w) => w.product_id === productId),
    [wishlist],
  );

  const signOut = useCallback(async () => {
    await storeService.signOut();
    setProfile(null);
    setWishlist([]);
    setCart([]);
    setLastOrderReceipt(null);
    setSelectedOrderId(null);
    navigate('home');
    notify('Signed out of GROOVE ARCHIVE.', 'info');
  }, [navigate, notify]);

  return (
    <StoreContext.Provider
      value={{
        view,
        selectedProductSlug,
        selectedOrderId,
        catalogPresetGenre,
        catalogPresetFormat,
        navigate,
        isLoading,
        catalogError,
        isLiveSupabase,
        serverSupabaseReady,
        adminBootstrapConfigured,
        envStatus,
        setupModalOpen,
        setSetupModalOpen,
        profile,
        products,
        categories,
        artists,
        cart,
        wishlist,
        cartOpen,
        setCartOpen,
        lastOrderReceipt,
        setLastOrderReceipt,
        toasts,
        notify,
        dismissToast,
        refreshAll,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        toggleWishlist,
        isInWishlist,
        signOut,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

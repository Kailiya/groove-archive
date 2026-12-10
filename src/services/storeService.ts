import {
  PREVIEW_ARTISTS,
  PREVIEW_CATEGORIES,
  PREVIEW_PRODUCTS,
  PREVIEW_PROFILES,
  PREVIEW_REVIEWS,
} from '../data/previewSeed.ts';
import {
  isPersistedOrderReceipt,
  slugify,
  sortOrdersByNewest,
  validateCheckoutForm,
  type CheckoutInput,
} from '../lib/domain.ts';
import {
  getSupabaseClient,
  initSupabaseClient,
  isSupabaseClientConfigured,
} from '../lib/supabase.ts';
export interface SupabaseEnvStatus {
  VITE_SUPABASE_URL: boolean;
  VITE_SUPABASE_ANON_KEY: boolean;
  SUPABASE_SERVICE_ROLE_KEY: boolean;
  ADMIN_BOOTSTRAP_EMAIL: boolean;
}

export interface ConfigStatusResponse {
  supabaseClientConfigured: boolean;
  supabaseServerConfigured: boolean;
  adminBootstrapConfigured: boolean;
  envStatus: SupabaseEnvStatus;
  publicConfig: { url: string; anonKey: string } | null;
  storageBucket: string;
}

export interface DatabaseProbeResult {
  ok: boolean;
  connected: boolean;
  error?: string;
}

import type {
  AdminStats,
  Artist,
  CartItem,
  Category,
  Order,
  OrderStatus,
  Product,
  Profile,
  Review,
  UserRole,
  WishlistItem,
} from '../types/index.ts';

interface PreviewState {
  products: Product[];
  categories: Category[];
  artists: Artist[];
  profiles: Profile[];
  orders: Order[];
  reviews: Review[];
  cartByUser: Record<string, Array<{ id: string; product_id: string; quantity: number }>>;
  wishlistByUser: Record<string, Array<{ id: string; product_id: string; created_at: string }>>;
  currentUserId: string | null;
}

const PREVIEW_STORAGE_KEY = 'groove_archive_preview_v1';

function loadPreviewState(): PreviewState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PreviewState;
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return {
    products: PREVIEW_PRODUCTS,
    categories: PREVIEW_CATEGORIES,
    artists: PREVIEW_ARTISTS,
    profiles: PREVIEW_PROFILES,
    orders: [],
    reviews: PREVIEW_REVIEWS,
    cartByUser: { guest: [] },
    wishlistByUser: { 'preview-customer-1': [] },
    currentUserId: null,
  };
}

function savePreviewState(state: PreviewState): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { 'Content-Type': 'application/json' };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token
    ? {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      }
    : { 'Content-Type': 'application/json' };
}

async function syncServerProfile(accessToken?: string): Promise<Profile | null> {
  if (!accessToken) return null;
  try {
    const res = await fetch('/api/auth/sync-profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { profile?: Profile | null };
    return json.profile ?? null;
  } catch {
    return null;
  }
}

export const storeService = {
  isLiveSupabase(): boolean {
    return isSupabaseClientConfigured();
  },

  async fetchConfigStatus(): Promise<ConfigStatusResponse> {
    try {
      const res = await fetch('/api/config-status', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as ConfigStatusResponse;
        if (data.publicConfig?.url && data.publicConfig?.anonKey) {
          initSupabaseClient(data.publicConfig.url, data.publicConfig.anonKey);
        }
        return {
          ...data,
          supabaseClientConfigured:
            isSupabaseClientConfigured() || Boolean(data.supabaseClientConfigured),
        };
      }
    } catch {
      // fallback
    }
    const clientReady = isSupabaseClientConfigured();
    return {
      supabaseClientConfigured: clientReady,
      supabaseServerConfigured: false,
      adminBootstrapConfigured: false,
      envStatus: {
        VITE_SUPABASE_URL: clientReady,
        VITE_SUPABASE_ANON_KEY: clientReady,
        SUPABASE_SERVICE_ROLE_KEY: false,
        ADMIN_BOOTSTRAP_EMAIL: false,
      },
      publicConfig: null,
      storageBucket: 'product-images',
    };
  },

  async testServerDatabaseConnection(): Promise<DatabaseProbeResult> {
    try {
      const res = await fetch('/api/health?probe=1', { cache: 'no-store' });
      const data = (await res.json()) as DatabaseProbeResult;
      return {
        ok: Boolean(data.ok),
        connected: Boolean(data.connected),
        error: data.error,
      };
    } catch (err) {
      return {
        ok: false,
        connected: false,
        error: err instanceof Error ? err.message : 'Unable to reach backend health endpoint.',
      };
    }
  },

  // -------------------------------------------------------------------------
  // Auth & Profile
  // -------------------------------------------------------------------------
  async getCurrentProfile(): Promise<Profile | null> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) return null;

      const synced = await syncServerProfile(sessionData.session?.access_token);
      if (synced) return synced;

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error || !data) return null;
      return data as Profile;
    }

    const state = loadPreviewState();
    if (!state.currentUserId) return null;
    return state.profiles.find((p) => p.id === state.currentUserId) ?? null;
  },

  async mergeGuestCartIntoUser(userId: string): Promise<void> {
    const state = loadPreviewState();
    const guestItems = state.cartByUser['guest'] ?? [];
    if (guestItems.length === 0) return;

    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        for (const item of guestItems) {
          const { data: existing, error: selErr } = await supabase
            .from('cart_items')
            .select('id, quantity')
            .eq('user_id', userId)
            .eq('product_id', item.product_id)
            .maybeSingle();
          if (selErr) return;

          const nextQty = (existing?.quantity ?? 0) + item.quantity;
          await supabase.from('cart_items').upsert(
            {
              user_id: userId,
              product_id: item.product_id,
              quantity: nextQty,
            },
            { onConflict: 'user_id,product_id' },
          );
        }
        state.cartByUser['guest'] = [];
        savePreviewState(state);
      } catch {
        // Do not let cart table errors block authentication
      }
      return;
    }

    const userCart = state.cartByUser[userId] ?? [];
    for (const item of guestItems) {
      const existing = userCart.find((c) => c.product_id === item.product_id);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        userCart.push({ ...item });
      }
    }
    state.cartByUser[userId] = userCart;
    state.cartByUser['guest'] = [];
    savePreviewState(state);
  },

  async signIn(email: string, password: string): Promise<Profile> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Email and password are required.');
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error || !data.user) {
        const rawMsg = error?.message || 'Invalid email or password.';
        const lower = rawMsg.toLowerCase();
        if (lower.includes('email not confirmed')) {
          throw new Error(
            'Your email is not confirmed yet. Check your inbox for the Supabase confirmation link, or turn off "Confirm email" in Supabase Dashboard → Authentication → Providers → Email.',
          );
        }
        if (lower.includes('invalid login credentials')) {
          throw new Error(
            'Invalid email or password. If you have not registered this email in Supabase Auth yet, switch to the Register tab first.',
          );
        }
        throw new Error(rawMsg);
      }

      await this.mergeGuestCartIntoUser(data.user.id);

      const synced = await syncServerProfile(data.session?.access_token);
      if (synced) return synced;

      const { data: profile, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profErr) {
        if (profErr.message.toLowerCase().includes('permission denied')) {
          throw new Error(
            `Signed in to Supabase Auth, but PostgreSQL blocked table access ("${profErr.message}"). Open "Check Supabase Connection & Permissions" below and run the GRANT SQL in Supabase SQL Editor.`,
          );
        }
        throw new Error(`Account profile error: ${profErr.message}`);
      }

      if (!profile) {
        const fallbackName =
          typeof data.user.user_metadata?.['full_name'] === 'string' &&
          data.user.user_metadata['full_name'].trim()
            ? data.user.user_metadata['full_name'].trim()
            : cleanEmail.split('@')[0] || 'Collector';
        const { data: created, error: createErr } = await supabase
          .from('profiles')
          .upsert(
            {
              id: data.user.id,
              email: cleanEmail,
              full_name: fallbackName,
              role: 'customer',
            },
            { onConflict: 'id' },
          )
          .select('*')
          .single();
        if (createErr || !created) {
          throw new Error(
            createErr?.message || 'Account profile could not be created in profiles table.',
          );
        }
        return created as Profile;
      }

      return profile as Profile;
    }

    // Preview mode login
    const state = loadPreviewState();
    const match = state.profiles.find((p) => p.email.toLowerCase() === cleanEmail);
    if (!match) {
      throw new Error(
        'Account not found in preview session. Register a new account or select a demo role below.',
      );
    }
    state.currentUserId = match.id;
    savePreviewState(state);
    await this.mergeGuestCartIntoUser(match.id);
    return match;
  },

  async register(
    email: string,
    password: string,
    fullName: string,
  ): Promise<{ profile: Profile; requiresEmailConfirmation?: boolean }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    if (!cleanEmail || !password || !cleanName) {
      throw new Error('Full name, email, and password are required.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName },
        },
      });
      if (error || !data.user) {
        throw new Error(error?.message || 'Registration failed.');
      }

      // If Supabase requires email confirmation, session is null until verified
      if (!data.session) {
        return {
          requiresEmailConfirmation: true,
          profile: {
            id: data.user.id,
            email: cleanEmail,
            full_name: cleanName,
            phone: '',
            address: '',
            city: '',
            postal_code: '',
            role: 'customer',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        };
      }

      await this.mergeGuestCartIntoUser(data.user.id);

      const synced = await syncServerProfile(data.session.access_token);
      if (synced) return { profile: synced };

      const { data: profile, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profErr && profErr.message.toLowerCase().includes('permission denied')) {
        throw new Error(
          `Account created in Supabase Auth, but PostgreSQL blocked table access ("${profErr.message}"). Open "Check Supabase Connection & Permissions" below and run the GRANT SQL in Supabase SQL Editor.`,
        );
      }

      if (profile) return { profile: profile as Profile };

      return {
        profile: {
          id: data.user.id,
          email: cleanEmail,
          full_name: cleanName,
          phone: '',
          address: '',
          city: '',
          postal_code: '',
          role: 'customer',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      };
    }

    const state = loadPreviewState();
    if (state.profiles.some((p) => p.email.toLowerCase() === cleanEmail)) {
      throw new Error('An account with this email already exists.');
    }
    const newProfile: Profile = {
      id: `preview-user-${Date.now()}`,
      email: cleanEmail,
      full_name: cleanName,
      phone: '',
      address: '',
      city: '',
      postal_code: '',
      role: 'customer',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    state.profiles.push(newProfile);
    state.currentUserId = newProfile.id;
    savePreviewState(state);
    await this.mergeGuestCartIntoUser(newProfile.id);
    return { profile: newProfile };
  },

  async signInPreviewRole(role: UserRole): Promise<Profile> {
    const state = loadPreviewState();
    const target = state.profiles.find((p) => p.role === role);
    if (!target) throw new Error('Preview profile not found.');
    state.currentUserId = target.id;
    savePreviewState(state);
    await this.mergeGuestCartIntoUser(target.id);
    return target;
  },

  async signOut(): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
      return;
    }
    const state = loadPreviewState();
    state.currentUserId = null;
    savePreviewState(state);
  },

  async updateProfile(
    userId: string,
    updates: Pick<Profile, 'full_name' | 'phone' | 'address' | 'city' | 'postal_code'>,
  ): Promise<Profile> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          full_name: updates.full_name.trim(),
          phone: updates.phone.trim(),
          address: updates.address.trim(),
          city: updates.city.trim(),
          postal_code: updates.postal_code.trim(),
        })
        .eq('id', userId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update profile.');
      return data as Profile;
    }

    const state = loadPreviewState();
    const idx = state.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error('Profile not found.');
    state.profiles[idx] = {
      ...state.profiles[idx],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    savePreviewState(state);
    return state.profiles[idx];
  },

  // -------------------------------------------------------------------------
  // Catalog: Products, Categories, Artists, Reviews
  // -------------------------------------------------------------------------
  async fetchCatalog(): Promise<{
    products: Product[];
    categories: Category[];
    artists: Artist[];
  }> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const [prodRes, catRes, artRes] = await Promise.all([
        supabase
          .from('products')
          .select('*, artist:artists(*), category:categories(*), images:product_images(*)')
          .order('created_at', { ascending: false }),
        supabase.from('categories').select('*').order('name', { ascending: true }),
        supabase.from('artists').select('*').order('name', { ascending: true }),
      ]);

      if (prodRes.error) throw new Error(prodRes.error.message);
      if (catRes.error) throw new Error(catRes.error.message);
      if (artRes.error) throw new Error(artRes.error.message);

      return {
        products: (prodRes.data ?? []) as Product[],
        categories: (catRes.data ?? []) as Category[],
        artists: (artRes.data ?? []) as Artist[],
      };
    }

    const state = loadPreviewState();
    const artistMap = new Map(state.artists.map((a) => [a.id, a]));
    const catMap = new Map(state.categories.map((c) => [c.id, c]));
    const enrichedProducts = state.products.map((p) => ({
      ...p,
      artist: artistMap.get(p.artist_id) ?? p.artist,
      category: catMap.get(p.category_id) ?? p.category,
    }));

    return {
      products: enrichedProducts,
      categories: state.categories,
      artists: state.artists,
    };
  },

  async fetchProductReviews(productId: string): Promise<Review[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('reviews')
        .select('*, profile:profiles(full_name)')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as Review[];
    }

    const state = loadPreviewState();
    return state.reviews.filter((r) => r.product_id === productId);
  },

  async submitReview(
    productId: string,
    userId: string,
    userName: string,
    rating: number,
    comment: string,
  ): Promise<Review> {
    if (rating < 1 || rating > 5) throw new Error('Rating must be between 1 and 5.');
    if (!comment.trim()) throw new Error('Please write a brief review comment.');

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('reviews')
        .upsert(
          {
            product_id: productId,
            user_id: userId,
            rating,
            comment: comment.trim(),
          },
          { onConflict: 'product_id,user_id' },
        )
        .select('*, profile:profiles(full_name)')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to submit review.');
      return data as Review;
    }

    const state = loadPreviewState();
    const existingIdx = state.reviews.findIndex(
      (r) => r.product_id === productId && r.user_id === userId,
    );
    const review: Review = {
      id: existingIdx >= 0 ? state.reviews[existingIdx].id : `rev-${Date.now()}`,
      product_id: productId,
      user_id: userId,
      rating,
      comment: comment.trim(),
      created_at: new Date().toISOString(),
      profile: { full_name: userName },
    };
    if (existingIdx >= 0) state.reviews[existingIdx] = review;
    else state.reviews.unshift(review);
    savePreviewState(state);
    return review;
  },

  // -------------------------------------------------------------------------
  // Cart (Persistent in Supabase cart_items for authenticated users)
  // -------------------------------------------------------------------------
  async fetchCart(userId: string | null, allProducts: Product[]): Promise<CartItem[]> {
    const supabase = getSupabaseClient();
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('cart_items')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);

      const prodMap = new Map(allProducts.map((p) => [p.id, p]));
      return (data ?? [])
        .map((row) => {
          const prod = prodMap.get(row.product_id);
          if (!prod) return null;
          return {
            id: row.id,
            user_id: row.user_id,
            product_id: row.product_id,
            quantity: row.quantity,
            product: prod,
          } as CartItem;
        })
        .filter((x): x is CartItem => x !== null);
    }

    const state = loadPreviewState();
    const key = userId || 'guest';
    const rows = state.cartByUser[key] ?? [];
    const prodMap = new Map(state.products.map((p) => [p.id, p]));
    return rows
      .map((row) => {
        const prod = prodMap.get(row.product_id);
        if (!prod) return null;
        return {
          id: row.id,
          user_id: key,
          product_id: row.product_id,
          quantity: row.quantity,
          product: prod,
        } as CartItem;
      })
      .filter((x): x is CartItem => x !== null);
  },

  async saveCartItem(
    userId: string | null,
    product: Product,
    quantity: number,
  ): Promise<void> {
    const qty = Math.floor(quantity);
    if (qty <= 0) {
      await this.removeCartItem(userId, product.id);
      return;
    }
    if (qty > product.stock) {
      throw new Error(`Only ${product.stock} unit(s) available for "${product.title}".`);
    }

    const supabase = getSupabaseClient();
    if (supabase && userId) {
      const { error } = await supabase.from('cart_items').upsert(
        {
          user_id: userId,
          product_id: product.id,
          quantity: qty,
        },
        { onConflict: 'user_id,product_id' },
      );
      if (error) throw new Error(error.message);
      return;
    }

    const state = loadPreviewState();
    const key = userId || 'guest';
    const current = state.cartByUser[key] ?? [];
    const idx = current.findIndex((c) => c.product_id === product.id);
    if (idx >= 0) {
      current[idx].quantity = qty;
    } else {
      current.push({
        id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        product_id: product.id,
        quantity: qty,
      });
    }
    state.cartByUser[key] = current;
    savePreviewState(state);
  },

  async removeCartItem(userId: string | null, productId: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase && userId) {
      const { error } = await supabase
        .from('cart_items')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', productId);
      if (error) throw new Error(error.message);
      return;
    }

    const state = loadPreviewState();
    const key = userId || 'guest';
    state.cartByUser[key] = (state.cartByUser[key] ?? []).filter(
      (c) => c.product_id !== productId,
    );
    savePreviewState(state);
  },

  // -------------------------------------------------------------------------
  // Wishlist
  // -------------------------------------------------------------------------
  async fetchWishlist(userId: string | null, allProducts: Product[]): Promise<WishlistItem[]> {
    if (!userId) return [];
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('wishlist')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);

      const prodMap = new Map(allProducts.map((p) => [p.id, p]));
      return (data ?? []).map((row) => ({
        ...row,
        product: prodMap.get(row.product_id),
      })) as WishlistItem[];
    }

    const state = loadPreviewState();
    const rows = state.wishlistByUser[userId] ?? [];
    const prodMap = new Map(state.products.map((p) => [p.id, p]));
    return rows.map((row) => ({
      id: row.id,
      user_id: userId,
      product_id: row.product_id,
      created_at: row.created_at,
      product: prodMap.get(row.product_id),
    }));
  },

  async toggleWishlist(userId: string, productId: string): Promise<boolean> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data: existing } = await supabase
        .from('wishlist')
        .select('id')
        .eq('user_id', userId)
        .eq('product_id', productId)
        .maybeSingle();

      if (existing) {
        await supabase.from('wishlist').delete().eq('id', existing.id);
        return false;
      } else {
        const { error } = await supabase
          .from('wishlist')
          .insert({ user_id: userId, product_id: productId });
        if (error) throw new Error(error.message);
        return true;
      }
    }

    const state = loadPreviewState();
    const current = state.wishlistByUser[userId] ?? [];
    const exists = current.some((w) => w.product_id === productId);
    if (exists) {
      state.wishlistByUser[userId] = current.filter((w) => w.product_id !== productId);
      savePreviewState(state);
      return false;
    }
    state.wishlistByUser[userId] = [
      { id: `wish-${Date.now()}`, product_id: productId, created_at: new Date().toISOString() },
      ...current,
    ];
    savePreviewState(state);
    return true;
  },

  // -------------------------------------------------------------------------
  // Checkout & Customer Orders (Strictly Supabase — Never localStorage/Dummy)
  // -------------------------------------------------------------------------
  async submitCheckout(
    userId: string,
    input: CheckoutInput & { notes?: string },
    cartItems: CartItem[],
  ): Promise<Order> {
    const formCheck = validateCheckoutForm(input);
    if (!formCheck.valid) {
      const firstErr = Object.values(formCheck.fieldErrors)[0] || 'Invalid checkout fields.';
      throw new Error(firstErr);
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase client is not connected. Please connect Supabase before checking out.');
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    const authUserId = sessionData.session?.user?.id;
    if (!accessToken || !authUserId || authUserId !== userId) {
      throw new Error('Your login session has expired. Please sign in again to complete checkout.');
    }

    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        ...input,
        items: cartItems.map((c) => ({
          product_id: c.product_id,
          quantity: c.quantity,
        })),
      }),
    });

    const json = (await res.json()) as { order?: Order; error?: string };
    if (!res.ok) {
      throw new Error(json.error || 'Checkout failed.');
    }

    if (!isPersistedOrderReceipt(json.order)) {
      throw new Error('Order could not be verified in the database. Please check your order history.');
    }

    return json.order;
  },

  async fetchCustomerOrders(userId: string): Promise<Order[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase is not configured. Order history requires a live Supabase connection.');
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!sessionData.session?.user || sessionData.session.user.id !== userId || !accessToken) {
      throw new Error('Authentication session required to view your order history.');
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*, items:order_items(*, product:products(id, slug, catalog_number, images:product_images(*)))')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      const isPermDenied =
        error.code === '42501' || /permission denied/i.test(error.message);
      if (isPermDenied) {
        const res = await fetch('/api/orders', {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        });
        const json = (await res.json()) as { orders?: Order[]; error?: string };
        if (res.ok && Array.isArray(json.orders)) {
          return sortOrdersByNewest(json.orders);
        }
        throw new Error(json.error || error.message);
      }
      throw new Error(error.message);
    }

    return sortOrdersByNewest((data ?? []) as Order[]);
  },

  async fetchCustomerOrderById(userId: string, orderId: string): Promise<Order | null> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase is not configured. Order details require a live Supabase connection.');
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!sessionData.session?.user || sessionData.session.user.id !== userId || !accessToken) {
      throw new Error('Authentication session required to view order details.');
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*, items:order_items(*, product:products(id, slug, catalog_number, images:product_images(*)))')
      .eq('id', orderId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      const isPermDenied =
        error.code === '42501' || /permission denied/i.test(error.message);
      if (isPermDenied) {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        });
        if (res.status === 404) return null;
        const json = (await res.json()) as { order?: Order | null; error?: string };
        if (res.ok) return json.order ?? null;
        throw new Error(json.error || error.message);
      }
      throw new Error(error.message);
    }

    return (data as Order | null) ?? null;
  },

  // -------------------------------------------------------------------------
  // Admin Dashboard & CRUD (Strictly Admin Role)
  // -------------------------------------------------------------------------
  async fetchAdminStats(): Promise<AdminStats> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/stats', { headers });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load admin stats.');
      return json as AdminStats;
    }

    const state = loadPreviewState();
    const totalRevenue = state.orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total_amount, 0);
    const totalCustomers = state.profiles.filter((p) => p.role === 'customer').length;
    const lowStockProducts = state.products.filter((p) => p.stock <= 5 && p.is_active);
    return {
      totalRevenue,
      totalProducts: state.products.length,
      totalOrders: state.orders.length,
      totalCustomers,
      recentTransactions: state.orders.slice(0, 8),
      lowStockProducts,
    };
  },

  async fetchAdminOrders(): Promise<Order[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/orders', { headers });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch orders.');
      return json.orders as Order[];
    }
    return loadPreviewState().orders;
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update order status.');
      return json.order as Order;
    }

    const state = loadPreviewState();
    const idx = state.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error('Order not found.');
    state.orders[idx].status = status;
    savePreviewState(state);
    return state.orders[idx];
  },

  async fetchAdminCustomers(): Promise<Profile[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/customers', { headers });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load customers.');
      return json.customers as Profile[];
    }
    return loadPreviewState().profiles;
  },

  async updateCustomerRole(profileId: string, role: UserRole): Promise<Profile> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/customers/${profileId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update role.');
      return json.customer as Profile;
    }

    const state = loadPreviewState();
    const idx = state.profiles.findIndex((p) => p.id === profileId);
    if (idx === -1) throw new Error('Profile not found.');
    state.profiles[idx].role = role;
    savePreviewState(state);
    return state.profiles[idx];
  },

  async createProduct(payload: Partial<Product>): Promise<Product> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create product.');
      return json.product as Product;
    }

    const state = loadPreviewState();
    const artist = state.artists.find((a) => a.id === payload.artist_id);
    const category = state.categories.find((c) => c.id === payload.category_id);
    const title = String(payload.title || 'Untitled Release').trim();
    const created: Product = {
      id: `prod-${Date.now()}`,
      title,
      slug: payload.slug ? slugify(payload.slug) : `${slugify(title)}-${Date.now().toString().slice(-4)}`,
      catalog_number: String(payload.catalog_number || `GA-NEW-${Date.now().toString().slice(-3)}`),
      artist_id: String(payload.artist_id || state.artists[0]?.id || ''),
      category_id: String(payload.category_id || state.categories[0]?.id || ''),
      format: payload.format || 'vinyl',
      edition: String(payload.edition || 'Standard Edition'),
      release_year: payload.release_year ? Number(payload.release_year) : 2025,
      label: String(payload.label || 'Groove Archive'),
      price: Math.max(0, Number(payload.price || 0)),
      stock: Math.max(0, Number(payload.stock || 0)),
      description: String(payload.description || ''),
      tracklist: Array.isArray(payload.tracklist) ? payload.tracklist : [],
      is_featured: Boolean(payload.is_featured),
      is_new_arrival: Boolean(payload.is_new_arrival),
      is_best_seller: Boolean(payload.is_best_seller),
      is_active: payload.is_active !== false,
      created_at: new Date().toISOString(),
      artist,
      category,
      images: [],
    };
    state.products.unshift(created);
    savePreviewState(state);
    return created;
  },

  async updateProduct(productId: string, payload: Partial<Product>): Promise<Product> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update product.');
      return json.product as Product;
    }

    const state = loadPreviewState();
    const idx = state.products.findIndex((p) => p.id === productId);
    if (idx === -1) throw new Error('Product not found.');
    const artist = state.artists.find((a) => a.id === (payload.artist_id || state.products[idx].artist_id));
    const category = state.categories.find(
      (c) => c.id === (payload.category_id || state.products[idx].category_id),
    );
    state.products[idx] = {
      ...state.products[idx],
      ...payload,
      artist,
      category,
      updated_at: new Date().toISOString(),
    };
    savePreviewState(state);
    return state.products[idx];
  },

  async deleteProduct(productId: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete product.');
      return;
    }

    const state = loadPreviewState();
    state.products = state.products.filter((p) => p.id !== productId);
    savePreviewState(state);
  },

  async createCategory(payload: Partial<Category>): Promise<Category> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create category.');
      return json.category as Category;
    }

    const state = loadPreviewState();
    const name = String(payload.name || '').trim();
    const created: Category = {
      id: `cat-${Date.now()}`,
      name,
      slug: payload.slug ? slugify(payload.slug) : slugify(name),
      description: String(payload.description || '').trim(),
    };
    state.categories.push(created);
    savePreviewState(state);
    return created;
  },

  async deleteCategory(id: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete category.');
      return;
    }
    const state = loadPreviewState();
    state.categories = state.categories.filter((c) => c.id !== id);
    savePreviewState(state);
  },

  async createArtist(payload: Partial<Artist>): Promise<Artist> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/artists', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create artist.');
      return json.artist as Artist;
    }

    const state = loadPreviewState();
    const name = String(payload.name || '').trim();
    const created: Artist = {
      id: `art-${Date.now()}`,
      name,
      slug: payload.slug ? slugify(payload.slug) : slugify(name),
      country: String(payload.country || '').trim(),
      bio: String(payload.bio || '').trim(),
    };
    state.artists.push(created);
    savePreviewState(state);
    return created;
  },

  async deleteArtist(id: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/artists/${id}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete artist.');
      return;
    }
    const state = loadPreviewState();
    state.artists = state.artists.filter((a) => a.id !== id);
    savePreviewState(state);
  },

  async uploadProductImage(
    productId: string,
    file: File,
    isPrimary: boolean,
  ): Promise<void> {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      throw new Error('Only JPEG, PNG, and WebP images are supported.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image must be 5 MB or smaller.');
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });

    const supabase = getSupabaseClient();
    if (supabase) {
      const base64Data = dataUrl.split(',')[1] || '';
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/storage/upload', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          productId,
          fileName: file.name,
          contentType: file.type,
          base64Data,
          altText: file.name,
          isPrimary,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Image upload failed.');
      return;
    }

    // Preview local dataUrl image storage simulation
    const state = loadPreviewState();
    const idx = state.products.findIndex((p) => p.id === productId);
    if (idx === -1) throw new Error('Product not found.');
    const existing = state.products[idx].images ?? [];
    if (isPrimary) {
      existing.forEach((img) => {
        img.is_primary = false;
      });
    }
    existing.unshift({
      id: `img-${Date.now()}`,
      product_id: productId,
      image_url: dataUrl,
      storage_path: `preview/${file.name}`,
      alt_text: file.name,
      is_primary: isPrimary || existing.length === 0,
      sort_order: 0,
    });
    state.products[idx].images = existing;
    savePreviewState(state);
  },

  async deleteProductImage(productId: string, imageId: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/storage/delete/${imageId}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete image.');
      return;
    }

    const state = loadPreviewState();
    const idx = state.products.findIndex((p) => p.id === productId);
    if (idx >= 0) {
      state.products[idx].images = (state.products[idx].images ?? []).filter(
        (img) => img.id !== imageId,
      );
      savePreviewState(state);
    }
  },
};

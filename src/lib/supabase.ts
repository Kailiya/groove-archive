import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeSupabaseUrl } from './domain.ts';

export const STORAGE_BUCKET = 'product-images';

export function isValidPublicSupabaseValue(val?: string | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (
    trimmed.includes('your-project-id') ||
    trimmed.includes('YOUR-PROJECT') ||
    trimmed.includes('your-supabase-anon') ||
    trimmed.includes('sb_publishable_your_key_here')
  ) {
    return false;
  }
  return true;
}

const rawInitialUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const initialUrl = normalizeSupabaseUrl(rawInitialUrl);
const initialAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let activeClient: SupabaseClient | null =
  isValidPublicSupabaseValue(initialUrl) && isValidPublicSupabaseValue(initialAnonKey)
    ? createClient(initialUrl, initialAnonKey!.trim(), {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

let activeUrl = isValidPublicSupabaseValue(initialUrl) ? initialUrl : '';

/**
 * Dynamically initializes or updates the browser Supabase client using
 * public runtime configuration (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY).
 * Never accepts or stores any secret/service_role keys.
 */
export function initSupabaseClient(url?: string | null, publishableKey?: string | null): boolean {
  const nextUrl = normalizeSupabaseUrl(url);
  if (!isValidPublicSupabaseValue(nextUrl) || !isValidPublicSupabaseValue(publishableKey)) {
    return activeClient !== null;
  }

  const nextKey = publishableKey!.trim();

  if (activeClient && activeUrl === nextUrl) {
    return true;
  }

  activeUrl = nextUrl;
  activeClient = createClient(nextUrl, nextKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return true;
}

export function getSupabaseClient(): SupabaseClient | null {
  return activeClient;
}

export function isSupabaseClientConfigured(): boolean {
  return activeClient !== null;
}

// Backwards-compatible exports
export const isSupabaseConfigured = activeClient !== null;
export const supabase = activeClient;

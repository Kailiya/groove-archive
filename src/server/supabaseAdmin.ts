import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';
import { normalizeSupabaseUrl } from '../lib/domain.ts';
import type { Profile } from '../types/index.ts';

function stripWrappingQuotes(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function isValidEnvValue(val?: string): boolean {
  if (!val) return false;
  const trimmed = stripWrappingQuotes(val);
  if (!trimmed) return false;
  if (
    trimmed.includes('your-project-id') ||
    trimmed.includes('YOUR-PROJECT') ||
    trimmed.includes('your-supabase-anon') ||
    trimmed.includes('your-supabase-service-role') ||
    trimmed.includes('sb_publishable_your_key_here') ||
    trimmed.includes('sb_secret_your_key_here')
  ) {
    return false;
  }
  return true;
}

function isValidHttpUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getServerSupabaseEnv() {
  const url = normalizeSupabaseUrl(
    stripWrappingQuotes(process.env['VITE_SUPABASE_URL'] || process.env['SUPABASE_URL'] || ''),
  );
  const anonKey = stripWrappingQuotes(
    process.env['VITE_SUPABASE_ANON_KEY'] || process.env['SUPABASE_ANON_KEY'] || '',
  );
  const serviceRoleKey = stripWrappingQuotes(process.env['SUPABASE_SERVICE_ROLE_KEY'] || '');
  const adminBootstrapEmail = stripWrappingQuotes(
    process.env['ADMIN_BOOTSTRAP_EMAIL'] || '',
  ).toLowerCase();

  return {
    url,
    anonKey,
    serviceRoleKey,
    adminBootstrapEmail,
    hasUrl: isValidEnvValue(url) && isValidHttpUrl(url),
    hasAnonKey: isValidEnvValue(anonKey),
    hasServiceRoleKey: isValidEnvValue(serviceRoleKey),
    hasAdminBootstrapEmail: Boolean(adminBootstrapEmail && adminBootstrapEmail.includes('@')),
  };
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedAdminKeyFingerprint = '';

export function getSupabaseAdmin(): SupabaseClient | null {
  try {
    const env = getServerSupabaseEnv();
    if (!env.hasUrl || !env.hasServiceRoleKey) return null;

    const fingerprint = `${env.url}::${env.serviceRoleKey.slice(0, 12)}`;
    if (!cachedAdminClient || cachedAdminKeyFingerprint !== fingerprint) {
      cachedAdminClient = createClient(env.url, env.serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });
      cachedAdminKeyFingerprint = fingerprint;
    }
    return cachedAdminClient;
  } catch (err) {
    console.error('Failed to initialize Supabase Admin client:', err);
    return null;
  }
}

export function isServerSupabaseConfigured(): boolean {
  const env = getServerSupabaseEnv();
  return env.hasUrl && env.hasServiceRoleKey;
}

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    profile: Profile;
  };
}

/**
 * Ensures the authenticated user's profile exists and promotes them to admin
 * if their verified email matches ADMIN_BOOTSTRAP_EMAIL (server-only env var).
 */
export async function syncAndBootstrapProfile(
  adminClient: SupabaseClient,
  userId: string,
  userEmail: string,
  fullName?: string,
): Promise<Profile | null> {
  const env = getServerSupabaseEnv();
  const normalizedEmail = userEmail.trim().toLowerCase();
  const shouldBootstrapAdmin =
    env.hasAdminBootstrapEmail && normalizedEmail === env.adminBootstrapEmail;

  const { data: existingProfile } = await adminClient
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (!existingProfile) {
    const { data: created } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: userId,
          email: normalizedEmail,
          full_name: fullName || normalizedEmail.split('@')[0] || 'Collector',
          role: shouldBootstrapAdmin ? 'admin' : 'customer',
        },
        { onConflict: 'id' },
      )
      .select('*')
      .single();
    return (created as Profile) ?? null;
  }

  if (shouldBootstrapAdmin && existingProfile.role !== 'admin') {
    const { data: promoted } = await adminClient
      .from('profiles')
      .update({ role: 'admin' })
      .eq('id', userId)
      .select('*')
      .single();
    return (promoted as Profile) ?? (existingProfile as Profile);
  }

  return existingProfile as Profile;
}

export async function requireSupabaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    res.status(503).json({
      error:
        'Supabase server credentials (VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing Bearer token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token.' });
    return;
  }

  try {
    const { data, error } = await adminClient.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Unauthorized: Invalid or expired session.' });
      return;
    }

    const email = data.user.email ?? '';
    const profile = await syncAndBootstrapProfile(
      adminClient,
      data.user.id,
      email,
      typeof data.user.user_metadata?.['full_name'] === 'string'
        ? data.user.user_metadata['full_name']
        : undefined,
    );

    if (!profile) {
      res.status(403).json({ error: 'User profile not found in database.' });
      return;
    }

    req.authUser = {
      id: data.user.id,
      email: email || profile.email,
      profile,
    };

    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

export async function requireSupabaseAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await requireSupabaseAuth(req, res, () => {
    if (!req.authUser || req.authUser.profile.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
      return;
    }
    next();
  });
}

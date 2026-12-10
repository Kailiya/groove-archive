import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  RefreshCw,
  ShieldCheck,
  X,
  AlertCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { storeService, type DatabaseProbeResult } from '../services/storeService.ts';

function StatusRow({
  label,
  hint,
  configured,
}: {
  label: string;
  hint: string;
  configured: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#F3EDE2]/10 pt-2.5 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="font-mono text-[11px] text-[#F3EDE2] truncate">{label}</p>
        <p className="text-[11px] text-[#B0A79A]/80">{hint}</p>
      </div>
      <span
        className={`shrink-0 font-mono text-[11px] font-medium ${
          configured ? 'text-[#84B37B]' : 'text-[#D67D6D]'
        }`}
      >
        {configured ? 'Configured' : 'Not configured yet'}
      </span>
    </div>
  );
}

export function SupabaseSetupModal() {
  const {
    setupModalOpen,
    setSetupModalOpen,
    isLiveSupabase,
    serverSupabaseReady,
    envStatus,
    refreshAll,
  } = useStore();
  const [sqlScripts, setSqlScripts] = useState<{
    schemaSql: string;
    rlsSql: string;
    seedSql: string;
  } | null>(null);
  const [activeScript, setActiveScript] = useState<'schema' | 'rls' | 'seed'>('schema');
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [probeResult, setProbeResult] = useState<DatabaseProbeResult | null>(null);

  useEffect(() => {
    if (!setupModalOpen || sqlScripts) return;
    fetch('/api/setup/sql')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setSqlScripts(data);
      })
      .catch(() => {});
  }, [setupModalOpen, sqlScripts]);

  if (!setupModalOpen) return null;

  const currentSql =
    activeScript === 'schema'
      ? sqlScripts?.schemaSql || ''
      : activeScript === 'rls'
        ? sqlScripts?.rlsSql || ''
        : sqlScripts?.seedSql || '';

  const copySql = async () => {
    if (!currentSql) return;
    await navigator.clipboard.writeText(currentSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCheckConnection = async () => {
    setChecking(true);
    try {
      await refreshAll();
      const probe = await storeService.testServerDatabaseConnection();
      setProbeResult(probe);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Supabase Setup Guide"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col border border-[#F3EDE2]/15 bg-[#121211]">
        <div className="flex items-center justify-between border-b border-[#F3EDE2]/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-[#B8332A]" />
            <h2 className="font-display text-xl font-semibold text-[#F3EDE2]">
              Supabase Environment &amp; Connection Status
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSetupModalOpen(false)}
            aria-label="Close setup guide"
            className="flex h-8 w-8 items-center justify-center border border-[#F3EDE2]/15 text-[#B0A79A] hover:text-[#F3EDE2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6 text-sm text-[#B0A79A]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#F3EDE2]">
                  Frontend Client Keys
                </p>
                <span
                  className={`text-[11px] font-medium ${
                    isLiveSupabase ? 'text-[#84B37B]' : 'text-[#D67D6D]'
                  }`}
                >
                  {isLiveSupabase ? 'Connected' : 'Not configured yet'}
                </span>
              </div>
              <div className="space-y-2.5">
                <StatusRow
                  label="VITE_SUPABASE_URL"
                  hint="Supabase Project URL"
                  configured={envStatus.VITE_SUPABASE_URL}
                />
                <StatusRow
                  label="VITE_SUPABASE_ANON_KEY"
                  hint="Supabase Publishable Key"
                  configured={envStatus.VITE_SUPABASE_ANON_KEY}
                />
              </div>
            </div>

            <div className="border border-[#F3EDE2]/10 bg-[#1A1918] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#F3EDE2]">
                  Backend Server Keys
                </p>
                <span
                  className={`text-[11px] font-medium ${
                    serverSupabaseReady ? 'text-[#84B37B]' : 'text-[#D67D6D]'
                  }`}
                >
                  {serverSupabaseReady ? 'Connected on server' : 'Not configured yet'}
                </span>
              </div>
              <div className="space-y-2.5">
                <StatusRow
                  label="SUPABASE_SERVICE_ROLE_KEY"
                  hint="Supabase Secret Key (server-only)"
                  configured={envStatus.SUPABASE_SERVICE_ROLE_KEY}
                />
                <StatusRow
                  label="ADMIN_BOOTSTRAP_EMAIL"
                  hint="Admin account email (server-only)"
                  configured={envStatus.ADMIN_BOOTSTRAP_EMAIL}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F3EDE2]/10 bg-[#1A1918] px-4 py-3">
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#B8332A]" />
              <span>
                Secret keys stay strictly on the server and are never exposed to browser code.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCheckConnection()}
              disabled={checking}
              className="inline-flex items-center gap-2 border border-[#F3EDE2]/20 bg-[#121211] px-3.5 py-1.5 text-xs font-medium text-[#F3EDE2] hover:border-[#B8332A] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking...' : 'Check Connection'}</span>
            </button>
          </div>

          {probeResult && (
            <div
              className={`flex items-start gap-2.5 border p-3.5 text-xs ${
                probeResult.connected
                  ? 'border-[#84B37B]/40 bg-[#84B37B]/10 text-[#F3EDE2]'
                  : 'border-[#B8332A]/40 bg-[#B8332A]/10 text-[#F3EDE2]'
              }`}
            >
              {probeResult.connected ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#84B37B]" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D67D6D]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {probeResult.connected
                    ? 'Database connection verified (read-only check passed).'
                    : 'Database connection check did not complete.'}
                </p>
                {probeResult.error && (
                  <p className="mt-1 text-[#B0A79A]">{probeResult.error}</p>
                )}
                {probeResult.error?.toLowerCase().includes('permission denied') && (
                  <div className="mt-2.5 space-y-1.5 border border-[#F3EDE2]/15 bg-[#121211] p-3">
                    <p className="text-[11px] text-[#F3EDE2]">
                      Your Supabase credentials reached your project, but PostgreSQL denied table access. Run this non-destructive SQL in Supabase SQL Editor (preserves all existing tables and data):
                    </p>
                    <pre className="overflow-x-auto font-mono text-[10px] text-[#F3EDE2]/90">
{`GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
REVOKE ALL ON public.profiles, public.cart_items, public.orders, public.order_items, public.wishlist FROM anon;
GRANT SELECT ON public.categories, public.artists, public.products, public.product_images, public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.cart_items, public.reviews, public.wishlist TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;
GRANT SELECT, INSERT ON public.order_items TO authenticated;`}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="space-y-3 border border-[#F3EDE2]/10 bg-[#1A1918] p-4 text-xs leading-relaxed">
            <p className="font-semibold uppercase tracking-wider text-[#F3EDE2]">
              Where to Enter Keys in Google AI Studio
            </p>
            <ol className="space-y-2.5 list-decimal pl-5">
              <li>
                Open the <span className="text-[#F3EDE2]">Settings</span> (gear icon) or{' '}
                <span className="text-[#F3EDE2]">Secrets</span> panel in Google AI Studio.
              </li>
              <li>
                Add these 4 environment variables using values from{' '}
                <span className="text-[#F3EDE2]">Supabase Dashboard → Project Settings → API Keys</span>:
                <pre className="mt-2 overflow-x-auto border border-[#F3EDE2]/10 bg-[#121211] p-3 font-mono text-[11px] text-[#F3EDE2]">
{`VITE_SUPABASE_URL="https://YOUR-PROJECT.supabase.co"
VITE_SUPABASE_ANON_KEY="sb_publishable_..."
SUPABASE_SERVICE_ROLE_KEY="sb_secret_..."
ADMIN_BOOTSTRAP_EMAIL="your-admin-email@example.com"`}
                </pre>
              </li>
              <li>
                Reload the preview or click <span className="text-[#F3EDE2]">Check Connection</span>{' '}
                above. Existing tables and data in your Supabase project will not be altered or replaced.
              </li>
              <li>
                When you sign in or register with{' '}
                <span className="font-mono text-[#F3EDE2]">ADMIN_BOOTSTRAP_EMAIL</span>, the backend
                automatically assigns the <span className="font-mono text-[#F3EDE2]">admin</span> role
                to that profile.
              </li>
            </ol>
          </div>

          <div className="border border-[#F3EDE2]/10 bg-[#1A1918]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EDE2]/10 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[11px] uppercase tracking-wider text-[#B0A79A]">
                  Reference SQL (New DB Only):
                </span>
                <button
                  type="button"
                  onClick={() => setActiveScript('schema')}
                  className={`px-3 py-1 text-xs font-mono ${
                    activeScript === 'schema' ? 'bg-[#B8332A] text-[#F3EDE2]' : 'text-[#B0A79A]'
                  }`}
                >
                  001_initial_schema.sql
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScript('rls')}
                  className={`px-3 py-1 text-xs font-mono ${
                    activeScript === 'rls' ? 'bg-[#B8332A] text-[#F3EDE2]' : 'text-[#B0A79A]'
                  }`}
                >
                  002_rls_policies.sql
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScript('seed')}
                  className={`px-3 py-1 text-xs font-mono ${
                    activeScript === 'seed' ? 'bg-[#B8332A] text-[#F3EDE2]' : 'text-[#B0A79A]'
                  }`}
                >
                  003_seed_data.sql
                </button>
              </div>
              <button
                type="button"
                onClick={() => void copySql()}
                className="inline-flex items-center gap-1.5 border border-[#F3EDE2]/20 px-3 py-1 text-xs text-[#F3EDE2] hover:border-[#B8332A]"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy SQL'}</span>
              </button>
            </div>
            <pre className="max-h-52 overflow-auto p-4 font-mono text-[11px] text-[#F3EDE2]/90">
              {currentSql || 'Loading SQL script...'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

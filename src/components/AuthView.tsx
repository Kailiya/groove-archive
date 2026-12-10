import { useState } from 'react';
import { Lock, Shield, UserCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { storeService } from '../services/storeService.ts';

export function AuthView() {
  const { navigate, refreshAll, notify, isLiveSupabase, setSetupModalOpen } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const profile = await storeService.signIn(email, password);
        await refreshAll();
        notify(`Welcome, ${profile.full_name}.`, 'success');
        navigate(profile.role === 'admin' ? 'admin' : 'account');
      } else {
        const result = await storeService.register(email, password, fullName);
        if (result.requiresEmailConfirmation) {
          setNotice(
            'Account created! Please check your email inbox to confirm your address before signing in (or disable "Confirm email" in Supabase Dashboard → Authentication → Providers → Email).',
          );
          setMode('login');
          return;
        }
        await refreshAll();
        notify(`Welcome, ${result.profile.full_name}.`, 'success');
        navigate(result.profile.role === 'admin' ? 'admin' : 'account');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewRole = async (role: 'customer' | 'admin') => {
    setError('');
    setNotice('');
    try {
      const prof = await storeService.signInPreviewRole(role);
      await refreshAll();
      notify(`Signed in as ${prof.full_name}.`, 'success');
      navigate(role === 'admin' ? 'admin' : 'account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch preview account.');
    }
  };

  return (
    <main className="mx-auto max-w-[520px] px-4 py-14 sm:px-8">
      <div className="border border-[#F3EDE2]/15 bg-[#1A1918] p-8">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[#B8332A]">
          <Lock className="h-3.5 w-3.5" />
          <span>{isLiveSupabase ? 'Supabase Authentication' : 'Collector Access'}</span>
        </div>

        <h1 className="mt-3 font-display text-3xl font-semibold text-[#F3EDE2]">
          {mode === 'login' ? 'Sign In to Archive' : 'Create Collector Account'}
        </h1>

        {/* Mode Switcher */}
        <div className="mt-6 grid grid-cols-2 border border-[#F3EDE2]/15 bg-[#121211] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setNotice('');
            }}
            className={`py-2 text-xs font-medium transition-colors ${
              mode === 'login' ? 'bg-[#B8332A] text-[#F3EDE2]' : 'text-[#B0A79A] hover:text-[#F3EDE2]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setNotice('');
            }}
            className={`py-2 text-xs font-medium transition-colors ${
              mode === 'register' ? 'bg-[#B8332A] text-[#F3EDE2]' : 'text-[#B0A79A] hover:text-[#F3EDE2]'
            }`}
          >
            Register
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className="mt-5 border border-[#84B37B]/60 bg-[#84B37B]/10 px-4 py-3 text-xs text-[#F3EDE2]"
          >
            {notice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 border border-[#B8332A] bg-[#B8332A]/10 px-4 py-3 text-xs text-[#F3EDE2]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#B0A79A]">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nadia Pratama"
                className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#B0A79A]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="collector@groovearchive.id"
              className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#B0A79A]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1.5 w-full border border-[#F3EDE2]/15 bg-[#121211] px-3.5 py-2.5 text-sm text-[#F3EDE2] focus:border-[#B8332A] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full bg-[#B8332A] py-3 text-sm font-semibold text-[#F3EDE2] transition-colors hover:bg-[#CD3D33] disabled:opacity-50"
          >
            {submitting
              ? 'Authenticating...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        {!isLiveSupabase ? (
          <div className="mt-8 border-t border-[#F3EDE2]/10 pt-6">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#B0A79A]">
              Preview Access (Before Connecting Supabase)
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void handlePreviewRole('customer')}
                className="inline-flex items-center justify-center gap-2 border border-[#F3EDE2]/20 bg-[#121211] px-3 py-2.5 text-xs font-medium text-[#F3EDE2] hover:border-[#B8332A]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#B8332A]" />
                <span>Demo Customer</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePreviewRole('admin')}
                className="inline-flex items-center justify-center gap-2 border border-[#F3EDE2]/20 bg-[#121211] px-3 py-2.5 text-xs font-medium text-[#F3EDE2] hover:border-[#B8332A]"
              >
                <Shield className="h-3.5 w-3.5 text-[#B8332A]" />
                <span>Demo Admin</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSetupModalOpen(true)}
              className="mt-4 w-full text-center text-xs text-[#B0A79A] underline underline-offset-4 hover:text-[#F3EDE2]"
            >
              Connect live Supabase PostgreSQL &amp; Auth
            </button>
          </div>
        ) : (
          <div className="mt-6 border-t border-[#F3EDE2]/10 pt-5 text-center">
            <button
              type="button"
              onClick={() => setSetupModalOpen(true)}
              className="text-xs text-[#B0A79A] underline underline-offset-4 hover:text-[#F3EDE2]"
            >
              Check Supabase Connection &amp; Permissions
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

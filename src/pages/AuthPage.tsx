import { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Lock, Mail, User } from 'lucide-react';
import { BotanicalImage } from '../components/ui/BotanicalImage';
import { useWorkspace } from '../context/WorkspaceContext';
import { HERO_DIGITAL_TWIN_IMAGE } from '../lib/seedData';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { navigate, signInGoogle, signInEmail, registerEmail, resetPassword, enterDemoMode } = useWorkspace();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isReset, setIsReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const friendlyAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). Use Google Sign-In or continue in Demo Workspace.';
    }
    if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
      return 'Invalid email or password. Double-check your credentials and try again.';
    }
    if (msg.includes('email-already-in-use')) {
      return 'An account already exists with this email. Sign in instead.';
    }
    if (msg.includes('popup-closed-by-user')) {
      return 'Google sign-in popup was closed before completing.';
    }
    if (msg.includes('weak-password')) {
      return 'Password should be at least 6 characters long.';
    }
    return msg.replace(/^Firebase:\s*/, '').slice(0, 200);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      if (isReset) {
        await resetPassword(email);
        setNotice('Password reset instructions have been sent to your email.');
        setIsReset(false);
      } else if (mode === 'register') {
        if (name.trim().length < 2) {
          setError('Please enter your name (at least 2 characters).');
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await registerEmail(name, email, password);
      } else {
        if (!password) {
          setError('Please enter your password.');
          setBusy(false);
          return;
        }
        await signInEmail(email, password);
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInGoogle();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#071A13] text-[#F4F8F3] lg:grid-cols-12">
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-sm text-[#9BAE9F] transition-colors hover:text-[#F4F8F3]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Verdant
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsReset(false);
              navigate(mode === 'login' ? '/register' : '/login');
            }}
            className="text-xs font-medium text-[#9BE564] hover:underline"
          >
            {mode === 'login' ? 'Create account' : 'Already have an account?'}
          </button>
        </div>

        <div className="mx-auto my-10 w-full max-w-[400px]">
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#F4F8F3]">
            {isReset ? 'Reset your password' : mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-2 text-sm text-[#9BAE9F]">
            {isReset
              ? 'Enter your account email and we will send a recovery link.'
              : 'Access your private plant digital twins, scans, and care history.'}
          </p>

          {!isReset && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-[#F4F8F3] transition-colors hover:bg-white/[0.08] disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 2.9 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z" />
                </svg>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-[#9BAE9F]/70">
                <div className="h-px flex-1 bg-white/[0.08]" />
                <span>or with email</span>
                <div className="h-px flex-1 bg-white/[0.08]" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && !isReset && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#9BAE9F]">
                  Full name
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BAE9F]" aria-hidden="true" />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Maya Patel"
                    className="w-full rounded-lg border border-white/12 bg-[#0D261C] py-2.5 pl-9 pr-3 text-sm text-[#F4F8F3] placeholder:text-[#9BAE9F]/50 focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#9BAE9F]">
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BAE9F]" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="grower@example.com"
                  className="w-full rounded-lg border border-white/12 bg-[#0D261C] py-2.5 pl-9 pr-3 text-sm text-[#F4F8F3] placeholder:text-[#9BAE9F]/50 focus:border-[#9BE564] focus:outline-none"
                />
              </div>
            </div>

            {!isReset && (
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[#9BAE9F]">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setIsReset(true);
                      }}
                      className="text-xs text-[#9BE564] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BAE9F]" aria-hidden="true" />
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-lg border border-white/12 bg-[#0D261C] py-2.5 pl-9 pr-3 text-sm text-[#F4F8F3] placeholder:text-[#9BAE9F]/50 focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-lg border border-[#F16C6C]/35 bg-[#F16C6C]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#F16C6C]">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-lg border border-[#16A36A]/40 bg-[#16A36A]/15 px-3.5 py-2.5 text-xs leading-relaxed text-[#9BE564]">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#16A36A] px-4 py-2.5 text-sm font-semibold text-[#071A13] transition-colors hover:bg-[#9BE564] disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isReset ? 'Send reset link' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>

            {isReset && (
              <button
                type="button"
                onClick={() => setIsReset(false)}
                className="w-full text-center text-xs text-[#9BAE9F] hover:text-[#F4F8F3]"
              >
                Back to sign in
              </button>
            )}
          </form>

          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <button
              type="button"
              onClick={enterDemoMode}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#9BE564]/30 bg-[#9BE564]/[0.06] px-4 py-2 text-xs font-medium text-[#9BE564] transition-colors hover:bg-[#9BE564]/[0.12]"
            >
              Explore Demo Workspace (no account required)
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="text-xs text-[#9BAE9F]/70">
          Your plant records are isolated per user via Firebase Security Rules.
        </p>
      </div>

      <div className="relative hidden lg:col-span-6 lg:block">
        <BotanicalImage
          src={HERO_DIGITAL_TWIN_IMAGE}
          alt="Digital twin Monstera showcase"
          className="h-full w-full"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071A13] via-[#071A13]/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <p className="font-display text-2xl font-medium text-[#F4F8F3]">
            &ldquo;Your Plant&apos;s Digital Twin. Your Garden&apos;s Intelligence.&rdquo;
          </p>
          <p className="mt-2 max-w-md text-sm text-[#9BAE9F]">
            Track every leaf change, log hydration volumes, inspect environmental risk rules, and simulate future scenarios in one unified workspace.
          </p>
        </div>
      </div>
    </div>
  );
}

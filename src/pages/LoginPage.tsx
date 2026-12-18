import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAppSettings } from '../context/AppSettingsContext';
import { isFirebaseEmulatorEnabled } from '../services/firebase/firebaseConfig';

export function LoginPage() {
  const { session, signIn, sendPasswordReset } = useAppSettings();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'reset'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  // If already authenticated, route automatically by verified role
  useEffect(() => {
    if (!session.isAuthLoading && session.isAuthenticated) {
      if (session.role === 'admin' && session.hasVerifiedAdminClaim) {
        navigate('/admin', { replace: true });
      } else {
        navigate('/my-results', { replace: true });
      }
    }
  }, [session, navigate]);

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMessage('Please enter your email address or username.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const nextSession = await signIn({
        identifier: trimmed,
        password,
        rememberMe,
      });

      if (nextSession.role === 'admin' && nextSession.hasVerifiedAdminClaim) {
        navigate('/admin', { replace: true });
      } else {
        navigate('/my-results', { replace: true });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmed = identifier.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMessage('Please enter a valid email address to receive a password reset link.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(trimmed);
      setResetSent(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to send password reset instructions.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#111619] px-4 py-8 sm:px-6">
      {/* Subtle Ambient EleFit Neon-Green Glows */}
      <div
        className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #9AE62E 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -right-24 -bottom-32 h-96 w-96 rounded-full opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #65C419 0%, transparent 70%)' }}
      />

      {/* Top-Left Back Navigation (aligned to page container, not floating above card) */}
      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-300 backdrop-blur-xs transition hover:border-white/20 hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to EleFit Challenge Portal
        </Link>
      </div>

      {/* Centered White Login Card */}
      <div className="relative z-10 mx-auto my-8 w-full max-w-md">
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-white p-7 shadow-2xl shadow-black/50 sm:p-9">
          {/* Official EleFit Elephant Logo */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-20 items-center justify-center rounded-2xl bg-white p-1.5 ring-1 ring-slate-200/80 shadow-xs">
              <img
                src="/images/elefit-logo.png"
                alt="EleFit Official Logo"
                className="h-12 w-auto object-contain"
              />
            </div>

            <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-[#111619] sm:text-[26px]">
              {mode === 'signin' ? 'Welcome Back' : 'Reset Your Password'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'signin'
                ? 'Sign in to access your EleFit Challenge Portal'
                : 'Enter your EleFit account email and we will send a secure reset link'}
            </p>
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {mode === 'signin' ? (
            <form onSubmit={handleSignInSubmit} className="mt-6 space-y-4" noValidate>
              {/* Email or Username */}
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-bold text-[#111619]"
                >
                  Email address or username
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-identifier"
                    type="email"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="you@example.com"
                    disabled={submitting}
                    className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF6] py-3 pr-4 pl-10 text-sm text-[#111619] placeholder:text-slate-400 transition focus:border-[#65C419] focus:bg-white focus:ring-2 focus:ring-[#9AE62E]/30 focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password with Show/Hide Toggle */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-[#111619]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter your password"
                    disabled={submitting}
                    className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF6] py-3 pr-11 pl-10 text-sm text-[#111619] placeholder:text-slate-400 transition focus:border-[#65C419] focus:bg-white focus:ring-2 focus:ring-[#9AE62E]/30 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me + Forgot Password */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={submitting}
                    className="h-4 w-4 rounded border-slate-300 accent-[#4D9E15] focus:ring-[#9AE62E]"
                  />
                  Remember me
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setErrorMessage(null);
                    setResetSent(false);
                  }}
                  className="text-xs font-bold text-[#357A12] transition hover:text-[#23540B] hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              {/* Primary Sign In Button */}
              <button
                type="submit"
                disabled={submitting}
                className="elefit-neon-btn mt-2 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>
          ) : resetSent ? (
            <div className="mt-6 space-y-5 text-center">
              <div className="rounded-2xl border border-[#D7F0BA] bg-[#F4FBE9] p-5">
                <CheckCircle2 className="mx-auto h-9 w-9 text-[#3F8E16]" />
                <p className="mt-3 font-display text-sm font-extrabold text-[#111619]">
                  Check Your Inbox
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  If an EleFit account exists for <strong className="text-[#111619]">{identifier.trim()}</strong>,
                  a password reset link has been sent to that email address.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setResetSent(false);
                  setErrorMessage(null);
                }}
                className="elefit-neon-btn w-full rounded-2xl py-3 text-sm font-extrabold transition"
              >
                Return to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handlePasswordResetSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-bold text-[#111619]"
                >
                  Account email address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="you@example.com"
                    disabled={submitting}
                    className="w-full rounded-2xl border border-slate-200 bg-[#F8FAF6] py-3 pr-4 pl-10 text-sm text-[#111619] placeholder:text-slate-400 transition focus:border-[#65C419] focus:bg-white focus:ring-2 focus:ring-[#9AE62E]/30 focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="elefit-neon-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending Reset Link...
                  </>
                ) : (
                  'Send Password Reset Link'
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMessage(null);
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {/* Security Footer inside Card */}
          <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#4D9E15]" />
            <span>
              {isFirebaseEmulatorEnabled()
                ? 'Local Firebase Auth Emulator (demo-elefit-dev · production isolated)'
                : 'Secured by Firebase Authentication · Role-verified access'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Portal Domain */}
      <div className="relative z-10 text-center text-xs text-slate-500">
        EleFit Challenge Portal · <span className="font-mono text-slate-400">challenges.theelefit.com</span>
      </div>
    </div>
  );
}

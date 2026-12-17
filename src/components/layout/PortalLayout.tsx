import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Menu,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useAppSettings } from '../../context/AppSettingsContext';
import { EleFitLogo } from '../ui/EleFitLogo';

const NAV_LINKS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/scoring', label: 'Scoring' },
  { to: '/my-results', label: 'My Results' },
  { to: '/feedback', label: 'Feedback' },
];

export function PortalLayout({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    displayUnit,
    setDisplayUnit,
    session,
    signOut,
    canAccessAdmin,
  } = useAppSettings();

  const isAdminRoute = location.pathname.startsWith('/admin');

  const handleSignOut = async () => {
    await signOut();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F5F7] text-[#111619]">
      {/* Dark Charcoal Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#111619]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Official EleFit Brand Logo */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center"
          >
            <EleFitLogo variant="on-dark" size="md" />
          </Link>

          {/* Center Public Navigation Links (Desktop) */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative px-3.5 py-5 text-sm font-semibold transition ${
                    isActive ? 'text-white' : 'text-slate-300 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute right-3 bottom-0 left-3 h-[3px] rounded-full bg-[#9AE62E]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}

            {canAccessAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `ml-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? 'bg-[#9AE62E]/20 text-[#9AE62E] ring-1 ring-[#9AE62E]/40'
                      : 'bg-white/[0.07] text-slate-200 hover:bg-white/[0.12]'
                  }`
                }
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </NavLink>
            )}
          </nav>

          {/* Right Controls: KG/LB + Sign In Pill (Desktop) */}
          <div className="hidden items-center gap-3 md:flex">
            <div
              className="inline-flex rounded-full border border-white/10 bg-white/[0.06] p-0.5"
              role="group"
              aria-label="Measurement unit"
              title="Display unit normalization (scores unchanged)"
            >
              {(['kg', 'lb'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setDisplayUnit(unit)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase transition ${
                    displayUnit === unit
                      ? 'bg-[#9AE62E] text-[#111619]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>

            {session.isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  to={canAccessAdmin ? '/admin' : '/my-results'}
                  className="inline-flex items-center gap-2 rounded-full border border-[#9AE62E]/35 bg-[#9AE62E]/15 px-3.5 py-1.5 text-xs font-bold text-[#9AE62E] transition hover:bg-[#9AE62E]/25"
                >
                  {canAccessAdmin ? (
                    <Shield className="h-3.5 w-3.5" />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  <span>{session.displayName ?? (canAccessAdmin ? 'Admin' : 'My Account')}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-300 transition hover:bg-white/15 hover:text-white"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="elefit-neon-btn inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-extrabold transition"
              >
                <User className="h-4 w-4" strokeWidth={2.4} />
                Sign In
              </Link>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2 md:hidden">
            <div className="inline-flex rounded-full border border-white/10 bg-white/[0.07] p-0.5">
              {(['kg', 'lb'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setDisplayUnit(unit)}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    displayUnit === unit ? 'bg-[#9AE62E] text-[#111619]' : 'text-slate-300'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white transition hover:bg-white/10"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#111619] px-4 pt-2 pb-5 md:hidden">
            <nav className="space-y-1" aria-label="Mobile navigation">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-[#9AE62E]/15 text-[#9AE62E]'
                        : 'text-slate-200 hover:bg-white/[0.06]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {canAccessAdmin && (
                <NavLink
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-[#9AE62E]/15 text-[#9AE62E]'
                        : 'text-slate-200 hover:bg-white/[0.06]'
                    }`
                  }
                >
                  <Shield className="h-4 w-4" />
                  Admin Portal
                </NavLink>
              )}
            </nav>

            <div className="mt-4 border-t border-white/10 pt-4">
              {session.isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] py-2.5 text-sm font-semibold text-white"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="elefit-neon-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold"
                >
                  <User className="h-4 w-4" />
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Consumer Portal Footer */}
      {!isAdminRoute && (
        <footer className="mt-12 border-t border-slate-200/80 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-7 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <EleFitLogo variant="on-light" size="sm" showWordmark={false} />
              <span className="font-display font-bold text-slate-800">
                EleFit Challenge Portal
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-[11px] text-slate-500">challenges.theelefit.com</span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link to="/leaderboard" className="hover:text-slate-900">
                Leaderboard
              </Link>
              <Link to="/scoring" className="hover:text-slate-900">
                Scoring
              </Link>
              <Link to="/feedback" className="hover:text-slate-900">
                Feedback
              </Link>
              {!session.isAuthenticated && (
                <Link to="/login" className="font-semibold text-[#2E7D1B] hover:underline">
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

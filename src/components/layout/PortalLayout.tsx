import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  Headphones,
  LogOut,
  Menu,
  RotateCcw,
  Shield,
  ShieldCheck,
  Smartphone,
  Store,
  User,
  X,
} from 'lucide-react';
import { useAppSettings } from '../../context/AppSettingsContext';
import { getRegionalStore } from '../../data/elefitProducts';
import { EleFitLogo } from '../ui/EleFitLogo';
import { StoreRegionSelector } from '../ui/StoreRegionSelector';

const NAV_LINKS = [
  { to: '/', label: 'Challenge', end: true },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/scoring', label: 'Scoring' },
  { to: '/products', label: 'Products' },
  { to: '/about', label: 'About EleFit' },
];

export function PortalLayout({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    displayUnit,
    setDisplayUnit,
    storeRegion,
    setStoreRegion,
    session,
    signOut,
    canAccessAdmin,
  } = useAppSettings();

  const store = getRegionalStore(storeRegion);

  const isAdminRoute = location.pathname.startsWith('/admin');

  const handleSignOut = async () => {
    await signOut();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F5F7] text-[#111619]">
      {/* Dark Charcoal Top Navigation Bar (Matches Integrated Portal Mockup) */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#111619]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Official EleFit Brand Logo */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center"
          >
            <EleFitLogo variant="on-dark" size="md" />
          </Link>

          {/* Center Navigation Links (Desktop) */}
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative whitespace-nowrap px-2.5 py-5 text-[13px] font-semibold transition xl:px-3.5 xl:text-sm ${
                    isActive ? 'text-[#9AE62E]' : 'text-slate-300 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute right-2.5 bottom-0 left-2.5 h-[3px] rounded-full bg-[#9AE62E]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}

            {canAccessAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `ml-1 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${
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

          {/* Right Controls: KG/LB + IN + Sign In + Get the App */}
          <div className="hidden items-center gap-2.5 lg:flex">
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
                  className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase transition ${
                    displayUnit === unit
                      ? 'bg-[#9AE62E] text-[#111619]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>

            <StoreRegionSelector
              region={storeRegion}
              onChange={setStoreRegion}
              variant="on-dark"
              compact
            />

            {session.isAuthenticated ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to={canAccessAdmin ? '/admin' : '/my-results'}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#9AE62E]/35 bg-[#9AE62E]/15 px-3 py-1.5 text-xs font-bold text-[#9AE62E] transition hover:bg-[#9AE62E]/25"
                >
                  {canAccessAdmin ? (
                    <Shield className="h-3.5 w-3.5" />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  <span className="max-w-[110px] truncate">
                    {session.displayName ?? (canAccessAdmin ? 'Admin' : 'My Account')}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-300 transition hover:bg-white/15 hover:text-white"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/[0.03] px-4 py-2 text-xs font-bold text-white transition hover:border-white/40 hover:bg-white/10"
              >
                Sign In
              </Link>
            )}

            <a
              href={store.aiCoachUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="elefit-neon-btn inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition xl:px-4"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              Get the App
            </a>
          </div>

          {/* Mobile / Tablet Controls */}
          <div className="flex items-center gap-2 lg:hidden">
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
          <div className="border-t border-white/10 bg-[#111619] px-4 pt-2 pb-5 lg:hidden">
            <nav className="space-y-1" aria-label="Mobile navigation">
              {[
                ...NAV_LINKS,
                { to: '/my-results', label: 'My Results' },
                { to: '/feedback', label: 'Feedback' },
              ].map((item) => (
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

            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs font-semibold text-slate-400">Store Region</span>
              <StoreRegionSelector
                region={storeRegion}
                onChange={setStoreRegion}
                variant="on-dark"
                compact
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3">
              {session.isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] py-2.5 text-xs font-bold text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/[0.04] py-2.5 text-xs font-bold text-white"
                >
                  <User className="h-3.5 w-3.5" />
                  Sign In
                </Link>
              )}

              <a
                href={store.aiCoachUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="elefit-neon-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Get the App
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Dark Charcoal Official Store Trust Footer (Matches Integrated Mockup) */}
      {!isAdminRoute && (
        <footer className="mt-12 border-t border-white/10 bg-[#111619] text-slate-300">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex items-center gap-3">
                <Store className="h-5 w-5 shrink-0 text-[#9AE62E]" />
                <div>
                  <p className="text-xs font-bold text-white">
                    Official EleFit {store.label} Store
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {store.flag} {store.storeLabel} ({store.currencyLabel})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#9AE62E]" />
                <div>
                  <p className="text-xs font-bold text-white">Quality &amp; Sustainability</p>
                  <p className="text-[11px] text-slate-400">Innovation, transparency &amp; trust</p>
                </div>
              </div>

              <a
                href={store.refundPolicyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3"
              >
                <RotateCcw className="h-5 w-5 shrink-0 text-[#9AE62E]" />
                <div>
                  <p className="text-xs font-bold text-white group-hover:text-[#9AE62E]">
                    Return Policy
                  </p>
                  <p className="text-[11px] text-slate-400">Official store terms</p>
                </div>
              </a>

              <a
                href={store.contactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3"
              >
                <Headphones className="h-5 w-5 shrink-0 text-[#9AE62E]" />
                <div>
                  <p className="text-xs font-bold text-white group-hover:text-[#9AE62E]">
                    Customer Support
                  </p>
                  <p className="text-[11px] text-slate-400">{store.supportEmail}</p>
                </div>
              </a>

              <div className="flex lg:justify-end">
                <a
                  href={store.homepageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-left transition hover:border-[#9AE62E]/50 hover:bg-white/10 lg:w-auto"
                >
                  <div>
                    <p className="text-xs font-bold text-white">Visit the Main Website</p>
                    <p className="font-mono text-[11px] text-[#9AE62E]">{store.storeLabel}</p>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-slate-300" />
                </a>
              </div>
            </div>

            <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-[11px] text-slate-400 sm:flex-row">
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:justify-start">
                <EleFitLogo variant="on-dark" size="sm" showWordmark={false} />
                <span className="font-semibold text-slate-300">EleFit Challenge Portal</span>
                <span className="hidden text-slate-600 sm:inline">·</span>
                <span className="font-mono">challenges.theelefit.com</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Link to="/leaderboard" className="hover:text-white">
                  Leaderboard
                </Link>
                <Link to="/scoring" className="hover:text-white">
                  Scoring
                </Link>
                <Link to="/products" className="hover:text-white">
                  Products
                </Link>
                <Link to="/about" className="hover:text-white">
                  About EleFit
                </Link>
                <Link to="/feedback" className="hover:text-white">
                  Feedback
                </Link>
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

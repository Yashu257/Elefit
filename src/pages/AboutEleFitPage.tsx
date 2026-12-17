import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ExternalLink,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Trophy,
} from 'lucide-react';
import { ELEFIT_BRAND_INFO, getRegionalStore } from '../data/elefitProducts';
import { useAppSettings } from '../context/AppSettingsContext';
import { EleFitLogo } from '../components/ui/EleFitLogo';

export function AboutEleFitPage() {
  const { storeRegion } = useAppSettings();
  const store = getRegionalStore(storeRegion);
  return (
    <div className="pb-10">
      {/* Hero Banner */}
      <section className="bg-[#111619] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <EleFitLogo variant="on-dark" size="lg" />
          <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Where Fitness Meets Focus
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
            {ELEFIT_BRAND_INFO.brandMission}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="elefit-neon-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold sm:text-sm"
            >
              <Trophy className="h-4 w-4" />
              Back to Thunder Challenge
            </Link>
            <a
              href={store.aboutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10 sm:text-sm"
            >
              Read Official About Page
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-8 sm:px-6 lg:px-8">
        {/* Ecosystem Pillars */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
              <Trophy className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-extrabold text-[#111619]">
              Community Challenges
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Structured body-composition transformation challenges powered by transparent 50/30/20
              scoring, verified check-ins, and the supportive EleFit community.
            </p>
            <Link
              to="/leaderboard"
              className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#2E7D1B] hover:underline"
            >
              View Fall 2026 Leaderboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
              <Store className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-extrabold text-[#111619]">
              Fitness Gear &amp; Smart Scales
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              High-quality gym equipment, lifting accessories, cooling towels, and smart Bluetooth
              body-fat and digital kitchen scales crafted with sustainability in mind.
            </p>
            <Link
              to="/products"
              className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#2E7D1B] hover:underline"
            >
              Explore EleFit Products
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
              <Smartphone className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-extrabold text-[#111619]">
              EleFit AI Coach
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Personalized fitness guidance, meal and macro tracking, and smart scale body
              composition insights built to support your everyday fitness lifestyle.
            </p>
            <a
              href={store.aiCoachUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#2E7D1B] hover:underline"
            >
              Learn About AI Coach
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Official Policies & Contact */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#4D9E15]" />
              <h2 className="font-display text-base font-extrabold text-[#111619]">
                Official Store Policies
              </h2>
            </div>
            <div className="mt-4 space-y-3 text-xs text-slate-600">
              <div className="flex items-start gap-2.5 rounded-2xl bg-[#F8FAF6] p-3.5">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-[#4D9E15]" />
                <div>
                  <p className="font-bold text-[#111619]">Return Policy ({store.label})</p>
                  <p className="mt-0.5">{store.returnPolicySummary}</p>
                  <a
                    href={store.refundPolicyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-bold text-[#2E7D1B] hover:underline"
                  >
                    View Return Policy <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl bg-[#F8FAF6] p-3.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#4D9E15]" />
                <div>
                  <p className="font-bold text-[#111619]">Transparency &amp; Sustainability</p>
                  <p className="mt-0.5">
                    Official terms and privacy policies are published directly on{' '}
                    <a
                      href={store.homepageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#2E7D1B] hover:underline"
                    >
                      {store.storeLabel}
                    </a>
                    .
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="font-display text-base font-extrabold text-[#111619]">
              Contact EleFit Support
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Official contact channels published on {store.storeLabel}
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <a
                href={`mailto:${store.supportEmail}`}
                className="flex items-center justify-between rounded-2xl bg-[#F8FAF6] px-4 py-3 font-semibold text-[#111619] transition hover:bg-[#EEF9E1]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-[#4D9E15]" />
                  {store.supportEmail}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </a>
              <a
                href={`tel:${store.supportPhone.replace(/\s+/g, '')}`}
                className="flex items-center justify-between rounded-2xl bg-[#F8FAF6] px-4 py-3 font-semibold text-[#111619] transition hover:bg-[#EEF9E1]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Phone className="h-4 w-4 text-[#4D9E15]" />
                  {store.supportPhone}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </a>
              <a
                href={store.contactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-2xl bg-[#111619] px-4 py-3 font-bold text-[#9AE62E] transition hover:bg-[#1D252B]"
              >
                <span>Visit Official Contact Page</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

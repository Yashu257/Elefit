import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Calendar,
  CheckCircle2,
  Crown,
  Dumbbell,
  ExternalLink,
  Flag,
  Flame,
  Layers,
  MessageSquareHeart,
  Play,
  Scale,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { challengeDataService } from '../services';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAppSettings } from '../context/AppSettingsContext';
import { ErrorState, PageSkeleton } from '../components/ui/StateViews';
import { EleFitLogo } from '../components/ui/EleFitLogo';
import { StoreRegionSelector } from '../components/ui/StoreRegionSelector';
import { getFeaturedProducts, getRegionalStore } from '../data/elefitProducts';
import {
  formatMonthDay,
  formatNumber,
  formatShortDate,
  formatWeight,
} from '../utils/formatters';

function CircularProgressRing({
  percentage,
  size = 84,
  strokeWidth = 9,
  label,
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const gradientId = useId();
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E5EEDB"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9AE62E" />
            <stop offset="100%" stopColor="#3F8E16" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-lg leading-none font-extrabold text-[#111619] tabular-nums">
          {clamped}%
        </span>
        {label && <span className="mt-0.5 text-[10px] font-medium text-slate-500">{label}</span>}
      </div>
    </div>
  );
}

function MedalCircle({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FCD34D] via-[#F59E0B] to-[#D97706] text-xs font-extrabold text-white shadow-sm tabular-nums">
        1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#CBD5E1] to-[#64748B] text-xs font-extrabold text-white shadow-sm tabular-nums">
        2
      </span>
    );
  }
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FDBA74] to-[#C2410C] text-xs font-extrabold text-white shadow-sm tabular-nums">
      3
    </span>
  );
}

export function OverviewPage() {
  const { displayUnit, storeRegion, setStoreRegion, session } = useAppSettings();
  const [podiumMode, setPodiumMode] = useState<'app' | 'infographic'>('app');

  const { data, loading, error, reload } = useAsyncData(
    async () => {
      const [overview, achievements, registry] = await Promise.all([
        challengeDataService.getOverviewStats(),
        challengeDataService.getCommunityAchievements(),
        challengeDataService.getChallengeRegistry(),
      ]);
      return { overview, achievements, registry };
    },
    [session.isAuthenticated, session.role],
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <PageSkeleton />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState message={error ?? 'Unable to load challenge overview.'} onRetry={reload} />
      </div>
    );
  }

  const { overview, achievements, registry } = data;
  const activeChallenge = registry[0];
  const leaders = podiumMode === 'app' ? overview.topAppLeaders : overview.topInfographicLeaders;
  const activeStore = getRegionalStore(storeRegion);
  const featuredProducts = getFeaturedProducts(storeRegion);

  const rowTint = (rank: number) => {
    if (rank === 1)
      return 'bg-gradient-to-r from-[#FFF7D6] via-[#FFFDF2] to-white border-[#F6E297]/70';
    if (rank === 2)
      return 'bg-gradient-to-r from-[#EEF2F6] via-[#F8FAFC] to-white border-slate-200/80';
    return 'bg-gradient-to-r from-[#FBF2EA] via-[#FEF9F5] to-white border-orange-200/50';
  };

  return (
    <div className="pb-4">
      {/* HERO SECTION — Matches Integrated EleFit Portal Mockup */}
      <section className="relative overflow-hidden bg-[#111619] text-white">
        <div className="absolute inset-0">
          <img
            src="/images/hero-athletes.jpg"
            alt="EleFit Thunder Challenge Athletes"
            className="h-full w-full object-cover object-[78%_10%] sm:object-[72%_12%] lg:object-[right_15%]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(13,18,21,0.96) 0%, rgba(13,18,21,0.88) 40%, rgba(13,18,21,0.40) 68%, rgba(13,18,21,0.22) 100%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28"
            style={{
              background: 'linear-gradient(180deg, transparent 0%, rgba(17,22,25,0.92) 100%)',
            }}
          />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pt-9 pb-20 sm:px-6 sm:pt-12 sm:pb-24 lg:px-8 lg:pt-14 lg:pb-28">
          <div className="max-w-xl">
            <div className="inline-flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#9AE62E]/35 bg-[#162018]/90 px-3 py-1 text-xs font-bold text-[#9AE62E]">
                <img
                  src="/images/elefit-logo.png"
                  alt="EleFit"
                  className="h-4 w-5 rounded-sm bg-white object-contain p-0.5"
                />
                EleFit Thunder Challenge
              </span>
            </div>

            <h1 className="mt-3.5 font-display text-3xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl lg:text-[52px]">
              Thunder Challenge —
              <span className="mt-1 block italic text-[#9AE62E]">
                {activeChallenge?.seasonLabel ?? 'Fall 2026'}
              </span>
            </h1>

            <p className="mt-3 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
              {activeChallenge?.description}
            </p>

            {/* Date Pill */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
                <Calendar className="h-3.5 w-3.5 text-[#9AE62E]" />
                <span>
                  {formatShortDate(overview.challenge.startDate)} –{' '}
                  {formatShortDate(overview.challenge.endDate)}
                </span>
              </div>
            </div>

            {/* Primary & Secondary Hero CTAs (Matches Mockup) */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to="/leaderboard"
                className="elefit-neon-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold transition sm:px-6 sm:text-sm"
              >
                View Leaderboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/scoring"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/35 px-5 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:border-[#9AE62E]/50 hover:text-[#9AE62E] sm:text-sm"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                How Scoring Works
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN PORTAL CONTENT */}
      <div className="relative z-10 mx-auto -mt-12 max-w-6xl space-y-6 px-4 sm:-mt-14 sm:px-6 lg:px-8">
        {/* DESKTOP FLOATING STATS BAR */}
        <div className="hidden rounded-3xl border border-slate-200/80 bg-white p-4 shadow-lg shadow-slate-900/5 lg:grid lg:grid-cols-12 lg:items-center lg:gap-4">
          <div className="col-span-9 grid grid-cols-4 gap-3">
            {[
              { icon: Users, value: overview.totalParticipants, label: 'Participants' },
              { icon: Layers, value: overview.totalSubmissions, label: 'Submissions' },
              { icon: ShieldCheck, value: overview.approvedSubmissions, label: 'Approved' },
              { icon: Flag, value: overview.withBothBaselineAndFinal, label: 'Completed Scans' },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-[#FAFCFA] px-4 py-3.5"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#4D9E15]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-2xl leading-none font-extrabold text-[#111619] tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-500">{kpi.label}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="col-span-3 flex items-center gap-3.5 border-l border-slate-100 pl-4">
            <CircularProgressRing
              percentage={achievements.completionRatePct}
              size={68}
              strokeWidth={7}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#111619]">Challenge Completion</p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {overview.withBothBaselineAndFinal} of {overview.totalParticipants} baseline + final
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E8F4DA]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#8BE024] to-[#3F8E16]"
                  style={{ width: `${achievements.completionRatePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* MOBILE FLOATING PROGRESS CARD + 3-STAT BAR */}
        <div className="space-y-3 lg:hidden">
          <div className="flex items-center gap-4 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-lg shadow-slate-900/5 sm:p-5">
            <CircularProgressRing
              percentage={achievements.completionRatePct}
              size={90}
              strokeWidth={9}
              label="Complete"
            />
            <div className="h-16 w-px bg-slate-100" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Calendar className="h-3.5 w-3.5 text-[#4D9E15]" />
                <span>Challenge Period</span>
              </div>
              <p className="mt-0.5 font-display text-sm font-extrabold text-[#111619]">
                {formatMonthDay(overview.challenge.startDate)} –{' '}
                {formatShortDate(overview.challenge.endDate)}
              </p>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#EEF9E1] px-2.5 py-1 text-xs font-bold text-[#357A12]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {overview.withBothBaselineAndFinal} / {overview.totalParticipants} Completed
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-2xl border border-slate-200/80 bg-white py-3.5 shadow-xs">
            {[
              { icon: Users, value: overview.totalParticipants, label: 'Participants' },
              { icon: Layers, value: overview.totalSubmissions, label: 'Submissions' },
              { icon: CheckCircle2, value: overview.approvedSubmissions, label: 'Approved' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center justify-center gap-2 px-2">
                  <Icon className="h-4 w-4 shrink-0 text-[#4D9E15]" />
                  <div>
                    <p className="font-display text-base leading-none font-extrabold text-[#111619] tabular-nums">
                      {item.value}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">{item.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4-CARD CHALLENGE QUICK ACTION BAR (Matches Integrated Mockup) */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <Link
            to="/my-results"
            className="group flex items-center gap-2.5 rounded-2xl border border-[#BFE98E] bg-[#EEF9E1]/85 px-3 py-3 shadow-2xs transition hover:border-[#8BE024] hover:shadow-sm sm:gap-3 sm:px-4 sm:py-3.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#3F8E16] shadow-2xs sm:h-10 sm:w-10">
              <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[13px] font-extrabold text-[#111619] sm:text-sm">
                My Results
              </p>
              <p className="text-[10.5px] font-medium text-[#357A12] sm:text-[11px]">
                View progress
              </p>
            </div>
          </Link>

          <Link
            to="/leaderboard"
            className="group flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-2xs transition hover:border-[#8BE024] hover:shadow-sm sm:gap-3 sm:px-4 sm:py-3.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF9E1] text-[#3F8E16] sm:h-10 sm:w-10">
              <Trophy className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[13px] font-extrabold text-[#111619] sm:text-sm">
                Leaderboard
              </p>
              <p className="text-[10.5px] text-slate-500 sm:text-[11px]">See rankings</p>
            </div>
          </Link>

          <Link
            to="/scoring"
            className="group flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-2xs transition hover:border-[#8BE024] hover:shadow-sm sm:gap-3 sm:px-4 sm:py-3.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF9E1] text-[#3F8E16] sm:h-10 sm:w-10">
              <Calculator className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[13px] font-extrabold text-[#111619] sm:text-sm">
                Scoring
              </p>
              <p className="text-[10.5px] text-slate-500 sm:text-[11px]">How it works</p>
            </div>
          </Link>

          <Link
            to="/feedback"
            className="group flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-2xs transition hover:border-[#8BE024] hover:shadow-sm sm:gap-3 sm:px-4 sm:py-3.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF9E1] text-[#3F8E16] sm:h-10 sm:w-10">
              <MessageSquareHeart className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[13px] font-extrabold text-[#111619] sm:text-sm">
                Feedback
              </p>
              <p className="text-[10.5px] text-slate-500 sm:text-[11px]">Share feedback</p>
            </div>
          </Link>
        </div>

        {/* PRIMARY CHALLENGE DASHBOARD: COMMUNITY ACHIEVEMENTS + LEADERBOARD PREVIEW */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-[#4D9E15]" />
                <h2 className="font-display text-lg font-extrabold text-[#111619]">
                  Community Achievements
                </h2>
              </div>
              <span className="rounded-full bg-[#EEF9E1] px-2.5 py-0.5 text-[11px] font-bold text-[#357A12]">
                {achievements.completedPairsCount} Verified Finals
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#EEF9E1]/80 px-4 py-5 text-center ring-1 ring-[#D7F0BA]/80">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#4D9E15] shadow-2xs">
                  <Scale className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-600">Total Weight Lost</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#111619] tabular-nums">
                  {formatWeight(achievements.totalWeightLostKg, displayUnit, 1)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Completed cohort sum</p>
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#EEF9E1]/80 px-4 py-5 text-center ring-1 ring-[#D7F0BA]/80">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#4D9E15] shadow-2xs">
                  <Flame className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-600">Avg. Body Fat Drop</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#111619] tabular-nums">
                  {achievements.avgBodyFatReductionPts.toFixed(1)}%
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  pts ({achievements.positiveBodyFatReducersCount}/
                  {achievements.completedPairsCount} reduced)
                </p>
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#EEF9E1]/80 px-4 py-5 text-center ring-1 ring-[#D7F0BA]/80">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#4D9E15] shadow-2xs">
                  <Dumbbell className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-600">Avg. Muscle Gain</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#111619] tabular-nums">
                  +{formatWeight(achievements.avgPositiveMuscleGainKg, displayUnit, 1)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {achievements.positiveMuscleGainersCount} gainers · peak +
                  {achievements.topMuscleGainPct.toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
              <span>
                Peak results:{' '}
                <strong className="text-slate-700">
                  {achievements.topBodyFatReductionPct.toFixed(1)}% BF
                </strong>{' '}
                ·{' '}
                <strong className="text-slate-700">
                  {achievements.topWeightLossPct.toFixed(1)}% Weight
                </strong>
              </span>
              <span className="font-mono text-[11px] text-slate-400">Actual Fall 2026 data</span>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Crown className="h-5 w-5 text-[#4D9E15]" />
                <h2 className="font-display text-lg font-extrabold text-[#111619]">
                  Leaderboard Preview
                </h2>
              </div>

              <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setPodiumMode('app')}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                    podiumMode === 'app'
                      ? 'bg-[#3F8E16] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  App Points
                </button>
                <button
                  type="button"
                  onClick={() => setPodiumMode('infographic')}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                    podiumMode === 'infographic'
                      ? 'bg-[#3F8E16] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Infographic
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {leaders.map((leader) => (
                <div
                  key={`${podiumMode}-${leader.publicId}`}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition hover:shadow-xs ${rowTint(
                    leader.rank,
                  )}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <MedalCircle rank={leader.rank} />
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-xs font-bold text-slate-600">
                      {leader.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="break-words font-display text-sm leading-snug font-bold text-[#111619]">
                        {leader.displayName}
                      </p>
                      <p className="whitespace-nowrap text-[11px] text-slate-500">
                        {leader.approvedSubmissionCount} approved
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="font-display text-base font-extrabold text-[#2E7D1B] tabular-nums sm:text-lg">
                      {formatNumber(leader.score, 2)}
                    </span>
                    <span className="ml-1 text-xs font-semibold text-slate-500">
                      {podiumMode === 'app' ? 'pts' : 'score'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
              <span className="text-xs text-slate-500">
                Approved &amp; published standings · Private metrics protected
              </span>
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#357A12] hover:text-[#23540B]"
              >
                Full Leaderboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </div>

        {/* WEEKLY CHECK-IN MOMENTUM */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#111619]">
                Community Check-In Momentum
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {overview.totalSubmissions} verified submissions across baseline, weekly check-ins,
                and final measurements
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#111619]" />
                Baseline
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#65C419]" />
                Weekly
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#9AE62E]" />
                Final
              </span>
            </div>
          </div>

          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={overview.weeklyActivitySeries}
                margin={{ top: 6, right: 8, left: -16, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="weekLabel"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '12px',
                    boxShadow: '0 10px 25px -5px rgba(17, 22, 25, 0.14)',
                    color: '#111619',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: '#111619', fontWeight: 700, marginBottom: '4px' }}
                  itemStyle={{ fontWeight: 600 }}
                />
                <Bar dataKey="baseline" name="Baseline" stackId="a" fill="#111619" />
                <Bar dataKey="weekly" name="Weekly Check-In" stackId="a" fill="#65C419" />
                <Bar
                  dataKey="final"
                  name="Final Submission"
                  stackId="a"
                  fill="#9AE62E"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* EXPLORE ELEFIT PRODUCTS + BRAND LIFESTYLE BANNER (India & International) */}
        <section className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-12">
          {/* Left: Authentic Regional EleFit Products */}
          <div className="lg:col-span-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display text-xl font-extrabold text-[#111619]">
                    Explore EleFit Products
                  </h2>
                  <StoreRegionSelector region={storeRegion} onChange={setStoreRegion} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Authentic gear from{' '}
                  <span className="font-semibold text-slate-700">{activeStore.storeLabel}</span> ·{' '}
                  {activeStore.currencyLabel} pricing
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  to="/products"
                  className="text-xs font-bold text-slate-600 transition hover:text-[#111619]"
                >
                  Browse Catalog
                </Link>
                <a
                  href={activeStore.allProductsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-extrabold text-[#2E7D1B] transition hover:text-[#1E5611]"
                >
                  View All Products
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {featuredProducts.map((product) => (
                <a
                  key={product.id}
                  href={product.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#8BE024] hover:shadow-md"
                >
                  <div>
                    <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl bg-[#F8FAF6] p-3">
                      {product.onSale && (
                        <span className="absolute top-2 left-2 rounded-full bg-[#111619] px-2 py-0.5 text-[10px] font-extrabold text-[#9AE62E]">
                          Sale
                        </span>
                      )}
                      <img
                        src={product.imageUrl}
                        alt={product.officialTitle}
                        loading="lazy"
                        className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
                      />
                    </div>
                    <h3 className="mt-3 font-display text-sm font-extrabold text-[#111619] group-hover:text-[#2E7D1B]">
                      {product.shortTitle}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">
                      {product.tagline}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 pt-2">
                    <div className="min-w-0">
                      <span className="font-display text-sm font-extrabold text-[#2E7D1B] tabular-nums">
                        {product.priceDisplay}
                      </span>
                      {product.compareAtPriceDisplay && (
                        <span className="ml-1.5 text-[11px] text-slate-400 line-through tabular-nums">
                          {product.compareAtPriceDisplay}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EEF9E1] text-[#357A12] transition group-hover:bg-[#9AE62E] group-hover:text-[#111619]">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Right: EleFit Brand Lifestyle Feature Card */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-[#111619] p-6 text-white shadow-lg lg:col-span-4">
            <div
              className="pointer-events-none absolute -top-16 -right-16 h-52 w-52 rounded-full opacity-25 blur-3xl"
              style={{ background: 'radial-gradient(circle, #9AE62E 0%, transparent 70%)' }}
            />
            <div className="relative">
              <EleFitLogo variant="on-dark" size="sm" />
              <h3 className="mt-5 font-display text-xl leading-snug font-extrabold text-white">
                More Than a Challenge
                <span className="block text-[#9AE62E]">It&apos;s a Fitness Lifestyle</span>
              </h3>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                Discover EleFit&apos;s ecosystem of gym equipment, smart body composition scales,
                AI coaching, and a community built for lasting progress.
              </p>
            </div>

            <div className="relative mt-6 flex flex-wrap items-center gap-2.5">
              <Link
                to="/about"
                className="elefit-neon-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold transition"
              >
                Explore EleFit
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href={activeStore.homepageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                {activeStore.label} Store
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

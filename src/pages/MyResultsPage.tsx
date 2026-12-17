import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  Shield,
  TrendingDown,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { challengeDataService } from '../services';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAppSettings } from '../context/AppSettingsContext';
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/StateViews';
import {
  CompletionBadge,
  EligibilityBadge,
  RankBadge,
  ReviewStatusBadge,
} from '../components/ui/Badges';
import {
  convertWeight,
  formatMonthDay,
  formatNumber,
  formatPercent,
  formatShortDate,
  formatSubmissionType,
  formatWeight,
  formatWeightDelta,
} from '../utils/formatters';

export function MyResultsPage() {
  const { session, displayUnit, canAccessAdmin } = useAppSettings();

  const { data, loading, error, reload } = useAsyncData(
    () =>
      session.isAuthenticated && session.authUid
        ? challengeDataService.getParticipantByAuthUid(session.authUid)
        : Promise.resolve(null),
    [session.isAuthenticated, session.authUid],
  );

  if (session.isAuthLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <PageSkeleton />
      </div>
    );
  }

  // Unauthenticated visitor — direct to standard /login page
  if (!session.isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#111619] px-6 py-10 text-center text-white sm:px-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9AE62E]/15 text-[#9AE62E] ring-1 ring-[#9AE62E]/35">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-extrabold sm:text-3xl">
              Sign In to View Your Private Results
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-300">
              Your baseline scans, weekly check-ins, final measurements, and individual score
              breakdown are private and accessible only to your verified EleFit account.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/login"
                className="elefit-neon-btn inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold transition"
              >
                <UserCheck className="h-4 w-4" />
                Sign In
              </Link>
              <Link
                to="/leaderboard"
                className="rounded-full border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                View Public Leaderboard
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 bg-[#F8FAF6] p-6 text-xs text-slate-600 sm:grid-cols-3">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <p className="font-bold text-[#111619]">Owner-Only Access</p>
              <p className="mt-1">
                Firebase Authentication and Firestore Security Rules restrict private records to
                your authenticated account only.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <p className="font-bold text-[#111619]">Protected Scan Images</p>
              <p className="mt-1">
                Original scan image URLs, email addresses, and raw user IDs are never exposed
                publicly.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <p className="font-bold text-[#111619]">Dual Score Transparency</p>
              <p className="mt-1">
                Review both your App Accumulated check-in awards and Infographic Single breakdown.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <PageSkeleton />
      </div>
    );
  }
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }

  // Signed-in account has no enrolled record in this challenge
  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title="No enrolled record found for this account"
          description="Your authenticated EleFit account does not have an enrolled participant record in EleFit Thunder Challenge — Fall 2026."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              {canAccessAdmin && (
                <Link
                  to="/admin"
                  className="elefit-neon-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-extrabold"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Go to Admin Portal
                </Link>
              )}
              <Link
                to="/leaderboard"
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700"
              >
                View Leaderboard
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const chartSeries = data.allSubmissions
    .filter((s) => s.reviewStatus === 'approved')
    .map((s) => ({
      dateLabel: formatMonthDay(s.createdAt),
      weight: convertWeight(s.weightKg, displayUnit),
      muscle: convertWeight(s.muscleMassKg, displayUnit),
      bodyFat: s.bodyFatPct,
    }));

  const comparisonLabel = data.finalSubmission
    ? 'Final Scan'
    : data.latestComparisonSubmission
      ? 'Latest Check-In'
      : 'Final Scan';

  return (
    <div className="pb-10">
      {/* Personal Header Banner */}
      <section className="bg-[#111619] text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9AE62E]/15 px-3 py-1 text-xs font-bold text-[#9AE62E]">
                  <Lock className="h-3.5 w-3.5" />
                  My Private Challenge Record
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs text-slate-300">
                  {data.publicId}
                </span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-extrabold">{data.displayName}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <CompletionBadge
                  hasBaseline={data.hasApprovedBaseline}
                  hasFinal={data.hasApprovedFinal}
                />
                <EligibilityBadge
                  eligibleForPrizes={data.eligibleForPrizes}
                  disqualified={data.disqualified}
                  prizeQualifiedComplete={data.prizeQualifiedComplete}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase text-slate-400">App Points</span>
                  <RankBadge rank={data.appRank} />
                </div>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#9AE62E] tabular-nums">
                  {formatNumber(data.appPointsWithBonus, 2)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.approvedSubmissionCount} approved check-ins
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase text-slate-400">
                    Infographic
                  </span>
                  <RankBadge rank={data.infographicRank} />
                </div>
                <p
                  className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${
                    data.infographicScore === null
                      ? 'text-slate-500'
                      : data.infographicScore < 0
                        ? 'text-rose-400'
                        : 'text-white'
                  }`}
                >
                  {formatNumber(data.infographicScore, 2)}
                </p>
                <p className="text-[11px] text-slate-400">Single composite (×1)</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Baseline vs Final Cards */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Weight */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Weight ({displayUnit.toUpperCase()})
              </p>
              {data.measurementDelta.weightKgDelta !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                    data.measurementDelta.weightKgDelta <= 0
                      ? 'bg-[#EEF9E1] text-[#2E7D1B]'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {data.measurementDelta.weightKgDelta <= 0 ? (
                    <TrendingDown className="h-3 w-3" />
                  ) : (
                    <TrendingUp className="h-3 w-3" />
                  )}
                  {formatWeightDelta(data.measurementDelta.weightKgDelta, displayUnit)}
                </span>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F8FAF6] p-3">
                <p className="text-[11px] font-semibold text-slate-500">Baseline</p>
                <p className="mt-1 font-mono text-lg font-extrabold text-[#111619] tabular-nums">
                  {formatWeight(data.baselineSubmission?.weightKg, displayUnit, 2)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatShortDate(data.baselineSubmission?.createdAt)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FAF6] p-3">
                <p className="text-[11px] font-semibold text-slate-500">{comparisonLabel}</p>
                <p className="mt-1 font-mono text-lg font-extrabold text-[#111619] tabular-nums">
                  {formatWeight(data.latestComparisonSubmission?.weightKg, displayUnit, 2)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.latestComparisonSubmission
                    ? formatShortDate(data.latestComparisonSubmission.createdAt)
                    : 'Pending'}
                </p>
              </div>
            </div>
          </div>

          {/* Body Fat */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Body Fat (%)
              </p>
              {data.measurementDelta.bodyFatPctPointDelta !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                    data.measurementDelta.bodyFatPctPointDelta <= 0
                      ? 'bg-[#EEF9E1] text-[#2E7D1B]'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {data.measurementDelta.bodyFatPctPointDelta <= 0 ? (
                    <TrendingDown className="h-3 w-3" />
                  ) : (
                    <TrendingUp className="h-3 w-3" />
                  )}
                  {data.measurementDelta.bodyFatPctPointDelta > 0 ? '+' : ''}
                  {data.measurementDelta.bodyFatPctPointDelta.toFixed(1)} pts
                </span>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F8FAF6] p-3">
                <p className="text-[11px] font-semibold text-slate-500">Baseline</p>
                <p className="mt-1 font-mono text-lg font-extrabold text-[#111619] tabular-nums">
                  {formatPercent(data.baselineSubmission?.bodyFatPct, { decimals: 1 })}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatShortDate(data.baselineSubmission?.createdAt)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FAF6] p-3">
                <p className="text-[11px] font-semibold text-slate-500">{comparisonLabel}</p>
                <p className="mt-1 font-mono text-lg font-extrabold text-[#111619] tabular-nums">
                  {formatPercent(data.latestComparisonSubmission?.bodyFatPct, { decimals: 1 })}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.latestComparisonSubmission
                    ? formatShortDate(data.latestComparisonSubmission.createdAt)
                    : 'Pending'}
                </p>
              </div>
            </div>
          </div>

          {/* Muscle Mass */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Muscle Mass ({displayUnit.toUpperCase()})
              </p>
              {data.measurementDelta.muscleMassKgDelta !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                    data.measurementDelta.muscleMassKgDelta >= 0
                      ? 'bg-[#EEF9E1] text-[#2E7D1B]'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {data.measurementDelta.muscleMassKgDelta >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {formatWeightDelta(data.measurementDelta.muscleMassKgDelta, displayUnit)}
                </span>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F8FAF6] p-3">
                <p className="text-[11px] font-semibold text-slate-500">Baseline</p>
                <p className="mt-1 font-mono text-lg font-extrabold text-[#111619] tabular-nums">
                  {formatWeight(data.baselineSubmission?.muscleMassKg, displayUnit, 2)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatShortDate(data.baselineSubmission?.createdAt)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FAF6] p-3">
                <p className="text-[11px] font-semibold text-slate-500">{comparisonLabel}</p>
                <p className="mt-1 font-mono text-lg font-extrabold text-[#111619] tabular-nums">
                  {formatWeight(data.latestComparisonSubmission?.muscleMassKg, displayUnit, 2)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.latestComparisonSubmission
                    ? formatShortDate(data.latestComparisonSubmission.createdAt)
                    : 'Pending'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {!data.hasApprovedFinal && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              <strong>Final Submission Pending:</strong> Your approved baseline is on file, and your
              final measurement has not yet been approved.
            </p>
          </div>
        )}

        {/* Personal Progress Chart */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h2 className="font-display text-base font-extrabold text-[#111619]">
            My Body-Composition Trend
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Approved measurements normalized to {displayUnit.toUpperCase()} and Body Fat %
          </p>

          <div className="mt-4">
            {chartSeries.length < 2 ? (
              <EmptyState
                title="One measurement logged so far"
                description="Your personal trend curve will appear automatically once a second approved check-in or final scan is recorded."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartSeries} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      yAxisId="mass"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      domain={['auto', 'auto']}
                      unit={` ${displayUnit}`}
                    />
                    <YAxis
                      yAxisId="bf"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#3F8E16' }}
                      domain={['auto', 'auto']}
                      unit="%"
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
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      yAxisId="mass"
                      type="monotone"
                      dataKey="weight"
                      name={`Weight (${displayUnit})`}
                      stroke="#111619"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                    <Line
                      yAxisId="mass"
                      type="monotone"
                      dataKey="muscle"
                      name={`Muscle (${displayUnit})`}
                      stroke="#0EA5E9"
                      strokeWidth={2.2}
                      dot={{ r: 3.5 }}
                    />
                    <Line
                      yAxisId="bf"
                      type="monotone"
                      dataKey="bodyFat"
                      name="Body Fat (%)"
                      stroke="#65C419"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* Personal Score Breakdown */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs lg:col-span-7">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="font-display text-base font-extrabold text-[#111619]">
                App Accumulated Points Replay
              </h2>
              <p className="text-xs text-slate-500">
                Points earned across approved check-ins beyond your best-so-far benchmark
              </p>
            </div>
            {data.checkinAwards.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No scoring events yet"
                  description="Points accumulate once a weekly check-in or final scan improves on your baseline."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-[#F8FAF6] text-[10px] font-bold uppercase text-slate-500">
                      <th className="py-2.5 pl-6">Date &amp; Type</th>
                      <th className="px-3 py-2.5 text-right">BF %</th>
                      <th className="px-3 py-2.5 text-right">Wt %</th>
                      <th className="px-3 py-2.5 text-right">Muscle %</th>
                      <th className="py-2.5 pr-6 text-right">Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {data.checkinAwards.map((aw) => (
                      <tr key={aw.sequence}>
                        <td className="py-2.5 pl-6 font-sans text-slate-700">
                          {formatShortDate(aw.date)}{' '}
                          <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                            {formatSubmissionType(aw.type)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-[#2E7D1B]">
                          {aw.bodyFatImpPct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {aw.weightImpPct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {aw.muscleImpPct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 pr-6 text-right font-bold text-[#111619]">
                          +{aw.pointsEarned.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="font-display text-base font-extrabold text-[#111619]">
              Infographic Single Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Baseline → final composite (50% BF · 30% Wt · 20% Muscle)
            </p>
            {data.infographicScore === null || !data.infographicPercents ? (
              <div className="mt-4">
                <EmptyState
                  title="Awaiting comparison scan"
                  description="Available once a post-baseline measurement is approved."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="rounded-2xl bg-[#111619] p-4 text-white">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Infographic Score
                  </p>
                  <p
                    className={`mt-1 font-display text-3xl font-extrabold tabular-nums ${
                      data.infographicScore < 0 ? 'text-rose-400' : 'text-[#9AE62E]'
                    }`}
                  >
                    {formatNumber(data.infographicScore, 2)}
                  </p>
                </div>
                {[
                  { label: 'Body Fat (50%)', val: data.infographicPercents.bodyFat },
                  { label: 'Weight Loss (30%)', val: data.infographicPercents.weight },
                  { label: 'Muscle Gain (20%)', val: data.infographicPercents.muscle },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-2xl bg-[#F8FAF6] px-4 py-3 text-xs"
                  >
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        item.val > 0
                          ? 'text-[#2E7D1B]'
                          : item.val < 0
                            ? 'text-rose-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {formatPercent(item.val, { showSign: true })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* My Submissions Log */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="font-display text-base font-extrabold text-[#111619]">
              My Submissions &amp; Verification Status
            </h2>
            <p className="text-xs text-slate-500">
              All submissions on file · Original scan image URLs remain protected in private storage
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-[#F8FAF6] text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 pl-6">Date</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Weight</th>
                  <th className="px-3 py-3 text-right">Body Fat</th>
                  <th className="px-3 py-3 text-right">Muscle</th>
                  <th className="px-3 py-3">Source</th>
                  <th className="py-3 pr-6">Scan Proof</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.allSubmissions.map((sub) => (
                  <tr key={sub.submissionKey} className="hover:bg-[#FAFDF7]">
                    <td className="py-3 pl-6 font-semibold text-slate-800 tabular-nums">
                      {formatShortDate(sub.createdAt)}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-700">
                      {formatSubmissionType(sub.type)}
                    </td>
                    <td className="px-3 py-3">
                      <ReviewStatusBadge status={sub.reviewStatus} />
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-[#111619] tabular-nums">
                      {formatWeight(sub.weightKg, displayUnit, 2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-[#2E7D1B] tabular-nums">
                      {formatPercent(sub.bodyFatPct, { decimals: 1 })}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-[#111619] tabular-nums">
                      {formatWeight(sub.muscleMassKg, displayUnit, 2)}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {sub.normalizedSource}{' '}
                      <span className="text-[10px] text-slate-400">
                        ({sub.reportedUnit.toUpperCase()})
                      </span>
                    </td>
                    <td className="py-3 pr-6">
                      {sub.privateScanPhotoCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF9E1] px-2.5 py-0.5 text-[11px] font-semibold text-[#2E7D1B]">
                          <Camera className="h-3 w-3" />
                          {sub.privateScanPhotoCount} private photo
                          <CheckCircle2 className="h-3 w-3" />
                        </span>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

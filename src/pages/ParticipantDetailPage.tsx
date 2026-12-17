import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  TrendingDown,
  TrendingUp,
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
import {
  EmptyState,
  ErrorState,
  PageSkeleton,
  PrivacyRestrictedState,
} from '../components/ui/StateViews';
import { SectionCard } from '../components/ui/SectionCard';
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

export function ParticipantDetailPage() {
  const { publicId } = useParams<{ publicId: string }>();
  const { displayUnit, canAccessAdmin, session } = useAppSettings();

  const { data, loading, error, reload } = useAsyncData(
    () =>
      canAccessAdmin && publicId
        ? challengeDataService.getParticipantByPublicId(publicId)
        : Promise.resolve(null),
    [canAccessAdmin, publicId],
  );

  if (session.isAuthLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <PageSkeleton />
      </div>
    );
  }

  if (!canAccessAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <PrivacyRestrictedState
          title="Administrator Authorization Required"
          description="Participant inspection pages under /admin are restricted to verified EleFit administrators via Firebase Authentication custom claims and Firestore Security Rules."
          showSignInLink={!session.isAuthenticated}
        />
      </div>
    );
  }

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Admin Portal
        </Link>
        <EmptyState
          title="Participant record not found"
          description="The requested roster ID does not match any enrolled participant in this challenge snapshot."
        />
      </div>
    );
  }

  const canViewPrivate = canAccessAdmin;

  const chartSeries = data.allSubmissions
    .filter((s) => s.reviewStatus === 'approved')
    .map((s) => ({
      dateLabel: formatMonthDay(s.createdAt),
      typeLabel: formatSubmissionType(s.type),
      weight: convertWeight(s.weightKg, displayUnit),
      muscle: convertWeight(s.muscleMassKg, displayUnit),
      bodyFat: s.bodyFatPct,
    }));

  const comparisonLabel = data.finalSubmission
    ? 'Final Measurement'
    : data.latestComparisonSubmission
      ? 'Latest Weekly Check-In'
      : 'Final Measurement';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Admin Portal
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          <Lock className="h-3.5 w-3.5 text-emerald-600" />
          Private measurements &amp; scan media protected · Zero PII exposed
        </span>
      </div>

      {/* Participant Hero Header */}
      <div className="rounded-3xl bg-[#111417] p-6 text-white shadow-lg sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 font-display text-lg font-extrabold text-[#34D399] ring-1 ring-emerald-400/30">
              {data.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {data.displayName}
                </h2>
                <span className="rounded-lg bg-white/10 px-2 py-0.5 font-mono text-xs text-slate-300">
                  {data.publicId}
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#34D399]">
                  {data.status}
                </span>
              </div>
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
                <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-xs text-slate-300">
                  {data.approvedSubmissionCount} approved submissions ({data.weeklyCheckInCount}{' '}
                  weekly check-ins)
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:w-auto">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  App Points
                </span>
                <RankBadge rank={data.appRank} />
              </div>
              <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
                {formatNumber(data.appPointsWithBonus, 2)}
              </p>
              <p className="text-[11px] text-slate-400">
                Bonus: +{formatNumber(data.bonusPoints, 1)} pts
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Infographic
                </span>
                <RankBadge rank={data.infographicRank} />
              </div>
              <p
                className={`mt-1.5 font-mono text-2xl font-extrabold tabular-nums ${
                  data.infographicScore === null
                    ? 'text-slate-500'
                    : data.infographicScore < 0
                      ? 'text-rose-400'
                      : 'text-[#34D399]'
                }`}
              >
                {formatNumber(data.infographicScore, 2)}
              </p>
              <p className="text-[11px] text-slate-400">
                {data.infographicScore === null ? 'Awaiting post-baseline scan' : 'Single scoring (×1)'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Private Measurements RBAC Gate */}
      {!canViewPrivate ? (
        <PrivacyRestrictedState
          title="Administrator Authorization Required"
          description="Individual participant records under /admin are restricted to verified EleFit administrators via Firebase Authentication custom claims and Firestore Security Rules."
          showSignInLink={!session.isAuthenticated}
        />
      ) : (
        <>
          {/* Baseline vs Final Measurement Delta Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Weight */}
            <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Weight ({displayUnit.toUpperCase()})
                </p>
                {data.measurementDelta.weightKgDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      data.measurementDelta.weightKgDelta <= 0
                        ? 'bg-emerald-50 text-emerald-700'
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
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Baseline</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatWeight(data.baselineSubmission?.weightKg, displayUnit, 2)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatShortDate(data.baselineSubmission?.createdAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">{comparisonLabel}</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatWeight(data.latestComparisonSubmission?.weightKg, displayUnit, 2)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {data.latestComparisonSubmission
                      ? formatShortDate(data.latestComparisonSubmission.createdAt)
                      : 'Pending submission'}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500 tabular-nums">
                Raw change:{' '}
                <strong className="text-slate-700">
                  {formatPercent(data.measurementDelta.weightPctDelta, { showSign: true })}
                </strong>
              </p>
            </div>

            {/* Body Fat */}
            <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Body Fat (%)
                </p>
                {data.measurementDelta.bodyFatPctPointDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      data.measurementDelta.bodyFatPctPointDelta <= 0
                        ? 'bg-emerald-50 text-emerald-700'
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
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Baseline</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatPercent(data.baselineSubmission?.bodyFatPct, { decimals: 1 })}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatShortDate(data.baselineSubmission?.createdAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">{comparisonLabel}</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatPercent(data.latestComparisonSubmission?.bodyFatPct, { decimals: 1 })}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {data.latestComparisonSubmission
                      ? formatShortDate(data.latestComparisonSubmission.createdAt)
                      : 'Pending submission'}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500 tabular-nums">
                Relative change:{' '}
                <strong className="text-slate-700">
                  {formatPercent(data.measurementDelta.bodyFatRelPctDelta, { showSign: true })}
                </strong>
              </p>
            </div>

            {/* Muscle Mass */}
            <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Muscle Mass ({displayUnit.toUpperCase()})
                </p>
                {data.measurementDelta.muscleMassKgDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      data.measurementDelta.muscleMassKgDelta >= 0
                        ? 'bg-emerald-50 text-emerald-700'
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
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">Baseline</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatWeight(data.baselineSubmission?.muscleMassKg, displayUnit, 2)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatShortDate(data.baselineSubmission?.createdAt)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">{comparisonLabel}</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatWeight(data.latestComparisonSubmission?.muscleMassKg, displayUnit, 2)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {data.latestComparisonSubmission
                      ? formatShortDate(data.latestComparisonSubmission.createdAt)
                      : 'Pending submission'}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500 tabular-nums">
                Relative change:{' '}
                <strong className="text-slate-700">
                  {formatPercent(data.measurementDelta.musclePctDelta, { showSign: true })}
                </strong>
              </p>
            </div>
          </div>

          {!data.hasApprovedFinal && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-xs text-amber-900">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <strong>Pending Formal Final Submission:</strong> This participant has an approved
                baseline measurement
                {data.weeklyCheckIns.length > 0
                  ? ` and ${data.weeklyCheckIns.length} approved weekly check-in(s)`
                  : ''}
                , but has not yet submitted an approved final measurement.
              </p>
            </div>
          )}

          {/* Individual Measurement Trend Chart */}
          <SectionCard
            title="Body Composition Progression"
            subtitle={`Chronological approved check-ins displayed in normalized ${displayUnit.toUpperCase()} and Body Fat %`}
          >
            {chartSeries.length < 2 ? (
              <EmptyState
                title="Single measurement recorded so far"
                description="At least two approved submissions (e.g., baseline plus a weekly check-in or final scan) are required to plot a progression curve."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartSeries} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="dateLabel"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="mass"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      domain={['auto', 'auto']}
                      unit={` ${displayUnit}`}
                    />
                    <YAxis
                      yAxisId="bf"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#16A34A' }}
                      axisLine={false}
                      tickLine={false}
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
                      stroke="#111417"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#111417' }}
                    />
                    <Line
                      yAxisId="mass"
                      type="monotone"
                      dataKey="muscle"
                      name={`Muscle Mass (${displayUnit})`}
                      stroke="#0EA5E9"
                      strokeWidth={2.2}
                      dot={{ r: 3.5, fill: '#0EA5E9' }}
                    />
                    <Line
                      yAxisId="bf"
                      type="monotone"
                      dataKey="bodyFat"
                      name="Body Fat (%)"
                      stroke="#16A34A"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#16A34A' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </SectionCard>

          {/* Dual Score Breakdown */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* App Accumulated Replay */}
            <SectionCard
              title="App Accumulated Points Breakdown"
              subtitle="Personal-best high-water-mark replay across approved check-ins (×10 scale)"
              className="xl:col-span-7"
              noPadding
            >
              <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] text-slate-500">Accumulated Pts</p>
                    <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {formatNumber(data.appPoints, 2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Body Fat Imp.</p>
                    <p className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      {formatPercent(data.displayPercents?.bodyFat, { showSign: true })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Weight Imp.</p>
                    <p className="font-mono text-sm font-semibold text-slate-800 tabular-nums">
                      {formatPercent(data.displayPercents?.weight, { showSign: true })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Muscle Imp.</p>
                    <p className="font-mono text-sm font-semibold text-slate-800 tabular-nums">
                      {formatPercent(data.displayPercents?.muscle, { showSign: true })}
                    </p>
                  </div>
                </div>
              </div>

              {data.checkinAwards.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No post-baseline scoring events"
                    description="Points accumulate once an approved weekly check-in or final measurement surpasses the baseline."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-white text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-2.5 pr-3 pl-6">#</th>
                        <th className="px-3 py-2.5">Date &amp; Type</th>
                        <th className="px-3 py-2.5 text-right">BF Imp %</th>
                        <th className="px-3 py-2.5 text-right">Wt Imp %</th>
                        <th className="px-3 py-2.5 text-right">Muscle Imp %</th>
                        <th className="py-2.5 pr-6 pl-3 text-right">Points Earned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.checkinAwards.map((award) => (
                        <tr key={award.sequence} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-3 pl-6 font-mono text-slate-400">
                            {award.sequence}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="font-medium text-slate-800">
                              {formatShortDate(award.date)}
                            </span>
                            <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                              {formatSubmissionType(award.type)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                            {formatPercent(award.bodyFatImpPct)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {formatPercent(award.weightImpPct)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {formatPercent(award.muscleImpPct)}
                          </td>
                          <td className="py-2.5 pr-6 pl-3 text-right font-mono font-bold tabular-nums text-slate-900">
                            +{formatNumber(award.pointsEarned, 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>

            {/* Infographic Single Scoring Breakdown */}
            <SectionCard
              title="Infographic Single Scoring"
              subtitle="Direct baseline → final composite (×1 scale, negative values retained)"
              className="xl:col-span-5"
            >
              {data.infographicScore === null || !data.infographicPercents ? (
                <EmptyState
                  title="Infographic score not yet available"
                  description="Requires a post-baseline measurement to compute baseline-to-final composite score."
                />
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#111417] p-5 text-white">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Exported Infographic Score
                    </p>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span
                        className={`font-mono text-3xl font-extrabold tabular-nums ${
                          data.infographicScore < 0 ? 'text-rose-400' : 'text-[#34D399]'
                        }`}
                      >
                        {formatNumber(data.infographicScore, 2)}
                      </span>
                      <span className="text-xs text-slate-400">
                        Rank #{data.infographicRank ?? '—'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      {
                        label: 'Body Fat Reduction (50% weight)',
                        pct: data.infographicPercents.bodyFat,
                        weight: 0.5,
                      },
                      {
                        label: 'Weight Loss (30% weight)',
                        pct: data.infographicPercents.weight,
                        weight: 0.3,
                      },
                      {
                        label: 'Muscle Mass Gain (20% weight)',
                        pct: data.infographicPercents.muscle,
                        weight: 0.2,
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs"
                      >
                        <span className="font-medium text-slate-700">{row.label}</span>
                        <div className="text-right font-mono tabular-nums">
                          <span
                            className={`font-bold ${
                              row.pct > 0
                                ? 'text-emerald-700'
                                : row.pct < 0
                                  ? 'text-rose-600'
                                  : 'text-slate-600'
                            }`}
                          >
                            {formatPercent(row.pct, { showSign: true })}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-400">
                            → {(row.pct * row.weight).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </SectionCard>
          </div>

          {/* All Submissions & Weekly Check-ins Log */}
          <SectionCard
            title="Submissions & Weekly Check-Ins Log"
            subtitle="All recorded submissions in chronological order · Private scan image URLs are never exposed"
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-3 pl-6">Date</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3">Review Status</th>
                    <th className="px-3 py-3 text-right">Weight ({displayUnit})</th>
                    <th className="px-3 py-3 text-right">Body Fat %</th>
                    <th className="px-3 py-3 text-right">Muscle ({displayUnit})</th>
                    <th className="px-3 py-3">Source &amp; Unit</th>
                    <th className="py-3 pr-6 pl-3">Scan Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.allSubmissions.map((sub) => (
                    <tr key={sub.submissionKey} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-3 pl-6 font-medium text-slate-800 tabular-nums">
                        {formatShortDate(sub.createdAt)}
                        {sub.resubmitCount > 0 && (
                          <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                            Resubmitted ×{sub.resubmitCount}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-800">
                        {formatSubmissionType(sub.type)}
                      </td>
                      <td className="px-3 py-3">
                        <ReviewStatusBadge status={sub.reviewStatus} />
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatWeight(sub.weightKg, displayUnit, 2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatPercent(sub.bodyFatPct, { decimals: 1 })}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatWeight(sub.muscleMassKg, displayUnit, 2)}
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        <p className="font-medium text-slate-800">{sub.normalizedSource}</p>
                        <p className="text-[11px] text-slate-400">
                          Reported in {sub.reportedUnit.toUpperCase()}
                        </p>
                        {session.role === 'admin' && sub.adminReviewNotes && (
                          <p className="mt-1 inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                            <FileText className="h-3 w-3 text-slate-500" />
                            Admin note: {sub.adminReviewNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-6 pl-3">
                        {sub.privateScanPhotoCount > 0 ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                            <Camera className="h-3 w-3 text-emerald-600" />
                            {sub.privateScanPhotoCount} private photo
                            {sub.privateScanPhotoCount > 1 ? 's' : ''}
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          </span>
                        ) : (
                          <span className="text-slate-400">No photo attached</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}

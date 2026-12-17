import { useMemo, useState } from 'react';
import { Info, Lock, RotateCcw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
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
import { ReviewStatusBadge } from '../components/ui/Badges';
import { convertWeight, formatShortDate } from '../utils/formatters';

const SERIES_COLORS = ['#16A34A', '#111417', '#0EA5E9', '#F59E0B', '#8B5CF6'];
const STATUS_COLORS: Record<string, string> = {
  approved: '#16A34A',
  pending: '#D97706',
  rejected: '#DC2626',
  needsRevision: '#EA580C',
  needsClarification: '#F59E0B',
};

function getTypeSortOrder(type: string): number {
  if (type === 'baseline') return 0;
  if (type === 'weeklyCheckIn') return 1;
  if (type === 'finalSubmission') return 2;
  return 3;
}

function getShortTypeTag(type: string): string {
  if (type === 'baseline') return 'Base';
  if (type === 'finalSubmission') return 'Final';
  if (type === 'weeklyCheckIn') return 'Check-In';
  return type;
}

function getFullTypeTag(type: string): string {
  if (type === 'baseline') return 'Baseline';
  if (type === 'finalSubmission') return 'Final';
  if (type === 'weeklyCheckIn') return 'Weekly Check-In';
  return type;
}

export function AnalyticsPage() {
  const { displayUnit, canAccessAdmin, session } = useAppSettings();
  const { data, loading, error, reload } = useAsyncData(
    () => challengeDataService.getAnalyticsData(),
    [session.isAuthenticated, session.role],
  );
  const [progressTrack, setProgressTrack] = useState<'app' | 'infographic'>('app');
  const [selectedAthleteIds, setSelectedAthleteIds] = useState<string[] | null>(null);

  const defaultAthleteIds = useMemo(() => {
    if (!data) return [];
    // participantTimelines already contains only non-parked participants with >= 2 verified approved scans,
    // sorted by official rank — select up to the top 5 by default.
    return data.participantTimelines.slice(0, 5).map((t) => t.publicId);
  }, [data]);

  const activeAthletes = useMemo(() => {
    if (!data) return [];
    const availableIds = new Set(data.participantTimelines.map((t) => t.publicId));
    const validCustom =
      selectedAthleteIds?.filter((id) => availableIds.has(id)) ?? [];
    const chosen = validCustom.length > 0 ? validCustom : defaultAthleteIds;
    return data.participantTimelines.filter((t) => chosen.includes(t.publicId));
  }, [data, selectedAthleteIds, defaultAthleteIds]);

  const toggleAthlete = (publicId: string) => {
    if (!data) return;
    const current = activeAthletes.map((a) => a.publicId);
    if (current.includes(publicId)) {
      if (current.length === 1) return;
      setSelectedAthleteIds(current.filter((id) => id !== publicId));
    } else if (current.length < 5) {
      setSelectedAthleteIds([...current, publicId]);
    }
  };

  // Build unified chronological table for Weight / Body Fat / Muscle trend charts.
  // Preserves exact approved measurement dates without inventing or interpolating values.
  // When any selected participant has two verified measurements on the same calendar day
  // (e.g., Baseline and Final uploaded on the same day), split that date by submission type
  // so both real measurements remain chronologically ordered without overwriting each other.
  const unifiedTrendRows = useMemo(() => {
    // Detect calendar days where a single athlete has multiple verified points
    const splitDays = new Set<string>();
    for (const athlete of activeAthletes) {
      const seenDays = new Set<string>();
      for (const pt of athlete.points) {
        const isoDay = pt.date.slice(0, 10);
        if (seenDays.has(isoDay)) {
          splitDays.add(isoDay);
        } else {
          seenDays.add(isoDay);
        }
      }
    }

    const byBucket = new Map<
      string,
      {
        sortKey: string;
        dateLabel: string;
        tooltipDate: string;
        weight: Record<string, number | null>;
        bodyFat: Record<string, number | null>;
        muscle: Record<string, number | null>;
      }
    >();

    let weightPointCount = 0;
    let bodyFatPointCount = 0;
    let musclePointCount = 0;

    for (const athlete of activeAthletes) {
      const sortedPts = [...athlete.points].sort(
        (a, b) => a.date.localeCompare(b.date) || getTypeSortOrder(a.type) - getTypeSortOrder(b.type),
      );
      for (const pt of sortedPts) {
        const isoDay = pt.date.slice(0, 10);
        const isSplitDay = splitDays.has(isoDay);
        const typeOrder = getTypeSortOrder(pt.type);
        const bucketKey = isSplitDay ? `${isoDay}::${typeOrder}::${pt.type}` : `${isoDay}::day`;
        const dateLabel = isSplitDay ? `${pt.dateLabel} (${getShortTypeTag(pt.type)})` : pt.dateLabel;
        const tooltipDate = isSplitDay
          ? `${formatShortDate(pt.date)} · ${getFullTypeTag(pt.type)}`
          : formatShortDate(pt.date);

        const existing = byBucket.get(bucketKey) ?? {
          sortKey: isSplitDay ? `${isoDay}T0${typeOrder}` : `${isoDay}T05`,
          dateLabel,
          tooltipDate,
          weight: {},
          bodyFat: {},
          muscle: {},
        };

        const convertedWeight = convertWeight(pt.weightKg, displayUnit);
        const convertedMuscle = convertWeight(pt.muscleMassKg, displayUnit);

        if (convertedWeight !== null) {
          existing.weight[athlete.displayName] = convertedWeight;
          weightPointCount += 1;
        }
        if (pt.bodyFatPct !== null) {
          existing.bodyFat[athlete.displayName] = pt.bodyFatPct;
          bodyFatPointCount += 1;
        }
        if (convertedMuscle !== null) {
          existing.muscle[athlete.displayName] = convertedMuscle;
          musclePointCount += 1;
        }

        byBucket.set(bucketKey, existing);
      }
    }

    const sorted = Array.from(byBucket.values()).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey),
    );

    return {
      weightRows: sorted.map((r) => ({
        dateLabel: r.dateLabel,
        tooltipDate: r.tooltipDate,
        ...r.weight,
      })),
      bodyFatRows: sorted.map((r) => ({
        dateLabel: r.dateLabel,
        tooltipDate: r.tooltipDate,
        ...r.bodyFat,
      })),
      muscleRows: sorted.map((r) => ({
        dateLabel: r.dateLabel,
        tooltipDate: r.tooltipDate,
        ...r.muscle,
      })),
      hasWeightData: weightPointCount > 0,
      hasBodyFatData: bodyFatPointCount > 0,
      hasMuscleData: musclePointCount > 0,
    };
  }, [activeAthletes, displayUnit]);

  if (loading) return <PageSkeleton />;
  if (error || !data) {
    return <ErrorState message={error ?? 'Unable to load analytics.'} onRetry={reload} />;
  }

  const progressChartData = data.progressComparison.map((item) => ({
    name: item.displayName,
    bodyFat: progressTrack === 'app' ? item.appBodyFatPct : item.infoBodyFatPct ?? 0,
    weight: progressTrack === 'app' ? item.appWeightPct : item.infoWeightPct ?? 0,
    muscle: progressTrack === 'app' ? item.appMusclePct : item.infoMusclePct ?? 0,
  }));

  const deltaChartData = data.cohortMetricDeltas.map((d) => ({
    name: d.displayName,
    weightDelta: convertWeight(d.weightDeltaKg, displayUnit) ?? 0,
    bodyFatDelta: d.bodyFatDeltaPts ?? 0,
    muscleDelta: convertWeight(d.muscleDeltaKg, displayUnit) ?? 0,
  }));

  return (
    <div className="space-y-6">
      {/* 1. Participant Progress Comparison */}
      <SectionCard
        title="Participant Progress Comparison (%)"
        subtitle={
          progressTrack === 'app'
            ? 'Peak accumulated improvement percentages across scored participants (App Display %)'
            : 'Direct baseline-to-final percentage changes retaining negatives (Infographic Single Scoring)'
        }
        action={
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setProgressTrack('app')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                progressTrack === 'app'
                  ? 'bg-[#111417] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              App Display %
            </button>
            <button
              type="button"
              onClick={() => setProgressTrack('infographic')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                progressTrack === 'infographic'
                  ? 'bg-[#111417] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Infographic %
            </button>
          </div>
        }
      >
        <div className="h-88 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={progressChartData} margin={{ top: 10, right: 16, left: -8, bottom: 28 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10.5, fill: '#475569' }}
                angle={-24}
                textAnchor="end"
                height={70}
                interval={0}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                unit="%"
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine y={0} stroke="#94A3B8" />
              <Tooltip
                formatter={(val: number) => `${val.toFixed(2)}%`}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  boxShadow: '0 10px 25px -5px rgba(17, 22, 25, 0.14)',
                  color: '#111619',
                  fontSize: '12px',
                }}
                labelStyle={{ color: '#111619', fontWeight: 700 }}
                itemStyle={{ fontWeight: 600 }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="bodyFat" name="Body Fat % (50%)" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="weight" name="Weight % (30%)" fill="#111417" radius={[4, 4, 0, 0]} />
              <Bar dataKey="muscle" name="Muscle % (20%)" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      {/* Private Measurement Trends Section */}
      {!canAccessAdmin ? (
        <PrivacyRestrictedState
          title="Individual Body-Measurement Trend Charts Require Admin Scope"
          description="Raw individual weight, body-fat, and muscle-mass trajectories are classified as private health measurements. Switch to Admin Preview to inspect cohort measurement trajectories, while public percentage progress and submission analytics remain visible."
        />
      ) : (
        <div className="space-y-6">
          {/* Athlete Selector Bar */}
          <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Verified Measurement Trajectory Selector (Pick 1–5 Participants)
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Chronological approved baseline &amp; final measurements normalized to{' '}
                  {displayUnit.toUpperCase()} and Body Fat % — unapproved and pending-clarification
                  records excluded
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selectedAthleteIds !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedAthleteIds(null)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Top 5
                  </button>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  <Lock className="h-3 w-3 text-emerald-600" />
                  Private Measurement Layer
                </span>
              </div>
            </div>

            {data.participantTimelines.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="Insufficient verified measurement history"
                  description="At least two approved measurements per participant are required to plot trend lines. Unapproved or clarification-pending submissions are excluded."
                />
              </div>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  {data.participantTimelines.map((t) => {
                    const idx = activeAthletes.findIndex((a) => a.publicId === t.publicId);
                    const selected = idx !== -1;
                    const atLimit = !selected && activeAthletes.length >= 5;
                    return (
                      <button
                        key={t.publicId}
                        type="button"
                        onClick={() => toggleAthlete(t.publicId)}
                        disabled={atLimit}
                        title={
                          atLimit
                            ? 'Deselect one participant before selecting another (max 5)'
                            : `Toggle ${t.displayName} (${t.submissionCount} verified scans)`
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'bg-[#111417] text-white shadow-2xs'
                            : atLimit
                              ? 'cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-400 opacity-60'
                              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {selected && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                          />
                        )}
                        <span>{t.displayName}</span>
                        <span className="font-mono text-[10px] opacity-65">
                          ({t.submissionCount})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {data.trendCoverage && (
                  <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>
                      Showing <strong>{data.trendCoverage.eligibleCount}</strong> participants with
                      ≥2 verified measurements (baseline → final).{' '}
                      {data.trendCoverage.insufficientHistoryCount > 0 && (
                        <>
                          <strong>{data.trendCoverage.insufficientHistoryCount}</strong>{' '}
                          participant(s) have baseline only (insufficient history for trends).{' '}
                        </>
                      )}
                      {data.trendCoverage.pendingClarificationCount > 0 && (
                        <>
                          <strong>{data.trendCoverage.pendingClarificationCount}</strong>{' '}
                          participant(s) are pending clarification and excluded.
                        </>
                      )}
                    </span>
                  </p>
                )}
              </>
            )}
          </div>

          {/* 2. Weight Trends & 3. Body Fat Trends */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              title={`Weight Trends (${displayUnit.toUpperCase()})`}
              subtitle="Verified chronological weight trajectory (actual approved scans, no interpolation)"
            >
              {!unifiedTrendRows.hasWeightData ? (
                <EmptyState
                  title="No verified weight trend data"
                  description="Select at least one participant with verified baseline and final weight scans."
                />
              ) : (
                <div className="h-76 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={unifiedTrendRows.weightRows}
                      margin={{ top: 10, right: 18, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="dateLabel"
                        tick={{ fontSize: 10.5, fill: '#64748B' }}
                        tickMargin={6}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        domain={['dataMin - 2', 'dataMax + 2']}
                        tickFormatter={(v: number) => `${Math.round(v)} ${displayUnit}`}
                        width={62}
                      />
                      <Tooltip
                        formatter={(val: number, name: string) => [
                          `${Number(val).toFixed(2)} ${displayUnit}`,
                          name,
                        ]}
                        labelFormatter={(_label, payload) =>
                          payload?.[0]?.payload?.tooltipDate ?? String(_label)
                        }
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
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                      {activeAthletes.map((a, idx) => (
                        <Line
                          key={a.publicId}
                          type="linear"
                          dataKey={a.displayName}
                          stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                          strokeWidth={2.4}
                          connectNulls
                          dot={{
                            r: 4.5,
                            strokeWidth: 2,
                            fill: '#FFFFFF',
                            stroke: SERIES_COLORS[idx % SERIES_COLORS.length],
                          }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Body Fat Trends (%)"
              subtitle="Verified chronological body fat percentage trajectory (actual approved scans)"
            >
              {!unifiedTrendRows.hasBodyFatData ? (
                <EmptyState
                  title="No verified body fat trend data"
                  description="Select at least one participant with verified baseline and final body fat scans."
                />
              ) : (
                <div className="h-76 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={unifiedTrendRows.bodyFatRows}
                      margin={{ top: 10, right: 18, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="dateLabel"
                        tick={{ fontSize: 10.5, fill: '#64748B' }}
                        tickMargin={6}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        domain={['dataMin - 1', 'dataMax + 1']}
                        tickFormatter={(v: number) => `${Number(v).toFixed(0)}%`}
                        width={48}
                      />
                      <Tooltip
                        formatter={(val: number, name: string) => [
                          `${Number(val).toFixed(1)}%`,
                          name,
                        ]}
                        labelFormatter={(_label, payload) =>
                          payload?.[0]?.payload?.tooltipDate ?? String(_label)
                        }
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
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                      {activeAthletes.map((a, idx) => (
                        <Line
                          key={a.publicId}
                          type="linear"
                          dataKey={a.displayName}
                          stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                          strokeWidth={2.4}
                          connectNulls
                          dot={{
                            r: 4.5,
                            strokeWidth: 2,
                            fill: '#FFFFFF',
                            stroke: SERIES_COLORS[idx % SERIES_COLORS.length],
                          }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>
          </div>

          {/* 4. Muscle Mass Trends + Baseline-vs-Final Net Change */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              title={`Muscle Mass Trends (${displayUnit.toUpperCase()})`}
              subtitle="Verified comparable lean muscle mass (normalized SMM/MM per official scoring)"
            >
              {!unifiedTrendRows.hasMuscleData ? (
                <EmptyState
                  title="No verified muscle mass trend data"
                  description="Select at least one participant with verified baseline and final muscle mass scans."
                />
              ) : (
                <div className="h-76 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={unifiedTrendRows.muscleRows}
                      margin={{ top: 10, right: 18, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="dateLabel"
                        tick={{ fontSize: 10.5, fill: '#64748B' }}
                        tickMargin={6}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        domain={['dataMin - 1', 'dataMax + 1']}
                        tickFormatter={(v: number) => `${Math.round(v)} ${displayUnit}`}
                        width={62}
                      />
                      <Tooltip
                        formatter={(val: number, name: string) => [
                          `${Number(val).toFixed(2)} ${displayUnit}`,
                          name,
                        ]}
                        labelFormatter={(_label, payload) =>
                          payload?.[0]?.payload?.tooltipDate ?? String(_label)
                        }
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
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                      {activeAthletes.map((a, idx) => (
                        <Line
                          key={a.publicId}
                          type="linear"
                          dataKey={a.displayName}
                          stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                          strokeWidth={2.4}
                          connectNulls
                          dot={{
                            r: 4.5,
                            strokeWidth: 2,
                            fill: '#FFFFFF',
                            stroke: SERIES_COLORS[idx % SERIES_COLORS.length],
                          }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title={`Net Baseline → Final Change (${displayUnit.toUpperCase()} & BF pts)`}
              subtitle="Absolute body fat percentage-point and weight change across verified baseline → final participants"
            >
              <div className="h-76 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={deltaChartData}
                    margin={{ top: 8, right: 16, left: -8, bottom: 26 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#475569' }}
                      angle={-24}
                      textAnchor="end"
                      height={70}
                      interval={0}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <ReferenceLine y={0} stroke="#94A3B8" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px -5px rgba(17, 22, 25, 0.14)',
                        color: '#111619',
                        fontSize: '12px',
                      }}
                      labelStyle={{ color: '#111619', fontWeight: 700 }}
                      itemStyle={{ fontWeight: 600 }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar
                      dataKey="bodyFatDelta"
                      name="Body Fat Δ (pts)"
                      fill="#16A34A"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="weightDelta"
                      name={`Weight Δ (${displayUnit})`}
                      fill="#111417"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>
        </div>
      )}

      {/* 5. Submission Distribution & 6. Verification Status */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <SectionCard
          title="Submission Distribution by Source & Type"
          subtitle={`All ${data.verificationAudit.totalSubmissions} submissions normalized across capture devices and reported measurement units`}
          className="xl:col-span-7"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.submissionBySource}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="source"
                  width={165}
                  tick={{ fontSize: 11, fill: '#334155' }}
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
                  labelStyle={{ color: '#111619', fontWeight: 700 }}
                  itemStyle={{ color: '#111619', fontWeight: 600 }}
                />
                <Bar dataKey="count" name="Submissions" fill="#16A34A" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-5">
            {data.submissionByType.map((item) => (
              <div key={item.type} className="rounded-xl bg-slate-50 p-3 text-center">
                <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {item.count}
                </p>
                <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
              </div>
            ))}
            {data.submissionByUnit.map((u) => (
              <div key={u.unit} className="rounded-xl bg-emerald-50/60 p-3 text-center">
                <p className="font-mono text-lg font-bold text-emerald-800 tabular-nums">
                  {u.count}
                </p>
                <p className="text-[11px] font-medium text-emerald-700">Reported in {u.unit}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Verification Status & Audit"
          subtitle="Explicit breakdown of approved vs non-approved submission review statuses"
          className="xl:col-span-5"
        >
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="h-44 w-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.verificationStatus}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={74}
                  >
                    {data.verificationStatus.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] ?? '#64748B'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '10px',
                      boxShadow: '0 10px 25px -5px rgba(17, 22, 25, 0.14)',
                      color: '#111619',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: '#111619', fontWeight: 700 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2.5">
              {data.verificationStatus.map((st) => (
                <div
                  key={st.status}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2"
                >
                  <ReviewStatusBadge status={st.status} />
                  <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                    {st.count} ({st.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-slate-500">Scan Photo Coverage</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {data.verificationAudit.withScanPhotoCount} / {data.verificationAudit.totalSubmissions}
              </p>
              <p className="text-[11px] text-emerald-700">
                {data.verificationAudit.scanCoveragePct}% with private photo proof
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-slate-500">Review Revisions</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {data.verificationAudit.resubmittedCount}
              </p>
              <p className="text-[11px] text-slate-500">
                {data.verificationAudit.withAdminNotesCount} with admin review notes
              </p>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

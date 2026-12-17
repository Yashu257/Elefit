import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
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
  ErrorState,
  PageSkeleton,
  PrivacyRestrictedState,
} from '../components/ui/StateViews';
import { SectionCard } from '../components/ui/SectionCard';
import { ReviewStatusBadge } from '../components/ui/Badges';
import { convertWeight } from '../utils/formatters';

const SERIES_COLORS = ['#16A34A', '#111417', '#0EA5E9', '#F59E0B', '#8B5CF6'];
const STATUS_COLORS: Record<string, string> = {
  approved: '#16A34A',
  pending: '#D97706',
  rejected: '#DC2626',
  needsRevision: '#EA580C',
};

export function AnalyticsPage() {
  const { data, loading, error, reload } = useAsyncData(() =>
    challengeDataService.getAnalyticsData(),
  );
  const { displayUnit, canAccessAdmin } = useAppSettings();
  const [progressTrack, setProgressTrack] = useState<'app' | 'infographic'>('app');
  const [selectedAthleteIds, setSelectedAthleteIds] = useState<string[] | null>(null);

  const activeAthletes = useMemo(() => {
    if (!data) return [];
    const defaultIds = data.participantTimelines
      .filter((t) => t.submissionCount >= 3)
      .slice(0, 5)
      .map((t) => t.publicId);
    const chosen = selectedAthleteIds ?? defaultIds;
    return data.participantTimelines.filter((t) => chosen.includes(t.publicId));
  }, [data, selectedAthleteIds]);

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

  // Build unified chronological table for Weight / Body Fat / Muscle trend charts
  const unifiedTrendRows = useMemo(() => {
    const byDate = new Map<
      string,
      {
        isoDay: string;
        dateLabel: string;
        weight: Record<string, number | null>;
        bodyFat: Record<string, number | null>;
        muscle: Record<string, number | null>;
      }
    >();

    for (const athlete of activeAthletes) {
      for (const pt of athlete.points) {
        const isoDay = pt.date.slice(0, 10);
        const existing = byDate.get(isoDay) ?? {
          isoDay,
          dateLabel: pt.dateLabel,
          weight: {},
          bodyFat: {},
          muscle: {},
        };
        existing.weight[athlete.displayName] = convertWeight(pt.weightKg, displayUnit);
        existing.bodyFat[athlete.displayName] = pt.bodyFatPct;
        existing.muscle[athlete.displayName] = convertWeight(pt.muscleMassKg, displayUnit);
        byDate.set(isoDay, existing);
      }
    }

    const sorted = Array.from(byDate.values()).sort((a, b) => a.isoDay.localeCompare(b.isoDay));
    return {
      weightRows: sorted.map((r) => ({ dateLabel: r.dateLabel, ...r.weight })),
      bodyFatRows: sorted.map((r) => ({ dateLabel: r.dateLabel, ...r.bodyFat })),
      muscleRows: sorted.map((r) => ({ dateLabel: r.dateLabel, ...r.muscle })),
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
                  Multi-Check-In Trajectory Selector (Pick up to 5 Athletes)
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Displaying normalized {displayUnit.toUpperCase()} across chronological approved
                  submissions
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                <Lock className="h-3 w-3 text-emerald-600" />
                Private Measurement Layer
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {data.participantTimelines.map((t) => {
                const idx = activeAthletes.findIndex((a) => a.publicId === t.publicId);
                const selected = idx !== -1;
                return (
                  <button
                    key={t.publicId}
                    type="button"
                    onClick={() => toggleAthlete(t.publicId)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? 'bg-[#111417] text-white shadow-2xs'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {selected && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                      />
                    )}
                    {t.displayName}
                    <span className="font-mono text-[10px] opacity-65">({t.submissionCount})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Weight Trends & 3. Body Fat Trends */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              title={`Weight Trends (${displayUnit.toUpperCase()})`}
              subtitle="Chronological weight trajectories across selected participants"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={unifiedTrendRows.weightRows}
                    margin={{ top: 8, right: 16, left: -4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      domain={['auto', 'auto']}
                      unit={` ${displayUnit}`}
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
                      itemStyle={{ fontWeight: 600 }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {activeAthletes.map((a, idx) => (
                      <Line
                        key={a.publicId}
                        type="monotone"
                        dataKey={a.displayName}
                        stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        strokeWidth={2.2}
                        connectNulls
                        dot={{ r: 3.5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard
              title="Body Fat Trends (%)"
              subtitle="Body fat percentage trajectories across selected participants"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={unifiedTrendRows.bodyFatRows}
                    margin={{ top: 8, right: 16, left: -4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B' }}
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
                      labelStyle={{ color: '#111619', fontWeight: 700 }}
                      itemStyle={{ fontWeight: 600 }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {activeAthletes.map((a, idx) => (
                      <Line
                        key={a.publicId}
                        type="monotone"
                        dataKey={a.displayName}
                        stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        strokeWidth={2.2}
                        connectNulls
                        dot={{ r: 3.5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          {/* 4. Muscle Mass Trends + Baseline-vs-Final Net Change */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              title={`Muscle Mass Trends (${displayUnit.toUpperCase()})`}
              subtitle="Lean muscle mass trajectories across selected participants"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={unifiedTrendRows.muscleRows}
                    margin={{ top: 8, right: 16, left: -4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      domain={['auto', 'auto']}
                      unit={` ${displayUnit}`}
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
                      itemStyle={{ fontWeight: 600 }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {activeAthletes.map((a, idx) => (
                      <Line
                        key={a.publicId}
                        type="monotone"
                        dataKey={a.displayName}
                        stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        strokeWidth={2.2}
                        connectNulls
                        dot={{ r: 3.5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard
              title={`Net Baseline → Final Change (${displayUnit.toUpperCase()} & BF pts)`}
              subtitle="Absolute body fat percentage-point change across all participants with post-baseline data"
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={deltaChartData}
                    margin={{ top: 8, right: 16, left: -8, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#475569' }}
                      angle={-22}
                      textAnchor="end"
                      height={52}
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
                    backgroundColor: '#111417',
                    border: '1px solid #272D35',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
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

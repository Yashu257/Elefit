import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Calendar,
  Download,
  EyeOff,
  FileText,
  Filter,
  MessageSquareHeart,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeFeedbackAnalytics,
  DEFAULT_CHALLENGE_ID,
  type ChartCountDatum,
  type FeedbackDashboardAnalytics,
  type FeedbackFilterOptions,
  type NormalizedFeedbackRecord,
} from '../../data/feedbackSurveyConfig';
import { feedbackService } from '../../services';
import { exportFeedbackPdfReport } from '../../utils/feedbackPdfExport';
import { StatCard } from '../ui/StatCard';
import { SectionCard } from '../ui/SectionCard';
import { EmptyState, ErrorState } from '../ui/StateViews';
import { formatShortDate } from '../../utils/formatters';

const COMPLETION_COLORS = ['#3F8E16', '#F59E0B', '#64748B'];

function HorizontalCountChart({
  title,
  subtitle,
  data,
  emptyTitle,
  emptyDescription,
  barColor = '#3F8E16',
}: {
  title: string;
  subtitle: string;
  data: ChartCountDatum[];
  emptyTitle: string;
  emptyDescription: string;
  barColor?: string;
}) {
  const hasAnyCount = data.some((d) => d.count > 0);
  const chartHeight = Math.max(220, data.length * 34);

  return (
    <SectionCard title={title} subtitle={subtitle}>
      {!hasAnyCount ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={175}
                tick={{ fontSize: 11, fill: '#334155' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(val: number, _name, props) => {
                  const pct = props?.payload?.pct ?? 0;
                  return [`${val} selection${val === 1 ? '' : 's'} (${pct}% of respondents)`, 'Count'];
                }}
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
              <Bar dataKey="count" name="Selections" fill={barColor} radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </SectionCard>
  );
}

export function AdminFeedbackDashboard({
  allRecords,
  canExportCsv,
  challengeOptions,
  loadError,
}: {
  allRecords: NormalizedFeedbackRecord[];
  canExportCsv: boolean;
  challengeOptions: Array<{ id: string; label: string }>;
  loadError?: string | null;
}) {
  const [challengeFilter, setChallengeFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const storageMode = useMemo(() => feedbackService.getStorageModeInfo(), []);

  const filters: FeedbackFilterOptions = useMemo(
    () => ({
      challengeId: challengeFilter,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    }),
    [challengeFilter, startDate, endDate],
  );

  const analytics: FeedbackDashboardAnalytics = useMemo(
    () => computeFeedbackAnalytics(allRecords, filters),
    [allRecords, filters],
  );

  const availableChallenges = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of challengeOptions) {
      map.set(c.id, c.label);
    }
    for (const r of allRecords) {
      if (!map.has(r.challengeId)) {
        map.set(
          r.challengeId,
          r.challengeId === DEFAULT_CHALLENGE_ID
            ? 'Thunder Challenge — Fall 2026'
            : r.challengeId,
        );
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [challengeOptions, allRecords]);

  const hasActiveFilters = challengeFilter !== 'all' || Boolean(startDate) || Boolean(endDate);

  const clearFilters = () => {
    setChallengeFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const [exportingFormat, setExportingFormat] = useState<'csv' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (!canExportCsv || analytics.records.length === 0 || exportingFormat) return;
    setExportError(null);
    setExportingFormat(format);
    try {
      if (format === 'pdf') {
        const challengeLabel =
          challengeFilter === 'all'
            ? 'All Challenges'
            : availableChallenges.find((c) => c.id === challengeFilter)?.label;
        exportFeedbackPdfReport({
          analytics,
          filters,
          challengeLabel,
        });
        return;
      }

      const { blob, filename } = await feedbackService.downloadAdminExport(
        'csv',
        filters,
        analytics.records,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      // Defer revoking the object URL so the browser download stream completes cleanly
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : `Unable to export ${format.toUpperCase()}.`);
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Storage Mode & Privacy Status Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5 text-xs">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3F8E16]" />
          <div>
            <p className="font-bold text-[#111619]">
              Feedback Analytics Source: {storageMode.label}
            </p>
            <p className="mt-0.5 text-slate-500">
              Admin-only view · Anonymous submissions contain zero UID, email, or profile identity ·{' '}
              {analytics.v2ResponsesCount} v2 + {analytics.legacyResponsesCount} legacy record(s)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/feedback"
            className="rounded-full border border-slate-200 bg-[#F8FAF6] px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#65C419] hover:bg-white"
          >
            Open Feedback Form →
          </Link>
          {canExportCsv && (
            <>
              <button
                type="button"
                onClick={() => void handleExport('csv')}
                disabled={analytics.records.length === 0 || exportingFormat !== null}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111619] px-4 py-1.5 text-xs font-bold text-[#9AE62E] transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingFormat === 'csv'
                  ? 'Exporting CSV...'
                  : `Export CSV (${analytics.records.length})`}
              </button>
              <button
                type="button"
                onClick={() => void handleExport('pdf')}
                disabled={analytics.records.length === 0 || exportingFormat !== null}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#111619] transition hover:border-[#111619] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <FileText className="h-3.5 w-3.5" />
                {exportingFormat === 'pdf'
                  ? 'Exporting PDF...'
                  : `Export PDF (${analytics.records.length})`}
              </button>
            </>
          )}
        </div>
      </div>

      {exportError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700" role="alert">
          {exportError}
        </p>
      )}

      {/* Filters Bar (Challenge + Date Range) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:px-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1.5 self-center text-xs font-bold text-slate-700">
            <Filter className="h-3.5 w-3.5 text-[#3F8E16]" />
            Filters:
          </div>

          <label className="flex flex-col text-[11px] font-semibold text-slate-500">
            Challenge
            <select
              value={challengeFilter}
              onChange={(e) => setChallengeFilter(e.target.value)}
              aria-label="Filter by challenge"
              className="mt-1 rounded-xl border border-slate-200 bg-[#F8FAF6] px-3 py-1.5 text-xs font-semibold text-[#111619] focus:border-[#65C419] focus:bg-white focus:outline-none"
            >
              <option value="all">All Challenges</option>
              {availableChallenges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> From Date
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Filter from submission date"
              className="mt-1 rounded-xl border border-slate-200 bg-[#F8FAF6] px-3 py-1.5 text-xs font-semibold text-[#111619] focus:border-[#65C419] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="flex flex-col text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> To Date
            </span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="Filter to submission date"
              className="mt-1 rounded-xl border border-slate-200 bg-[#F8FAF6] px-3 py-1.5 text-xs font-semibold text-[#111619] focus:border-[#65C419] focus:bg-white focus:outline-none"
            />
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 5 Summary Cards — Every average & percentage displays exact n denominator */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Responses"
          value={analytics.totalResponses}
          sublabel={`${analytics.anonymousCount} anonymous · ${analytics.totalResponses - analytics.anonymousCount} identified`}
          icon={MessageSquareHeart}
          accent="charcoal"
        />
        <StatCard
          label="Avg Challenge Rating"
          value={
            analytics.avgChallengeRating !== null ? `${analytics.avgChallengeRating} / 5` : '—'
          }
          sublabel={`Based on n = ${analytics.challengeRatingCount} valid rating${analytics.challengeRatingCount === 1 ? '' : 's'}`}
          icon={Star}
          accent="emerald"
        />
        <StatCard
          label="Avg App Rating"
          value={analytics.avgAppRating !== null ? `${analytics.avgAppRating} / 5` : '—'}
          sublabel={`n = ${analytics.appRatingCount} app user${analytics.appRatingCount === 1 ? '' : 's'} (${analytics.appNonUserCount} did not use)`}
          icon={Smartphone}
          accent="emerald"
        />
        <StatCard
          label="Next Challenge Interest"
          value={
            analytics.nextChallengeInterestedPct !== null
              ? `${analytics.nextChallengeInterestedPct}%`
              : '—'
          }
          sublabel={`${analytics.nextChallengeInterestedCount} of n = ${analytics.nextChallengeInterestDenominator} (Yes + Interested)`}
          icon={Sparkles}
          accent="emerald"
        />
        <StatCard
          label="Recommend EleFit"
          value={
            analytics.wouldRecommendDefinitelyPct !== null
              ? `${analytics.wouldRecommendDefinitelyPct}%`
              : '—'
          }
          sublabel={`${analytics.wouldRecommendDefinitelyCount} of n = ${analytics.wouldRecommendDenominator} Definitely (${analytics.wouldRecommendMaybeCount} Maybe)`}
          icon={Award}
          accent="slate"
        />
      </div>

      {/* Empty State or Firestore Load Error */}
      {loadError ? (
        <ErrorState message={loadError} />
      ) : analytics.totalResponses === 0 ? (
        <SectionCard
          title="No Feedback Responses Available"
          subtitle={
            hasActiveFilters
              ? 'No feedback records match the selected challenge or date filters.'
              : 'No participant feedback has been recorded in this environment yet.'
          }
        >
          <EmptyState
            title={hasActiveFilters ? 'No matching feedback responses' : 'No feedback collected yet'}
            description={
              hasActiveFilters
                ? 'Adjust or clear your challenge/date filters to view collected responses.'
                : 'Once participants submit the 13-question survey on /feedback, summary metrics, all 6 charts, and the response table will populate automatically.'
            }
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-full bg-[#111619] px-5 py-2 text-xs font-bold text-[#9AE62E]"
                >
                  Clear Filters
                </button>
              ) : (
                <Link
                  to="/feedback"
                  className="elefit-neon-btn inline-flex rounded-full px-5 py-2 text-xs font-extrabold"
                >
                  Open Feedback Survey
                </Link>
              )
            }
          />
        </SectionCard>
      ) : (
        <>
          {/* ALL 6 REQUIRED CHARTS */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Chart 1: Challenge Completion Status */}
            <SectionCard
              title="1. Challenge Completion Status"
              subtitle={`Single-choice distribution across n = ${analytics.completionStatusDenominator} response${analytics.completionStatusDenominator === 1 ? '' : 's'}`}
            >
              {analytics.completionStatusDenominator === 0 ? (
                <EmptyState
                  title="No completion status responses"
                  description="Completion status data is collected in survey version fall2026_v2."
                />
              ) : (
                <div className="flex flex-col items-center gap-4 sm:flex-row">
                  <div className="h-52 w-52 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.completionStatusChart}
                          dataKey="count"
                          nameKey="label"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={2}
                        >
                          {analytics.completionStatusChart.map((entry, idx) => (
                            <Cell
                              key={entry.label}
                              fill={COMPLETION_COLORS[idx % COMPLETION_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: number, name: string, props) => [
                            `${val} (${props?.payload?.pct ?? 0}%)`,
                            name,
                          ]}
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #E2E8F0',
                            borderRadius: '12px',
                            boxShadow: '0 10px 25px -5px rgba(17, 22, 25, 0.14)',
                            color: '#111619',
                            fontSize: '12px',
                          }}
                          itemStyle={{ color: '#111619', fontWeight: 700 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-full flex-1 space-y-2">
                    {analytics.completionStatusChart.map((item, idx) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAF6] px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: COMPLETION_COLORS[idx % COMPLETION_COLORS.length],
                            }}
                          />
                          <span className="font-semibold text-[#111619]">{item.label}</span>
                        </div>
                        <span className="shrink-0 font-mono font-bold text-slate-800 tabular-nums">
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </SectionCard>

            {/* Chart 2: Reasons Participants Could Not Finish */}
            <HorizontalCountChart
              title="2. Reasons Participants Could Not Finish"
              subtitle={`Multi-choice option counts across n = ${analytics.completionBarriersRespondents} non-completing respondent${analytics.completionBarriersRespondents === 1 ? '' : 's'}`}
              data={analytics.completionBarriersChart}
              emptyTitle="No completion barriers reported"
              emptyDescription="Appears when participants who could not complete select one or more barriers in Q3."
              barColor="#F59E0B"
            />

            {/* Chart 3: Most Enjoyed Challenge Features */}
            <HorizontalCountChart
              title="3. Most Enjoyed Challenge Features"
              subtitle={`Multi-choice option counts across n = ${analytics.challengeHighlightsRespondents} respondent${analytics.challengeHighlightsRespondents === 1 ? '' : 's'}`}
              data={analytics.challengeHighlightsChart}
              emptyTitle="No challenge highlights selected"
              emptyDescription="Counts each selected Q4 option independently."
              barColor="#3F8E16"
            />

            {/* Chart 4: Most Requested App Improvements */}
            <HorizontalCountChart
              title="4. Most Requested App Improvements"
              subtitle={`Multi-choice option counts across n = ${analytics.improvementAreasRespondents} respondent${analytics.improvementAreasRespondents === 1 ? '' : 's'}`}
              data={analytics.improvementAreasChart}
              emptyTitle="No app improvement areas selected"
              emptyDescription="Counts each selected Q6 improvement option independently."
              barColor="#111619"
            />

            {/* Chart 5: Preferred New Year Challenge Formats */}
            <HorizontalCountChart
              title="5. Preferred New Year Challenge Formats"
              subtitle={`Multi-choice option counts across n = ${analytics.preferredChallengeTypesRespondents} interested respondent${analytics.preferredChallengeTypesRespondents === 1 ? '' : 's'}`}
              data={analytics.preferredChallengeTypesChart}
              emptyTitle="No New Year challenge formats selected"
              emptyDescription="Collected in Q9 when respondents express interest in New Year 2027."
              barColor="#0EA5E9"
            />

            {/* Chart 6: Most Requested Support Features */}
            <HorizontalCountChart
              title="6. Most Requested Support Features"
              subtitle={`Multi-choice option counts across n = ${analytics.preferredSupportRespondents} respondent${analytics.preferredSupportRespondents === 1 ? '' : 's'}`}
              data={analytics.preferredSupportChart}
              emptyTitle="No support features selected"
              emptyDescription="Counts each selected Q10 support option independently."
              barColor="#65C419"
            />
          </div>

          {/* RESPONSE TABLE */}
          <SectionCard
            title={`Feedback Responses (${analytics.records.length})`}
            subtitle="Anonymous responses show zero identifying metadata · Testimonial contact consent is not publication permission"
            noPadding
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-[#F8FAF6] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pr-3 pl-6">Submitted By</th>
                    <th className="px-3 py-3.5">Submission Date</th>
                    <th className="px-3 py-3.5 text-center">Challenge</th>
                    <th className="px-3 py-3.5 text-center">App</th>
                    <th className="px-3 py-3.5">Completion Status</th>
                    <th className="px-3 py-3.5">New Year 2027</th>
                    <th className="px-3 py-3.5">Written Feedback</th>
                    <th className="py-3.5 pr-6 pl-3">Testimonial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 align-top">
                  {analytics.records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#FAFDF7]">
                      <td className="py-3.5 pr-3 pl-6">
                        {rec.isAnonymous ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                            <EyeOff className="h-3 w-3" />
                            Anonymous
                          </span>
                        ) : rec.submitterName || rec.submitterEmail ? (
                          <div className="min-w-[160px]">
                            <p className="font-bold text-[#111619]">
                              {rec.submitterName ?? 'Profile unavailable'}
                            </p>
                            {rec.submitterEmail && (
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {rec.submitterEmail}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                            Profile unavailable
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <p className="font-semibold text-[#111619]">
                          {formatShortDate(rec.createdAt)}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {rec.isAnonymous ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              <EyeOff className="h-2.5 w-2.5" />
                              Anonymous
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF9E1] px-2 py-0.5 text-[10px] font-bold text-[#2E7D1B]">
                              <UserCheck className="h-2.5 w-2.5" />
                              Identified
                            </span>
                          )}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                            {rec.surveyVersion}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-center whitespace-nowrap">
                        {rec.challengeRating !== null ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF9E1] px-2.5 py-1 font-mono font-bold text-[#2E7D1B]">
                            <Star className="h-3 w-3 fill-[#65C419] text-[#3F8E16]" />
                            {rec.challengeRating}/5
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-center whitespace-nowrap">
                        {rec.didNotUseApp ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                            Did not use app
                          </span>
                        ) : rec.appRating !== null ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-mono font-bold text-[#111619]">
                            <Star className="h-3 w-3 fill-[#8CE619] text-[#3F8E16]" />
                            {rec.appRating}/5
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="max-w-[200px] px-3 py-3.5">
                        <p className="font-semibold text-[#111619]">
                          {rec.completionStatus ?? '—'}
                        </p>
                        {rec.completionBarriers.length > 0 && (
                          <p className="mt-1 text-[11px] leading-snug text-amber-800">
                            Barriers: {rec.completionBarriers.join(', ')}
                          </p>
                        )}
                      </td>

                      <td className="max-w-[180px] px-3 py-3.5">
                        <p className="font-semibold text-[#111619]">
                          {rec.nextChallengeInterest ?? '—'}
                        </p>
                        {rec.wouldRecommend && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Recommend: <strong>{rec.wouldRecommend}</strong>
                          </p>
                        )}
                      </td>

                      <td className="max-w-[280px] px-3 py-3.5 space-y-1.5">
                        {rec.personalAchievement && (
                          <p className="leading-relaxed text-slate-700">
                            <span className="font-bold text-[#2E7D1B]">Achievement:</span>{' '}
                            {rec.personalAchievement}
                          </p>
                        )}
                        {rec.writtenFeedback && (
                          <p className="leading-relaxed text-[#111619]">
                            <span className="font-bold text-slate-600">Improve:</span>{' '}
                            {rec.writtenFeedback}
                          </p>
                        )}
                        {rec.legacySuggestions && (
                          <p className="leading-relaxed text-slate-600">
                            <span className="font-bold">Legacy Suggestion:</span>{' '}
                            {rec.legacySuggestions}
                          </p>
                        )}
                        {!rec.personalAchievement &&
                          !rec.writtenFeedback &&
                          !rec.legacySuggestions && <span className="text-slate-400">No text notes</span>}
                      </td>

                      <td className="py-3.5 pr-6 pl-3 whitespace-nowrap">
                        {rec.isAnonymous ? (
                          <span className="text-[11px] text-slate-400">N/A (Anonymous)</span>
                        ) : rec.testimonialConsent ? (
                          <span
                            title="Contact consent only — separate explicit written permission is required before publishing any testimonial."
                            className="inline-flex rounded-full bg-[#EEF9E1] px-2.5 py-1 text-[11px] font-bold text-[#2E7D1B]"
                          >
                            Contact OK
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                            No
                          </span>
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

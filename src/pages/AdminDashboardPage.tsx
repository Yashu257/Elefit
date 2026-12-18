import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  Database,
  FileWarning,
  Globe,
  Lock,
  MessageSquareHeart,
  Search,
  Shield,
  ShieldCheck,
  Star,
  XCircle,
} from 'lucide-react';
import { challengeDataService, feedbackService } from '../services';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAppSettings } from '../context/AppSettingsContext';
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/StateViews';
import { StatCard } from '../components/ui/StatCard';
import { SectionCard } from '../components/ui/SectionCard';
import {
  CompletionBadge,
  EligibilityBadge,
  ReviewStatusBadge,
} from '../components/ui/Badges';
import { AnalyticsPage } from './AnalyticsPage';
import { formatChallengeStatus, formatShortDate, formatSubmissionType } from '../utils/formatters';

type AdminTab = 'verification' | 'analytics' | 'feedback' | 'publishing';
type MatrixFilter = 'all' | 'complete' | 'pendingFinal' | 'disqualified' | 'ineligible';

export function AdminDashboardPage() {
  const { canAccessAdmin, session } = useAppSettings();
  const [activeTab, setActiveTab] = useState<AdminTab>('verification');
  const [matrixFilter, setMatrixFilter] = useState<MatrixFilter>('all');
  const [matrixSearch, setMatrixSearch] = useState('');

  const { data, loading, error, reload } = useAsyncData(
    async () => {
      const [adminOverview, feedbackAnalytics, publishedMeta, registry] = await Promise.all([
        challengeDataService.getAdminOverview(),
        feedbackService.getFeedbackAnalytics('thunder-fall-2026'),
        challengeDataService.getPublishedLeaderboardMeta(),
        challengeDataService.getChallengeRegistry(),
      ]);
      return { adminOverview, feedbackAnalytics, publishedMeta, registry };
    },
    [activeTab, session.isAuthenticated, session.role],
  );

  const filteredMatrix = useMemo(() => {
    if (!data) return [];
    const q = matrixSearch.trim().toLowerCase();
    return data.adminOverview.allParticipants.filter((p) => {
      if (q) {
        const matchesDisplay = p.displayName.toLowerCase().includes(q);
        const matchesPrimary = p.rawName.toLowerCase().includes(q);
        const matchesAlias = p.alias?.toLowerCase().includes(q) ?? false;
        const matchesId = p.publicId.toLowerCase().includes(q);
        if (!matchesDisplay && !matchesPrimary && !matchesAlias && !matchesId) {
          return false;
        }
      }
      if (matrixFilter === 'complete') return p.hasApprovedBaseline && p.hasApprovedFinal;
      if (matrixFilter === 'pendingFinal') return !p.hasApprovedFinal;
      if (matrixFilter === 'disqualified') return p.disqualified;
      if (matrixFilter === 'ineligible') return !p.eligibleForPrizes || p.disqualified;
      return true;
    });
  }, [data, matrixFilter, matrixSearch]);

  if (session.isAuthLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <PageSkeleton />
      </div>
    );
  }

  // Strict Admin Gate — verified Firebase Auth admin custom claim required
  if (!canAccessAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#111619] px-6 py-10 text-center text-white">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9AE62E]/15 text-[#9AE62E] ring-1 ring-[#9AE62E]/35">
              <Shield className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-extrabold">
              Administrator Access Required
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
              {session.isAuthenticated
                ? 'Your authenticated account does not have administrator authorization. Admin dashboards are restricted to verified EleFit administrators.'
                : 'Sign in with an authorized EleFit administrator account to access verification queues, feedback analytics, and challenge governance.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {!session.isAuthenticated ? (
                <Link
                  to="/login"
                  className="elefit-neon-btn rounded-full px-6 py-3 text-sm font-extrabold"
                >
                  Sign In
                </Link>
              ) : (
                <Link
                  to="/my-results"
                  className="elefit-neon-btn rounded-full px-6 py-3 text-sm font-extrabold"
                >
                  Go to My Results
                </Link>
              )}
              <Link
                to="/"
                className="rounded-full border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Return to Challenge Portal
              </Link>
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
  if (error || !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState message={error ?? 'Unable to load admin portal.'} onRetry={reload} />
      </div>
    );
  }

  const { adminOverview, feedbackAnalytics, publishedMeta, registry } = data;
  const { kpis } = adminOverview;

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof ShieldCheck }> = [
    { id: 'verification', label: 'Verification & Prizes', icon: ShieldCheck },
    { id: 'analytics', label: 'Cohort Analytics', icon: BarChart3 },
    { id: 'feedback', label: `Feedback Analytics (${feedbackAnalytics.totalResponses})`, icon: MessageSquareHeart },
    { id: 'publishing', label: 'Published Results & Hub', icon: Globe },
  ];

  return (
    <div className="pb-12">
      {/* Separate Restricted Admin Header */}
      <section className="border-b border-white/10 bg-[#111619] text-white">
        <div className="mx-auto max-w-6xl px-4 pt-8 pb-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9AE62E]/15 px-3 py-1 text-xs font-bold text-[#9AE62E]">
                  <Lock className="h-3.5 w-3.5" />
                  Admin-Only Operations Console
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                  {adminOverview.challenge.dataSourceMode === 'firestore'
                    ? 'Live Cloud Firestore (Read-Only)'
                    : 'Snapshot Fallback (Firestore Rules Restricted)'}
                </span>
              </div>
              <h1 className="mt-2.5 font-display text-2xl font-extrabold sm:text-3xl">
                EleFit Challenge Administration
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Verification compliance, prize qualification, feedback analytics, and published
                results governance. Production Firebase is untouched.
              </p>
            </div>
          </div>

          {/* Admin Sub-Navigation Tabs */}
          <div className="mt-6 flex flex-wrap gap-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                    activeTab === t.id
                      ? 'bg-[#9AE62E] text-[#111619]'
                      : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* TAB 1: VERIFICATION, PRIZES & COMPLIANCE */}
        {activeTab === 'verification' && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Pending Final Submission"
                value={kpis.pendingFinalCount}
                sublabel={`${kpis.bothApprovedCount} of ${kpis.totalParticipants} completed both`}
                badge="Follow-up"
                icon={Clock}
                accent="amber"
              />
              <StatCard
                label="Baseline & Final Approved"
                value={kpis.bothApprovedCount}
                sublabel={`${kpis.missingBaselineCount} missing baseline`}
                badge={`${Math.round((kpis.bothApprovedCount / kpis.totalParticipants) * 100)}% verified`}
                icon={CheckCircle2}
                accent="emerald"
              />
              <StatCard
                label="Disqualified"
                value={kpis.disqualifiedCount}
                sublabel={`${kpis.prizeIneligibleFlagCount} ineligible on enrollment`}
                badge="Zero violations"
                icon={XCircle}
                accent="slate"
              />
              <StatCard
                label="Prize Qualified (Complete)"
                value={`${kpis.prizeQualifiedCompleteCount} / ${kpis.prizeEligibleFlagCount}`}
                sublabel={`${kpis.prizeEligibleFlagCount} enrolled eligible · ${kpis.prizeQualifiedCompleteCount} scan-complete`}
                badge="Verified"
                icon={Award}
                accent="charcoal"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <SectionCard
                title={`Pending Final Submission Queue (${adminOverview.pendingFinalParticipants.length})`}
                subtitle="Participants with approved baseline awaiting formal final scan"
                className="xl:col-span-7"
                noPadding
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-[#F8FAF6] text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 pl-6">Participant</th>
                        <th className="px-3 py-3 text-center">Approved</th>
                        <th className="px-3 py-3">Last Activity</th>
                        <th className="px-3 py-3">Status Note</th>
                        <th className="py-3 pr-6 text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminOverview.pendingFinalParticipants.map((p) => (
                        <tr key={p.publicId} className="hover:bg-[#FAFDF7]">
                          <td className="py-3 pl-6">
                            <p className="font-bold text-[#111619]">{p.displayName}</p>
                            <p className="font-mono text-[11px] text-slate-400">{p.publicId}</p>
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-slate-800">
                            {p.approvedSubmissionCount}
                          </td>
                          <td className="px-3 py-3 text-slate-600 tabular-nums">
                            {formatShortDate(p.lastSubmissionAt)}
                          </td>
                          <td className="px-3 py-3">
                            {p.weeklyCheckInCount > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                <AlertCircle className="h-3 w-3" />
                                {p.weeklyCheckInCount} check-ins, no formal final
                              </span>
                            ) : (
                              <span className="text-slate-400">Baseline only</span>
                            )}
                          </td>
                          <td className="py-3 pr-6 text-right">
                            <Link
                              to={`/admin/participants/${p.publicId}`}
                              className="inline-flex items-center gap-1 font-bold text-[#2E7D1B] hover:underline"
                            >
                              Inspect
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>

              <SectionCard
                title="Submission Review Statistics & Audit"
                subtitle={`${kpis.approvedSubmissions} approved / ${kpis.totalSubmissions} total · ${kpis.resubmittedSubmissions} resubmitted`}
                className="xl:col-span-5"
              >
                <div className="flex flex-wrap gap-2">
                  {adminOverview.reviewStatusBreakdown.map((st) => (
                    <div
                      key={st.status}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAF6] px-3 py-1.5 text-xs"
                    >
                      <ReviewStatusBadge status={st.status} />
                      <span className="font-mono font-bold text-[#111619]">
                        {st.count} ({st.pct}%)
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Resubmissions &amp; Admin Review Notes ({adminOverview.reviewAuditItems.length})
                  </p>
                  {adminOverview.reviewAuditItems.map((item, idx) => (
                    <div
                      key={`${item.publicId}-${idx}`}
                      className="rounded-2xl border border-slate-200/80 bg-[#F8FAF6] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/admin/participants/${item.publicId}`}
                          className="font-bold text-[#111619] hover:text-[#2E7D1B]"
                        >
                          {item.displayName}{' '}
                          <span className="font-mono text-[11px] text-slate-400">
                            ({item.publicId})
                          </span>
                        </Link>
                        <ReviewStatusBadge status={item.reviewStatus} />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {formatSubmissionType(item.submissionType)} · {formatShortDate(item.date)} ·
                        Resubmissions: {item.resubmitCount}
                      </p>
                      {item.adminReviewNotes && (
                        <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-700 ring-1 ring-slate-200/80">
                          <FileWarning className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{item.adminReviewNotes}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>

            <SectionCard
              title="Baseline & Final Approval Compliance Matrix"
              subtitle={`Showing ${filteredMatrix.length} of ${adminOverview.allParticipants.length} enrolled participants`}
              noPadding
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={matrixSearch}
                      onChange={(e) => setMatrixSearch(e.target.value)}
                      placeholder="Search name or alias..."
                      className="w-full rounded-full border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#65C419] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'All'],
                      ['complete', 'Both Approved'],
                      ['pendingFinal', 'Pending Final'],
                      ['disqualified', 'Disqualified'],
                      ['ineligible', 'Ineligible'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMatrixFilter(key)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        matrixFilter === key
                          ? 'bg-[#111619] text-[#9AE62E]'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  </div>
                </div>
              }
            >
              {filteredMatrix.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No records in this bucket"
                    description="Zero participants match the selected compliance filter."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-[#F8FAF6] text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 pl-6">Participant</th>
                        <th className="px-3 py-3">Baseline</th>
                        <th className="px-3 py-3">Final</th>
                        <th className="px-3 py-3">Compliance</th>
                        <th className="px-3 py-3">Prize Status</th>
                        <th className="px-3 py-3 text-center">Approved / Total</th>
                        <th className="py-3 pr-6 text-right">Record</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMatrix.map((p) => (
                        <tr key={p.publicId} className="hover:bg-[#FAFDF7]">
                          <td className="py-3 pl-6">
                            <span className="font-bold text-[#111619]">{p.displayName}</span>
                            <span className="ml-2 font-mono text-[11px] text-slate-400">
                              {p.publicId}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-semibold text-[#2E7D1B]">
                            {p.hasApprovedBaseline ? 'Approved' : 'Missing'}
                          </td>
                          <td className="px-3 py-3 font-semibold">
                            {p.hasApprovedFinal ? (
                              <span className="text-[#2E7D1B]">Approved</span>
                            ) : (
                              <span className="text-amber-700">Pending</span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <CompletionBadge
                              hasBaseline={p.hasApprovedBaseline}
                              hasFinal={p.hasApprovedFinal}
                            />
                          </td>
                          <td className="px-3 py-3">
                            <EligibilityBadge
                              eligibleForPrizes={p.eligibleForPrizes}
                              disqualified={p.disqualified}
                              prizeQualifiedComplete={p.prizeQualifiedComplete}
                            />
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-slate-800">
                            {p.approvedSubmissionCount} / {p.totalSubmissionCount}
                          </td>
                          <td className="py-3 pr-6 text-right">
                            <Link
                              to={`/admin/participants/${p.publicId}`}
                              className="font-bold text-[#2E7D1B] hover:underline"
                            >
                              Inspect →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </>
        )}

        {/* TAB 2: COHORT ANALYTICS */}
        {activeTab === 'analytics' && <AnalyticsPage />}

        {/* TAB 3: FEEDBACK ANALYTICS */}
        {activeTab === 'feedback' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Feedback Responses"
                value={feedbackAnalytics.totalResponses}
                sublabel="Stored securely via Feedback Service"
                icon={MessageSquareHeart}
                accent="charcoal"
              />
              <StatCard
                label="Avg Challenge Rating"
                value={
                  feedbackAnalytics.avgOverallRating !== null
                    ? `${feedbackAnalytics.avgOverallRating} / 5`
                    : '—'
                }
                sublabel="Participant overall experience"
                icon={Star}
                accent="emerald"
              />
              <StatCard
                label="Avg App Rating"
                value={
                  feedbackAnalytics.avgAppRating !== null
                    ? `${feedbackAnalytics.avgAppRating} / 5`
                    : '—'
                }
                sublabel="EleFit mobile app experience"
                icon={Star}
                accent="emerald"
              />
              <StatCard
                label="Would Join Again"
                value={
                  feedbackAnalytics.recommendRatePct !== null
                    ? `${feedbackAnalytics.recommendRatePct}%`
                    : '—'
                }
                sublabel="Future challenge retention intent"
                icon={Award}
                accent="slate"
              />
            </div>

            <SectionCard
              title="Participant Feedback Submissions"
              subtitle="Restricted to administrators · Submit a test response on /feedback to see live analytics update"
              action={
                <Link
                  to="/feedback"
                  className="rounded-full bg-[#111619] px-3.5 py-1.5 text-xs font-bold text-[#9AE62E]"
                >
                  Open Feedback Form →
                </Link>
              }
            >
              {feedbackAnalytics.loadError ? (
                <ErrorState message={feedbackAnalytics.loadError} />
              ) : feedbackAnalytics.recentFeedback.length === 0 ? (
                <EmptyState
                  title="No participant feedback collected yet"
                  description="Once participants submit responses on the Feedback page, ratings, top themes, and written suggestions will appear here automatically."
                  action={
                    <Link
                      to="/feedback"
                      className="elefit-neon-btn inline-flex rounded-full px-5 py-2 text-xs font-extrabold"
                    >
                      Test Feedback Form
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {feedbackAnalytics.recentFeedback.map((fb) => (
                    <div
                      key={fb.id}
                      className="rounded-2xl border border-slate-200/80 bg-[#F8FAF6] p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-[#EEF9E1] px-2.5 py-0.5 font-bold text-[#2E7D1B]">
                            Challenge: {fb.overallRating}/5
                          </span>
                          <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-bold text-slate-700">
                            App: {fb.appExperienceRating}/5
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-600 ring-1 ring-slate-200">
                            {fb.favoriteAspect}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {fb.submittedByPublicId ?? 'Anonymous'} · {formatShortDate(fb.submittedAt)}
                        </span>
                      </div>
                      {fb.writtenFeedback && (
                        <p className="mt-2.5 text-sm leading-relaxed text-[#111619]">
                          “{fb.writtenFeedback}”
                        </p>
                      )}
                      {fb.suggestions && (
                        <p className="mt-1.5 text-xs text-slate-600">
                          <strong>Suggestion:</strong> {fb.suggestions}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        )}

        {/* TAB 4: PUBLISHED RESULTS & MULTI-CHALLENGE HUB */}
        {activeTab === 'publishing' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SectionCard
              title="Published Results Separation"
              subtitle="Public website reads strictly from sanitized published leaderboard projections"
            >
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-2xl bg-[#F8FAF6] px-4 py-3">
                  <span className="font-semibold text-slate-600">Target Collection</span>
                  <code className="font-mono font-bold text-[#2E7D1B]">
                    {publishedMeta.collectionPath}
                  </code>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-[#F8FAF6] px-4 py-3">
                  <span className="font-semibold text-slate-600">Published App Entries</span>
                  <span className="font-mono font-bold text-[#111619]">
                    {publishedMeta.appAccumulatedCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-[#F8FAF6] px-4 py-3">
                  <span className="font-semibold text-slate-600">Published Infographic Entries</span>
                  <span className="font-mono font-bold text-[#111619]">
                    {publishedMeta.infographicSingleCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-[#F8FAF6] px-4 py-3">
                  <span className="font-semibold text-slate-600">Raw Submissions Exposed Publicly</span>
                  <span className="rounded-full bg-[#EEF9E1] px-2.5 py-0.5 font-bold text-[#2E7D1B]">
                    0 (Strictly Blocked)
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>
                  <strong>Safety Lock Active:</strong> Database correction &amp; leaderboard
                  recalculation (Workstream 1) is intentionally separated. No write actions to
                  production Firestore are executed from this portal.
                </p>
              </div>
            </SectionCard>

            <SectionCard
              title="Reusable Challenge Hub Registry"
              subtitle="Architected for Fall 2026 and all future EleFit challenges on challenges.theelefit.com"
            >
              <div className="space-y-3">
                {registry.map((ch) => (
                  <div
                    key={ch.slug}
                    className="rounded-2xl border border-[#D7F0BA] bg-[#F5FBE9]/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-extrabold text-[#111619]">
                        {ch.name}
                      </span>
                      <span className="rounded-full bg-[#3F8E16] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        {formatChallengeStatus(ch.status)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {formatShortDate(ch.startDate)} – {formatShortDate(ch.endDate)} ·{' '}
                      {ch.participantCount} participants
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      slug: {ch.slug} · id: {ch.challengeId}
                    </p>
                  </div>
                ))}

                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
                  <p className="font-bold text-[#111619]">Future Challenge Blueprint Ready</p>
                  <p className="mt-1 leading-relaxed">
                    Add new challenge documents to <code className="font-mono">challenges/{'{id}'}</code>{' '}
                    with custom scoring weights, dates, and prize splits to launch Spring/Summer
                    challenges without code rewrites.
                  </p>
                </div>
              </div>
            </SectionCard>
          </div>
        )}
      </div>
    </div>
  );
}

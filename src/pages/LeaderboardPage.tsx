import { useMemo, useState } from 'react';
import { Crown, Info, Search, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { challengeDataService } from '../services';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAppSettings } from '../context/AppSettingsContext';
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/StateViews';
import { CompletionBadge, EligibilityBadge } from '../components/ui/Badges';
import { formatNumber, formatPercent, formatShortDate } from '../utils/formatters';

type ScoringMode = 'app' | 'infographic';
type CompletionFilter = 'all' | 'complete' | 'pendingFinal';

function MedalBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#FCD34D] via-[#F59E0B] to-[#D97706] text-xs font-extrabold text-white shadow-xs tabular-nums">
        1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#CBD5E1] to-[#64748B] text-xs font-extrabold text-white shadow-xs tabular-nums">
        2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#FDBA74] to-[#C2410C] text-xs font-extrabold text-white shadow-xs tabular-nums">
        3
      </span>
    );
  }
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 tabular-nums">
      {rank}
    </span>
  );
}

export function LeaderboardPage() {
  const { session } = useAppSettings();
  const { data, loading, error, reload } = useAsyncData(
    async () => {
      const [leaderboard, publishedMeta] = await Promise.all([
        challengeDataService.getLeaderboard(),
        challengeDataService.getPublishedLeaderboardMeta(),
      ]);
      return { leaderboard, publishedMeta };
    },
    [session.isAuthenticated, session.role],
  );

  const [mode, setMode] = useState<ScoringMode>('app');
  const [search, setSearch] = useState('');
  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>('all');

  const rows = useMemo(() => {
    if (!data) return [];
    const source =
      mode === 'app' ? data.leaderboard.appAccumulated : data.leaderboard.infographicSingle;
    const q = search.trim().toLowerCase();

    return source.filter((row) => {
      if (q) {
        const matchesDisplay = row.displayName.toLowerCase().includes(q);
        const matchesPrimary = row.rawName?.toLowerCase().includes(q) ?? false;
        const matchesAlias = row.alias?.toLowerCase().includes(q) ?? false;
        const matchesId = row.publicId.toLowerCase().includes(q);
        if (!matchesDisplay && !matchesPrimary && !matchesAlias && !matchesId) {
          return false;
        }
      }
      if (completionFilter === 'complete' && !(row.hasApprovedBaseline && row.hasApprovedFinal)) {
        return false;
      }
      if (completionFilter === 'pendingFinal' && row.hasApprovedFinal) {
        return false;
      }
      return true;
    });
  }, [data, mode, search, completionFilter]);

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
        <ErrorState message={error ?? 'Unable to load published leaderboard.'} onRetry={reload} />
      </div>
    );
  }

  const { leaderboard, publishedMeta } = data;
  const topThree = (
    mode === 'app' ? leaderboard.appAccumulated : leaderboard.infographicSingle
  ).slice(0, 3);

  return (
    <div className="pb-10">
      {/* Dark Charcoal Portal Header */}
      <section className="bg-[#111619] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9AE62E]/15 px-3 py-1 text-xs font-bold text-[#9AE62E]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Published Approved Results
                </span>
                <span className="rounded-full bg-white/[0.08] px-3 py-1 text-xs text-slate-300">
                  Snapshot: {formatShortDate(publishedMeta.publishedAt)}
                </span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Challenge Leaderboard
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Official approved standings for{' '}
                <strong className="text-white">{publishedMeta.challengeName}</strong>. Switch
                between App Accumulated Points and Infographic Single Scoring to compare both
                published tracks.
              </p>
            </div>

            {/* Scoring Track Switcher */}
            <div className="inline-flex shrink-0 rounded-2xl border border-white/10 bg-white/[0.06] p-1">
              <button
                type="button"
                onClick={() => setMode('app')}
                className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                  mode === 'app'
                    ? 'bg-[#9AE62E] text-[#111619] shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                App Points ({leaderboard.appAccumulated.length})
              </button>
              <button
                type="button"
                onClick={() => setMode('infographic')}
                className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                  mode === 'infographic'
                    ? 'bg-[#9AE62E] text-[#111619] shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Infographic ({leaderboard.infographicSingle.length})
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Top 3 Winners Podium */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {topThree.map((entry, idx) => {
            const isFirst = idx === 0;
            return (
              <div
                key={`${mode}-podium-${entry.publicId}`}
                className={`relative overflow-hidden rounded-3xl p-5 transition ${
                  isFirst
                    ? 'bg-[#111619] text-white shadow-xl ring-2 ring-[#9AE62E]/50'
                    : 'border border-slate-200/80 bg-white text-[#111619] shadow-xs'
                }`}
              >
                {isFirst && (
                  <div
                    className="pointer-events-none absolute -top-14 -right-14 h-40 w-40 rounded-full opacity-30 blur-2xl"
                    style={{ background: 'radial-gradient(circle, #9AE62E 0%, transparent 70%)' }}
                  />
                )}
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <MedalBadge rank={entry.rank} />
                    <div>
                      <p
                        className={`text-[11px] font-bold uppercase tracking-wider ${
                          isFirst ? 'text-[#9AE62E]' : 'text-slate-400'
                        }`}
                      >
                        {idx === 0
                          ? '1st Place · 50% Pot'
                          : idx === 1
                            ? '2nd Place · 30% Pot'
                            : '3rd Place · 20% Pot'}
                      </p>
                      <h2 className="break-words font-display text-lg leading-snug font-extrabold">
                        {entry.displayName}
                      </h2>
                    </div>
                  </div>
                  {isFirst && <Crown className="h-5 w-5 text-[#FCD34D]" />}
                </div>

                <div className="relative mt-5 flex flex-wrap items-baseline justify-between gap-2">
                  <div className="whitespace-nowrap">
                    <span
                      className={`font-display text-3xl font-extrabold tabular-nums ${
                        isFirst ? 'text-[#9AE62E]' : 'text-[#2E7D1B]'
                      }`}
                    >
                      {formatNumber(entry.score, 2)}
                    </span>
                    <span
                      className={`ml-1.5 text-xs font-semibold ${
                        isFirst ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {mode === 'app' ? 'App pts' : 'Infographic'}
                    </span>
                  </div>
                  <span
                    className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isFirst ? 'bg-white/10 text-slate-200' : 'bg-[#EEF9E1] text-[#357A12]'
                    }`}
                  >
                    {entry.approvedSubmissionCount} approved
                  </span>
                </div>

                {entry.percents && (
                  <div
                    className={`relative mt-4 grid grid-cols-3 gap-2 rounded-2xl p-2.5 text-center ${
                      isFirst ? 'bg-white/[0.06]' : 'bg-[#F5F9F0]'
                    }`}
                  >
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Body Fat</p>
                      <p
                        className={`text-xs font-bold tabular-nums ${
                          isFirst ? 'text-[#9AE62E]' : 'text-[#2E7D1B]'
                        }`}
                      >
                        {formatPercent(entry.percents.bodyFat, { showSign: true })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Weight</p>
                      <p className="text-xs font-bold tabular-nums">
                        {formatPercent(entry.percents.weight, { showSign: true })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Muscle</p>
                      <p
                        className={`text-xs font-bold tabular-nums ${
                          entry.percents.muscle < 0
                            ? isFirst
                              ? 'text-rose-400'
                              : 'text-rose-600'
                            : ''
                        }`}
                      >
                        {formatPercent(entry.percents.muscle, { showSign: true })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Methodology & Snapshot Transparency Callouts */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 shrink-0 text-[#4D9E15]" />
            <span>
              <strong>Active Methodology:</strong>{' '}
              {mode === 'app'
                ? 'Official Baseline → Final Points (×10 scale, weekly check-ins excluded, muscle loss floored at 0).'
                : `Composite Single Scoring (×1 scale) across verified baseline → final participants. ${leaderboard.unrankedInInfographicCount} unscored / pending participants are omitted.`}
            </span>
          </div>
          {!leaderboard.hasHistoricalRankData && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">
              <Info className="h-3 w-3" />
              Single snapshot (no historical rank deltas)
            </span>
          )}
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or alias..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs focus:border-[#65C419] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All Ranked'],
                ['complete', 'Completed Scans'],
                ['pendingFinal', 'Pending Final'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setCompletionFilter(val)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  completionFilter === val
                    ? 'bg-[#111619] text-[#9AE62E]'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Standings List — Responsive Mobile Cards + Desktop Table */}
        {rows.length === 0 ? (
          <EmptyState
            title="No participants match your filter"
            description="Clear your search or select 'All Ranked' to view published standings."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCompletionFilter('all');
                }}
                className="rounded-full bg-[#111619] px-4 py-2 text-xs font-bold text-[#9AE62E]"
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <>
            {/* Mobile & Tablet Friendly Stacked Cards */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
              {rows.map((row) => (
                <div
                  key={`mobile-${mode}-${row.publicId}`}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <MedalBadge rank={row.rank} />
                      <div className="min-w-0">
                        <p className="break-words font-display text-sm leading-snug font-bold text-[#111619]">
                          {row.displayName}
                        </p>
                        <p className="whitespace-nowrap text-[11px] text-slate-500">
                          {row.approvedSubmissionCount} approved
                          {row.pendingClarification ? ' · Pending Clarification' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`font-display text-lg font-extrabold tabular-nums ${
                          row.score < 0
                            ? 'text-rose-600'
                            : row.score > 0
                              ? 'text-[#2E7D1B]'
                              : 'text-slate-400'
                        }`}
                      >
                        {formatNumber(row.score, 2)}
                      </p>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        {mode === 'app' ? 'pts' : 'score'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <CompletionBadge
                      hasBaseline={row.hasApprovedBaseline}
                      hasFinal={row.hasApprovedFinal}
                    />
                    <EligibilityBadge
                      eligibleForPrizes={row.eligibleForPrizes}
                      disqualified={row.disqualified}
                      prizeQualifiedComplete={row.prizeQualifiedComplete}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Clean Published Table */}
            <div className="hidden overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs lg:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-[#F8FAF6] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 pr-3 pl-6">Rank</th>
                      <th className="px-3 py-3.5">Participant</th>
                      <th className="px-3 py-3.5 text-right">
                        {mode === 'app' ? 'App Points' : 'Infographic Score'}
                      </th>
                      <th className="px-3 py-3.5 text-right">Body Fat %</th>
                      <th className="px-3 py-3.5 text-right">Weight %</th>
                      <th className="px-3 py-3.5 text-right">Muscle %</th>
                      <th className="px-3 py-3.5">Verification</th>
                      <th className="py-3.5 pr-6 pl-3">Prize Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {rows.map((row) => (
                      <tr key={`${mode}-${row.publicId}`} className="transition hover:bg-[#FAFDF7]">
                        <td className="py-3.5 pr-3 pl-6">
                          <MedalBadge rank={row.rank} />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111619] text-xs font-bold text-[#9AE62E]">
                              {row.displayName.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-display font-bold text-[#111619]">
                                {row.displayName}
                              </p>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                <span className="whitespace-nowrap">
                                  {row.approvedSubmissionCount} approved
                                </span>
                                {row.pendingClarification && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                    Pending Clarification
                                  </span>
                                )}
                                {row.usesInterimComparison && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                    <Sparkles className="h-2.5 w-2.5" />
                                    Interim Check-In
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right font-display text-base font-extrabold tabular-nums">
                          <span
                            className={
                              row.score < 0
                                ? 'text-rose-600'
                                : row.score > 0
                                  ? 'text-[#2E7D1B]'
                                  : 'text-slate-400'
                            }
                          >
                            {formatNumber(row.score, 2)}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums">
                          <span
                            className={
                              row.percents
                                ? row.percents.bodyFat > 0
                                  ? 'font-bold text-[#2E7D1B]'
                                  : row.percents.bodyFat < 0
                                    ? 'font-bold text-rose-600'
                                    : 'text-slate-500'
                                : 'text-slate-400'
                            }
                          >
                            {formatPercent(row.percents?.bodyFat, { showSign: true })}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums">
                          <span
                            className={
                              row.percents
                                ? row.percents.weight > 0
                                  ? 'font-bold text-[#2E7D1B]'
                                  : row.percents.weight < 0
                                    ? 'font-bold text-rose-600'
                                    : 'text-slate-500'
                                : 'text-slate-400'
                            }
                          >
                            {formatPercent(row.percents?.weight, { showSign: true })}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums">
                          <span
                            className={
                              row.percents
                                ? row.percents.muscle > 0
                                  ? 'font-bold text-[#2E7D1B]'
                                  : row.percents.muscle < 0
                                    ? 'font-bold text-rose-600'
                                    : 'text-slate-500'
                                : 'text-slate-400'
                            }
                          >
                            {formatPercent(row.percents?.muscle, { showSign: true })}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          <CompletionBadge
                            hasBaseline={row.hasApprovedBaseline}
                            hasFinal={row.hasApprovedFinal}
                          />
                        </td>
                        <td className="py-3.5 pr-6 pl-3">
                          <EligibilityBadge
                            eligibleForPrizes={row.eligibleForPrizes}
                            disqualified={row.disqualified}
                            prizeQualifiedComplete={row.prizeQualifiedComplete}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

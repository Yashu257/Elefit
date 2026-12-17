import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Info, Layers, RotateCcw, Scale, Sparkles } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { challengeDataService } from '../services';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAppSettings } from '../context/AppSettingsContext';
import { ErrorState, PageSkeleton } from '../components/ui/StateViews';
import {
  convertWeight,
  formatNumber,
  formatPercent,
  formatShortDate,
  formatSubmissionType,
  formatWeight,
} from '../utils/formatters';

export function ScoringMethodologyPage() {
  const { data, loading, error, reload } = useAsyncData(() =>
    challengeDataService.getScoringMethodology(),
  );
  const { displayUnit } = useAppSettings();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredWeightIdx, setHoveredWeightIdx] = useState<number | null>(null);

  // Interactive 50/30/20 Calculator State
  const [startWeight, setStartWeight] = useState('80');
  const [endWeight, setEndWeight] = useState('74');
  const [startBodyFat, setStartBodyFat] = useState('26');
  const [endBodyFat, setEndBodyFat] = useState('21');
  const [startMuscle, setStartMuscle] = useState('50');
  const [endMuscle, setEndMuscle] = useState('51.5');

  const calcResult = useMemo(() => {
    const sw = parseFloat(startWeight);
    const ew = parseFloat(endWeight);
    const sbf = parseFloat(startBodyFat);
    const ebf = parseFloat(endBodyFat);
    const sm = parseFloat(startMuscle);
    const em = parseFloat(endMuscle);

    const valid =
      !Number.isNaN(sw) &&
      sw > 0 &&
      !Number.isNaN(ew) &&
      ew > 0 &&
      !Number.isNaN(sbf) &&
      sbf > 0 &&
      !Number.isNaN(ebf) &&
      ebf > 0 &&
      !Number.isNaN(sm) &&
      sm > 0 &&
      !Number.isNaN(em) &&
      em > 0;

    if (!valid) return null;

    const bfPct = ((sbf - ebf) / sbf) * 100;
    const wtPct = ((sw - ew) / sw) * 100;
    const musclePct = ((em - sm) / sm) * 100;
    const infographicScore = 0.5 * bfPct + 0.3 * wtPct + 0.2 * musclePct;
    const singleCheckInAppPoints = Math.max(0, infographicScore) * 10;

    return {
      bfPct,
      wtPct,
      musclePct,
      infographicScore,
      singleCheckInAppPoints,
    };
  }, [startWeight, endWeight, startBodyFat, endBodyFat, startMuscle, endMuscle]);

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
        <ErrorState message={error ?? 'Unable to load scoring methodology.'} onRetry={reload} />
      </div>
    );
  }

  const { config, examples } = data;
  const activeExample = examples.find((e) => e.publicId === selectedId) ?? examples[0] ?? null;

  const loadPresetIntoCalculator = (exampleId: string) => {
    const ex = examples.find((e) => e.publicId === exampleId);
    if (!ex) return;
    const bw = convertWeight(ex.baseline.weightKg, displayUnit);
    const fw = convertWeight(ex.finalOrLatest.weightKg, displayUnit);
    const bm = convertWeight(ex.baseline.muscleMassKg, displayUnit);
    const fm = convertWeight(ex.finalOrLatest.muscleMassKg, displayUnit);
    if (bw !== null) setStartWeight(String(bw));
    if (fw !== null) setEndWeight(String(fw));
    if (ex.baseline.bodyFatPct !== null) setStartBodyFat(String(ex.baseline.bodyFatPct));
    if (ex.finalOrLatest.bodyFatPct !== null) setEndBodyFat(String(ex.finalOrLatest.bodyFatPct));
    if (bm !== null) setStartMuscle(String(bm));
    if (fm !== null) setEndMuscle(String(fm));
  };

  const resetCalculator = () => {
    setStartWeight('80');
    setEndWeight('74');
    setStartBodyFat('26');
    setEndBodyFat('21');
    setStartMuscle('50');
    setEndMuscle('51.5');
  };

  const weightChartData = [
    { name: 'Body Fat Reduction', value: Math.round(config.weights.bodyFat * 100), color: '#65C419' },
    { name: 'Weight Loss', value: Math.round(config.weights.weightLoss * 100), color: '#111619' },
    { name: 'Muscle Gain', value: Math.round(config.weights.muscleGain * 100), color: '#0EA5E9' },
  ];

  return (
    <div className="pb-10">
      {/* Dark Charcoal Header */}
      <section className="bg-[#111619] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9AE62E]/15 px-3 py-1 text-xs font-bold text-[#9AE62E]">
            <Calculator className="h-3.5 w-3.5" />
            Transparent 50 / 30 / 20 Formula
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            How EleFit Scoring Works
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Fair, percentage-based body-composition scoring that rewards fat loss, healthy weight
            reduction, and lean muscle preservation — regardless of starting body size.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* INTERACTIVE SCORE CALCULATOR */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#F8FAF6] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF9E1] text-[#3F8E16]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#111619]">
                  Interactive 50 / 30 / 20 Score Calculator
                </h2>
                <p className="text-xs text-slate-500">
                  Simulate your baseline and final scan ({displayUnit.toUpperCase()}) using the
                  official EleFit composite formula
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {examples.slice(0, 3).map((ex) => (
                <button
                  key={`preset-${ex.publicId}`}
                  type="button"
                  onClick={() => loadPresetIntoCalculator(ex.publicId)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-700 transition hover:border-[#65C419] hover:text-[#2E7D1B]"
                >
                  Load {ex.displayName}
                </button>
              ))}
              <button
                type="button"
                onClick={resetCalculator}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
            {/* Inputs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
              {/* Body Fat Inputs */}
              <div className="rounded-2xl border border-[#D7F0BA] bg-[#F5FBE9]/70 p-4">
                <p className="text-xs font-extrabold text-[#2E7D1B]">Body Fat % (50%)</p>
                <div className="mt-3 space-y-2.5">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Baseline BF %
                    <input
                      type="number"
                      step="0.1"
                      value={startBodyFat}
                      onChange={(e) => setStartBodyFat(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-[#65C419] focus:outline-none"
                    />
                  </label>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Final BF %
                    <input
                      type="number"
                      step="0.1"
                      value={endBodyFat}
                      onChange={(e) => setEndBodyFat(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-[#65C419] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Weight Inputs */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-extrabold text-[#111619]">
                  Weight · {displayUnit.toUpperCase()} (30%)
                </p>
                <div className="mt-3 space-y-2.5">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Baseline ({displayUnit})
                    <input
                      type="number"
                      step="0.1"
                      value={startWeight}
                      onChange={(e) => setStartWeight(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-[#65C419] focus:outline-none"
                    />
                  </label>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Final ({displayUnit})
                    <input
                      type="number"
                      step="0.1"
                      value={endWeight}
                      onChange={(e) => setEndWeight(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-[#65C419] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Muscle Inputs */}
              <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-4">
                <p className="text-xs font-extrabold text-sky-800">
                  Muscle · {displayUnit.toUpperCase()} (20%)
                </p>
                <div className="mt-3 space-y-2.5">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Baseline ({displayUnit})
                    <input
                      type="number"
                      step="0.1"
                      value={startMuscle}
                      onChange={(e) => setStartMuscle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-[#65C419] focus:outline-none"
                    />
                  </label>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Final ({displayUnit})
                    <input
                      type="number"
                      step="0.1"
                      value={endMuscle}
                      onChange={(e) => setEndMuscle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-[#65C419] focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Live Calculation Output */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#111619] p-5 text-white lg:col-span-5">
              {!calcResult ? (
                <p className="text-xs text-slate-400">
                  Enter positive numbers for all baseline and final fields to compute your score.
                </p>
              ) : (
                <>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Live Calculated Output
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white/[0.06] p-3.5">
                        <p className="text-[10px] font-semibold uppercase text-slate-400">
                          Infographic Score (×1)
                        </p>
                        <p
                          className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${
                            calcResult.infographicScore < 0 ? 'text-rose-400' : 'text-[#9AE62E]'
                          }`}
                        >
                          {calcResult.infographicScore.toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#9AE62E]/15 p-3.5 ring-1 ring-[#9AE62E]/35">
                        <p className="text-[10px] font-semibold uppercase text-[#9AE62E]">
                          Single Check-In Pts (×10)
                        </p>
                        <p className="mt-1 font-display text-2xl font-extrabold text-white tabular-nums">
                          {calcResult.singleCheckInAppPoints.toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 font-mono text-xs">
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Body Fat (50%)</span>
                        <span className="tabular-nums text-[#9AE62E]">
                          {formatPercent(calcResult.bfPct, { showSign: true })} →{' '}
                          {(calcResult.bfPct * 0.5).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Weight Loss (30%)</span>
                        <span className="tabular-nums text-white">
                          {formatPercent(calcResult.wtPct, { showSign: true })} →{' '}
                          {(calcResult.wtPct * 0.3).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Muscle Gain (20%)</span>
                        <span
                          className={`tabular-nums ${
                            calcResult.musclePct < 0 ? 'text-rose-400' : 'text-sky-300'
                          }`}
                        >
                          {formatPercent(calcResult.musclePct, { showSign: true })} →{' '}
                          {(calcResult.musclePct * 0.2).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 border-t border-white/10 pt-3 text-[11px] text-slate-400">
                    Note: Official App Accumulated Points replay multiple weekly check-ins beyond
                    each athlete&apos;s personal best and add any bonus points.
                  </p>
                </>
              )}
            </div>
          </div>
        </section>

        {/* WEIGHT BREAKDOWN + FORMULAS */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-7">
            <h2 className="font-display text-lg font-extrabold text-[#111619]">
              Official Weighting &amp; Formulas
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              All percentage changes use normalized kilograms (kg) and body fat percentage.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#D7F0BA] bg-[#F4FBE9] p-4">
                <p className="text-[11px] font-bold uppercase text-[#357A12]">Body Fat</p>
                <p className="mt-1 font-display text-3xl font-extrabold text-[#111619]">50%</p>
                <code className="mt-3 block break-words rounded-lg bg-white px-2.5 py-2 font-mono text-[11px] leading-relaxed text-slate-700 ring-1 ring-[#D7F0BA]">
                  {config.formulas.bodyFat.replace(/([+\-*/])/g, ' $1 ')}
                </code>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">Weight Loss</p>
                <p className="mt-1 font-display text-3xl font-extrabold text-[#111619]">30%</p>
                <code className="mt-3 block break-words rounded-lg bg-white px-2.5 py-2 font-mono text-[11px] leading-relaxed text-slate-700 ring-1 ring-slate-200">
                  {config.formulas.weight.replace(/([+\-*/])/g, ' $1 ')}
                </code>
              </div>

              <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-4">
                <p className="text-[11px] font-bold uppercase text-sky-700">Muscle Gain</p>
                <p className="mt-1 font-display text-3xl font-extrabold text-[#111619]">20%</p>
                <code className="mt-3 block break-words rounded-lg bg-white px-2.5 py-2 font-mono text-[11px] leading-relaxed text-slate-700 ring-1 ring-sky-200">
                  {config.formulas.muscle.replace(/([+\-*/])/g, ' $1 ')}
                </code>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-[#111619] p-4 font-mono text-xs text-white sm:text-sm">
              <span className="text-[#9AE62E]">composite</span> = {config.formulas.composite}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="font-display text-lg font-extrabold text-[#111619]">
              Weight Allocation
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Visual breakdown of EleFit&apos;s composite transformation score
            </p>
            <div className="mt-3 flex flex-col items-center justify-center sm:flex-row sm:gap-5">
              <div className="relative h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={weightChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={54}
                      outerRadius={82}
                      paddingAngle={3}
                      onMouseEnter={(_, idx) => setHoveredWeightIdx(idx)}
                      onMouseLeave={() => setHoveredWeightIdx(null)}
                    >
                      {weightChartData.map((w) => (
                        <Cell key={w.name} fill={w.color} className="cursor-pointer outline-none" />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number, name: string) => [`${val}% of composite`, name]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px -5px rgba(17, 22, 25, 0.16)',
                        fontSize: '12px',
                        padding: '8px 12px',
                      }}
                      itemStyle={{ color: '#111619', fontWeight: 700 }}
                      labelStyle={{ display: 'none' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display text-xl leading-none font-extrabold text-[#111619] tabular-nums">
                    {hoveredWeightIdx !== null ? `${weightChartData[hoveredWeightIdx].value}%` : '100%'}
                  </span>
                  <span className="mt-1 max-w-[82px] text-[10px] leading-tight font-semibold text-slate-500">
                    {hoveredWeightIdx !== null
                      ? weightChartData[hoveredWeightIdx].name
                      : 'Composite'}
                  </span>
                </div>
              </div>
              <div className="space-y-2.5 text-xs">
                {weightChartData.map((w, idx) => (
                  <div
                    key={w.name}
                    onMouseEnter={() => setHoveredWeightIdx(idx)}
                    onMouseLeave={() => setHoveredWeightIdx(null)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 transition ${
                      hoveredWeightIdx === idx ? 'bg-[#EEF9E1]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: w.color }} />
                    <div>
                      <p className="font-bold text-[#111619]">{w.name}</p>
                      <p className="font-mono text-slate-500">{w.value}% weight</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* TWO SCORING TRACKS EXPLAINED */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#D7F0BA] bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF9E1] px-3 py-1 text-xs font-extrabold text-[#2E7D1B]">
                <Layers className="h-3.5 w-3.5" />
                App Accumulated Points
              </span>
              <span className="font-mono text-xs font-bold text-slate-500">×10 Scale</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{config.appMethod}</p>
            <ul className="mt-4 space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4D9E15]" />
                <span>Replays approved check-ins chronologically beyond each personal best.</span>
              </li>
              <li className="flex items-start gap-2">
                <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4D9E15]" />
                <span>Normalizes lb/kg submissions to kg before scoring; adds bonus points.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111619] px-3 py-1 text-xs font-extrabold text-[#9AE62E]">
                <Calculator className="h-3.5 w-3.5" />
                Infographic Single Scoring
              </span>
              <span className="font-mono text-xs font-bold text-slate-500">×1 Scale</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {config.infographicMethod}
            </p>
            <div className="mt-4 flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-xs text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4D9E15]" />
              <span>
                <strong>Note:</strong> {config.note}
              </span>
            </div>
          </div>
        </div>

        {/* REAL SAMPLE CALCULATIONS FROM FALL 2026 DATA */}
        {activeExample && (
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-extrabold text-[#111619]">
              Sample Calculations (Actual Fall 2026 Records)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Inspect real exported records showing how App Accumulated Points and Infographic Single
              Scoring compare side by side.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {examples.slice(0, 6).map((ex) => (
                <button
                  key={ex.publicId}
                  type="button"
                  onClick={() => setSelectedId(ex.publicId)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    activeExample.publicId === ex.publicId
                      ? 'bg-[#111619] text-[#9AE62E]'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {ex.displayName} (#{ex.appRank ?? '—'})
                </button>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAF6] p-5">
                <div className="flex items-center justify-between">
                  <p className="font-display text-sm font-extrabold text-[#111619]">
                    Infographic Single — {activeExample.displayName}
                  </p>
                  <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-bold text-[#2E7D1B] ring-1 ring-slate-200">
                    {formatNumber(activeExample.infographicScore, 2)}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                    <p className="font-bold text-slate-500">
                      Baseline ({formatShortDate(activeExample.baseline.date)})
                    </p>
                    <p className="mt-1 font-mono">
                      BF: {formatPercent(activeExample.baseline.bodyFatPct, { decimals: 1 })}
                    </p>
                    <p className="font-mono">
                      Wt: {formatWeight(activeExample.baseline.weightKg, displayUnit, 2)}
                    </p>
                    <p className="font-mono">
                      MM: {formatWeight(activeExample.baseline.muscleMassKg, displayUnit, 2)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                    <p className="font-bold text-slate-500">
                      {formatSubmissionType(activeExample.finalOrLatest.type)} (
                      {formatShortDate(activeExample.finalOrLatest.date)})
                    </p>
                    <p className="mt-1 font-mono">
                      BF: {formatPercent(activeExample.finalOrLatest.bodyFatPct, { decimals: 1 })}
                    </p>
                    <p className="font-mono">
                      Wt: {formatWeight(activeExample.finalOrLatest.weightKg, displayUnit, 2)}
                    </p>
                    <p className="font-mono">
                      MM: {formatWeight(activeExample.finalOrLatest.muscleMassKg, displayUnit, 2)}
                    </p>
                  </div>
                </div>
                {activeExample.infographicPercents && (
                  <div className="mt-3 rounded-xl bg-[#111619] p-3.5 font-mono text-xs text-slate-200">
                    <p>
                      0.5 × ({activeExample.infographicPercents.bodyFat}%) + 0.3 × (
                      {activeExample.infographicPercents.weight}%) + 0.2 × (
                      {activeExample.infographicPercents.muscle}%) ={' '}
                      <strong className="text-[#9AE62E]">
                        {formatNumber(activeExample.infographicScore, 2)}
                      </strong>
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#F8FAF6] p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-extrabold text-[#111619]">
                    App Accumulated — {activeExample.displayName}
                  </p>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#3F8E16] px-3 py-1 font-mono text-xs font-bold text-white">
                    {formatNumber(activeExample.appPointsWithBonus, 2)} pts
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {activeExample.checkinAwards.length} check-in award(s) replayed chronologically:
                </p>
                <div className="mt-3 max-h-48 overflow-x-auto overflow-y-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full min-w-[340px] border-collapse text-left font-mono text-[11px]">
                    <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase text-slate-500">
                      <tr className="border-b border-slate-200">
                        <th className="py-2 pl-3 whitespace-nowrap">Date</th>
                        <th className="px-2.5 py-2 text-right whitespace-nowrap">BF%</th>
                        <th className="px-2.5 py-2 text-right whitespace-nowrap">Wt%</th>
                        <th className="px-2.5 py-2 text-right whitespace-nowrap">MM%</th>
                        <th className="py-2 pr-3 pl-2.5 text-right whitespace-nowrap">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeExample.checkinAwards.map((aw) => (
                        <tr key={aw.sequence}>
                          <td className="py-1.5 pl-3 font-sans whitespace-nowrap text-slate-700">
                            {formatShortDate(aw.date)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right text-[#2E7D1B]">
                            {aw.bodyFatImpPct.toFixed(2)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right text-slate-700">
                            {aw.weightImpPct.toFixed(2)}
                          </td>
                          <td className="px-2.5 py-1.5 text-right text-slate-700">
                            {aw.muscleImpPct.toFixed(2)}
                          </td>
                          <td className="py-1.5 pr-3 pl-2.5 text-right font-bold text-[#111619]">
                            +{aw.pointsEarned.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

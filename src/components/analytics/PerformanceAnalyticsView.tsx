import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { apiGet } from '../../lib/api';
import { ChartLine } from '../common/ChartLine';
import { ChartBar } from '../common/ChartBar';
import { ChartRadar } from '../common/ChartRadar';
import { EmptyState } from '../common/EmptyState';

interface AnalyticsResponse {
  sportId: string;
  range: string;
  selectedMetric: {
    metricKey: string;
    label: string;
    unit: string;
    higherIsBetter: boolean;
    benchmarkElite: number;
    benchmarkIntermediate: number;
  } | null;
  stats: {
    sampleCount: number;
    average: number | null;
    peak: number | null;
    sessionsInRange: number;
    totalDurationMin: number;
    avgRpe: number | null;
    acuteLoad7d: number;
    chronicLoad28dAvg: number;
    acuteChronicRatio: number | null;
    injuryRiskIndex: string;
  };
  trendSeries: Array<{ date: string; value: number; secondaryValue?: number }>;
  weeklyBuckets: Array<{ label: string; load: number }>;
  radarData: Array<{ label: string; value: number; benchmark: number }>;
  benchmarkComparison: Array<{
    metricKey: string;
    label: string;
    unit: string;
    average: number | null;
    intermediate: number;
    elite: number;
    sampleCount: number;
    score: number | null;
  }>;
}

export const PerformanceAnalyticsView: React.FC = () => {
  const { selectedSportId, sports, setActiveView } = useAthlix();
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'season'>('90d');
  const [metricKey, setMetricKey] = useState<string>('');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeSport = sports.find((s) => s.id === selectedSportId);

  useEffect(() => {
    setMetricKey('');
  }, [selectedSportId]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({ sport: selectedSportId, range });
        if (metricKey) qs.set('metricKey', metricKey);
        const res = await apiGet<AnalyticsResponse>(`/api/analytics?${qs.toString()}`);
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load analytics');
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [selectedSportId, range, metricKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Performance analytics</h1>
          <p className="mt-1 text-xs text-slate-400">
            {activeSport?.name || 'Selected sport'} · Computed from stored sessions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0c1425] p-0.5">
            {(['7d', '30d', '90d', 'season'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  range === r ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {r === 'season' ? 'All' : r.toUpperCase()}
              </button>
            ))}
          </div>

          {activeSport && activeSport.metrics.length > 0 && (
            <select
              value={metricKey || data?.selectedMetric?.metricKey || activeSport.metrics[0].id}
              onChange={(e) => setMetricKey(e.target.value)}
              className="h-8 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              {activeSport.metrics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl border border-slate-800/80 bg-[#0c1425] animate-pulse" />
          ))}
        </div>
      ) : data && data.stats.sessionsInRange === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No sessions in this range"
          description="Log training sessions with sport-specific metrics or switch to a wider date window."
          primaryLabel="Log Session"
          onPrimary={() => setActiveView('sessions')}
        />
      ) : (
        data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <div className="text-xs text-slate-400">Metric average</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                  {data.stats.average !== null ? data.stats.average : '—'}
                  {data.stats.average !== null && data.selectedMetric && (
                    <span className="ml-1 text-xs font-normal text-slate-400">
                      {data.selectedMetric.unit}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {data.stats.sampleCount} data points
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <div className="text-xs text-slate-400">Best recorded</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                  {data.stats.peak !== null ? data.stats.peak : '—'}
                  {data.stats.peak !== null && data.selectedMetric && (
                    <span className="ml-1 text-xs font-normal text-slate-400">
                      {data.selectedMetric.unit}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Elite target: {data.selectedMetric?.benchmarkElite ?? '—'}{' '}
                  {data.selectedMetric?.unit ?? ''}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <div className="text-xs text-slate-400">Training volume</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                  {Math.round(data.stats.totalDurationMin / 60 * 10) / 10}
                  <span className="ml-1 text-xs font-normal text-slate-400">hrs</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {data.stats.sessionsInRange} sessions · avg RPE {data.stats.avgRpe ?? '—'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <div className="text-xs text-slate-400">ACWR ratio</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                  {data.stats.acuteChronicRatio !== null ? data.stats.acuteChronicRatio : '—'}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {data.stats.injuryRiskIndex === 'Insufficient Data'
                    ? 'Needs 4-wk rolling data'
                    : data.stats.injuryRiskIndex}
                </div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-white mb-4">
                  {data.selectedMetric?.label || 'Metric'} trend
                </h2>
                <ChartLine
                  data={data.trendSeries}
                  metricLabel={data.selectedMetric?.label || 'Value'}
                  unit={data.selectedMetric?.unit || ''}
                  secondaryLabel="Elite benchmark"
                  height={220}
                />
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <h2 className="text-sm font-semibold text-white mb-2">Rolling weekly load</h2>
                <ChartBar data={data.weeklyBuckets} unit="AU" height={200} />
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <h2 className="text-sm font-semibold text-white mb-4">Discipline radar</h2>
                {data.radarData.length >= 3 ? (
                  <ChartRadar
                    data={data.radarData}
                    size={240}
                    label="Your avg"
                    benchmarkLabel="Elite"
                  />
                ) : (
                  <p className="py-10 text-center text-xs text-slate-500">Not enough metrics to plot.</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-white mb-4">Benchmark comparison</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                        <th className="pb-2.5 font-medium">Metric</th>
                        <th className="pb-2.5 font-medium text-right">Your avg</th>
                        <th className="pb-2.5 font-medium text-right">Intermediate</th>
                        <th className="pb-2.5 font-medium text-right">Elite</th>
                        <th className="pb-2.5 font-medium text-right">Index</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {data.benchmarkComparison.map((b) => (
                        <tr key={b.metricKey}>
                          <td className="py-3 font-medium text-slate-200">{b.label}</td>
                          <td className="py-3 text-right font-mono text-white tabular-nums">
                            {b.average !== null ? `${b.average} ${b.unit}` : '—'}
                          </td>
                          <td className="py-3 text-right font-mono text-slate-400 tabular-nums">
                            {b.intermediate} {b.unit}
                          </td>
                          <td className="py-3 text-right font-mono text-slate-400 tabular-nums">
                            {b.elite} {b.unit}
                          </td>
                          <td className="py-3 text-right font-mono text-emerald-400 tabular-nums">
                            {b.score !== null ? `${b.score}/100` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
};

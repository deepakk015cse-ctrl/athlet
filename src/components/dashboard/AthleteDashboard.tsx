import React, { useState } from 'react';
import { Plus, Trophy, SlidersHorizontal, ArrowRight, Activity } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { ChartLine } from '../common/ChartLine';
import { ChartRadar } from '../common/ChartRadar';
import { ChartBar } from '../common/ChartBar';
import { EmptyState } from '../common/EmptyState';
import { Badge } from '../common/Badge';

export const AthleteDashboard: React.FC = () => {
  const { dashboard, user, setActiveView, loadSampleData, sports, selectedSportId } = useAthlix();
  const [seeding, setSeeding] = useState(false);

  const activeSport = sports.find((s) => s.id === selectedSportId);

  const handleLoadSamples = async () => {
    setSeeding(true);
    try {
      await loadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  if (!dashboard) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-xl border border-slate-800/80 bg-[#0c1425] animate-pulse" />
        ))}
      </div>
    );
  }

  const { summary, trendSeries, weeklyBuckets, radarData, recentSessions, activeGoals } = dashboard;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {user?.name?.split(' ')[0] || 'Athlete'} overview
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {activeSport?.name || 'Multi-sport'}
            {user?.position ? ` · ${user.position}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveView('sessions')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Session
          </button>
          <button
            onClick={() => setActiveView('results')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trophy className="h-3.5 w-3.5" />
            Add Result
          </button>
          <button
            onClick={() => setActiveView('simulator')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Simulator
          </button>
        </div>
      </div>

      {/* Empty State for brand-new accounts */}
      {!dashboard.hasData ? (
        <EmptyState
          icon={Activity}
          title="No performance records yet"
          description="Log your first training session or load starter sample data to populate charts, workload ratios, and benchmarks."
          primaryLabel="Log First Session"
          onPrimary={() => setActiveView('sessions')}
          secondaryLabel={seeding ? 'Loading...' : 'Load Sample Data'}
          onSecondary={handleLoadSamples}
        />
      ) : (
        <>
          {/* KPI Summary Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <div className="text-xs text-slate-400">
                Best {summary.primaryMetricLabel}
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                {summary.bestPrimaryValue !== null ? summary.bestPrimaryValue : '—'}
                {summary.bestPrimaryValue !== null && summary.primaryMetricUnit && (
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {summary.primaryMetricUnit}
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500">
                From {summary.sessionsLogged} logged sessions
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <div className="text-xs text-slate-400">7-day training load</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                {summary.acuteLoad7d}
                <span className="ml-1.5 text-xs font-normal text-slate-400">AU</span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500">
                ACWR:{' '}
                <span className="font-mono text-slate-300">
                  {summary.acwr !== null ? summary.acwr : 'Pending 4-wk log'}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <div className="text-xs text-slate-400">Estimated readiness</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                {summary.readinessScore !== null ? `${summary.readinessScore}%` : '—'}
              </div>
              <div className="mt-1.5 text-[11px]">
                <Badge
                  variant={
                    summary.injuryRisk === 'Low'
                      ? 'emerald'
                      : summary.injuryRisk === 'Moderate'
                      ? 'amber'
                      : summary.injuryRisk === 'Insufficient Data'
                      ? 'slate'
                      : 'rose'
                  }
                  dot
                >
                  {summary.injuryRisk === 'Insufficient Data'
                    ? 'Insufficient data'
                    : `${summary.injuryRisk} load risk`}
                </Badge>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <div className="text-xs text-slate-400">Average heart rate</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                {summary.avgHeartRate !== null ? summary.avgHeartRate : '—'}
                {summary.avgHeartRate !== null && (
                  <span className="ml-1.5 text-xs font-normal text-slate-400">bpm</span>
                )}
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500">
                {summary.activeGoalsCount} active · {summary.completedGoalsCount} completed goals
              </div>
            </div>
          </div>

          {/* Primary Trend & Workload Charts */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {summary.primaryMetricLabel} progression
                  </h2>
                  <p className="text-[11px] text-slate-500">Logged sessions vs intermediate baseline</p>
                </div>
                <button
                  onClick={() => setActiveView('analytics')}
                  className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Full analytics
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <ChartLine
                data={trendSeries}
                metricLabel={summary.primaryMetricLabel}
                unit={summary.primaryMetricUnit}
                secondaryLabel="Baseline"
              />
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <h2 className="text-sm font-semibold text-white">Weekly load volume</h2>
              <p className="text-[11px] text-slate-500 mb-2">Last 4 rolling weeks</p>
              <ChartBar data={weeklyBuckets} unit="AU" height={190} />
            </div>
          </div>

          {/* Radar + Active Goals + Recent Sessions */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <h2 className="text-sm font-semibold text-white mb-4">Benchmark profile</h2>
              {radarData.length >= 3 ? (
                <ChartRadar
                  data={radarData}
                  size={250}
                  label="Current avg"
                  benchmarkLabel="Elite benchmark"
                />
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Log more sport metrics to plot benchmark radar.
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Recent sessions</h2>
                <button
                  onClick={() => setActiveView('sessions')}
                  className="text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  View all
                </button>
              </div>

              {recentSessions.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No sessions logged for this sport.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                        <th className="pb-2.5 font-medium">Session</th>
                        <th className="pb-2.5 font-medium">Date</th>
                        <th className="pb-2.5 font-medium text-right">Duration</th>
                        <th className="pb-2.5 font-medium text-right">Load</th>
                        <th className="pb-2.5 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {recentSessions.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 pr-3 font-medium text-slate-200 max-w-[200px] truncate">
                            {s.title}
                          </td>
                          <td className="py-3 pr-3 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                            {s.date}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono text-slate-300 tabular-nums">
                            {s.durationMinutes}m
                          </td>
                          <td className="py-3 pr-3 text-right font-mono text-slate-300 tabular-nums">
                            {Math.round(s.durationMinutes * s.intensityRpe)}
                          </td>
                          <td className="py-3 text-right">
                            <Badge
                              variant={
                                s.status === 'Approved'
                                  ? 'emerald'
                                  : s.status === 'Flagged'
                                  ? 'rose'
                                  : 'amber'
                              }
                              dot
                            >
                              {s.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeGoals.length > 0 && (
                <div className="mt-6 border-t border-slate-800/70 pt-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-300">Active goals</h3>
                    <button
                      onClick={() => setActiveView('goals')}
                      className="text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {activeGoals.map((g) => {
                      const pct =
                        g.targetValue > 0
                          ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100))
                          : 0;
                      return (
                        <div key={g.id} className="rounded-lg border border-slate-800 bg-slate-900/40 p-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-slate-200">{g.title}</span>
                            <span className="font-mono text-emerald-400 tabular-nums shrink-0">
                              {pct}%
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                            <span>
                              {g.currentValue} / {g.targetValue} {g.unit}
                            </span>
                            <span>{g.targetDate}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

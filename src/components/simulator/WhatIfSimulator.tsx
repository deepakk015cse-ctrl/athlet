import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { SimulationParams, SimulationResult } from '../../types';

const DEFAULT_PARAMS: SimulationParams = {
  weeklyVolumeHours: 10,
  strengthSessionsPerWeek: 3,
  sprintDrillIntensity: 7,
  recoverySleepHours: 8,
  nutritionAdherence: 85,
  taperingDays: 2,
};

export const WhatIfSimulator: React.FC = () => {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiPost<{ result: SimulationResult }>('/api/simulation', params);
        setResult(res.result);
      } catch {
        // Keep last result on transient error
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [params]);

  const sliders: Array<{
    key: keyof SimulationParams;
    label: string;
    min: number;
    max: number;
    step: number;
    unit: string;
  }> = [
    { key: 'weeklyVolumeHours', label: 'Weekly training volume', min: 2, max: 28, step: 0.5, unit: 'hrs' },
    { key: 'strengthSessionsPerWeek', label: 'Strength sessions', min: 0, max: 8, step: 1, unit: '/ wk' },
    { key: 'sprintDrillIntensity', label: 'High-speed intensity', min: 1, max: 10, step: 0.5, unit: '/ 10' },
    { key: 'recoverySleepHours', label: 'Average sleep', min: 5, max: 10, step: 0.5, unit: 'hrs' },
    { key: 'nutritionAdherence', label: 'Fueling consistency', min: 40, max: 100, step: 5, unit: '%' },
    { key: 'taperingDays', label: 'Pre-event taper', min: 0, max: 10, step: 1, unit: 'days' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">What-if simulator</h1>
          <p className="mt-1 text-xs text-slate-400">
            Impulse-response planning model · Estimates only
          </p>
        </div>

        <button
          onClick={() => setParams(DEFAULT_PARAMS)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-6 space-y-5 lg:col-span-3">
          {sliders.map((s) => (
            <div key={s.key}>
              <div className="mb-2 flex items-center justify-between text-xs">
                <label className="text-slate-300 font-medium">{s.label}</label>
                <span className="font-mono text-white tabular-nums">
                  {params[s.key]} {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={params[s.key]}
                onChange={(e) =>
                  setParams((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-6 flex flex-col justify-between gap-6 lg:col-span-2">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-white">Modeled outcome</h2>
              <span className="text-[11px] text-slate-500">{loading ? 'Updating...' : 'Estimated'}</span>
            </div>

            {result && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[11px] text-slate-400">Match output delta</div>
                  <div
                    className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                      result.modeledMatchOutputDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {result.modeledMatchOutputDelta >= 0 ? '+' : ''}
                    {result.modeledMatchOutputDelta}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Fatigue index</div>
                  <div className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                    {result.modeledFatigueIndex}/100
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">100m sprint delta</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                    {result.modeledSprintDelta}s
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">VO2 max delta</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                    {result.modeledVo2MaxDelta >= 0 ? '+' : ''}
                    {result.modeledVo2MaxDelta}
                  </div>
                </div>
              </div>
            )}

            {result && (
              <div className="border-t border-slate-800/80 pt-4 space-y-2 text-xs">
                <div className="text-slate-200 font-medium">{result.injuryRiskChange}</div>
                <p className="text-slate-400 leading-relaxed">{result.summaryRecommendation}</p>
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            {result?.disclaimer || 'Modeled equation output for planning only.'}
          </p>
        </div>
      </div>
    </div>
  );
};

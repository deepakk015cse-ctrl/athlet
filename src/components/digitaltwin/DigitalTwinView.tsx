import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { apiGet } from '../../lib/api';
import { DigitalTwinData } from '../../types';
import { ChartRadar } from '../common/ChartRadar';
import { EmptyState } from '../common/EmptyState';
import { Badge } from '../common/Badge';

export const DigitalTwinView: React.FC = () => {
  const { selectedSportId, setActiveView } = useAthlix();
  const [twin, setTwin] = useState<DigitalTwinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ twin: DigitalTwinData }>(
        `/api/digital-twin?sport=${encodeURIComponent(selectedSportId)}`
      );
      setTwin(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedSportId]);

  const radar = twin?.kineticZones
    ? [
        { label: 'Cardio', value: twin.kineticZones.cardiovascular, benchmark: 85 },
        { label: 'Lower Chain', value: twin.kineticZones.lowerKineticChain, benchmark: 85 },
        { label: 'Upper Power', value: twin.kineticZones.upperBodyPower, benchmark: 82 },
        { label: 'Reaction', value: twin.kineticZones.neuromuscularReaction, benchmark: 86 },
        { label: 'Core', value: twin.kineticZones.coreStability, benchmark: 84 },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Digital twin</h1>
          <p className="mt-1 text-xs text-slate-400">
            Heuristic workload & kinetic estimate from stored training sessions
          </p>
        </div>

        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Recalculate
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {twin && !twin.hasSufficientData ? (
        <EmptyState
          icon={Activity}
          title="Insufficient session data"
          description="Log training sessions with duration, RPE, and sport metrics to generate a modeled profile."
          primaryLabel="Log Session"
          onPrimary={() => setActiveView('sessions')}
        />
      ) : (
        twin && (
          <>
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-2.5 text-xs text-amber-200/90">
              Modeled estimate · {twin.disclaimer}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: 'Stamina index', value: twin.staminaScore },
                { label: 'Power index', value: twin.powerScore },
                { label: 'Agility index', value: twin.agilityScore },
                { label: 'Readiness', value: twin.recoveryReadiness, unit: '%' },
              ].map((k) => (
                <div key={k.label} className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-4">
                  <div className="text-xs text-slate-400">{k.label}</div>
                  <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                    {k.value ?? '—'}
                    {k.unit && k.value !== null ? k.unit : ''}
                  </div>
                </div>
              ))}
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-4">
                <div className="text-xs text-slate-400">Load ratio (ACWR)</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                  {twin.acuteChronicRatio ?? '—'}
                </div>
                <div className="mt-1">
                  <Badge
                    variant={
                      twin.injuryRiskIndex === 'Low'
                        ? 'emerald'
                        : twin.injuryRiskIndex === 'Moderate'
                        ? 'amber'
                        : twin.injuryRiskIndex === 'Insufficient Data'
                        ? 'slate'
                        : 'rose'
                    }
                    dot
                  >
                    {twin.injuryRiskIndex}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <h2 className="text-sm font-semibold text-white mb-4">Kinetic balance</h2>
                <ChartRadar
                  data={radar}
                  size={250}
                  label="Estimated profile"
                  benchmarkLabel="Target"
                />
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 space-y-5">
                <div>
                  <h2 className="text-sm font-semibold text-white mb-3">Strengths</h2>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {twin.strengths.map((s) => (
                      <li key={s} className="border-b border-slate-800/60 pb-2">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white mb-3">Focus areas</h2>
                  <ul className="space-y-2 text-xs text-slate-400">
                    {twin.improvementAreas.map((a) => (
                      <li key={a} className="border-b border-slate-800/60 pb-2">
                        {a}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="text-xs text-slate-400 pt-1">
                  <span className="font-medium text-slate-200">Load note: </span>
                  {twin.modeledEstimates.loadGuidance}
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
};

import React from 'react';
import { Printer } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';

export const ReportsView: React.FC = () => {
  const { user, sessions, results, goals, records, dashboard } = useAthlix();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Reports</h1>
          <p className="mt-1 text-xs text-slate-400">
            Printable performance summary generated from your stored records
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer self-start sm:self-auto"
        >
          <Printer className="h-3.5 w-3.5" />
          Export PDF / Print
        </button>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-6 space-y-6">
        <div className="border-b border-slate-800 pb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{user?.name} — Performance Report</h2>
            <p className="text-xs text-slate-400 capitalize">
              {user?.sport} {user?.position ? `· ${user.position}` : ''}{' '}
              {user?.club ? `· ${user.club}` : ''}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">
            Generated {new Date().toISOString().slice(0, 10)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-400">Sessions logged</div>
            <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
              {sessions.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">7-day load</div>
            <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
              {dashboard?.summary.acuteLoad7d ?? 0} AU
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Competition results</div>
            <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
              {results.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Active / done goals</div>
            <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
              {goals.filter((g) => g.status === 'In Progress').length} /{' '}
              {goals.filter((g) => g.status === 'Completed').length}
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-2">Personal best records</h3>
          {records.length === 0 ? (
            <p className="text-xs text-slate-500">No records recorded.</p>
          ) : (
            <div className="divide-y divide-slate-800/60 text-xs">
              {records.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5">
                  <span className="text-slate-200">{r.title}</span>
                  <span className="font-mono text-emerald-400 tabular-nums">
                    {r.valueText} · {r.recordedDate}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-2">Recent competition results</h3>
          {results.length === 0 ? (
            <p className="text-xs text-slate-500">No competition results recorded.</p>
          ) : (
            <div className="divide-y divide-slate-800/60 text-xs">
              {results.slice(0, 8).map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5">
                  <span className="text-slate-200">
                    {r.tournament} vs {r.opponentOrDivision}
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {r.result} ({r.scoreOrTime})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

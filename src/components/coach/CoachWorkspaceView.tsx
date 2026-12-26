import React, { useEffect, useState } from 'react';
import { Plus, Check, Flag, Users } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { apiGet, apiPost } from '../../lib/api';
import { TrainingSession, TeamItem } from '../../types';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { EmptyState } from '../common/EmptyState';

interface CoachOverview {
  teams: TeamItem[];
  pendingReviews: TrainingSession[];
  roster: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    sportId: string;
    position: string;
    sessionCount: number;
    acuteLoad7d: number;
    acwr: number | null;
    injuryRisk: string;
  }>;
}

export const CoachWorkspaceView: React.FC = () => {
  const { user, sports, notify, setActiveView } = useAthlix();
  const [data, setData] = useState<CoachOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teamModal, setTeamModal] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamSport, setTeamSport] = useState(sports[0]?.id || 'football');
  const [teamDivision, setTeamDivision] = useState('Development Division');
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});

  const allowed = user?.role === 'coach' || user?.role === 'academy_admin';

  const load = async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<CoachOverview>('/api/coach/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load coach workspace');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [allowed]);

  const handleReview = async (sessionId: number, status: 'Approved' | 'Flagged') => {
    await apiPost(`/api/sessions/${sessionId}/review`, {
      status,
      coachFeedback: feedbackMap[sessionId]?.trim() || undefined,
    });
    notify(`Session ${status.toLowerCase()}`);
    await load();
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiPost('/api/teams', {
      name: teamName.trim(),
      sportId: teamSport,
      division: teamDivision.trim(),
    });
    setTeamModal(false);
    setTeamName('');
    notify('Team created');
    await load();
  };

  if (!allowed) {
    return (
      <EmptyState
        icon={Users}
        title="Coach access required"
        description="Your current account role does not include squad management or session review permissions."
        primaryLabel="Return to Dashboard"
        onPrimary={() => setActiveView('dashboard')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Coach workspace</h1>
          <p className="mt-1 text-xs text-slate-400">
            Squads, pending session reviews, and athlete load monitoring
          </p>
        </div>

        <button
          onClick={() => setTeamModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          New Squad
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="h-40 rounded-xl border border-slate-800 bg-[#0c1425] animate-pulse" />
      ) : (
        data && (
          <>
            {/* Summary row */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <div className="text-xs text-slate-400">Active squads</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                  {data.teams.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <div className="text-xs text-slate-400">Roster members</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                  {data.roster.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                <div className="text-xs text-slate-400">Pending reviews</div>
                <div className="mt-2 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
                  {data.pendingReviews.length}
                </div>
              </div>
            </div>

            {/* Pending Review Queue */}
            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <h2 className="text-sm font-semibold text-white mb-4">Pending session reviews</h2>
              {data.pendingReviews.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">All submitted sessions have been reviewed.</p>
              ) : (
                <div className="space-y-3">
                  {data.pendingReviews.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900/40 p-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white">{s.title}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {s.athleteName} · {s.date} · {s.durationMinutes} min · RPE {s.intensityRpe}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={feedbackMap[s.id] ?? ''}
                          onChange={(e) =>
                            setFeedbackMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                          placeholder="Feedback note..."
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none w-44"
                        />
                        <button
                          onClick={() => handleReview(s.id, 'Approved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          onClick={() => handleReview(s.id, 'Flagged')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          Flag
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Squads */}
            {data.teams.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.teams.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5"
                  >
                    <div className="text-sm font-semibold text-white">{t.name}</div>
                    <div className="mt-1 text-xs text-slate-400 capitalize">
                      {t.sportId} · {t.division}
                    </div>
                    <div className="mt-4 font-mono text-xs text-slate-500">
                      {t.memberCount ?? 0} assigned members
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Roster Table */}
            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <h2 className="text-sm font-semibold text-white mb-4">Athlete workload roster</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                      <th className="pb-2.5 font-medium">Member</th>
                      <th className="pb-2.5 font-medium">Sport</th>
                      <th className="pb-2.5 font-medium text-right">Sessions</th>
                      <th className="pb-2.5 font-medium text-right">7d Load</th>
                      <th className="pb-2.5 font-medium text-right">ACWR</th>
                      <th className="pb-2.5 font-medium text-right">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {data.roster.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3">
                          <div className="font-medium text-slate-100">{r.name}</div>
                          <div className="text-[11px] text-slate-500">{r.position}</div>
                        </td>
                        <td className="py-3 text-slate-300 capitalize">{r.sportId}</td>
                        <td className="py-3 text-right font-mono text-slate-300 tabular-nums">
                          {r.sessionCount}
                        </td>
                        <td className="py-3 text-right font-mono text-white tabular-nums">
                          {r.acuteLoad7d}
                        </td>
                        <td className="py-3 text-right font-mono text-slate-300 tabular-nums">
                          {r.acwr ?? '—'}
                        </td>
                        <td className="py-3 text-right">
                          <Badge
                            variant={
                              r.injuryRisk === 'Low'
                                ? 'emerald'
                                : r.injuryRisk === 'Moderate'
                                ? 'amber'
                                : r.injuryRisk === 'Insufficient Data'
                                ? 'slate'
                                : 'rose'
                            }
                            dot
                          >
                            {r.injuryRisk}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      )}

      <Modal isOpen={teamModal} onClose={() => setTeamModal(false)} title="Create squad">
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Squad name</label>
            <input
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="U-21 Performance Squad"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Sport</label>
              <select
                value={teamSport}
                onChange={(e) => setTeamSport(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Division</label>
              <input
                required
                value={teamDivision}
                onChange={(e) => setTeamDivision(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTeamModal(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              Create Squad
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

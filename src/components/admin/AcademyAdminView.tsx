import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { apiGet, apiPatch } from '../../lib/api';
import { UserRole } from '../../types';
import { EmptyState } from '../common/EmptyState';

interface AdminOverview {
  metrics: {
    totalUsers: number;
    athletesCount: number;
    coachesCount: number;
    scoutsCount: number;
    teamsCount: number;
    sessionsCount: number;
    resultsCount: number;
    recordsCount: number;
  };
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: UserRole;
    status: string;
    verified: boolean;
    sportId: string;
    club: string;
  }>;
}

export const AcademyAdminView: React.FC = () => {
  const { user, notify, setActiveView } = useAthlix();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === 'academy_admin';

  const load = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<AdminOverview>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [isAdmin]);

  const changeRole = async (id: number, role: UserRole) => {
    await apiPatch(`/api/admin/users/${id}/role`, { role });
    notify('Role updated');
    await load();
  };

  const toggleVerify = async (id: number, role: UserRole, verified: boolean) => {
    await apiPatch(`/api/admin/users/${id}/role`, { role, verified });
    notify(verified ? 'Member verified' : 'Verification removed', 'info');
    await load();
  };

  if (!isAdmin) {
    return (
      <EmptyState
        icon={Shield}
        title="Admin permissions required"
        description="Only academy administrators can manage member roles and organization directories."
        primaryLabel="Return to Dashboard"
        onPrimary={() => setActiveView('dashboard')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Admin console</h1>
        <p className="mt-1 text-xs text-slate-400">
          Member roles, verification, and platform records
        </p>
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Total members', val: data.metrics.totalUsers },
                { label: 'Squads', val: data.metrics.teamsCount },
                { label: 'Logged sessions', val: data.metrics.sessionsCount },
                { label: 'Results & records', val: data.metrics.resultsCount + data.metrics.recordsCount },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
                  <div className="text-xs text-slate-400">{m.label}</div>
                  <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                    {m.val}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5">
              <h2 className="text-sm font-semibold text-white mb-4">Organization directory</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                      <th className="pb-2.5 font-medium">Member</th>
                      <th className="pb-2.5 font-medium">Sport</th>
                      <th className="pb-2.5 font-medium">Role</th>
                      <th className="pb-2.5 font-medium text-right">Verified</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {data.users.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3">
                          <div className="font-medium text-slate-100">{m.name}</div>
                          <div className="text-[11px] text-slate-500">{m.email}</div>
                        </td>
                        <td className="py-3 text-slate-300 capitalize">{m.sportId}</td>
                        <td className="py-3">
                          <select
                            value={m.role}
                            onChange={(e) => changeRole(m.id, e.target.value as UserRole)}
                            className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                          >
                            <option value="athlete">Athlete</option>
                            <option value="coach">Coach</option>
                            <option value="scout">Scout</option>
                            <option value="academy_admin">Admin</option>
                          </select>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => toggleVerify(m.id, m.role, !m.verified)}
                            className={`text-xs font-medium cursor-pointer ${
                              m.verified ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
                            }`}
                          >
                            {m.verified ? 'Verified' : 'Verify'}
                          </button>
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
    </div>
  );
};

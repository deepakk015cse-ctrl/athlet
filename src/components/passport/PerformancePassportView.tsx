import React, { useEffect, useState } from 'react';
import { Copy, Printer, Plus, Trash2, ShieldCheck } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { apiGet, apiPatch, apiPost, apiDelete } from '../../lib/api';
import { PassportVisibility, PerformanceRecord } from '../../types';
import { Avatar } from '../common/Avatar';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';

interface PassportResponse {
  passport: {
    id: number;
    passportCode: string;
    visibility: PassportVisibility;
    shareBiometrics: boolean;
    shareRawGps: boolean;
    shareContact: boolean;
    shareMedical: boolean;
  } | null;
  permissions: Array<{ id: number; granteeRole: string; accessLevel: string; createdAt: string }>;
  records: PerformanceRecord[];
  summary: { sessionsLogged: number; verifiedRecords: number; acwr: number | null };
}

export const PerformancePassportView: React.FC = () => {
  const { user, notify, createRecord, deleteRecord, selectedSportId, sports } = useAthlix();
  const [data, setData] = useState<PassportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [recordOpen, setRecordOpen] = useState(false);

  // Add record form
  const [title, setTitle] = useState('');
  const [metricLabel, setMetricLabel] = useState('');
  const [valueText, setValueText] = useState('');
  const [recordedDate, setRecordedDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PerformanceRecord['verifiedMethod']>('Self-Reported');
  const [authority, setAuthority] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiGet<PassportResponse>('/api/passport');
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateSetting = async (patch: Record<string, unknown>) => {
    await apiPatch('/api/passport', patch);
    await load();
    notify('Sharing settings saved');
  };

  const addPermission = async (granteeRole: 'scout' | 'coach' | 'academy_admin') => {
    await apiPost('/api/passport/permissions', { granteeRole, accessLevel: 'verified_summary' });
    await load();
    notify('Permission granted');
  };

  const revokePermission = async (id: number) => {
    await apiDelete(`/api/passport/permissions/${id}`);
    await load();
    notify('Permission revoked', 'info');
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    await createRecord({
      sportId: selectedSportId,
      title: title.trim(),
      metricLabel: metricLabel.trim(),
      valueText: valueText.trim(),
      recordedDate,
      verifiedMethod: method,
      authority: authority.trim() || undefined,
    });
    setRecordOpen(false);
    setTitle('');
    setMetricLabel('');
    setValueText('');
    setAuthority('');
    await load();
  };

  const copyCode = async () => {
    if (!data?.passport?.passportCode) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/?passport=${data.passport.passportCode}`
      );
      notify('Passport link copied');
    } catch {
      notify('Copy unavailable', 'info');
    }
  };

  const passport = data?.passport;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Performance passport</h1>
          <p className="mt-1 text-xs text-slate-400">
            Verified records, visibility controls, and role permissions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setRecordOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Record
          </button>
          <button
            onClick={copyCode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Passport Card */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-5">
          <div className="flex items-center gap-4">
            <Avatar src={user?.avatar} name={user?.name || 'Athlete'} size="xl" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-white">{user?.name}</h2>
                {user?.verified && <ShieldCheck className="h-4 w-4 text-emerald-400" />}
              </div>
              <div className="mt-0.5 text-xs text-slate-400 capitalize">
                {user?.sport} {user?.position ? `· ${user.position}` : ''}{' '}
                {user?.club ? `· ${user.club}` : ''}
              </div>
              {passport && (
                <div className="mt-1.5 font-mono text-[11px] text-emerald-400">
                  ID: {passport.passportCode}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 text-right">
            <div>
              <div className="font-mono text-xl font-semibold text-white tabular-nums">
                {data?.summary.sessionsLogged ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">Sessions</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold text-emerald-400 tabular-nums">
                {data?.summary.verifiedRecords ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">Verified</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold text-white tabular-nums">
                {data?.summary.acwr ?? '—'}
              </div>
              <div className="text-[11px] text-slate-500">ACWR</div>
            </div>
          </div>
        </div>

        {/* Records List */}
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-white mb-3">Personal records</h3>
          {loading ? (
            <p className="text-xs text-slate-500">Loading records...</p>
          ) : !data || data.records.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No personal best records added yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                    <th className="pb-2 font-medium">Record</th>
                    <th className="pb-2 font-medium">Metric</th>
                    <th className="pb-2 font-medium">Mark</th>
                    <th className="pb-2 font-medium">Method</th>
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium text-right no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {data.records.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 font-medium text-slate-100">{r.title}</td>
                      <td className="py-3 text-slate-400">{r.metricLabel}</td>
                      <td className="py-3 font-mono text-emerald-400 tabular-nums">{r.valueText}</td>
                      <td className="py-3">
                        <Badge variant={r.verified ? 'emerald' : 'slate'} dot>
                          {r.verifiedMethod}
                        </Badge>
                      </td>
                      <td className="py-3 font-mono text-slate-400 tabular-nums">{r.recordedDate}</td>
                      <td className="py-3 text-right no-print">
                        <button
                          onClick={async () => {
                            await deleteRecord(r.id);
                            await load();
                          }}
                          className="rounded p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          aria-label="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Privacy & Sharing Controls */}
      {passport && (
        <div className="grid gap-5 lg:grid-cols-2 no-print">
          <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">Visibility & data toggles</h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Discovery visibility</label>
              <select
                value={passport.visibility}
                onChange={(e) => updateSetting({ visibility: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="public">Public discovery</option>
                <option value="scout_only">Verified scouts & coaches</option>
                <option value="academy_only">Academy staff only</option>
                <option value="private">Private (only me)</option>
              </select>
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                { key: 'shareBiometrics', label: 'Share heart rate & biometric averages', val: passport.shareBiometrics },
                { key: 'shareRawGps', label: 'Share raw GPS workload logs', val: passport.shareRawGps },
                { key: 'shareContact', label: 'Share contact email with scouts', val: passport.shareContact },
                { key: 'shareMedical', label: 'Share medical clearance notes', val: passport.shareMedical },
              ].map((t) => (
                <label
                  key={t.key}
                  className="flex items-center justify-between border-b border-slate-800/60 pb-2 text-xs text-slate-300 cursor-pointer"
                >
                  <span>{t.label}</span>
                  <input
                    type="checkbox"
                    checked={t.val}
                    onChange={(e) => updateSetting({ [t.key]: e.target.checked })}
                    className="accent-emerald-500"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Role grants</h3>
              <button
                onClick={() => addPermission('scout')}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                + Grant Scout
              </button>
            </div>
            {data.permissions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No explicit role grants configured. Discovery follows your visibility setting above.
              </p>
            ) : (
              <div className="space-y-2">
                {data.permissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs"
                  >
                    <span className="capitalize text-slate-200">
                      {perm.granteeRole.replace('_', ' ')} · {perm.accessLevel.replace('_', ' ')}
                    </span>
                    <button
                      onClick={() => revokePermission(perm.id)}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal isOpen={recordOpen} onClose={() => setRecordOpen(false)} title="Add personal record">
        <form onSubmit={handleCreateRecord} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="100m Sprint Personal Best"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Metric</label>
              <input
                required
                value={metricLabel}
                onChange={(e) => setMetricLabel(e.target.value)}
                placeholder="100m Time"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Recorded value</label>
              <input
                required
                value={valueText}
                onChange={(e) => setValueText(e.target.value)}
                placeholder="10.74 s"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Date</label>
              <input
                type="date"
                required
                value={recordedDate}
                onChange={(e) => setRecordedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Verification</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PerformanceRecord['verifiedMethod'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {['Self-Reported', 'Laser Gate', 'GPS Tracker', 'Official Referee Log', 'Lab Spirometry'].map(
                  (m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-slate-500">
              Sport: {sports.find((s) => s.id === selectedSportId)?.name || selectedSportId}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRecordOpen(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                Save Record
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

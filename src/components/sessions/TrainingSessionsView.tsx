import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Edit3, ClipboardList } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { SessionType, TrainingSession } from '../../types';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { Badge } from '../common/Badge';

const SESSION_TYPES: SessionType[] = [
  'Training',
  'Match / Competition',
  'Recovery / Rehab',
  'Fitness Assessment',
  'Tactical Drill',
];

export const TrainingSessionsView: React.FC = () => {
  const {
    sessions,
    sports,
    selectedSportId,
    createSession,
    updateSession,
    deleteSession,
    loadSampleData,
  } = useAthlix();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TrainingSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TrainingSession | null>(null);

  // Form state
  const [sportId, setSportId] = useState(selectedSportId);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sessionType, setSessionType] = useState<SessionType>('Training');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [intensityRpe, setIntensityRpe] = useState(7);
  const [heartRateAvg, setHeartRateAvg] = useState('');
  const [notes, setNotes] = useState('');
  const [device, setDevice] = useState('Manual Log');
  const [metricsInput, setMetricsInput] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const formSport = sports.find((s) => s.id === sportId);

  const openCreate = () => {
    setEditing(null);
    setSportId(selectedSportId);
    setTitle('');
    setDate(new Date().toISOString().slice(0, 10));
    setSessionType('Training');
    setDurationMinutes(60);
    setIntensityRpe(7);
    setHeartRateAvg('');
    setNotes('');
    setDevice('Manual Log');
    setMetricsInput({});
    setModalOpen(true);
  };

  const openEdit = (s: TrainingSession) => {
    setEditing(s);
    setSportId(s.sportId);
    setTitle(s.title);
    setDate(s.date);
    setSessionType(s.sessionType);
    setDurationMinutes(s.durationMinutes);
    setIntensityRpe(s.intensityRpe);
    setHeartRateAvg(s.heartRateAvg ? String(s.heartRateAvg) : '');
    setNotes(s.notes || '');
    setDevice(s.verifiedByDevice || 'Manual Log');
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(s.metrics)) next[k] = String(v);
    setMetricsInput(next);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedMetrics: Record<string, number> = {};
      for (const [k, v] of Object.entries(metricsInput)) {
        const num = Number(v);
        if (v.trim() !== '' && Number.isFinite(num)) parsedMetrics[k] = num;
      }
      const payload = {
        sportId,
        title: title.trim(),
        date,
        sessionType,
        durationMinutes: Number(durationMinutes),
        intensityRpe: Number(intensityRpe),
        heartRateAvg: heartRateAvg.trim() ? Number(heartRateAvg) : null,
        notes: notes.trim() || undefined,
        verifiedByDevice: device.trim() || 'Manual Log',
        metrics: parsedMetrics,
      };
      if (editing) {
        await updateSession(editing.id, payload);
      } else {
        await createSession(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      const matchType = typeFilter === 'All' || s.sessionType === typeFilter;
      const matchQ =
        !query.trim() ||
        s.title.toLowerCase().includes(query.toLowerCase()) ||
        s.sportId.toLowerCase().includes(query.toLowerCase());
      return matchType && matchQ;
    });
  }, [sessions, query, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Training log</h1>
          <p className="mt-1 text-xs text-slate-400">
            {sessions.length} recorded {sessions.length === 1 ? 'session' : 'sessions'}
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          Log Session
        </button>
      </div>

      {/* Filters */}
      {sessions.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sessions..."
              className="w-full rounded-lg border border-slate-800 bg-[#0c1425] pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-800 bg-[#0c1425] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="All">All types</option>
            {SESSION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      )}

      {sessions.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No training sessions yet"
          description="Record workouts, matches, and assessments to build workload trends and benchmark comparisons."
          primaryLabel="Log Session"
          onPrimary={openCreate}
          secondaryLabel="Load Sample Data"
          onSecondary={loadSampleData}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0c1425]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                  <th className="px-5 py-3 font-medium">Session</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Duration</th>
                  <th className="px-4 py-3 font-medium text-right">RPE</th>
                  <th className="px-4 py-3 font-medium text-right">Load</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-100">{s.title}</div>
                      <div className="text-[11px] text-slate-500 capitalize">
                        {s.sportId} · {s.verifiedByDevice}
                      </div>
                      {s.coachFeedback && (
                        <div className="mt-1 text-[11px] text-emerald-400">
                          Coach: {s.coachFeedback}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                      {s.date}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300 whitespace-nowrap">{s.sessionType}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {s.durationMinutes}m
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {s.intensityRpe}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-white tabular-nums">
                      {Math.round(s.durationMinutes * s.intensityRpe)}
                    </td>
                    <td className="px-4 py-3.5">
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
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(s)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                        aria-label="Edit session"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(s)}
                        className="ml-1 rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400 cursor-pointer"
                        aria-label="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-500">
                      No sessions match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit session' : 'Log training session'}
        maxWidth="2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="High-velocity sprint block"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Sport</label>
              <select
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Type</label>
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value as SessionType)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {SESSION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Source</label>
              <input
                value={device}
                onChange={(e) => setDevice(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Duration (min)</label>
              <input
                type="number"
                min={5}
                max={600}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">RPE (1–10)</label>
              <input
                type="number"
                step="0.5"
                min={1}
                max={10}
                required
                value={intensityRpe}
                onChange={(e) => setIntensityRpe(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Avg HR (bpm)</label>
              <input
                type="number"
                min={40}
                max={230}
                value={heartRateAvg}
                onChange={(e) => setHeartRateAvg(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {formSport && formSport.metrics.length > 0 && (
            <div className="border-t border-slate-800 pt-4">
              <div className="text-xs font-medium text-slate-300 mb-3">
                {formSport.name} metrics
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {formSport.metrics.map((m) => (
                  <div key={m.id}>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {m.label} ({m.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={metricsInput[m.id] ?? ''}
                      onChange={(e) =>
                        setMetricsInput((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      placeholder={String(m.benchmarkIntermediate)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Session'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteSession(deleteTarget.id)}
        title="Delete session"
        message={`Remove "${deleteTarget?.title}" permanently from your training log?`}
      />
    </div>
  );
};

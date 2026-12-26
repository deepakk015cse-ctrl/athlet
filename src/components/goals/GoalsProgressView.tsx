import React, { useState } from 'react';
import { Plus, Target, Trash2, CheckCircle2 } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { PerformanceGoal } from '../../types';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { Badge } from '../common/Badge';

const CATEGORIES: PerformanceGoal['category'][] = [
  'Speed',
  'Endurance',
  'Power',
  'Technique',
  'Match Impact',
];

export const GoalsProgressView: React.FC = () => {
  const { goals, sports, selectedSportId, createGoal, updateGoal, deleteGoal } = useAthlix();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PerformanceGoal | null>(null);

  const [sportId, setSportId] = useState(selectedSportId);
  const [title, setTitle] = useState('');
  const [metricLabel, setMetricLabel] = useState('');
  const [currentValue, setCurrentValue] = useState('0');
  const [targetValue, setTargetValue] = useState('10');
  const [unit, setUnit] = useState('km/h');
  const [targetDate, setTargetDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [category, setCategory] = useState<PerformanceGoal['category']>('Speed');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createGoal({
        sportId,
        title: title.trim(),
        metricKey: metricLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'custom_metric',
        metricLabel: metricLabel.trim(),
        currentValue: Number(currentValue),
        targetValue: Number(targetValue),
        unit: unit.trim(),
        startDate: new Date().toISOString().slice(0, 10),
        targetDate,
        category,
      });
      setModalOpen(false);
      setTitle('');
      setMetricLabel('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Goals & progress</h1>
          <p className="mt-1 text-xs text-slate-400">
            {goals.filter((g) => g.status === 'In Progress').length} active ·{' '}
            {goals.filter((g) => g.status === 'Completed').length} completed
          </p>
        </div>

        <button
          onClick={() => {
            setSportId(selectedSportId);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          New Goal
        </button>
      </div>

      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals set"
          description="Create measurable metric targets with deadlines to track progress over the season."
          primaryLabel="Create Goal"
          onPrimary={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const pct =
              g.targetValue > 0
                ? Math.max(0, Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)))
                : 0;
            return (
              <div
                key={g.id}
                className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white">{g.title}</h3>
                      <div className="mt-1 text-[11px] text-slate-500 capitalize">
                        {g.sportId} · {g.category} · Due {g.targetDate}
                      </div>
                    </div>
                    <Badge
                      variant={
                        g.status === 'Completed'
                          ? 'emerald'
                          : g.status === 'Overdue'
                          ? 'rose'
                          : 'blue'
                      }
                      dot
                    >
                      {g.status}
                    </Badge>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-baseline justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-200">
                        {g.currentValue} / {g.targetValue} {g.unit}
                      </span>
                      <span className="text-emerald-400">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/70 pt-3">
                  <button
                    onClick={() =>
                      updateGoal(g.id, {
                        status: g.status === 'Completed' ? 'In Progress' : 'Completed',
                        currentValue: g.status === 'Completed' ? g.currentValue : g.targetValue,
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {g.status === 'Completed' ? 'Reopen' : 'Mark Complete'}
                  </button>
                  <button
                    onClick={() => setDeleteTarget(g)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400 cursor-pointer"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create goal">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Goal title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Reach 35.0 km/h top speed"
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
                placeholder="Top Speed"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PerformanceGoal['category'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Current</label>
              <input
                type="number"
                step="any"
                required
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Target</label>
              <input
                type="number"
                step="any"
                required
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Unit</label>
              <input
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Target date</label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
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
              {saving ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteGoal(deleteTarget.id)}
        title="Delete goal"
        message={`Remove "${deleteTarget?.title}"?`}
      />
    </div>
  );
};

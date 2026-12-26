import React, { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { SportDefinition } from '../../types';
import { Modal } from '../common/Modal';

export const SportsCatalogView: React.FC = () => {
  const { sports, selectedSportId, setSelectedSportId, setActiveView, addCustomSport } = useAthlix();
  const [query, setQuery] = useState('');
  const [detailSport, setDetailSport] = useState<SportDefinition | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<SportDefinition['category']>('Team Field');
  const [description, setDescription] = useState('');
  const [metricLabel, setMetricLabel] = useState('');
  const [metricUnit, setMetricUnit] = useState('pts');
  const [saving, setSaving] = useState(false);

  const filtered = sports.filter(
    (s) =>
      !query.trim() ||
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addCustomSport({
        name: name.trim(),
        category,
        description: description.trim() || `${name.trim()} performance schema`,
        positions: ['General'],
        metrics: [
          {
            label: metricLabel.trim() || 'Primary Output',
            unit: metricUnit.trim() || 'pts',
            higherIsBetter: true,
            benchmarkElite: 90,
            benchmarkIntermediate: 65,
            min: 0,
            max: 100,
          },
        ],
      });
      setCreateOpen(false);
      setName('');
      setDescription('');
      setMetricLabel('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Disciplines</h1>
          <p className="mt-1 text-xs text-slate-400">{sports.length} configured sport schemas</p>
        </div>

        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Discipline
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search disciplines..."
          className="w-full rounded-lg border border-slate-800 bg-[#0c1425] pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((s) => {
          const isSelected = s.id === selectedSportId;
          return (
            <div
              key={s.id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                isSelected
                  ? 'border-emerald-500/60 bg-emerald-500/5'
                  : 'border-slate-800/80 bg-[#0c1425] hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{s.name}</h3>
                  <span className="text-[11px] text-slate-500 whitespace-nowrap">{s.category}</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{s.description}</p>
                <div className="mt-3 text-[11px] text-slate-500 font-mono">
                  {s.metrics.length} metrics · {s.positions.length} positions
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800/70 pt-3">
                <button
                  onClick={() => setDetailSport(s)}
                  className="text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  View Schema
                </button>
                <button
                  onClick={() => {
                    setSelectedSportId(s.id);
                    setActiveView('analytics');
                  }}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  {isSelected ? 'Open Analytics' : 'Select'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        isOpen={Boolean(detailSport)}
        onClose={() => setDetailSport(null)}
        title={detailSport?.name || 'Schema'}
        subtitle={detailSport?.category}
        maxWidth="lg"
      >
        {detailSport && (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                    <th className="pb-2 font-medium">Metric</th>
                    <th className="pb-2 font-medium">Unit</th>
                    <th className="pb-2 font-medium text-right">Intermediate</th>
                    <th className="pb-2 font-medium text-right">Elite</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {detailSport.metrics.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 text-slate-200">{m.label}</td>
                      <td className="py-2.5 text-slate-400 font-mono">{m.unit}</td>
                      <td className="py-2.5 text-right font-mono text-slate-300">
                        {m.benchmarkIntermediate}
                      </td>
                      <td className="py-2.5 text-right font-mono text-emerald-400">
                        {m.benchmarkElite}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-800 pt-3">
              <div className="text-[11px] font-medium text-slate-500 mb-1.5">Positions</div>
              <p className="text-xs text-slate-300">{detailSport.positions.join(' · ')}</p>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add custom discipline">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Squash"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SportDefinition['category'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {['Team Field', 'Racket', 'Athletics', 'Court', 'Water', 'Combat'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short sport summary"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Primary metric</label>
              <input
                required
                value={metricLabel}
                onChange={(e) => setMetricLabel(e.target.value)}
                placeholder="Rally Duration"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Unit</label>
              <input
                required
                value={metricUnit}
                onChange={(e) => setMetricUnit(e.target.value)}
                placeholder="sec"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Discipline'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

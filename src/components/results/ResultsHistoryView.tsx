import React, { useState } from 'react';
import { Plus, Trash2, Trophy } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { CompetitionResult } from '../../types';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { Badge } from '../common/Badge';

const OUTCOMES: CompetitionResult['result'][] = [
  'Won',
  'Lost',
  'Draw',
  'Podium (1st)',
  'Podium (2nd)',
  'Podium (3rd)',
  'Completed',
];

export const ResultsHistoryView: React.FC = () => {
  const { results, sports, selectedSportId, createResult, deleteResult } = useAthlix();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CompetitionResult | null>(null);

  const [sportId, setSportId] = useState(selectedSportId);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [tournament, setTournament] = useState('');
  const [opponent, setOpponent] = useState('');
  const [result, setResult] = useState<CompetitionResult['result']>('Won');
  const [scoreOrTime, setScoreOrTime] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createResult({
        sportId,
        date,
        tournament: tournament.trim(),
        opponentOrDivision: opponent.trim(),
        result,
        scoreOrTime: scoreOrTime.trim(),
        notes: notes.trim() || undefined,
      });
      setModalOpen(false);
      setTournament('');
      setOpponent('');
      setScoreOrTime('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Results history</h1>
          <p className="mt-1 text-xs text-slate-400">
            {results.length} competition {results.length === 1 ? 'entry' : 'entries'}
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
          Add Result
        </button>
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No competition results"
          description="Track matches, tournaments, and timed events alongside your training records."
          primaryLabel="Add Result"
          onPrimary={() => setModalOpen(true)}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0c1425]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                  <th className="px-5 py-3 font-medium">Competition</th>
                  <th className="px-4 py-3 font-medium">Opponent / Division</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Score / Mark</th>
                  <th className="px-4 py-3 font-medium">Outcome</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {results.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-100">{r.tournament}</div>
                      <div className="text-[11px] text-slate-500 capitalize">
                        {r.sportId} {r.verified ? '· Verified' : '· Unverified'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">{r.opponentOrDivision}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                      {r.date}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-white tabular-nums">{r.scoreOrTime}</td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          r.result === 'Won' || r.result.startsWith('Podium')
                            ? 'emerald'
                            : r.result === 'Lost'
                            ? 'rose'
                            : 'slate'
                        }
                        dot
                      >
                        {r.result}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => setDeleteTarget(r)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400 cursor-pointer"
                        aria-label="Delete result"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Record result">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Competition</label>
              <input
                required
                value={tournament}
                onChange={(e) => setTournament(e.target.value)}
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Opponent / Event
              </label>
              <input
                required
                value={opponent}
                onChange={(e) => setOpponent(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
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
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Outcome</label>
              <select
                value={result}
                onChange={(e) => setResult(e.target.value as CompetitionResult['result'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {OUTCOMES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Score / Time</label>
              <input
                required
                value={scoreOrTime}
                onChange={(e) => setScoreOrTime(e.target.value)}
                placeholder="3 - 1 or 10.82s"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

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
              {saving ? 'Saving...' : 'Save Result'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteResult(deleteTarget.id)}
        title="Delete result"
        message={`Remove "${deleteTarget?.tournament}" from your competition history?`}
      />
    </div>
  );
};

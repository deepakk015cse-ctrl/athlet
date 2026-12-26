import React, { useEffect, useState } from 'react';
import { Search, Bookmark, Compass, ShieldCheck } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { apiGet, apiPatch } from '../../lib/api';
import { ScoutProspect } from '../../types';
import { Avatar } from '../common/Avatar';
import { EmptyState } from '../common/EmptyState';

export const ScoutDiscoveryView: React.FC = () => {
  const { sports, notify } = useAthlix();
  const [prospects, setProspects] = useState<ScoutProspect[]>([]);
  const [query, setQuery] = useState('');
  const [sportFilter, setSportFilter] = useState('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (sportFilter !== 'all') qs.set('sport', sportFilter);
      if (query.trim()) qs.set('q', query.trim());
      if (onlyBookmarked) qs.set('bookmarked', 'true');
      const res = await apiGet<{ prospects: ScoutProspect[] }>(
        `/api/scouts/prospects?${qs.toString()}`
      );
      setProspects(res.prospects);
      const drafts: Record<number, string> = {};
      for (const p of res.prospects) drafts[p.id] = p.scoutNotes || '';
      setNotesDraft(drafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(load, 180);
    return () => window.clearTimeout(t);
  }, [query, sportFilter, onlyBookmarked]);

  const toggleBookmark = async (p: ScoutProspect) => {
    await apiPatch(`/api/scouts/watchlist/${p.id}`, { bookmarked: !p.isBookmarked });
    notify(!p.isBookmarked ? 'Added to watchlist' : 'Removed from watchlist', 'info');
    await load();
  };

  const saveNote = async (athleteId: number) => {
    await apiPatch(`/api/scouts/watchlist/${athleteId}`, { notes: notesDraft[athleteId] || '' });
    notify('Scout note saved');
  };

  const toggleCompare = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const compared = prospects.filter((p) => selectedIds.includes(p.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Athlete discovery</h1>
          <p className="mt-1 text-xs text-slate-400">
            Authorized passports respecting athlete sharing permissions
          </p>
        </div>

        <button
          onClick={() => setOnlyBookmarked(!onlyBookmarked)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer self-start sm:self-auto ${
            onlyBookmarked
              ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300'
              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" />
          Watchlist only
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, position, or club..."
            className="w-full rounded-lg border border-slate-800 bg-[#0c1425] pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0c1425] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
        >
          <option value="all">All sports</option>
          {sports.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {compared.length >= 2 && (
        <div className="rounded-xl border border-slate-800 bg-[#0c1425] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Comparison ({compared.length})</h2>
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                  <th className="pb-2 font-medium">Athlete</th>
                  <th className="pb-2 font-medium">Sport</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Sessions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {compared.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 text-white font-medium">{c.name}</td>
                    <td className="py-2.5 text-slate-300 capitalize">{c.sportId}</td>
                    <td className="py-2.5 text-slate-300">{c.availabilityStatus}</td>
                    <td className="py-2.5 text-right font-mono text-emerald-400 tabular-nums">
                      {c.sessionCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {loading && prospects.length === 0 ? (
        <div className="h-40 rounded-xl border border-slate-800 bg-[#0c1425] animate-pulse" />
      ) : prospects.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No matching passports"
          description="Athletes who set their Performance Passport visibility to public or scout-only appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {prospects.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={p.avatar} name={p.name} size="lg" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold text-white">{p.name}</h3>
                        {p.verified && (
                          <span title="Verified member">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-slate-400 capitalize">
                        {p.sportId} · {p.position}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleBookmark(p)}
                    className={`rounded-md p-1.5 cursor-pointer ${
                      p.isBookmarked
                        ? 'text-emerald-400'
                        : 'text-slate-500 hover:text-slate-200'
                    }`}
                    aria-label="Toggle bookmark"
                  >
                    <Bookmark className={`h-4 w-4 ${p.isBookmarked ? 'fill-emerald-400' : ''}`} />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(p.keyStats).map(([k, v]) => (
                    <div key={k} className="border-t border-slate-800/70 pt-2">
                      <div className="text-[11px] text-slate-500">{k}</div>
                      <div className="font-mono text-slate-200 tabular-nums">{v}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-2">
                  <textarea
                    rows={2}
                    value={notesDraft[p.id] ?? ''}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({ ...prev, [p.id]: e.target.value }))
                    }
                    placeholder="Private scout note..."
                    className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800/70 pt-3">
                <button
                  onClick={() => toggleCompare(p.id)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  {selectedIds.includes(p.id) ? 'Selected' : 'Compare'}
                </button>
                <button
                  onClick={() => saveNote(p.id)}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

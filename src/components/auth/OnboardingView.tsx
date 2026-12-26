import React, { useState } from 'react';
import { useAthlix } from '../../context/AthlixContext';

export const OnboardingView: React.FC = () => {
  const { user, sports, updateProfile, loadSampleData } = useAthlix();
  const [role, setRole] = useState<'athlete' | 'coach' | 'scout'>(
    user?.role === 'coach' || user?.role === 'scout' ? user.role : 'athlete'
  );
  const [sport, setSport] = useState(user?.sport || sports[0]?.id || 'football');
  const [name, setName] = useState(user?.name || '');
  const [position, setPosition] = useState(user?.position || '');
  const [club, setClub] = useState(user?.club || '');
  const [includeSamples, setIncludeSamples] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const selectedSport = sports.find((s) => s.id === sport);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await updateProfile({
        name: name.trim() || user?.name || 'Athlete',
        sport,
        position: position.trim(),
        club: club.trim(),
        initialRole: user?.role === 'academy_admin' ? undefined : role,
        onboardingComplete: true,
      });
      if (includeSamples) {
        await loadSampleData();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070d19] flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-xl border border-slate-800 bg-[#0c1425] p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 font-bold text-white text-xs">
            A
          </div>
          <span className="text-sm font-bold tracking-[0.14em] text-white">ATHLIX</span>
        </div>

        <h1 className="text-xl font-semibold text-white">Complete your profile</h1>
        <p className="mt-1 text-xs text-slate-400">
          Choose your workspace role and primary sport to tailor metrics and navigation.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {user?.role !== 'academy_admin' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">Role</label>
              <div className="grid grid-cols-3 gap-2.5">
                {(['athlete', 'coach', 'scout'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                      role === r
                        ? 'border-emerald-500 bg-emerald-600/15 text-emerald-300'
                        : 'border-slate-700/80 bg-slate-900/50 text-slate-400 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Primary sport</label>
              <select
                value={sport}
                onChange={(e) => setSport(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Position / Title
              </label>
              <input
                type="text"
                list="position-suggestions"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder={selectedSport?.positions[0] || 'Midfielder'}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
              <datalist id="position-suggestions">
                {selectedSport?.positions.map((pos) => (
                  <option key={pos} value={pos} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Club / Academy
              </label>
              <input
                type="text"
                value={club}
                onChange={(e) => setClub(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-900/40 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSamples}
              onChange={(e) => setIncludeSamples(e.target.checked)}
              className="mt-0.5 accent-emerald-500"
            />
            <span className="text-xs text-slate-300 leading-relaxed">
              Load starter sample sessions, results, and goals (labeled as sample entries — edit or
              delete anytime).
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'Saving...' : 'Open Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
};

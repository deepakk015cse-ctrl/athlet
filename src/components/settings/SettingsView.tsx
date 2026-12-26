import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { Avatar } from '../common/Avatar';

export const SettingsView: React.FC = () => {
  const { user, sports, updateProfile, signOutUser } = useAthlix();

  const [name, setName] = useState(user?.name || '');
  const [sport, setSport] = useState(user?.sport || 'football');
  const [position, setPosition] = useState(user?.position || '');
  const [club, setClub] = useState(user?.club || '');
  const [nationality, setNationality] = useState(user?.nationality || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        sport,
        position: position.trim(),
        club: club.trim(),
        nationality: nationality.trim(),
        bio: bio.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-xs text-slate-400">Account profile, preferences, and integrations</p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-6 space-y-5"
      >
        <div className="flex items-center gap-4 border-b border-slate-800 pb-5">
          <Avatar src={user?.avatar} name={user?.name || 'User'} size="lg" />
          <div>
            <div className="text-sm font-semibold text-white">{user?.email}</div>
            <div className="text-xs text-slate-500 capitalize">
              Role: {user?.role?.replace('_', ' ')}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Full name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Primary sport</label>
            <select
              value={sport}
              onChange={(e) => setSport(e.target.value)}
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
            <label className="block text-xs font-medium text-slate-300 mb-1">Position</label>
            <input
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Club / Academy</label>
            <input
              value={club}
              onChange={(e) => setClub(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Nationality</label>
            <input
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* External Device Integrations (honestly labeled as unavailable placeholders) */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-6 space-y-3">
        <h2 className="text-sm font-semibold text-white">Connected wearables</h2>
        <p className="text-xs text-slate-400">
          Direct hardware OAuth sync is not configured in this deployment. Enter device readings
          manually when logging sessions.
        </p>
        <div className="divide-y divide-slate-800/60 text-xs pt-1">
          {['Garmin Connect', 'Polar Flow', 'Catapult GPS', 'WHOOP'].map((vendor) => (
            <div key={vendor} className="flex items-center justify-between py-2.5">
              <span className="text-slate-200">{vendor}</span>
              <span className="text-slate-500">Not connected</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 flex items-center justify-between">
        <div>
          <div className="text-sm font-medium text-white">Session</div>
          <div className="text-xs text-slate-400">
            {user?.authProvider === 'password'
              ? 'Signed in with email & password'
              : user?.authProvider === 'both'
              ? 'Email & password + Google linked'
              : 'Signed in via Google'}
          </div>
        </div>
        <button
          onClick={signOutUser}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );
};

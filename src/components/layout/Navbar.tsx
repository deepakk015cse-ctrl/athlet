import React from 'react';
import { Menu, Bell, Plus } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';

interface NavbarProps {
  onToggleMobileMenu: () => void;
}

const VIEW_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  'coach-workspace': 'Coach Workspace',
  'admin-command': 'Admin Console',
  'scout-discovery': 'Athlete Discovery',
  sports: 'Disciplines',
  analytics: 'Performance Analytics',
  sessions: 'Training Log',
  results: 'Results History',
  goals: 'Goals & Progress',
  'digital-twin': 'Digital Twin',
  simulator: 'What-If Simulator',
  'ai-assistant': 'AI Insights',
  passport: 'Performance Passport',
  reports: 'Reports',
  notifications: 'Notifications',
  settings: 'Settings',
  help: 'Help & Support',
};

export const Navbar: React.FC<NavbarProps> = ({ onToggleMobileMenu }) => {
  const {
    activeView,
    setActiveView,
    sports,
    selectedSportId,
    setSelectedSportId,
    unreadCount,
    user,
  } = useAthlix();

  const title = VIEW_TITLES[activeView] || 'Dashboard';

  return (
    <header className="flex h-15 shrink-0 items-center justify-between border-b border-slate-800/80 bg-[#0a1120]/90 px-4 md:px-6 backdrop-blur-md no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-white truncate">
            <span>{title}</span>
          </div>
          {user?.club && (
            <div className="hidden sm:block text-[11px] text-slate-500 truncate">{user.club}</div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <select
          value={selectedSportId}
          onChange={(e) => setSelectedSportId(e.target.value)}
          aria-label="Select sport discipline"
          className="h-8 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 text-xs font-medium text-slate-200 focus:border-emerald-500 focus:outline-none max-w-[160px]"
        >
          {sports.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <button
          onClick={() => setActiveView('sessions')}
          className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Log Session
        </button>

        <button
          onClick={() => setActiveView('notifications')}
          className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
};

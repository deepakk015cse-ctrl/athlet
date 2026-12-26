import React from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  ClipboardList,
  Trophy,
  Target,
  Activity,
  SlidersHorizontal,
  Sparkles,
  FileBadge2,
  Users,
  Shield,
  Compass,
  FileText,
  Bell,
  Settings,
  HelpCircle,
  Grid2x2,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  X,
} from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { Avatar } from '../common/Avatar';

interface SidebarProps {
  isCollapsed: boolean;
  setIsCollapsed: (v: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  setIsCollapsed,
  mobileOpen,
  setMobileOpen,
}) => {
  const { user, activeView, setActiveView, unreadCount, signOutUser } = useAthlix();
  const role = user?.role ?? 'athlete';

  const groups: NavGroup[] = [
    {
      label: 'Overview',
      items: [
        ...(role === 'coach'
          ? [{ id: 'coach-workspace', label: 'Coach Hub', icon: Users }]
          : role === 'academy_admin'
          ? [{ id: 'admin-command', label: 'Admin Console', icon: Shield }]
          : role === 'scout'
          ? [{ id: 'scout-discovery', label: 'Discovery', icon: Compass }]
          : []),
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'analytics', label: 'Analytics', icon: TrendingUp },
      ],
    },
    {
      label: 'Performance',
      items: [
        { id: 'sessions', label: 'Training Log', icon: ClipboardList },
        { id: 'results', label: 'Results', icon: Trophy },
        { id: 'goals', label: 'Goals', icon: Target },
        { id: 'sports', label: 'Disciplines', icon: Grid2x2 },
        ...(role === 'coach' || role === 'academy_admin'
          ? [{ id: 'coach-workspace', label: 'Squads', icon: Users }]
          : []),
        ...(role !== 'scout' ? [{ id: 'scout-discovery', label: 'Scouting', icon: Compass }] : []),
      ],
    },
    {
      label: 'Intelligence',
      items: [
        { id: 'digital-twin', label: 'Digital Twin', icon: Activity },
        { id: 'simulator', label: 'Simulator', icon: SlidersHorizontal },
        { id: 'ai-assistant', label: 'AI Insights', icon: Sparkles },
        { id: 'passport', label: 'Passport', icon: FileBadge2 },
        { id: 'reports', label: 'Reports', icon: FileText },
      ],
    },
    {
      label: 'System',
      items: [
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
        { id: 'settings', label: 'Settings', icon: Settings },
        { id: 'help', label: 'Help', icon: HelpCircle },
      ],
    },
  ];

  // Deduplicate items with identical ids across groups for clean nav highlighting
  const seen = new Set<string>();
  const dedupedGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      }),
    }))
    .filter((g) => g.items.length > 0);

  const handleSelect = (id: string) => {
    setActiveView(id);
    setMobileOpen(false);
  };

  const roleLabel =
    role === 'academy_admin' ? 'Admin' : role.charAt(0).toUpperCase() + role.slice(1);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800/80 bg-[#0a1120] transition-all duration-200 lg:static ${
          isCollapsed ? 'w-[68px]' : 'w-60'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Row */}
        <div className="flex h-15 items-center justify-between border-b border-slate-800/80 px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-xs font-bold text-white">
              A
            </div>
            {!isCollapsed && (
              <span className="text-sm font-bold tracking-[0.14em] text-white whitespace-nowrap">
                ATHLIX
              </span>
            )}
          </div>
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:inline-flex rounded-md p-1 text-slate-500 hover:bg-slate-800/70 hover:text-slate-200 cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-md p-1 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          {dedupedGroups.map((group) => (
            <div key={group.label}>
              {!isCollapsed && (
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      title={isCollapsed ? item.label : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-500/12 text-emerald-300'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                      } ${isCollapsed ? 'justify-center' : ''}`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-400' : ''}`} />
                      {!isCollapsed && (
                        <>
                          <span className="truncate flex-1 text-left whitespace-nowrap">
                            {item.label}
                          </span>
                          {item.badge !== undefined && item.badge > 0 && (
                            <span className="font-mono text-[11px] font-semibold text-emerald-400 tabular-nums">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Footer */}
        {user && (
          <div className="border-t border-slate-800/80 p-3">
            <div
              className={`flex items-center gap-2.5 ${isCollapsed ? 'justify-center' : ''}`}
            >
              <Avatar src={user.avatar} name={user.name} size="sm" />
              {!isCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-slate-100">{user.name}</div>
                  <div className="truncate text-[11px] text-slate-500">{roleLabel}</div>
                </div>
              )}
              {!isCollapsed && (
                <button
                  onClick={signOutUser}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400 transition-colors cursor-pointer"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
};

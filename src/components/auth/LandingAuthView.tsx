import React, { useState } from 'react';
import { ArrowRight, ShieldCheck, Activity, Users, Compass, BarChart3, Check } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { AuthPanel, type AuthMode } from './AuthPanel';
import { Modal } from '../common/Modal';
import heroStadiumImg from '../../assets/images/athlix_hero_stadium_1798299166349.jpg';
import avatarAthlete from '../../assets/images/avatar_athlete_1798299164399.jpg';
import avatarCoach from '../../assets/images/avatar_coach_1798299166184.jpg';
import avatarDirector from '../../assets/images/avatar_director_1798299167095.jpg';
import avatarScout from '../../assets/images/avatar_scout_1798299168026.jpg';

const ROLE_CARDS = [
  {
    title: 'Athlete',
    avatar: avatarAthlete,
    summary: 'Log sessions, track records, inspect trends, and control passport visibility.',
  },
  {
    title: 'Coach',
    avatar: avatarCoach,
    summary: 'Manage squads, review submitted sessions, monitor ACWR, and assign targets.',
  },
  {
    title: 'Academy Admin',
    avatar: avatarDirector,
    summary: 'Administer member roles, sports disciplines, and organization compliance.',
  },
  {
    title: 'Scout',
    avatar: avatarScout,
    summary: 'Discover authorized athlete passports, compare metrics, and maintain notes.',
  },
];

export const LandingAuthView: React.FC = () => {
  const { sports } = useAthlix();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');

  const openAuth = (mode: AuthMode) => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#070d19] text-slate-100">
      {/* 3-zone header: Wordmark | 4 links | Sign In + Create Account */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#070d19]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 font-bold text-white text-sm tracking-tight">
              A
            </div>
            <span className="text-base font-bold tracking-[0.14em] text-white">ATHLIX</span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm text-slate-400">
            <a href="#platform" className="hover:text-white transition-colors whitespace-nowrap">
              Platform
            </a>
            <a href="#roles" className="hover:text-white transition-colors whitespace-nowrap">
              Roles
            </a>
            <a href="#disciplines" className="hover:text-white transition-colors whitespace-nowrap">
              Disciplines
            </a>
            <a href="#security" className="hover:text-white transition-colors whitespace-nowrap">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => openAuth('login')}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
            <button
              onClick={() => openAuth('register')}
              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <img
          src={heroStadiumImg}
          alt="Athletic stadium track at twilight"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070d19] via-[#070d19]/75 to-[#070d19]/50" />

        <div className="relative mx-auto max-w-7xl px-6 py-20 md:py-28">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl leading-[1.08]">
              Multi-sport performance intelligence built for decisions.
            </h1>
            <p className="mt-5 text-base text-slate-300 leading-relaxed md:text-lg max-w-xl">
              Track training load, benchmark progression, review squad readiness, and share
              permissioned athlete passports from one structured workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                onClick={() => openAuth('register')}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Account
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => openAuth('login')}
                className="rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            </div>
            <p className="mt-4 text-xs text-slate-400">
              Sign in with email &amp; password or continue with Google.
            </p>
          </div>

          <div className="mt-16 grid grid-cols-2 gap-6 border-t border-slate-800/80 pt-8 sm:grid-cols-4 max-w-3xl">
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                {sports.length || 12}
              </div>
              <div className="mt-1 text-xs text-slate-400">Sport schemas</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">4</div>
              <div className="mt-1 text-xs text-slate-400">Role workspaces</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">ACWR</div>
              <div className="mt-1 text-xs text-slate-400">Rolling load model</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">RBAC</div>
              <div className="mt-1 text-xs text-slate-400">Passport permissions</div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Capabilities */}
      <section id="platform" className="mx-auto max-w-7xl px-6 py-20 border-b border-slate-800/70">
        <div className="max-w-xl">
          <h2 className="text-2xl font-semibold tracking-tight text-white">Structured workflow</h2>
          <p className="mt-2 text-sm text-slate-400">
            Every metric, session review, and goal connects to a single relational record.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Activity,
              title: 'Session & Load Logs',
              text: 'Capture duration, RPE, heart rate, and sport-specific KPIs with coach sign-off.',
            },
            {
              icon: BarChart3,
              title: 'Trend Analytics',
              text: 'Compare averages and peaks against discipline benchmarks with rolling workload ratios.',
            },
            {
              icon: Users,
              title: 'Squad Operations',
              text: 'Review pending logs, track roster readiness, and assign target milestones.',
            },
            {
              icon: Compass,
              title: 'Performance Passport',
              text: 'Publish verified personal bests with field-level visibility and role permissions.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5"
              >
                <Icon className="h-5 w-5 text-emerald-400" />
                <h3 className="mt-4 text-sm font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="mx-auto max-w-7xl px-6 py-20 border-b border-slate-800/70">
        <div className="max-w-xl">
          <h2 className="text-2xl font-semibold tracking-tight text-white">Built for four roles</h2>
          <p className="mt-2 text-sm text-slate-400">
            Access controls adapt navigation, actions, and visible records to each account.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_CARDS.map((r) => (
            <div
              key={r.title}
              className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-5 flex flex-col"
            >
              <div className="flex items-center gap-3">
                <img
                  src={r.avatar}
                  alt={r.title}
                  className="h-11 w-11 rounded-full object-cover object-top border border-slate-700"
                />
                <h3 className="text-sm font-semibold text-white">{r.title}</h3>
              </div>
              <p className="mt-4 text-xs text-slate-400 leading-relaxed">{r.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Disciplines */}
      <section id="disciplines" className="mx-auto max-w-7xl px-6 py-20 border-b border-slate-800/70">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Multi-sport metric schemas
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Switch between pre-configured disciplines or define custom academy metrics.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {sports.length || 12} active disciplines
          </span>
        </div>

        <div className="mt-8 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          {(sports.length > 0
            ? sports
            : [
                { id: 'football', name: 'Football (Soccer)', category: 'Team Field' },
                { id: 'cricket', name: 'Cricket', category: 'Team Field' },
                { id: 'basketball', name: 'Basketball', category: 'Court' },
                { id: 'tennis', name: 'Tennis', category: 'Racket' },
                { id: 'athletics', name: 'Athletics (Track & Field)', category: 'Athletics' },
                { id: 'hockey', name: 'Hockey (Field Hockey)', category: 'Team Field' },
                { id: 'swimming', name: 'Swimming', category: 'Water' },
                { id: 'rugby', name: 'Rugby Union & Sevens', category: 'Team Field' },
              ]
          ).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between border-b border-slate-800/70 py-3 text-sm"
            >
              <span className="text-slate-200">{s.name}</span>
              <span className="text-xs text-slate-500">{s.category}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Security */}
      <section id="security" className="mx-auto max-w-7xl px-6 py-20">
        <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] p-8 md:flex md:items-center md:justify-between md:gap-8">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4" />
              Privacy &amp; Control
            </div>
            <h2 className="mt-3 text-xl font-semibold text-white">
              Server-verified authentication and passport permissions
            </h2>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Passwords are hashed on the server, every request verifies your session token, and
              privileged administrator access requires approval before activation.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Role-based access control
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Granular field toggles
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Rate-limited auth APIs
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5 md:mt-0 shrink-0">
            <button
              onClick={() => openAuth('login')}
              className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
            <button
              onClick={() => openAuth('register')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create Account
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/70 py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>ATHLIX · Multi-Sport Performance Intelligence</span>
          <span>Email/Password &amp; Google Sign-In enabled</span>
        </div>
      </footer>

      {/* Auth Modal */}
      <Modal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title={
          authMode === 'register'
            ? 'Create ATHLIX Account'
            : authMode === 'forgot'
            ? 'Forgot Password'
            : authMode === 'reset'
            ? 'Reset Password'
            : 'Sign In to ATHLIX'
        }
        subtitle={
          authMode === 'register'
            ? 'Set up your role, sport, and account credentials'
            : authMode === 'login'
            ? 'Access your role-specific performance workspace'
            : undefined
        }
        maxWidth={authMode === 'register' ? '2xl' : 'md'}
      >
        <AuthPanel
          mode={authMode}
          onModeChange={setAuthMode}
          onClose={() => setAuthModalOpen(false)}
        />
      </Modal>
    </div>
  );
};

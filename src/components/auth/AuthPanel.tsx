import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { Modal } from '../common/Modal';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthPanelProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onClose?: () => void;
}

const ROLE_OPTIONS = [
  {
    id: 'athlete' as const,
    label: 'Athlete',
    desc: 'Training logs, personal records, goals, and passport',
  },
  {
    id: 'coach' as const,
    label: 'Coach',
    desc: 'Squads, session reviews, and athlete load monitoring',
  },
  {
    id: 'academy_admin' as const,
    label: 'Academy / Club Administrator',
    desc: 'Organization governance (requires admin approval)',
  },
  {
    id: 'scout' as const,
    label: 'Scout',
    desc: 'Authorized passport discovery and watchlists',
  },
];

const PHONE_REGEX = /^\+?[0-9\s\-().]{7,20}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function evaluatePasswordStrength(pw: string) {
  const rules = {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
  const score = Object.values(rules).filter(Boolean).length;
  const label =
    score <= 1 ? 'Weak' : score <= 3 ? 'Fair' : score === 4 ? 'Good' : 'Strong';
  return { rules, score, label, valid: score === 5 };
}

export const AuthPanel: React.FC<AuthPanelProps> = ({ mode, onModeChange, onClose }) => {
  const { sports, signIn, signInWithEmail, registerAccount } = useAthlix();

  // Shared banners
  const [formError, setFormError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [role, setRole] = useState<'athlete' | 'coach' | 'academy_admin' | 'scout'>('athlete');
  const [preferredSport, setPreferredSport] = useState(sports[0]?.id || 'football');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Role-specific profile fields
  const [position, setPosition] = useState('');
  const [club, setClub] = useState('');
  const [age, setAge] = useState('');
  const [organization, setOrganization] = useState('');
  const [certification, setCertification] = useState('');
  const [nationality, setNationality] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Forgot / Reset fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const resetStrength = useMemo(() => evaluatePasswordStrength(resetPassword), [resetPassword]);
  const selectedSport = sports.find((s) => s.id === preferredSport);

  const switchMode = (next: AuthMode, keepBanner = false) => {
    setFormError(null);
    setFieldErrors({});
    if (!keepBanner) setSuccessBanner(null);
    onModeChange(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessBanner(null);

    if (!EMAIL_REGEX.test(loginEmail.trim())) {
      setFormError('Enter a valid email address');
      return;
    }
    if (!loginPassword) {
      setFormError('Enter your password');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmail(loginEmail.trim(), loginPassword);
      onClose?.();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessBanner(null);
    const errs: Record<string, string> = {};

    if (fullName.trim().length < 2) errs.fullName = 'Full name is required';
    if (!EMAIL_REGEX.test(email.trim())) errs.email = 'Enter a valid email address';
    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      errs.phone = 'Enter a valid phone number';
    }
    if (!strength.valid) {
      errs.password = 'Use 8+ chars with upper, lower, number, and symbol';
    }
    if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    if (!preferredSport) errs.preferredSport = 'Select a preferred sport';
    if (role === 'academy_admin' && !organization.trim()) {
      errs.organization = 'Organization or academy name is required';
    }
    if (age.trim()) {
      const n = Number(age);
      if (!Number.isInteger(n) || n < 10 || n > 99) {
        errs.age = 'Age must be between 10 and 99';
      }
    }
    if (!termsAccepted) {
      errs.termsAccepted = 'Accept the Terms & Conditions to continue';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await registerAccount({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        confirmPassword,
        role,
        preferredSport,
        termsAccepted: true,
        position: position.trim() || undefined,
        club: club.trim() || undefined,
        age: age.trim() ? Number(age) : null,
        organization: organization.trim() || undefined,
        certification: certification.trim() || undefined,
        nationality: nationality.trim() || undefined,
      });

      setLoginEmail(email.trim());
      setLoginPassword('');
      setPassword('');
      setConfirmPassword('');
      setSuccessBanner(res.message);
      switchMode('login', true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      setFormError(msg);
      if (msg.toLowerCase().includes('already exists')) {
        setFieldErrors({ email: msg });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessBanner(null);

    if (!EMAIL_REGEX.test(forgotEmail.trim())) {
      setFormError('Enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to submit request');
      setSuccessBanner(data.message);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessBanner(null);

    if (resetToken.trim().length < 16) {
      setFormError('Enter a valid reset token');
      return;
    }
    if (!resetStrength.valid) {
      setFormError('Use 8+ chars with upper, lower, number, and symbol');
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      setFormError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken.trim(),
          password: resetPassword,
          confirmPassword: resetConfirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to reset password');
      setSuccessBanner(data.message);
      setResetToken('');
      setResetPassword('');
      setResetConfirmPassword('');
      switchMode('login', true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none transition-colors';

  return (
    <div className="w-full">
      {/* Mode Switcher Tabs for Sign In / Create Account */}
      {(mode === 'login' || mode === 'register') && (
        <div className="mb-6 grid grid-cols-2 rounded-lg border border-slate-800 bg-slate-950/70 p-1">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
        </div>
      )}

      {/* Alerts */}
      {successBanner && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-200 leading-relaxed">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>{successBanner}</span>
        </div>
      )}
      {formError && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-200 leading-relaxed">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* ---------- SIGN IN FORM ---------- */}
      {mode === 'login' && (
        <div className="space-y-4">
          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@club.com"
                className={inputClass}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(loginEmail);
                    switchMode('forgot');
                  }}
                  className="text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showLoginPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                >
                  {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="h-px flex-1 bg-slate-800" />
            <span>OR</span>
            <span className="h-px flex-1 bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              onClose?.();
              signIn();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Continue with Google
          </button>

          <p className="pt-2 text-center text-xs text-slate-400">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={() => switchMode('register')}
              className="font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              Create Account
            </button>
          </p>
        </div>
      )}

      {/* ---------- CREATE ACCOUNT FORM ---------- */}
      {mode === 'register' && (
        <form onSubmit={handleRegister} noValidate className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name *</label>
              <input
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Morgan"
                className={inputClass}
              />
              {fieldErrors.fullName && (
                <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.fullName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@academy.com"
                className={inputClass}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.email}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Phone Number <span className="text-slate-500">(optional)</span>
              </label>
              <input
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+44 7700 900077"
                className={inputClass}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.phone}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Preferred Sport *
              </label>
              <select
                value={preferredSport}
                onChange={(e) => setPreferredSport(e.target.value)}
                className={inputClass}
              >
                {(sports.length > 0
                  ? sports
                  : [{ id: 'football', name: 'Football (Soccer)' }]
                ).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {fieldErrors.preferredSport && (
                <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.preferredSport}</p>
              )}
            </div>
          </div>

          {/* Account Role */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Account Role *</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                    role === opt.id
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`text-xs font-semibold ${
                      role === opt.id ? 'text-emerald-300' : 'text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">{opt.desc}</div>
                </button>
              ))}
            </div>
            {role === 'academy_admin' && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200/90">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Administrator privileges require approval by an existing admin. Your account will
                  start with Athlete access while under review.
                </span>
              </div>
            )}
          </div>

          {/* Role-Specific Fields */}
          <div className="grid gap-3.5 sm:grid-cols-2 rounded-lg border border-slate-800/80 bg-slate-950/40 p-3.5">
            {role === 'athlete' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Position / Event
                  </label>
                  <input
                    type="text"
                    list="reg-positions"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder={selectedSport?.positions?.[0] || 'Winger / Sprinter'}
                    className={inputClass}
                  />
                  <datalist id="reg-positions">
                    {selectedSport?.positions?.map((pos) => (
                      <option key={pos} value={pos} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Club / Team
                  </label>
                  <input
                    type="text"
                    value={club}
                    onChange={(e) => setClub(e.target.value)}
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Age</label>
                  <input
                    type="number"
                    min={10}
                    max={99}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Optional"
                    className={inputClass}
                  />
                  {fieldErrors.age && (
                    <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.age}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Nationality
                  </label>
                  <input
                    type="text"
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {role === 'coach' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Club / Squad
                  </label>
                  <input
                    type="text"
                    value={club}
                    onChange={(e) => setClub(e.target.value)}
                    placeholder="e.g. Apex FC U-21"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Coaching License / Certification
                  </label>
                  <input
                    type="text"
                    value={certification}
                    onChange={(e) => setCertification(e.target.value)}
                    placeholder="e.g. UEFA B / CSCS"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {role === 'academy_admin' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Academy / Club Organization *
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g. Apex Sports Academy"
                    className={inputClass}
                  />
                  {fieldErrors.organization && (
                    <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.organization}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Title / Role
                  </label>
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="e.g. Director of Performance"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {role === 'scout' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Scouting Agency / Club
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g. TalentGlobal Network"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Accreditation / Region
                  </label>
                  <input
                    type="text"
                    value={certification}
                    onChange={(e) => setCertification(e.target.value)}
                    placeholder="e.g. Europe U-21"
                    className={inputClass}
                  />
                </div>
              </>
            )}
          </div>

          {/* Password & Confirm */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password *</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 strong chars"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password && (
                <div className="mt-1.5 space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full ${
                          i <= strength.score
                            ? strength.score >= 5
                              ? 'bg-emerald-500'
                              : strength.score >= 3
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                            : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Upper, lower, digit, symbol</span>
                    <span
                      className={
                        strength.score >= 5
                          ? 'text-emerald-400'
                          : strength.score >= 3
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }
                    >
                      {strength.label}
                    </span>
                  </div>
                </div>
              )}
              {fieldErrors.password && (
                <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.password}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Confirm Password *
              </label>
              <div className="relative">
                <input
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirmPassword && confirmPassword === password && (
                <p className="mt-1 text-[11px] text-emerald-400">Passwords match</p>
              )}
              {fieldErrors.confirmPassword && (
                <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.confirmPassword}</p>
              )}
            </div>
          </div>

          {/* Terms */}
          <div>
            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 accent-emerald-500"
              />
              <span>
                I accept the{' '}
                <button
                  type="button"
                  onClick={() => setTermsModalOpen(true)}
                  className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2 cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>{' '}
                and privacy controls.
              </span>
            </label>
            {fieldErrors.termsAccepted && (
              <p className="mt-1 text-[11px] text-rose-400">{fieldErrors.termsAccepted}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Creating account...' : 'Create Account'}
          </button>

          <p className="pt-1 text-center text-xs text-slate-400">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              Sign In
            </button>
          </p>
        </form>
      )}

      {/* ---------- FORGOT PASSWORD ---------- */}
      {mode === 'forgot' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </button>

          <div>
            <h3 className="text-base font-semibold text-white">Reset your password</h3>
            <p className="mt-1 text-xs text-slate-400">
              Enter your registered email to record a password reset request.
            </p>
          </div>

          <form onSubmit={handleForgot} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="you@club.com"
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Submitting...' : 'Request Reset'}
            </button>
          </form>

          <p className="text-center text-xs text-slate-400">
            Have a reset token?{' '}
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className="font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              Enter Token
            </button>
          </p>
        </div>
      )}

      {/* ---------- RESET PASSWORD WITH TOKEN ---------- */}
      {mode === 'reset' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </button>

          <div>
            <h3 className="text-base font-semibold text-white">Set a new password</h3>
            <p className="mt-1 text-xs text-slate-400">
              Enter your single-use reset token and choose a strong password.
            </p>
          </div>

          <form onSubmit={handleReset} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Reset Token</label>
              <input
                type="text"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className={`${inputClass} font-mono text-xs`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">New Password</label>
              <div className="relative">
                <input
                  type={showResetPw ? 'text' : 'password'}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showResetPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Confirm New Password
              </label>
              <input
                type={showResetPw ? 'text' : 'password'}
                value={resetConfirmPassword}
                onChange={(e) => setResetConfirmPassword(e.target.value)}
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}

      <Modal
        isOpen={termsModalOpen}
        onClose={() => setTermsModalOpen(false)}
        title="ATHLIX Terms & Conditions"
        maxWidth="md"
      >
        <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <p>
            By creating an account, you agree to provide accurate athletic and contact information,
            protect your credentials, and respect the privacy settings of other members.
          </p>
          <p>
            Performance metrics, passport records, and training logs are controlled by each
            account&apos;s visibility permissions. Heuristic estimates (Digital Twin and What-If
            Simulator) are informational only and are not medical advice.
          </p>
          <p>
            Administrator role requests require approval by an existing administrator to safeguard
            organization data.
          </p>
        </div>
      </Modal>
    </div>
  );
};

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, logOut } from '../lib/firebase';
import { getMemorySessionToken, setMemorySessionToken } from '../lib/session';
import { apiGet, apiPost, apiPatch, apiDelete, publicGet, publicPost } from '../lib/api';
import {
  UserProfile,
  SportDefinition,
  TrainingSession,
  CompetitionResult,
  PerformanceGoal,
  PerformanceRecord,
  NotificationItem,
  DashboardPayload,
} from '../types';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  role: 'athlete' | 'coach' | 'academy_admin' | 'scout';
  preferredSport: string;
  termsAccepted: boolean;
  position?: string;
  club?: string;
  age?: number | null;
  organization?: string;
  certification?: string;
  nationality?: string;
}

export interface RegisterResponse {
  success: boolean;
  pendingAdminApproval: boolean;
  message: string;
}

function getDefaultViewForRole(role: string): string {
  if (role === 'coach') return 'coach-workspace';
  if (role === 'academy_admin') return 'admin-command';
  if (role === 'scout') return 'scout-discovery';
  return 'dashboard';
}

interface AthlixContextType {
  firebaseUser: User | null;
  isAuthenticated: boolean;
  authReady: boolean;
  dataLoading: boolean;
  apiError: string | null;
  user: UserProfile | null;
  sports: SportDefinition[];
  selectedSportId: string;
  setSelectedSportId: (id: string) => void;
  activeView: string;
  setActiveView: (view: string) => void;
  dashboard: DashboardPayload | null;
  sessions: TrainingSession[];
  results: CompetitionResult[];
  goals: PerformanceGoal[];
  records: PerformanceRecord[];
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerAccount: (payload: RegisterPayload) => Promise<RegisterResponse>;
  signOutUser: () => Promise<void>;
  refreshAll: (sportOverride?: string) => Promise<void>;
  updateProfile: (patch: Record<string, unknown>) => Promise<void>;
  loadSampleData: () => Promise<void>;
  createSession: (payload: Record<string, unknown>) => Promise<void>;
  updateSession: (id: number, payload: Record<string, unknown>) => Promise<void>;
  deleteSession: (id: number) => Promise<void>;
  createResult: (payload: Record<string, unknown>) => Promise<void>;
  deleteResult: (id: number) => Promise<void>;
  createGoal: (payload: Record<string, unknown>) => Promise<void>;
  updateGoal: (id: number, payload: Record<string, unknown>) => Promise<void>;
  deleteGoal: (id: number) => Promise<void>;
  createRecord: (payload: Record<string, unknown>) => Promise<void>;
  deleteRecord: (id: number) => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  addCustomSport: (payload: Record<string, unknown>) => Promise<void>;
}

const AthlixContext = createContext<AthlixContextType | undefined>(undefined);

export const AthlixProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [hasPasswordSession, setHasPasswordSession] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [sports, setSports] = useState<SportDefinition[]>([]);
  const [selectedSportId, setSelectedSportIdState] = useState<string>('football');
  const [activeView, setActiveView] = useState<string>('dashboard');

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [results, setResults] = useState<CompetitionResult[]>([]);
  const [goals, setGoals] = useState<PerformanceGoal[]>([]);
  const [records, setRecords] = useState<PerformanceRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadSports = useCallback(async () => {
    try {
      const res = await publicGet<{ sports: SportDefinition[] }>('/api/sports');
      setSports(res.sports);
    } catch {
      // Sports catalog will retry on auth refresh
    }
  }, []);

  const clearWorkspaceState = useCallback(() => {
    setUser(null);
    setDashboard(null);
    setSessions([]);
    setResults([]);
    setGoals([]);
    setRecords([]);
    setNotifications([]);
    setActiveView('dashboard');
    setApiError(null);
  }, []);

  const hydrateWorkspace = useCallback(
    async (setInitialRoleView: boolean, sportOverride?: string) => {
      if (!getMemorySessionToken() && !auth.currentUser) return;
      setDataLoading(true);
      setApiError(null);
      try {
        const [meRes, sportsRes] = await Promise.all([
          apiGet<{ user: UserProfile }>('/api/auth/me'),
          publicGet<{ sports: SportDefinition[] }>('/api/sports'),
        ]);

        setUser(meRes.user);
        setSports(sportsRes.sports);

        const targetSport = sportOverride || meRes.user.sport || 'football';
        setSelectedSportIdState(targetSport);

        if (setInitialRoleView) {
          setActiveView(getDefaultViewForRole(meRes.user.role));
        }

        const [dashRes, sessRes, resRes, goalRes, recRes, notifRes] = await Promise.all([
          apiGet<DashboardPayload>(`/api/dashboard?sport=${encodeURIComponent(targetSport)}`),
          apiGet<{ sessions: TrainingSession[] }>('/api/sessions'),
          apiGet<{ results: CompetitionResult[] }>('/api/results'),
          apiGet<{ goals: PerformanceGoal[] }>('/api/goals'),
          apiGet<{ records: PerformanceRecord[] }>('/api/records'),
          apiGet<{ notifications: NotificationItem[] }>('/api/notifications'),
        ]);

        setDashboard(dashRes);
        setSessions(sessRes.sessions);
        setResults(resRes.results);
        setGoals(goalRes.goals);
        setRecords(recRes.records);
        setNotifications(notifRes.notifications);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to load workspace';
        if (
          message.includes('Authentication required') ||
          message.includes('Session expired') ||
          message.includes('Invalid or expired authentication token')
        ) {
          setMemorySessionToken(null);
          setHasPasswordSession(false);
          clearWorkspaceState();
          notify('Your session expired. Please sign in again.', 'error');
        } else {
          setApiError(message);
        }
      } finally {
        setDataLoading(false);
      }
    },
    [clearWorkspaceState, notify]
  );

  const refreshAll = useCallback(
    async (sportOverride?: string) => {
      await hydrateWorkspace(false, sportOverride || selectedSportId);
    },
    [hydrateWorkspace, selectedSportId]
  );

  // Sync Firebase Google Sign-In state
  useEffect(() => {
    loadSports();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        // Clear any prior password token when Google session becomes active
        setMemorySessionToken(null);
        setHasPasswordSession(false);
        await hydrateWorkspace(true);
      } else if (!getMemorySessionToken()) {
        clearWorkspaceState();
      }
    });
    return () => unsub();
  }, [loadSports, hydrateWorkspace, clearWorkspaceState]);

  const setSelectedSportId = useCallback(async (id: string) => {
    setSelectedSportIdState(id);
    if (getMemorySessionToken() || auth.currentUser) {
      try {
        const dashRes = await apiGet<DashboardPayload>(
          `/api/dashboard?sport=${encodeURIComponent(id)}`
        );
        setDashboard(dashRes);
      } catch {
        // Non-fatal
      }
    }
  }, []);

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled', 'error');
    }
  }, [notify]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const payload = await publicPost<{ token?: string; user?: UserProfile; error?: string }>(
        '/api/auth/login',
        { email, password }
      );

      if (!payload.token || !payload.user) {
        throw new Error(payload.error || 'Invalid email or password');
      }

      // Hold session token strictly in memory (never localStorage)
      setMemorySessionToken(payload.token);
      setHasPasswordSession(true);
      setUser(payload.user);
      setSelectedSportIdState(payload.user.sport || 'football');
      setActiveView(getDefaultViewForRole(payload.user.role));
      await hydrateWorkspace(true, payload.user.sport || 'football');
      notify(`Welcome back, ${payload.user.name.split(' ')[0]}`);
    },
    [hydrateWorkspace, notify]
  );

  const registerAccount = useCallback(async (body: RegisterPayload): Promise<RegisterResponse> => {
    const payload = await publicPost<
      Partial<RegisterResponse> & {
        error?: string;
        fieldErrors?: Record<string, string[]>;
      }
    >('/api/auth/register', body);

    if (!payload.success) {
      throw new Error(payload.error || 'Could not create account');
    }

    return {
      success: true,
      pendingAdminApproval: Boolean(payload.pendingAdminApproval),
      message: payload.message || 'Account created. Please sign in.',
    };
  }, []);

  const signOutUser = useCallback(async () => {
    const memToken = getMemorySessionToken();
    if (memToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${memToken}` },
        });
      } catch {
        // Ignore network error during sign out
      }
      setMemorySessionToken(null);
      setHasPasswordSession(false);
    }
    if (auth.currentUser) {
      await logOut();
    }
    clearWorkspaceState();
    notify('Signed out', 'info');
  }, [clearWorkspaceState, notify]);

  const updateProfile = useCallback(
    async (patch: Record<string, unknown>) => {
      await apiPatch('/api/profile', patch);
      const targetSport = typeof patch.sport === 'string' ? patch.sport : undefined;
      await refreshAll(targetSport);
      if (patch.initialRole === 'coach') setActiveView('coach-workspace');
      else if (patch.initialRole === 'scout') setActiveView('scout-discovery');
      notify('Profile saved');
    },
    [refreshAll, notify]
  );

  const loadSampleData = useCallback(async () => {
    await apiPost('/api/demo/seed-my-data', { sportId: selectedSportId });
    await refreshAll(selectedSportId);
    notify('Starter data loaded');
  }, [selectedSportId, refreshAll, notify]);

  const createSession = useCallback(
    async (payload: Record<string, unknown>) => {
      await apiPost('/api/sessions', payload);
      await refreshAll();
      notify('Session saved');
    },
    [refreshAll, notify]
  );

  const updateSession = useCallback(
    async (id: number, payload: Record<string, unknown>) => {
      await apiPatch(`/api/sessions/${id}`, payload);
      await refreshAll();
      notify('Session updated');
    },
    [refreshAll, notify]
  );

  const deleteSession = useCallback(
    async (id: number) => {
      await apiDelete(`/api/sessions/${id}`);
      await refreshAll();
      notify('Session deleted', 'info');
    },
    [refreshAll, notify]
  );

  const createResult = useCallback(
    async (payload: Record<string, unknown>) => {
      await apiPost('/api/results', payload);
      await refreshAll();
      notify('Result recorded');
    },
    [refreshAll, notify]
  );

  const deleteResult = useCallback(
    async (id: number) => {
      await apiDelete(`/api/results/${id}`);
      await refreshAll();
      notify('Result removed', 'info');
    },
    [refreshAll, notify]
  );

  const createGoal = useCallback(
    async (payload: Record<string, unknown>) => {
      await apiPost('/api/goals', payload);
      await refreshAll();
      notify('Goal created');
    },
    [refreshAll, notify]
  );

  const updateGoal = useCallback(
    async (id: number, payload: Record<string, unknown>) => {
      await apiPatch(`/api/goals/${id}`, payload);
      await refreshAll();
      notify('Goal updated');
    },
    [refreshAll, notify]
  );

  const deleteGoal = useCallback(
    async (id: number) => {
      await apiDelete(`/api/goals/${id}`);
      await refreshAll();
      notify('Goal deleted', 'info');
    },
    [refreshAll, notify]
  );

  const createRecord = useCallback(
    async (payload: Record<string, unknown>) => {
      await apiPost('/api/records', payload);
      await refreshAll();
      notify('Record saved');
    },
    [refreshAll, notify]
  );

  const deleteRecord = useCallback(
    async (id: number) => {
      await apiDelete(`/api/records/${id}`);
      await refreshAll();
      notify('Record deleted', 'info');
    },
    [refreshAll, notify]
  );

  const markNotificationRead = useCallback(async (id: number) => {
    await apiPatch(`/api/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await apiPost('/api/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    notify('All marked read', 'info');
  }, [notify]);

  const addCustomSport = useCallback(
    async (payload: Record<string, unknown>) => {
      await apiPost('/api/sports', payload);
      await loadSports();
      notify('Discipline added');
    },
    [loadSports, notify]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isAuthenticated = Boolean(firebaseUser || hasPasswordSession);

  return (
    <AthlixContext.Provider
      value={{
        firebaseUser,
        isAuthenticated,
        authReady,
        dataLoading,
        apiError,
        user,
        sports,
        selectedSportId,
        setSelectedSportId,
        activeView,
        setActiveView,
        dashboard,
        sessions,
        results,
        goals,
        records,
        notifications,
        unreadCount,
        toasts,
        notify,
        dismissToast,
        signIn,
        signInWithEmail,
        registerAccount,
        signOutUser,
        refreshAll,
        updateProfile,
        loadSampleData,
        createSession,
        updateSession,
        deleteSession,
        createResult,
        deleteResult,
        createGoal,
        updateGoal,
        deleteGoal,
        createRecord,
        deleteRecord,
        markNotificationRead,
        markAllNotificationsRead,
        addCustomSport,
      }}
    >
      {children}
    </AthlixContext.Provider>
  );
};

export function useAthlix() {
  const ctx = useContext(AthlixContext);
  if (!ctx) throw new Error('useAthlix must be used inside AthlixProvider');
  return ctx;
}

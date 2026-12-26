import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, logOut } from '../lib/firebase';
import { apiGet, apiPost, apiPatch, apiDelete, publicGet } from '../lib/api';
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

interface AthlixContextType {
  firebaseUser: User | null;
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
    }, 3600);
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

  const refreshAll = useCallback(
    async (sportOverride?: string) => {
      if (!auth.currentUser) return;
      setDataLoading(true);
      setApiError(null);
      try {
        const [meRes, sportsRes] = await Promise.all([
          apiGet<{ user: UserProfile }>('/api/auth/me'),
          publicGet<{ sports: SportDefinition[] }>('/api/sports'),
        ]);

        setUser(meRes.user);
        setSports(sportsRes.sports);

        const targetSport = sportOverride || selectedSportId || meRes.user.sport || 'football';
        setSelectedSportIdState(targetSport);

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
        const message = err instanceof Error ? err.message : 'Unable to sync data';
        setApiError(message);
      } finally {
        setDataLoading(false);
      }
    },
    [selectedSportId]
  );

  // Set initial landing view per role only when first signing in
  useEffect(() => {
    loadSports();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        setDataLoading(true);
        try {
          const [meRes, sportsRes] = await Promise.all([
            apiGet<{ user: UserProfile }>('/api/auth/me'),
            publicGet<{ sports: SportDefinition[] }>('/api/sports'),
          ]);
          setUser(meRes.user);
          setSports(sportsRes.sports);
          const sport = meRes.user.sport || 'football';
          setSelectedSportIdState(sport);

          if (meRes.user.role === 'coach') setActiveView('coach-workspace');
          else if (meRes.user.role === 'academy_admin') setActiveView('admin-command');
          else if (meRes.user.role === 'scout') setActiveView('scout-discovery');
          else setActiveView('dashboard');

          const [dashRes, sessRes, resRes, goalRes, recRes, notifRes] = await Promise.all([
            apiGet<DashboardPayload>(`/api/dashboard?sport=${encodeURIComponent(sport)}`),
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
          setApiError(null);
        } catch (err) {
          setApiError(err instanceof Error ? err.message : 'Unable to load workspace');
        } finally {
          setDataLoading(false);
        }
      } else {
        setUser(null);
        setDashboard(null);
        setSessions([]);
        setResults([]);
        setGoals([]);
        setRecords([]);
        setNotifications([]);
        setActiveView('dashboard');
      }
    });
    return () => unsub();
  }, [loadSports]);

  const setSelectedSportId = useCallback(
    async (id: string) => {
      setSelectedSportIdState(id);
      if (auth.currentUser) {
        try {
          const dashRes = await apiGet<DashboardPayload>(
            `/api/dashboard?sport=${encodeURIComponent(id)}`
          );
          setDashboard(dashRes);
        } catch {
          // Non-fatal
        }
      }
    },
    []
  );

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled', 'error');
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    await logOut();
    notify('Signed out', 'info');
  }, [notify]);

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

  return (
    <AthlixContext.Provider
      value={{
        firebaseUser,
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

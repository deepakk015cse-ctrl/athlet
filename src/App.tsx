import React from 'react';
import { AthlixProvider, useAthlix } from './context/AthlixContext';
import { Layout } from './components/layout/Layout';
import { LandingAuthView } from './components/auth/LandingAuthView';
import { OnboardingView } from './components/auth/OnboardingView';
import { ToastContainer } from './components/common/Toast';
import { AthleteDashboard } from './components/dashboard/AthleteDashboard';
import { SportsCatalogView } from './components/sports/SportsCatalogView';
import { PerformanceAnalyticsView } from './components/analytics/PerformanceAnalyticsView';
import { TrainingSessionsView } from './components/sessions/TrainingSessionsView';
import { ResultsHistoryView } from './components/results/ResultsHistoryView';
import { GoalsProgressView } from './components/goals/GoalsProgressView';
import { DigitalTwinView } from './components/digitaltwin/DigitalTwinView';
import { WhatIfSimulator } from './components/simulator/WhatIfSimulator';
import { AIAssistantView } from './components/ai/AIAssistantView';
import { PerformancePassportView } from './components/passport/PerformancePassportView';
import { CoachWorkspaceView } from './components/coach/CoachWorkspaceView';
import { AcademyAdminView } from './components/admin/AcademyAdminView';
import { ScoutDiscoveryView } from './components/scout/ScoutDiscoveryView';
import { ReportsView } from './components/reports/ReportsView';
import { NotificationsView } from './components/notifications/NotificationsView';
import { SettingsView } from './components/settings/SettingsView';
import { HelpSupportView } from './components/help/HelpSupportView';

const MainViewRouter: React.FC = () => {
  const { activeView } = useAthlix();

  switch (activeView) {
    case 'dashboard':
      return <AthleteDashboard />;
    case 'coach-workspace':
      return <CoachWorkspaceView />;
    case 'admin-command':
      return <AcademyAdminView />;
    case 'scout-discovery':
      return <ScoutDiscoveryView />;
    case 'sports':
      return <SportsCatalogView />;
    case 'analytics':
      return <PerformanceAnalyticsView />;
    case 'sessions':
      return <TrainingSessionsView />;
    case 'results':
      return <ResultsHistoryView />;
    case 'goals':
      return <GoalsProgressView />;
    case 'digital-twin':
      return <DigitalTwinView />;
    case 'simulator':
      return <WhatIfSimulator />;
    case 'ai-assistant':
      return <AIAssistantView />;
    case 'passport':
      return <PerformancePassportView />;
    case 'reports':
      return <ReportsView />;
    case 'notifications':
      return <NotificationsView />;
    case 'settings':
      return <SettingsView />;
    case 'help':
      return <HelpSupportView />;
    default:
      return <AthleteDashboard />;
  }
};

const AppGate: React.FC = () => {
  const { authReady, isAuthenticated, user, dataLoading, apiError, refreshAll, signOutUser } =
    useAthlix();

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d19] text-sm text-slate-400">
        Loading workspace...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LandingAuthView />
        <ToastContainer />
      </>
    );
  }

  if (apiError && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d19] p-6">
        <div className="max-w-sm rounded-xl border border-slate-800 bg-[#0c1425] p-6 text-center">
          <h2 className="text-base font-semibold text-white">Unable to load account</h2>
          <p className="mt-2 text-xs text-slate-400">{apiError}</p>
          <div className="mt-5 flex justify-center gap-2.5">
            <button
              onClick={() => refreshAll()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              Retry
            </button>
            <button
              onClick={signOutUser}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (dataLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d19] text-sm text-slate-400">
        Preparing workspace...
      </div>
    );
  }

  if (user && !user.onboardingComplete) {
    return (
      <>
        <OnboardingView />
        <ToastContainer />
      </>
    );
  }

  return (
    <Layout>
      <MainViewRouter />
    </Layout>
  );
};

export default function App() {
  return (
    <AthlixProvider>
      <AppGate />
    </AthlixProvider>
  );
}

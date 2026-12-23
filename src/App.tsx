import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastStack } from './components/ui/ToastStack';
import { useWorkspace, WorkspaceProvider } from './context/WorkspaceContext';
import { AuthPage } from './pages/AuthPage';
import { CopilotPage } from './pages/CopilotPage';
import { DashboardPage } from './pages/DashboardPage';
import { GuardianPage } from './pages/GuardianPage';
import { ImpactPage } from './pages/ImpactPage';
import { JournalPage } from './pages/JournalPage';
import { LandingPage } from './pages/LandingPage';
import { MyPlantsPage } from './pages/MyPlantsPage';
import { PlantScannerPage } from './pages/PlantScannerPage';
import { PlantTwinPage } from './pages/PlantTwinPage';
import { SettingsPage } from './pages/SettingsPage';
import { SimulatorPage } from './pages/SimulatorPage';

function AppRouter() {
  const { route, authReady, session } = useWorkspace();

  if (route === '/' || route === '') {
    return <LandingPage />;
  }

  if (route === '/login') {
    return <AuthPage mode="login" />;
  }

  if (route === '/register') {
    return <AuthPage mode="register" />;
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#071A13] text-[#9BAE9F]">
        <Loader2 className="h-6 w-6 animate-spin text-[#9BE564]" aria-label="Loading workspace" />
      </div>
    );
  }

  // Protected workspace routes require either Firebase auth OR explicit demo workspace session
  if (!session) {
    return <AuthPage mode="login" />;
  }

  if (route.startsWith('/plants/')) {
    const plantId = decodeURIComponent(route.replace('/plants/', '').split('/')[0]);
    return <PlantTwinPage plantId={plantId} />;
  }

  switch (route) {
    case '/dashboard':
      return <DashboardPage />;
    case '/plants':
      return <MyPlantsPage />;
    case '/scanner':
      return <PlantScannerPage />;
    case '/copilot':
      return <CopilotPage />;
    case '/guardian':
      return <GuardianPage />;
    case '/simulator':
      return <SimulatorPage />;
    case '/journal':
      return <JournalPage />;
    case '/impact':
      return <ImpactPage />;
    case '/settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <WorkspaceProvider>
          <AppRouter />
          <ToastStack />
        </WorkspaceProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

import React, { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout, type PageKey } from './components/Layout';
import { LoadingState } from './components/ui';
import { apiRequest } from './lib/api';
import { checkDueReminders } from './lib/notifications';
import type { ReminderItem } from './types';

import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { FoodDiaryPage } from './pages/FoodDiaryPage';
import { NutritionPage } from './pages/NutritionPage';
import { WaterPage } from './pages/WaterPage';
import { WorkoutPage } from './pages/WorkoutPage';
import { SleepPage } from './pages/SleepPage';
import { HabitsPage } from './pages/HabitsPage';
import { TransformationPage } from './pages/TransformationPage';
import { AssistantPage } from './pages/AssistantPage';
import { SettingsPage } from './pages/SettingsPage';

function AppShell() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [toast, setToast] = useState<ReminderItem | null>(null);

  useEffect(() => {
    if (!user) return;
    void apiRequest<ReminderItem[]>('/reminders').then(setReminders).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || reminders.length === 0) return;
    checkDueReminders(reminders, (due) => setToast(due));
    const timer = setInterval(() => {
      checkDueReminders(reminders, (due) => setToast(due));
    }, 30000);
    return () => clearInterval(timer);
  }, [user, reminders]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#090f0c]">
        <LoadingState message="Starting MyBody AI..." />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActivePage} />;
      case 'profile':
        return <ProfilePage />;
      case 'food-diary':
        return <FoodDiaryPage />;
      case 'nutrition':
        return <NutritionPage />;
      case 'water':
        return <WaterPage />;
      case 'workout':
        return <WorkoutPage />;
      case 'sleep':
        return <SleepPage />;
      case 'habits':
        return <HabitsPage />;
      case 'transformation':
        return <TransformationPage />;
      case 'assistant':
        return <AssistantPage />;
      case 'settings':
        return <SettingsPage onRemindersChanged={setReminders} />;
      default:
        return <DashboardPage onNavigate={setActivePage} />;
    }
  };

  return (
    <Layout activePage={activePage} onNavigate={setActivePage}>
      {renderPage()}
      {toast && (
        <div className="fixed bottom-20 right-4 z-50 flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-500/40 bg-[#101815] p-4 text-emerald-50 shadow-2xl lg:bottom-6">
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold">{toast.title}</p>
            <p className="mt-0.5 text-[11px] text-emerald-200/75">{toast.message}</p>
          </div>
          <button onClick={() => setToast(null)} className="text-emerald-200/60 hover:text-white" aria-label="Dismiss notification">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}

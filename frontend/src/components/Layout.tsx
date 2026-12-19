import React from 'react';
import {
  Activity,
  Bot,
  CheckSquare,
  Droplets,
  Dumbbell,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  TrendingUp,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';

export type PageKey =
  | 'dashboard'
  | 'profile'
  | 'food-diary'
  | 'nutrition'
  | 'water'
  | 'workout'
  | 'sleep'
  | 'habits'
  | 'transformation'
  | 'assistant'
  | 'settings';

export const NAV_ITEMS: { key: PageKey; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { key: 'food-diary', label: 'Food Diary', short: 'Food', icon: Utensils },
  { key: 'nutrition', label: 'Nutrition Analysis', short: 'Nutrients', icon: Activity },
  { key: 'water', label: 'Water Tracker', short: 'Water', icon: Droplets },
  { key: 'workout', label: 'Workout', short: 'Workout', icon: Dumbbell },
  { key: 'sleep', label: 'Sleep', short: 'Sleep', icon: Moon },
  { key: 'habits', label: 'Habit Tracker', short: 'Habits', icon: CheckSquare },
  { key: 'transformation', label: 'Body Transformation', short: 'Progress', icon: TrendingUp },
  { key: 'assistant', label: 'AI Health Assistant', short: 'AI Coach', icon: Bot },
  { key: 'profile', label: 'My Profile', short: 'Profile', icon: User },
  { key: 'settings', label: 'Settings', short: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY: PageKey[] = ['dashboard', 'food-diary', 'workout', 'habits', 'assistant'];

export function Layout({
  activePage,
  onNavigate,
  children,
}: {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const handleNav = (key: PageKey) => {
    onNavigate(key);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090f0c] dark:text-emerald-50">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white dark:border-[#1a2923] dark:bg-[#0c1410] lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-700 text-slate-950 shadow-sm">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight">MyBody AI</p>
            <p className="text-[11px] text-slate-500 dark:text-emerald-300/60">365-Day Transformation</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = activePage === key;
            return (
              <button
                key={key}
                onClick={() => handleNav(key)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors focus-ring',
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-emerald-100/65 dark:hover:bg-[#14201b] dark:hover:text-emerald-100'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', active && 'text-emerald-500')} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-[#1a2923]">
          <div className="mb-2 flex items-center justify-between px-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-emerald-200/50">{user?.email}</p>
            </div>
            <button
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-emerald-200/70 dark:hover:bg-[#16221d]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-[#1a2923] dark:bg-[#0c1410]/90 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-700 text-slate-950">
            <Flame className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight">MyBody AI</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-lg p-2 text-slate-600 dark:text-emerald-200/80"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 text-slate-600 dark:text-emerald-200/80"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer for all 11 pages */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col bg-white p-4 dark:bg-[#0c1410]">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold">All Sections</span>
              <button onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5">
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => handleNav(key)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium',
                    activePage === key
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-emerald-100/70'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </nav>
            <button
              onClick={logout}
              className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-500 hover:bg-rose-500/10"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="pb-24 lg:ml-64 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 pt-2 backdrop-blur dark:border-[#1a2923] dark:bg-[#0c1410]/95 lg:hidden">
        {MOBILE_PRIMARY.map((pageKey) => {
          const item = NAV_ITEMS.find((n) => n.key === pageKey)!;
          const Icon = item.icon;
          const active = activePage === pageKey;
          return (
            <button
              key={pageKey}
              onClick={() => handleNav(pageKey)}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-medium transition-colors',
                active ? 'text-emerald-500' : 'text-slate-500 dark:text-emerald-200/50'
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.short}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

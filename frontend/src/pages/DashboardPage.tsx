import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Flame,
  Moon,
  Scale,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../lib/api';
import { fmt, formatReadableDate, pct, todayIso } from '../lib/utils';
import type { DashboardData } from '../types';
import type { PageKey } from '../components/Layout';
import { Badge, Button, Card, LoadingState, PageHeader, ProgressBar } from '../components/ui';

export function DashboardPage({ onNavigate }: { onNavigate: (p: PageKey) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DashboardData>(`/dashboard?ref_date=${todayIso()}`);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingState message="Loading your transformation dashboard..." />;
  if (error || !data) {
    return (
      <Card className="text-center">
        <p className="text-sm text-rose-500">{error || 'Unable to load dashboard.'}</p>
        <Button onClick={load} className="mt-3" size="sm">Retry</Button>
      </Card>
    );
  }

  const n = data.nutrition;
  const topStreaks = [...data.habits.streaks].sort((a, b) => b.current_streak - a.current_streak).slice(0, 4);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Welcome back, ${data.user_name.split(' ')[0]}`}
        subtitle={formatReadableDate(data.date)}
        action={
          <div className="flex items-center gap-2">
            <Badge tone="green">
              <Sparkles className="h-3.5 w-3.5" />
              Day {data.transformation_day} of 365
            </Badge>
            <Button size="sm" onClick={() => onNavigate('food-diary')}>
              <Utensils className="h-3.5 w-3.5" />
              Log Meal
            </Button>
          </div>
        }
      />

      {!data.profile_complete && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                Complete your profile for accurate targets
              </p>
              <p className="text-xs text-amber-700/80 dark:text-amber-200/70">
                Add your height, weight, and goal so MyBody AI can calculate estimated calories, macros, and hydration goals using real formulas.
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => onNavigate('profile')}>
            Set Up Profile
          </Button>
        </div>
      )}

      {/* 365-Day Progress Banner */}
      <Card className="bg-gradient-to-r from-emerald-500/10 via-transparent to-emerald-500/5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              365-Day Journey
            </p>
            <p className="text-2xl font-bold">
              Day {data.transformation_day} <span className="text-sm font-normal text-slate-500 dark:text-emerald-200/50">/ 365</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 flex items-center gap-1">
                <Scale className="h-3.5 w-3.5" /> Current Weight
              </p>
              <p className="text-lg font-bold">{data.current_weight_kg ? `${fmt(data.current_weight_kg)} kg` : 'Not logged'}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">Target Weight</p>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {data.target_weight_kg ? `${fmt(data.target_weight_kg)} kg` : 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">Habit Completion</p>
              <p className="text-lg font-bold">{data.habits.done_today}/{data.habits.total} ({data.habits.completion_pct}%)</p>
            </div>
          </div>
        </div>
        <div className="mt-4">
          <ProgressBar value={data.transformation_day} max={365} heightClass="h-2" />
        </div>
      </Card>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">Calories (Est.)</span>
            <Flame className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {fmt(n.calories, 0)}
            <span className="ml-1 text-xs font-normal text-slate-500 dark:text-emerald-200/50">
              / {n.calories_target ? `${fmt(n.calories_target, 0)} kcal` : 'set profile'}
            </span>
          </p>
          <div className="mt-3">
            <ProgressBar value={n.calories} max={n.calories_target || 2400} />
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-emerald-200/50">
            {n.food_entries_count} food entr{n.food_entries_count === 1 ? 'y' : 'ies'} logged today
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">Water Intake</span>
            <Droplets className="h-4 w-4 text-cyan-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {fmt(data.water.consumed_ml, 0)}
            <span className="ml-1 text-xs font-normal text-slate-500 dark:text-emerald-200/50">
              / {fmt(data.water.target_ml, 0)} ml
            </span>
          </p>
          <div className="mt-3">
            <ProgressBar value={data.water.consumed_ml} max={data.water.target_ml} colorClass="bg-cyan-500" />
          </div>
          <button
            onClick={() => onNavigate('water')}
            className="mt-2 text-[11px] font-medium text-emerald-600 hover:underline dark:text-emerald-400"
          >
            Quick add water →
          </button>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">Sleep Duration</span>
            <Moon className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {data.sleep.duration_hours !== null ? `${fmt(data.sleep.duration_hours, 2)} hrs` : 'Not logged'}
          </p>
          <div className="mt-3">
            <ProgressBar
              value={data.sleep.duration_hours || 0}
              max={data.sleep.target_hours}
              colorClass="bg-indigo-500"
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-emerald-200/50">
            Target: {data.sleep.target_hours}h {data.sleep.quality_rating ? `• Quality ${data.sleep.quality_rating}/5` : ''}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">Today&apos;s Workout</span>
            <Dumbbell className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {data.workout.completed_today ? (
              <Badge tone="green">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Completed ({data.workout.entries_today})
              </Badge>
            ) : (
              <Badge tone="slate">Pending today</Badge>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-emerald-200/60">
            This week: <strong>{data.workout.completed_this_week}</strong> / {data.workout.weekly_target} workout days
          </p>
          <button
            onClick={() => onNavigate('workout')}
            className="mt-2 text-[11px] font-medium text-emerald-600 hover:underline dark:text-emerald-400"
          >
            Open workout tracker →
          </button>
        </Card>
      </div>

      {/* Macros Breakdown */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold">Today&apos;s Macronutrients (Estimated)</h2>
          </div>
          <button
            onClick={() => onNavigate('nutrition')}
            className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
          >
            View all 17 nutrients →
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Protein', val: n.protein, target: n.protein_target || 56, unit: 'g', color: 'bg-emerald-500' },
            { label: 'Carbohydrates', val: n.carbs, target: n.carbs_target || 300, unit: 'g', color: 'bg-amber-500' },
            { label: 'Fat', val: n.fat, target: n.fat_target || 70, unit: 'g', color: 'bg-rose-400' },
            { label: 'Fibre', val: n.fibre, target: n.fibre_target || 38, unit: 'g', color: 'bg-teal-400' },
          ].map((m) => (
            <div key={m.label} className="card-elevated space-y-2 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-emerald-100/80">{m.label}</span>
                <span className="font-semibold">{pct(m.val, m.target)}%</span>
              </div>
              <p className="text-lg font-bold">
                {fmt(m.val, 1)} {m.unit}
                <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-emerald-200/50">
                  / {fmt(m.target, 0)} {m.unit}
                </span>
              </p>
              <ProgressBar value={m.val} max={m.target} colorClass={m.color} heightClass="h-2" />
            </div>
          ))}
        </div>
      </Card>

      {/* Weekly Progress Chart & Habit Streaks */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-1 text-sm font-semibold">Weekly Progress (Calories Logged)</h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-emerald-200/60">
            Last 7 days recorded intake — empty days reflect unlogged meals.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weekly_progress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3028" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101815',
                    borderColor: '#1f3028',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#ecfdf5',
                  }}
                  itemStyle={{ color: '#34d399' }}
                />
                <Bar dataKey="calories" name="Calories (kcal)" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Habit Streaks</h2>
            <button
              onClick={() => onNavigate('habits')}
              className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Manage →
            </button>
          </div>
          <div className="space-y-3">
            {topStreaks.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 dark:border-[#1f3028]">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{h.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-200/50">
                    Longest: {h.longest_streak} day{h.longest_streak === 1 ? '' : 's'}
                  </p>
                </div>
                <Badge tone={h.current_streak > 0 ? 'green' : 'slate'}>
                  <Flame className="h-3 w-3" />
                  {h.current_streak}d
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

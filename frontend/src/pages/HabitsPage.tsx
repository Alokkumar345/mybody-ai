import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, Flame, HeartHandshake, Plus } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { todayIso } from '../lib/utils';
import type { HabitItem, HabitsOverview } from '../types';
import { Badge, Button, Card, Input, LoadingState, Modal, PageHeader, ProgressBar } from '../components/ui';

export function HabitsPage() {
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [overview, setOverview] = useState<HabitsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const today = todayIso();

  const load = useCallback(async () => {
    const now = new Date();
    const [h, ov] = await Promise.all([
      apiRequest<HabitItem[]>(`/habits?ref_date=${today}`),
      apiRequest<HabitsOverview>(`/habits/overview?year=${now.getFullYear()}&month=${now.getMonth() + 1}`),
    ]);
    setHabits(h);
    setOverview(ov);
    setLoading(false);
  }, [today]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleHabit = async (habit: HabitItem) => {
    try {
      const res = await apiRequest<{ message: string }>(`/habits/${habit.id}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ log_date: today, completed: !habit.completed_today }),
      });
      setMessage(res.message);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Failed to update habit.');
    }
  };

  const addHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    try {
      await apiRequest('/habits', {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() || null }),
      });
      setNewName('');
      setNewDesc('');
      setNewOpen(false);
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to add habit.');
    }
  };

  if (loading || !overview) return <LoadingState />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Habit & Streak Tracker"
        subtitle="Build discipline one day at a time — missed days never delete your past history"
        action={
          <Button size="sm" onClick={() => setNewOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Habit
          </Button>
        }
      />

      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-200">
        <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {message ||
            'Progress over perfection: every completed day is permanently preserved in your history and longest streak, even if you miss a day or reset a counter.'}
        </p>
      </div>

      {/* Today's Progress + Weekly Calendar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-emerald-200/60">Today&apos;s Completion</p>
          <p className="text-3xl font-bold text-emerald-500">
            {overview.today_completed}/{overview.total_habits}
            <span className="ml-2 text-base font-medium text-slate-500 dark:text-emerald-200/60">
              ({overview.today_percentage}%)
            </span>
          </p>
          <ProgressBar value={overview.today_completed} max={overview.total_habits} />
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold">Weekly Consistency</h2>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {overview.weekly.map((d) => {
              const color =
                d.percentage >= 80
                  ? 'bg-emerald-500 text-slate-950'
                  : d.percentage >= 40
                  ? 'bg-emerald-500/35 text-emerald-950 dark:text-emerald-100'
                  : d.percentage > 0
                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                  : 'bg-slate-100 text-slate-500 dark:bg-[#15201c] dark:text-emerald-200/50';
              return (
                <div key={d.date} className={`flex flex-col items-center justify-center rounded-xl py-3 ${color}`}>
                  <span className="text-[11px] font-medium">{d.label}</span>
                  <span className="mt-1 text-sm font-bold">{d.percentage}%</span>
                  <span className="text-[10px] opacity-80">{d.completed}/{d.total}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Individual Habit Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {habits.map((h) => (
          <Card key={h.id} className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <button
                onClick={() => void toggleHabit(h)}
                aria-label={`Toggle ${h.name}`}
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                  h.completed_today
                    ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                    : 'border-slate-300 bg-transparent text-transparent hover:border-emerald-500 dark:border-[#2a4236]'
                }`}
              >
                <Check className="h-4 w-4" strokeWidth={3} />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-semibold">{h.name}</p>
                  {h.is_sensitive && <Badge tone="blue">Supportive</Badge>}
                </div>
                {h.description && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-emerald-200/60">{h.description}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-emerald-200/55">
                  <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    <Flame className="h-3.5 w-3.5" />
                    Current: {h.current_streak}d
                  </span>
                  <span>Longest: {h.longest_streak}d</span>
                  <span>30d rate: {h.completion_rate_30d}%</span>
                  <span>Total: {h.total_completed_days}d</span>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Monthly Heatmap Calendar */}
      <Card>
        <h2 className="mb-3 text-sm font-semibold">
          Monthly Completion Calendar ({new Date(overview.year, overview.month - 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })})
        </h2>
        <div className="grid grid-cols-7 gap-2 sm:grid-cols-10">
          {overview.monthly.map((d) => {
            const bg =
              d.percentage >= 80
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : d.percentage >= 40
                ? 'bg-emerald-500/40 text-emerald-950 dark:text-emerald-100'
                : d.percentage > 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-500 dark:bg-[#15201c] dark:text-emerald-200/45';
            return (
              <div key={d.date} title={`${d.date}: ${d.completed}/${d.total} (${d.percentage}%)`} className={`rounded-lg p-2 text-center text-xs ${bg}`}>
                <div>{d.day}</div>
                <div className="text-[10px] opacity-80">{d.percentage}%</div>
              </div>
            );
          })}
        </div>
      </Card>

      <Modal open={newOpen} title="Add Custom Habit" onClose={() => setNewOpen(false)}>
        <form onSubmit={addHabit} className="space-y-3">
          <Input label="Habit Name *" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g., 20-min evening walk" required />
          <Input label="Description (optional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Why this matters to you" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button type="submit">Create Habit</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

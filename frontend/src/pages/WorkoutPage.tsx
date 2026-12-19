import React, { useCallback, useEffect, useState } from 'react';
import { Dumbbell, Plus, Trash2, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../lib/api';
import { fmt, todayIso } from '../lib/utils';
import type { ExerciseItem, WorkoutAnalytics, WorkoutLogItem, WorkoutPlan } from '../types';
import { Badge, Button, Card, Input, LoadingState, PageHeader, Select } from '../components/ui';

export function WorkoutPage() {
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [logs, setLogs] = useState<WorkoutLogItem[]>([]);
  const [analytics, setAnalytics] = useState<WorkoutAnalytics | null>(null);
  const [selectedEx, setSelectedEx] = useState('');
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    exercise_name: 'Push-ups',
    workout_date: todayIso(),
    plan_type: 'home',
    sets: '3',
    reps: '12',
    weight_kg: '',
    duration_minutes: '',
    distance_km: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const loadAll = useCallback(async (progEx?: string) => {
    const [exs, pl, lg, an] = await Promise.all([
      apiRequest<ExerciseItem[]>('/workouts/exercises'),
      apiRequest<WorkoutPlan[]>('/workouts/plans'),
      apiRequest<WorkoutLogItem[]>('/workouts/logs'),
      apiRequest<WorkoutAnalytics>(`/workouts/analytics${progEx ? `?exercise_name=${encodeURIComponent(progEx)}` : ''}`),
    ]);
    setExercises(exs);
    setPlans(pl);
    setLogs(lg);
    setAnalytics(an);
    if (an.selected_exercise && (!progEx || !an.tracked_exercises.includes(progEx))) {
      setSelectedEx(an.selected_exercise);
    } else if (!an.selected_exercise) {
      setSelectedEx('');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      const matched = exercises.find((ex) => ex.name.toLowerCase() === form.exercise_name.trim().toLowerCase());
      await apiRequest('/workouts/logs', {
        method: 'POST',
        body: JSON.stringify({
          exercise_id: matched?.id || null,
          exercise_name: form.exercise_name.trim(),
          workout_date: form.workout_date,
          plan_type: form.plan_type,
          sets: form.sets ? Number(form.sets) : null,
          reps: form.reps ? Number(form.reps) : null,
          weight_kg: form.weight_kg !== '' ? Number(form.weight_kg) : null,
          duration_minutes: form.duration_minutes !== '' ? Number(form.duration_minutes) : null,
          distance_km: form.distance_km !== '' ? Number(form.distance_km) : null,
          notes: form.notes.trim() || null,
        }),
      });
      setForm((f) => ({ ...f, notes: '' }));
      setSelectedEx(form.exercise_name.trim());
      await loadAll(form.exercise_name.trim());
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to log workout.');
    } finally {
      setSaving(false);
    }
  };

  const quickFillFromPlan = (name: string, env: string, sets: number | null, reps: number | null, dur: number | null) => {
    setForm((f) => ({
      ...f,
      exercise_name: name,
      plan_type: env === 'both' ? 'cardio' : env,
      sets: sets ? String(sets) : '',
      reps: reps ? String(reps) : '',
      duration_minutes: dur ? String(dur) : '',
    }));
  };

  const deleteLog = async (id: number) => {
    await apiRequest(`/workouts/logs/${id}`, { method: 'DELETE' });
    await loadAll(selectedEx || undefined);
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workout Tracker"
        subtitle="Gym & home plans, sets/reps/weight logging, weekly volume & strength progression"
      />

      {/* Quick Log + Plans */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold">Log Exercise</h2>
          </div>
          <form onSubmit={handleLog} className="space-y-3">
            <Input
              label="Exercise Name"
              list="exercise-list"
              value={form.exercise_name}
              onChange={(e) => setForm({ ...form, exercise_name: e.target.value })}
              required
            />
            <datalist id="exercise-list">
              {exercises.map((e) => (
                <option key={e.id} value={e.name} />
              ))}
            </datalist>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Date" type="date" value={form.workout_date} onChange={(e) => setForm({ ...form, workout_date: e.target.value })} />
              <Select label="Plan Type" value={form.plan_type} onChange={(e) => setForm({ ...form, plan_type: e.target.value })}>
                <option value="gym">Gym</option>
                <option value="home">Home</option>
                <option value="cardio">Cardio</option>
                <option value="custom">Custom</option>
              </Select>
              <Input label="Sets" type="number" min={1} value={form.sets} onChange={(e) => setForm({ ...form, sets: e.target.value })} />
              <Input label="Reps" type="number" min={1} value={form.reps} onChange={(e) => setForm({ ...form, reps: e.target.value })} />
              <Input label="Weight (kg)" type="number" step="0.5" placeholder="0 = bodyweight" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
              <Input label="Duration (min)" type="number" step="0.5" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} />
            </div>
            <Input label="Distance km (running/walking)" type="number" step="0.1" value={form.distance_km} onChange={(e) => setForm({ ...form, distance_km: e.target.value })} />
            <Input label="Notes (optional)" placeholder="e.g., felt strong, clean form" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            {err && <p className="text-xs text-rose-500">{err}</p>}
            <Button type="submit" className="w-full" loading={saving}>
              <Plus className="h-4 w-4" />
              Save Workout Entry
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-3">
          <h2 className="mb-3 text-sm font-semibold">Starter Gym &amp; Home Plans</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {plans.map((p) => (
              <div key={p.id} className="card-elevated space-y-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold">{p.name}</p>
                  <Badge tone={p.environment === 'gym' ? 'blue' : 'green'}>{p.environment}</Badge>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">{p.description}</p>
                <div className="space-y-1">
                  {p.exercises.map((ex, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => quickFillFromPlan(ex.exercise_name, p.environment, ex.sets, ex.reps, ex.duration_minutes)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[11px] hover:bg-emerald-500/10"
                    >
                      <span className="font-medium">{ex.exercise_name}</span>
                      <span className="text-slate-500 dark:text-emerald-200/50">
                        {ex.sets && ex.reps ? `${ex.sets}×${ex.reps}` : ex.duration_minutes ? `${ex.duration_minutes}m` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-semibold">Weekly Workout Consistency (Sessions)</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.weekly || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3028" opacity={0.35} />
                <XAxis dataKey="week" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#101815', borderColor: '#1f3028', borderRadius: '12px', fontSize: '12px', color: '#ecfdf5' }} itemStyle={{ color: '#34d399' }} />
                <Bar dataKey="sessions" name="Days Trained" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold">Strength / Rep Progression</h2>
            </div>
            {(analytics?.tracked_exercises.length || 0) > 0 && (
              <select
                value={selectedEx}
                onChange={(e) => {
                  setSelectedEx(e.target.value);
                  void loadAll(e.target.value);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
              >
                {analytics?.tracked_exercises.map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            )}
          </div>
          {(analytics?.progression.length || 0) === 0 ? (
            <p className="py-16 text-center text-xs text-slate-500">Log a few workouts to see progression curves here.</p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics?.progression || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f3028" opacity={0.35} />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#101815', borderColor: '#1f3028', borderRadius: '12px', fontSize: '12px', color: '#ecfdf5' }} />
                  <Line type="monotone" dataKey="max_weight_kg" name="Max Weight (kg)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="total_reps" name="Total Reps" stroke="#38bdf8" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* History */}
      <Card>
        <h2 className="mb-3 text-sm font-semibold">Recent Workout Logs</h2>
        {logs.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No workouts logged yet. Pick an exercise above to begin.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500 dark:border-[#1f3028]">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Exercise</th>
                  <th className="py-2 pr-3">Plan</th>
                  <th className="py-2 pr-3">Sets × Reps</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2 pr-3">Duration</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a2923]">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{l.workout_date}</td>
                    <td className="py-2.5 pr-3 font-medium">{l.exercise_name}</td>
                    <td className="py-2.5 pr-3 capitalize"><Badge tone="slate">{l.plan_type}</Badge></td>
                    <td className="py-2.5 pr-3">{l.sets && l.reps ? `${l.sets} × ${l.reps}` : '—'}</td>
                    <td className="py-2.5 pr-3">{l.weight_kg !== null ? `${fmt(l.weight_kg)} kg` : '—'}</td>
                    <td className="py-2.5 pr-3">{l.duration_minutes ? `${fmt(l.duration_minutes)} min` : '—'}</td>
                    <td className="py-2.5 text-right">
                      <button onClick={() => void deleteLog(l.id)} aria-label="Delete workout" className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

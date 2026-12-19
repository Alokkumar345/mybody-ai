import React, { useCallback, useEffect, useState } from 'react';
import { Moon, Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../lib/api';
import { fmt, todayIso } from '../lib/utils';
import type { SleepSummaryData } from '../types';
import { Badge, Button, Card, Input, LoadingState, PageHeader, Select } from '../components/ui';

export function SleepPage() {
  const [data, setData] = useState<SleepSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    log_date: todayIso(),
    sleep_time: '23:00',
    wake_time: '07:00',
    quality_rating: '4',
    notes: '',
  });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await apiRequest<SleepSummaryData>('/sleep/summary');
    setData(res);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/sleep/logs', {
        method: 'POST',
        body: JSON.stringify({
          log_date: form.log_date,
          sleep_time: form.sleep_time,
          wake_time: form.wake_time,
          quality_rating: Number(form.quality_rating),
          notes: form.notes.trim() || null,
        }),
      });
      setForm((f) => ({ ...f, notes: '' }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log sleep.');
    }
  };

  const remove = async (id: number) => {
    setError('');
    try {
      await apiRequest(`/sleep/logs/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete sleep log.');
    }
  };

  if (loading || !data) return <LoadingState />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sleep Tracker"
        subtitle="Track bedtime consistency, automatic duration calculation, and sleep quality"
        action={
          <Badge tone="blue">
            <Moon className="h-3.5 w-3.5" />
            Schedule: {data.bedtime_target} → {data.wake_time_target}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60">7-Day Avg Duration</p>
          <p className="mt-1 text-3xl font-bold text-indigo-400">
            {data.avg_hours_7d !== null ? `${fmt(data.avg_hours_7d, 2)} hrs` : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-emerald-200/50">Target: {data.target_hours} hours/night</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60">7-Day Avg Quality</p>
          <p className="mt-1 text-3xl font-bold text-emerald-500">
            {data.avg_quality_7d !== null ? `${fmt(data.avg_quality_7d, 1)} / 5` : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-emerald-200/50">Self-reported morning recovery score</p>
        </Card>
        <Card>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60">Consistency Schedule</p>
          <p className="mt-1 text-2xl font-bold">{data.bedtime_target} – {data.wake_time_target}</p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-emerald-200/50">Adjust targets in My Profile &amp; enable bedtime reminders in Settings</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Log Sleep Night</h2>
          <form onSubmit={handleSave} className="space-y-3">
            <Input label="Wake-up Date" type="date" value={form.log_date} onChange={(e) => setForm({ ...form, log_date: e.target.value })} required />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Bedtime" type="time" value={form.sleep_time} onChange={(e) => setForm({ ...form, sleep_time: e.target.value })} required />
              <Input label="Wake-up Time" type="time" value={form.wake_time} onChange={(e) => setForm({ ...form, wake_time: e.target.value })} required />
            </div>
            <Select label="Sleep Quality (1–5)" value={form.quality_rating} onChange={(e) => setForm({ ...form, quality_rating: e.target.value })}>
              <option value="5">5 — Excellent &amp; refreshed</option>
              <option value="4">4 — Good</option>
              <option value="3">3 — Average</option>
              <option value="2">2 — Restless</option>
              <option value="1">1 — Poor</option>
            </Select>
            <Input label="Notes (optional)" placeholder="e.g., no screens 45m before bed" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            {error && <p className="text-xs text-rose-500">{error}</p>}
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" />
              Save Sleep Log
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-3">
          <h2 className="mb-3 text-sm font-semibold">Last 7 Nights (hours)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weekly_chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3028" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} domain={[0, 12]} />
                <Tooltip contentStyle={{ backgroundColor: '#101815', borderColor: '#1f3028', borderRadius: '12px', fontSize: '12px', color: '#ecfdf5' }} itemStyle={{ color: '#a5b4fc' }} />
                <ReferenceLine y={data.target_hours} stroke="#10b981" strokeDasharray="4 4" label={{ value: 'Target', fill: '#10b981', fontSize: 11 }} />
                <Bar dataKey="duration_hours" name="Hours Slept" fill="#6366f1" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold">Sleep History</h2>
        {data.logs.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No sleep nights logged yet.</p>
        ) : (
          <div className="space-y-2">
            {data.logs.map((l) => (
              <div key={l.id} className="card-elevated flex items-center justify-between px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-semibold">
                    {l.log_date} • {fmt(l.duration_hours, 2)} hrs ({l.sleep_time} → {l.wake_time})
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                    Quality: {l.quality_rating}/5 {l.notes ? `• ${l.notes}` : ''}
                  </p>
                </div>
                <button onClick={() => void remove(l.id)} aria-label="Delete sleep log" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

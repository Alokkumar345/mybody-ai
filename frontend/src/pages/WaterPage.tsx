import React, { useCallback, useEffect, useState } from 'react';
import { Droplets, Plus, Settings2, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../lib/api';
import { fmt, todayIso } from '../lib/utils';
import type { WaterDailyData } from '../types';
import { Button, Card, Input, LoadingState, PageHeader, ProgressBar, Select } from '../components/ui';

export function WaterPage() {
  const [logDate, setLogDate] = useState(todayIso());
  const [data, setData] = useState<WaterDailyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [customMl, setCustomMl] = useState('');
  const [goalMl, setGoalMl] = useState('');
  const [climate, setClimate] = useState('warm');
  const [activity, setActivity] = useState('moderate');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<WaterDailyData>(`/water/daily?log_date=${logDate}`);
      setData(res);
      setGoalMl(String(res.target_ml));
      setClimate(res.climate);
      setActivity(res.activity_level);
    } finally {
      setLoading(false);
    }
  }, [logDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const [err, setErr] = useState('');

  const addWater = async (amount: number) => {
    if (!amount || amount <= 0) {
      setErr('Enter a positive water amount in ml.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await apiRequest('/water/logs', {
        method: 'POST',
        body: JSON.stringify({ log_date: logDate, amount_ml: amount }),
      });
      setCustomMl('');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to log water.');
    }
  };

  const removeLog = async (id: number) => {
    setErr('');
    try {
      await apiRequest(`/water/logs/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to delete water entry.');
    }
  };

  const saveGoal = async () => {
    setErr('');
    setMsg('');
    try {
      await apiRequest('/water/goal', {
        method: 'PUT',
        body: JSON.stringify({
          daily_water_ml: Number(goalMl),
          climate,
          activity_level: activity,
        }),
      });
      setMsg('Hydration goal updated.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update hydration goal.');
    }
  };

  if (loading || !data) return <LoadingState />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Water Tracker"
        subtitle="Flexible hydration goal adapted to your activity level and climate"
        action={
          <input
            type="date"
            value={logDate}
            onChange={(e) => setLogDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">Today&apos;s Hydration</p>
              <p className="text-3xl font-bold text-cyan-500">
                {fmt(data.total_ml, 0)} <span className="text-sm font-normal text-slate-500 dark:text-emerald-200/60">/ {fmt(data.target_ml, 0)} ml</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">{fmt(data.percentage, 0)}%</p>
              <p className="text-xs text-slate-500 dark:text-emerald-200/60">{fmt(data.remaining_ml, 0)} ml remaining</p>
            </div>
          </div>

          <ProgressBar value={data.total_ml} max={data.target_ml} colorClass="bg-cyan-500" heightClass="h-4" />

          <div className="flex flex-wrap gap-2">
            {[150, 250, 500].map((amt) => (
              <Button key={amt} variant="secondary" onClick={() => void addWater(amt)}>
                <Droplets className="h-4 w-4 text-cyan-500" />
                +{amt} ml
              </Button>
            ))}
            <div className="flex flex-1 min-w-[200px] gap-2">
              <input
                type="number"
                placeholder="Custom ml"
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
              />
              <Button onClick={() => void addWater(Number(customMl))}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold">Adjust Daily Goal</h2>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
            Estimated formula suggestion: <strong>{fmt(data.recommended_ml, 0)} ml</strong>. Adjust for heat, sweat, or comfort.
          </p>
          <Input label="Goal (ml)" type="number" min={1000} max={8000} value={goalMl} onChange={(e) => setGoalMl(e.target.value)} />
          <Select label="Climate" value={climate} onChange={(e) => setClimate(e.target.value)}>
            <option value="cool">Cool</option>
            <option value="moderate">Moderate</option>
            <option value="warm">Warm</option>
            <option value="hot_humid">Hot &amp; Humid</option>
          </Select>
          <Select label="Activity Level" value={activity} onChange={(e) => setActivity(e.target.value)}>
            <option value="sedentary">Sedentary</option>
            <option value="light">Light</option>
            <option value="moderate">Moderate</option>
            <option value="active">Active</option>
            <option value="very_active">Very Active</option>
          </Select>
          <Button size="sm" className="w-full" onClick={() => void saveGoal()}>Update Goal</Button>
          {err && <p className="text-xs text-rose-500">{err}</p>}
          {msg && <p className="text-xs text-emerald-500">{msg}</p>}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-semibold">7-Day Hydration History (ml)</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weekly_history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3028" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: '#101815', borderColor: '#1f3028', borderRadius: '12px', fontSize: '12px', color: '#ecfdf5' }} itemStyle={{ color: '#67e8f9' }} />
                <Bar dataKey="amount_ml" name="Water (ml)" fill="#06b6d4" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-semibold">Today&apos;s Log Entries</h2>
          {data.logs.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No water logged on this date yet.</p>
          ) : (
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {data.logs.map((l) => (
                <div key={l.id} className="card-elevated flex items-center justify-between px-3 py-2.5">
                  <div>
                    <p className="text-xs font-semibold">{fmt(l.amount_ml, 0)} ml</p>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/50">
                      {new Date(l.logged_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <button onClick={() => void removeLog(l.id)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10" aria-label="Delete water entry">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

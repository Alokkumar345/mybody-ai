import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { fmt, todayIso } from '../lib/utils';
import type { DailyNutritionData } from '../types';
import { Badge, Card, LoadingState, PageHeader, ProgressBar } from '../components/ui';

export function NutritionPage() {
  const [logDate, setLogDate] = useState(todayIso());
  const [data, setData] = useState<DailyNutritionData | null>(null);
  const [filter, setFilter] = useState<'all' | 'macro' | 'vitamin' | 'mineral'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    void apiRequest<DailyNutritionData>(`/foods/daily?log_date=${logDate}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [logDate]);

  const items = (data?.nutrients || []).filter((n) => filter === 'all' || n.group === filter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nutrition Analysis"
        subtitle="All 17 macros, vitamins, and minerals with age-appropriate references & upper limit safety notes"
        action={
          <input
            type="date"
            value={logDate}
            onChange={(e) => setLogDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
          />
        }
      />

      <div className="flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-800 dark:text-sky-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Reference values follow NIH/ICMR-NIN adult guidelines (adjusted for your age, gender, and vegetarian iron bioavailability where applicable).
          <strong> MyBody AI does not automatically recommend supplements.</strong> Fat-soluble vitamins (A, D, E) and minerals like iron, zinc, and calcium can be harmful in excess — confirm deficiencies with blood tests before supplementing.
        </p>
      </div>

      {data && data.warnings.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
          {data.warnings.map((w, i) => (
            <p key={i} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{w}</span>
            </p>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(['all', 'macro', 'vitamin', 'mineral'] as const).map((g) => (
          <button
            key={g}
            onClick={() => setFilter(g)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
              filter === g
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-white text-slate-600 border border-slate-200 dark:bg-[#101815] dark:border-[#1f3028] dark:text-emerald-200/70'
            }`}
          >
            {g === 'all' ? 'All 17 Nutrients' : `${g}s`}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((n) => {
            const barColor = n.ul_exceeded
              ? 'bg-rose-500'
              : n.percentage >= 85
              ? 'bg-emerald-500'
              : n.percentage >= 45
              ? 'bg-amber-500'
              : 'bg-slate-400 dark:bg-emerald-900';

            return (
              <Card key={n.key} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold">{n.label}</h3>
                      <Badge tone="slate">{n.group}</Badge>
                      {n.ul_exceeded && <Badge tone="rose">Above UL!</Badge>}
                      {n.has_missing_data && <Badge tone="amber">Incomplete Data</Badge>}
                      {!n.has_missing_data && n.has_estimated_data && <Badge tone="blue">Estimated</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-emerald-200/60">
                      Consumed: <strong>{fmt(n.consumed, 2)} {n.unit}</strong> • Target: {fmt(n.target, 1)} {n.unit} • Remaining: {fmt(n.remaining, 2)} {n.unit}
                    </p>
                  </div>
                  <span className={`text-sm font-bold ${n.ul_exceeded ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {fmt(n.percentage, 0)}%
                  </span>
                </div>

                <ProgressBar value={n.consumed} max={n.target} colorClass={barColor} />

                <p className="text-[11px] text-slate-600 dark:text-emerald-100/70">
                  <strong>Food sources:</strong> {n.food_sources}
                </p>

                {n.upper_limit && (
                  <p className="text-[11px] text-slate-500 dark:text-emerald-200/55">
                    <strong>Upper Limit (UL):</strong> {n.upper_limit} {n.unit}/day
                  </p>
                )}

                {n.ul_note && (
                  <p className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600 dark:bg-[#0c1410] dark:text-emerald-200/60">
                    {n.ul_note}
                  </p>
                )}

                {n.missing_from_foods.length > 0 && (
                  <p className="text-[11px] text-amber-500">
                    Missing verified data in: {n.missing_from_foods.join(', ')}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

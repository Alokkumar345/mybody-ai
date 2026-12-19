import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Plus, Trash2, TrendingUp } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest, photoAuthUrl } from '../lib/api';
import { fmt, todayIso } from '../lib/utils';
import type { TransformationSummary } from '../types';
import { Badge, Button, Card, Input, LoadingState, PageHeader, Select } from '../components/ui';

export function TransformationPage() {
  const [data, setData] = useState<TransformationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [mForm, setMForm] = useState({
    log_date: todayIso(),
    weight_kg: '',
    waist_cm: '',
    chest_cm: '',
    arm_cm: '',
    shoulder_cm: '',
    notes: '',
  });

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoDate, setPhotoDate] = useState(todayIso());
  const [photoPose, setPhotoPose] = useState<'front' | 'side' | 'back'>('front');
  const [photoMilestone, setPhotoMilestone] = useState('1');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const res = await apiRequest<TransformationSummary>('/transformation/summary');
    setData(res);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const opt = (v: string) => (v.trim() === '' ? null : Number(v));
    try {
      await apiRequest('/transformation/measurements', {
        method: 'POST',
        body: JSON.stringify({
          log_date: mForm.log_date,
          weight_kg: opt(mForm.weight_kg),
          waist_cm: opt(mForm.waist_cm),
          chest_cm: opt(mForm.chest_cm),
          arm_cm: opt(mForm.arm_cm),
          shoulder_cm: opt(mForm.shoulder_cm),
          notes: mForm.notes.trim() || null,
        }),
      });
      setMForm({ log_date: todayIso(), weight_kg: '', waist_cm: '', chest_cm: '', arm_cm: '', shoulder_cm: '', notes: '' });
      setMsg('Measurement saved.');
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Failed to save measurement.');
    }
  };

  const deleteMeasurement = async (id: number) => {
    setErr('');
    try {
      await apiRequest(`/transformation/measurements/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to delete measurement.');
    }
  };

  const uploadPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoFile) return;
    setUploading(true);
    setErr('');
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', photoFile);
      fd.append('log_date', photoDate);
      fd.append('pose', photoPose);
      if (photoMilestone) fd.append('milestone_day', photoMilestone);
      await apiRequest('/transformation/photos', { method: 'POST', body: fd });
      setPhotoFile(null);
      setMsg('Progress photo stored privately.');
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const deletePhoto = async (id: number) => {
    setErr('');
    try {
      await apiRequest(`/transformation/photos/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to delete photo.');
    }
  };

  if (loading || !data) return <LoadingState />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Body Transformation"
        subtitle="Track measurements, private progress photos, and Day 1 / 30 / 60 / 90 / 180 / 365 milestones"
        action={<Badge tone="green">Day {data.transformation_day} of 365</Badge>}
      />

      {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">{msg}</div>}
      {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-600 dark:text-rose-300">{err}</div>}

      {/* Milestones */}
      <Card>
        <h2 className="mb-3 text-sm font-semibold">365-Day Milestone Comparisons</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.milestones.map((m) => (
            <div key={m.milestone_day} className="card-elevated space-y-2 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">Day {m.milestone_day}</p>
                <Badge tone={m.reached ? 'green' : 'slate'}>{m.reached ? 'Reached' : m.target_date}</Badge>
              </div>
              {m.measurement ? (
                <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600 dark:text-emerald-100/75">
                  <span>Weight: <strong>{m.measurement.weight_kg ? `${fmt(m.measurement.weight_kg)} kg` : '—'}</strong></span>
                  <span>Waist: <strong>{m.measurement.waist_cm ? `${fmt(m.measurement.waist_cm)} cm` : '—'}</strong></span>
                  <span>Chest: <strong>{m.measurement.chest_cm ? `${fmt(m.measurement.chest_cm)} cm` : '—'}</strong></span>
                  <span>Arm: <strong>{m.measurement.arm_cm ? `${fmt(m.measurement.arm_cm)} cm` : '—'}</strong></span>
                  <span>Shoulder: <strong>{m.measurement.shoulder_cm ? `${fmt(m.measurement.shoulder_cm)} cm` : '—'}</strong></span>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/50">No measurement logged near this milestone yet.</p>
              )}
              {m.photos.length > 0 && (
                <div className="flex gap-2 pt-1">
                  {m.photos.map((p) => (
                    <img
                      key={p.id}
                      src={photoAuthUrl(p.url)}
                      alt={`Day ${m.milestone_day} ${p.pose}`}
                      className="h-16 w-16 rounded-lg object-cover border border-slate-300 dark:border-[#24392f]"
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Forms */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-semibold">Log Body Measurements</h2>
          <form onSubmit={submitMeasurement} className="space-y-3">
            <Input label="Date" type="date" value={mForm.log_date} onChange={(e) => setMForm({ ...mForm, log_date: e.target.value })} required />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Input label="Weight (kg)" type="number" step="0.1" value={mForm.weight_kg} onChange={(e) => setMForm({ ...mForm, weight_kg: e.target.value })} />
              <Input label="Waist (cm)" type="number" step="0.1" value={mForm.waist_cm} onChange={(e) => setMForm({ ...mForm, waist_cm: e.target.value })} />
              <Input label="Chest (cm)" type="number" step="0.1" value={mForm.chest_cm} onChange={(e) => setMForm({ ...mForm, chest_cm: e.target.value })} />
              <Input label="Arm (cm)" type="number" step="0.1" value={mForm.arm_cm} onChange={(e) => setMForm({ ...mForm, arm_cm: e.target.value })} />
              <Input label="Shoulder (cm)" type="number" step="0.1" value={mForm.shoulder_cm} onChange={(e) => setMForm({ ...mForm, shoulder_cm: e.target.value })} />
            </div>
            <Input label="Notes (optional)" placeholder="e.g., fasted morning weigh-in" value={mForm.notes} onChange={(e) => setMForm({ ...mForm, notes: e.target.value })} />
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" />
              Save Measurements
            </Button>
          </form>
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Camera className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold">Private Progress Photo Upload</h2>
          </div>
          <p className="mb-3 text-[11px] text-slate-500 dark:text-emerald-200/60">
            Photos are stored privately on the server and served only to your authenticated session.
          </p>
          <form onSubmit={uploadPhoto} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <Input label="Date" type="date" value={photoDate} onChange={(e) => setPhotoDate(e.target.value)} />
              <Select label="Pose" value={photoPose} onChange={(e) => setPhotoPose(e.target.value as 'front' | 'side' | 'back')}>
                <option value="front">Front</option>
                <option value="side">Side</option>
                <option value="back">Back</option>
              </Select>
              <Select label="Milestone" value={photoMilestone} onChange={(e) => setPhotoMilestone(e.target.value)}>
                <option value="1">Day 1</option>
                <option value="30">Day 30</option>
                <option value="60">Day 60</option>
                <option value="90">Day 90</option>
                <option value="180">Day 180</option>
                <option value="365">Day 365</option>
              </Select>
            </div>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-[#24392f] dark:bg-[#0c1410]"
            />
            <Button type="submit" className="w-full" disabled={!photoFile} loading={uploading}>
              <Camera className="h-4 w-4" />
              Upload Private Photo
            </Button>
          </form>
        </Card>
      </div>

      {/* Charts */}
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-emerald-500" />
          <h2 className="text-sm font-semibold">Weight &amp; Measurement Trends</h2>
        </div>
        {data.chart_data.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500">Log body measurements to see your transformation chart.</p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.chart_data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f3028" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#101815', borderColor: '#1f3028', borderRadius: '12px', fontSize: '12px', color: '#ecfdf5' }} />
                <Legend />
                <Line type="monotone" dataKey="weight_kg" name="Weight (kg)" stroke="#10b981" strokeWidth={2.5} connectNulls />
                <Line type="monotone" dataKey="waist_cm" name="Waist (cm)" stroke="#f59e0b" strokeWidth={2} connectNulls />
                <Line type="monotone" dataKey="chest_cm" name="Chest (cm)" stroke="#38bdf8" strokeWidth={2} connectNulls />
                <Line type="monotone" dataKey="arm_cm" name="Arm (cm)" stroke="#a78bfa" strokeWidth={2} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Gallery */}
      {data.photos.length > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">Private Progress Gallery</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {data.photos.map((p) => (
              <div key={p.id} className="card-elevated overflow-hidden">
                <img src={photoAuthUrl(p.url)} alt={`${p.log_date} ${p.pose}`} className="h-44 w-full object-cover" />
                <div className="flex items-center justify-between p-2 text-[11px]">
                  <div>
                    <p className="font-semibold capitalize">{p.pose}{p.milestone_day ? ` • Day ${p.milestone_day}` : ''}</p>
                    <p className="text-slate-500 dark:text-emerald-200/50">{p.log_date}</p>
                  </div>
                  <button onClick={() => void deletePhoto(p.id)} aria-label="Delete photo" className="rounded p-1 text-rose-500 hover:bg-rose-500/10">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Measurements table */}
      {data.measurements.length > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">Measurement History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500 dark:border-[#1f3028]">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2 pr-3">Waist</th>
                  <th className="py-2 pr-3">Chest</th>
                  <th className="py-2 pr-3">Arm</th>
                  <th className="py-2 pr-3">Shoulder</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a2923]">
                {data.measurements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-3">{m.log_date}</td>
                    <td className="py-2 pr-3 font-medium">{m.weight_kg ? `${fmt(m.weight_kg)} kg` : '—'}</td>
                    <td className="py-2 pr-3">{m.waist_cm ? `${fmt(m.waist_cm)} cm` : '—'}</td>
                    <td className="py-2 pr-3">{m.chest_cm ? `${fmt(m.chest_cm)} cm` : '—'}</td>
                    <td className="py-2 pr-3">{m.arm_cm ? `${fmt(m.arm_cm)} cm` : '—'}</td>
                    <td className="py-2 pr-3">{m.shoulder_cm ? `${fmt(m.shoulder_cm)} cm` : '—'}</td>
                    <td className="py-2 text-right">
                      <button onClick={() => void deleteMeasurement(m.id)} aria-label="Delete measurement" className="rounded p-1 text-rose-500 hover:bg-rose-500/10">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

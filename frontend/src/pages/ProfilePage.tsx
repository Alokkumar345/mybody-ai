import React, { useEffect, useState } from 'react';
import { Calculator, Info, Save } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { fmt } from '../lib/utils';
import type { Profile } from '../types';
import { Badge, Button, Card, Input, LoadingState, PageHeader, Select } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    age: '21',
    gender: 'male',
    height_cm: '',
    weight_kg: '',
    target_weight_kg: '',
    fitness_goal: 'recomposition',
    diet_preference: 'vegetarian',
    activity_level: 'moderate',
    food_budget_monthly_inr: '',
    workout_experience: 'beginner',
    transformation_start_date: '',
    climate: 'warm',
    bedtime_target: '23:00',
    wake_time_target: '07:00',
    daily_sleep_hours: '8',
    weekly_workouts: '5',
    custom_daily_calories: '',
    custom_daily_water_ml: '',
  });

  useEffect(() => {
    void (async () => {
      try {
        const p = await apiRequest<Profile>('/profile');
        setProfile(p);
        setForm({
          full_name: p.full_name,
          age: String(p.age),
          gender: p.gender,
          height_cm: p.height_cm ? String(p.height_cm) : '',
          weight_kg: p.weight_kg ? String(p.weight_kg) : '',
          target_weight_kg: p.target_weight_kg ? String(p.target_weight_kg) : '',
          fitness_goal: p.fitness_goal,
          diet_preference: p.diet_preference,
          activity_level: p.activity_level,
          food_budget_monthly_inr: p.food_budget_monthly_inr ? String(p.food_budget_monthly_inr) : '',
          workout_experience: p.workout_experience,
          transformation_start_date: p.transformation_start_date,
          climate: p.climate,
          bedtime_target: p.bedtime_target,
          wake_time_target: p.wake_time_target,
          daily_sleep_hours: String(p.daily_sleep_hours),
          weekly_workouts: String(p.weekly_workouts),
          custom_daily_calories: p.is_custom_calories && p.daily_calories ? String(p.daily_calories) : '',
          custom_daily_water_ml: p.is_custom_water ? String(p.daily_water_ml) : '',
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        full_name: form.full_name.trim(),
        age: Number(form.age),
        gender: form.gender,
        height_cm: form.height_cm ? Number(form.height_cm) : null,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
        target_weight_kg: form.target_weight_kg ? Number(form.target_weight_kg) : null,
        fitness_goal: form.fitness_goal,
        diet_preference: form.diet_preference,
        activity_level: form.activity_level,
        food_budget_monthly_inr: form.food_budget_monthly_inr ? Number(form.food_budget_monthly_inr) : null,
        workout_experience: form.workout_experience,
        transformation_start_date: form.transformation_start_date || null,
        climate: form.climate,
        bedtime_target: form.bedtime_target,
        wake_time_target: form.wake_time_target,
        daily_sleep_hours: Number(form.daily_sleep_hours) || 8,
        weekly_workouts: Number(form.weekly_workouts) || 5,
        custom_daily_calories: form.custom_daily_calories ? Number(form.custom_daily_calories) : null,
        custom_daily_water_ml: form.custom_daily_water_ml ? Number(form.custom_daily_water_ml) : null,
      };
      const updated = await apiRequest<Profile>('/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setProfile(updated);
      await refreshUser();
      setMessage('Profile saved and nutrition/hydration estimates recalculated.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Profile"
        subtitle="Personal metrics and validated Mifflin-St Jeor energy target calculator"
        action={
          profile && <Badge tone="green">Day {profile.transformation_day} of 365</Badge>
        }
      />

      {profile && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <p className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">Body Mass Index (BMI)</p>
            <p className="mt-1 text-3xl font-bold">{profile.bmi ?? '—'}</p>
            {profile.bmi_category && (
              <div className="mt-1.5">
                <Badge tone={profile.bmi_category.includes('Normal') ? 'green' : 'amber'}>
                  {profile.bmi_category}
                </Badge>
              </div>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-emerald-200/55">
              <Info className="mr-1 inline h-3 w-3" />
              {profile.bmi_disclaimer}
            </p>
          </Card>

          <Card>
            <p className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">
              Estimated Energy Target
            </p>
            <p className="mt-1 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
              {profile.daily_calories ? `${fmt(profile.daily_calories, 0)} kcal` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-emerald-200/60">
              BMR: {profile.bmr ? `${fmt(profile.bmr, 0)} kcal` : '—'} • TDEE: {profile.tdee ? `${fmt(profile.tdee, 0)} kcal` : '—'}
            </p>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-emerald-200/55">
              <Calculator className="mr-1 inline h-3 w-3" />
              {profile.calorie_formula}
            </p>
          </Card>

          <Card>
            <p className="text-xs font-medium text-slate-500 dark:text-emerald-200/60">Macro &amp; Hydration Targets</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div className="card-elevated p-2">
                <span className="text-slate-500 dark:text-emerald-200/60">Protein</span>
                <p className="font-bold">{profile.daily_protein_g ? `${fmt(profile.daily_protein_g, 0)} g` : '—'}</p>
              </div>
              <div className="card-elevated p-2">
                <span className="text-slate-500 dark:text-emerald-200/60">Carbs</span>
                <p className="font-bold">{profile.daily_carbs_g ? `${fmt(profile.daily_carbs_g, 0)} g` : '—'}</p>
              </div>
              <div className="card-elevated p-2">
                <span className="text-slate-500 dark:text-emerald-200/60">Fat</span>
                <p className="font-bold">{profile.daily_fat_g ? `${fmt(profile.daily_fat_g, 0)} g` : '—'}</p>
              </div>
              <div className="card-elevated p-2">
                <span className="text-slate-500 dark:text-emerald-200/60">Water</span>
                <p className="font-bold">{fmt(profile.daily_water_ml, 0)} ml</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      <Card>
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Full Name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
            />
            <Input
              label="Age (years)"
              type="number"
              min={13}
              max={100}
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              required
            />
            <Select
              label="Gender"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
            <Input
              label="Height (cm)"
              type="number"
              step="0.1"
              placeholder="e.g., 175"
              value={form.height_cm}
              onChange={(e) => setForm({ ...form, height_cm: e.target.value })}
            />
            <Input
              label="Current Weight (kg)"
              type="number"
              step="0.1"
              placeholder="e.g., 72"
              value={form.weight_kg}
              onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
            />
            <Input
              label="Target Weight (kg)"
              type="number"
              step="0.1"
              placeholder="e.g., 68"
              value={form.target_weight_kg}
              onChange={(e) => setForm({ ...form, target_weight_kg: e.target.value })}
            />
            <Select
              label="Fitness Goal"
              value={form.fitness_goal}
              onChange={(e) => setForm({ ...form, fitness_goal: e.target.value })}
            >
              <option value="recomposition">Body Recomposition</option>
              <option value="fat_loss">Fat Loss (Gentle Deficit)</option>
              <option value="muscle_gain">Lean Muscle Gain</option>
              <option value="maintenance">Maintenance</option>
              <option value="endurance">Endurance / Conditioning</option>
            </Select>
            <Select
              label="Diet Preference"
              value={form.diet_preference}
              onChange={(e) => setForm({ ...form, diet_preference: e.target.value })}
            >
              <option value="vegetarian">Vegetarian</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="non_vegetarian">Non-Vegetarian</option>
              <option value="vegan">Vegan</option>
            </Select>
            <Select
              label="Activity Level"
              value={form.activity_level}
              onChange={(e) => setForm({ ...form, activity_level: e.target.value })}
            >
              <option value="sedentary">Sedentary (desk job, minimal exercise)</option>
              <option value="light">Light (1–3 light workouts/week)</option>
              <option value="moderate">Moderate (3–5 workouts/week)</option>
              <option value="active">Active (6–7 hard workouts/week)</option>
              <option value="very_active">Very Active (physical job + training)</option>
            </Select>
            <Input
              label="Monthly Food Budget (₹ INR)"
              type="number"
              placeholder="e.g., 6000"
              value={form.food_budget_monthly_inr}
              onChange={(e) => setForm({ ...form, food_budget_monthly_inr: e.target.value })}
            />
            <Select
              label="Workout Experience"
              value={form.workout_experience}
              onChange={(e) => setForm({ ...form, workout_experience: e.target.value })}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </Select>
            <Select
              label="Local Climate (affects hydration)"
              value={form.climate}
              onChange={(e) => setForm({ ...form, climate: e.target.value })}
            >
              <option value="cool">Cool</option>
              <option value="moderate">Moderate</option>
              <option value="warm">Warm</option>
              <option value="hot_humid">Hot &amp; Humid</option>
            </Select>
            <Input
              label="Day 1 Start Date"
              type="date"
              value={form.transformation_start_date}
              onChange={(e) => setForm({ ...form, transformation_start_date: e.target.value })}
            />
            <Input
              label="Target Bedtime"
              type="time"
              value={form.bedtime_target}
              onChange={(e) => setForm({ ...form, bedtime_target: e.target.value })}
            />
            <Input
              label="Target Wake-up Time"
              type="time"
              value={form.wake_time_target}
              onChange={(e) => setForm({ ...form, wake_time_target: e.target.value })}
            />
            <Input
              label="Custom Calorie Target (optional)"
              type="number"
              placeholder="Leave blank for auto"
              hint="Overrides Mifflin-St Jeor estimate"
              value={form.custom_daily_calories}
              onChange={(e) => setForm({ ...form, custom_daily_calories: e.target.value })}
            />
            <Input
              label="Custom Water Goal ml (optional)"
              type="number"
              placeholder="Leave blank for auto"
              value={form.custom_daily_water_ml}
              onChange={(e) => setForm({ ...form, custom_daily_water_ml: e.target.value })}
            />
            <Input
              label="Target Sleep Duration (hours)"
              type="number"
              step="0.5"
              min={4}
              max={12}
              value={form.daily_sleep_hours}
              onChange={(e) => setForm({ ...form, daily_sleep_hours: e.target.value })}
            />
            <Input
              label="Weekly Workout Target (days)"
              type="number"
              min={1}
              max={7}
              value={form.weekly_workouts}
              onChange={(e) => setForm({ ...form, weekly_workouts: e.target.value })}
            />
          </div>

          {error && <p className="whitespace-pre-line text-xs text-rose-500">{error}</p>}
          {message && <p className="text-xs text-emerald-500">{message}</p>}

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save &amp; Recalculate Targets
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

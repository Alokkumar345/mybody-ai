export interface User {
  id: number;
  email: string;
  full_name: string;
  created_at: string;
}

export interface Profile {
  full_name: string;
  email: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  height_cm: number | null;
  weight_kg: number | null;
  target_weight_kg: number | null;
  fitness_goal: 'fat_loss' | 'muscle_gain' | 'recomposition' | 'maintenance' | 'endurance';
  diet_preference: 'vegetarian' | 'eggetarian' | 'non_vegetarian' | 'vegan';
  activity_level: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  food_budget_monthly_inr: number | null;
  workout_experience: 'beginner' | 'intermediate' | 'advanced';
  transformation_start_date: string;
  transformation_day: number;
  climate: 'cool' | 'moderate' | 'warm' | 'hot_humid';
  bedtime_target: string;
  wake_time_target: string;
  bmi: number | null;
  bmi_category: string | null;
  bmi_disclaimer: string;
  bmr: number | null;
  tdee: number | null;
  calorie_formula: string;
  daily_calories: number | null;
  daily_protein_g: number | null;
  daily_carbs_g: number | null;
  daily_fat_g: number | null;
  daily_fibre_g: number;
  daily_water_ml: number;
  recommended_water_ml: number;
  daily_sleep_hours: number;
  weekly_workouts: number;
  is_custom_calories: boolean;
  is_custom_water: boolean;
}

export interface DashboardData {
  date: string;
  user_name: string;
  transformation_day: number;
  transformation_start_date: string;
  current_weight_kg: number | null;
  target_weight_kg: number | null;
  profile_complete: boolean;
  nutrition: {
    calories: number;
    calories_target: number | null;
    protein: number;
    protein_target: number | null;
    carbs: number;
    carbs_target: number | null;
    fat: number;
    fat_target: number | null;
    fibre: number;
    fibre_target: number;
    food_entries_count: number;
  };
  water: { consumed_ml: number; target_ml: number };
  sleep: { duration_hours: number | null; quality_rating: number | null; target_hours: number };
  workout: {
    completed_today: boolean;
    entries_today: number;
    exercises_today: string[];
    weekly_target: number;
    completed_this_week: number;
  };
  habits: {
    done_today: number;
    total: number;
    completion_pct: number;
    streaks: { id: number; name: string; color: string; current_streak: number; longest_streak: number; completed_today: boolean }[];
  };
  weekly_progress: {
    date: string;
    label: string;
    calories: number;
    protein: number;
    water_liters: number;
    sleep_hours: number;
    workout_done: boolean;
    habits_pct: number;
  }[];
}

export interface FoodNutrient {
  nutrient_key: string;
  amount_per_100g: number | null;
  unit: string;
  is_estimated: boolean;
  source?: string | null;
}

export interface FoodItem {
  id: number;
  name: string;
  aliases: string | null;
  category: string;
  cuisine: string;
  is_custom: boolean;
  is_demo_seed: boolean;
  source: string;
  data_status: string;
  default_serving_unit: 'grams' | 'ml' | 'pieces' | 'bowls';
  grams_per_piece: number | null;
  grams_per_bowl: number | null;
  grams_per_ml: number | null;
  piece_label: string | null;
  bowl_label: string | null;
  missing_nutrients_count: number;
  nutrients: FoodNutrient[];
}

export interface FoodLogItem {
  id: number;
  food_id: number;
  food_name: string;
  food_category: string;
  log_date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  quantity: number;
  serving_unit: 'grams' | 'ml' | 'pieces' | 'bowls';
  grams_equivalent: number;
  notes: string | null;
  data_status: string;
  is_demo_seed: boolean;
  source: string;
  nutrients: Record<string, number | null>;
  warnings: string[];
  created_at: string;
}

export interface NutrientSummaryItem {
  key: string;
  label: string;
  group: 'macro' | 'vitamin' | 'mineral';
  unit: string;
  target: number;
  consumed: number;
  remaining: number;
  percentage: number;
  upper_limit: number | null;
  ul_exceeded: boolean;
  ul_note: string | null;
  food_sources: string;
  has_missing_data: boolean;
  has_estimated_data: boolean;
  missing_from_foods: string[];
}

export interface DailyNutritionData {
  log_date: string;
  meals: Record<string, FoodLogItem[]>;
  totals: Record<string, number>;
  nutrients: NutrientSummaryItem[];
  warnings: string[];
  has_demo_seed_foods: boolean;
  has_incomplete_data: boolean;
}

export interface WaterDailyData {
  log_date: string;
  total_ml: number;
  target_ml: number;
  recommended_ml: number;
  is_custom_goal: boolean;
  climate: string;
  activity_level: string;
  remaining_ml: number;
  percentage: number;
  logs: { id: number; log_date: string; amount_ml: number; notes: string | null; logged_at: string }[];
  weekly_history: { date: string; label: string; amount_ml: number; target_ml: number }[];
}

export interface ExerciseItem {
  id: number;
  name: string;
  category: string;
  muscle_group: string;
  environment: string;
  equipment: string;
  instructions: string | null;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  environment: string;
  level: string;
  description: string;
  exercises: { exercise_name: string; sets: number | null; reps: number | null; duration_minutes: number | null; notes: string }[];
}

export interface WorkoutLogItem {
  id: number;
  exercise_id: number | null;
  exercise_name: string;
  workout_date: string;
  plan_type: string;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
  duration_minutes: number | null;
  distance_km: number | null;
  notes: string | null;
  created_at: string;
}

export interface WorkoutAnalytics {
  weekly: { week: string; sessions: number; entries: number; volume: number; duration_min: number }[];
  tracked_exercises: string[];
  selected_exercise: string | null;
  progression: { date: string; label: string; max_weight_kg: number; total_reps: number; duration_min: number; estimated_1rm: number }[];
}

export interface SleepSummaryData {
  target_hours: number;
  bedtime_target: string;
  wake_time_target: string;
  avg_hours_7d: number | null;
  avg_quality_7d: number | null;
  weekly_chart: { date: string; label: string; duration_hours: number; quality_rating: number; target_hours: number }[];
  logs: { id: number; log_date: string; sleep_time: string; wake_time: string; duration_hours: number; quality_rating: number; notes: string | null; created_at: string }[];
}

export interface HabitItem {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  color: string;
  is_sensitive: boolean;
  is_active: boolean;
  current_streak: number;
  longest_streak: number;
  completed_today: boolean;
  total_completed_days: number;
  completion_rate_30d: number;
  recent_dates: string[];
}

export interface HabitsOverview {
  year: number;
  month: number;
  today_completed: number;
  total_habits: number;
  today_percentage: number;
  weekly: { date: string; label: string; completed: number; total: number; percentage: number }[];
  monthly: { date: string; day: number; completed: number; total: number; percentage: number }[];
}

export interface MeasurementItem {
  id: number;
  log_date: string;
  weight_kg: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  arm_cm: number | null;
  shoulder_cm: number | null;
  notes: string | null;
  created_at: string;
}

export interface ProgressPhotoItem {
  id: number;
  log_date: string;
  milestone_day: number | null;
  pose: string;
  notes: string | null;
  url: string;
  created_at: string;
}

export interface TransformationSummary {
  transformation_start_date: string;
  transformation_day: number;
  target_weight_kg: number | null;
  measurements: MeasurementItem[];
  chart_data: {
    date: string;
    label: string;
    weight_kg: number | null;
    waist_cm: number | null;
    chest_cm: number | null;
    arm_cm: number | null;
    shoulder_cm: number | null;
  }[];
  milestones: {
    milestone_day: number;
    target_date: string;
    reached: boolean;
    measurement: MeasurementItem | null;
    photos: ProgressPhotoItem[];
  }[];
  photos: ProgressPhotoItem[];
}

export interface ReminderItem {
  id: number;
  reminder_type: string;
  title: string;
  message: string;
  time_hhmm: string;
  days_of_week: string;
  enabled: boolean;
  created_at: string;
}

export interface ChatMessageItem {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  provider: string;
  created_at: string;
}

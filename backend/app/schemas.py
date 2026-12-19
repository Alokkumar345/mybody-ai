from datetime import date, datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------- Auth ----------
class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Profile & Goals ----------
class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    age: int = Field(ge=13, le=100, default=21)
    gender: str = Field(pattern="^(male|female|other)$", default="male")
    height_cm: Optional[float] = Field(default=None, ge=100, le=250)
    weight_kg: Optional[float] = Field(default=None, ge=25, le=300)
    target_weight_kg: Optional[float] = Field(default=None, ge=25, le=300)
    fitness_goal: str = Field(pattern="^(fat_loss|muscle_gain|recomposition|maintenance|endurance)$", default="recomposition")
    diet_preference: str = Field(pattern="^(vegetarian|eggetarian|non_vegetarian|vegan)$", default="vegetarian")
    activity_level: str = Field(pattern="^(sedentary|light|moderate|active|very_active)$", default="moderate")
    food_budget_monthly_inr: Optional[float] = Field(default=None, ge=0, le=500000)
    workout_experience: str = Field(pattern="^(beginner|intermediate|advanced)$", default="beginner")
    transformation_start_date: Optional[date] = None
    climate: str = Field(pattern="^(cool|moderate|warm|hot_humid)$", default="warm")
    bedtime_target: str = Field(pattern=r"^\d{2}:\d{2}$", default="23:00")
    wake_time_target: str = Field(pattern=r"^\d{2}:\d{2}$", default="07:00")
    # Optional custom overrides
    custom_daily_calories: Optional[float] = Field(default=None, ge=1200, le=7000)
    custom_daily_water_ml: Optional[float] = Field(default=None, ge=1000, le=8000)
    daily_sleep_hours: Optional[float] = Field(default=8.0, ge=4, le=12)
    weekly_workouts: Optional[int] = Field(default=5, ge=1, le=7)


class ProfileOut(BaseModel):
    full_name: str
    email: str
    age: int
    gender: str
    height_cm: Optional[float]
    weight_kg: Optional[float]
    target_weight_kg: Optional[float]
    fitness_goal: str
    diet_preference: str
    activity_level: str
    food_budget_monthly_inr: Optional[float]
    workout_experience: str
    transformation_start_date: date
    transformation_day: int
    climate: str
    bedtime_target: str
    wake_time_target: str
    bmi: Optional[float]
    bmi_category: Optional[str]
    bmi_disclaimer: str
    bmr: Optional[float]
    tdee: Optional[float]
    calorie_formula: str
    daily_calories: Optional[float]
    daily_protein_g: Optional[float]
    daily_carbs_g: Optional[float]
    daily_fat_g: Optional[float]
    daily_fibre_g: float
    daily_water_ml: float
    recommended_water_ml: float
    daily_sleep_hours: float
    weekly_workouts: int
    is_custom_calories: bool
    is_custom_water: bool


# ---------- Foods & Nutrition ----------
class FoodNutrientOut(BaseModel):
    nutrient_key: str
    amount_per_100g: Optional[float]
    unit: str
    is_estimated: bool
    source: Optional[str] = None


class CustomFoodCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    aliases: Optional[str] = None
    category: str = Field(default="Custom", max_length=80)
    default_serving_unit: str = Field(pattern="^(grams|ml|pieces|bowls)$", default="grams")
    grams_per_piece: Optional[float] = Field(default=None, gt=0, le=2000)
    grams_per_bowl: Optional[float] = Field(default=None, gt=0, le=2000)
    grams_per_ml: Optional[float] = Field(default=1.0, gt=0, le=5)
    piece_label: Optional[str] = None
    bowl_label: Optional[str] = None
    source: str = Field(default="User-provided nutrition label", max_length=160)
    nutrients_per_100g: Dict[str, Optional[float]]


class FoodOut(BaseModel):
    id: int
    name: str
    aliases: Optional[str]
    category: str
    cuisine: str
    is_custom: bool
    is_demo_seed: bool
    source: str
    data_status: str
    default_serving_unit: str
    grams_per_piece: Optional[float]
    grams_per_bowl: Optional[float]
    grams_per_ml: Optional[float]
    piece_label: Optional[str]
    bowl_label: Optional[str]
    missing_nutrients_count: int
    nutrients: List[FoodNutrientOut]


class FoodLogCreate(BaseModel):
    food_id: int
    log_date: date
    meal_type: str = Field(pattern="^(breakfast|lunch|dinner|snacks)$")
    quantity: float = Field(gt=0, le=5000)
    serving_unit: str = Field(pattern="^(grams|ml|pieces|bowls)$")
    notes: Optional[str] = Field(default=None, max_length=255)
    confirm_duplicate: bool = False


class FoodLogUpdate(BaseModel):
    meal_type: Optional[str] = Field(default=None, pattern="^(breakfast|lunch|dinner|snacks)$")
    quantity: Optional[float] = Field(default=None, gt=0, le=5000)
    serving_unit: Optional[str] = Field(default=None, pattern="^(grams|ml|pieces|bowls)$")
    notes: Optional[str] = Field(default=None, max_length=255)


class FoodLogOut(BaseModel):
    id: int
    food_id: int
    food_name: str
    food_category: str
    log_date: date
    meal_type: str
    quantity: float
    serving_unit: str
    grams_equivalent: float
    notes: Optional[str]
    data_status: str
    is_demo_seed: bool
    source: str
    nutrients: Dict[str, Optional[float]]
    warnings: List[str]
    created_at: datetime


class NutrientSummaryItem(BaseModel):
    key: str
    label: str
    group: str
    unit: str
    target: float
    consumed: float
    remaining: float
    percentage: float
    upper_limit: Optional[float]
    ul_exceeded: bool
    ul_note: Optional[str]
    food_sources: str
    has_missing_data: bool
    has_estimated_data: bool
    missing_from_foods: List[str]


class DailyNutritionResponse(BaseModel):
    log_date: date
    meals: Dict[str, List[FoodLogOut]]
    totals: Dict[str, float]
    nutrients: List[NutrientSummaryItem]
    warnings: List[str]
    has_demo_seed_foods: bool
    has_incomplete_data: bool


# ---------- Water ----------
class WaterLogCreate(BaseModel):
    log_date: date
    amount_ml: float = Field(gt=0, le=4000)
    notes: Optional[str] = Field(default=None, max_length=200)


class WaterGoalUpdate(BaseModel):
    daily_water_ml: float = Field(ge=1000, le=8000)
    climate: Optional[str] = Field(default=None, pattern="^(cool|moderate|warm|hot_humid)$")
    activity_level: Optional[str] = Field(default=None, pattern="^(sedentary|light|moderate|active|very_active)$")


class WaterLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    log_date: date
    amount_ml: float
    notes: Optional[str]
    logged_at: datetime


# ---------- Workouts ----------
class ExerciseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    category: str
    muscle_group: str
    environment: str
    equipment: str
    instructions: Optional[str]


class WorkoutLogCreate(BaseModel):
    exercise_id: Optional[int] = None
    exercise_name: str = Field(min_length=2, max_length=120)
    workout_date: date
    plan_type: str = Field(pattern="^(gym|home|cardio|custom)$", default="custom")
    sets: Optional[int] = Field(default=None, ge=1, le=50)
    reps: Optional[int] = Field(default=None, ge=1, le=500)
    weight_kg: Optional[float] = Field(default=None, ge=0, le=1000)
    duration_minutes: Optional[float] = Field(default=None, ge=0, le=600)
    distance_km: Optional[float] = Field(default=None, ge=0, le=200)
    notes: Optional[str] = Field(default=None, max_length=255)


class WorkoutLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    exercise_id: Optional[int]
    exercise_name: str
    workout_date: date
    plan_type: str
    sets: Optional[int]
    reps: Optional[int]
    weight_kg: Optional[float]
    duration_minutes: Optional[float]
    distance_km: Optional[float]
    notes: Optional[str]
    created_at: datetime


# ---------- Sleep ----------
class SleepLogCreate(BaseModel):
    log_date: date
    sleep_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    wake_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    quality_rating: int = Field(ge=1, le=5)
    notes: Optional[str] = Field(default=None, max_length=255)


class SleepLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    log_date: date
    sleep_time: str
    wake_time: str
    duration_hours: float
    quality_rating: int
    notes: Optional[str]
    created_at: datetime


# ---------- Habits ----------
class HabitCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=255)
    category: str = Field(default="lifestyle", max_length=50)
    color: str = Field(default="#10b981", max_length=20)
    is_sensitive: bool = False


class HabitToggle(BaseModel):
    log_date: date
    completed: bool
    notes: Optional[str] = Field(default=None, max_length=255)


class HabitOut(BaseModel):
    id: int
    slug: str
    name: str
    description: Optional[str]
    category: str
    color: str
    is_sensitive: bool
    is_active: bool
    current_streak: int
    longest_streak: int
    completed_today: bool
    total_completed_days: int
    completion_rate_30d: float
    recent_dates: List[str]


# ---------- Body Transformation ----------
class MeasurementCreate(BaseModel):
    log_date: date
    weight_kg: Optional[float] = Field(default=None, ge=25, le=300)
    waist_cm: Optional[float] = Field(default=None, ge=30, le=200)
    chest_cm: Optional[float] = Field(default=None, ge=40, le=200)
    arm_cm: Optional[float] = Field(default=None, ge=15, le=80)
    shoulder_cm: Optional[float] = Field(default=None, ge=60, le=200)
    notes: Optional[str] = Field(default=None, max_length=255)


class MeasurementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    log_date: date
    weight_kg: Optional[float]
    waist_cm: Optional[float]
    chest_cm: Optional[float]
    arm_cm: Optional[float]
    shoulder_cm: Optional[float]
    notes: Optional[str]
    created_at: datetime


class ProgressPhotoOut(BaseModel):
    id: int
    log_date: date
    milestone_day: Optional[int]
    pose: str
    notes: Optional[str]
    url: str
    created_at: datetime


# ---------- Reminders ----------
class ReminderCreate(BaseModel):
    reminder_type: str = Field(default="custom", max_length=40)
    title: str = Field(min_length=2, max_length=120)
    message: str = Field(min_length=2, max_length=255)
    time_hhmm: str = Field(pattern=r"^\d{2}:\d{2}$")
    days_of_week: str = Field(default="0,1,2,3,4,5,6")
    enabled: bool = True


class ReminderUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=120)
    message: Optional[str] = Field(default=None, min_length=2, max_length=255)
    time_hhmm: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    days_of_week: Optional[str] = None
    enabled: Optional[bool] = None


class ReminderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    reminder_type: str
    title: str
    message: str
    time_hhmm: str
    days_of_week: str
    enabled: bool
    created_at: datetime


# ---------- AI Assistant ----------
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    role: str
    content: str
    provider: str
    created_at: datetime

from datetime import datetime, date, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    goals = relationship("UserGoal", back_populates="user", uselist=False, cascade="all, delete-orphan")
    food_logs = relationship("FoodLog", back_populates="user", cascade="all, delete-orphan")
    water_logs = relationship("WaterLog", back_populates="user", cascade="all, delete-orphan")
    workout_logs = relationship("WorkoutLog", back_populates="user", cascade="all, delete-orphan")
    sleep_logs = relationship("SleepLog", back_populates="user", cascade="all, delete-orphan")
    habits = relationship("Habit", back_populates="user", cascade="all, delete-orphan")
    body_measurements = relationship("BodyMeasurement", back_populates="user", cascade="all, delete-orphan")
    progress_photos = relationship("ProgressPhoto", back_populates="user", cascade="all, delete-orphan")
    reminders = relationship("Reminder", back_populates="user", cascade="all, delete-orphan")
    chat_messages = relationship("ChatMessage", back_populates="user", cascade="all, delete-orphan")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    age = Column(Integer, nullable=False, default=21)
    gender = Column(String(20), nullable=False, default="male")  # male, female, other
    height_cm = Column(Float, nullable=True)
    weight_kg = Column(Float, nullable=True)
    target_weight_kg = Column(Float, nullable=True)
    fitness_goal = Column(String(50), nullable=False, default="recomposition")  # fat_loss, muscle_gain, recomposition, maintenance, endurance
    diet_preference = Column(String(50), nullable=False, default="vegetarian")  # vegetarian, eggetarian, non_vegetarian, vegan
    activity_level = Column(String(50), nullable=False, default="moderate")  # sedentary, light, moderate, active, very_active
    food_budget_monthly_inr = Column(Float, nullable=True)
    workout_experience = Column(String(50), nullable=False, default="beginner")  # beginner, intermediate, advanced
    transformation_start_date = Column(Date, nullable=False, default=date.today)
    climate = Column(String(30), nullable=False, default="warm")  # cool, moderate, warm, hot_humid
    bedtime_target = Column(String(10), nullable=False, default="23:00")
    wake_time_target = Column(String(10), nullable=False, default="07:00")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="profile")


class UserGoal(Base):
    __tablename__ = "user_goals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    daily_calories = Column(Float, nullable=True)
    daily_protein_g = Column(Float, nullable=True)
    daily_carbs_g = Column(Float, nullable=True)
    daily_fat_g = Column(Float, nullable=True)
    daily_fibre_g = Column(Float, nullable=False, default=38.0)
    daily_water_ml = Column(Float, nullable=False, default=3000.0)
    daily_sleep_hours = Column(Float, nullable=False, default=8.0)
    weekly_workouts = Column(Integer, nullable=False, default=5)
    is_custom_calories = Column(Boolean, default=False, nullable=False)
    is_custom_water = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="goals")


class Food(Base):
    __tablename__ = "foods"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False, index=True)
    aliases = Column(String(255), nullable=True)
    category = Column(String(80), nullable=False, index=True)
    cuisine = Column(String(60), nullable=False, default="Indian")
    is_custom = Column(Boolean, default=False, nullable=False)
    created_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    is_demo_seed = Column(Boolean, default=False, nullable=False)
    source = Column(String(160), nullable=False, default="IFCT 2017 / Reference estimate")
    data_status = Column(String(30), nullable=False, default="reference")  # reference, estimated, partial, user_provided

    # Serving unit conversion factors (grams equivalent per 1 unit)
    default_serving_unit = Column(String(20), nullable=False, default="grams")  # grams, ml, pieces, bowls
    grams_per_piece = Column(Float, nullable=True)
    grams_per_bowl = Column(Float, nullable=True)
    grams_per_ml = Column(Float, nullable=True, default=1.0)
    piece_label = Column(String(60), nullable=True)
    bowl_label = Column(String(60), nullable=True)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    nutrients = relationship("FoodNutrient", back_populates="food", cascade="all, delete-orphan")


class FoodNutrient(Base):
    __tablename__ = "food_nutrients"
    __table_args__ = (
        UniqueConstraint("food_id", "nutrient_key", name="uq_food_nutrient"),
        Index("ix_food_nutrient_lookup", "food_id", "nutrient_key"),
    )

    id = Column(Integer, primary_key=True, index=True)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="CASCADE"), nullable=False, index=True)
    nutrient_key = Column(String(40), nullable=False, index=True)
    amount_per_100g = Column(Float, nullable=True)  # NULL means missing / unknown — never invent values!
    unit = Column(String(20), nullable=False)
    is_estimated = Column(Boolean, default=False, nullable=False)
    source = Column(String(160), nullable=True)

    food = relationship("Food", back_populates="nutrients")


class FoodLog(Base):
    __tablename__ = "food_logs"
    __table_args__ = (
        Index("ix_food_logs_user_date", "user_id", "log_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="RESTRICT"), nullable=False, index=True)
    log_date = Column(Date, nullable=False, default=date.today)
    meal_type = Column(String(20), nullable=False)  # breakfast, lunch, dinner, snacks
    quantity = Column(Float, nullable=False)
    serving_unit = Column(String(20), nullable=False)  # grams, ml, pieces, bowls
    grams_equivalent = Column(Float, nullable=False)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="food_logs")
    food = relationship("Food")


class WaterLog(Base):
    __tablename__ = "water_logs"
    __table_args__ = (
        Index("ix_water_logs_user_date", "user_id", "log_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    log_date = Column(Date, nullable=False, default=date.today)
    amount_ml = Column(Float, nullable=False)
    notes = Column(String(200), nullable=True)
    logged_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="water_logs")


class Exercise(Base):
    __tablename__ = "exercises"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True, index=True)
    category = Column(String(50), nullable=False)  # strength, bodyweight, cardio, core, mobility
    muscle_group = Column(String(60), nullable=False)
    environment = Column(String(20), nullable=False, default="both")  # gym, home, both
    equipment = Column(String(80), nullable=False, default="Bodyweight")
    instructions = Column(Text, nullable=True)
    is_custom = Column(Boolean, default=False, nullable=False)


class WorkoutLog(Base):
    __tablename__ = "workout_logs"
    __table_args__ = (
        Index("ix_workout_logs_user_date", "user_id", "workout_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    exercise_id = Column(Integer, ForeignKey("exercises.id", ondelete="SET NULL"), nullable=True)
    exercise_name = Column(String(120), nullable=False)
    workout_date = Column(Date, nullable=False, default=date.today)
    plan_type = Column(String(30), nullable=False, default="custom")  # gym, home, cardio, custom
    sets = Column(Integer, nullable=True)
    reps = Column(Integer, nullable=True)
    weight_kg = Column(Float, nullable=True)
    duration_minutes = Column(Float, nullable=True)
    distance_km = Column(Float, nullable=True)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="workout_logs")
    exercise = relationship("Exercise")


class SleepLog(Base):
    __tablename__ = "sleep_logs"
    __table_args__ = (
        Index("ix_sleep_logs_user_date", "user_id", "log_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    log_date = Column(Date, nullable=False, default=date.today)  # wake-up date
    sleep_time = Column(String(10), nullable=False)  # HH:MM
    wake_time = Column(String(10), nullable=False)  # HH:MM
    duration_hours = Column(Float, nullable=False)
    quality_rating = Column(Integer, nullable=False)  # 1 to 5
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="sleep_logs")


class Habit(Base):
    __tablename__ = "habits"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    slug = Column(String(60), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    description = Column(String(255), nullable=True)
    category = Column(String(50), nullable=False, default="lifestyle")
    color = Column(String(20), nullable=False, default="#10b981")
    is_sensitive = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="habits")
    logs = relationship("HabitLog", back_populates="habit", cascade="all, delete-orphan")


class HabitLog(Base):
    __tablename__ = "habit_logs"
    __table_args__ = (
        UniqueConstraint("habit_id", "log_date", name="uq_habit_log_date"),
        Index("ix_habit_logs_user_date", "user_id", "log_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    habit_id = Column(Integer, ForeignKey("habits.id", ondelete="CASCADE"), nullable=False, index=True)
    log_date = Column(Date, nullable=False, default=date.today)
    completed = Column(Boolean, default=True, nullable=False)
    notes = Column(String(255), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    habit = relationship("Habit", back_populates="logs")


class BodyMeasurement(Base):
    __tablename__ = "body_measurements"
    __table_args__ = (
        Index("ix_body_measurements_user_date", "user_id", "log_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    log_date = Column(Date, nullable=False, default=date.today)
    weight_kg = Column(Float, nullable=True)
    waist_cm = Column(Float, nullable=True)
    chest_cm = Column(Float, nullable=True)
    arm_cm = Column(Float, nullable=True)
    shoulder_cm = Column(Float, nullable=True)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="body_measurements")


class ProgressPhoto(Base):
    __tablename__ = "progress_photos"
    __table_args__ = (
        Index("ix_progress_photos_user_date", "user_id", "log_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    log_date = Column(Date, nullable=False, default=date.today)
    milestone_day = Column(Integer, nullable=True)  # e.g. 1, 30, 60, 90, 180, 365
    pose = Column(String(30), nullable=False, default="front")  # front, side, back
    filename = Column(String(255), nullable=False, unique=True)
    content_type = Column(String(80), nullable=False)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="progress_photos")


class Reminder(Base):
    __tablename__ = "reminders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    reminder_type = Column(String(40), nullable=False)  # morning_hydration, breakfast, lunch, evening_workout, post_workout, dinner, sleep, habits, custom
    title = Column(String(120), nullable=False)
    message = Column(String(255), nullable=False)
    time_hhmm = Column(String(10), nullable=False)  # HH:MM 24h
    days_of_week = Column(String(40), nullable=False, default="0,1,2,3,4,5,6")  # 0=Mon..6=Sun
    enabled = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="reminders")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user, assistant
    content = Column(Text, nullable=False)
    provider = Column(String(40), nullable=False, default="local-grounded")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="chat_messages")

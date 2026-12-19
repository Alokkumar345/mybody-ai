from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session, joinedload

from ..auth import get_current_user
from ..database import get_db
from ..models import (
    BodyMeasurement,
    Food,
    FoodLog,
    Habit,
    HabitLog,
    ProgressPhoto,
    Reminder,
    SleepLog,
    User,
    UserGoal,
    UserProfile,
    WaterLog,
    WorkoutLog,
)

router = APIRouter(prefix="/export", tags=["export"])


@router.get("/backup")
def export_user_backup(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    goal = db.query(UserGoal).filter(UserGoal.user_id == current_user.id).first()
    custom_foods = db.query(Food).options(joinedload(Food.nutrients)).filter(Food.created_by_user_id == current_user.id).all()
    food_logs = db.query(FoodLog).filter(FoodLog.user_id == current_user.id).all()
    water_logs = db.query(WaterLog).filter(WaterLog.user_id == current_user.id).all()
    workout_logs = db.query(WorkoutLog).filter(WorkoutLog.user_id == current_user.id).all()
    sleep_logs = db.query(SleepLog).filter(SleepLog.user_id == current_user.id).all()
    habits = db.query(Habit).filter(Habit.user_id == current_user.id).all()
    habit_logs = db.query(HabitLog).filter(HabitLog.user_id == current_user.id).all()
    measurements = db.query(BodyMeasurement).filter(BodyMeasurement.user_id == current_user.id).all()
    photos = db.query(ProgressPhoto).filter(ProgressPhoto.user_id == current_user.id).all()
    reminders = db.query(Reminder).filter(Reminder.user_id == current_user.id).all()

    data = {
        "app": "MyBody AI",
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user": {
            "email": current_user.email,
            "full_name": current_user.full_name,
            "created_at": current_user.created_at.isoformat(),
        },
        "profile": {
            "age": profile.age,
            "gender": profile.gender,
            "height_cm": profile.height_cm,
            "weight_kg": profile.weight_kg,
            "target_weight_kg": profile.target_weight_kg,
            "fitness_goal": profile.fitness_goal,
            "diet_preference": profile.diet_preference,
            "activity_level": profile.activity_level,
            "food_budget_monthly_inr": profile.food_budget_monthly_inr,
            "workout_experience": profile.workout_experience,
            "transformation_start_date": profile.transformation_start_date.isoformat(),
            "climate": profile.climate,
            "bedtime_target": profile.bedtime_target,
            "wake_time_target": profile.wake_time_target,
        } if profile else None,
        "goals": {
            "daily_calories": goal.daily_calories,
            "daily_protein_g": goal.daily_protein_g,
            "daily_carbs_g": goal.daily_carbs_g,
            "daily_fat_g": goal.daily_fat_g,
            "daily_fibre_g": goal.daily_fibre_g,
            "daily_water_ml": goal.daily_water_ml,
            "daily_sleep_hours": goal.daily_sleep_hours,
            "weekly_workouts": goal.weekly_workouts,
        } if goal else None,
        "custom_foods": [
            {
                "name": f.name,
                "category": f.category,
                "source": f.source,
                "nutrients_per_100g": {n.nutrient_key: n.amount_per_100g for n in f.nutrients},
            }
            for f in custom_foods
        ],
        "food_logs": [
            {
                "food_id": l.food_id,
                "log_date": l.log_date.isoformat(),
                "meal_type": l.meal_type,
                "quantity": l.quantity,
                "serving_unit": l.serving_unit,
                "grams_equivalent": l.grams_equivalent,
                "notes": l.notes,
            }
            for l in food_logs
        ],
        "water_logs": [
            {"log_date": w.log_date.isoformat(), "amount_ml": w.amount_ml, "notes": w.notes, "logged_at": w.logged_at.isoformat()}
            for w in water_logs
        ],
        "workout_logs": [
            {
                "exercise_name": w.exercise_name,
                "workout_date": w.workout_date.isoformat(),
                "plan_type": w.plan_type,
                "sets": w.sets,
                "reps": w.reps,
                "weight_kg": w.weight_kg,
                "duration_minutes": w.duration_minutes,
                "distance_km": w.distance_km,
                "notes": w.notes,
            }
            for w in workout_logs
        ],
        "sleep_logs": [
            {
                "log_date": s.log_date.isoformat(),
                "sleep_time": s.sleep_time,
                "wake_time": s.wake_time,
                "duration_hours": s.duration_hours,
                "quality_rating": s.quality_rating,
                "notes": s.notes,
            }
            for s in sleep_logs
        ],
        "habits": [
            {"id": h.id, "slug": h.slug, "name": h.name, "category": h.category, "is_sensitive": h.is_sensitive}
            for h in habits
        ],
        "habit_logs": [
            {"habit_id": hl.habit_id, "log_date": hl.log_date.isoformat(), "completed": hl.completed, "notes": hl.notes}
            for hl in habit_logs
        ],
        "body_measurements": [
            {
                "log_date": m.log_date.isoformat(),
                "weight_kg": m.weight_kg,
                "waist_cm": m.waist_cm,
                "chest_cm": m.chest_cm,
                "arm_cm": m.arm_cm,
                "shoulder_cm": m.shoulder_cm,
                "notes": m.notes,
            }
            for m in measurements
        ],
        "progress_photos_metadata": [
            {"id": p.id, "log_date": p.log_date.isoformat(), "milestone_day": p.milestone_day, "pose": p.pose, "notes": p.notes}
            for p in photos
        ],
        "reminders": [
            {"reminder_type": r.reminder_type, "title": r.title, "message": r.message, "time_hhmm": r.time_hhmm, "days_of_week": r.days_of_week, "enabled": r.enabled}
            for r in reminders
        ],
    }

    return JSONResponse(
        content=data,
        headers={"Content-Disposition": 'attachment; filename="mybody-ai-backup.json"'},
    )

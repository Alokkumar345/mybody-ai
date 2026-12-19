from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from ..auth import get_current_user
from ..calculations import (
    calculate_bmr_tdee,
    calculate_recommended_water_ml,
    calculate_streaks,
    compute_transformation_day,
)
from ..database import get_db
from ..models import BodyMeasurement, Food, FoodLog, Habit, HabitLog, SleepLog, User, WaterLog, WorkoutLog
from ..seed_data import seed_user_defaults
from .profile import ensure_profile_and_goal

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("")
def get_dashboard(
    ref_date: date = Query(default_factory=date.today),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile, goal = ensure_profile_and_goal(db, current_user)

    t_day = compute_transformation_day(profile.transformation_start_date, ref_date)
    calc = calculate_bmr_tdee(
        age=profile.age,
        gender=profile.gender,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        activity_level=profile.activity_level,
        fitness_goal=profile.fitness_goal,
        diet_preference=profile.diet_preference,
    )
    cal_target = goal.daily_calories if goal.is_custom_calories and goal.daily_calories else calc["target_calories"]
    pro_target = goal.daily_protein_g if goal.is_custom_calories and goal.daily_protein_g else calc["protein_g"]
    carb_target = goal.daily_carbs_g if goal.is_custom_calories and goal.daily_carbs_g else calc["carbs_g"]
    fat_target = goal.daily_fat_g if goal.is_custom_calories and goal.daily_fat_g else calc["fat_g"]
    rec_water = calculate_recommended_water_ml(profile.weight_kg, profile.activity_level, profile.climate)
    water_target = goal.daily_water_ml if goal.is_custom_water else rec_water

    # Helper to sum macros for any date (eagerly loads food & nutrients to avoid N+1)
    def _day_macros(d: date):
        logs = (
            db.query(FoodLog)
            .options(joinedload(FoodLog.food).joinedload(Food.nutrients))
            .filter(FoodLog.user_id == current_user.id, FoodLog.log_date == d)
            .all()
        )
        totals = {"calories": 0.0, "protein": 0.0, "carbs": 0.0, "fat": 0.0, "fibre": 0.0}
        for l in logs:
            food = l.food
            if not food:
                continue
            ratio = l.grams_equivalent / 100.0
            for n in food.nutrients:
                if n.nutrient_key in totals and n.amount_per_100g is not None:
                    totals[n.nutrient_key] += n.amount_per_100g * ratio
        return {k: round(v, 1) for k, v in totals.items()}, len(logs)

    today_macros, today_food_count = _day_macros(ref_date)

    water_today = sum(
        w.amount_ml
        for w in db.query(WaterLog).filter(WaterLog.user_id == current_user.id, WaterLog.log_date == ref_date).all()
    )

    sleep_today = (
        db.query(SleepLog)
        .filter(SleepLog.user_id == current_user.id, SleepLog.log_date == ref_date)
        .first()
    )

    workouts_today = (
        db.query(WorkoutLog)
        .filter(WorkoutLog.user_id == current_user.id, WorkoutLog.workout_date == ref_date)
        .all()
    )

    latest_measurement = (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == current_user.id, BodyMeasurement.weight_kg.isnot(None))
        .order_by(BodyMeasurement.log_date.desc())
        .first()
    )
    current_weight = latest_measurement.weight_kg if latest_measurement else profile.weight_kg

    # Habit streaks
    habits = db.query(Habit).filter(Habit.user_id == current_user.id, Habit.is_active.is_(True)).all()
    active_habit_ids = [h.id for h in habits]
    habit_streaks = []
    habits_done_today = 0
    for h in habits:
        dates = [
            hl.log_date
            for hl in db.query(HabitLog).filter(HabitLog.habit_id == h.id, HabitLog.completed.is_(True)).all()
        ]
        cur, longest = calculate_streaks(dates, ref_date)
        done_today = ref_date in set(dates)
        if done_today:
            habits_done_today += 1
        habit_streaks.append({
            "id": h.id,
            "name": h.name,
            "color": h.color,
            "current_streak": cur,
            "longest_streak": longest,
            "completed_today": done_today,
        })

    # Weekly progress chart (last 7 days)
    weekly = []
    for i in range(6, -1, -1):
        d = ref_date - timedelta(days=i)
        m, _ = _day_macros(d)
        w_ml = sum(
            w.amount_ml
            for w in db.query(WaterLog).filter(WaterLog.user_id == current_user.id, WaterLog.log_date == d).all()
        )
        s_log = db.query(SleepLog).filter(SleepLog.user_id == current_user.id, SleepLog.log_date == d).first()
        wo_count = db.query(WorkoutLog).filter(WorkoutLog.user_id == current_user.id, WorkoutLog.workout_date == d).count()
        h_done = (
            db.query(HabitLog)
            .filter(
                HabitLog.user_id == current_user.id,
                HabitLog.habit_id.in_(active_habit_ids),
                HabitLog.log_date == d,
                HabitLog.completed.is_(True),
            )
            .count()
            if active_habit_ids
            else 0
        )
        weekly.append({
            "date": d.isoformat(),
            "label": d.strftime("%a"),
            "calories": m["calories"],
            "protein": m["protein"],
            "water_liters": round(w_ml / 1000.0, 2),
            "sleep_hours": s_log.duration_hours if s_log else 0,
            "workout_done": wo_count > 0,
            "habits_pct": round((h_done / len(habits) * 100.0), 0) if habits else 0,
        })

    return {
        "date": ref_date.isoformat(),
        "user_name": current_user.full_name,
        "transformation_day": t_day,
        "transformation_start_date": profile.transformation_start_date.isoformat(),
        "current_weight_kg": current_weight,
        "target_weight_kg": profile.target_weight_kg,
        "profile_complete": bool(profile.height_cm and profile.weight_kg),
        "nutrition": {
            "calories": today_macros["calories"],
            "calories_target": cal_target,
            "protein": today_macros["protein"],
            "protein_target": pro_target,
            "carbs": today_macros["carbs"],
            "carbs_target": carb_target,
            "fat": today_macros["fat"],
            "fat_target": fat_target,
            "fibre": today_macros["fibre"],
            "fibre_target": goal.daily_fibre_g,
            "food_entries_count": today_food_count,
        },
        "water": {
            "consumed_ml": round(water_today, 0),
            "target_ml": round(water_target, 0),
        },
        "sleep": {
            "duration_hours": sleep_today.duration_hours if sleep_today else None,
            "quality_rating": sleep_today.quality_rating if sleep_today else None,
            "target_hours": goal.daily_sleep_hours,
        },
        "workout": {
            "completed_today": len(workouts_today) > 0,
            "entries_today": len(workouts_today),
            "exercises_today": [w.exercise_name for w in workouts_today],
            "weekly_target": goal.weekly_workouts,
            "completed_this_week": sum(1 for d in weekly if d["workout_done"]),
        },
        "habits": {
            "done_today": habits_done_today,
            "total": len(habits),
            "completion_pct": round(habits_done_today / len(habits) * 100.0, 0) if habits else 0,
            "streaks": habit_streaks,
        },
        "weekly_progress": weekly,
    }

from datetime import date
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..calculations import (
    calculate_bmi,
    calculate_bmr_tdee,
    calculate_recommended_water_ml,
    compute_transformation_day,
)
from ..database import get_db
from ..models import User, UserGoal, UserProfile
from ..schemas import ProfileOut, ProfileUpdate

router = APIRouter(prefix="/profile", tags=["profile"])


def _build_profile_out(user: User, profile: UserProfile, goal: UserGoal) -> ProfileOut:
    bmi, bmi_cat, bmi_disclaimer = calculate_bmi(profile.height_cm, profile.weight_kg)
    calc = calculate_bmr_tdee(
        age=profile.age,
        gender=profile.gender,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        activity_level=profile.activity_level,
        fitness_goal=profile.fitness_goal,
        diet_preference=profile.diet_preference,
    )
    rec_water = calculate_recommended_water_ml(
        weight_kg=profile.weight_kg,
        activity_level=profile.activity_level,
        climate=profile.climate,
    )
    t_day = compute_transformation_day(profile.transformation_start_date, date.today())

    return ProfileOut(
        full_name=user.full_name,
        email=user.email,
        age=profile.age,
        gender=profile.gender,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        target_weight_kg=profile.target_weight_kg,
        fitness_goal=profile.fitness_goal,
        diet_preference=profile.diet_preference,
        activity_level=profile.activity_level,
        food_budget_monthly_inr=profile.food_budget_monthly_inr,
        workout_experience=profile.workout_experience,
        transformation_start_date=profile.transformation_start_date,
        transformation_day=t_day,
        climate=profile.climate,
        bedtime_target=profile.bedtime_target,
        wake_time_target=profile.wake_time_target,
        bmi=bmi,
        bmi_category=bmi_cat,
        bmi_disclaimer=bmi_disclaimer,
        bmr=calc["bmr"],
        tdee=calc["tdee"],
        calorie_formula=calc["formula"],
        daily_calories=goal.daily_calories if goal.is_custom_calories and goal.daily_calories else calc["target_calories"],
        daily_protein_g=goal.daily_protein_g if goal.is_custom_calories and goal.daily_protein_g else calc["protein_g"],
        daily_carbs_g=goal.daily_carbs_g if goal.is_custom_calories and goal.daily_carbs_g else calc["carbs_g"],
        daily_fat_g=goal.daily_fat_g if goal.is_custom_calories and goal.daily_fat_g else calc["fat_g"],
        daily_fibre_g=goal.daily_fibre_g,
        daily_water_ml=goal.daily_water_ml if goal.is_custom_water else rec_water,
        recommended_water_ml=rec_water,
        daily_sleep_hours=goal.daily_sleep_hours,
        weekly_workouts=goal.weekly_workouts,
        is_custom_calories=goal.is_custom_calories,
        is_custom_water=goal.is_custom_water,
    )


def ensure_profile_and_goal(db: Session, user: User):
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if not profile:
        profile = UserProfile(user_id=user.id, age=21, gender="male")
        db.add(profile)
        db.flush()
    goal = db.query(UserGoal).filter(UserGoal.user_id == user.id).first()
    if not goal:
        goal = UserGoal(user_id=user.id)
        db.add(goal)
        db.flush()
    db.commit()
    return profile, goal


@router.get("", response_model=ProfileOut)
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile, goal = ensure_profile_and_goal(db, current_user)
    return _build_profile_out(current_user, profile, goal)


@router.put("", response_model=ProfileOut)
def update_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile, goal = ensure_profile_and_goal(db, current_user)

    if payload.full_name:
        current_user.full_name = payload.full_name.strip()

    profile.age = payload.age
    profile.gender = payload.gender
    profile.height_cm = payload.height_cm
    profile.weight_kg = payload.weight_kg
    profile.target_weight_kg = payload.target_weight_kg
    profile.fitness_goal = payload.fitness_goal
    profile.diet_preference = payload.diet_preference
    profile.activity_level = payload.activity_level
    profile.food_budget_monthly_inr = payload.food_budget_monthly_inr
    profile.workout_experience = payload.workout_experience
    if payload.transformation_start_date:
        profile.transformation_start_date = payload.transformation_start_date
    profile.climate = payload.climate
    profile.bedtime_target = payload.bedtime_target
    profile.wake_time_target = payload.wake_time_target

    calc = calculate_bmr_tdee(
        age=profile.age,
        gender=profile.gender,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        activity_level=profile.activity_level,
        fitness_goal=profile.fitness_goal,
        diet_preference=profile.diet_preference,
    )
    if payload.custom_daily_calories is not None:
        goal.is_custom_calories = True
        goal.daily_calories = payload.custom_daily_calories
        # Proportionally scale macros from custom calories
        min_pro = 46.0 if profile.gender == "female" else 56.0
        if profile.weight_kg:
            goal.daily_protein_g = round(min(profile.weight_kg * 2.0, max(min_pro, profile.weight_kg * 1.8)), 0)
        else:
            goal.daily_protein_g = round(payload.custom_daily_calories * 0.25 / 4.0, 0)
        goal.daily_fat_g = round(payload.custom_daily_calories * 0.25 / 9.0, 0)
        rem = max(0.0, payload.custom_daily_calories - goal.daily_protein_g * 4 - goal.daily_fat_g * 9)
        goal.daily_carbs_g = round(rem / 4.0, 0)
    else:
        goal.is_custom_calories = False
        goal.daily_calories = calc["target_calories"]
        goal.daily_protein_g = calc["protein_g"]
        goal.daily_carbs_g = calc["carbs_g"]
        goal.daily_fat_g = calc["fat_g"]

    goal.daily_fibre_g = calc["fibre_g"]
    rec_water = calculate_recommended_water_ml(profile.weight_kg, profile.activity_level, profile.climate)
    if payload.custom_daily_water_ml is not None:
        goal.is_custom_water = True
        goal.daily_water_ml = payload.custom_daily_water_ml
    else:
        goal.is_custom_water = False
        goal.daily_water_ml = rec_water

    if payload.daily_sleep_hours is not None:
        goal.daily_sleep_hours = payload.daily_sleep_hours
    if payload.weekly_workouts is not None:
        goal.weekly_workouts = payload.weekly_workouts

    db.commit()
    db.refresh(profile)
    db.refresh(goal)
    return _build_profile_out(current_user, profile, goal)

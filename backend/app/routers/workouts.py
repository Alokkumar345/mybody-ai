from collections import defaultdict
from datetime import date, timedelta
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Exercise, User, WorkoutLog
from ..schemas import ExerciseOut, WorkoutLogCreate, WorkoutLogOut

router = APIRouter(prefix="/workouts", tags=["workouts"])


WORKOUT_PLANS = [
    {
        "id": "home-foundation",
        "name": "Home Bodyweight Foundation",
        "environment": "home",
        "level": "beginner",
        "description": "No equipment needed — builds base strength, core stability, and conditioning.",
        "exercises": [
            {"exercise_name": "Push-ups", "sets": 3, "reps": 12, "duration_minutes": None, "notes": "Scale on knees if needed"},
            {"exercise_name": "Bodyweight Squats", "sets": 3, "reps": 15, "duration_minutes": None, "notes": "Full depth with upright chest"},
            {"exercise_name": "Pull-ups", "sets": 3, "reps": 6, "duration_minutes": None, "notes": "Assisted or negatives if building up"},
            {"exercise_name": "Lunges", "sets": 3, "reps": 10, "duration_minutes": None, "notes": "Per leg"},
            {"exercise_name": "Plank", "sets": 3, "reps": 1, "duration_minutes": 1.0, "notes": "Hold 45–60 sec"},
        ],
    },
    {
        "id": "gym-upper",
        "name": "Gym Upper Body Builder",
        "environment": "gym",
        "level": "beginner-intermediate",
        "description": "Focused chest, back, shoulders, and arms progression plan.",
        "exercises": [
            {"exercise_name": "Dumbbell Bench Press", "sets": 3, "reps": 10, "duration_minutes": None, "notes": "Progressive overload weekly"},
            {"exercise_name": "Lat Pulldown", "sets": 3, "reps": 10, "duration_minutes": None, "notes": "Pause briefly at chest"},
            {"exercise_name": "Dumbbell Shoulder Press", "sets": 3, "reps": 10, "duration_minutes": None, "notes": "Control lowering"},
            {"exercise_name": "Dumbbell Rows", "sets": 3, "reps": 12, "duration_minutes": None, "notes": "Per arm"},
            {"exercise_name": "Dumbbell Bicep Curls", "sets": 3, "reps": 12, "duration_minutes": None, "notes": "Strict form"},
        ],
    },
    {
        "id": "gym-lower-core",
        "name": "Gym Lower Body & Core",
        "environment": "gym",
        "level": "beginner-intermediate",
        "description": "Balanced quad, hamstring, glute, and core session.",
        "exercises": [
            {"exercise_name": "Dumbbell Goblet Squat", "sets": 4, "reps": 10, "duration_minutes": None, "notes": "Or Barbell Back Squat"},
            {"exercise_name": "Romanian Deadlift (Dumbbell)", "sets": 3, "reps": 10, "duration_minutes": None, "notes": "Feel hamstring stretch"},
            {"exercise_name": "Lunges", "sets": 3, "reps": 10, "duration_minutes": None, "notes": "Bodyweight or light dumbbells"},
            {"exercise_name": "Plank", "sets": 3, "reps": 1, "duration_minutes": 1.0, "notes": "Core brace"},
            {"exercise_name": "Brisk Walking", "sets": None, "reps": None, "duration_minutes": 15.0, "notes": "Cooldown incline walk"},
        ],
    },
    {
        "id": "cardio-conditioning",
        "name": "Cardio & Active Recovery",
        "environment": "both",
        "level": "all",
        "description": "Improve stamina, step count, and cardiovascular fitness.",
        "exercises": [
            {"exercise_name": "Running", "sets": None, "reps": None, "duration_minutes": 25.0, "notes": "Comfortable conversational pace"},
            {"exercise_name": "Brisk Walking", "sets": None, "reps": None, "duration_minutes": 20.0, "notes": "Relaxed recovery walk"},
            {"exercise_name": "Plank", "sets": 2, "reps": 1, "duration_minutes": 1.0, "notes": "Light core work"},
        ],
    },
]


@router.get("/exercises", response_model=List[ExerciseOut])
def list_exercises(
    environment: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Exercise)
    if environment and environment in ("gym", "home"):
        q = q.filter(Exercise.environment.in_([environment, "both"]))
    return [ExerciseOut.model_validate(e) for e in q.order_by(Exercise.name.asc()).all()]


@router.get("/plans")
def get_workout_plans():
    return WORKOUT_PLANS


@router.get("/logs", response_model=List[WorkoutLogOut])
def list_workout_logs(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(WorkoutLog).filter(WorkoutLog.user_id == current_user.id)
    if start_date:
        q = q.filter(WorkoutLog.workout_date >= start_date)
    if end_date:
        q = q.filter(WorkoutLog.workout_date <= end_date)
    logs = q.order_by(WorkoutLog.workout_date.desc(), WorkoutLog.created_at.desc()).limit(200).all()
    return [WorkoutLogOut.model_validate(l) for l in logs]


@router.post("/logs", response_model=WorkoutLogOut, status_code=status.HTTP_201_CREATED)
def create_workout_log(
    payload: WorkoutLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = WorkoutLog(
        user_id=current_user.id,
        exercise_id=payload.exercise_id,
        exercise_name=payload.exercise_name.strip(),
        workout_date=payload.workout_date,
        plan_type=payload.plan_type,
        sets=payload.sets,
        reps=payload.reps,
        weight_kg=payload.weight_kg,
        duration_minutes=payload.duration_minutes,
        distance_km=payload.distance_km,
        notes=payload.notes,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return WorkoutLogOut.model_validate(log)


@router.delete("/logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workout_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = db.query(WorkoutLog).filter(WorkoutLog.id == log_id, WorkoutLog.user_id == current_user.id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Workout log not found.")
    db.delete(log)
    db.commit()
    return None


@router.get("/analytics")
def workout_analytics(
    exercise_name: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    # Weekly sessions & volume for last 8 weeks
    weeks = []
    for w in range(7, -1, -1):
        end = today - timedelta(days=w * 7)
        start = end - timedelta(days=6)
        w_logs = (
            db.query(WorkoutLog)
            .filter(
                WorkoutLog.user_id == current_user.id,
                WorkoutLog.workout_date >= start,
                WorkoutLog.workout_date <= end,
            )
            .all()
        )
        sessions = len({l.workout_date for l in w_logs})
        volume = sum((l.sets or 0) * (l.reps or 0) * (l.weight_kg or 1.0) for l in w_logs if l.sets and l.reps)
        duration = sum(l.duration_minutes or 0 for l in w_logs)
        weeks.append({
            "week": start.strftime("%d %b"),
            "sessions": sessions,
            "entries": len(w_logs),
            "volume": round(volume, 0),
            "duration_min": round(duration, 0),
        })

    # Distinct exercises logged by user
    all_logs = (
        db.query(WorkoutLog)
        .filter(WorkoutLog.user_id == current_user.id)
        .order_by(WorkoutLog.workout_date.asc())
        .all()
    )
    tracked_exercises = sorted({l.exercise_name for l in all_logs})
    selected = exercise_name if exercise_name in tracked_exercises else (tracked_exercises[0] if tracked_exercises else None)

    progression = []
    if selected:
        by_date: Dict[date, List[WorkoutLog]] = defaultdict(list)
        for l in all_logs:
            if l.exercise_name == selected:
                by_date[l.workout_date].append(l)
        for d in sorted(by_date.keys()):
            day_logs = by_date[d]
            max_w = max((l.weight_kg or 0) for l in day_logs)
            total_reps = sum((l.sets or 1) * (l.reps or 0) for l in day_logs)
            total_dur = sum((l.duration_minutes or 0) for l in day_logs)
            # Epley est 1RM only when weight & reps present
            est_1rm = 0.0
            for l in day_logs:
                if l.weight_kg and l.reps:
                    val = l.weight_kg * (1 + l.reps / 30.0) if l.reps > 1 else l.weight_kg
                    est_1rm = max(est_1rm, val)
            progression.append({
                "date": d.isoformat(),
                "label": d.strftime("%d %b"),
                "max_weight_kg": round(max_w, 1),
                "total_reps": total_reps,
                "duration_min": round(total_dur, 1),
                "estimated_1rm": round(est_1rm, 1),
            })

    return {
        "weekly": weeks,
        "tracked_exercises": tracked_exercises,
        "selected_exercise": selected,
        "progression": progression,
    }

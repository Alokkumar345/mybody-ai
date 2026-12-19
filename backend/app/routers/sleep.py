from datetime import date, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..calculations import calculate_sleep_duration_hours
from ..database import get_db
from ..models import SleepLog, User
from ..schemas import SleepLogCreate, SleepLogOut
from .profile import ensure_profile_and_goal

router = APIRouter(prefix="/sleep", tags=["sleep"])


@router.get("/summary")
def get_sleep_summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile, goal = ensure_profile_and_goal(db, current_user)
    today = date.today()
    logs = (
        db.query(SleepLog)
        .filter(SleepLog.user_id == current_user.id)
        .order_by(SleepLog.log_date.desc())
        .limit(60)
        .all()
    )
    last_7 = [l for l in logs if l.log_date >= today - timedelta(days=6)]
    avg_hours = round(sum(l.duration_hours for l in last_7) / len(last_7), 2) if last_7 else None
    avg_quality = round(sum(l.quality_rating for l in last_7) / len(last_7), 1) if last_7 else None

    chart = []
    by_date = {l.log_date: l for l in last_7}
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        entry = by_date.get(d)
        chart.append({
            "date": d.isoformat(),
            "label": d.strftime("%a"),
            "duration_hours": entry.duration_hours if entry else 0,
            "quality_rating": entry.quality_rating if entry else 0,
            "target_hours": goal.daily_sleep_hours,
        })

    return {
        "target_hours": goal.daily_sleep_hours,
        "bedtime_target": profile.bedtime_target,
        "wake_time_target": profile.wake_time_target,
        "avg_hours_7d": avg_hours,
        "avg_quality_7d": avg_quality,
        "weekly_chart": chart,
        "logs": [SleepLogOut.model_validate(l) for l in logs],
    }


@router.post("/logs", response_model=SleepLogOut, status_code=status.HTTP_201_CREATED)
def add_sleep_log(
    payload: SleepLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    duration = calculate_sleep_duration_hours(payload.sleep_time, payload.wake_time)
    if duration <= 0 or duration > 20:
        raise HTTPException(status_code=400, detail="Calculated sleep duration seems unrealistic (must be between 0 and 20 hours).")

    # Update if same wake-up date exists to avoid duplicate nights
    existing = (
        db.query(SleepLog)
        .filter(SleepLog.user_id == current_user.id, SleepLog.log_date == payload.log_date)
        .first()
    )
    if existing:
        existing.sleep_time = payload.sleep_time
        existing.wake_time = payload.wake_time
        existing.duration_hours = duration
        existing.quality_rating = payload.quality_rating
        existing.notes = payload.notes
        db.commit()
        db.refresh(existing)
        return SleepLogOut.model_validate(existing)

    log = SleepLog(
        user_id=current_user.id,
        log_date=payload.log_date,
        sleep_time=payload.sleep_time,
        wake_time=payload.wake_time,
        duration_hours=duration,
        quality_rating=payload.quality_rating,
        notes=payload.notes,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return SleepLogOut.model_validate(log)


@router.delete("/logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sleep_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = db.query(SleepLog).filter(SleepLog.id == log_id, SleepLog.user_id == current_user.id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Sleep log not found.")
    db.delete(log)
    db.commit()
    return None

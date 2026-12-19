from datetime import date, timedelta
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..calculations import calculate_recommended_water_ml
from ..database import get_db
from ..models import User, WaterLog
from ..schemas import WaterGoalUpdate, WaterLogCreate, WaterLogOut
from .profile import ensure_profile_and_goal

router = APIRouter(prefix="/water", tags=["water"])


@router.get("/daily")
def get_daily_water(
    log_date: date = Query(default_factory=date.today),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile, goal = ensure_profile_and_goal(db, current_user)
    rec = calculate_recommended_water_ml(profile.weight_kg, profile.activity_level, profile.climate)
    target_ml = goal.daily_water_ml if goal.is_custom_water else rec

    logs = (
        db.query(WaterLog)
        .filter(WaterLog.user_id == current_user.id, WaterLog.log_date == log_date)
        .order_by(WaterLog.logged_at.desc())
        .all()
    )
    total_ml = sum(l.amount_ml for l in logs)

    # Last 7 days history
    history = []
    for i in range(6, -1, -1):
        d = log_date - timedelta(days=i)
        day_total = sum(
            w.amount_ml
            for w in db.query(WaterLog)
            .filter(WaterLog.user_id == current_user.id, WaterLog.log_date == d)
            .all()
        )
        history.append({"date": d.isoformat(), "label": d.strftime("%a"), "amount_ml": round(day_total, 0), "target_ml": round(target_ml, 0)})

    return {
        "log_date": log_date.isoformat(),
        "total_ml": round(total_ml, 0),
        "target_ml": round(target_ml, 0),
        "recommended_ml": round(rec, 0),
        "is_custom_goal": goal.is_custom_water,
        "climate": profile.climate,
        "activity_level": profile.activity_level,
        "remaining_ml": round(max(0.0, target_ml - total_ml), 0),
        "percentage": round((total_ml / target_ml * 100.0) if target_ml > 0 else 0.0, 1),
        "logs": [WaterLogOut.model_validate(l) for l in logs],
        "weekly_history": history,
    }


@router.post("/logs", response_model=WaterLogOut, status_code=status.HTTP_201_CREATED)
def add_water_log(
    payload: WaterLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = WaterLog(
        user_id=current_user.id,
        log_date=payload.log_date,
        amount_ml=payload.amount_ml,
        notes=payload.notes,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return WaterLogOut.model_validate(log)


@router.delete("/logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_water_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = db.query(WaterLog).filter(WaterLog.id == log_id, WaterLog.user_id == current_user.id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Water log not found.")
    db.delete(log)
    db.commit()
    return None


@router.put("/goal")
def update_water_goal(
    payload: WaterGoalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile, goal = ensure_profile_and_goal(db, current_user)
    if payload.climate:
        profile.climate = payload.climate
    if payload.activity_level:
        profile.activity_level = payload.activity_level
    goal.daily_water_ml = payload.daily_water_ml
    goal.is_custom_water = True
    db.commit()
    rec = calculate_recommended_water_ml(profile.weight_kg, profile.activity_level, profile.climate)
    return {
        "daily_water_ml": goal.daily_water_ml,
        "recommended_ml": rec,
        "climate": profile.climate,
        "activity_level": profile.activity_level,
    }

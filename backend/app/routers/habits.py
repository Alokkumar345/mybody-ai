import re
from datetime import date, timedelta
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..calculations import calculate_streaks
from ..database import get_db
from ..models import Habit, HabitLog, User
from ..schemas import HabitCreate, HabitOut, HabitToggle
from ..seed_data import seed_user_defaults

router = APIRouter(prefix="/habits", tags=["habits"])


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:50] or "habit"


@router.get("", response_model=List[HabitOut])
def list_habits(
    ref_date: date = Query(default_factory=date.today),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    habits = (
        db.query(Habit)
        .filter(Habit.user_id == current_user.id, Habit.is_active.is_(True))
        .order_by(Habit.id.asc())
        .all()
    )
    out: List[HabitOut] = []
    start_30 = ref_date - timedelta(days=29)
    for h in habits:
        all_completed = [
            l.log_date
            for l in db.query(HabitLog)
            .filter(HabitLog.habit_id == h.id, HabitLog.completed.is_(True))
            .order_by(HabitLog.log_date.asc())
            .all()
        ]
        cur, longest = calculate_streaks(all_completed, ref_date)
        completed_set = set(all_completed)
        last_30_count = sum(1 for d in all_completed if start_30 <= d <= ref_date)
        out.append(
            HabitOut(
                id=h.id,
                slug=h.slug,
                name=h.name,
                description=h.description,
                category=h.category,
                color=h.color,
                is_sensitive=h.is_sensitive,
                is_active=h.is_active,
                current_streak=cur,
                longest_streak=longest,
                completed_today=ref_date in completed_set,
                total_completed_days=len(completed_set),
                completion_rate_30d=round(last_30_count / 30.0 * 100.0, 1),
                recent_dates=[d.isoformat() for d in all_completed if d >= ref_date - timedelta(days=90)],
            )
        )
    return out


@router.get("/overview")
def habits_overview(
    year: int = Query(default_factory=lambda: date.today().year),
    month: int = Query(default_factory=lambda: date.today().month, ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return daily completion percentages for the requested month and past 7 days."""
    today = date.today()
    habits = db.query(Habit).filter(Habit.user_id == current_user.id, Habit.is_active.is_(True)).all()
    total_habits = len(habits) or 1
    habit_ids = [h.id for h in habits]

    # Monthly map
    first_day = date(year, month, 1)
    if month == 12:
        last_day = date(year + 1, 1, 1) - timedelta(days=1)
    else:
        last_day = date(year, month + 1, 1) - timedelta(days=1)

    logs = (
        db.query(HabitLog)
        .filter(
            HabitLog.user_id == current_user.id,
            HabitLog.habit_id.in_(habit_ids),
            HabitLog.completed.is_(True),
            HabitLog.log_date >= first_day,
            HabitLog.log_date <= last_day,
        )
        .all()
    )
    counts: Dict[date, int] = {}
    for l in logs:
        counts[l.log_date] = counts.get(l.log_date, 0) + 1

    monthly = []
    cur_d = first_day
    while cur_d <= last_day:
        c = counts.get(cur_d, 0)
        monthly.append({
            "date": cur_d.isoformat(),
            "day": cur_d.day,
            "completed": c,
            "total": len(habits),
            "percentage": round(c / total_habits * 100.0, 0),
        })
        cur_d += timedelta(days=1)

    # Weekly calendar
    weekly = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        c = (
            db.query(HabitLog)
            .filter(
                HabitLog.user_id == current_user.id,
                HabitLog.habit_id.in_(habit_ids),
                HabitLog.log_date == d,
                HabitLog.completed.is_(True),
            )
            .count()
        )
        weekly.append({
            "date": d.isoformat(),
            "label": d.strftime("%a"),
            "completed": c,
            "total": len(habits),
            "percentage": round(c / total_habits * 100.0, 0),
        })

    return {
        "year": year,
        "month": month,
        "today_completed": weekly[-1]["completed"],
        "total_habits": len(habits),
        "today_percentage": weekly[-1]["percentage"],
        "weekly": weekly,
        "monthly": monthly,
    }


@router.post("", response_model=HabitOut, status_code=status.HTTP_201_CREATED)
def create_habit(
    payload: HabitCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    h = Habit(
        user_id=current_user.id,
        slug=_slugify(payload.name),
        name=payload.name.strip(),
        description=payload.description,
        category=payload.category,
        color=payload.color,
        is_sensitive=payload.is_sensitive,
        is_active=True,
    )
    db.add(h)
    db.commit()
    db.refresh(h)
    return HabitOut(
        id=h.id,
        slug=h.slug,
        name=h.name,
        description=h.description,
        category=h.category,
        color=h.color,
        is_sensitive=h.is_sensitive,
        is_active=h.is_active,
        current_streak=0,
        longest_streak=0,
        completed_today=False,
        total_completed_days=0,
        completion_rate_30d=0.0,
        recent_dates=[],
    )


@router.post("/{habit_id}/toggle")
def toggle_habit(
    habit_id: int,
    payload: HabitToggle,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark a day completed or uncompleted. Never deletes historical completed days!"""
    habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
    if not habit:
        raise HTTPException(status_code=404, detail="Habit not found.")

    log = (
        db.query(HabitLog)
        .filter(HabitLog.habit_id == habit.id, HabitLog.log_date == payload.log_date)
        .first()
    )
    if log:
        log.completed = payload.completed
        if payload.notes is not None:
            log.notes = payload.notes
    else:
        log = HabitLog(
            user_id=current_user.id,
            habit_id=habit.id,
            log_date=payload.log_date,
            completed=payload.completed,
            notes=payload.notes,
        )
        db.add(log)
    db.commit()

    all_completed = [
        l.log_date
        for l in db.query(HabitLog)
        .filter(HabitLog.habit_id == habit.id, HabitLog.completed.is_(True))
        .all()
    ]
    cur, longest = calculate_streaks(all_completed, date.today())
    encouragement = (
        "Great job staying consistent today!"
        if payload.completed
        else (
            "No shame in a reset — your previous progress and longest streak are safely preserved. Tomorrow is a fresh step forward."
            if habit.is_sensitive
            else "Saved. Every day is a new chance to continue your streak — your history stays intact."
        )
    )
    return {
        "habit_id": habit.id,
        "log_date": payload.log_date.isoformat(),
        "completed": payload.completed,
        "current_streak": cur,
        "longest_streak": longest,
        "message": encouragement,
    }

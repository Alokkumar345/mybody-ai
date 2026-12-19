from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Reminder, User
from ..schemas import ReminderCreate, ReminderOut, ReminderUpdate
from ..seed_data import seed_user_defaults

router = APIRouter(prefix="/reminders", tags=["reminders"])


@router.get("", response_model=List[ReminderOut])
def list_reminders(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Reminder)
        .filter(Reminder.user_id == current_user.id)
        .order_by(Reminder.time_hhmm.asc())
        .all()
    )
    return [ReminderOut.model_validate(r) for r in rows]


@router.post("", response_model=ReminderOut, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    r = Reminder(
        user_id=current_user.id,
        reminder_type=payload.reminder_type,
        title=payload.title.strip(),
        message=payload.message.strip(),
        time_hhmm=payload.time_hhmm,
        days_of_week=payload.days_of_week,
        enabled=payload.enabled,
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return ReminderOut.model_validate(r)


@router.put("/{reminder_id}", response_model=ReminderOut)
def update_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    r = db.query(Reminder).filter(Reminder.id == reminder_id, Reminder.user_id == current_user.id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    if payload.title is not None:
        r.title = payload.title.strip()
    if payload.message is not None:
        r.message = payload.message.strip()
    if payload.time_hhmm is not None:
        r.time_hhmm = payload.time_hhmm
    if payload.days_of_week is not None:
        r.days_of_week = payload.days_of_week
    if payload.enabled is not None:
        r.enabled = payload.enabled
    db.commit()
    db.refresh(r)
    return ReminderOut.model_validate(r)


@router.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    r = db.query(Reminder).filter(Reminder.id == reminder_id, Reminder.user_id == current_user.id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    db.delete(r)
    db.commit()
    return None

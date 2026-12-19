import uuid
from datetime import date
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..auth import get_current_user, get_current_user_or_query_token
from ..calculations import compute_transformation_day
from ..config import get_settings
from ..database import get_db
from ..models import BodyMeasurement, ProgressPhoto, User
from ..schemas import MeasurementCreate, MeasurementOut, ProgressPhotoOut
from .profile import ensure_profile_and_goal

router = APIRouter(prefix="/transformation", tags=["transformation"])
settings = get_settings()

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_FILE_BYTES = 8 * 1024 * 1024  # 8 MB
MILESTONES = [1, 30, 60, 90, 180, 365]


@router.get("/summary")
def get_transformation_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile, _ = ensure_profile_and_goal(db, current_user)
    start_date = profile.transformation_start_date
    t_day = compute_transformation_day(start_date, date.today())

    measurements = (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == current_user.id)
        .order_by(BodyMeasurement.log_date.asc(), BodyMeasurement.created_at.asc())
        .all()
    )

    photos = (
        db.query(ProgressPhoto)
        .filter(ProgressPhoto.user_id == current_user.id)
        .order_by(ProgressPhoto.log_date.desc(), ProgressPhoto.created_at.desc())
        .all()
    )

    # Map milestones (closest measurement within +/- 3 days of each milestone day)
    milestone_cards = []
    for day_num in MILESTONES:
        target_d = date.fromordinal(start_date.toordinal() + day_num - 1)
        closest = None
        min_diff = 999
        for m in measurements:
            diff = abs((m.log_date - target_d).days)
            if diff <= 3 and diff < min_diff:
                min_diff = diff
                closest = m
        m_photos = [
            ProgressPhotoOut(
                id=p.id,
                log_date=p.log_date,
                milestone_day=p.milestone_day,
                pose=p.pose,
                notes=p.notes,
                url=f"/api/transformation/photos/{p.id}/file",
                created_at=p.created_at,
            )
            for p in photos
            if p.milestone_day == day_num or abs((p.log_date - target_d).days) <= 3
        ]
        milestone_cards.append({
            "milestone_day": day_num,
            "target_date": target_d.isoformat(),
            "reached": t_day >= day_num,
            "measurement": MeasurementOut.model_validate(closest) if closest else None,
            "photos": m_photos[:3],
        })

    # Monthly averages chart data
    chart_data = [
        {
            "date": m.log_date.isoformat(),
            "label": m.log_date.strftime("%d %b"),
            "weight_kg": m.weight_kg,
            "waist_cm": m.waist_cm,
            "chest_cm": m.chest_cm,
            "arm_cm": m.arm_cm,
            "shoulder_cm": m.shoulder_cm,
        }
        for m in measurements
    ]

    return {
        "transformation_start_date": start_date.isoformat(),
        "transformation_day": t_day,
        "target_weight_kg": profile.target_weight_kg,
        "measurements": [MeasurementOut.model_validate(m) for m in reversed(measurements)],
        "chart_data": chart_data,
        "milestones": milestone_cards,
        "photos": [
            ProgressPhotoOut(
                id=p.id,
                log_date=p.log_date,
                milestone_day=p.milestone_day,
                pose=p.pose,
                notes=p.notes,
                url=f"/api/transformation/photos/{p.id}/file",
                created_at=p.created_at,
            )
            for p in photos
        ],
    }


@router.post("/measurements", response_model=MeasurementOut, status_code=status.HTTP_201_CREATED)
def add_measurement(
    payload: MeasurementCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if all(v is None for v in (payload.weight_kg, payload.waist_cm, payload.chest_cm, payload.arm_cm, payload.shoulder_cm)):
        raise HTTPException(status_code=400, detail="Enter at least one measurement (weight, waist, chest, arm, or shoulder).")

    m = BodyMeasurement(
        user_id=current_user.id,
        log_date=payload.log_date,
        weight_kg=payload.weight_kg,
        waist_cm=payload.waist_cm,
        chest_cm=payload.chest_cm,
        arm_cm=payload.arm_cm,
        shoulder_cm=payload.shoulder_cm,
        notes=payload.notes,
    )
    db.add(m)

    # Keep current weight in profile synced with latest measurement
    if payload.weight_kg is not None:
        profile, _ = ensure_profile_and_goal(db, current_user)
        profile.weight_kg = payload.weight_kg

    db.commit()
    db.refresh(m)
    return MeasurementOut.model_validate(m)


@router.delete("/measurements/{measurement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_measurement(
    measurement_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    m = (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.id == measurement_id, BodyMeasurement.user_id == current_user.id)
        .first()
    )
    if not m:
        raise HTTPException(status_code=404, detail="Measurement not found.")
    had_weight = m.weight_kg is not None
    db.delete(m)
    db.flush()
    if had_weight:
        latest = (
            db.query(BodyMeasurement)
            .filter(BodyMeasurement.user_id == current_user.id, BodyMeasurement.weight_kg.isnot(None))
            .order_by(BodyMeasurement.log_date.desc(), BodyMeasurement.created_at.desc())
            .first()
        )
        if latest:
            profile, _ = ensure_profile_and_goal(db, current_user)
            profile.weight_kg = latest.weight_kg
    db.commit()
    return None


@router.post("/photos", response_model=ProgressPhotoOut, status_code=status.HTTP_201_CREATED)
async def upload_progress_photo(
    file: UploadFile = File(...),
    log_date: date = Form(...),
    pose: str = Form("front"),
    milestone_day: Optional[int] = Form(None),
    notes: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP images are allowed.")
    if pose not in ("front", "side", "back"):
        raise HTTPException(status_code=400, detail="Pose must be front, side, or back.")
    if milestone_day is not None and not (1 <= milestone_day <= 365):
        raise HTTPException(status_code=400, detail="Milestone day must be between 1 and 365.")

    data = await file.read()
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="File size exceeds 8 MB limit.")
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # Verify image magic bytes (do not trust Content-Type header alone)
    is_jpeg = data.startswith(b"\xff\xd8\xff")
    is_png = data.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if not (is_jpeg or is_png or is_webp):
        raise HTTPException(status_code=400, detail="File content is not a valid JPEG, PNG, or WebP image.")

    user_dir = settings.uploads_path / f"user_{current_user.id}"
    user_dir.mkdir(parents=True, exist_ok=True)
    ext = ALLOWED_IMAGE_TYPES[file.content_type]
    safe_name = f"{uuid.uuid4().hex}{ext}"
    file_path = user_dir / safe_name
    file_path.write_bytes(data)

    photo = ProgressPhoto(
        user_id=current_user.id,
        log_date=log_date,
        milestone_day=milestone_day,
        pose=pose,
        filename=safe_name,
        content_type=file.content_type,
        notes=notes,
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return ProgressPhotoOut(
        id=photo.id,
        log_date=photo.log_date,
        milestone_day=photo.milestone_day,
        pose=photo.pose,
        notes=photo.notes,
        url=f"/api/transformation/photos/{photo.id}/file",
        created_at=photo.created_at,
    )


@router.get("/photos/{photo_id}/file")
def get_progress_photo_file(
    photo_id: int,
    current_user: User = Depends(get_current_user_or_query_token),
    db: Session = Depends(get_db),
):
    photo = (
        db.query(ProgressPhoto)
        .filter(ProgressPhoto.id == photo_id, ProgressPhoto.user_id == current_user.id)
        .first()
    )
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found.")
    user_dir = (settings.uploads_path / f"user_{current_user.id}").resolve()
    file_path = (user_dir / photo.filename).resolve()
    if not str(file_path).startswith(str(user_dir)) or not file_path.exists():
        raise HTTPException(status_code=404, detail="Photo file missing.")
    return FileResponse(path=file_path, media_type=photo.content_type)


@router.delete("/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_progress_photo(
    photo_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    photo = (
        db.query(ProgressPhoto)
        .filter(ProgressPhoto.id == photo_id, ProgressPhoto.user_id == current_user.id)
        .first()
    )
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found.")
    user_dir = (settings.uploads_path / f"user_{current_user.id}").resolve()
    file_path = (user_dir / photo.filename).resolve()
    if str(file_path).startswith(str(user_dir)) and file_path.exists():
        file_path.unlink()
    db.delete(photo)
    db.commit()
    return None

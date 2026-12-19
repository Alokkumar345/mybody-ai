from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from ..auth import get_current_user
from ..calculations import (
    NUTRIENT_META,
    NUTRIENT_ORDER,
    calculate_bmr_tdee,
    convert_to_grams,
    get_nutrient_targets,
)
from ..database import get_db
from ..models import Food, FoodLog, FoodNutrient, User
from ..schemas import (
    CustomFoodCreate,
    DailyNutritionResponse,
    FoodLogCreate,
    FoodLogOut,
    FoodLogUpdate,
    FoodNutrientOut,
    FoodOut,
    NutrientSummaryItem,
)
from .profile import ensure_profile_and_goal

router = APIRouter(prefix="/foods", tags=["foods"])


def _serialize_food(food: Food) -> FoodOut:
    nutrients_out = [
        FoodNutrientOut(
            nutrient_key=n.nutrient_key,
            amount_per_100g=n.amount_per_100g,
            unit=n.unit,
            is_estimated=n.is_estimated,
            source=n.source,
        )
        for n in food.nutrients
    ]
    missing = sum(1 for n in food.nutrients if n.amount_per_100g is None)
    return FoodOut(
        id=food.id,
        name=food.name,
        aliases=food.aliases,
        category=food.category,
        cuisine=food.cuisine,
        is_custom=food.is_custom,
        is_demo_seed=food.is_demo_seed,
        source=food.source,
        data_status=food.data_status,
        default_serving_unit=food.default_serving_unit,
        grams_per_piece=food.grams_per_piece,
        grams_per_bowl=food.grams_per_bowl,
        grams_per_ml=food.grams_per_ml,
        piece_label=food.piece_label,
        bowl_label=food.bowl_label,
        missing_nutrients_count=missing,
        nutrients=nutrients_out,
    )


def _compute_log_out(log: FoodLog, food: Food) -> FoodLogOut:
    ratio = log.grams_equivalent / 100.0
    nutrients: Dict[str, Optional[float]] = {}
    warnings: List[str] = []

    _, conv_warn = convert_to_grams(food, log.quantity, log.serving_unit)
    if conv_warn:
        warnings.append(conv_warn)
    if food.data_status == "estimated":
        warnings.append("Nutrition values are home-cooked estimates and vary with recipe/oil.")
    elif food.data_status == "partial":
        warnings.append("Some micronutrients are missing from this food record.")

    missing_labels = []
    for n in food.nutrients:
        if n.amount_per_100g is None:
            nutrients[n.nutrient_key] = None
            missing_labels.append(NUTRIENT_META.get(n.nutrient_key, {}).get("label", n.nutrient_key))
        else:
            nutrients[n.nutrient_key] = round(n.amount_per_100g * ratio, 2)

    if missing_labels:
        warnings.append(f"Missing data (not counted as zero): {', '.join(missing_labels[:5])}" + ("…" if len(missing_labels) > 5 else ""))

    return FoodLogOut(
        id=log.id,
        food_id=food.id,
        food_name=food.name,
        food_category=food.category,
        log_date=log.log_date,
        meal_type=log.meal_type,
        quantity=log.quantity,
        serving_unit=log.serving_unit,
        grams_equivalent=round(log.grams_equivalent, 1),
        notes=log.notes,
        data_status=food.data_status,
        is_demo_seed=food.is_demo_seed,
        source=food.source,
        nutrients=nutrients,
        warnings=warnings,
        created_at=log.created_at,
    )


@router.get("/search", response_model=List[FoodOut])
def search_foods(
    q: str = Query(default="", max_length=120),
    category: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Food)
        .options(joinedload(Food.nutrients))
        .filter(or_(Food.is_custom.is_(False), Food.created_by_user_id == current_user.id))
    )
    if q.strip():
        tokens = [t.strip().lower() for t in q.strip().split() if t.strip()]
        for tok in tokens:
            stem = tok[:-1] if len(tok) > 3 and tok.endswith("s") else tok
            term = f"%{stem}%"
            query = query.filter(
                or_(
                    Food.name.ilike(term),
                    Food.aliases.ilike(term),
                    Food.category.ilike(term),
                )
            )
    if category and category != "All":
        query = query.filter(Food.category == category)
    foods = query.order_by(Food.is_custom.desc(), Food.name.asc()).limit(60).all()
    return [_serialize_food(f) for f in foods]


@router.get("/categories", response_model=List[str])
def list_categories(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Food.category)
        .filter(or_(Food.is_custom.is_(False), Food.created_by_user_id == current_user.id))
        .distinct()
        .order_by(Food.category.asc())
        .all()
    )
    return [r[0] for r in rows]


@router.post("/custom", response_model=FoodOut, status_code=status.HTTP_201_CREATED)
def create_custom_food(
    payload: CustomFoodCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Ensure missing values remain None — never fabricate missing nutrients!
    missing_count = sum(1 for k in NUTRIENT_ORDER if payload.nutrients_per_100g.get(k) is None)
    data_status = "partial" if missing_count > 0 else "user_provided"

    food = Food(
        name=payload.name.strip(),
        aliases=payload.aliases,
        category=payload.category.strip() or "Custom",
        cuisine="Custom",
        is_custom=True,
        created_by_user_id=current_user.id,
        is_demo_seed=False,
        source=payload.source.strip() or "User-provided",
        data_status=data_status,
        default_serving_unit=payload.default_serving_unit,
        grams_per_piece=payload.grams_per_piece,
        grams_per_bowl=payload.grams_per_bowl,
        grams_per_ml=payload.grams_per_ml or 1.0,
        piece_label=payload.piece_label,
        bowl_label=payload.bowl_label,
    )
    db.add(food)
    db.flush()

    for key in NUTRIENT_ORDER:
        val = payload.nutrients_per_100g.get(key)
        if val is not None and val < 0:
            raise HTTPException(status_code=400, detail=f"Nutrient value for {key} cannot be negative.")
        db.add(
            FoodNutrient(
                food_id=food.id,
                nutrient_key=key,
                amount_per_100g=float(val) if val is not None else None,
                unit=NUTRIENT_META[key]["unit"],
                is_estimated=False,
                source=food.source if val is not None else "Not provided by user",
            )
        )
    db.commit()
    food = db.query(Food).options(joinedload(Food.nutrients)).filter(Food.id == food.id).first()
    return _serialize_food(food)


@router.post("/logs", response_model=FoodLogOut, status_code=status.HTTP_201_CREATED)
def add_food_log(
    payload: FoodLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = (
        db.query(Food)
        .options(joinedload(Food.nutrients))
        .filter(
            Food.id == payload.food_id,
            or_(Food.is_custom.is_(False), Food.created_by_user_id == current_user.id),
        )
        .first()
    )
    if not food:
        raise HTTPException(status_code=404, detail="Food item not found.")

    # Prevent accidental double-counting (same food, date, meal, quantity, unit within last 10 min)
    if not payload.confirm_duplicate:
        duplicate = (
            db.query(FoodLog)
            .filter(
                FoodLog.user_id == current_user.id,
                FoodLog.food_id == payload.food_id,
                FoodLog.log_date == payload.log_date,
                FoodLog.meal_type == payload.meal_type,
                FoodLog.quantity == payload.quantity,
                FoodLog.serving_unit == payload.serving_unit,
            )
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Possible duplicate entry: '{food.name}' ({payload.quantity:g} {payload.serving_unit}) "
                    f"is already logged in {payload.meal_type} on {payload.log_date}. "
                    "Confirm if you genuinely ate this twice to prevent double-counting."
                ),
            )

    grams_eq, _ = convert_to_grams(food, payload.quantity, payload.serving_unit)
    log = FoodLog(
        user_id=current_user.id,
        food_id=food.id,
        log_date=payload.log_date,
        meal_type=payload.meal_type,
        quantity=payload.quantity,
        serving_unit=payload.serving_unit,
        grams_equivalent=grams_eq,
        notes=payload.notes,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return _compute_log_out(log, food)


@router.put("/logs/{log_id}", response_model=FoodLogOut)
def update_food_log(
    log_id: int,
    payload: FoodLogUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = db.query(FoodLog).filter(FoodLog.id == log_id, FoodLog.user_id == current_user.id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Food log not found.")
    food = db.query(Food).options(joinedload(Food.nutrients)).filter(Food.id == log.food_id).first()

    if payload.meal_type is not None:
        log.meal_type = payload.meal_type
    if payload.quantity is not None:
        log.quantity = payload.quantity
    if payload.serving_unit is not None:
        log.serving_unit = payload.serving_unit
    if payload.notes is not None:
        log.notes = payload.notes

    log.grams_equivalent, _ = convert_to_grams(food, log.quantity, log.serving_unit)
    db.commit()
    db.refresh(log)
    return _compute_log_out(log, food)


@router.delete("/logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_food_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log = db.query(FoodLog).filter(FoodLog.id == log_id, FoodLog.user_id == current_user.id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Food log not found.")
    db.delete(log)
    db.commit()
    return None


def compute_daily_nutrition(db: Session, user: User, target_date: date) -> DailyNutritionResponse:
    profile, goal = ensure_profile_and_goal(db, user)
    calc = calculate_bmr_tdee(
        age=profile.age,
        gender=profile.gender,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        activity_level=profile.activity_level,
        fitness_goal=profile.fitness_goal,
        diet_preference=profile.diet_preference,
    )
    cal_t = goal.daily_calories if goal.is_custom_calories and goal.daily_calories else calc["target_calories"]
    pro_t = goal.daily_protein_g if goal.is_custom_calories and goal.daily_protein_g else calc["protein_g"]
    carb_t = goal.daily_carbs_g if goal.is_custom_calories and goal.daily_carbs_g else calc["carbs_g"]
    fat_t = goal.daily_fat_g if goal.is_custom_calories and goal.daily_fat_g else calc["fat_g"]

    targets = get_nutrient_targets(
        age=profile.age,
        gender=profile.gender,
        diet_preference=profile.diet_preference,
        goal_calories=cal_t,
        goal_protein_g=pro_t,
        goal_carbs_g=carb_t,
        goal_fat_g=fat_t,
        goal_fibre_g=goal.daily_fibre_g,
    )

    logs = (
        db.query(FoodLog)
        .options(joinedload(FoodLog.food).joinedload(Food.nutrients))
        .filter(FoodLog.user_id == user.id, FoodLog.log_date == target_date)
        .order_by(FoodLog.created_at.asc())
        .all()
    )

    meals: Dict[str, List[FoodLogOut]] = {
        "breakfast": [],
        "lunch": [],
        "dinner": [],
        "snacks": [],
    }
    totals = {k: 0.0 for k in NUTRIENT_ORDER}
    missing_by_nutrient: Dict[str, List[str]] = {k: [] for k in NUTRIENT_ORDER}
    estimated_nutrients = set()
    has_demo_seed = False
    has_incomplete = False
    day_warnings: List[str] = []

    for log in logs:
        food = log.food
        if not food:
            continue
        if food.is_demo_seed:
            has_demo_seed = True
        log_out = _compute_log_out(log, food)
        meals.setdefault(log.meal_type, []).append(log_out)

        if food.data_status in ("estimated", "partial"):
            has_incomplete = True

        ratio = log.grams_equivalent / 100.0
        for n in food.nutrients:
            if n.amount_per_100g is None:
                has_incomplete = True
                missing_by_nutrient[n.nutrient_key].append(food.name)
            else:
                totals[n.nutrient_key] = totals.get(n.nutrient_key, 0.0) + n.amount_per_100g * ratio
                if n.is_estimated:
                    estimated_nutrients.add(n.nutrient_key)

    nutrients_summary: List[NutrientSummaryItem] = []
    for key in NUTRIENT_ORDER:
        meta = NUTRIENT_META[key]
        consumed = round(totals.get(key, 0.0), 2)
        target = round(targets[key], 1)
        remaining = round(max(0.0, target - consumed), 2)
        pct = round((consumed / target * 100.0), 1) if target > 0 else 0.0
        ul = meta.get("upper_limit")
        ul_exceeded = bool(ul is not None and consumed > ul)
        if ul_exceeded:
            day_warnings.append(
                f"Upper Limit Alert: {meta['label']} intake ({consumed} {meta['unit']}) exceeds the general adult UL ({ul} {meta['unit']})."
            )
        nutrients_summary.append(
            NutrientSummaryItem(
                key=key,
                label=meta["label"],
                group=meta["group"],
                unit=meta["unit"],
                target=target,
                consumed=consumed,
                remaining=remaining,
                percentage=pct,
                upper_limit=ul,
                ul_exceeded=ul_exceeded,
                ul_note=meta.get("ul_note"),
                food_sources=meta["food_sources"],
                has_missing_data=len(missing_by_nutrient[key]) > 0,
                has_estimated_data=key in estimated_nutrients,
                missing_from_foods=sorted(set(missing_by_nutrient[key])),
            )
        )

    if has_demo_seed:
        day_warnings.append(
            "Some logged items use built-in IFCT/USDA reference estimates (clearly labelled). Actual home-cooked values vary by recipe and oil."
        )
    if has_incomplete:
        day_warnings.append(
            "Incomplete micronutrient data detected for one or more foods. Missing values are NOT treated as invented estimates."
        )

    return DailyNutritionResponse(
        log_date=target_date,
        meals=meals,
        totals={k: round(v, 2) for k, v in totals.items()},
        nutrients=nutrients_summary,
        warnings=day_warnings,
        has_demo_seed_foods=has_demo_seed,
        has_incomplete_data=has_incomplete,
    )


@router.get("/daily", response_model=DailyNutritionResponse)
def get_daily_nutrition(
    log_date: date = Query(default_factory=date.today),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return compute_daily_nutrition(db, current_user, log_date)

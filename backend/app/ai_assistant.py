"""Grounded AI Personal Health Assistant.

Uses ONLY real stored user data from SQLAlchemy. Never fabricates unrecorded metrics,
never diagnoses diseases, never prescribes medicines or supplements, and clearly
distinguishes estimates from recorded facts.
Optionally calls OpenAI or Gemini APIs when configured via environment variables.
"""

from datetime import date, timedelta
from typing import Dict, List, Tuple

import httpx
from sqlalchemy.orm import Session, joinedload

from .calculations import (
    NUTRIENT_META,
    NUTRIENT_ORDER,
    calculate_bmi,
    calculate_bmr_tdee,
    calculate_streaks,
    compute_transformation_day,
    get_nutrient_targets,
)
from .config import get_settings
from .models import (
    BodyMeasurement,
    Food,
    FoodLog,
    Habit,
    HabitLog,
    SleepLog,
    User,
    UserGoal,
    UserProfile,
    WaterLog,
    WorkoutLog,
)


SYSTEM_POLICY = (
    "You are MyBody AI, a supportive, evidence-based personal health & transformation assistant. "
    "Strict rules: "
    "1) Use ONLY the recorded user context provided below. If a metric is missing/unrecorded, explicitly say it has not been recorded yet. "
    "2) Clearly label calculated targets and food nutrient values as estimates. "
    "3) Do NOT diagnose medical conditions, prescribe medicines, or automatically recommend supplements. "
    "4) Give practical Indian food suggestions tailored to the user's diet preference and remaining macro/micronutrient targets. "
    "5) Use warm, concise, non-judgmental language (especially around habit streaks or relapses)."
)


def build_user_context(db: Session, user: User) -> Dict:
    today = date.today()
    month_ago = today - timedelta(days=29)
    week_ago = today - timedelta(days=6)

    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    goal = db.query(UserGoal).filter(UserGoal.user_id == user.id).first()

    age = profile.age if profile else 21
    gender = profile.gender if profile else "male"
    diet = profile.diet_preference if profile else "vegetarian"
    activity = profile.activity_level if profile else "moderate"
    fitness_goal = profile.fitness_goal if profile else "recomposition"
    height_cm = profile.height_cm if profile else None
    weight_kg = profile.weight_kg if profile else None
    target_weight_kg = profile.target_weight_kg if profile else None
    start_date = profile.transformation_start_date if profile else today
    t_day = compute_transformation_day(start_date, today)

    calc = calculate_bmr_tdee(age, gender, height_cm, weight_kg, activity, fitness_goal, diet)
    bmi, bmi_cat, _ = calculate_bmi(height_cm, weight_kg)

    is_custom_cal = bool(goal and goal.is_custom_calories)
    cal_target = (goal.daily_calories if is_custom_cal and goal.daily_calories else None) or calc["target_calories"]
    pro_target = (goal.daily_protein_g if is_custom_cal and goal.daily_protein_g else None) or calc["protein_g"]
    carb_target = (goal.daily_carbs_g if is_custom_cal and goal.daily_carbs_g else None) or calc["carbs_g"]
    fat_target = (goal.daily_fat_g if is_custom_cal and goal.daily_fat_g else None) or calc["fat_g"]
    fibre_target = goal.daily_fibre_g if goal else calc["fibre_g"]
    water_target = goal.daily_water_ml if goal else 3000.0
    sleep_target = goal.daily_sleep_hours if goal else 8.0

    nutrient_targets = get_nutrient_targets(
        age, gender, diet, cal_target, pro_target, carb_target, fat_target, fibre_target
    )

    # Today's food logs (eager-loaded to avoid N+1 queries)
    today_food_logs = (
        db.query(FoodLog)
        .options(joinedload(FoodLog.food).joinedload(Food.nutrients))
        .filter(FoodLog.user_id == user.id, FoodLog.log_date == today)
        .all()
    )
    totals = {k: 0.0 for k in NUTRIENT_ORDER}
    missing_nutrients = set()
    food_names_today: List[str] = []
    for log in today_food_logs:
        food = log.food
        if not food:
            continue
        food_names_today.append(f"{food.name} ({log.quantity:g} {log.serving_unit}, {log.meal_type})")
        ratio = log.grams_equivalent / 100.0
        for n in food.nutrients:
            if n.amount_per_100g is None:
                missing_nutrients.add(n.nutrient_key)
            else:
                totals[n.nutrient_key] = totals.get(n.nutrient_key, 0.0) + n.amount_per_100g * ratio

    # Water today
    water_today = sum(
        w.amount_ml
        for w in db.query(WaterLog).filter(WaterLog.user_id == user.id, WaterLog.log_date == today).all()
    )

    # Workouts last 7 days & last 30 days
    workouts_7d = (
        db.query(WorkoutLog)
        .filter(WorkoutLog.user_id == user.id, WorkoutLog.workout_date >= week_ago)
        .order_by(WorkoutLog.workout_date.desc())
        .all()
    )
    workouts_30d = (
        db.query(WorkoutLog)
        .filter(WorkoutLog.user_id == user.id, WorkoutLog.workout_date >= month_ago)
        .all()
    )
    workout_days_7d = len({w.workout_date for w in workouts_7d})
    workout_days_30d = len({w.workout_date for w in workouts_30d})

    # Sleep last 7 days
    sleep_7d = (
        db.query(SleepLog)
        .filter(SleepLog.user_id == user.id, SleepLog.log_date >= week_ago)
        .order_by(SleepLog.log_date.desc())
        .all()
    )
    avg_sleep_7d = round(sum(s.duration_hours for s in sleep_7d) / len(sleep_7d), 2) if sleep_7d else None
    avg_quality_7d = round(sum(s.quality_rating for s in sleep_7d) / len(sleep_7d), 1) if sleep_7d else None

    # Habits summary
    habits = db.query(Habit).filter(Habit.user_id == user.id, Habit.is_active.is_(True)).all()
    habit_summaries = []
    for h in habits:
        dates = [
            hl.log_date
            for hl in db.query(HabitLog).filter(HabitLog.habit_id == h.id, HabitLog.completed.is_(True)).all()
        ]
        cur, longest = calculate_streaks(dates, today)
        habit_summaries.append({"name": h.name, "current_streak": cur, "longest_streak": longest})

    # Body measurements last 30 days
    measurements = (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == user.id)
        .order_by(BodyMeasurement.log_date.asc())
        .all()
    )
    weight_delta_30d = None
    m_30 = [m for m in measurements if m.log_date >= month_ago and m.weight_kg is not None]
    if len(m_30) >= 2:
        weight_delta_30d = round(m_30[-1].weight_kg - m_30[0].weight_kg, 2)

    latest_weight = next((m.weight_kg for m in reversed(measurements) if m.weight_kg is not None), weight_kg)

    return {
        "today": today.isoformat(),
        "transformation_day": t_day,
        "profile": {
            "age": age,
            "gender": gender,
            "height_cm": height_cm,
            "weight_kg": latest_weight,
            "target_weight_kg": target_weight_kg,
            "fitness_goal": fitness_goal,
            "diet_preference": diet,
            "activity_level": activity,
            "workout_experience": profile.workout_experience if profile else "beginner",
            "bmi": bmi,
            "bmi_category": bmi_cat,
        },
        "targets_estimated": nutrient_targets,
        "water_target_ml": water_target,
        "sleep_target_hours": sleep_target,
        "today_food_count": len(today_food_logs),
        "today_foods": food_names_today,
        "today_totals": {k: round(v, 2) for k, v in totals.items()},
        "missing_nutrient_keys": sorted(missing_nutrients),
        "water_today_ml": round(water_today, 0),
        "workouts_7d_count": len(workouts_7d),
        "workout_days_7d": workout_days_7d,
        "workout_days_30d": workout_days_30d,
        "recent_exercises": list({w.exercise_name for w in workouts_7d[:10]}),
        "sleep_logs_7d_count": len(sleep_7d),
        "avg_sleep_7d": avg_sleep_7d,
        "avg_quality_7d": avg_quality_7d,
        "habits": habit_summaries,
        "weight_delta_30d": weight_delta_30d,
        "total_measurements": len(measurements),
    }


def _dinner_suggestions(diet: str, rem_cal: float, rem_protein: float) -> List[str]:
    suggestions = []
    if diet == "vegan":
        suggestions = [
            "100g soya chunks (boiled & sautéed) or tofu bhurji + 2 whole wheat chapatis + spinach/mixed veg sabzi",
            "1.5 bowls rajma or chana masala + 100g steamed rice + cucumber-tomato salad with lemon",
            "2 besan chillas with vegetables + 1 bowl moong sprouts",
        ]
    elif diet == "non_vegetarian":
        suggestions = [
            "150g grilled chicken breast + 2 chapatis + 1 bowl dal + cooked spinach (palak)",
            "3 boiled eggs (or bhurji) + 1 bowl dal + 100g rice or 2 chapatis + salad",
            "100g paneer + 1 bowl masoor dal + 2 chapatis",
        ]
    elif diet == "eggetarian":
        suggestions = [
            "2–3 boiled eggs or egg bhurji + 2 chapatis + 1 bowl dal + green sabzi",
            "100g paneer + 1 bowl yellow dal + 1–2 chapatis + curd (dahi)",
            "2 besan chillas + 2 boiled egg whites + side salad with lemon",
        ]
    else:  # vegetarian
        suggestions = [
            "100g paneer bhurji + 2 chapatis + 1 bowl dal + palak/mixed veg sabzi",
            "50g dry soya chunks curry + 2 chapatis (or 150g cooked rice) + 1 bowl curd",
            "1 bowl rajma or chana masala + 2 chapatis + 1 bowl dahi + salad with lemon (aids iron absorption)",
        ]
    if rem_protein >= 30:
        header = f"You have about **{rem_protein:.0f}g protein** remaining (estimate). Prioritize high-protein Indian dinners:"
    elif rem_cal <= 250 and rem_cal > 0:
        header = f"Only ~**{rem_cal:.0f} kcal** remain today (estimate). Consider a lighter option:"
        suggestions = [
            "1 bowl cooked palak + 50g paneer lightly sautéed",
            "1 bowl sprouted moong salad with lemon, tomato & onion",
            "1 bowl curd (dahi) with roasted chana (20–30g)",
        ]
    else:
        header = f"Based on your **{diet.replace('_', ' ')}** preference (~{max(0, rem_cal):.0f} kcal and ~{max(0, rem_protein):.0f}g protein left — estimates):"
    return [header] + [f"- {s}" for s in suggestions]


def generate_grounded_reply(message: str, ctx: Dict) -> str:
    q = message.lower()
    p = ctx["profile"]
    targets = ctx["targets_estimated"]
    totals = ctx["today_totals"]
    rem_cal = targets["calories"] - totals["calories"]
    rem_pro = targets["protein"] - totals["protein"]

    # 1. Protein question
    if "protein" in q:
        if p["weight_kg"] is None:
            return (
                "I can't give a personalized protein target yet because your **weight hasn't been recorded** in My Profile.\n\n"
                f"As a general reference estimate for an adult {p['gender']}, the baseline RDA is **{targets['protein']:.0f}g/day**, "
                "and active/fitness-focused users typically aim higher. Add your height and weight in **My Profile** for an estimated target tailored to your goal."
            )
        return (
            f"Based on your recorded profile (**{p['weight_kg']} kg**, goal: **{p['fitness_goal'].replace('_', ' ')}**):\n"
            f"- Estimated daily protein target: **{targets['protein']:.0f} g** *(estimate)*\n"
            f"- Recorded today ({ctx['today_food_count']} food entries): **{totals['protein']:.1f} g**\n"
            f"- Remaining today: **{max(0, rem_pro):.1f} g**\n\n"
            "Remember: food values are reference estimates. Whole-food Indian options to close the gap include paneer, dal, soya chunks, roasted chana, curd/milk"
            + (", eggs" if p["diet_preference"] in ("eggetarian", "non_vegetarian") else "")
            + (", or chicken breast" if p["diet_preference"] == "non_vegetarian" else "")
            + "."
        )

    # 2. Missing nutrients / vitamins / minerals
    if "missing" in q or "nutrient" in q or "vitamin" in q or "mineral" in q or "deficien" in q:
        if ctx["today_food_count"] == 0:
            return (
                "You haven't logged any foods for today yet, so I cannot assess which nutrients are low today.\n\n"
                "Once you log meals in the **Food Diary**, I can highlight nutrients below your daily reference targets "
                "and point out any foods with incomplete nutrient data."
            )
        low = []
        for key in NUTRIENT_ORDER:
            if key == "calories":
                continue
            tgt = targets[key]
            con = totals.get(key, 0.0)
            pct = (con / tgt * 100.0) if tgt > 0 else 0.0
            if pct < 60:
                meta = NUTRIENT_META[key]
                low.append((pct, meta["label"], con, tgt, meta["unit"], meta["food_sources"]))
        low.sort(key=lambda x: x[0])
        lines = [
            f"From your **{ctx['today_food_count']} logged food entry/entries today** (estimates only — not a medical diagnosis):",
            "",
        ]
        if not low:
            lines.append("Every tracked nutrient is at least 60% of its daily reference estimate so far!")
        else:
            lines.append("Lowest relative to today's reference targets:")
            for pct, label, con, tgt, unit, sources in low[:6]:
                lines.append(f"- **{label}**: {con:.1f} / {tgt:.1f} {unit} ({pct:.0f}%) — try: *{sources}*")
        if ctx["missing_nutrient_keys"]:
            labels = ", ".join(NUTRIENT_META[k]["label"] for k in ctx["missing_nutrient_keys"] if k in NUTRIENT_META)
            lines.append(f"\n⚠️ **Data completeness note:** Some logged foods were missing verified data for: {labels}.")
        lines.append("\n*Note: Dietary tracking alone cannot diagnose deficiencies. Only blood tests reviewed by a doctor can confirm vitamin D, B12, or iron status.*")
        return "\n".join(lines)

    # 3. Dinner / meal suggestion
    if "dinner" in q or "meal" in q or "eat" in q or "food" in q or "suggest" in q:
        lines = _dinner_suggestions(p["diet_preference"], rem_cal, rem_pro)
        if ctx["today_food_count"] == 0:
            lines.insert(0, "Note: You haven't logged any meals today yet, so remaining targets equal your full daily estimates.\n")
        else:
            lines.append(
                f"\nToday's logged totals so far (estimates): **{totals['calories']:.0f}/{targets['calories']:.0f} kcal**, "
                f"**{totals['protein']:.1f}/{targets['protein']:.0f} g protein**, **{totals['fibre']:.1f}/{targets['fibre']:.0f} g fibre**."
            )
        return "\n".join(lines)

    # 4. Sleep
    if "sleep" in q or "tired" in q or "rest" in q:
        if ctx["sleep_logs_7d_count"] == 0:
            return (
                "You haven't recorded any sleep logs in the past 7 days, so I can't evaluate your sleep duration yet.\n\n"
                f"Your configured target is **{ctx['sleep_target_hours']:.1f} hours/night**. Log a few nights in the **Sleep** tab and ask again!"
            )
        status = (
            "right on target"
            if ctx["avg_sleep_7d"] >= ctx["sleep_target_hours"] - 0.3
            else "slightly below your target"
        )
        return (
            f"Over the last 7 days (**{ctx['sleep_logs_7d_count']} recorded night(s)**):\n"
            f"- Average sleep duration: **{ctx['avg_sleep_7d']:.2f} hours** (target: {ctx['sleep_target_hours']:.1f}h) — {status}\n"
            f"- Average quality rating: **{ctx['avg_quality_7d']:.1f} / 5**\n\n"
            "Practical tips: keep a consistent bedtime and wake-up window (even on weekends), avoid bright screens 30–60 minutes before bed, and limit late-evening caffeine."
        )

    # 5. Workout
    if "workout" in q or "exercise" in q or "train" in q or "gym" in q or "strength" in q:
        if ctx["workouts_7d_count"] == 0:
            return (
                "No workouts have been logged in the past 7 days.\n\n"
                f"For a **{p['workout_experience']}** focusing on **{p['fitness_goal'].replace('_', ' ')}**, "
                "a simple starting rhythm is 3–4 full-body sessions/week (push-ups, squats, rows/pull-ups, planks) plus brisk walking. "
                "Log your sets, reps, and weights in the **Workout** page so I can track progression with real data!"
            )
        recent = ", ".join(ctx["recent_exercises"][:6])
        return (
            f"In the last 7 days, you logged **{ctx['workouts_7d_count']} exercise entries** across **{ctx['workout_days_7d']} day(s)** "
            f"(and **{ctx['workout_days_30d']} active day(s)** over the past 30 days).\n"
            f"- Recent exercises: {recent}\n\n"
            "To keep improving safely:\n"
            "- Apply **gradual progressive overload** (add 1–2 reps or a small weight increase when sets feel controlled).\n"
            "- Pair strength work with adequate protein and recovery sleep.\n"
            "- Prioritize clean form over ego lifting."
        )

    # 6. Monthly progress
    if "progress" in q or "month" in q or "summary" in q or "how am i doing" in q:
        parts = [f"Here is your verified progress snapshot on **Day {ctx['transformation_day']} of 365**:"]
        if ctx["weight_delta_30d"] is not None:
            sign = "+" if ctx["weight_delta_30d"] > 0 else ""
            parts.append(f"- **30-day weight change (recorded):** {sign}{ctx['weight_delta_30d']} kg")
        else:
            parts.append("- **30-day weight change:** Need at least 2 measurements within the last 30 days to compute a trend.")
        parts.append(f"- **Workouts logged (last 30 days):** {ctx['workout_days_30d']} active day(s)")
        parts.append(
            f"- **Sleep average (last 7 days):** {ctx['avg_sleep_7d']} hrs ({ctx['sleep_logs_7d_count']} logs)"
            if ctx["avg_sleep_7d"] is not None
            else "- **Sleep:** No logs recorded in the past 7 days."
        )
        parts.append(f"- **Today's water:** {ctx['water_today_ml']:.0f} / {ctx['water_target_ml']:.0f} ml")
        if ctx["habits"]:
            top = sorted(ctx["habits"], key=lambda h: h["current_streak"], reverse=True)[:3]
            streak_txt = ", ".join(f"{h['name']} ({h['current_streak']}d)" for h in top)
            parts.append(f"- **Top current habit streaks:** {streak_txt}")
        parts.append("\nKeep stacking small, repeatable days — consistency beats perfection.")
        return "\n".join(parts)

    avg_sleep_str = f"{ctx['avg_sleep_7d']:.2f} hrs" if ctx["avg_sleep_7d"] is not None else "Not logged yet"
    # Default overview response grounded strictly in data
    return (
        f"Here is your current **MyBody AI** snapshot for **Day {ctx['transformation_day']} of 365** ({ctx['today']}):\n"
        f"- **Calories today (est.):** {totals['calories']:.0f} / {targets['calories']:.0f} kcal ({ctx['today_food_count']} entries)\n"
        f"- **Protein today (est.):** {totals['protein']:.1f} / {targets['protein']:.0f} g\n"
        f"- **Water today:** {ctx['water_today_ml']:.0f} / {ctx['water_target_ml']:.0f} ml\n"
        f"- **Workouts (last 7 days):** {ctx['workout_days_7d']} day(s)\n"
        f"- **Avg sleep (last 7 days):** {avg_sleep_str}\n\n"
        "You can ask me:\n"
        "- *How much protein do I need today?*\n"
        "- *What nutrients am I missing?*\n"
        "- *Suggest an Indian dinner based on my remaining targets.*\n"
        "- *How can I improve my workout?*\n"
        "- *Am I sleeping enough?*\n"
        "- *What progress have I made this month?*"
    )


async def call_llm_if_configured(message: str, ctx: Dict) -> Tuple[str, str]:
    """Use OpenAI or Gemini API if configured via .env; otherwise return grounded local assistant response."""
    settings = get_settings()
    provider = (settings.AI_PROVIDER or "none").lower().strip()

    user_prompt = (
        f"User question: {message}\n\n"
        f"Verified recorded user context (JSON):\n{ctx}"
    )

    if provider == "openai" and settings.OPENAI_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": settings.OPENAI_MODEL,
                        "messages": [
                            {"role": "system", "content": SYSTEM_POLICY},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.4,
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"], f"openai:{settings.OPENAI_MODEL}"
        except Exception:
            fallback = generate_grounded_reply(message, ctx)
            return fallback + "\n\n*(Note: External AI provider was unavailable, so this reply uses built-in analytics on your recorded data.)*", "local-grounded-fallback"

    if provider == "gemini" and settings.GEMINI_API_KEY:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    url,
                    params={"key": settings.GEMINI_API_KEY},
                    json={
                        "system_instruction": {"parts": [{"text": SYSTEM_POLICY}]},
                        "contents": [{"parts": [{"text": user_prompt}]}],
                        "generationConfig": {"temperature": 0.4},
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                return text, f"gemini:{settings.GEMINI_MODEL}"
        except Exception:
            fallback = generate_grounded_reply(message, ctx)
            return fallback + "\n\n*(Note: External AI provider was unavailable, so this reply uses built-in analytics on your recorded data.)*", "local-grounded-fallback"

    return generate_grounded_reply(message, ctx), "local-grounded"

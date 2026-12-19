from datetime import date, timedelta
from typing import Dict, List, Optional, Tuple


NUTRIENT_ORDER = [
    "calories",
    "protein",
    "carbs",
    "fat",
    "fibre",
    "vitamin_a",
    "vitamin_b12",
    "vitamin_c",
    "vitamin_d",
    "vitamin_e",
    "vitamin_k",
    "calcium",
    "iron",
    "magnesium",
    "zinc",
    "folate",
    "potassium",
]

NUTRIENT_META: Dict[str, Dict] = {
    "calories": {
        "label": "Calories",
        "unit": "kcal",
        "group": "macro",
        "dri_male_19_30": 2400.0,
        "dri_female_19_30": 2000.0,
        "upper_limit": None,
        "ul_note": None,
        "food_sources": "Balanced meals: roti, rice, dal, paneer, eggs, milk, oats, nuts, fruits",
    },
    "protein": {
        "label": "Protein",
        "unit": "g",
        "group": "macro",
        "dri_male_19_30": 56.0,
        "dri_female_19_30": 46.0,
        "upper_limit": None,
        "ul_note": "Very high intakes (>2.5 g/kg/day) are rarely necessary and may stress hydration or kidney function in susceptible individuals.",
        "food_sources": "Paneer, eggs, dal, chana, rajma, soy chunks, curd, milk, chicken breast, fish, sprouts",
    },
    "carbs": {
        "label": "Carbohydrates",
        "unit": "g",
        "group": "macro",
        "dri_male_19_30": 300.0,
        "dri_female_19_30": 250.0,
        "upper_limit": None,
        "ul_note": None,
        "food_sources": "Whole wheat chapati, brown/white rice, oats, poha, idli, banana, sweet potato, dal",
    },
    "fat": {
        "label": "Fat",
        "unit": "g",
        "group": "macro",
        "dri_male_19_30": 70.0,
        "dri_female_19_30": 60.0,
        "upper_limit": None,
        "ul_note": None,
        "food_sources": "Peanuts, almonds, walnuts, ghee (moderate), mustard oil, paneer, eggs, flaxseeds",
    },
    "fibre": {
        "label": "Dietary Fibre",
        "unit": "g",
        "group": "macro",
        "dri_male_19_30": 38.0,
        "dri_female_19_30": 25.0,
        "upper_limit": None,
        "ul_note": "Increase fibre gradually with adequate water to avoid bloating.",
        "food_sources": "Whole wheat roti, dal, chana, rajma, oats, guava, apple, bhindi, palak, flaxseeds",
    },
    "vitamin_a": {
        "label": "Vitamin A",
        "unit": "mcg",
        "group": "vitamin",
        "dri_male_19_30": 900.0,
        "dri_female_19_30": 700.0,
        "upper_limit": 3000.0,
        "ul_note": "Upper limit (3,000 mcg RAE) applies to preformed Vitamin A (retinol/supplements/liver). Excess can cause liver toxicity.",
        "food_sources": "Carrots, spinach (palak), mango, papaya, pumpkin, sweet potato, eggs, milk",
    },
    "vitamin_b12": {
        "label": "Vitamin B12",
        "unit": "mcg",
        "group": "vitamin",
        "dri_male_19_30": 2.4,
        "dri_female_19_30": 2.4,
        "upper_limit": None,
        "ul_note": "No established upper limit. Plant foods do not naturally provide reliable B12; vegetarians should monitor levels with a doctor.",
        "food_sources": "Milk, curd (dahi), paneer, eggs, fish, chicken, fortified cereals",
    },
    "vitamin_c": {
        "label": "Vitamin C",
        "unit": "mg",
        "group": "vitamin",
        "dri_male_19_30": 90.0,
        "dri_female_19_30": 75.0,
        "upper_limit": 2000.0,
        "ul_note": "Upper limit is 2,000 mg/day. Excess may cause digestive upset or increase kidney stone risk.",
        "food_sources": "Amla, guava, orange, lemon, capsicum (shimla mirch), tomato, papaya, broccoli",
    },
    "vitamin_d": {
        "label": "Vitamin D",
        "unit": "mcg",
        "group": "vitamin",
        "dri_male_19_30": 15.0,
        "dri_female_19_30": 15.0,
        "upper_limit": 100.0,
        "ul_note": "Upper limit is 100 mcg (4,000 IU)/day. Fat-soluble: excess supplemental Vitamin D can cause hypercalcemia. Test blood levels before supplementing.",
        "food_sources": "Safe sunlight exposure, egg yolks, fortified milk, fatty fish, UV-exposed mushrooms",
    },
    "vitamin_e": {
        "label": "Vitamin E",
        "unit": "mg",
        "group": "vitamin",
        "dri_male_19_30": 15.0,
        "dri_female_19_30": 15.0,
        "upper_limit": 1000.0,
        "ul_note": "Upper limit (1,000 mg/day) applies to supplemental alpha-tocopherol; excessive doses may affect blood clotting.",
        "food_sources": "Almonds, peanuts, sunflower seeds, spinach, mustard/peanut oil, avocado",
    },
    "vitamin_k": {
        "label": "Vitamin K",
        "unit": "mcg",
        "group": "vitamin",
        "dri_male_19_30": 120.0,
        "dri_female_19_30": 90.0,
        "upper_limit": None,
        "ul_note": "No established upper limit for healthy adults; consult a clinician if taking blood thinners.",
        "food_sources": "Spinach (palak), methi (fenugreek leaves), cabbage, coriander, broccoli, mustard greens",
    },
    "calcium": {
        "label": "Calcium",
        "unit": "mg",
        "group": "mineral",
        "dri_male_19_30": 1000.0,
        "dri_female_19_30": 1000.0,
        "upper_limit": 2500.0,
        "ul_note": "Upper limit is 2,500 mg/day (adults 19–50). Chronic excess may raise kidney stone risk.",
        "food_sources": "Milk, curd (dahi), paneer, ragi (finger millet), sesame seeds (til), spinach, chana",
    },
    "iron": {
        "label": "Iron",
        "unit": "mg",
        "group": "mineral",
        "dri_male_19_30": 8.0,  # NIH RDA adult male; ICMR-NIN 2020 recommends ~19 mg for mixed Indian diet (lower bioavailability)
        "dri_male_note": "8 mg (NIH) / 19 mg (ICMR-NIN for lower-bioavailability vegetarian diets)",
        "dri_female_19_30": 18.0,
        "upper_limit": 45.0,
        "ul_note": "Upper limit is 45 mg/day. Excess iron can be harmful to organs — never supplement without blood tests.",
        "food_sources": "Dal, chana, rajma, spinach, poha (flattened rice), jaggery, peanuts, eggs, dates",
    },
    "magnesium": {
        "label": "Magnesium",
        "unit": "mg",
        "group": "mineral",
        "dri_male_19_30": 400.0,
        "dri_female_19_30": 310.0,
        "upper_limit": None,  # 350 mg UL applies to supplements only, not food
        "ul_note": "No upper limit from food; supplemental magnesium UL is 350 mg/day (excess may cause diarrhea).",
        "food_sources": "Almonds, peanuts, oats, spinach, banana, dal, pumpkin seeds, whole wheat",
    },
    "zinc": {
        "label": "Zinc",
        "unit": "mg",
        "group": "mineral",
        "dri_male_19_30": 11.0,
        "dri_female_19_30": 8.0,
        "upper_limit": 40.0,
        "ul_note": "Upper limit is 40 mg/day. Chronic excess zinc can reduce copper absorption and impair immunity.",
        "food_sources": "Chana, rajma, paneer, milk, peanuts, almonds, eggs, oats, pumpkin seeds",
    },
    "folate": {
        "label": "Folate (Vitamin B9)",
        "unit": "mcg",
        "group": "vitamin",
        "dri_male_19_30": 400.0,
        "dri_female_19_30": 400.0,
        "upper_limit": 1000.0,
        "ul_note": "Upper limit (1,000 mcg/day) applies to synthetic folic acid, which can mask Vitamin B12 deficiency.",
        "food_sources": "Dal, spinach (palak), methi, chana, rajma, peanuts, banana, orange, broccoli",
    },
    "potassium": {
        "label": "Potassium",
        "unit": "mg",
        "group": "mineral",
        "dri_male_19_30": 3400.0,
        "dri_female_19_30": 2600.0,
        "upper_limit": None,
        "ul_note": "No upper limit from whole foods for healthy kidneys; avoid high-dose supplements unless prescribed.",
        "food_sources": "Banana, potato, sweet potato, coconut water, spinach, dal, curd, orange, tomato",
    },
}

ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.2,
    "light": 1.375,
    "moderate": 1.55,
    "active": 1.725,
    "very_active": 1.9,
}

CLIMATE_WATER_BONUS_ML = {
    "cool": 0,
    "moderate": 200,
    "warm": 400,
    "hot_humid": 650,
}

ACTIVITY_WATER_BONUS_ML = {
    "sedentary": 0,
    "light": 250,
    "moderate": 500,
    "active": 750,
    "very_active": 1000,
}


def compute_transformation_day(start_date: date, current_date: Optional[date] = None) -> int:
    ref = current_date or date.today()
    day = (ref - start_date).days + 1
    return max(1, min(365, day))


def calculate_bmi(height_cm: Optional[float], weight_kg: Optional[float]) -> Tuple[Optional[float], Optional[str], str]:
    disclaimer = (
        "BMI is a rough height-to-weight screening ratio only. It does not measure body fat, muscle mass, "
        "bone density, waist circumference, or overall metabolic health."
    )
    if not height_cm or not weight_kg or height_cm <= 0 or weight_kg <= 0:
        return None, None, disclaimer
    h_m = height_cm / 100.0
    bmi = round(weight_kg / (h_m * h_m), 1)
    if bmi < 18.5:
        cat = "Underweight"
    elif bmi < 25.0:
        cat = "Normal range (WHO)"
    elif bmi < 30.0:
        cat = "Overweight range (WHO)"
    else:
        cat = "Obese range (WHO)"
    return bmi, cat, disclaimer


def calculate_bmr_tdee(
    age: int,
    gender: str,
    height_cm: Optional[float],
    weight_kg: Optional[float],
    activity_level: str,
    fitness_goal: str,
    diet_preference: str = "vegetarian",
) -> Dict:
    """Calculate BMR using Mifflin-St Jeor equation, TDEE, and sensible goal macros."""
    if not height_cm or not weight_kg or height_cm <= 0 or weight_kg <= 0:
        return {
            "bmr": None,
            "tdee": None,
            "target_calories": None,
            "protein_g": None,
            "carbs_g": None,
            "fat_g": None,
            "fibre_g": 38.0 if gender == "male" else 25.0,
            "formula": "Mifflin-St Jeor (requires height and weight)",
        }

    base = 10 * weight_kg + 6.25 * height_cm - 5 * age
    if gender == "male":
        bmr = base + 5
    elif gender == "female":
        bmr = base - 161
    else:
        bmr = base - 78

    mult = ACTIVITY_MULTIPLIERS.get(activity_level, 1.55)
    tdee = bmr * mult

    min_safe = 1500.0 if gender == "male" else 1200.0
    if fitness_goal == "fat_loss":
        target_cal = max(min_safe, tdee - 450)
        protein_per_kg = 1.9
    elif fitness_goal == "muscle_gain":
        target_cal = tdee + 300
        protein_per_kg = 1.8
    elif fitness_goal == "recomposition":
        target_cal = max(min_safe, tdee - 100)
        protein_per_kg = 1.9
    elif fitness_goal == "endurance":
        target_cal = tdee + 200
        protein_per_kg = 1.5
    else:  # maintenance
        target_cal = tdee
        protein_per_kg = 1.5

    # Round cleanly
    bmr = round(bmr, 0)
    tdee = round(tdee, 0)
    target_cal = round(target_cal, 0)

    protein_g = round(max(56.0 if gender == "male" else 46.0, min(weight_kg * protein_per_kg, weight_kg * 2.2)), 0)
    fat_cal = target_cal * 0.25
    fat_g = round(fat_cal / 9.0, 0)
    remaining_cal = max(0.0, target_cal - (protein_g * 4.0) - (fat_g * 9.0))
    carbs_g = round(remaining_cal / 4.0, 0)
    fibre_g = round(max(25.0, (target_cal / 1000.0) * 14.0), 0)

    return {
        "bmr": bmr,
        "tdee": tdee,
        "target_calories": target_cal,
        "protein_g": protein_g,
        "carbs_g": carbs_g,
        "fat_g": fat_g,
        "fibre_g": fibre_g,
        "formula": "Mifflin-St Jeor Equation (estimated energy requirement — adjust based on 2–4 week weight trend)",
    }


def calculate_recommended_water_ml(
    weight_kg: Optional[float],
    activity_level: str,
    climate: str,
) -> float:
    """Flexible hydration estimate based on weight, activity, and climate."""
    base = (weight_kg * 33.0) if weight_kg and weight_kg > 0 else 2400.0
    bonus = ACTIVITY_WATER_BONUS_ML.get(activity_level, 350) + CLIMATE_WATER_BONUS_ML.get(climate, 300)
    # Clamp to a safe, realistic range (1800–5000 ml) — rounded to nearest 50 ml
    total = max(1800.0, min(5000.0, base + bonus))
    return round(total / 50.0) * 50.0


def get_nutrient_targets(
    age: int,
    gender: str,
    diet_preference: str,
    goal_calories: Optional[float],
    goal_protein_g: Optional[float],
    goal_carbs_g: Optional[float],
    goal_fat_g: Optional[float],
    goal_fibre_g: Optional[float],
) -> Dict[str, float]:
    is_female = gender == "female"
    targets: Dict[str, float] = {}
    for key in NUTRIENT_ORDER:
        meta = NUTRIENT_META[key]
        val = meta["dri_female_19_30"] if is_female else meta["dri_male_19_30"]
        if key == "iron" and not is_female and diet_preference in ("vegetarian", "vegan"):
            # ICMR-NIN accounts for lower non-heme iron absorption in plant-heavy Indian diets
            val = 19.0
        if key == "magnesium" and not is_female and age >= 31:
            val = 420.0
        if key == "magnesium" and is_female and age >= 31:
            val = 320.0
        if key == "vitamin_d" and age > 70:
            val = 20.0
        targets[key] = float(val)

    if goal_calories:
        targets["calories"] = float(goal_calories)
    if goal_protein_g:
        targets["protein"] = float(goal_protein_g)
    if goal_carbs_g:
        targets["carbs"] = float(goal_carbs_g)
    if goal_fat_g:
        targets["fat"] = float(goal_fat_g)
    if goal_fibre_g:
        targets["fibre"] = float(goal_fibre_g)
    return targets


def calculate_sleep_duration_hours(sleep_time: str, wake_time: str) -> float:
    """Compute sleep duration in hours from HH:MM strings, handling midnight wrap."""
    sh, sm = map(int, sleep_time.split(":"))
    wh, wm = map(int, wake_time.split(":"))
    start_min = sh * 60 + sm
    end_min = wh * 60 + wm
    if end_min <= start_min:
        end_min += 24 * 60
    duration_min = end_min - start_min
    return round(duration_min / 60.0, 2)


def calculate_streaks(completed_dates: List[date], ref_date: Optional[date] = None) -> Tuple[int, int]:
    """Return (current_streak, longest_streak). Never erases past history."""
    if not completed_dates:
        return 0, 0
    unique_sorted = sorted(set(completed_dates))
    today = ref_date or date.today()

    # Longest streak across entire recorded history
    longest = 1
    run = 1
    for i in range(1, len(unique_sorted)):
        if (unique_sorted[i] - unique_sorted[i - 1]).days == 1:
            run += 1
            if run > longest:
                longest = run
        else:
            run = 1

    # Current streak ending today or yesterday (supportive grace until today ends)
    date_set = set(unique_sorted)
    if today in date_set:
        cursor = today
    elif (today - timedelta(days=1)) in date_set:
        cursor = today - timedelta(days=1)
    else:
        return 0, longest

    current = 0
    while cursor in date_set:
        current += 1
        cursor -= timedelta(days=1)
    return current, longest


def convert_to_grams(food, quantity: float, serving_unit: str) -> Tuple[float, Optional[str]]:
    """Convert quantity in grams/ml/pieces/bowls to grams equivalent. Returns (grams, warning_if_any)."""
    unit = serving_unit.lower()
    if unit == "grams":
        return float(quantity), None
    if unit == "ml":
        factor = food.grams_per_ml if food.grams_per_ml else 1.0
        return float(quantity) * factor, None if food.grams_per_ml else "Density assumed as 1 g/ml (estimated)."
    if unit == "pieces":
        if food.grams_per_piece:
            return float(quantity) * food.grams_per_piece, None
        return float(quantity) * 50.0, f"Piece weight not specified for {food.name}; assumed 50g/piece (estimate)."
    if unit == "bowls":
        if food.grams_per_bowl:
            return float(quantity) * food.grams_per_bowl, None
        return float(quantity) * 150.0, f"Bowl weight not specified for {food.name}; assumed 150g/bowl (estimate)."
    return float(quantity), f"Unknown unit '{serving_unit}'; treated as grams (estimate)."

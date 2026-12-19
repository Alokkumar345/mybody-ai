import io
import os
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from fastapi.testclient import TestClient

# Use isolated temp DB for tests so dev data is never polluted
_tmp_dir = tempfile.mkdtemp(prefix="mybody_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp_dir, 'test.db').replace(os.sep, '/')}"
os.environ["UPLOADS_DIR"] = os.path.join(_tmp_dir, "uploads")
os.environ["AI_PROVIDER"] = "none"

from app.main import app  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.seed_data import seed_global_data  # noqa: E402


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_global_data(db)
    db.close()
    with TestClient(app) as c:
        yield c


def _register_and_headers(client: TestClient, email: str = "arjun@example.com"):
    resp = client.post(
        "/api/auth/register",
        json={"email": email, "full_name": "Arjun Verma", "password": "StrongPassword123!"},
    )
    if resp.status_code == 409:
        resp = client.post("/api/auth/login", json={"email": email, "password": "StrongPassword123!"})
    assert resp.status_code in (200, 201), resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_root(client):
    r = client.get("/")
    assert r.status_code == 200
    assert r.json()["docs"] == "/docs"
    assert r.json()["health"] == "/api/health"


def test_auth_and_profile_calculations(client):
    headers = _register_and_headers(client, "user_profile@example.com")

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "user_profile@example.com"

    # Update profile for 21yo male, 175cm, 72kg, recomposition
    upd = client.put(
        "/api/profile",
        headers=headers,
        json={
            "age": 21,
            "gender": "male",
            "height_cm": 175,
            "weight_kg": 72,
            "target_weight_kg": 68,
            "fitness_goal": "recomposition",
            "diet_preference": "vegetarian",
            "activity_level": "moderate",
            "food_budget_monthly_inr": 6000,
            "workout_experience": "beginner",
            "climate": "warm",
            "bedtime_target": "23:00",
            "wake_time_target": "07:00",
        },
    )
    assert upd.status_code == 200, upd.text
    data = upd.json()
    assert data["bmi"] == 23.5
    assert "does not measure body fat" in data["bmi_disclaimer"]
    assert data["bmr"] is not None and data["tdee"] is not None
    assert data["daily_calories"] > 1500
    assert data["daily_protein_g"] >= 100


def test_food_search_calculations_and_duplicate_protection(client):
    headers = _register_and_headers(client, "user_food@example.com")
    client.put(
        "/api/profile",
        headers=headers,
        json={
            "age": 21, "gender": "male", "height_cm": 175, "weight_kg": 70,
            "fitness_goal": "muscle_gain", "diet_preference": "eggetarian",
            "activity_level": "moderate", "workout_experience": "beginner",
            "climate": "moderate", "bedtime_target": "23:00", "wake_time_target": "07:00",
        },
    )

    search = client.get("/api/foods/search?q=chapati", headers=headers)
    assert search.status_code == 200
    chapati = search.json()[0]
    assert "Chapati" in chapati["name"]

    today = date.today().isoformat()
    # Log 2 chapatis (2 * 40g = 80g)
    log_resp = client.post(
        "/api/foods/logs",
        headers=headers,
        json={
            "food_id": chapati["id"],
            "log_date": today,
            "meal_type": "lunch",
            "quantity": 2,
            "serving_unit": "pieces",
        },
    )
    assert log_resp.status_code == 201, log_resp.text
    logged = log_resp.json()
    assert logged["grams_equivalent"] == 80.0
    assert logged["nutrients"]["calories"] == pytest.approx(297 * 0.8, rel=0.01)

    # Attempt identical duplicate — must return 409 to prevent double counting
    dup = client.post(
        "/api/foods/logs",
        headers=headers,
        json={
            "food_id": chapati["id"],
            "log_date": today,
            "meal_type": "lunch",
            "quantity": 2,
            "serving_unit": "pieces",
        },
    )
    assert dup.status_code == 409

    # Add Paneer 100g
    paneer = client.get("/api/foods/search?q=paneer", headers=headers).json()[0]
    p_resp = client.post(
        "/api/foods/logs",
        headers=headers,
        json={
            "food_id": paneer["id"],
            "log_date": today,
            "meal_type": "lunch",
            "quantity": 100,
            "serving_unit": "grams",
        },
    )
    assert p_resp.status_code == 201

    # Add custom food with missing micronutrients — verify missing stays None, never invented
    custom = client.post(
        "/api/foods/custom",
        headers=headers,
        json={
            "name": "Homemade Besan Laddu",
            "category": "Custom",
            "default_serving_unit": "pieces",
            "grams_per_piece": 40,
            "nutrients_per_100g": {"calories": 450, "protein": 10, "carbs": 55, "fat": 20},
        },
    )
    assert custom.status_code == 201
    assert custom.json()["data_status"] == "partial"
    assert custom.json()["missing_nutrients_count"] > 0

    # Check daily nutrition endpoint
    daily = client.get(f"/api/foods/daily?log_date={today}", headers=headers)
    assert daily.status_code == 200
    d = daily.json()
    assert len(d["nutrients"]) == 17
    assert d["totals"]["calories"] == pytest.approx(297 * 0.8 + 265, rel=0.01)
    assert d["has_demo_seed_foods"] is True

    # Edit & delete log
    upd = client.put(f"/api/foods/logs/{logged['id']}", headers=headers, json={"quantity": 3})
    assert upd.status_code == 200
    assert upd.json()["grams_equivalent"] == 120.0
    dele = client.delete(f"/api/foods/logs/{logged['id']}", headers=headers)
    assert dele.status_code == 204


def test_water_workout_sleep_habits_transformation_assistant_export(client):
    headers = _register_and_headers(client, "user_full@example.com")
    today = date.today().isoformat()
    yesterday = (date.today() - timedelta(days=1)).isoformat()

    # Water
    w = client.post("/api/water/logs", headers=headers, json={"log_date": today, "amount_ml": 500})
    assert w.status_code == 201
    ws = client.get(f"/api/water/daily?log_date={today}", headers=headers).json()
    assert ws["total_ml"] == 500

    # Workout
    wo = client.post(
        "/api/workouts/logs",
        headers=headers,
        json={
            "exercise_name": "Push-ups",
            "workout_date": today,
            "plan_type": "home",
            "sets": 3,
            "reps": 15,
            "weight_kg": 0,
        },
    )
    assert wo.status_code == 201
    an = client.get("/api/workouts/analytics?exercise_name=Push-ups", headers=headers)
    assert an.status_code == 200
    assert "Push-ups" in an.json()["tracked_exercises"]

    # Sleep overnight wrap (23:30 -> 07:00 = 7.5 hrs)
    sl = client.post(
        "/api/sleep/logs",
        headers=headers,
        json={"log_date": today, "sleep_time": "23:30", "wake_time": "07:00", "quality_rating": 4},
    )
    assert sl.status_code == 201
    assert sl.json()["duration_hours"] == 7.5

    # Habits & supportive non-destructive streaks
    habits = client.get("/api/habits", headers=headers).json()
    assert len(habits) >= 8
    h_id = habits[0]["id"]
    day_minus_3 = (date.today() - timedelta(days=3)).isoformat()
    day_minus_2 = (date.today() - timedelta(days=2)).isoformat()
    client.post(f"/api/habits/{h_id}/toggle", headers=headers, json={"log_date": day_minus_3, "completed": True})
    t_past = client.post(f"/api/habits/{h_id}/toggle", headers=headers, json={"log_date": day_minus_2, "completed": True})
    assert t_past.json()["longest_streak"] == 2
    # Miss yesterday (relapse/gap) -> past streak history stays 2, current resets cleanly
    t_miss = client.post(f"/api/habits/{h_id}/toggle", headers=headers, json={"log_date": yesterday, "completed": False})
    assert t_miss.json()["current_streak"] == 0
    assert t_miss.json()["longest_streak"] == 2
    # Today completed -> starts new streak of 1 while preserving longest streak of 2
    t_today = client.post(f"/api/habits/{h_id}/toggle", headers=headers, json={"log_date": today, "completed": True})
    assert t_today.json()["current_streak"] == 1
    assert t_today.json()["longest_streak"] == 2

    # Body measurements & photo upload
    bm = client.post(
        "/api/transformation/measurements",
        headers=headers,
        json={"log_date": today, "weight_kg": 71.5, "waist_cm": 82.0, "chest_cm": 96.0},
    )
    assert bm.status_code == 201
    # Minimal valid PNG bytes
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82"
    ph = client.post(
        "/api/transformation/photos",
        headers=headers,
        data={"log_date": today, "pose": "front", "milestone_day": "1"},
        files={"file": ("progress.png", io.BytesIO(png_bytes), "image/png")},
    )
    assert ph.status_code == 201, ph.text
    photo_id = ph.json()["id"]
    img_resp = client.get(f"/api/transformation/photos/{photo_id}/file", headers=headers)
    assert img_resp.status_code == 200
    assert img_resp.headers["content-type"] == "image/png"

    # Dashboard
    dash = client.get(f"/api/dashboard?ref_date={today}", headers=headers)
    assert dash.status_code == 200
    dj = dash.json()
    assert dj["water"]["consumed_ml"] == 500
    assert dj["sleep"]["duration_hours"] == 7.5
    assert dj["workout"]["completed_today"] is True

    # AI assistant (uses real stored data, never fabricates)
    ai = client.post("/api/assistant/chat", headers=headers, json={"message": "Am I sleeping enough?"})
    assert ai.status_code == 200
    assert "7.5" in ai.json()["content"]

    # Reminders
    rem = client.get("/api/reminders", headers=headers)
    assert rem.status_code == 200
    assert len(rem.json()) >= 8

    # Backup export
    exp = client.get("/api/export/backup", headers=headers)
    assert exp.status_code == 200
    assert exp.json()["app"] == "MyBody AI"
    assert len(exp.json()["water_logs"]) == 1


def test_debug_regression_fixes(client):
    headers = _register_and_headers(client, "user_regress@example.com")
    today = date.today().isoformat()
    yesterday = (date.today() - timedelta(days=1)).isoformat()

    # 1. Multi-token plural search: "boiled eggs" matches "Boiled Egg (Whole)"
    search = client.get("/api/foods/search?q=boiled%20eggs", headers=headers)
    assert search.status_code == 200
    assert any("Boiled Egg" in f["name"] for f in search.json())

    # 2. Deleting all reminders does NOT respawn them on GET /api/reminders
    rems = client.get("/api/reminders", headers=headers).json()
    assert len(rems) >= 8
    for r in rems:
        d = client.delete(f"/api/reminders/{r['id']}", headers=headers)
        assert d.status_code == 204
    after = client.get("/api/reminders", headers=headers).json()
    assert after == []

    # 3. Fake non-image bytes claiming image/png are rejected by magic-byte check
    bad_ph = client.post(
        "/api/transformation/photos",
        headers=headers,
        data={"log_date": today, "pose": "front", "milestone_day": "1"},
        files={"file": ("fake.png", io.BytesIO(b"not-a-real-image"), "image/png")},
    )
    assert bad_ph.status_code == 400

    # 4. Out-of-range milestone day rejected
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82"
    bad_day = client.post(
        "/api/transformation/photos",
        headers=headers,
        data={"log_date": today, "pose": "front", "milestone_day": "999"},
        files={"file": ("ok.png", io.BytesIO(png_bytes), "image/png")},
    )
    assert bad_day.status_code == 400

    # 5. Deleting latest measurement re-syncs profile.weight_kg to previous latest
    m1 = client.post("/api/transformation/measurements", headers=headers, json={"log_date": yesterday, "weight_kg": 74.0})
    m2 = client.post("/api/transformation/measurements", headers=headers, json={"log_date": today, "weight_kg": 73.0})
    assert m1.status_code == 201 and m2.status_code == 201
    assert client.get("/api/profile", headers=headers).json()["weight_kg"] == 73.0
    client.delete(f"/api/transformation/measurements/{m2.json()['id']}", headers=headers)
    assert client.get("/api/profile", headers=headers).json()["weight_kg"] == 74.0

    # 6. AI assistant default overview works cleanly without nested quote f-string bug
    ai = client.post("/api/assistant/chat", headers=headers, json={"message": "hello"})
    assert ai.status_code == 200
    assert "Day" in ai.json()["content"]

    # 7. Malformed non-numeric JWT sub returns 401 (not 500)
    from jose import jwt
    from app.config import Settings, get_settings
    s = get_settings()
    bad_tok = jwt.encode({"sub": "not-an-int"}, s.SECRET_KEY, algorithm=s.ALGORITHM)
    r_bad = client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad_tok}"})
    assert r_bad.status_code == 401

    # 8. CORS origins strip trailing slashes cleanly
    cfg = Settings(CORS_ORIGINS="https://mybody-ai.vercel.app/, http://localhost:5173/ ")
    assert cfg.cors_origins_list == ["https://mybody-ai.vercel.app", "http://localhost:5173"]



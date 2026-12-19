# MyBody AI — 365-Day Personal Health & Body Transformation App

**MyBody AI** is a full-stack personal health, nutrition, fitness, sleep, habit, and physique transformation web application built with **React + TypeScript + Tailwind CSS + Recharts** on the frontend and **Python + FastAPI + SQLAlchemy + Pydantic** on the backend.

It uses **SQLite** for local development and is designed with PostgreSQL-compatible SQLAlchemy models for production deployment.

---

## Key Features

- **Dashboard**: Today's date, transformation day (Day 1–365), current vs. target weight, estimated calories & macros (protein, carbs, fat, fibre), water intake, sleep duration, workout status, habit streaks, and 7-day progress chart.
- **Personal Profile & Calculators**: Age, gender, height, weight, target weight, fitness goal, diet preference, activity level, monthly food budget (INR), workout experience, climate, bedtime/wake targets, BMI *(with non-diagnostic screening disclaimer)*, and Mifflin-St Jeor BMR/TDEE macro estimates.
- **Food Diary (Indian Foods Prioritized)**: Search 30+ pre-seeded Indian reference foods (chapati, paneer, dal, milk, eggs, banana, rice, oats, soya chunks, chana, rajma, poha, idli, palak, etc.), log by **grams, ml, pieces, or bowls**, split across breakfast/lunch/dinner/snacks, edit/delete entries, create custom foods, automatic **duplicate/double-counting prevention**, and clear labels for reference estimates and missing micronutrients *(never fabricated)*.
- **Nutrition Analysis (17 Nutrients)**: Tracks Calories, Protein, Carbohydrates, Fat, Fibre, Vitamin A, Vitamin B12, Vitamin C, Vitamin D, Vitamin E, Vitamin K, Calcium, Iron *(adjusted for vegetarian bioavailability)*, Magnesium, Zinc, Folate, and Potassium — with reference targets, consumed/remaining amounts, food sources, completeness badges, and **Upper Limit (UL)** safety warnings. No automatic supplement recommendations.
- **Water Tracker**: Quick-add `+150 ml`, `+250 ml`, `+500 ml`, or custom quantity, 7-day history chart, and flexible goal adjusted by weight, activity level, and climate.
- **Workout Tracker**: Starter gym & home plans, push-ups/squats/pull-ups/dumbbells/planks/running/walking library, sets/reps/weight/duration/distance logging, weekly consistency chart, and strength/rep progression charts.
- **Sleep Tracker**: Bedtime & wake-up time with automatic midnight-wrapping duration calculation, quality rating (1–5), weekly bar chart against target, and bedtime consistency schedule.
- **Habit & Streak Tracker**: 8 built-in habits (*workout consistency, healthy eating, drinking water, sleep routine, daily study, pornography-free day, screen-time control, personal development*) plus custom habits. Weekly & monthly calendars, completion percentages, current & longest streaks — **non-destructive & supportive** (missed days/resets never erase historical completions).
- **Body Transformation Tracker**: Weight, waist, chest, arm, and shoulder measurements, trend charts, **private authenticated progress photo uploads** (JPEG/PNG/WebP), and **Day 1 / 30 / 60 / 90 / 180 / 365** milestone comparisons.
- **AI Personal Health Assistant**: Grounded strictly in your real recorded database entries. Never invents unrecorded data, never diagnoses diseases or prescribes medicines. Works out-of-the-box with built-in data analytics (`AI_PROVIDER=none`) and supports optional OpenAI or Gemini API keys via environment variables.
- **Notifications & Reminders**: Configurable reminders (morning hydration, breakfast, lunch, evening workout, post-workout nutrition, dinner, habits, sleep) using browser Notifications (with in-app fallback toast).
- **PWA & Dark/Light Mode**: Installable Progressive Web App manifest + service worker, modern dark theme with green accents, optional light mode, desktop sidebar & mobile bottom navigation.
- **Data Privacy & Backup Export**: Bcrypt password hashing, JWT authentication, private photo storage outside public static dirs, and one-click full JSON backup export.

---

## Project Structure

```text
MyBody AI/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app entry point
│   │   ├── config.py            # Environment settings
│   │   ├── database.py          # SQLAlchemy engine (SQLite / PostgreSQL)
│   │   ├── models.py            # Relational database schema
│   │   ├── schemas.py           # Pydantic v2 schemas
│   │   ├── auth.py              # Bcrypt + JWT authentication
│   │   ├── calculations.py      # BMI, Mifflin-St Jeor, DRIs, streaks, unit conversion
│   │   ├── seed_data.py         # Reference Indian foods, exercises, habits, reminders
│   │   ├── ai_assistant.py      # Grounded AI coach (local + optional OpenAI/Gemini)
│   │   └── routers/             # REST API endpoints for every module
│   ├── tests/
│   │   └── test_api.py          # Pytest integration suite
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/                  # manifest.json, sw.js, icon.svg
│   ├── src/
│   │   ├── components/          # Layout & reusable UI primitives
│   │   ├── context/             # AuthContext & ThemeContext
│   │   ├── lib/                 # API client, notifications, utilities
│   │   ├── pages/               # All 11 application pages + Auth page
│   │   └── types/               # TypeScript interfaces
│   ├── package.json
│   └── .env.example
├── .env.example
└── README.md
```

---

## Local Setup & Running

### Prerequisites
- Python 3.11+ (tested on Python 3.13)
- Node.js 18+ & npm

### 1. Environment Variables
Copy `.env.example` to `backend/.env` (and set a strong `SECRET_KEY`):

```powershell
Copy-Item .env.example backend\.env
```

Optional: to enable an external LLM for the AI Health Assistant, set `AI_PROVIDER=openai` (with `OPENAI_API_KEY`) or `AI_PROVIDER=gemini` (with `GEMINI_API_KEY`) in `backend/.env`. **Never commit `.env` files or expose API keys.**

### 2. Backend Setup (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API base URL: `http://localhost:8000/api`
- Interactive OpenAPI docs: `http://localhost:8000/docs`
- SQLite database (`mybody_ai.db`) and reference Indian food seeds are created automatically on first startup.

### 3. Frontend Setup (React + Vite)

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests to `http://127.0.0.1:8000`.

---

## Running Tests & Production Build

### Backend API & Database Tests
```powershell
backend\.venv\Scripts\pytest.exe -v backend\tests\test_api.py
```

### Frontend Type Check & Production Build
```powershell
npm --prefix frontend run build
```

---

## Deployment & PostgreSQL Production Notes

- **Deployed Backend API (Render):** `https://mybody-ai1.onrender.com/api` (health check: `https://mybody-ai1.onrender.com/api/health`, docs: `https://mybody-ai1.onrender.com/docs`)

To run with PostgreSQL instead of SQLite:
1. Set `DATABASE_URL=postgresql://user:password@host:5432/mybody_ai` in your environment.
2. Set a cryptographically strong `SECRET_KEY`.
3. Update `CORS_ORIGINS` to your deployed frontend domain.
4. Serve the built frontend (`frontend/dist`) behind HTTPS so browser notifications and PWA service workers work reliably.

---

## Data Transparency & Safety Disclaimers

- Pre-seeded Indian foods are marked **Ref Est.** (`is_demo_seed=True`) and represent approximate values inspired by **IFCT 2017** and **USDA FoodData Central**. Actual home-cooked nutrition varies with ingredients, cooking oil, and portion sizes.
- Missing micronutrients are stored as `NULL` and flagged as **Incomplete Data** — they are never fabricated.
- BMI is displayed strictly as a general screening ratio with an explicit disclaimer.
- MyBody AI does not diagnose medical conditions, prescribe medication, or automatically recommend supplements. Consult a qualified doctor or registered dietitian for personalized medical advice or blood-test-guided supplementation.

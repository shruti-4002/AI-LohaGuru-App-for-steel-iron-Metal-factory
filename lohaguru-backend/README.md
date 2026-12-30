# LohaGuru Backend

AI-powered metal foundry management SaaS backend built with **Django**, **Django REST Framework**, **PostgreSQL**, **Gemini Interactions API**, **ReportLab**, **OpenPyXL**, and **Twilio WhatsApp Sandbox**.

## Features

- **Multi-Tenant Factory Isolation (JWT)**: Every user belongs to a `Factory` and all querysets are strictly scoped to `request.user.factory`.
- **One-Click Demo Mode**: `POST /api/auth/demo/` auto-seeds **Demo Steel Foundry** (12 heats across the last 7 days + 3 WhatsApp logs) and returns a 24-hour JWT.
- **Automated Spectrometer Evaluation**: Evaluates `carbon_pct`, `silicon_pct`, `manganese_pct`, `sulphur_pct`, and `phosphorus_pct` against `SG Iron 400/15`, `SG Iron 500/7`, and `Mild Steel Grade A` specs (`PASS` vs `NEEDS_ADDITION`).
- **AI ChargeMix Optimizer & Copilot**: Uses `google-genai` Interactions API (`gemini-3.5-flash-lite`) with structured JSON output and deterministic Python fallbacks if `GEMINI_API_KEY` is omitted.
- **Excel / CSV Bulk Import & Template**: Parses `.xlsx` via `openpyxl` and `.csv` via Python's `csv` module (no `pandas`), skipping duplicate `heat_id`s.
- **Executive Summary PDF & WhatsApp Reports**: Single-source-of-truth `build_summary_data()` powers both ReportLab PDFs (`/api/summary/pdf/`) and Twilio WhatsApp summaries (`/api/whatsapp/send-summary/`) with graceful `MOCKED` dry-run mode.
- **OpenAPI / Swagger Docs**: Available at `/api/docs/`.

---

## Local Setup (PostgreSQL)

1. **Create a virtual environment & install dependencies**
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   # macOS / Linux:
   source .venv/bin/activate

   pip install -r requirements.txt
   ```

2. **Create `.env` from `.env.example`**
   ```bash
   cp .env.example .env
   ```
   Configure PostgreSQL via `DATABASE_URL` or `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`.
   *(For quick local testing without PostgreSQL installed, you may set `USE_SQLITE=True` in `.env`.)*

3. **Run migrations & seed demo data**
   ```bash
   python manage.py makemigrations
   python manage.py migrate
   python manage.py seed_demo_data
   ```

4. **Start the development server**
   ```bash
   python manage.py runserver
   ```
   - Health check: `http://127.0.0.1:8000/api/health/`
   - Swagger Docs: `http://127.0.0.1:8000/api/docs/`

5. **Run the test suite**
   ```bash
   python manage.py test
   ```

---

## Deploying to Render

1. Create a **PostgreSQL** database on Render and copy its **Internal Database URL**.
2. Create a **Web Service** pointing to this repository:
   - **Build Command**: `pip install -r requirements.txt && python manage.py migrate && python manage.py seed_demo_data`
   - **Start Command**: `gunicorn lohaguru.wsgi:application --bind 0.0.0.0:$PORT`
3. Set these **Environment Variables** in Render:
   - `SECRET_KEY`: long random string
   - `DEBUG`: `False`
   - `ALLOWED_HOSTS`: `your-app.onrender.com`
   - `DATABASE_URL`: `<Render Internal Database URL>`
   - `CORS_ALLOWED_ORIGINS`: `https://your-frontend.vercel.app,http://localhost:5173`
   - `GEMINI_API_KEY`: your Google AI Studio key *(optional — deterministic fallback works without it)*
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite`
   - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `TWILIO_SANDBOX_NUMBER`, `TWILIO_SANDBOX_JOIN_CODE` *(optional — logs in `MOCKED` mode if blank)*

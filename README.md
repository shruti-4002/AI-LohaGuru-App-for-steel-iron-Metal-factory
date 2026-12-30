> **Live Demo:** [https://lohaguru.vercel.app](https://lohaguru.vercel.app)  
> **Backend API Health:** [https://ai-lohaguru-app-for-steel-iron-metal.onrender.com/api/health/](https://ai-lohaguru-app-for-steel-iron-metal.onrender.com/api/health/)

# LohaGuru — AI-Powered Foundry & Melt Shop Management Platform

LohaGuru is a full-stack industrial operations app built for induction-furnace melt shops and foundry supervisors. It turns raw spectrometer readings into grade compliance checks, transparent alloy trim-addition calculations, executive shift PDFs, click-to-chat WhatsApp summaries, and a factory-scoped AI assistant.

![Stack](https://img.shields.io/badge/Backend-Django%20REST%20%2B%20PostgreSQL-0F172A?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite%20%2B%20Tailwind%20v4-2563EB?style=flat-square)
![AI](https://img.shields.io/badge/AI-Gemini%203.5%20Flash--Lite-10B981?style=flat-square)
![Timezone](https://img.shields.io/badge/Timezone-Asia%2FKolkata%20(IST)-64748B?style=flat-square)

---

## Key Features

- **Live Foundry Dashboard:** Tracks `Heats Today`, all-time pass rate (`all time (8/12)` clearly distinguished from shift scope), **tonnage-weighted average energy intensity (kWh/Ton)**, actual-vs-target chemistry bar charts, and a 7-day energy trend.
- **Metallurgical Mass-Balance Engine:** Computes alloy additions using both **reagent purity and recovery/efficiency factors** plus a configurable safety margin, rendered inside a collapsible **"How was this calculated?"** breakdown in the Heat Detail Drawer.
- **AI Mix Guidance & Grounded Chatbot:** Uses **Google Gemini (`gemini-3.5-flash-lite`)** to generate plain-English trim recommendations and answer questions scoped to the logged-in foundry's heat records, complete with a **64px animated floating robot launcher (`Ask AI`)** and honest source badges (`Live Gemini` vs `Rule-based fallback` / `DB Fallback`).
- **Excel / CSV Bulk Upload:** Supports downloadable spectrometer templates (`.xlsx` / `.csv`) with safe duplicate Heat ID skipping.
- **Executive Summary PDF:** Exports formatted reports for `Today`, `Last 7 Days`, and `All Heats`.
- **Zero-Expiry WhatsApp Alerts (`wa.me`) + Optional Twilio:**
  - Includes a permanent **`Open in WhatsApp`** (`https://wa.me/?text=...`) click-to-chat shortcut and **`Copy Summary`** button that never expire and require no API credentials.
  - Supports Twilio WhatsApp Sandbox when configured; dry-run logs are honestly labeled **`Mocked (Dry-run)` / `Drafted`**.
- **IST-Aware Audit Trail:** Runs with `TIME_ZONE = "Asia/Kolkata"` (`USE_TZ = True`) and displays formatted timestamps (`%d %b %Y, %I:%M %p IST`) across tables and drawers.

---

## Transparent Metallurgy Math

Rather than hiding black-box numbers, LohaGuru applies an explicit, configurable mass-balance formula inside `foundry/constants.py` and `foundry/services.py`:

$$\text{Dosage (kg)} = \frac{\text{Melt Weight (kg)} \times \frac{\text{Target Aim \%} - \text{Actual \%}}{100}}{\text{Reagent Purity} \times \text{Recovery / Utilization Factor}}$$

### Worked Example — `HT-112` (`SG Iron 400/15`, 3.4 T / 3,400 kg, Actual Carbon `3.24%`)

| Parameter | Value | Calculation |
| :--- | :--- | :--- |
| **Min spec (`3.50% C`)** | `0.26%` deficit (`8.84 kg` pure C) | `8.84 / (0.98 × 0.90)` = **`10.02 kg` CPC 98%** |
| **Aim target (`3.55% C`, `+0.05%` safety margin)** | `0.31%` deficit (`10.54 kg` pure C) | `10.54 / (0.98 × 0.90)` = **`11.95 kg` CPC 98%** |
| **Estimated cost (reference rate)** | `₹92.00 / kg` *(marked as estimated)* | `11.95 × 92` = **`₹1,099.40`** |

- **Impurity status semantics:** High impurity heats (such as excess Sulphur in `HT-107`, requiring kinetically limited `CaC₂` desulphurization with `0.35` configurable utilization factor) are flagged **`Needs correction`** rather than `Needs addition`.
- **Reagent transparency:** `CPC 98%` (purity `0.98`, typical induction-furnace recovery `0.90`), `FeSi 72%` (purity `0.72` with configurable late-trim recovery factor), and `CaC₂` (estimated plant-calibrated kinetic utilization default `0.35`).
- **Modeling note:** The app uses a linear bath-weight approximation (`~0.4–0.5 kg` difference compared to closed-form mass balance adding the ~12 kg reagent into the 3,400 kg melt). Reference `₹/kg` rates are estimates, not live vendor quotes.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python, Django, Django REST Framework, Gunicorn, `python-dotenv`, `google-genai` (`gemini-3.5-flash-lite`) |
| **Database** | PostgreSQL (Neon cloud via `DATABASE_URL` with `USE_SQLITE=False`; optional local SQLite quick-start) |
| **Frontend** | React, Vite, Tailwind CSS v4, custom 3D UI clipart & animated floating robot launcher |
| **Reporting & Alerts** | Excel/CSV parser (`.xlsx` / `.csv`), PDF export, `wa.me` WhatsApp click-to-chat, optional Twilio Sandbox |
| **Deployment** | Render (Backend API), Vercel (Frontend SPA), Neon (PostgreSQL) |

---

## Project Structure


| Endpoint / Command | Purpose |
| :--- | :--- |
| `GET /api/health/` | Reports active DB engine (`postgresql` / `sqlite`), live Gemini ping status, and WhatsApp mode (`wa_me_dry_run` / `twilio`) without exposing secrets |
| `GET /api/dashboard/stats/` | Returns shift/all-time KPIs, `whatsapp_mode`, `sent_count`, and `mocked_count` |
| `python manage.py check_integrations` | CLI diagnostic check for PostgreSQL, Gemini API (`gemini-3.5-flash-lite`), and WhatsApp mode |
| `python manage.py seed_demo_data` | Seeds **`Demo Steel Foundry`** (`demo@lohaguru.in`) with 12 heats (`8 PASS`, `4 flagged`) and 3 logs |

---

## Local Setup

### 1. Backend (`lohaguru-backend`)



Run migrations, seed demo data, verify integrations, and start the server:

```bash
python manage.py migrate
python manage.py seed_demo_data
python manage.py check_integrations
python manage.py runserver
```

### 2. Frontend (`lohaguru-frontend`)

```bash
cd lohaguru-frontend
npm install
npm run dev



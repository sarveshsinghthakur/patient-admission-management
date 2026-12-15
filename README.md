# Ward Register · Patient Admission Management

A full-stack patient admission management app for hospital staff: add patients, view the register, filter by ward / department / doctor, search by name, edit records, mark patients as discharged, and delete with confirmation — on a clean, responsive interface that works on mobile, tablet and desktop.

**Live link:** https://patient-admission-management-fawn.vercel.app

**Repository:** https://github.com/sarveshsinghthakur/patient-admission-management

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 (Vite) |
| Backend | Python 3 · FastAPI · SQLAlchemy |
| Database | SQLite locally · PostgreSQL (Neon) in production — data survives restarts |
| Hosting | Vercel (single project: FastAPI serves `/api/*` and the built React client) |
| Validation | Same rules enforced in the frontend (`client/src/validation.js`) and the backend (`validation.py`) |

No login or signup is required. No secrets are stored in the repository — the database URL is a Vercel environment variable.

## Features

- **Add patient** — modal form with per-field validation
- **View register** — sortable-by-date table with status badges; card layout on small screens
- **Filter** — by Ward, Department and Doctor (combined with search)
- **Search** — by patient name, debounced
- **Edit** — full form prefilled, same validation
- **Discharge** — one click moves a patient to `Discharged`
- **Delete** — confirmation dialog before anything is removed
- **Stats tray** — live counts of total / admitted / discharged

### Validation rules (frontend + backend)

- Name: required, letters only
- Age: required, whole number 0–120
- Gender / Ward / Department / Doctor: required, must come from the server-provided list
- Admission date: required, valid `YYYY-MM-DD`, not in the future (evaluated in IST)
- Status: `Admitted` or `Discharged`

The backend rejects any wrong payload with **HTTP 400** and a clear per-field message:

```json
{
  "detail": "Validation failed.",
  "errors": {
    "name": "Name must contain letters only.",
    "age": "Age must be a whole number between 0 and 120."
  }
}
```

## Run locally

### 1. Backend (FastAPI + SQLite)

```bash
python -m pip install -r requirements.txt
python seed.py            # optional: 8 sample patients
uvicorn app:app --reload  # http://127.0.0.1:8000
```

With no `DATABASE_URL` set, the backend uses a local `./patients.db` SQLite file.

### 2. Frontend (React + Vite)

```bash
cd client
npm install
npm run dev               # http://localhost:5173, proxies /api to :8000
```

### 3. Tests

```bash
python -m pip install -r requirements-dev.txt
python -m pytest
```

22 tests cover the validation rules and the full API (CRUD, filters, search, rejection of wrong data).

## Production (Vercel)

- `vercel.json` sets `buildCommand: cd client && npm install && npm run build`
- Root `app.py` exposes `/api/*` and serves the built client from `client/dist` (promoted to the CDN)
- `DATABASE_URL` (PostgreSQL) is set only as a Vercel environment variable — never committed

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/patients` | List (`?ward=&department=&doctor=&status=&search=`) |
| GET | `/api/patients/stats` | Counts |
| POST | `/api/patients` | Create |
| PUT | `/api/patients/{id}` | Update |
| PATCH | `/api/patients/{id}/discharge` | Mark discharged |
| DELETE | `/api/patients/{id}` | Delete |
| GET | `/api/options` | Select option lists |
| GET | `/api/health` | Health check |

## Screenshots

### Desktop — register with live stats and filters

![Desktop register view](screenshots/desktop-register.png)

### Add patient — frontend validation catches bad input before the server does

![Add patient form with validation errors](screenshots/desktop-add-form.png)

### Mobile — cards layout below 80rem, every row restates its labels

![Mobile card layout](screenshots/mobile-register.png)

### Tablet — delete confirmation dialog

![Delete confirmation dialog on tablet](screenshots/tablet-delete-confirm.png)

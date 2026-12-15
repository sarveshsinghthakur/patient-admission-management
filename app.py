"""Ward Register: Patient Admission Management API.

FastAPI application that Vercel runs as a Python function. All API routes live
under /api/*; every other request falls through to the built React client
(client/dist), which Vercel promotes to its CDN.
"""
import logging
import os
from datetime import date

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.exc import SQLAlchemyError

from db import engine, init_db, patients
from validation import DEPARTMENTS, DOCTORS, GENDERS, STATUSES, WARDS, validate_patient

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ward-register")

app = FastAPI(title="Ward Register API", version="1.0.0")

_db_ready = False


def _ensure_db() -> None:
    """Create the schema once per process; the first request pays for it."""
    global _db_ready
    if not _db_ready:
        init_db()
        _db_ready = True


def _to_patient(row) -> dict:
    admission = row["admission_date"]
    return {
        "id": row["id"],
        "name": row["name"],
        "age": row["age"],
        "gender": row["gender"],
        "ward": row["ward"],
        "department": row["department"],
        "doctor": row["doctor"],
        "admission_date": admission.isoformat() if isinstance(admission, date) else str(admission),
        "status": row["status"],
    }


def _validation_error(errors: dict) -> JSONResponse:
    return JSONResponse(
        status_code=400,
        content={"detail": "Validation failed.", "errors": errors},
    )


async def _read_json(request: Request):
    try:
        return await request.json()
    except Exception:
        return None


def _clean_values(body: dict) -> dict:
    """Normalise a payload that already passed validation."""
    return {
        "name": body["name"].strip(),
        "age": int(str(body["age"]).strip()),
        "gender": body["gender"].strip(),
        "ward": body["ward"].strip(),
        "department": body["department"].strip(),
        "doctor": body["doctor"].strip(),
        "admission_date": date.fromisoformat(str(body["admission_date"]).strip()),
        "status": body.get("status") or "Admitted",
    }


# --------------------------------------------------------------------------
# Options (single source of truth for the frontend's selects and validation)
# --------------------------------------------------------------------------
@app.get("/api/options")
def get_options():
    return {
        "genders": GENDERS,
        "wards": WARDS,
        "departments": DEPARTMENTS,
        "doctors": DOCTORS,
        "statuses": STATUSES,
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


# --------------------------------------------------------------------------
# Patients
# --------------------------------------------------------------------------
@app.get("/api/patients")
def list_patients(
    ward: str | None = None,
    department: str | None = None,
    doctor: str | None = None,
    status: str | None = None,
    search: str | None = None,
):
    _ensure_db()
    clauses = []
    if ward:
        clauses.append(patients.c.ward == ward)
    if department:
        clauses.append(patients.c.department == department)
    if doctor:
        clauses.append(patients.c.doctor == doctor)
    if status:
        clauses.append(patients.c.status == status)
    if search and search.strip():
        clauses.append(patients.c.name.ilike(f"%{search.strip()}%"))

    stmt = select(patients)
    if clauses:
        stmt = stmt.where(*clauses)
    stmt = stmt.order_by(patients.c.admission_date.desc(), patients.c.id.desc())

    with engine.connect() as conn:
        rows = conn.execute(stmt).mappings().all()
    return {"patients": [_to_patient(row) for row in rows], "count": len(rows)}


@app.get("/api/patients/stats")
def patient_stats():
    _ensure_db()
    with engine.connect() as conn:
        total = conn.execute(select(func.count()).select_from(patients)).scalar_one()
        admitted = (
            conn.execute(
                select(func.count())
                .select_from(patients)
                .where(patients.c.status == "Admitted")
            )
            .scalar_one()
        )
    return {"total": total, "admitted": admitted, "discharged": total - admitted}


@app.post("/api/patients", status_code=201)
async def create_patient(request: Request):
    _ensure_db()
    body = await _read_json(request)
    if body is None:
        return JSONResponse(status_code=400, content={"detail": "Request body must be valid JSON."})
    errors = validate_patient(body)
    if errors:
        return _validation_error(errors)

    with engine.begin() as conn:
        result = conn.execute(insert(patients).values(**_clean_values(body)))
        new_id = result.inserted_primary_key[0]
        row = conn.execute(
            select(patients).where(patients.c.id == new_id)
        ).mappings().one()
    return JSONResponse(status_code=201, content=_to_patient(row))


@app.put("/api/patients/{patient_id}")
async def update_patient(patient_id: int, request: Request):
    _ensure_db()
    body = await _read_json(request)
    if body is None:
        return JSONResponse(status_code=400, content={"detail": "Request body must be valid JSON."})
    errors = validate_patient(body)
    if errors:
        return _validation_error(errors)

    with engine.begin() as conn:
        exists = conn.execute(
            select(patients.c.id).where(patients.c.id == patient_id)
        ).first()
        if exists is None:
            return JSONResponse(status_code=404, content={"detail": "Patient not found."})
        conn.execute(
            update(patients)
            .where(patients.c.id == patient_id)
            .values(**_clean_values(body))
        )
        row = conn.execute(
            select(patients).where(patients.c.id == patient_id)
        ).mappings().one()
    return _to_patient(row)


@app.patch("/api/patients/{patient_id}/discharge")
def discharge_patient(patient_id: int):
    _ensure_db()
    with engine.begin() as conn:
        exists = conn.execute(
            select(patients.c.id).where(patients.c.id == patient_id)
        ).first()
        if exists is None:
            return JSONResponse(status_code=404, content={"detail": "Patient not found."})
        conn.execute(
            update(patients)
            .where(patients.c.id == patient_id)
            .values(status="Discharged")
        )
        row = conn.execute(
            select(patients).where(patients.c.id == patient_id)
        ).mappings().one()
    return _to_patient(row)


@app.delete("/api/patients/{patient_id}")
def delete_patient(patient_id: int):
    _ensure_db()
    with engine.begin() as conn:
        exists = conn.execute(
            select(patients.c.id).where(patients.c.id == patient_id)
        ).first()
        if exists is None:
            return JSONResponse(status_code=404, content={"detail": "Patient not found."})
        conn.execute(delete(patients).where(patients.c.id == patient_id))
    return {"detail": "Patient deleted."}


# --------------------------------------------------------------------------
# Errors: always a clear JSON message, never a bare 500
# --------------------------------------------------------------------------
@app.exception_handler(SQLAlchemyError)
async def database_error(request: Request, exc: SQLAlchemyError) -> JSONResponse:
    logger.exception("Database error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Could not reach the database. Please try again."},
    )


@app.exception_handler(Exception)
async def unhandled_error(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong on the server. Please try again."},
    )


# --------------------------------------------------------------------------
# Static client: built React app (index.html + assets)
# --------------------------------------------------------------------------
_DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "client", "dist")

if os.path.isdir(_DIST):
    if hasattr(app, "frontend"):
        # Vercel promotes these files to the CDN at build time.
        app.frontend("/", directory="client/dist")
    else:
        app.mount("/", StaticFiles(directory=_DIST, html=True), name="client")
else:

    @app.get("/", include_in_schema=False)
    def _client_not_built():
        return {
            "message": "API is running. Build the client with: cd client && npm install && npm run build"
        }

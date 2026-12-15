"""Backend validation for patient records.

The same rules are mirrored on the frontend in client/src/validation.js.
The backend is authoritative: it rejects wrong data with a clear, per-field
message that the form shows next to the offending input.
"""
import re
from datetime import date, datetime, timedelta, timezone

GENDERS = ["Male", "Female", "Other"]
WARDS = [
    "General Ward",
    "ICU",
    "Pediatric Ward",
    "Maternity Ward",
    "Private Ward",
    "Emergency Ward",
]
DEPARTMENTS = [
    "General Medicine",
    "Cardiology",
    "Orthopedics",
    "Pediatrics",
    "Neurology",
    "General Surgery",
    "ENT",
    "Dermatology",
]
DOCTORS = [
    "Dr. Rajesh Kumar",
    "Dr. Priya Sharma",
    "Dr. Amit Verma",
    "Dr. Sunita Rao",
    "Dr. Karan Patel",
    "Dr. Meera Iyer",
]
STATUSES = ["Admitted", "Discharged"]

# Letters only, single spaces between words (e.g. "Meera Joshi").
_NAME_RE = re.compile(r"^[A-Za-z]+(?: [A-Za-z]+)*$")
_AGE_RE = re.compile(r"^\d+$")

# The hospital runs on IST; "today" is computed there so a same-day admission
# is never rejected as future when the server runs in UTC.
_IST = timezone(timedelta(hours=5, minutes=30))


def today_ist() -> date:
    return datetime.now(_IST).date()


def validate_patient(payload: object) -> dict[str, str]:
    """Return {field: message}. An empty dict means the payload is valid."""
    errors: dict[str, str] = {}
    if not isinstance(payload, dict):
        return {"body": "Request body must be a JSON object."}

    # Name: required, letters only.
    name = payload.get("name")
    if name is None or (isinstance(name, str) and not name.strip()):
        errors["name"] = "Name is required."
    elif not isinstance(name, str) or not _NAME_RE.match(name.strip()):
        errors["name"] = "Name must contain letters only."

    # Age: required, whole number between 0 and 120.
    age = payload.get("age")
    age_value: int | None = None
    if age is None or age == "":
        errors["age"] = "Age is required."
    elif isinstance(age, bool):
        errors["age"] = "Age must be a whole number between 0 and 120."
    elif isinstance(age, int):
        age_value = age
    elif isinstance(age, float) and age.is_integer():
        age_value = int(age)
    elif isinstance(age, str) and _AGE_RE.fullmatch(age.strip()):
        age_value = int(age.strip())
    else:
        errors["age"] = "Age must be a whole number between 0 and 120."
    if age_value is not None and not 0 <= age_value <= 120:
        errors["age"] = "Age must be a whole number between 0 and 120."

    # Gender, Ward, Department, Doctor: required, chosen from the list.
    for field, options, label in (
        ("gender", GENDERS, "Gender"),
        ("ward", WARDS, "Ward"),
        ("department", DEPARTMENTS, "Department"),
        ("doctor", DOCTORS, "Doctor"),
    ):
        value = payload.get(field)
        if value is None or (isinstance(value, str) and not value.strip()):
            errors[field] = f"{label} is required."
        elif not isinstance(value, str) or value not in options:
            errors[field] = f"{label} must be selected from the list."

    # Admission date: required, valid YYYY-MM-DD, never in the future.
    raw_date = payload.get("admission_date")
    if raw_date is None or raw_date == "":
        errors["admission_date"] = "Admission date is required."
    else:
        parsed: date | None = None
        if isinstance(raw_date, str):
            try:
                parsed = date.fromisoformat(raw_date.strip())
            except ValueError:
                parsed = None
        if parsed is None:
            errors["admission_date"] = "Admission date must be a valid date (YYYY-MM-DD)."
        elif parsed > today_ist():
            errors["admission_date"] = "Admission date cannot be a future date."

    # Status: Admitted or Discharged, defaults to Admitted.
    status = payload.get("status", "Admitted")
    if status not in STATUSES:
        errors["status"] = "Status must be Admitted or Discharged."

    return errors

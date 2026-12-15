"""Unit tests for the backend validation rules (no database needed)."""
from datetime import date, timedelta

from validation import today_ist, validate_patient


def valid_payload(**overrides):
    payload = {
        "name": "Aarav Sharma",
        "age": 34,
        "gender": "Male",
        "ward": "ICU",
        "department": "Cardiology",
        "doctor": "Dr. Priya Sharma",
        "admission_date": (today_ist() - timedelta(days=1)).isoformat(),
        "status": "Admitted",
    }
    payload.update(overrides)
    return payload


def test_valid_payload_passes():
    assert validate_patient(valid_payload()) == {}


def test_name_required():
    errors = validate_patient(valid_payload(name="   "))
    assert errors["name"] == "Name is required."


def test_name_letters_only_rejects_digits_and_symbols():
    assert "name" in validate_patient(valid_payload(name="Aarav 4Sharma"))
    assert "name" in validate_patient(valid_payload(name="Aarav-Sharma"))
    assert "name" in validate_patient(valid_payload(name="Aarav$"))


def test_name_accepts_spaces_between_words():
    assert validate_patient(valid_payload(name="Meera Joshi")) == {}


def test_age_required():
    assert validate_patient(valid_payload(age=""))["age"] == "Age is required."
    assert "age" in validate_patient(valid_payload(age=None))


def test_age_range():
    assert "age" in validate_patient(valid_payload(age=-1))
    assert "age" in validate_patient(valid_payload(age=121))
    assert validate_patient(valid_payload(age=0)) == {}
    assert validate_patient(valid_payload(age=120)) == {}


def test_age_must_be_a_number():
    assert "age" in validate_patient(valid_payload(age="thirty"))
    assert "age" in validate_patient(valid_payload(age=12.5))
    assert validate_patient(valid_payload(age="42")) == {}


def test_selects_required():
    for field in ("gender", "ward", "department", "doctor"):
        errors = validate_patient(valid_payload(**{field: ""}))
        assert errors[field].endswith("is required."), field


def test_selects_must_come_from_the_list():
    errors = validate_patient(valid_payload(ward="Basement"))
    assert errors["ward"] == "Ward must be selected from the list."


def test_admission_date_required_and_valid():
    assert "admission_date" in validate_patient(valid_payload(admission_date=""))
    assert "admission_date" in validate_patient(valid_payload(admission_date="31/12/2026"))


def test_admission_date_cannot_be_future():
    tomorrow = (today_ist() + timedelta(days=1)).isoformat()
    errors = validate_patient(valid_payload(admission_date=tomorrow))
    assert errors["admission_date"] == "Admission date cannot be a future date."


def test_admission_date_today_is_allowed():
    assert validate_patient(valid_payload(admission_date=today_ist().isoformat())) == {}


def test_status_must_be_admitted_or_discharged():
    assert "status" in validate_patient(valid_payload(status="Sleeping"))
    assert validate_patient(valid_payload(status="Discharged")) == {}


def test_non_object_body_rejected():
    assert "body" in validate_patient(["not", "an", "object"])

"""API tests: CRUD, filters, search and backend rejection of wrong data."""
import os
from datetime import timedelta

# Point the app at a dedicated SQLite file before db.py is imported.
os.environ["DATABASE_URL"] = "sqlite:///./test_patients.db"

from fastapi.testclient import TestClient  # noqa: E402

from app import app  # noqa: E402
from db import engine  # noqa: E402
from validation import today_ist  # noqa: E402

client = TestClient(app)


def payload(**overrides):
    body = {
        "name": "Aarav Sharma",
        "age": 34,
        "gender": "Male",
        "ward": "ICU",
        "department": "Cardiology",
        "doctor": "Dr. Priya Sharma",
        "admission_date": (today_ist() - timedelta(days=1)).isoformat(),
        "status": "Admitted",
    }
    body.update(overrides)
    return body


def teardown_module(_module):
    engine.dispose()
    if os.path.exists("test_patients.db"):
        os.remove("test_patients.db")


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_options_lists():
    data = client.get("/api/options").json()
    assert "ICU" in data["wards"]
    assert "Cardiology" in data["departments"]
    assert data["statuses"] == ["Admitted", "Discharged"]


def test_create_read_update_discharge_delete():
    # Create
    created = client.post("/api/patients", json=payload())
    assert created.status_code == 201
    patient = created.json()
    pid = patient["id"]
    assert patient["name"] == "Aarav Sharma"

    # Read (list)
    listed = client.get("/api/patients").json()
    assert any(p["id"] == pid for p in listed["patients"])

    # Update
    updated = client.put(f"/api/patients/{pid}", json=payload(name="Aarav Sharma", age=35))
    assert updated.status_code == 200
    assert updated.json()["age"] == 35

    # Discharge
    discharged = client.patch(f"/api/patients/{pid}/discharge")
    assert discharged.status_code == 200
    assert discharged.json()["status"] == "Discharged"

    # Stats reflect it
    stats = client.get("/api/patients/stats").json()
    assert stats["total"] >= 1
    assert stats["discharged"] >= 1

    # Delete
    deleted = client.delete(f"/api/patients/{pid}")
    assert deleted.status_code == 200
    assert client.delete(f"/api/patients/{pid}").status_code == 404


def test_backend_rejects_wrong_data_with_clear_messages():
    cases = [
        (payload(name="R0hit"), "name", "Name must contain letters only."),
        (payload(name=""), "name", "Name is required."),
        (payload(age=121), "age", "Age must be a whole number between 0 and 120."),
        (payload(age=None), "age", "Age is required."),
        (payload(gender="Robot"), "gender", "Gender must be selected from the list."),
        (payload(ward=""), "ward", "Ward is required."),
        (payload(department="Basement"), "department", "Department must be selected from the list."),
        (payload(doctor="Dr. No"), "doctor", "Doctor must be selected from the list."),
        (payload(admission_date=""), "admission_date", "Admission date is required."),
        (payload(status="Unknown"), "status", "Status must be Admitted or Discharged."),
    ]
    for body, field, message in cases:
        response = client.post("/api/patients", json=body)
        assert response.status_code == 400, body
        assert response.json()["errors"][field] == message


def test_future_admission_date_rejected():
    future = (today_ist() + timedelta(days=3)).isoformat()
    response = client.post("/api/patients", json=payload(admission_date=future))
    assert response.status_code == 400
    assert response.json()["errors"]["admission_date"] == "Admission date cannot be a future date."


def test_invalid_json_body_rejected():
    response = client.post(
        "/api/patients",
        content=b"{not json",
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 400
    assert "JSON" in response.json()["detail"]


def test_filters_and_search():
    client.post("/api/patients", json=payload(name="Zenith Kumar", ward="ICU"))
    client.post("/api/patients", json=payload(name="Zoya Khan", ward="General Ward"))

    by_ward = client.get("/api/patients", params={"ward": "ICU"}).json()
    assert by_ward["count"] >= 1
    assert all(p["ward"] == "ICU" for p in by_ward["patients"])

    by_search = client.get("/api/patients", params={"search": "Zenith"}).json()
    assert by_search["count"] == 1
    assert by_search["patients"][0]["name"] == "Zenith Kumar"

    combined = client.get(
        "/api/patients", params={"ward": "General Ward", "search": "Zoya"}
    ).json()
    assert combined["count"] == 1


def test_missing_patient_returns_404():
    assert client.patch("/api/patients/999999/discharge").status_code == 404
    assert client.put("/api/patients/999999", json=payload()).status_code == 404
    assert client.delete("/api/patients/999999").status_code == 404

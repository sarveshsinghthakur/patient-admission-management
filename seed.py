"""Seed sample patients so a fresh install has something to show.

Runs only against an empty table unless --force is passed, so it never
duplicates data on restart. Usage:

    python seed.py          # insert samples if the table is empty
    python seed.py --force  # insert samples even if patients exist
"""
import sys
from datetime import timedelta

from sqlalchemy import func, insert, select

from db import engine, init_db, patients
from validation import today_ist

# (name, age, gender, ward, department, doctor, days ago, status)
SAMPLES = [
    ("Aarav Sharma", 34, "Male", "ICU", "Cardiology", "Dr. Priya Sharma", 2, "Admitted"),
    ("Diya Patel", 27, "Female", "General Ward", "General Medicine", "Dr. Rajesh Kumar", 1, "Admitted"),
    ("Rohan Verma", 58, "Male", "Private Ward", "General Surgery", "Dr. Amit Verma", 5, "Admitted"),
    ("Kavya Iyer", 8, "Female", "Pediatric Ward", "Pediatrics", "Dr. Meera Iyer", 3, "Admitted"),
    ("Arjun Nair", 46, "Male", "Emergency Ward", "Neurology", "Dr. Sunita Rao", 6, "Discharged"),
    ("Meera Joshi", 71, "Female", "ICU", "General Medicine", "Dr. Karan Patel", 9, "Discharged"),
    ("Vikram Singh", 63, "Male", "General Ward", "Orthopedics", "Dr. Karan Patel", 4, "Admitted"),
    ("Sana Khan", 22, "Female", "General Ward", "Dermatology", "Dr. Priya Sharma", 7, "Discharged"),
]


def main() -> None:
    init_db()
    with engine.connect() as conn:
        count = conn.execute(select(func.count()).select_from(patients)).scalar_one()
    if count and "--force" not in sys.argv:
        print(f"Table already holds {count} patients; nothing to seed.")
        return

    today = today_ist()
    rows = [
        {
            "name": name,
            "age": age,
            "gender": gender,
            "ward": ward,
            "department": department,
            "doctor": doctor,
            "admission_date": today - timedelta(days=days_ago),
            "status": status,
        }
        for (name, age, gender, ward, department, doctor, days_ago, status) in SAMPLES
    ]
    with engine.begin() as conn:
        conn.execute(insert(patients), rows)
    print(f"Seeded {len(rows)} sample patients.")


if __name__ == "__main__":
    main()

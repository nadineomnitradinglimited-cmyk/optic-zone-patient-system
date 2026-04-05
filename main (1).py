from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
import sqlite3
import json

app = FastAPI(title="Optic Zone Opticians — Patient Database API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = "clinical.db"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cur = conn.cursor()
    cur.executescript("""
        CREATE TABLE IF NOT EXISTS patients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            first_name TEXT NOT NULL,
            last_name TEXT NOT NULL,
            dob TEXT NOT NULL,
            gender TEXT,
            phone TEXT,
            email TEXT,
            address TEXT,
            emergency_contact TEXT,
            blood_type TEXT,
            branch TEXT DEFAULT 'carousel',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS medical_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            condition TEXT NOT NULL,
            onset_date TEXT,
            status TEXT DEFAULT 'active',
            notes TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients(id)
        );

        CREATE TABLE IF NOT EXISTS medications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            dosage TEXT,
            frequency TEXT,
            start_date TEXT,
            end_date TEXT,
            prescribing_doctor TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients(id)
        );

        CREATE TABLE IF NOT EXISTS appointments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            appointment_date TEXT NOT NULL,
            appointment_time TEXT,
            doctor TEXT,
            reason TEXT,
            status TEXT DEFAULT 'scheduled',
            notes TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients(id)
        );

        CREATE TABLE IF NOT EXISTS lab_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            test_name TEXT NOT NULL,
            result TEXT,
            unit TEXT,
            reference_range TEXT,
            test_date TEXT,
            ordered_by TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients(id)
        );

        CREATE TABLE IF NOT EXISTS diagnoses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            icd_code TEXT,
            description TEXT NOT NULL,
            diagnosed_date TEXT,
            diagnosed_by TEXT,
            severity TEXT,
            notes TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients(id)
        );
    """)
    conn.commit()
    conn.close()

init_db()

# ── Models ──────────────────────────────────────────────
class Patient(BaseModel):
    first_name: str
    last_name: str
    dob: str
    gender: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    blood_type: Optional[str] = None
    branch: Optional[str] = "carousel"

class MedicalHistory(BaseModel):
    patient_id: int
    condition: str
    onset_date: Optional[str] = None
    status: Optional[str] = "active"
    notes: Optional[str] = None

class Medication(BaseModel):
    patient_id: int
    name: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    prescribing_doctor: Optional[str] = None

class Appointment(BaseModel):
    patient_id: int
    appointment_date: str
    appointment_time: Optional[str] = None
    doctor: Optional[str] = None
    reason: Optional[str] = None
    status: Optional[str] = "scheduled"
    notes: Optional[str] = None

class LabResult(BaseModel):
    patient_id: int
    test_name: str
    result: Optional[str] = None
    unit: Optional[str] = None
    reference_range: Optional[str] = None
    test_date: Optional[str] = None
    ordered_by: Optional[str] = None

class Diagnosis(BaseModel):
    patient_id: int
    icd_code: Optional[str] = None
    description: str
    diagnosed_date: Optional[str] = None
    diagnosed_by: Optional[str] = None
    severity: Optional[str] = None
    notes: Optional[str] = None

# ── Patients ─────────────────────────────────────────────
@app.get("/patients")
def list_patients():
    conn = get_db()
    rows = conn.execute("SELECT * FROM patients ORDER BY last_name").fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.get("/patients/{patient_id}")
def get_patient(patient_id: int):
    conn = get_db()
    row = conn.execute("SELECT * FROM patients WHERE id=?", (patient_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Patient not found")
    return dict(row)

@app.post("/patients", status_code=201)
def create_patient(p: Patient):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO patients (first_name,last_name,dob,gender,phone,email,address,emergency_contact,blood_type,branch) VALUES (?,?,?,?,?,?,?,?,?,?)",
        (p.first_name, p.last_name, p.dob, p.gender, p.phone, p.email, p.address, p.emergency_contact, p.blood_type, p.branch or "carousel")
    )
    conn.commit()
    patient_id = cur.lastrowid
    conn.close()
    return {"id": patient_id, **p.dict()}

@app.put("/patients/{patient_id}")
def update_patient(patient_id: int, p: Patient):
    conn = get_db()
    conn.execute(
        "UPDATE patients SET first_name=?,last_name=?,dob=?,gender=?,phone=?,email=?,address=?,emergency_contact=?,blood_type=?,branch=? WHERE id=?",
        (p.first_name, p.last_name, p.dob, p.gender, p.phone, p.email, p.address, p.emergency_contact, p.blood_type, p.branch or "carousel", patient_id)
    )
    conn.commit()
    conn.close()
    return {"id": patient_id, **p.dict()}

@app.delete("/patients/{patient_id}")
def delete_patient(patient_id: int):
    conn = get_db()
    conn.execute("DELETE FROM patients WHERE id=?", (patient_id,))
    conn.commit()
    conn.close()
    return {"deleted": patient_id}

# ── Generic CRUD helper ──────────────────────────────────
def crud_list(table, patient_id):
    conn = get_db()
    rows = conn.execute(f"SELECT * FROM {table} WHERE patient_id=?", (patient_id,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]

def verify_patient_exists(patient_id: int):
    conn = get_db()
    row = conn.execute("SELECT id FROM patients WHERE id=?", (patient_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Patient not found")

def verify_record_exists(table: str, record_id: int, patient_id: int):
    conn = get_db()
    row = conn.execute(f"SELECT id FROM {table} WHERE id=? AND patient_id=?", (record_id, patient_id)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail=f"Record not found in {table}")
    return row

# ── Medical History ──────────────────────────────────────
@app.get("/patients/{patient_id}/history")
def get_history(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("medical_history", patient_id)

@app.get("/patients/{patient_id}/history/{history_id}")
def get_history_item(patient_id: int, history_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("medical_history", history_id, patient_id)
    conn = get_db()
    row = conn.execute("SELECT * FROM medical_history WHERE id=?", (history_id,)).fetchone()
    conn.close()
    return dict(row)

@app.post("/patients/{patient_id}/history", status_code=201)
def add_history(patient_id: int, h: MedicalHistory):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute("INSERT INTO medical_history (patient_id,condition,onset_date,status,notes) VALUES (?,?,?,?,?)",
                       (patient_id, h.condition, h.onset_date, h.status, h.notes))
    conn.commit()
    history_id = cur.lastrowid
    conn.close()
    return {"id": history_id, **h.dict()}

@app.put("/patients/{patient_id}/history/{history_id}")
def update_history(patient_id: int, history_id: int, h: MedicalHistory):
    verify_patient_exists(patient_id)
    verify_record_exists("medical_history", history_id, patient_id)
    conn = get_db()
    conn.execute("UPDATE medical_history SET condition=?,onset_date=?,status=?,notes=? WHERE id=?",
                 (h.condition, h.onset_date, h.status, h.notes, history_id))
    conn.commit()
    conn.close()
    return {"id": history_id, **h.dict()}

@app.delete("/patients/{patient_id}/history/{history_id}")
def delete_history(patient_id: int, history_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("medical_history", history_id, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM medical_history WHERE id=?", (history_id,))
    conn.commit()
    conn.close()
    return {"deleted": history_id}

# ── Medications ──────────────────────────────────────────
@app.get("/patients/{patient_id}/medications")
def get_medications(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("medications", patient_id)

@app.get("/patients/{patient_id}/medications/{medication_id}")
def get_medication_item(patient_id: int, medication_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("medications", medication_id, patient_id)
    conn = get_db()
    row = conn.execute("SELECT * FROM medications WHERE id=?", (medication_id,)).fetchone()
    conn.close()
    return dict(row)

@app.post("/patients/{patient_id}/medications", status_code=201)
def add_medication(patient_id: int, m: Medication):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute("INSERT INTO medications (patient_id,name,dosage,frequency,start_date,end_date,prescribing_doctor) VALUES (?,?,?,?,?,?,?)",
                       (patient_id, m.name, m.dosage, m.frequency, m.start_date, m.end_date, m.prescribing_doctor))
    conn.commit()
    medication_id = cur.lastrowid
    conn.close()
    return {"id": medication_id, **m.dict()}

@app.put("/patients/{patient_id}/medications/{medication_id}")
def update_medication(patient_id: int, medication_id: int, m: Medication):
    verify_patient_exists(patient_id)
    verify_record_exists("medications", medication_id, patient_id)
    conn = get_db()
    conn.execute("UPDATE medications SET name=?,dosage=?,frequency=?,start_date=?,end_date=?,prescribing_doctor=? WHERE id=?",
                 (m.name, m.dosage, m.frequency, m.start_date, m.end_date, m.prescribing_doctor, medication_id))
    conn.commit()
    conn.close()
    return {"id": medication_id, **m.dict()}

@app.delete("/patients/{patient_id}/medications/{medication_id}")
def delete_medication(patient_id: int, medication_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("medications", medication_id, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM medications WHERE id=?", (medication_id,))
    conn.commit()
    conn.close()
    return {"deleted": medication_id}

# ── Appointments ─────────────────────────────────────────
@app.get("/patients/{patient_id}/appointments")
def get_appointments(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("appointments", patient_id)

@app.get("/patients/{patient_id}/appointments/{appointment_id}")
def get_appointment_item(patient_id: int, appointment_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("appointments", appointment_id, patient_id)
    conn = get_db()
    row = conn.execute("SELECT * FROM appointments WHERE id=?", (appointment_id,)).fetchone()
    conn.close()
    return dict(row)

@app.post("/patients/{patient_id}/appointments", status_code=201)
def add_appointment(patient_id: int, a: Appointment):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute("INSERT INTO appointments (patient_id,appointment_date,appointment_time,doctor,reason,status,notes) VALUES (?,?,?,?,?,?,?)",
                       (patient_id, a.appointment_date, a.appointment_time, a.doctor, a.reason, a.status, a.notes))
    conn.commit()
    appointment_id = cur.lastrowid
    conn.close()
    return {"id": appointment_id, **a.dict()}

@app.put("/patients/{patient_id}/appointments/{appointment_id}")
def update_appointment(patient_id: int, appointment_id: int, a: Appointment):
    verify_patient_exists(patient_id)
    verify_record_exists("appointments", appointment_id, patient_id)
    conn = get_db()
    conn.execute("UPDATE appointments SET appointment_date=?,appointment_time=?,doctor=?,reason=?,status=?,notes=? WHERE id=?",
                 (a.appointment_date, a.appointment_time, a.doctor, a.reason, a.status, a.notes, appointment_id))
    conn.commit()
    conn.close()
    return {"id": appointment_id, **a.dict()}

@app.delete("/patients/{patient_id}/appointments/{appointment_id}")
def delete_appointment(patient_id: int, appointment_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("appointments", appointment_id, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM appointments WHERE id=?", (appointment_id,))
    conn.commit()
    conn.close()
    return {"deleted": appointment_id}

# ── Lab Results ──────────────────────────────────────────
@app.get("/patients/{patient_id}/labs")
def get_labs(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("lab_results", patient_id)

@app.get("/patients/{patient_id}/labs/{lab_id}")
def get_lab_item(patient_id: int, lab_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("lab_results", lab_id, patient_id)
    conn = get_db()
    row = conn.execute("SELECT * FROM lab_results WHERE id=?", (lab_id,)).fetchone()
    conn.close()
    return dict(row)

@app.post("/patients/{patient_id}/labs", status_code=201)
def add_lab(patient_id: int, l: LabResult):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute("INSERT INTO lab_results (patient_id,test_name,result,unit,reference_range,test_date,ordered_by) VALUES (?,?,?,?,?,?,?)",
                       (patient_id, l.test_name, l.result, l.unit, l.reference_range, l.test_date, l.ordered_by))
    conn.commit()
    lab_id = cur.lastrowid
    conn.close()
    return {"id": lab_id, **l.dict()}

@app.put("/patients/{patient_id}/labs/{lab_id}")
def update_lab(patient_id: int, lab_id: int, l: LabResult):
    verify_patient_exists(patient_id)
    verify_record_exists("lab_results", lab_id, patient_id)
    conn = get_db()
    conn.execute("UPDATE lab_results SET test_name=?,result=?,unit=?,reference_range=?,test_date=?,ordered_by=? WHERE id=?",
                 (l.test_name, l.result, l.unit, l.reference_range, l.test_date, l.ordered_by, lab_id))
    conn.commit()
    conn.close()
    return {"id": lab_id, **l.dict()}

@app.delete("/patients/{patient_id}/labs/{lab_id}")
def delete_lab(patient_id: int, lab_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("lab_results", lab_id, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM lab_results WHERE id=?", (lab_id,))
    conn.commit()
    conn.close()
    return {"deleted": lab_id}

# ── Diagnoses ────────────────────────────────────────────
@app.get("/patients/{patient_id}/diagnoses")
def get_diagnoses(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("diagnoses", patient_id)

@app.get("/patients/{patient_id}/diagnoses/{diagnosis_id}")
def get_diagnosis_item(patient_id: int, diagnosis_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("diagnoses", diagnosis_id, patient_id)
    conn = get_db()
    row = conn.execute("SELECT * FROM diagnoses WHERE id=?", (diagnosis_id,)).fetchone()
    conn.close()
    return dict(row)

@app.post("/patients/{patient_id}/diagnoses", status_code=201)
def add_diagnosis(patient_id: int, d: Diagnosis):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute("INSERT INTO diagnoses (patient_id,icd_code,description,diagnosed_date,diagnosed_by,severity,notes) VALUES (?,?,?,?,?,?,?)",
                       (patient_id, d.icd_code, d.description, d.diagnosed_date, d.diagnosed_by, d.severity, d.notes))
    conn.commit()
    diagnosis_id = cur.lastrowid
    conn.close()
    return {"id": diagnosis_id, **d.dict()}

@app.put("/patients/{patient_id}/diagnoses/{diagnosis_id}")
def update_diagnosis(patient_id: int, diagnosis_id: int, d: Diagnosis):
    verify_patient_exists(patient_id)
    verify_record_exists("diagnoses", diagnosis_id, patient_id)
    conn = get_db()
    conn.execute("UPDATE diagnoses SET icd_code=?,description=?,diagnosed_date=?,diagnosed_by=?,severity=?,notes=? WHERE id=?",
                 (d.icd_code, d.description, d.diagnosed_date, d.diagnosed_by, d.severity, d.notes, diagnosis_id))
    conn.commit()
    conn.close()
    return {"id": diagnosis_id, **d.dict()}

@app.delete("/patients/{patient_id}/diagnoses/{diagnosis_id}")
def delete_diagnosis(patient_id: int, diagnosis_id: int):
    verify_patient_exists(patient_id)
    verify_record_exists("diagnoses", diagnosis_id, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM diagnoses WHERE id=?", (diagnosis_id,))
    conn.commit()
    conn.close()
    return {"deleted": diagnosis_id}

# ── Server startup ──────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

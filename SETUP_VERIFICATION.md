from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from typing import Optional, List
import sqlite3

app = FastAPI(title="Optic Zone Opticians — Patient Database API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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
            allergies TEXT,
            current_conditions TEXT,
            past_illnesses TEXT,
            current_medications TEXT,
            family_history TEXT,
            branch TEXT DEFAULT 'carousel_mall',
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

        CREATE TABLE IF NOT EXISTS prescriptions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            prescribed_date TEXT,
            prescribed_by TEXT,
            od_sph TEXT, od_cyl TEXT, od_axis TEXT, od_va TEXT,
            os_sph TEXT, os_cyl TEXT, os_axis TEXT, os_va TEXT,
            add_power TEXT,
            notes TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients(id)
        );
    """)
    conn.commit()
    conn.close()

init_db()

# ── Models ──────────────────────────────────────────────────────────────────
class Patient(BaseModel):
    first_name: str
    last_name: str
    dob: str
    gender: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    allergies: Optional[str] = None
    current_conditions: Optional[str] = None
    past_illnesses: Optional[str] = None
    current_medications: Optional[str] = None
    family_history: Optional[str] = None
    branch: Optional[str] = "carousel_mall"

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

class Prescription(BaseModel):
    patient_id: int
    prescribed_date: Optional[str] = None
    prescribed_by: Optional[str] = None
    od_sph: Optional[str] = None
    od_cyl: Optional[str] = None
    od_axis: Optional[str] = None
    od_va: Optional[str] = None
    os_sph: Optional[str] = None
    os_cyl: Optional[str] = None
    os_axis: Optional[str] = None
    os_va: Optional[str] = None
    add_power: Optional[str] = None
    notes: Optional[str] = None

# ── Helpers ──────────────────────────────────────────────────────────────────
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

# ── UI ────────────────────────────────────────────────────────────────────────
@app.get("/", response_class=HTMLResponse)
def serve_ui():
    return HTMLResponse(content=HTML_UI)

# ── Patients ──────────────────────────────────────────────────────────────────
@app.get("/patients")
def list_patients(branch: Optional[str] = None):
    conn = get_db()
    if branch:
        rows = conn.execute("SELECT * FROM patients WHERE branch=? ORDER BY last_name", (branch,)).fetchall()
    else:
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
        """INSERT INTO patients
           (first_name,last_name,dob,gender,phone,email,address,emergency_contact,
            allergies,current_conditions,past_illnesses,current_medications,family_history,branch)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (p.first_name, p.last_name, p.dob, p.gender, p.phone, p.email,
         p.address, p.emergency_contact, p.allergies, p.current_conditions,
         p.past_illnesses, p.current_medications, p.family_history, p.branch or "carousel_mall")
    )
    conn.commit()
    pid = cur.lastrowid
    conn.close()
    return {"id": pid, **p.dict()}

@app.put("/patients/{patient_id}")
def update_patient(patient_id: int, p: Patient):
    verify_patient_exists(patient_id)
    conn = get_db()
    conn.execute(
        """UPDATE patients SET
           first_name=?,last_name=?,dob=?,gender=?,phone=?,email=?,address=?,
           emergency_contact=?,allergies=?,current_conditions=?,past_illnesses=?,
           current_medications=?,family_history=?,branch=?
           WHERE id=?""",
        (p.first_name, p.last_name, p.dob, p.gender, p.phone, p.email,
         p.address, p.emergency_contact, p.allergies, p.current_conditions,
         p.past_illnesses, p.current_medications, p.family_history,
         p.branch or "carousel_mall", patient_id)
    )
    conn.commit()
    conn.close()
    return {"id": patient_id, **p.dict()}

@app.delete("/patients/{patient_id}")
def delete_patient(patient_id: int):
    verify_patient_exists(patient_id)
    conn = get_db()
    for tbl in ["medical_history","medications","appointments","lab_results","diagnoses","prescriptions"]:
        conn.execute(f"DELETE FROM {tbl} WHERE patient_id=?", (patient_id,))
    conn.execute("DELETE FROM patients WHERE id=?", (patient_id,))
    conn.commit()
    conn.close()
    return {"deleted": patient_id}

# ── Medical History ───────────────────────────────────────────────────────────
@app.get("/patients/{patient_id}/history")
def get_history(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("medical_history", patient_id)

@app.post("/patients/{patient_id}/history", status_code=201)
def add_history(patient_id: int, h: MedicalHistory):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO medical_history (patient_id,condition,onset_date,status,notes) VALUES (?,?,?,?,?)",
        (patient_id, h.condition, h.onset_date, h.status, h.notes))
    conn.commit(); hid = cur.lastrowid; conn.close()
    return {"id": hid, **h.dict()}

@app.put("/patients/{patient_id}/history/{hid}")
def update_history(patient_id: int, hid: int, h: MedicalHistory):
    verify_patient_exists(patient_id)
    verify_record_exists("medical_history", hid, patient_id)
    conn = get_db()
    conn.execute("UPDATE medical_history SET condition=?,onset_date=?,status=?,notes=? WHERE id=?",
                 (h.condition, h.onset_date, h.status, h.notes, hid))
    conn.commit(); conn.close()
    return {"id": hid, **h.dict()}

@app.delete("/patients/{patient_id}/history/{hid}")
def delete_history(patient_id: int, hid: int):
    verify_patient_exists(patient_id)
    verify_record_exists("medical_history", hid, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM medical_history WHERE id=?", (hid,))
    conn.commit(); conn.close()
    return {"deleted": hid}

# ── Medications ───────────────────────────────────────────────────────────────
@app.get("/patients/{patient_id}/medications")
def get_medications(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("medications", patient_id)

@app.post("/patients/{patient_id}/medications", status_code=201)
def add_medication(patient_id: int, m: Medication):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO medications (patient_id,name,dosage,frequency,start_date,end_date,prescribing_doctor) VALUES (?,?,?,?,?,?,?)",
        (patient_id, m.name, m.dosage, m.frequency, m.start_date, m.end_date, m.prescribing_doctor))
    conn.commit(); mid = cur.lastrowid; conn.close()
    return {"id": mid, **m.dict()}

@app.put("/patients/{patient_id}/medications/{mid}")
def update_medication(patient_id: int, mid: int, m: Medication):
    verify_patient_exists(patient_id)
    verify_record_exists("medications", mid, patient_id)
    conn = get_db()
    conn.execute("UPDATE medications SET name=?,dosage=?,frequency=?,start_date=?,end_date=?,prescribing_doctor=? WHERE id=?",
                 (m.name, m.dosage, m.frequency, m.start_date, m.end_date, m.prescribing_doctor, mid))
    conn.commit(); conn.close()
    return {"id": mid, **m.dict()}

@app.delete("/patients/{patient_id}/medications/{mid}")
def delete_medication(patient_id: int, mid: int):
    verify_patient_exists(patient_id)
    verify_record_exists("medications", mid, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM medications WHERE id=?", (mid,))
    conn.commit(); conn.close()
    return {"deleted": mid}

# ── Appointments ──────────────────────────────────────────────────────────────
@app.get("/patients/{patient_id}/appointments")
def get_appointments(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("appointments", patient_id)

@app.post("/patients/{patient_id}/appointments", status_code=201)
def add_appointment(patient_id: int, a: Appointment):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO appointments (patient_id,appointment_date,appointment_time,doctor,reason,status,notes) VALUES (?,?,?,?,?,?,?)",
        (patient_id, a.appointment_date, a.appointment_time, a.doctor, a.reason, a.status, a.notes))
    conn.commit(); aid = cur.lastrowid; conn.close()
    return {"id": aid, **a.dict()}

@app.put("/patients/{patient_id}/appointments/{aid}")
def update_appointment(patient_id: int, aid: int, a: Appointment):
    verify_patient_exists(patient_id)
    verify_record_exists("appointments", aid, patient_id)
    conn = get_db()
    conn.execute("UPDATE appointments SET appointment_date=?,appointment_time=?,doctor=?,reason=?,status=?,notes=? WHERE id=?",
                 (a.appointment_date, a.appointment_time, a.doctor, a.reason, a.status, a.notes, aid))
    conn.commit(); conn.close()
    return {"id": aid, **a.dict()}

@app.delete("/patients/{patient_id}/appointments/{aid}")
def delete_appointment(patient_id: int, aid: int):
    verify_patient_exists(patient_id)
    verify_record_exists("appointments", aid, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM appointments WHERE id=?", (aid,))
    conn.commit(); conn.close()
    return {"deleted": aid}

# ── Lab Results ───────────────────────────────────────────────────────────────
@app.get("/patients/{patient_id}/labs")
def get_labs(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("lab_results", patient_id)

@app.post("/patients/{patient_id}/labs", status_code=201)
def add_lab(patient_id: int, l: LabResult):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO lab_results (patient_id,test_name,result,unit,reference_range,test_date,ordered_by) VALUES (?,?,?,?,?,?,?)",
        (patient_id, l.test_name, l.result, l.unit, l.reference_range, l.test_date, l.ordered_by))
    conn.commit(); lid = cur.lastrowid; conn.close()
    return {"id": lid, **l.dict()}

@app.put("/patients/{patient_id}/labs/{lid}")
def update_lab(patient_id: int, lid: int, l: LabResult):
    verify_patient_exists(patient_id)
    verify_record_exists("lab_results", lid, patient_id)
    conn = get_db()
    conn.execute("UPDATE lab_results SET test_name=?,result=?,unit=?,reference_range=?,test_date=?,ordered_by=? WHERE id=?",
                 (l.test_name, l.result, l.unit, l.reference_range, l.test_date, l.ordered_by, lid))
    conn.commit(); conn.close()
    return {"id": lid, **l.dict()}

@app.delete("/patients/{patient_id}/labs/{lid}")
def delete_lab(patient_id: int, lid: int):
    verify_patient_exists(patient_id)
    verify_record_exists("lab_results", lid, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM lab_results WHERE id=?", (lid,))
    conn.commit(); conn.close()
    return {"deleted": lid}

# ── Diagnoses ─────────────────────────────────────────────────────────────────
@app.get("/patients/{patient_id}/diagnoses")
def get_diagnoses(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("diagnoses", patient_id)

@app.post("/patients/{patient_id}/diagnoses", status_code=201)
def add_diagnosis(patient_id: int, d: Diagnosis):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO diagnoses (patient_id,icd_code,description,diagnosed_date,diagnosed_by,severity,notes) VALUES (?,?,?,?,?,?,?)",
        (patient_id, d.icd_code, d.description, d.diagnosed_date, d.diagnosed_by, d.severity, d.notes))
    conn.commit(); did = cur.lastrowid; conn.close()
    return {"id": did, **d.dict()}

@app.put("/patients/{patient_id}/diagnoses/{did}")
def update_diagnosis(patient_id: int, did: int, d: Diagnosis):
    verify_patient_exists(patient_id)
    verify_record_exists("diagnoses", did, patient_id)
    conn = get_db()
    conn.execute("UPDATE diagnoses SET icd_code=?,description=?,diagnosed_date=?,diagnosed_by=?,severity=?,notes=? WHERE id=?",
                 (d.icd_code, d.description, d.diagnosed_date, d.diagnosed_by, d.severity, d.notes, did))
    conn.commit(); conn.close()
    return {"id": did, **d.dict()}

@app.delete("/patients/{patient_id}/diagnoses/{did}")
def delete_diagnosis(patient_id: int, did: int):
    verify_patient_exists(patient_id)
    verify_record_exists("diagnoses", did, patient_id)
    conn = get_db()
    conn.execute("DELETE FROM diagnoses WHERE id=?", (did,))
    conn.commit(); conn.close()
    return {"deleted": did}

# ── Prescriptions ─────────────────────────────────────────────────────────────
@app.get("/patients/{patient_id}/prescriptions")
def get_prescriptions(patient_id: int):
    verify_patient_exists(patient_id)
    return crud_list("prescriptions", patient_id)

@app.post("/patients/{patient_id}/prescriptions", status_code=201)
def add_prescription(patient_id: int, rx: Prescription):
    verify_patient_exists(patient_id)
    conn = get_db()
    cur = conn.execute(
        """INSERT INTO prescriptions
           (patient_id,prescribed_date,prescribed_by,od_sph,od_cyl,od_axis,od_va,
            os_sph,os_cyl,os_axis,os_va,add_power,notes)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (patient_id, rx.prescribed_date, rx.prescribed_by,
         rx.od_sph, rx.od_cyl, rx.od_axis, rx.od_va,
         rx.os_sph, rx.os_cyl, rx.os_axis, rx.os_va,
         rx.add_power, rx.notes))
    conn.commit(); rxid = cur.lastrowid; conn.close()
    return {"id": rxid, **rx.dict()}

# ── HTML UI ───────────────────────────────────────────────────────────────────
HTML_UI = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Optic Zone — Clinical Suite</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet" />
<style>
*{box-sizing:border-box;margin:0;padding:0;}
:root{
  --p50:#EEEDFE;--p100:#CECBF6;--p200:#AFA9EC;--p400:#7F77DD;--p600:#534AB7;--p800:#3C3489;--p900:#26215C;
  --ink:#1a1819;--ink2:#3a3545;--ink3:#7c758f;
  --surface:#F9F8FD;--surface2:#F0EEF9;--border:rgba(83,74,183,0.13);
  --red-light:#FCEBEB;--red:#A32D2D;
  --amber-light:#FAEEDA;--amber:#854F0B;
  --teal-light:#E1F5EE;--teal:#085041;
  --coral-light:#FAECE7;--coral:#993C1D;
}
body{font-family:'DM Sans',sans-serif;background:var(--surface);color:var(--ink);min-height:100vh;}
.screen{display:none;}
.screen.active{display:block;}

/* ── LOGIN ── */
.login-wrap{min-height:100vh;display:grid;grid-template-columns:1fr 1fr;}
.login-left{
  background:var(--p900);display:flex;flex-direction:column;
  justify-content:space-between;padding:52px;position:relative;overflow:hidden;
}
.login-orb1{position:absolute;right:-80px;top:-80px;width:320px;height:320px;border-radius:50%;background:rgba(127,119,221,0.12);}
.login-orb2{position:absolute;left:-60px;bottom:-60px;width:240px;height:240px;border-radius:50%;background:rgba(127,119,221,0.09);}
.login-orb3{position:absolute;right:60px;bottom:120px;width:140px;height:140px;border-radius:50%;background:rgba(127,119,221,0.07);}
.brand-mark{font-family:'Cormorant Garamond',serif;font-size:28px;font-weight:500;color:#fff;letter-spacing:0.02em;}
.brand-sub{font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:rgba(255,255,255,0.38);margin-top:3px;}
.login-hero{flex:1;display:flex;flex-direction:column;justify-content:center;padding:36px 0;}
.login-headline{font-family:'Cormorant Garamond',serif;font-size:42px;font-weight:400;color:#fff;line-height:1.2;margin-bottom:14px;}
.login-tagline{font-size:14px;color:rgba(255,255,255,0.45);line-height:1.75;max-width:340px;}
.login-stats{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin-top:36px;}
.l-stat{background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:16px;}
.l-stat-n{font-family:'Cormorant Garamond',serif;font-size:32px;font-weight:400;color:#fff;}
.l-stat-l{font-size:11px;color:rgba(255,255,255,0.4);margin-top:2px;}
.login-right{background:#fff;display:flex;align-items:center;justify-content:center;padding:52px;}
.login-form-box{width:100%;max-width:380px;}
.login-title{font-family:'Cormorant Garamond',serif;font-size:34px;font-weight:400;color:var(--ink);margin-bottom:5px;}
.login-sub{font-size:13px;color:var(--ink3);margin-bottom:30px;}
.role-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:26px;}
.role-card{border:1px solid var(--border);border-radius:10px;padding:13px 14px;cursor:pointer;transition:all 0.15s;}
.role-card:hover{border-color:var(--p400);}
.role-card.sel{border-color:var(--p600);background:var(--p50);}
.role-icon{width:30px;height:30px;border-radius:8px;background:var(--surface2);display:flex;align-items:center;justify-content:center;margin-bottom:8px;}
.role-card.sel .role-icon{background:var(--p100);}
.role-title{font-size:13px;font-weight:500;color:var(--ink);}
.role-desc{font-size:11px;color:var(--ink3);margin-top:1px;}
.fg{margin-bottom:16px;}
.fl{display:block;font-size:10px;letter-spacing:0.07em;text-transform:uppercase;color:var(--ink3);font-weight:500;margin-bottom:5px;}
.fi{width:100%;height:42px;padding:0 14px;border-radius:9px;border:1px solid var(--border);background:var(--surface);font-family:'DM Sans',sans-serif;font-size:14px;color:var(--ink);outline:none;transition:border 0.15s;}
.fi:focus{border-color:var(--p600);background:#fff;}
.btn-login{width:100%;height:44px;background:var(--p900);color:#fff;border:none;border-radius:10px;font-family:'DM Sans',sans-serif;font-size:14px;font-weight:500;cursor:pointer;margin-top:8px;display:flex;align-items:center;justify-content:center;gap:8px;transition:background 0.15s;}
.btn-login:hover{background:var(--p800);}
.login-foot{text-align:center;font-size:12px;color:var(--ink3);margin-top:18px;}
.login-foot span{color:var(--p600);cursor:pointer;}

/* ── APP SHELL ── */
.app{display:grid;grid-template-columns:230px 1fr;min-height:100vh;}
.sidebar{background:var(--p900);color:#fff;display:flex;flex-direction:column;height:100vh;position:sticky;top:0;}
.sb-logo{padding:26px 20px 16px;border-bottom:1px solid rgba(255,255,255,0.08);}
.sb-wm{font-family:'Cormorant Garamond',serif;font-size:20px;font-weight:500;color:#fff;letter-spacing:0.02em;}
.sb-ws{font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:rgba(255,255,255,0.35);margin-top:2px;}
.branch-switcher{padding:10px 12px;margin:10px;}
.branch-btn{width:100%;padding:9px 12px;border-radius:9px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.06);color:rgba(255,255,255,0.7);font-family:'DM Sans',sans-serif;font-size:12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:all 0.15s;}
.branch-btn:hover{background:rgba(255,255,255,0.1);}
.branch-dot{width:7px;height:7px;border-radius:50%;background:var(--p200);flex-shrink:0;margin-right:8px;}
.branch-name{font-weight:500;color:#fff;}
.branch-menu{display:none;margin-top:4px;background:var(--p800);border-radius:8px;overflow:hidden;border:1px solid rgba(255,255,255,0.1);}
.branch-menu.open{display:block;}
.branch-opt{padding:9px 14px;font-size:12px;color:rgba(255,255,255,0.7);cursor:pointer;transition:background 0.1s;}
.branch-opt:hover{background:rgba(255,255,255,0.08);color:#fff;}
.branch-opt.active{color:#fff;font-weight:500;}
.nav-sec{padding:16px 14px 3px;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:rgba(255,255,255,0.28);}
.ni{display:flex;align-items:center;gap:9px;padding:8px 12px;margin:1px 8px;border-radius:8px;cursor:pointer;font-size:13px;color:rgba(255,255,255,0.58);transition:all 0.12s;}
.ni:hover{background:rgba(255,255,255,0.08);color:#fff;}
.ni.active{background:rgba(255,255,255,0.13);color:#fff;font-weight:500;}
.sb-space{flex:1;}
.sb-user{padding:14px 12px;border-top:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;gap:9px;}
.sb-av{width:32px;height:32px;border-radius:50%;background:var(--p600);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:500;color:#fff;flex-shrink:0;}
.sb-nm{font-size:12.5px;color:#fff;font-weight:500;}
.sb-rl{font-size:10px;color:rgba(255,255,255,0.38);}
.sb-logout{margin-left:auto;background:none;border:none;cursor:pointer;color:rgba(255,255,255,0.3);padding:4px;}
.sb-logout:hover{color:rgba(255,255,255,0.75);}

/* ── MAIN ── */
.main{display:flex;flex-direction:column;}
.topbar{background:#fff;border-bottom:1px solid var(--border);padding:0 26px;height:58px;display:flex;align-items:center;justify-content:space-between;}
.topbar-title{font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:500;color:var(--ink);}
.topbar-right{display:flex;gap:9px;align-items:center;}
.search-box{display:flex;align-items:center;gap:7px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:0 12px;height:36px;width:210px;}
.search-box input{background:none;border:none;outline:none;font-family:'DM Sans',sans-serif;font-size:13px;color:var(--ink);width:100%;}
.search-box input::placeholder{color:var(--ink3);}
.btn{height:34px;padding:0 14px;border-radius:8px;border:1px solid var(--border);background:#fff;font-family:'DM Sans',sans-serif;font-size:12.5px;font-weight:500;color:var(--ink2);cursor:pointer;display:flex;align-items:center;gap:5px;transition:all 0.12s;}
.btn:hover{background:var(--surface2);}
.btn-p{background:var(--p900);color:#fff;border-color:var(--p900);}
.btn-p:hover{background:var(--p800);}
.content{padding:22px 26px;flex:1;}
.stats-row{display:grid;grid-template-columns:repeat(4,1fr);gap:13px;margin-bottom:20px;}
.stat-card{background:#fff;border:1px solid var(--border);border-radius:12px;padding:16px 18px;}
.stat-acc{width:26px;height:3px;border-radius:2px;margin-bottom:8px;}
.stat-lbl{font-size:10px;letter-spacing:0.07em;text-transform:uppercase;color:var(--ink3);margin-bottom:5px;}
.stat-val{font-family:'Cormorant Garamond',serif;font-size:28px;font-weight:400;color:var(--ink);}
.stat-d{font-size:11px;margin-top:3px;}
.dg{color:#085041;}.dr{color:#993C1D;}
.two-col{display:grid;grid-template-columns:1fr 310px;gap:16px;}
.card{background:#fff;border:1px solid var(--border);border-radius:12px;overflow:hidden;}
.card-hd{padding:14px 18px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;}
.card-title{font-size:13.5px;font-weight:500;color:var(--ink);}
.card-sub{font-size:11px;color:var(--ink3);margin-top:1px;}
.badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:6px;font-size:11px;font-weight:500;}
.bp{background:var(--p50);color:var(--p800);}
.ba{background:var(--amber-light);color:var(--amber);}
.bt{background:var(--teal-light);color:var(--teal);}
.bg-badge{background:#F1EFE8;color:#444441;}
.br-badge{background:var(--red-light);color:var(--red);}

/* ── PATIENT TABLE ── */
.pt-tbl{width:100%;border-collapse:collapse;table-layout:fixed;}
.pt-tbl th{text-align:left;font-size:10px;letter-spacing:0.05em;text-transform:uppercase;color:var(--ink3);font-weight:500;padding:9px 18px;border-bottom:1px solid var(--border);background:var(--surface);}
.pt-tbl td{padding:11px 18px;font-size:13px;border-bottom:1px solid var(--border);color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pt-tbl tr:last-child td{border-bottom:none;}
.pt-tbl tr:hover td{background:var(--p50);cursor:pointer;}
.pt-name{font-weight:500;color:var(--ink);display:flex;align-items:center;gap:8px;}
.pt-av{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:500;flex-shrink:0;}

/* ── RIGHT COL ── */
.right-col{display:flex;flex-direction:column;gap:14px;}
.appt-item{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--border);}
.appt-item:last-child{border-bottom:none;}
.appt-time{text-align:center;min-width:36px;}
.appt-hr{font-size:12px;font-weight:500;color:var(--p600);}
.appt-ap{font-size:10px;color:var(--ink3);}
.appt-dot{width:7px;height:7px;border-radius:50%;margin:3px auto 0;}
.appt-n{font-size:13px;font-weight:500;color:var(--ink);}
.appt-r{font-size:11px;color:var(--ink3);margin-top:1px;}
.mini-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;padding:14px 18px;}
.mini-s{background:var(--surface);border-radius:9px;padding:12px;}
.mini-v{font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:400;color:var(--ink);}
.mini-l{font-size:10px;color:var(--ink3);margin-top:2px;}

/* ── DETAIL PANEL ── */
.detail-root{display:grid;grid-template-columns:1fr 0px;transition:grid-template-columns 0.25s;}
.detail-root.open{grid-template-columns:1fr 390px;}
.detail-pane{background:#fff;border-left:1px solid var(--border);overflow:hidden;opacity:0;transition:opacity 0.2s;}
.detail-root.open .detail-pane{opacity:1;overflow-y:auto;}
.det-top{background:var(--p900);padding:18px 20px;position:relative;}
.det-av{width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,0.15);display:flex;align-items:center;justify-content:center;font-family:'Cormorant Garamond',serif;font-size:20px;font-weight:400;color:#fff;margin-bottom:10px;}
.det-name{font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:400;color:#fff;}
.det-meta{font-size:11px;color:rgba(255,255,255,0.5);margin-top:3px;}
.det-close{position:absolute;top:14px;right:14px;background:rgba(255,255,255,0.12);border:none;color:#fff;width:28px;height:28px;border-radius:50%;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;}
.det-sec{padding:13px 20px;border-bottom:1px solid var(--border);}
.det-sec-t{font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:var(--ink3);margin-bottom:9px;}
.det-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.df-l{font-size:10px;color:var(--ink3);}
.df-v{font-size:13px;font-weight:500;color:var(--ink);margin-top:2px;word-break:break-word;}
.allergy-tags{display:flex;flex-wrap:wrap;gap:5px;}
.atag{padding:3px 9px;border-radius:20px;font-size:11px;font-weight:500;}
.tl-item{display:flex;gap:10px;padding:5px 0;}
.tl-dc{display:flex;flex-direction:column;align-items:center;}
.tl-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;margin-top:3px;}
.tl-line{width:1px;background:var(--border);flex:1;min-height:10px;margin:3px 0;}
.tl-t{font-size:12.5px;font-weight:500;color:var(--ink);}
.tl-d{font-size:11px;color:var(--ink3);}
.rx-c{background:var(--p50);border-radius:9px;padding:12px 14px;margin-top:4px;}
.rx-eye{font-size:11px;font-weight:500;color:var(--p800);margin-bottom:6px;}
.rx-vals{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;}
.rx-vl{font-size:10px;color:var(--ink3);text-align:center;}
.rx-vn{font-size:12.5px;font-weight:500;color:var(--p800);text-align:center;}

/* ── MODAL ── */
.modal-wrap{display:none;position:fixed;inset:0;z-index:200;background:rgba(30,24,50,0.45);align-items:center;justify-content:center;}
.modal-wrap.open{display:flex;}
.modal-box{background:#fff;border-radius:14px;width:540px;max-height:90vh;overflow-y:auto;}
.modal-hd{padding:20px 24px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;}
.modal-title{font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:400;}
.modal-close{background:none;border:1px solid var(--border);border-radius:50%;width:28px;height:28px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--ink3);font-size:14px;}
.modal-body{padding:18px 24px;}
.f-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;}
.f-row-1{grid-template-columns:1fr;}
.f-field{display:flex;flex-direction:column;gap:4px;}
.f-lbl{font-size:10px;letter-spacing:0.06em;text-transform:uppercase;color:var(--ink3);font-weight:500;}
.f-inp{height:36px;padding:0 11px;border-radius:8px;border:1px solid var(--border);background:var(--surface);font-family:'DM Sans',sans-serif;font-size:13px;color:var(--ink);outline:none;transition:border 0.12s;}
.f-inp:focus{border-color:var(--p600);background:#fff;}
.f-ta{padding:8px 11px;min-height:68px;resize:vertical;border-radius:8px;border:1px solid var(--border);background:var(--surface);font-family:'DM Sans',sans-serif;font-size:13px;color:var(--ink);outline:none;transition:border 0.12s;}
.f-ta:focus{border-color:var(--p600);background:#fff;}
.sec-div{font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:var(--p600);padding:12px 0 7px;border-top:1px solid var(--border);margin-top:4px;display:flex;align-items:center;gap:7px;}
.modal-ft{padding:14px 24px;border-top:1px solid var(--border);display:flex;justify-content:flex-end;gap:9px;}

/* ── DATE PICKER ── */
.dp-wrap{position:relative;}
.dp-btn{width:100%;height:36px;padding:0 11px;border-radius:8px;border:1px solid var(--border);background:var(--surface);font-family:'DM Sans',sans-serif;font-size:13px;color:var(--ink3);cursor:pointer;display:flex;align-items:center;justify-content:space-between;outline:none;transition:border 0.12s;}
.dp-btn.chosen{color:var(--ink);}
.dp-btn:focus,.dp-btn.open{border-color:var(--p600);background:#fff;}
.dp-cal{display:none;position:absolute;top:calc(100% + 5px);left:0;z-index:300;background:#fff;border:1px solid var(--border);border-radius:12px;padding:14px;width:270px;box-shadow:0 8px 30px rgba(38,33,92,0.12);}
.dp-cal.vis{display:block;}
.dp-yr-strip{display:flex;gap:5px;overflow-x:auto;padding-bottom:5px;margin-bottom:10px;}
.dp-yr-strip::-webkit-scrollbar{height:3px;}
.dp-yr-strip::-webkit-scrollbar-thumb{background:var(--p200);border-radius:3px;}
.dp-yr{flex-shrink:0;padding:3px 10px;border-radius:6px;border:1px solid var(--border);font-size:12px;background:#fff;cursor:pointer;color:var(--ink2);font-family:'DM Sans',sans-serif;}
.dp-yr:hover{background:var(--surface2);}
.dp-yr.sel{background:var(--p900);color:#fff;border-color:var(--p900);}
.dp-nav{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px;}
.dp-nav-btn{background:none;border:1px solid var(--border);border-radius:6px;width:26px;height:26px;cursor:pointer;font-size:14px;color:var(--ink2);display:flex;align-items:center;justify-content:center;}
.dp-nav-btn:hover{background:var(--surface2);}
.dp-my{font-size:13px;font-weight:500;color:var(--ink);}
.dp-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;}
.dp-dh{font-size:10px;color:var(--ink3);text-align:center;padding:3px 0;font-weight:500;}
.dp-d{font-size:12px;text-align:center;padding:5px 2px;border-radius:6px;cursor:pointer;color:var(--ink2);}
.dp-d:hover{background:var(--p50);color:var(--p800);}
.dp-d.today{background:var(--surface2);font-weight:500;}
.dp-d.sel{background:var(--p900);color:#fff;}
.dp-d.other{color:#D3D1C7;}
</style>
</head>
<body>

<!-- ══ LOGIN ══════════════════════════════════════════════════ -->
<div id="loginScreen" class="screen active">
<div class="login-wrap">
  <div class="login-left">
    <div class="login-orb1"></div><div class="login-orb2"></div><div class="login-orb3"></div>
    <div><div class="brand-mark">Optic Zone</div><div class="brand-sub">Clinical Management Suite</div></div>
    <div class="login-hero">
      <div class="login-headline">Clear vision,<br>refined care.</div>
      <div class="login-tagline">Patient records, optical prescriptions, appointments and full clinical history — elegantly unified across all branches.</div>
      <div class="login-stats">
        <div class="l-stat"><div class="l-stat-n">1,284</div><div class="l-stat-l">Active patients</div></div>
        <div class="l-stat"><div class="l-stat-n">94%</div><div class="l-stat-l">Attendance rate</div></div>
        <div class="l-stat"><div class="l-stat-n">2</div><div class="l-stat-l">Branch locations</div></div>
        <div class="l-stat"><div class="l-stat-n">4.8★</div><div class="l-stat-l">Patient satisfaction</div></div>
      </div>
    </div>
    <div style="font-size:11px;color:rgba(255,255,255,0.2);">© 2026 Optic Zone Opticians</div>
  </div>
  <div class="login-right">
    <div class="login-form-box">
      <div class="login-title">Welcome back</div>
      <div class="login-sub">Sign in to the Optic Zone clinical suite</div>
      <div class="role-grid">
        <div class="role-card sel" onclick="selectRole(this,'Optometrist')">
          <div class="role-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#534AB7" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/></svg></div>
          <div class="role-title">Optometrist</div><div class="role-desc">Clinical access</div>
        </div>
        <div class="role-card" onclick="selectRole(this,'Receptionist')">
          <div class="role-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7c758f" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
          <div class="role-title">Receptionist</div><div class="role-desc">Front desk access</div>
        </div>
      </div>
      <div class="fg"><label class="fl">Email address</label><input class="fi" type="email" placeholder="you@opticzone.co.zm" /></div>
      <div class="fg" style="margin-bottom:24px;"><label class="fl">Password</label><input class="fi" type="password" placeholder="••••••••" /></div>
      <button class="btn-login" onclick="doLogin()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
        Sign in
      </button>
      <div class="login-foot">Forgot password? <span>Reset here</span></div>
    </div>
  </div>
</div>
</div>

<!-- ══ DASHBOARD ══════════════════════════════════════════════ -->
<div id="dashScreen" class="screen">
<div class="app">
  <div class="sidebar">
    <div class="sb-logo"><div class="sb-wm">Optic Zone</div><div class="sb-ws">Clinical Suite</div></div>

    <div class="branch-switcher">
      <button class="branch-btn" onclick="toggleBranchMenu()">
        <div style="display:flex;align-items:center;gap:7px;"><div class="branch-dot"></div><span class="branch-name" id="branchLabel">Carousel Mall</span></div>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="branch-menu" id="branchMenu">
        <div class="branch-opt active" onclick="setBranch('carousel_mall','Carousel Mall',this)">Carousel Mall</div>
        <div class="branch-opt" onclick="setBranch('phi_mall','PHI Mall',this)">PHI Mall</div>
      </div>
    </div>

    <div class="nav-sec">Clinical</div>
    <div class="ni active" onclick="setNav(this)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      Patients
    </div>
    <div class="ni" onclick="setNav(this)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
      Appointments
    </div>
    <div class="ni" onclick="setNav(this)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>
      Prescriptions
    </div>
    <div class="ni" onclick="setNav(this)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
      Lab Results
    </div>
    <div class="nav-sec">Admin</div>
    <div class="ni" onclick="setNav(this)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
      Reports
    </div>
    <div class="ni" onclick="setNav(this)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M19.07 19.07l-1.41-1.41M4.93 19.07l1.41 1.41M12 2v2M12 20v2M2 12H4M20 12h2"/></svg>
      Settings
    </div>
    <div class="sb-space"></div>
    <div class="sb-user">
      <div class="sb-av" id="sbAv">DM</div>
      <div><div class="sb-nm" id="sbNm">Dr. Moyo</div><div class="sb-rl" id="sbRl">Optometrist</div></div>
      <button class="sb-logout" onclick="doLogout()">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
      </button>
    </div>
  </div>

  <div class="main">
    <div class="topbar">
      <div class="topbar-title" id="pageTitle">Patients — Carousel Mall</div>
      <div class="topbar-right">
        <div class="search-box">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7c758f" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" placeholder="Search patients..." id="srch" oninput="filterPt()" />
        </div>
        <button class="btn btn-p" onclick="openModal()">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New Patient
        </button>
      </div>
    </div>

    <div class="content">
      <div class="stats-row">
        <div class="stat-card"><div class="stat-acc" style="background:var(--p600)"></div><div class="stat-lbl">Total Patients</div><div class="stat-val" id="statTotal">—</div><div class="stat-d dg">This branch</div></div>
        <div class="stat-card"><div class="stat-acc" style="background:#378ADD"></div><div class="stat-lbl">Today's Appointments</div><div class="stat-val">9</div><div class="stat-d dg">3 remaining</div></div>
        <div class="stat-card"><div class="stat-acc" style="background:var(--amber)"></div><div class="stat-lbl">Pending Labs</div><div class="stat-val">7</div><div class="stat-d dr">2 urgent</div></div>
        <div class="stat-card"><div class="stat-acc" style="background:var(--coral)"></div><div class="stat-lbl">Rx Renewals Due</div><div class="stat-val">23</div><div class="stat-d dr">This week</div></div>
      </div>

      <div class="two-col">
        <div>
          <div class="detail-root" id="detailRoot">
            <div class="card">
              <div class="card-hd">
                <div><div class="card-title">Patient Registry</div><div class="card-sub" id="tableSubtitle">Carousel Mall branch · click a row to view</div></div>
                <div style="display:flex;gap:7px;">
                  <button class="btn" style="font-size:11px;height:28px;padding:0 10px;">Filter</button>
                  <button class="btn" style="font-size:11px;height:28px;padding:0 10px;">Export</button>
                </div>
              </div>
              <table class="pt-tbl">
                <thead><tr>
                  <th style="width:30%">Patient</th>
                  <th style="width:16%">DOB</th>
                  <th style="width:18%">Branch</th>
                  <th style="width:16%">Last Visit</th>
                  <th style="width:20%">Status</th>
                </tr></thead>
                <tbody id="ptBody"></tbody>
              </table>
            </div>
            <div class="detail-pane" id="detPane">
              <div class="det-top" style="position:relative;">
                <button class="det-close" onclick="closeDetail()">&#xd7;</button>
                <div class="det-av" id="dAv">JD</div>
                <div class="det-name" id="dName">Jane Doe</div>
                <div class="det-meta" id="dMeta">Female · DOB 1990-01-01</div>
                <div style="display:flex;gap:6px;margin-top:10px;" id="dBadges"></div>
              </div>
              <div class="det-sec">
                <div class="det-sec-t">Contact</div>
                <div class="det-grid">
                  <div><div class="df-l">Phone</div><div class="df-v" id="dPhone">—</div></div>
                  <div><div class="df-l">Email</div><div class="df-v" id="dEmail" style="font-size:11px;">—</div></div>
                  <div style="grid-column:span 2"><div class="df-l">Address</div><div class="df-v" id="dAddr">—</div></div>
                  <div style="grid-column:span 2"><div class="df-l">Emergency contact</div><div class="df-v" id="dEmerg">—</div></div>
                </div>
              </div>
              <div class="det-sec">
                <div class="det-sec-t">Allergies</div>
                <div class="allergy-tags" id="dAllergies"></div>
              </div>
              <div class="det-sec">
                <div class="det-sec-t">Illness &amp; Medical History</div>
                <div id="dHistory"></div>
                <div id="dMeds" style="margin-top:8px;font-size:12px;color:var(--ink3);"></div>
                <div id="dFamily" style="margin-top:6px;font-size:12px;color:var(--ink3);"></div>
              </div>
              <div class="det-sec">
                <div class="det-sec-t">Latest Prescription</div>
                <div class="rx-c">
                  <div class="rx-eye">Right Eye (OD)</div>
                  <div class="rx-vals">
                    <div><div class="rx-vl">SPH</div><div class="rx-vn">-2.25</div></div>
                    <div><div class="rx-vl">CYL</div><div class="rx-vn">-0.50</div></div>
                    <div><div class="rx-vl">AXIS</div><div class="rx-vn">180</div></div>
                    <div><div class="rx-vl">VA</div><div class="rx-vn">6/6</div></div>
                  </div>
                  <div style="border-top:1px solid rgba(83,74,183,0.12);margin-top:8px;padding-top:8px;">
                    <div class="rx-eye">Left Eye (OS)</div>
                    <div class="rx-vals">
                      <div><div class="rx-vl">SPH</div><div class="rx-vn">-1.75</div></div>
                      <div><div class="rx-vl">CYL</div><div class="rx-vn">-0.25</div></div>
                      <div><div class="rx-vl">AXIS</div><div class="rx-vn">175</div></div>
                      <div><div class="rx-vl">VA</div><div class="rx-vn">6/6</div></div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="det-sec" style="border-bottom:none;">
                <div style="display:flex;gap:8px;margin-top:4px;">
                  <button class="btn" style="flex:1;justify-content:center;font-size:12px;">Edit Record</button>
                  <button class="btn btn-p" style="flex:1;justify-content:center;font-size:12px;">Book Appointment</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="right-col">
          <div class="card">
            <div class="card-hd"><div><div class="card-title">Today's Schedule</div><div class="card-sub">April 4, 2026</div></div><span class="badge bp">9 appts</span></div>
            <div style="padding:2px 18px 8px;" id="schedList"></div>
          </div>
          <div class="card">
            <div class="card-hd"><div class="card-title">Branch Overview</div></div>
            <div class="mini-grid">
              <div class="mini-s"><div class="mini-v">94%</div><div class="mini-l">Attendance rate</div></div>
              <div class="mini-s"><div class="mini-v">4.8</div><div class="mini-l">Satisfaction</div></div>
              <div class="mini-s"><div class="mini-v">18m</div><div class="mini-l">Avg. wait</div></div>
              <div class="mini-s"><div class="mini-v">156</div><div class="mini-l">Exams / month</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
</div>

<!-- ══ NEW PATIENT MODAL ══════════════════════════════════════ -->
<div class="modal-wrap" id="modalWrap" onclick="maybeClose(event)">
  <div class="modal-box">
    <div class="modal-hd">
      <div class="modal-title">Register New Patient</div>
      <button class="modal-close" onclick="closeModal()">&#xd7;</button>
    </div>
    <div class="modal-body">
      <div class="f-row">
        <div class="f-field"><label class="f-lbl">First Name</label><input class="f-inp" id="mFN" placeholder="Jane" /></div>
        <div class="f-field"><label class="f-lbl">Last Name</label><input class="f-inp" id="mLN" placeholder="Doe" /></div>
      </div>
      <div class="f-row">
        <div class="f-field">
          <label class="f-lbl">Date of Birth</label>
          <div class="dp-wrap" id="dpWrap">
            <button type="button" class="dp-btn" id="dpBtn" onclick="toggleCal()">
              <span id="dpDisplay">Select date</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </button>
            <div class="dp-cal" id="dpCal">
              <div class="dp-yr-strip" id="dpYrStrip"></div>
              <div class="dp-nav">
                <button class="dp-nav-btn" onclick="dpPrev()">&#x2039;</button>
                <span class="dp-my" id="dpMY"></span>
                <button class="dp-nav-btn" onclick="dpNext()">&#x203a;</button>
              </div>
              <div class="dp-grid" id="dpGrid"></div>
            </div>
          </div>
        </div>
        <div class="f-field"><label class="f-lbl">Gender</label>
          <select class="f-inp" id="mGender"><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option></select>
        </div>
      </div>
      <div class="f-row">
        <div class="f-field"><label class="f-lbl">Phone</label><input class="f-inp" id="mPhone" placeholder="+260 97X XXX XXX" /></div>
        <div class="f-field"><label class="f-lbl">Email</label><input class="f-inp" id="mEmail" placeholder="patient@email.com" /></div>
      </div>
      <div class="f-row f-row-1">
        <div class="f-field"><label class="f-lbl">Address</label><input class="f-inp" id="mAddr" placeholder="Street, City" /></div>
      </div>
      <div class="f-row">
        <div class="f-field"><label class="f-lbl">Emergency Contact</label><input class="f-inp" id="mEmerg" placeholder="Name &amp; phone" /></div>
        <div class="f-field"><label class="f-lbl">Branch</label>
          <select class="f-inp" id="mBranch">
            <option value="carousel_mall">Carousel Mall</option>
            <option value="phi_mall">PHI Mall</option>
          </select>
        </div>
      </div>
      <div class="sec-div">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--p600)" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        Allergies
      </div>
      <div class="f-row f-row-1" style="margin-top:4px;">
        <div class="f-field"><label class="f-lbl">Known Allergies</label><input class="f-inp" id="mAllergies" placeholder="e.g. Penicillin, Latex, Sulfa drugs (comma-separated)" /></div>
      </div>
      <div class="sec-div" style="margin-top:4px;">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--p600)" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
        Medical &amp; Illness History
      </div>
      <div class="f-row f-row-1" style="margin-top:4px;">
        <div class="f-field"><label class="f-lbl">Current Conditions</label><input class="f-inp" id="mConds" placeholder="e.g. Myopia, Glaucoma, Hypertension" /></div>
      </div>
      <div class="f-row f-row-1">
        <div class="f-field"><label class="f-lbl">Past Illnesses / Surgeries</label><textarea class="f-ta" id="mPast" placeholder="e.g. Cataract surgery 2019, Diabetes resolved 2022..."></textarea></div>
      </div>
      <div class="f-row">
        <div class="f-field"><label class="f-lbl">Current Medications</label><input class="f-inp" id="mMeds" placeholder="e.g. Timolol 0.5%, Metformin" /></div>
        <div class="f-field"><label class="f-lbl">Family History</label><input class="f-inp" id="mFamily" placeholder="e.g. Glaucoma, Macular degeneration" /></div>
      </div>
    </div>
    <div class="modal-ft">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-p" onclick="savePatient()">Register Patient</button>
    </div>
  </div>
</div>

<script>
const COLORS=[
  {bg:'#EEEDFE',c:'#3C3489'},{bg:'#E6F1FB',c:'#185FA5'},
  {bg:'#FAEEDA',c:'#854F0B'},{bg:'#FAECE7',c:'#993C1D'},
  {bg:'#E1F5EE',c:'#085041'}
];
const ALLERGY_C=[
  {bg:'#FCEBEB',c:'#791F1F'},{bg:'#FAEEDA',c:'#633806'},
  {bg:'#FAECE7',c:'#712B13'},{bg:'#EEEDFE',c:'#3C3489'},
];
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS=['Su','Mo','Tu','We','Th','Fr','Sa'];

let patients = [];
let currentBranch = 'carousel_mall';
let currentBranchLabel = 'Carousel Mall';
let selectedRole = 'Optometrist';
let dpDate = new Date(2000, 0, 1);
let dpSelected = null;
let dpYearBase = 1980;

function ini(f,l){return(f[0]+l[0]).toUpperCase();}
function col(i){return COLORS[i%COLORS.length];}

function statusBadge(s){
  if(s==='active')return'<span class="badge bp">Active</span>';
  if(s==='follow-up')return'<span class="badge ba">Follow-up</span>';
  if(s==='inactive')return'<span class="badge bg-badge">Inactive</span>';
  return'<span class="badge bg-badge">'+s+'</span>';
}

function branchLabel(b){
  if(b==='carousel_mall')return'Carousel Mall';
  if(b==='phi_mall')return'PHI Mall';
  return b;
}

async function loadPatients(){
  try{
    const r = await fetch('/patients?branch='+currentBranch);
    patients = await r.json();
  }catch(e){
    patients = DEMO_PATIENTS.filter(p=>p.branch===currentBranch);
  }
  renderTable(patients);
  document.getElementById('statTotal').textContent = patients.length;
}

function renderTable(data){
  document.getElementById('ptBody').innerHTML = data.map((p,i)=>{
    const ci = patients.indexOf(p); const c = col(ci>=0?ci:i);
    const last = p.last_visit || p.created_at ? (p.last_visit||p.created_at||'').slice(0,10) : '—';
    return`<tr onclick="openDetail(${p.id})">
      <td><div class="pt-name"><div class="pt-av" style="background:${c.bg};color:${c.c}">${ini(p.first_name,p.last_name)}</div>${p.first_name} ${p.last_name}</div></td>
      <td>${p.dob||'—'}</td>
      <td><span class="badge bg-badge">${branchLabel(p.branch)}</span></td>
      <td>${last}</td>
      <td>${statusBadge(p.status||'active')}</td>
    </tr>`;
  }).join('');
}

function filterPt(){
  const q = document.getElementById('srch').value.toLowerCase();
  renderTable(patients.filter(p=>(p.first_name+' '+p.last_name).toLowerCase().includes(q)||(p.branch||'').toLowerCase().includes(q)||(p.email||'').toLowerCase().includes(q)));
}

function openDetail(id){
  const p = patients.find(x=>x.id===id); if(!p) return;
  const i = patients.indexOf(p); const c = col(i);
  document.getElementById('dAv').textContent = ini(p.first_name,p.last_name);
  document.getElementById('dName').textContent = p.first_name+' '+p.last_name;
  document.getElementById('dMeta').textContent = (p.gender||'Unknown')+' · DOB '+p.dob;
  document.getElementById('dBadges').innerHTML =
    `<span class="badge" style="background:rgba(255,255,255,0.15);color:rgba(255,255,255,0.85);font-size:10px;">${branchLabel(p.branch)}</span>`;
  document.getElementById('dPhone').textContent = p.phone||'—';
  document.getElementById('dEmail').textContent = p.email||'—';
  document.getElementById('dAddr').textContent = p.address||'—';
  document.getElementById('dEmerg').textContent = p.emergency_contact||'—';

  const allergies = p.allergies ? p.allergies.split(',').map(s=>s.trim()).filter(Boolean) : [];
  document.getElementById('dAllergies').innerHTML = allergies.length
    ? allergies.map((a,i)=>{const ac=ALLERGY_C[i%ALLERGY_C.length];return`<span class="atag" style="background:${ac.bg};color:${ac.c}">${a}</span>`;}).join('')
    : '<span style="font-size:12px;color:var(--ink3)">No known allergies</span>';

  const hist = p.history || (p.current_conditions ? p.current_conditions.split(',').map(s=>({title:s.trim(),date:'Active',color:'#534AB7'})) : []);
  document.getElementById('dHistory').innerHTML = hist.length ? hist.map((h,idx)=>`
    <div class="tl-item">
      <div class="tl-dc"><div class="tl-dot" style="background:${h.color||'#534AB7'}"></div>${idx<hist.length-1?'<div class="tl-line"></div>':''}</div>
      <div style="padding-bottom:5px"><div class="tl-t">${h.title}</div><div class="tl-d">${h.date}</div></div>
    </div>`).join('')
    : '<span style="font-size:12px;color:var(--ink3)">No recorded conditions</span>';

  document.getElementById('dMeds').textContent = p.current_medications ? 'Medications: ' + p.current_medications : '';
  document.getElementById('dFamily').textContent = p.family_history ? 'Family history: ' + p.family_history : '';

  document.getElementById('detailRoot').classList.add('open');
}

function closeDetail(){document.getElementById('detailRoot').classList.remove('open');}

function setNav(el){
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('active'));
  el.classList.add('active');
}

function selectRole(el,role){
  selectedRole=role;
  document.querySelectorAll('.role-card').forEach(c=>c.classList.remove('sel'));
  el.classList.add('sel');
}

function doLogin(){
  document.getElementById('loginScreen').classList.remove('active');
  document.getElementById('dashScreen').classList.add('active');
  loadPatients();
  renderSchedule();
}

function doLogout(){
  document.getElementById('dashScreen').classList.remove('active');
  document.getElementById('loginScreen').classList.add('active');
}

function toggleBranchMenu(){
  document.getElementById('branchMenu').classList.toggle('open');
}

function setBranch(val, label, el){
  currentBranch = val; currentBranchLabel = label;
  document.getElementById('branchLabel').textContent = label;
  document.getElementById('pageTitle').textContent = 'Patients — '+label;
  document.getElementById('tableSubtitle').textContent = label+' branch · click a row to view';
  document.querySelectorAll('.branch-opt').forEach(o=>o.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('branchMenu').classList.remove('open');
  closeDetail();
  loadPatients();
}

document.addEventListener('click',function(e){
  const menu = document.getElementById('branchMenu');
  const switcher = document.querySelector('.branch-switcher');
  if(menu.classList.contains('open') && !switcher.contains(e.target)){
    menu.classList.remove('open');
  }
  const dpCal = document.getElementById('dpCal');
  const dpWrap = document.getElementById('dpWrap');
  if(dpCal && dpCal.classList.contains('vis') && !dpWrap.contains(e.target)){
    dpCal.classList.remove('vis');
    document.getElementById('dpBtn').classList.remove('open');
  }
});

const SCHEDULE=[
  {time:'08:30',ampm:'AM',name:'Amara Banda',reason:'Annual eye exam',color:'var(--p400)'},
  {time:'09:15',ampm:'AM',name:'Kelvin Mutale',reason:'Glaucoma follow-up',color:'#BA7517'},
  {time:'10:00',ampm:'AM',name:'Precious Sakala',reason:'Paediatric screening',color:'#378ADD'},
  {time:'11:30',ampm:'AM',name:'Thandeka Mwale',reason:'Contact lens fitting',color:'var(--p400)'},
  {time:'02:00',ampm:'PM',name:'Emmanuel Lungu',reason:'Rx review',color:'#D85A30'},
];

function renderSchedule(){
  document.getElementById('schedList').innerHTML=SCHEDULE.map(a=>`
    <div class="appt-item">
      <div class="appt-time"><div class="appt-hr">${a.time}</div><div class="appt-ap">${a.ampm}</div><div class="appt-dot" style="background:${a.color}"></div></div>
      <div><div class="appt-n">${a.name}</div><div class="appt-r">${a.reason}</div></div>
    </div>`).join('');
}

function openModal(){
  document.getElementById('mBranch').value = currentBranch;
  initCal();
  document.getElementById('modalWrap').classList.add('open');
}
function closeModal(){document.getElementById('modalWrap').classList.remove('open');}
function maybeClose(e){if(e.target===document.getElementById('modalWrap'))closeModal();}

async function savePatient(){
  const dob = document.getElementById('dpDisplay').textContent;
  if(!document.getElementById('mFN').value||!document.getElementById('mLN').value||dob==='Select date'){
    alert('Please fill in first name, last name, and date of birth.'); return;
  }
  const body = {
    first_name: document.getElementById('mFN').value,
    last_name: document.getElementById('mLN').value,
    dob: dob,
    gender: document.getElementById('mGender').value,
    phone: document.getElementById('mPhone').value,
    email: document.getElementById('mEmail').value,
    address: document.getElementById('mAddr').value,
    emergency_contact: document.getElementById('mEmerg').value,
    allergies: document.getElementById('mAllergies').value,
    current_conditions: document.getElementById('mConds').value,
    past_illnesses: document.getElementById('mPast').value,
    current_medications: document.getElementById('mMeds').value,
    family_history: document.getElementById('mFamily').value,
    branch: document.getElementById('mBranch').value,
  };
  try{
    const r = await fetch('/patients', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const data = await r.json();
    patients.unshift({...data, status:'active', history:[]});
    renderTable(patients);
    document.getElementById('statTotal').textContent = patients.length;
    closeModal();
  }catch(e){alert('Could not save patient. Is the server running?');}
}

/* ── DATE PICKER ── */
function initCal(){
  dpDate = new Date(2000,0,1); dpSelected = null;
  document.getElementById('dpDisplay').textContent='Select date';
  document.getElementById('dpBtn').classList.remove('chosen');
  renderYrs(); renderCal();
}
function renderYrs(){
  const cur = dpDate.getFullYear();
  let html='';
  for(let y=1940;y<=new Date().getFullYear();y++){
    html+=`<button class="dp-yr${y===cur?' sel':''}" onclick="dpSetYr(${y})">${y}</button>`;
  }
  document.getElementById('dpYrStrip').innerHTML=html;
  setTimeout(()=>{
    const sel=document.querySelector('.dp-yr.sel');
    if(sel)sel.scrollIntoView({inline:'center',behavior:'instant'});
  },0);
}
function dpSetYr(y){dpDate=new Date(y,dpDate.getMonth(),1);renderYrs();renderCal();}
function renderCal(){
  document.getElementById('dpMY').textContent=MONTHS[dpDate.getMonth()]+' '+dpDate.getFullYear();
  const first=new Date(dpDate.getFullYear(),dpDate.getMonth(),1).getDay();
  const dim=new Date(dpDate.getFullYear(),dpDate.getMonth()+1,0).getDate();
  const today=new Date();
  let html=DAYS.map(d=>`<div class="dp-dh">${d}</div>`).join('');
  for(let i=0;i<first;i++)html+=`<div class="dp-d other"></div>`;
  for(let d=1;d<=dim;d++){
    const isT=today.getFullYear()===dpDate.getFullYear()&&today.getMonth()===dpDate.getMonth()&&today.getDate()===d;
    const isS=dpSelected&&dpSelected.getFullYear()===dpDate.getFullYear()&&dpSelected.getMonth()===dpDate.getMonth()&&dpSelected.getDate()===d;
    html+=`<div class="dp-d${isT?' today':''}${isS?' sel':''}" onclick="dpPick(${d})">${d}</div>`;
  }
  document.getElementById('dpGrid').innerHTML=html;
}
function dpPick(d){
  dpSelected=new Date(dpDate.getFullYear(),dpDate.getMonth(),d);
  const dd=String(d).padStart(2,'0'), mm=String(dpDate.getMonth()+1).padStart(2,'0');
  document.getElementById('dpDisplay').textContent=`${dpDate.getFullYear()}-${mm}-${dd}`;
  document.getElementById('dpBtn').classList.add('chosen');
  document.getElementById('dpCal').classList.remove('vis');
  document.getElementById('dpBtn').classList.remove('open');
  renderCal();
}
function dpPrev(){dpDate=new Date(dpDate.getFullYear(),dpDate.getMonth()-1,1);renderCal();}
function dpNext(){dpDate=new Date(dpDate.getFullYear(),dpDate.getMonth()+1,1);renderCal();}
function toggleCal(){
  const cal=document.getElementById('dpCal'), btn=document.getElementById('dpBtn');
  const opening=!cal.classList.contains('vis');
  cal.classList.toggle('vis');
  btn.classList.toggle('open',opening);
}

/* ── DEMO DATA (fallback when API unreachable) ── */
const DEMO_PATIENTS=[
  {id:1,first_name:'Amara',last_name:'Banda',dob:'1990-06-15',gender:'Female',phone:'+260 97 123 4567',email:'amara.banda@gmail.com',address:'Plot 12, Cairo Rd, Lusaka',emergency_contact:'Kenji Banda +260 97 765',branch:'carousel_mall',last_visit:'2026-03-18',status:'active',allergies:'Penicillin, Latex',history:[{title:'Myopia (moderate)',date:'Active · since 2018',color:'#534AB7'},{title:'Dry Eye Syndrome',date:'Managed · since 2021',color:'#BA7517'}]},
  {id:2,first_name:'Chisomo',last_name:'Phiri',dob:'1978-11-02',gender:'Male',phone:'+260 96 234 5678',email:'c.phiri@yahoo.com',address:'15 Addis Ababa Dr, Lusaka',emergency_contact:'Lina Phiri +260 96 876',branch:'carousel_mall',last_visit:'2026-02-05',status:'active',allergies:'Sulfa drugs',history:[{title:'Hypertension',date:'Active · since 2015',color:'#E24B4A'},{title:'Presbyopia',date:'Active · since 2020',color:'#534AB7'}]},
  {id:3,first_name:'Thandeka',last_name:'Mwale',dob:'2001-03-27',gender:'Female',phone:'+260 95 345 6789',email:'tmwale@outlook.com',address:'Kabulonga, Lusaka',emergency_contact:'Paul Mwale +260 95 987',branch:'carousel_mall',last_visit:'2026-04-01',status:'active',allergies:'',history:[{title:'Astigmatism',date:'Active · since 2019',color:'#534AB7'}]},
  {id:4,first_name:'Kelvin',last_name:'Mutale',dob:'1965-08-19',gender:'Male',phone:'+260 97 456 7890',email:'k.mutale@zamtel.co.zm',address:'Woodlands, Lusaka',emergency_contact:'Grace Mutale +260 97 098',branch:'carousel_mall',last_visit:'2025-12-20',status:'follow-up',allergies:'Aspirin, Codeine, Iodine contrast',history:[{title:'Glaucoma (open-angle)',date:'Active · since 2017',color:'#E24B4A'},{title:'Type 2 Diabetes',date:'Managed · since 2014',color:'#BA7517'}]},
  {id:5,first_name:'Natasha',last_name:'Zimba',dob:'1995-12-08',gender:'Female',phone:'+260 96 567 8901',email:'natasha.z@gmail.com',address:'Chilenje, Lusaka',emergency_contact:'Victor Zimba +260 96 109',branch:'phi_mall',last_visit:'2026-03-30',status:'active',allergies:'None known',history:[{title:'Myopia (mild)',date:'Active · since 2016',color:'#534AB7'}]},
  {id:6,first_name:'Emmanuel',last_name:'Lungu',dob:'1988-04-14',gender:'Male',phone:'+260 95 678 9012',email:'e.lungu@gmail.com',address:'Garden Compound, Lusaka',emergency_contact:'Mary Lungu +260 95 210',branch:'phi_mall',last_visit:'2026-01-15',status:'inactive',allergies:'Amoxicillin',history:[{title:'Conjunctivitis (recurrent)',date:'Resolved · 2023',color:'#888780'}]},
  {id:7,first_name:'Precious',last_name:'Sakala',dob:'2010-09-03',gender:'Female',phone:'+260 97 789 0123',email:'sakala.family@gmail.com',address:'Ibex Hill, Lusaka',emergency_contact:'John Sakala +260 97 321',branch:'phi_mall',last_visit:'2026-03-10',status:'active',allergies:'Pollen (seasonal)',history:[{title:'Myopia (progressive)',date:'Active · since 2022',color:'#534AB7'}]},
];
</script>
</body>
</html>"""

# ── Server ────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)

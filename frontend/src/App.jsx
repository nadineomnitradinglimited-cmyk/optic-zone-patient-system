import { useState, useRef, useEffect } from "react";

const API_URL = "http://localhost:8000";

// ── Auth config ───────────────────────────────────────────────────────────────
const USERS = [
  { id: "carousel", password: "carousel123", role: "branch", branch: "carousel", label: "Optic Zone Optician Carousel" },
  { id: "phi",      password: "phi123",       role: "branch", branch: "phi",      label: "Optic Zone Optician PHI" },
  { id: "admin",    password: "admin2026",    role: "admin",  branch: null,       label: "Administrator" },
];

// ── Seed patients (branch-tagged) ─────────────────────────────────────────────
let nextId = 200;
const uid = () => ++nextId;

const seedPatients = [
  { id: 1, branch: "carousel", patient_code: "OZO-CAR-00001", first_name: "Eleanor", last_name: "Voss",   dob: "1968-03-14", gender: "Female", phone: "555-0101", email: "e.voss@email.com",  blood_type: "A+", address: "12 Maple St",  emergency_contact: "James Voss 555-0102" },
  { id: 2, branch: "carousel", patient_code: "OZO-CAR-00002", first_name: "Marcus",  last_name: "Obi",    dob: "1985-11-27", gender: "Male",   phone: "555-0201", email: "m.obi@email.com",   blood_type: "O-", address: "88 Pine Ave",  emergency_contact: "Adaeze Obi 555-0202" },
  { id: 3, branch: "phi",      patient_code: "OZO-PHI-00001", first_name: "Saoirse", last_name: "Dlamini",dob: "1992-07-22", gender: "Female", phone: "555-0301", email: "s.dlamini@email.com",blood_type: "B+", address: "5 Ocean Rd",   emergency_contact: "Tunde Dlamini 555-0302" },
  { id: 4, branch: "phi",      patient_code: "OZO-PHI-00002", first_name: "James",   last_name: "Phiri",  dob: "1975-01-09", gender: "Male",   phone: "555-0401", email: "j.phiri@email.com",  blood_type: "AB+",address: "22 Valley Ln", emergency_contact: "Grace Phiri 555-0402" },
];

const seedRecords = (pid) => ({
  prescriptions: { [pid]: [] },
  medical_history: { [pid]: [] },
  appointments: { [pid]: [] },
  lab_results: { [pid]: [] },
  diagnoses: { [pid]: [] },
  products: { [pid]: [] },
});

const buildInitialDb = () => {
  const base = { patients: seedPatients, prescriptions: {}, medical_history: {}, appointments: {}, lab_results: {}, diagnoses: {}, products: {} };
  seedPatients.forEach(p => {
    const r = seedRecords(p.id);
    Object.keys(r).forEach(k => { base[k][p.id] = r[k][p.id]; });
  });
  // Add some sample records
  base.prescriptions[1] = [{ id: 10, rx_code: "RX-CAR-001-2024", date: "2024-09-10", optometrist: "Dr. Amara Osei", od_sphere: "-3.25", od_cylinder: "-0.75", od_axis: "180", os_sphere: "-2.75", os_cylinder: "-0.50", os_axis: "175", add: "+1.00", pd: "63", notes: "Progressive lenses recommended" }];
  base.diagnoses[1] = [{ id: 11, diag_code: "DX-H52.1-001", icd_code: "H52.1", description: "Myopia — Bilateral", diagnosed_date: "2010-04-01", diagnosed_by: "Dr. Amara Osei", severity: "Moderate", notes: "" }];
  base.prescriptions[3] = [{ id: 12, rx_code: "RX-PHI-001-2024", date: "2024-11-20", optometrist: "Dr. Amara Osei", od_sphere: "-1.50", od_cylinder: "-1.00", od_axis: "090", os_sphere: "-1.25", os_cylinder: "-0.75", os_axis: "085", add: "", pd: "61", notes: "" }];
  return base;
};

// ── ICD-10 codes ──────────────────────────────────────────────────────────────
const ICD_CODES = [
  { code: "H52.1", desc: "Myopia" }, { code: "H52.0", desc: "Hypermetropia" },
  { code: "H52.2", desc: "Astigmatism" }, { code: "H52.4", desc: "Presbyopia" },
  { code: "H40.1", desc: "Open-angle Glaucoma" }, { code: "H25.9", desc: "Age-related Cataract" },
  { code: "H35.30", desc: "Macular Degeneration" }, { code: "E11.311", desc: "T2DM Diabetic Retinopathy" },
  { code: "H10.9", desc: "Conjunctivitis" }, { code: "H04.123", desc: "Dry Eye Syndrome" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
const age = (dob) => { const d = new Date(dob), now = new Date(); let a = now.getFullYear() - d.getFullYear(); if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };

const BRANCH_PREFIXES = { carousel: "CAR", phi: "PHI" };
const branchCounters = { carousel: 3, phi: 3 };
const genPatientCode = (branch) => { const p = BRANCH_PREFIXES[branch] || "GEN"; return `OZO-${p}-${String(branchCounters[branch]++ || 1).padStart(5, "0")}`; };
const genRxCode = (branch) => `RX-${BRANCH_PREFIXES[branch] || "XX"}-${String(uid()).padStart(3,"0")}-${new Date().getFullYear()}`;
const genApptCode = () => { const d = new Date(); return `APT-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}-${String(uid()).padStart(3,"0")}`; };
const genLabCode = () => `LAB-${String(uid()).padStart(3,"0")}`;
const genDiagCode = (icd) => `DX-${icd||"XX"}-${String(uid()).padStart(3,"0")}`;
const genProdCode = (cat) => `${cat==="Frames"?"FR":cat==="Contact Lenses"?"CL":"ACC"}-${String(uid()).padStart(5,"0")}`;

const TABS = ["Prescriptions","Diagnoses","Appointments","Labs","Products","History"];
const tabKey = { Prescriptions:"prescriptions", Diagnoses:"diagnoses", Appointments:"appointments", Labs:"lab_results", Products:"products", History:"medical_history" };

const STATUS_COLOR = { active:"#16a34a", scheduled:"#2563eb", completed:"#6b7280", resolved:"#9333ea", cancelled:"#ef4444" };
const SEV_COLOR    = { Mild:"#16a34a", Moderate:"#d97706", Severe:"#dc2626" };
const badge = (val, map) => { const c = (map||STATUS_COLOR)[val] || "#64748b"; return <span style={{ background:c+"18", color:c, border:`1px solid ${c}40`, borderRadius:20, padding:"2px 10px", fontSize:11, fontWeight:700 }}>{val}</span>; };

const BRANCH_COLOR = { carousel: "#7c3aed", phi: "#0891b2" };
const BRANCH_LABEL = { carousel: "Carousel", phi: "PHI" };

// ── Field configs ─────────────────────────────────────────────────────────────
const patientFields = [
  {key:"first_name",label:"First Name",required:true},{key:"last_name",label:"Last Name",required:true},
  {key:"dob",label:"Date of Birth",type:"date",required:true},{key:"gender",label:"Gender",type:"select",opts:["Male","Female","Non-binary","Other"]},
  {key:"blood_type",label:"Blood Type",type:"select",opts:["A+","A-","B+","B-","AB+","AB-","O+","O-"]},
  {key:"phone",label:"Phone"},{key:"email",label:"Email"},
  {key:"address",label:"Address",wide:true},{key:"emergency_contact",label:"Emergency Contact",wide:true},
];
const rxFields = [
  {key:"date",label:"Exam Date",type:"date",required:true},{key:"optometrist",label:"Optometrist"},
  {key:"od_sphere",label:"OD Sphere"},{key:"od_cylinder",label:"OD Cylinder"},{key:"od_axis",label:"OD Axis"},
  {key:"os_sphere",label:"OS Sphere"},{key:"os_cylinder",label:"OS Cylinder"},{key:"os_axis",label:"OS Axis"},
  {key:"add",label:"Add (NV)"},{key:"pd",label:"PD (mm)"},{key:"notes",label:"Notes",wide:true},
];
const apptFields = [
  {key:"appointment_date",label:"Date",type:"date",required:true},{key:"appointment_time",label:"Time",type:"time"},
  {key:"optometrist",label:"Optometrist"},{key:"reason",label:"Reason"},
  {key:"status",label:"Status",type:"select",opts:["scheduled","completed","cancelled"]},{key:"notes",label:"Notes",wide:true},
];
const labFields = [
  {key:"test_name",label:"Test Name",required:true},{key:"result",label:"Result"},
  {key:"unit",label:"Unit"},{key:"reference_range",label:"Reference Range"},
  {key:"test_date",label:"Test Date",type:"date"},{key:"ordered_by",label:"Ordered By"},
];
const diagFields = [
  {key:"description",label:"Diagnosis",required:true},{key:"icd_code",label:"ICD-10 Code"},
  {key:"diagnosed_date",label:"Date",type:"date"},{key:"diagnosed_by",label:"Diagnosed By"},
  {key:"severity",label:"Severity",type:"select",opts:["Mild","Moderate","Severe"]},{key:"notes",label:"Notes",wide:true},
];
const historyFields = [
  {key:"condition",label:"Condition",required:true},{key:"icd_code",label:"ICD-10 Code"},
  {key:"onset_date",label:"Onset Date",type:"date"},
  {key:"status",label:"Status",type:"select",opts:["active","resolved","chronic"]},{key:"notes",label:"Notes",wide:true},
];
const productFields = [
  {key:"category",label:"Category",type:"select",opts:["Frames","Contact Lenses","Sunglasses","Accessories","Lenses"]},
  {key:"brand",label:"Brand",required:true},{key:"model",label:"Model / SKU"},
  {key:"color",label:"Color"},{key:"size",label:"Size / Specs"},
  {key:"price",label:"Price ($)"},{key:"dispensed_date",label:"Dispensed Date",type:"date"},
  {key:"notes",label:"Notes",wide:true},
];

// ── CSS ───────────────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=DM+Sans:wght@400;500;600&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'DM Sans', sans-serif; }
  ::-webkit-scrollbar { width: 5px; } ::-webkit-scrollbar-track { background: #f1f5f9; } ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
  input:focus, select:focus, textarea:focus { border-color: #3b82f6 !important; outline: none; box-shadow: 0 0 0 3px #3b82f620; }
  @keyframes fadeUp { from { opacity:0; transform:translateY(18px); } to { opacity:1; transform:translateY(0); } }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
  .login-card { animation: fadeUp 0.5s ease both; }
  .patient-row:hover { background: #f8fafc !important; }
`;

// ── Form Modal ────────────────────────────────────────────────────────────────
function FormModal({ title, fields, onSave, onClose, showIcd }) {
  const [form, setForm] = useState({});
  const [selIcd, setSelIcd] = useState(null);
  const set = (k,v) => setForm(f => ({...f,[k]:v}));
  const pickIcd = (code,desc) => { setSelIcd(code); set("icd_code",code); if(!form.description&&!form.condition){set("description",desc);set("condition",desc);} };
  const wide = fields.filter(f=>f.wide), normal = fields.filter(f=>!f.wide);
  return (
    <div style={{position:"fixed",inset:0,background:"#00000066",display:"flex",alignItems:"center",justifyContent:"center",zIndex:999}} onClick={onClose}>
      <div style={{background:"#fff",borderRadius:14,padding:26,width:580,maxWidth:"96vw",maxHeight:"90vh",overflowY:"auto",boxShadow:"0 24px 64px #0004",fontFamily:"'DM Sans',sans-serif"}} onClick={e=>e.stopPropagation()}>
        <div style={{fontSize:16,fontWeight:800,color:"#0f172a",marginBottom:18,fontFamily:"'Sora',sans-serif"}}>{title}</div>
        {showIcd && (
          <div style={{background:"#f8fafc",border:"1.5px solid #e2e8f0",borderRadius:8,padding:10,marginBottom:14}}>
            <div style={{fontSize:10,fontWeight:700,color:"#64748b",marginBottom:7,textTransform:"uppercase",letterSpacing:.6}}>Quick ICD-10 Codes</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
              {ICD_CODES.map(c => <button key={c.code} title={c.desc} onClick={()=>pickIcd(c.code,c.desc)} style={{padding:"3px 8px",borderRadius:5,fontSize:10,fontWeight:600,cursor:"pointer",border:"1.5px solid",borderColor:selIcd===c.code?"#2563eb":"#e2e8f0",background:selIcd===c.code?"#eff6ff":"#fff",color:selIcd===c.code?"#2563eb":"#475569",fontFamily:"monospace"}}>{c.code}</button>)}
            </div>
          </div>
        )}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14}}>
          {normal.map(f => (
            <div key={f.key} style={{display:"flex",flexDirection:"column",gap:4}}>
              <label style={{fontSize:10,fontWeight:700,color:"#475569",letterSpacing:.4,textTransform:"uppercase"}}>{f.label}{f.required?" *":""}</label>
              {f.type==="select" ? <select style={{border:"1.5px solid #e2e8f0",borderRadius:7,padding:"8px 10px",fontSize:13,color:"#1e293b",background:"#f8fafc",fontFamily:"'DM Sans',sans-serif"}} value={form[f.key]||""} onChange={e=>set(f.key,e.target.value)}><option value="">Select…</option>{f.opts.map(o=><option key={o} value={o}>{o}</option>)}</select>
              : <input style={{border:"1.5px solid #e2e8f0",borderRadius:7,padding:"8px 10px",fontSize:13,color:"#1e293b",background:"#f8fafc",fontFamily:"'DM Sans',sans-serif"}} type={f.type||"text"} value={form[f.key]||""} onChange={e=>set(f.key,e.target.value)} />}
            </div>
          ))}
        </div>
        {wide.map(f => (
          <div key={f.key} style={{display:"flex",flexDirection:"column",gap:4,marginBottom:12}}>
            <label style={{fontSize:10,fontWeight:700,color:"#475569",letterSpacing:.4,textTransform:"uppercase"}}>{f.label}</label>
            <textarea style={{border:"1.5px solid #e2e8f0",borderRadius:7,padding:"8px 10px",fontSize:13,color:"#1e293b",background:"#f8fafc",resize:"vertical",minHeight:56,fontFamily:"'DM Sans',sans-serif"}} value={form[f.key]||""} onChange={e=>set(f.key,e.target.value)} />
          </div>
        ))}
        <div style={{display:"flex",gap:10,justifyContent:"flex-end",marginTop:8}}>
          <button style={{background:"#f1f5f9",color:"#475569",border:"none",borderRadius:8,padding:"8px 18px",fontSize:13,fontWeight:700,cursor:"pointer"}} onClick={onClose}>Cancel</button>
          <button style={{background:"linear-gradient(135deg,#2563eb,#1d4ed8)",color:"#fff",border:"none",borderRadius:8,padding:"8px 20px",fontSize:13,fontWeight:700,cursor:"pointer"}} onClick={()=>{onSave(form);onClose();}}>Save Record</button>
        </div>
      </div>
    </div>
  );
}

// ── Section Card ──────────────────────────────────────────────────────────────
function SectionCard({ item, tab }) {
  const code = item.rx_code||item.appt_code||item.test_code||item.diag_code||item.product_code||item.icd_code||"";
  const G = ({label,val,mono,green}) => (
    <div><div style={{fontSize:10,color:"#94a3b8",fontWeight:700,textTransform:"uppercase",letterSpacing:.6,marginBottom:3}}>{label}</div>
    <div style={{fontSize:13,color:green?"#16a34a":mono?"#2563eb":"#1e293b",fontWeight:600,fontFamily:mono?"monospace":"inherit"}}>{val||"—"}</div></div>
  );
  return (
    <div style={{background:"#fff",borderRadius:10,border:"1.5px solid #e2e8f0",padding:"16px 20px",marginBottom:12}}>
      {code && <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12,paddingBottom:10,borderBottom:"1px solid #f1f5f9"}}>
        <span style={{fontFamily:"monospace",fontSize:11,color:"#3b82f6",fontWeight:700,background:"#eff6ff",padding:"3px 8px",borderRadius:5}}>{code}</span>
        <span>{item.status && badge(item.status,STATUS_COLOR)}{item.severity && badge(item.severity,SEV_COLOR)}</span>
      </div>}
      {tab==="Prescriptions" && <>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:"10px 18px"}}>
          <G label="Date" val={item.date}/><G label="Optometrist" val={item.optometrist}/><G label="PD" val={item.pd?" mm":""}/><G label="Add" val={item.add}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:8,marginTop:10}}>
          {[["OD Sph",item.od_sphere],["OD Cyl",item.od_cylinder],["OD Axis",item.od_axis],["OS Sph",item.os_sphere],["OS Cyl",item.os_cylinder],["OS Axis",item.os_axis]].map(([l,v])=>(
            <div key={l} style={{background:"#f8fafc",borderRadius:6,padding:"6px 8px",textAlign:"center"}}>
              <div style={{fontSize:9,color:"#94a3b8",fontWeight:700,textTransform:"uppercase"}}>{l}</div>
              <div style={{fontSize:14,color:"#0f172a",fontWeight:700,marginTop:2}}>{v||"—"}</div>
            </div>
          ))}
        </div>
        {item.notes && <div style={{marginTop:10,fontSize:12,color:"#64748b"}}>📝 {item.notes}</div>}
      </>}
      {tab==="Diagnoses" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:"10px 18px"}}>
        <G label="Diagnosis" val={item.description}/><G label="ICD-10" val={item.icd_code} mono/><G label="Date" val={item.diagnosed_date}/><G label="By" val={item.diagnosed_by}/>
        {item.notes && <div style={{gridColumn:"1/-1"}}><G label="Notes" val={item.notes}/></div>}
      </div>}
      {tab==="Appointments" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:"10px 18px"}}>
        <G label="Date" val={item.appointment_date}/><G label="Time" val={item.appointment_time}/><G label="Optometrist" val={item.optometrist}/><G label="Reason" val={item.reason}/>
        {item.notes && <div style={{gridColumn:"1/-1"}}><G label="Notes" val={item.notes}/></div>}
      </div>}
      {tab==="Labs" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:"10px 18px"}}>
        <G label="Test" val={item.test_name}/><G label="Result" val={`${item.result||""} ${item.unit||""}`}/><G label="Ref Range" val={item.reference_range}/><G label="Date" val={item.test_date}/><G label="Ordered By" val={item.ordered_by}/>
      </div>}
      {tab==="Products" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:"10px 18px"}}>
        <G label="Category" val={item.category}/><G label="Brand/Model" val={`${item.brand||""} ${item.model||""}`}/><G label="Color" val={item.color}/><G label="Size" val={item.size}/><G label="Price" val={item.price?`$${item.price}`:""} green/><G label="Dispensed" val={item.dispensed_date}/>
        {item.notes && <div style={{gridColumn:"1/-1"}}><G label="Notes" val={item.notes}/></div>}
      </div>}
      {tab==="History" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:"10px 18px"}}>
        <G label="Condition" val={item.condition}/><G label="ICD-10" val={item.icd_code} mono/><G label="Onset" val={item.onset_date}/><div>{badge(item.status,STATUS_COLOR)}</div>
        {item.notes && <div style={{gridColumn:"1/-1"}}><G label="Notes" val={item.notes}/></div>}
      </div>}
    </div>
  );
}

// ── Admin Overview ────────────────────────────────────────────────────────────
function AdminOverview({ patients }) {
  const carPts = patients.filter(p=>p.branch==="carousel");
  const phiPts = patients.filter(p=>p.branch==="phi");
  const Stat = ({label,val,color,icon}) => (
    <div style={{background:"linear-gradient(135deg,#fff 0%,#f8fafc 100%)",borderRadius:16,border:"1.5px solid #e2e8f0",padding:"20px 24px",flex:1,minWidth:140,boxShadow:"0 4px 20px #00000008",transition:"all 0.3s ease",cursor:"pointer"}} onMouseEnter={e=>e.target.style.transform="translateY(-2px)"} onMouseLeave={e=>e.target.style.transform="translateY(0)"}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
        <div style={{width:32,height:32,borderRadius:10,background:`linear-gradient(135deg,${color}20,${color}40)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>{icon}</div>
        <div style={{fontSize:11,color:"#94a3b8",fontWeight:700,textTransform:"uppercase",letterSpacing:.6}}>{label}</div>
      </div>
      <div style={{fontSize:32,fontWeight:800,color:color,fontFamily:"'Sora',sans-serif"}}>{val}</div>
    </div>
  );
  return (
    <div style={{padding:32,overflowY:"auto",flex:1,background:"linear-gradient(135deg,#f8fafc 0%,#f1f5f9 100%)",minHeight:"100vh"}}>
      {/* Header */}
      <div style={{textAlign:"center",marginBottom:40}}>
        <div style={{width:80,height:80,borderRadius:"50%",background:"linear-gradient(135deg,#3b82f6,#1d4ed8)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:36,margin:"0 auto 20px",boxShadow:"0 12px 40px #3b82f644"}}>👁</div>
        <div style={{fontSize:28,fontWeight:800,color:"#0f172a",fontFamily:"'Sora',sans-serif",marginBottom:8}}>Admin Dashboard</div>
        <div style={{fontSize:16,color:"#64748b",fontWeight:500}}>Comprehensive overview across all branches</div>
        <div style={{width:60,height:4,background:"linear-gradient(90deg,#3b82f6,#7c3aed)",borderRadius:2,margin:"16px auto"}}/>
      </div>

      {/* Stats Grid */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:20,marginBottom:40}}>
        <Stat label="Total Patients" val={patients.length} color="#2563eb" icon="👥"/>
        <Stat label="Carousel Patients" val={carPts.length} color="#7c3aed" icon="🏢"/>
        <Stat label="PHI Patients" val={phiPts.length} color="#0891b2" icon="🏥"/>
      </div>

      {/* Branch Sections */}
      {[{branch:"carousel",label:"Optic Zone Optician Carousel",pts:carPts,color:"#7c3aed",bg:"linear-gradient(135deg,#f3f4f6,#e5e7eb)"},{branch:"phi",label:"Optic Zone Optician PHI",pts:phiPts,color:"#0891b2",bg:"linear-gradient(135deg,#f0f9ff,#e0f2fe)"}].map(b=>(
        <div key={b.branch} style={{background:b.bg,borderRadius:20,border:`2px solid ${b.color}22`,padding:28,marginBottom:24,boxShadow:"0 8px 32px #00000006",transition:"all 0.3s ease"}} onMouseEnter={e=>e.target.style.transform="translateY(-4px)"} onMouseLeave={e=>e.target.style.transform="translateY(0)"}>
          <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:20}}>
            <div style={{width:16,height:16,borderRadius:"50%",background:b.color,boxShadow:`0 0 20px ${b.color}40`}}/>
            <div style={{fontSize:18,fontWeight:700,color:"#0f172a",fontFamily:"'Sora',sans-serif"}}>{b.label}</div>
            <div style={{background:`linear-gradient(135deg,${b.color}18,${b.color}30)`,color:b.color,borderRadius:20,padding:"6px 14px",fontSize:12,fontWeight:700,marginLeft:"auto",border:`1px solid ${b.color}40`}}>
              {b.pts.length} patients
            </div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))",gap:16}}>
            {b.pts.map(p=>(
              <div key={p.id} style={{background:"#fff",borderRadius:12,padding:"16px 20px",border:"1px solid #e2e8f0",boxShadow:"0 2px 12px #00000004",transition:"all 0.2s ease",cursor:"pointer"}} onMouseEnter={e=>{e.target.style.transform="translateY(-2px)";e.target.style.boxShadow="0 4px 20px #00000008"}} onMouseLeave={e=>{e.target.style.transform="translateY(0)";e.target.style.boxShadow="0 2px 12px #00000004"}}>
                <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:10}}>
                  <div style={{width:36,height:36,borderRadius:"50%",background:`linear-gradient(135deg,${b.color}20,${b.color}40)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:b.color}}>{p.first_name[0]}{p.last_name[0]}</div>
                  <div>
                    <div style={{fontSize:14,fontWeight:700,color:"#0f172a"}}>{p.first_name} {p.last_name}</div>
                    <div style={{fontSize:10,color:b.color,fontWeight:700,fontFamily:"monospace",marginTop:2}}>{p.patient_code}</div>
                  </div>
                </div>
                <div style={{fontSize:12,color:"#64748b",marginBottom:6}}>{p.dob} · {p.phone}</div>
                <div style={{display:"flex",gap:6}}>
                  {p.blood_type && <span style={{background:"#fef2f2",border:"1px solid #fecaca",borderRadius:6,padding:"2px 8px",fontSize:10,color:"#dc2626",fontWeight:700}}>🩸 {p.blood_type}</span>}
                  <span style={{background:`${b.color}18`,border:`1px solid ${b.color}40`,borderRadius:6,padding:"2px 8px",fontSize:10,color:b.color,fontWeight:700}}>📍 {BRANCH_LABEL[p.branch]}</span>
                </div>
              </div>
            ))}
            {b.pts.length === 0 && (
              <div style={{gridColumn:"1/-1",textAlign:"center",padding:40,color:"#94a3b8",fontSize:14}}>
                <div style={{fontSize:32,marginBottom:8}}>📋</div>
                No patients registered yet
              </div>
            )}
          </div>
        </div>
      ))}

      {/* Footer */}
      <div style={{textAlign:"center",marginTop:40,padding:20,background:"rgba(255,255,255,0.8)",borderRadius:16,border:"1px solid #e2e8f0"}}>
        <div style={{fontSize:12,color:"#64748b",fontWeight:500}}>Harriet Mkandawire · Optic Zone Opticians © 2026</div>
      </div>
    </div>
  );
}

// ── Excel Import ──────────────────────────────────────────────────────────────
function ExcelImport({ branch, onImport, onClose }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const fileRef = useRef();

  const parseCSV = (text) => {
    const lines = text.trim().split("\n");
    if (lines.length < 2) { setError("File appears empty."); return; }
    const headers = lines[0].split(",").map(h=>h.trim().toLowerCase().replace(/\s+/g,"_").replace(/[^a-z_]/g,""));
    const parsed = lines.slice(1).map(line => {
      const vals = line.split(",");
      const obj = {};
      headers.forEach((h,i) => { obj[h] = (vals[i]||"").trim().replace(/^"|"$/g,""); });
      return obj;
    }).filter(r => r.name || r.first_name);
    setRows(parsed);
    setError("");
  };

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.name.endsWith(".csv") && !file.name.endsWith(".xlsx")) { setError("Please upload a .csv file. (Export your Excel as CSV first.)"); return; }
    const reader = new FileReader();
    reader.onload = ev => parseCSV(ev.target.result);
    reader.readAsText(file);
  };

  const doImport = () => {
    const newPatients = rows.map(r => {
      const first = r.first_name || (r.name||"").split(" ")[0] || "Unknown";
      const last  = r.last_name  || (r.name||"").split(" ").slice(1).join(" ") || "Unknown";
      return { id: uid(), branch, patient_code: genPatientCode(branch), first_name: first, last_name: last, dob: r.dob||r.date_of_birth||r.birth_date||"", phone: r.phone||r.phone_number||r.tel||"", email: r.email||r.email_address||"", gender: r.gender||"", blood_type: r.blood_type||"", address: r.address||"", emergency_contact: r.emergency_contact||"" };
    });
    onImport(newPatients);
    setDone(true);
  };

  return (
    <div style={{position:"fixed",inset:0,background:"#00000066",display:"flex",alignItems:"center",justifyContent:"center",zIndex:999}} onClick={onClose}>
      <div style={{background:"#fff",borderRadius:14,padding:28,width:520,maxWidth:"96vw",boxShadow:"0 24px 64px #0004",fontFamily:"'DM Sans',sans-serif"}} onClick={e=>e.stopPropagation()}>
        <div style={{fontSize:16,fontWeight:800,color:"#0f172a",marginBottom:4,fontFamily:"'Sora',sans-serif"}}>Import Patients from Excel</div>
        <div style={{fontSize:13,color:"#64748b",marginBottom:20}}>Export your Excel file as <b>.csv</b> first (File → Save As → CSV), then upload below.</div>

        {!done ? <>
          <div style={{border:"2px dashed #cbd5e1",borderRadius:10,padding:24,textAlign:"center",marginBottom:16,cursor:"pointer",background:"#f8fafc"}} onClick={()=>fileRef.current.click()}>
            <div style={{fontSize:28,marginBottom:8}}>📂</div>
            <div style={{fontSize:13,fontWeight:600,color:"#475569"}}>Click to upload your CSV file</div>
            <div style={{fontSize:11,color:"#94a3b8",marginTop:4}}>Columns needed: Name (or First Name + Last Name), DOB, Phone, Email</div>
            <input ref={fileRef} type="file" accept=".csv" style={{display:"none"}} onChange={handleFile}/>
          </div>
          {error && <div style={{background:"#fef2f2",border:"1px solid #fecaca",borderRadius:8,padding:"10px 14px",fontSize:13,color:"#dc2626",marginBottom:14}}>{error}</div>}
          {rows.length > 0 && <>
            <div style={{background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:8,padding:"10px 14px",fontSize:13,color:"#166534",marginBottom:14,fontWeight:600}}>✅ Found {rows.length} patient record{rows.length!==1?"s":""} ready to import</div>
            <div style={{maxHeight:180,overflowY:"auto",border:"1px solid #e2e8f0",borderRadius:8,marginBottom:16}}>
              {rows.slice(0,8).map((r,i)=>(
                <div key={i} style={{padding:"8px 14px",borderBottom:"1px solid #f1f5f9",fontSize:12,color:"#334155"}}>
                  <b>{r.first_name||r.name}</b> {r.last_name||""} · {r.dob||r.date_of_birth||"no DOB"} · {r.phone||r.phone_number||"no phone"} · {r.email||"no email"}
                </div>
              ))}
              {rows.length > 8 && <div style={{padding:"8px 14px",fontSize:12,color:"#94a3b8"}}>…and {rows.length-8} more</div>}
            </div>
          </>}
          <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
            <button style={{background:"#f1f5f9",color:"#475569",border:"none",borderRadius:8,padding:"8px 18px",fontSize:13,fontWeight:700,cursor:"pointer"}} onClick={onClose}>Cancel</button>
            {rows.length > 0 && <button style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:8,padding:"8px 20px",fontSize:13,fontWeight:700,cursor:"pointer"}} onClick={doImport}>Import {rows.length} Patients</button>}
          </div>
        </> : (
          <div style={{textAlign:"center",padding:"20px 0"}}>
            <div style={{fontSize:40,marginBottom:12}}>🎉</div>
            <div style={{fontSize:16,fontWeight:700,color:"#16a34a",marginBottom:6}}>Import Successful!</div>
            <div style={{fontSize:13,color:"#64748b",marginBottom:20}}>{rows.length} patients added to {branch==="carousel"?"Carousel":"PHI"} branch.</div>
            <button style={{background:"linear-gradient(135deg,#2563eb,#1d4ed8)",color:"#fff",border:"none",borderRadius:8,padding:"9px 24px",fontSize:13,fontWeight:700,cursor:"pointer"}} onClick={onClose}>Done</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Login Screen ──────────────────────────────────────────────────────────────
function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = () => {
    setLoading(true); setError("");
    setTimeout(() => {
      const user = USERS.find(u => u.id === username.trim().toLowerCase() && u.password === password);
      if (user) { onLogin(user); }
      else { setError("Invalid username or password."); setLoading(false); }
    }, 600);
  };

  return (
    <div style={{minHeight:"100vh",background:"linear-gradient(135deg,#0a2540 0%,#1e3a5f 50%,#0c3547 100%)",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'DM Sans',sans-serif",position:"relative",overflow:"hidden"}}>
      {/* Background circles */}
      <div style={{position:"absolute",width:500,height:500,borderRadius:"50%",background:"radial-gradient(circle,#3b82f620,transparent)",top:-100,right:-100,pointerEvents:"none"}}/>
      <div style={{position:"absolute",width:400,height:400,borderRadius:"50%",background:"radial-gradient(circle,#7c3aed15,transparent)",bottom:-80,left:-80,pointerEvents:"none"}}/>

      <div className="login-card" style={{width:420,maxWidth:"94vw"}}>
        {/* Logo */}
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{width:70,height:70,borderRadius:"50%",background:"linear-gradient(135deg,#3b82f6,#1d4ed8)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:32,margin:"0 auto 16px",boxShadow:"0 8px 32px #3b82f644"}}>👁</div>
          <div style={{fontSize:24,fontWeight:800,color:"#fff",fontFamily:"'Sora',sans-serif",letterSpacing:.5}}>Optic Zone Opticians</div>
          <div style={{fontSize:12,color:"#93c5fd",letterSpacing:2,textTransform:"uppercase",marginTop:4}}>Patient Management System</div>
        </div>

        {/* Card */}
        <div style={{background:"rgba(255,255,255,0.06)",backdropFilter:"blur(20px)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:16,padding:32}}>
          <div style={{fontSize:15,fontWeight:700,color:"#fff",marginBottom:20,fontFamily:"'Sora',sans-serif"}}>Sign in to your branch</div>

          <div style={{marginBottom:14}}>
            <label style={{fontSize:11,fontWeight:700,color:"#93c5fd",textTransform:"uppercase",letterSpacing:.6,display:"block",marginBottom:6}}>Username</label>
            <input value={username} onChange={e=>setUsername(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleLogin()} placeholder="carousel / phi / admin" style={{width:"100%",background:"rgba(255,255,255,0.08)",border:"1.5px solid rgba(255,255,255,0.15)",borderRadius:8,padding:"10px 14px",fontSize:14,color:"#fff",outline:"none",fontFamily:"'DM Sans',sans-serif"}} />
          </div>
          <div style={{marginBottom:20}}>
            <label style={{fontSize:11,fontWeight:700,color:"#93c5fd",textTransform:"uppercase",letterSpacing:.6,display:"block",marginBottom:6}}>Password</label>
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleLogin()} placeholder="••••••••" style={{width:"100%",background:"rgba(255,255,255,0.08)",border:"1.5px solid rgba(255,255,255,0.15)",borderRadius:8,padding:"10px 14px",fontSize:14,color:"#fff",outline:"none",fontFamily:"'DM Sans',sans-serif"}} />
          </div>

          {error && <div style={{background:"#dc262620",border:"1px solid #dc262640",borderRadius:8,padding:"9px 14px",fontSize:13,color:"#fca5a5",marginBottom:14}}>{error}</div>}

          <button onClick={handleLogin} style={{width:"100%",background:"linear-gradient(135deg,#3b82f6,#1d4ed8)",border:"none",borderRadius:9,padding:"12px",fontSize:14,fontWeight:700,color:"#fff",cursor:"pointer",letterSpacing:.3,boxShadow:"0 4px 16px #2563eb44"}}>
            {loading ? "Signing in…" : "Sign In →"}
          </button>

          {/* Credential hints */}
          <div style={{marginTop:20,padding:"12px 14px",background:"rgba(255,255,255,0.04)",borderRadius:8,border:"1px solid rgba(255,255,255,0.08)"}}>
            <div style={{fontSize:10,color:"#64748b",fontWeight:700,textTransform:"uppercase",letterSpacing:.6,marginBottom:8}}>Demo Credentials</div>
            {[{u:"carousel",p:"carousel123",label:"Carousel Branch"},{u:"phi",p:"phi123",label:"PHI Branch"},{u:"admin",p:"admin2026",label:"Admin"}].map(c=>(
              <div key={c.u} style={{fontSize:11,color:"#94a3b8",marginBottom:4,fontFamily:"monospace"}}><span style={{color:"#60a5fa"}}>{c.u}</span> / {c.p} <span style={{color:"#475569"}}>→ {c.label}</span></div>
            ))}
          </div>
        </div>

        <div style={{textAlign:"center",marginTop:16,fontSize:11,color:"#475569"}}>Harriet Mkandawire · Optic Zone Opticians © 2026</div>
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null);
  const [patients, setPatients] = useState([]);
  const [medicalHistory, setMedicalHistory] = useState([]);
  const [medications, setMedications] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [labResults, setLabResults] = useState([]);
  const [diagnoses, setDiagnoses] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState("Prescriptions");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [adminTab, setAdminTab] = useState("overview");
  const [loading, setLoading] = useState(false);

  // Fetch all patients on mount
  useEffect(() => {
    if (user && user.role === "admin") {
      setLoading(true);
      fetch(`${API_URL}/patients`)
        .then(r => r.json())
        .then(data => {
          setPatients(data.map(p => ({...p, branch: p.branch || "carousel"})));
          setLoading(false);
        })
        .catch(e => {
          console.error("Failed to fetch patients:", e);
          setLoading(false);
        });
    }
  }, [user]);

  // Fetch section data when patient changes
  useEffect(() => {
    if (!selectedId || !user) return;
    
    const fetchSectionData = async () => {
      try {
        const [hist, meds, appts, labs, diags] = await Promise.all([
          fetch(`${API_URL}/patients/${selectedId}/history`).then(r => r.json()).catch(() => []),
          fetch(`${API_URL}/patients/${selectedId}/medications`).then(r => r.json()).catch(() => []),
          fetch(`${API_URL}/patients/${selectedId}/appointments`).then(r => r.json()).catch(() => []),
          fetch(`${API_URL}/patients/${selectedId}/labs`).then(r => r.json()).catch(() => []),
          fetch(`${API_URL}/patients/${selectedId}/diagnoses`).then(r => r.json()).catch(() => []),
        ]);
        setMedicalHistory(hist);
        setMedications(meds);
        setAppointments(appts);
        setLabResults(labs);
        setDiagnoses(diags);
      } catch (e) {
        console.error("Failed to fetch section data:", e);
      }
    };
    
    fetchSectionData();
  }, [selectedId, user]);

  if (!user) return <LoginScreen onLogin={u => { setUser(u); }} />;

  // Filter patients by branch
  const allPatients = user.role === "admin" ? patients : patients.filter(p => p.branch === user.branch);
  const visiblePatients = allPatients.filter(p => {
    const matchSearch = `${p.first_name} ${p.last_name} ${p.patient_code || ""}`.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const patient = patients.find(p => p.id === selectedId);
  const key = tabKey[activeTab];
  
  const sectionData = !patient ? [] : 
    key === "medical_history" ? medicalHistory :
    key === "medications" ? medications :
    key === "appointments" ? appointments :
    key === "lab_results" ? labResults :
    key === "diagnoses" ? diagnoses : [];

  const addPatient = async (form) => {
    try {
      const response = await fetch(`${API_URL}/patients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form })
      });
      const newPatient = await response.json();
      const patientWithBranch = { ...newPatient, branch: user.role === "admin" ? "carousel" : user.branch };
      setPatients(p => [...p, patientWithBranch]);
      setSelectedId(newPatient.id);
    } catch (e) {
      console.error("Failed to add patient:", e);
      alert("Failed to register patient");
    }
  };

  const addSectionItem = async (form) => {
    if (!patient) return;
    try {
      const endpoint = 
        key === "medical_history" ? "history" :
        key === "appointments" ? "appointments" :
        key === "lab_results" ? "labs" :
        key === "diagnoses" ? "diagnoses" : "medications";
      
      const response = await fetch(`${API_URL}/patients/${patient.id}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form })
      });
      
      const newItem = await response.json();
      
      if (key === "medical_history") setMedicalHistory(m => [...m, newItem]);
      else if (key === "medications") setMedications(m => [...m, newItem]);
      else if (key === "appointments") setAppointments(a => [...a, newItem]);
      else if (key === "lab_results") setLabResults(l => [...l, newItem]);
      else if (key === "diagnoses") setDiagnoses(d => [...d, newItem]);
    } catch (e) {
      console.error("Failed to add section item:", e);
      alert(`Failed to add ${activeTab}`);
    }
  };

  const importPatients = async (newPatients) => {
    try {
      const created = await Promise.all(
        newPatients.map(p => 
          fetch(`${API_URL}/patients`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(p)
          }).then(r => r.json())
        )
      );
      setPatients(existingPatients => [...existingPatients, ...created.map(p => ({...p, branch: p.branch || "carousel"}))]);
    } catch (e) {
      console.error("Failed to import patients:", e);
      alert("Failed to import patients");
    }
  };

  const getCfg = () => {
    if(activeTab==="Prescriptions") return {fields:rxFields,showIcd:false,title:"New Prescription"};
    if(activeTab==="Diagnoses")     return {fields:diagFields,showIcd:true,title:"New Diagnosis"};
    if(activeTab==="Appointments")  return {fields:apptFields,showIcd:false,title:"New Appointment"};
    if(activeTab==="Labs")          return {fields:labFields,showIcd:false,title:"New Lab Result"};
    if(activeTab==="Products")      return {fields:productFields,showIcd:false,title:"Dispense Product"};
    return {fields:historyFields,showIcd:true,title:"Add Medical History"};
  };
  const cfg = getCfg();
  const branchColor = user.role==="admin" ? "#f59e0b" : BRANCH_COLOR[user.branch]||"#2563eb";

  return (
    <>
      <style>{css}</style>
      <div style={{fontFamily:"'DM Sans',sans-serif",background:"#f4f7fb",minHeight:"100vh",display:"flex",flexDirection:"column"}}>
        {/* Header */}
        <div style={{background:"linear-gradient(135deg,#0a2540,#1a4080)",color:"#fff",padding:"0 24px",display:"flex",alignItems:"center",justifyContent:"space-between",height:56,flexShrink:0,boxShadow:"0 2px 12px #0003"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:32,height:32,borderRadius:"50%",background:"linear-gradient(135deg,#60a5fa,#3b82f6)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>👁</div>
            <div>
              <div style={{fontSize:15,fontWeight:800,fontFamily:"'Sora',sans-serif"}}>Optic Zone Opticians</div>
              <div style={{fontSize:9,color:"#93c5fd",letterSpacing:1.5,textTransform:"uppercase"}}>Patient Management System</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:14}}>
            <div style={{textAlign:"right"}}>
              <div style={{fontSize:13,fontWeight:800,color:"#fff"}}>Harriet Mkandawire</div>
              <div style={{fontSize:11,color:"#93c5fd",fontWeight:600}}>Dr. Amara Osei</div>
            </div>
            <div style={{background:branchColor+"33",border:`1px solid ${branchColor}66`,borderRadius:20,padding:"4px 12px",fontSize:11,fontWeight:700,color:branchColor==="rgb(245,158,11)"?"#fbbf24":branchColor==="rgb(124,58,237)"?"#c4b5fd":"#7dd3fc"}}>
              {user.role==="admin" ? "👑 Admin" : `📍 ${BRANCH_LABEL[user.branch]}`}
            </div>
            <button onClick={()=>{setUser(null);setSelectedId(null);}} style={{background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:7,color:"#fff",padding:"5px 12px",fontSize:11,fontWeight:600,cursor:"pointer"}}>Sign Out</button>
          </div>
        </div>

        <div style={{display:"flex",flex:1,overflow:"hidden"}}>
          {/* Sidebar */}
          <div style={{width:250,background:"#fff",borderRight:"1.5px solid #e2e8f0",display:"flex",flexDirection:"column",flexShrink:0}}>
            {/* Branch label */}
            <div style={{padding:"12px 16px 8px",borderBottom:"1px solid #f1f5f9"}}>
              {user.role==="admin" ? (
                <div style={{display:"flex",gap:4}}>
                  {["overview","carousel","phi"].map(t=>(
                    <button key={t} onClick={()=>{setAdminTab(t);setSelectedId(null);}} style={{flex:1,padding:"5px 4px",fontSize:10,fontWeight:700,border:"none",borderRadius:6,cursor:"pointer",background:adminTab===t?"#1e293b":"#f1f5f9",color:adminTab===t?"#fff":"#64748b",textTransform:"capitalize"}}>{t==="overview"?"All":t==="carousel"?"Carousel":"PHI"}</button>
                  ))}
                </div>
              ) : (
                <div style={{fontSize:11,fontWeight:700,color:BRANCH_COLOR[user.branch],textTransform:"uppercase",letterSpacing:.8}}>📍 {user.label}</div>
              )}
            </div>

            <div style={{padding:"10px 12px 6px"}}>
              <div style={{background:"#f1f5f9",border:"1.5px solid #e2e8f0",borderRadius:8,display:"flex",alignItems:"center",padding:"6px 10px",gap:6}}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input style={{background:"none",border:"none",outline:"none",color:"#1e293b",fontSize:12,width:"100%",fontFamily:"'DM Sans',sans-serif"}} placeholder="Search patients…" value={search} onChange={e=>setSearch(e.target.value)}/>
              </div>
            </div>

            <div style={{flex:1,overflowY:"auto"}}>
              {(user.role==="admin" && adminTab!=="overview" ? visiblePatients.filter(p=>p.branch===adminTab) : visiblePatients).map(p=>(
                <div key={p.id} className="patient-row" style={{padding:"9px 16px",cursor:"pointer",borderLeft:`3px solid ${p.id===selectedId?BRANCH_COLOR[p.branch]||"#3b82f6":"transparent"}`,background:p.id===selectedId?"#f8fafc":"transparent",borderBottom:"1px solid #f1f5f9",transition:"all .1s"}} onClick={()=>{setSelectedId(p.id);setActiveTab("Prescriptions");}}>
                  <div style={{fontSize:13,fontWeight:700,color:"#0f172a"}}>{p.first_name} {p.last_name}</div>
                  <div style={{fontSize:10,color:"#94a3b8",marginTop:1}}>{p.dob} · {p.blood_type||"—"}</div>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginTop:3}}>
                    <span style={{fontSize:9,color:BRANCH_COLOR[p.branch]||"#3b82f6",fontWeight:700,fontFamily:"monospace"}}>{p.patient_code}</span>
                    {user.role==="admin" && <span style={{fontSize:9,background:(BRANCH_COLOR[p.branch]||"#3b82f6")+"18",color:BRANCH_COLOR[p.branch]||"#3b82f6",borderRadius:10,padding:"1px 6px",fontWeight:700}}>{BRANCH_LABEL[p.branch]}</span>}
                  </div>
                </div>
              ))}
              {visiblePatients.length===0 && <div style={{padding:20,textAlign:"center",fontSize:12,color:"#94a3b8"}}>No patients found</div>}
            </div>

            <div style={{padding:"8px 12px",borderTop:"1px solid #f1f5f9",display:"flex",flexDirection:"column",gap:6}}>
              <button onClick={()=>setModal("patient")} style={{background:"linear-gradient(135deg,#2563eb,#1d4ed8)",border:"none",borderRadius:8,color:"#fff",padding:"8px",fontSize:12,fontWeight:700,cursor:"pointer"}}>+ Register Patient</button>
              <button onClick={()=>setModal("import")} style={{background:"#f0fdf4",border:"1.5px solid #bbf7d0",borderRadius:8,color:"#16a34a",padding:"7px",fontSize:12,fontWeight:700,cursor:"pointer"}}>📊 Import from Excel</button>
            </div>
          </div>

          {/* Main */}
          <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
            {user.role==="admin" && adminTab==="overview" && !selectedId ? (
              <AdminOverview patients={visiblePatients}/>
            ) : !patient ? (
              <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",color:"#94a3b8",flexDirection:"column",gap:10}}>
                <div style={{fontSize:40}}>👁</div>
                <div style={{fontSize:14}}>Select a patient to view their record</div>
              </div>
            ) : (
              <>
                {/* Patient topbar */}
                <div style={{background:"#fff",borderBottom:"1.5px solid #e2e8f0",padding:"12px 22px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
                  <div style={{display:"flex",alignItems:"center",gap:12}}>
                    <div style={{width:44,height:44,borderRadius:"50%",background:`linear-gradient(135deg,${(BRANCH_COLOR[patient.branch]||"#3b82f6")}22,${(BRANCH_COLOR[patient.branch]||"#3b82f6")}44)`,color:BRANCH_COLOR[patient.branch]||"#1d4ed8",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:800,flexShrink:0}}>{patient.first_name[0]}{patient.last_name[0]}</div>
                    <div>
                      <div style={{fontSize:17,fontWeight:800,color:"#0f172a",fontFamily:"'Sora',sans-serif"}}>{patient.first_name} {patient.last_name}</div>
                      <div style={{fontSize:11,color:"#64748b",marginTop:1}}>{age(patient.dob)} yrs · {patient.gender||"—"} · {patient.phone||"—"}</div>
                      <div style={{fontSize:10,color:BRANCH_COLOR[patient.branch]||"#3b82f6",fontWeight:700,fontFamily:"monospace",marginTop:1}}>{patient.patient_code}</div>
                    </div>
                  </div>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    {patient.blood_type && <span style={{background:"#fef2f2",border:"1px solid #fecaca",borderRadius:6,padding:"4px 10px",fontSize:11,color:"#dc2626",fontWeight:700}}>🩸 {patient.blood_type}</span>}
                    {patient.email && <span style={{background:"#f1f5f9",borderRadius:6,padding:"4px 10px",fontSize:11,color:"#334155",fontWeight:500}}>✉ {patient.email}</span>}
                    <span style={{background:(BRANCH_COLOR[patient.branch]||"#3b82f6")+"18",borderRadius:6,padding:"4px 10px",fontSize:11,color:BRANCH_COLOR[patient.branch]||"#3b82f6",fontWeight:700}}>📍 {BRANCH_LABEL[patient.branch]}</span>
                  </div>
                </div>

                <div style={{flex:1,overflowY:"auto",padding:"18px 22px"}}>
                  {/* Demographics */}
                  <div style={{background:"#fff",borderRadius:10,border:"1.5px solid #e2e8f0",padding:"14px 18px",marginBottom:16,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))",gap:"10px 20px"}}>
                    {[["Date of Birth",patient.dob],["Address",patient.address],["Emergency Contact",patient.emergency_contact]].map(([l,v])=>(
                      <div key={l}><div style={{fontSize:10,color:"#94a3b8",fontWeight:700,textTransform:"uppercase",letterSpacing:.6,marginBottom:3}}>{l}</div><div style={{fontSize:13,color:"#1e293b",fontWeight:600}}>{v||"—"}</div></div>
                    ))}
                  </div>
                  {/* Tabs */}
                  <div style={{display:"flex",gap:2,marginBottom:16,borderBottom:"2px solid #e2e8f0"}}>
                    {TABS.map(t=>(
                      <button key={t} onClick={()=>setActiveTab(t)} style={{padding:"7px 14px",cursor:"pointer",fontSize:12,fontWeight:t===activeTab?700:500,color:t===activeTab?"#2563eb":"#94a3b8",background:"none",border:"none",borderBottom:t===activeTab?"2.5px solid #2563eb":"2.5px solid transparent",marginBottom:-2,transition:"all .12s",fontFamily:"'DM Sans',sans-serif"}}>{t}</button>
                    ))}
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                    <div style={{fontSize:14,fontWeight:700,color:"#0f172a",fontFamily:"'Sora',sans-serif"}}>{activeTab} <span style={{color:"#94a3b8",fontWeight:500}}>({sectionData.length})</span></div>
                    <button onClick={()=>setModal("section")} style={{background:"linear-gradient(135deg,#2563eb,#1d4ed8)",color:"#fff",border:"none",borderRadius:7,padding:"6px 14px",fontSize:11,fontWeight:700,cursor:"pointer"}}>+ Add</button>
                  </div>
                  {sectionData.length===0 ? (
                    <div style={{background:"#fff",borderRadius:10,border:"1.5px solid #e2e8f0",padding:28,textAlign:"center",color:"#94a3b8",fontSize:13}}>No {activeTab.toLowerCase()} records yet.</div>
                  ) : sectionData.map(item=><SectionCard key={item.id} item={item} tab={activeTab}/>)}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {modal==="patient" && <FormModal title="Register New Patient" fields={patientFields} showIcd={false} onSave={addPatient} onClose={()=>setModal(null)}/>}
      {modal==="section" && <FormModal title={cfg.title} fields={cfg.fields} showIcd={cfg.showIcd} onSave={addSectionItem} onClose={()=>setModal(null)}/>}
      {modal==="import" && <ExcelImport branch={user.role==="admin"?"carousel":user.branch} onImport={importPatients} onClose={()=>setModal(null)}/>}
    </>
  );
}


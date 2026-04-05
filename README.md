# Optic Zone Patient Management System

A comprehensive patient management system for optician clinics built with React (frontend) and FastAPI (backend).

## 🏥 Features

- **Patient Registration & Management**: Register and manage patient records with complete demographics
- **Multi-Branch Support**: Separate branches (Carousel, PHI) with branch-specific patient views
- **Admin Dashboard**: Overview of all patients across branches
- **Patient Records Management**:
  - Prescriptions (optical prescriptions with sphere, cylinder, axis values)
  - Diagnoses (with ICD-10 codes)
  - Appointments (scheduling and status tracking)
  - Lab Results (test results and reference ranges)
  - Products (frames, contact lenses, accessories)
  - Medical History (conditions and onset dates)
- **Excel Import**: Bulk import patients from CSV files
- **Secure Authentication**: Role-based access control (Branch Staff, Admin)
- **Responsive UI**: Modern, accessible interface built with React and custom styling

## 🚀 Quick Start

### Prerequisites

- **Node.js** 16+ (for frontend)
- **Python** 3.8+ (for backend)
- **pip** (Python package manager)

### Installation

#### 1. Backend Setup

Navigate to the project root directory and install Python dependencies:

```bash
pip install -r requirements.txt
```

The backend uses:
- **FastAPI**: Modern async Python web framework
- **SQLite**: Lightweight database (clinical.db)
- **Pydantic**: Data validation

#### 2. Frontend Setup

Navigate to the frontend directory and install Node dependencies:

```bash
cd frontend
npm install
```

### Running the Application

You need to run both the backend and frontend servers. Open two terminal windows:

#### Terminal 1: Start FastAPI Backend

```bash
python "main (1).py"
```

The backend will start on **http://localhost:8000**

You should see:
```
INFO:     Uvicorn running on http://127.0.0.1:8000
```

#### Terminal 2: Start React Frontend Dev Server

```bash
cd frontend
npm run dev
```

The frontend will start on **http://localhost:3000**

You should see:
```
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:3000/
```

### 📱 Access the Application

Open your browser and navigate to **http://localhost:3000**

## 🔐 Login Credentials

### Demo Accounts

| Role | Username | Password | Role Type |
|------|----------|----------|-----------|
| Carousel Branch Staff | `carousel` | `carousel123` | Branch |
| PHI Branch Staff | `phi` | `phi123` | Branch |
| Administrator | `admin` | `admin2026` | Admin |

### Key Features by Role

**Branch Staff** (carousel/phi):
- View and manage patients in their assigned branch
- Register new patients
- Add medical records (prescriptions, diagnoses, appointments, etc.)
- Import patients from Excel
- Cannot see other branches

**Admin**:
- View all patients from all branches
- See admin dashboard with statistics
- Register patients to any branch
- Full system access

## 📚 Application Structure

```
optic-zone-database/
├── main (1).py              # FastAPI backend
├── clinical.db              # SQLite database
├── requirements.txt         # Python dependencies
└── frontend/
    ├── package.json         # Node dependencies
    ├── vite.config.js       # Vite configuration
    ├── index.html           # HTML entry point
    └── src/
        ├── main.jsx         # React entry point
        ├── App.jsx          # Main App component
        └── index.css        # Global styles
```

## 🔌 API Connection

The React frontend is configured to connect to the FastAPI backend at:
- **API Base URL**: `http://localhost:8000`

The Vite dev server includes a proxy that allows:
- Frontend requests to `/api/*` are forwarded to the backend
- CORS (Cross-Origin Resource Sharing) is configured on the backend

## 📋 Database

The application uses **SQLite** database `clinical.db` with the following tables:

- **patients**: Patient demographics and information
- **prescriptions**: Optical prescriptions
- **diagnoses**: Medical diagnoses with ICD-10 codes
- **appointments**: Appointment scheduling
- **lab_results**: Laboratory test results
- **medical_history**: Patient medical history
- **products**: Dispensed eyewear and products

The database is automatically initialized on first run and includes seed data with sample patients.

## 🛠️ Development

### Building for Production

To build the frontend for production:

```bash
cd frontend
npm run build
```

This creates an optimized build in `frontend/dist/`

### Tech Stack

**Frontend**:
- React 18.2+
- Vite 5.x (build tool)
- Modern JavaScript (ES6+)
- CSS-in-JS styling
- Fetch API for HTTP requests

**Backend**:
- FastAPI 0.104+
- SQLite3
- Pydantic (data validation)
- Uvicorn (ASGI server)

## 🐛 Troubleshooting

### Frontend can't connect to backend

1. Ensure backend is running on `http://localhost:8000`
2. Check that `API_URL` in `src/App.jsx` is set to `http://localhost:8000`
3. Verify CORS is enabled in backend (`main (1).py`)

### Database errors

1. Ensure `clinical.db` is in the same directory as `main (1).py`
2. Check file permissions for write access
3. Delete `clinical.db` and restart the backend to reinitialize

### Port already in use

If port 3000 or 8000 is already in use:

**Backend** (to use a different port):
- Edit `main (1).py` and change the port in the uvicorn.run() call

**Frontend** (to use a different port):
- Edit `frontend/vite.config.js` and change the port in the server config

### Node modules not installed

```bash
cd frontend
rm -rf node_modules package-lock.json
npm install
```

## 📖 Documentation

For more information about:
- **FastAPI**: https://fastapi.tiangolo.com/
- **React**: https://react.dev/
- **Vite**: https://vitejs.dev/

## 📄 License

Optic Zone Opticians Patient Management System © 2026

---

## ✅ Verification Checklist

After setup, verify everything works:

- [ ] Backend starts without errors on port 8000
- [ ] Frontend builds successfully and starts on port 3000
- [ ] Can login with demo credentials
- [ ] Can view patient list
- [ ] Can register a new patient
- [ ] Can add prescriptions to a patient
- [ ] Can navigate between branches (if admin)

## 🚨 Important Notes

- **Local Development Only**: This setup is for local development. For production, use proper authentication, HTTPS, and a production database.
- **Data Persistence**: All patient data is stored in `clinical.db`. Back this up regularly.
- **Port Configuration**: Both ports (3000 and 8000) must be available and exclusive to this application.

# Optic Zone Patient Management - Frontend

Modern React-based patient management system for optician clinics.

## 🎨 Technology Stack

- **React 18.2**: UI framework
- **Vite 5.x**: Lightning-fast build tool
- **JavaScript ES6+**: Modern JavaScript
- **CSS-in-JS**: Inline styling

## 📦 Project Structure

```
frontend/
├── index.html              # HTML entry point
├── package.json            # Dependencies and scripts
├── vite.config.js          # Vite configuration with API proxy
├── src/
│   ├── main.jsx           # React entry point
│   ├── App.jsx            # Main application component
│   └── index.css          # Base styles
└── dist/                  # Production build (after npm run build)
```

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ and npm

### Installation

```bash
cd frontend
npm install
```

### Development

Start the development server (runs on `http://localhost:3000`):

```bash
npm run dev
```

The app will automatically proxy API requests to the FastAPI backend running on `http://localhost:8000`.

### Build

Create a production build:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## 🎯 Features

- **Patient Registration**: Register new patients with branch assignment
- **Medical Records**: Track prescriptions, diagnoses, appointments, lab results, products, and history
- **ICD-10 Integration**: Quick access to common ICD-10 codes for diagnoses
- **Branch Management**: Separate access control for Carousel and PHI branches
- **Admin Dashboard**: Overview of all patients across branches with statistics
- **Excel Import**: Bulk import patients from CSV files
- **Real-time Sync**: Integrates with FastAPI backend at `http://localhost:8000`

## 🔌 API Configuration

The frontend connects to the backend at `http://localhost:8000`

**API Base URL**: Defined in `src/App.jsx`:
```javascript
const API_URL = "http://localhost:8000";
```

**Vite Proxy** (in `vite.config.js`):
- Routes API requests to the backend
- Enables CORS during development

## 📋 Dependencies

**Production**:
- react ^18.2.0
- react-dom ^18.2.0

**Development**:
- vite ^5.0.8
- @vitejs/plugin-react ^4.2.1
- @types/react, @types/react-dom (TypeScript types)

## 🎨 Styling

Uses inline CSS-in-JS for:
- No external CSS dependencies
- Dynamic styling based on state
- Branch-specific color coding
- Responsive design

**Color Scheme**:
- Carousel: Purple (#7c3aed)
- PHI: Cyan (#0891b2)
- Admin: Amber (#f59e0b)
- Primary: Blue (#2563eb)

## 🧪 Test Credentials

- **Carousel Branch**: ID: `carousel`, Password: `carousel123`
- **PHI Branch**: ID: `phi`, Password: `phi123`
- **Admin**: ID: `admin`, Password: `admin2026`

## API Integration

The frontend communicates with a FastAPI backend. Make sure the backend is running on `http://localhost:8000` before starting the frontend.

Backend repository: `../main (1).py`

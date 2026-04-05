# Optic Zone Patient Management System

A React application for managing patient records in the Optic Zone optician system.

## Features

- User authentication for different branches (Carousel, PHI) and admin
- Patient registration and management
- Medical records: prescriptions, diagnoses, appointments, lab results, products, history
- Admin dashboard with overview across branches
- Excel import functionality for bulk patient registration

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone or download the project
2. Navigate to the project directory
3. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

Start the development server:
```bash
npm run dev
```

The application will run on http://localhost:3000

### Backend

The application connects to a FastAPI backend running on http://localhost:8000

Make sure the backend is running before using the application.

## Demo Credentials

- **Carousel Branch**: username `carousel`, password `carousel123`
- **PHI Branch**: username `phi`, password `phi123`
- **Admin**: username `admin`, password `admin2026`

## Technologies Used

- React 18
- Vite
- JavaScript (ES6+)
- CSS (inline styles)

## Project Structure

```
src/
├── main.jsx          # Application entry point
├── App.jsx           # Main application component
└── index.css         # Global styles
```

## License

© 2026 Optic Zone Opticians
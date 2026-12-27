# Smart Campus Management System

A full-stack backend and AI microservice system for managing campus attendance, academic results, departments, subjects, notices, and AI-assisted classroom headcount verification.

## Overview

The repository combines two services originally maintained as separate packages:

- **`backend/`** — A Node.js, Express 5, and MongoDB (Mongoose) REST API handling authentication, role-aware user records, campus configuration, department/subject management, QR/session-code attendance tracking, dynamic attendance threshold calculations (default 75%), academic results with automatic grading, CSV exports, campus notices, and an HTTP bridge to the AI service.
- **`ai-service/`** — A Python Flask microservice powered by Ultralytics **YOLOv8n** (`yolov8n.pt`) that detects and counts people (COCO class `0`) in uploaded classroom images and returns detection metadata plus an annotated JPEG image as Base64.

> **Note:** No frontend/mobile application archive was included in this repository upload; only `backend/` and `ai-service/` are present here.

## Implemented Features

### Backend (`backend/`)
- **Authentication & User Accounts:** Email/password/role login issuing 7-day JWTs (`bcryptjs` password hashing + `jsonwebtoken`), user registration, and admin user CRUD.
- **Campus Policy Configuration:** Persistent campus name, address, GPS coordinates, geofence radius, max accuracy, and attendance threshold (`CampusConfig` model).
- **Departments & Subjects:** Create/list/soft-deactivate departments, create/update/list/delete subjects, assign faculty to subjects, and fetch faculty-assigned subjects.
- **Attendance Sessions & Marking:** Create timed attendance sessions (1–180 minutes, default 15), close active sessions, and mark attendance via session code or QR session details with duplicate prevention and session expiry checks. Optional GPS coordinates (`latitude`, `longitude`, `accuracy`) are stored on records when provided; the current implementation accepts attendance from any location (`locationVerified: false`).
- **Attendance Analytics & Threshold Math:** Calculates classes held, attended, missed, attendance percentage, consecutive classes needed to reach the threshold, and upcoming classes that can be missed safely. Supports student history, student reports, subject-wise summaries, department-wise summaries, and filtered admin summaries.
- **AI Headcount Integration:** Warmup ping (`/api/ai/warmup`), image proxy forwarding Base64 images as multipart `FormData` (with retry on transient failures and JSON fallback on HTTP `400`/`415`), and persistence of AI headcount verification results on sessions and attendance records.
- **Academic Results & Grading:** Upload/update marks (`internalMarks`, `assignmentMarks`, `labMarks`, `midtermMarks`, `endSemMarks`), automatic total/percentage/grade calculation (`O`, `A+`, `A`, `B+`, `B`, `P`, `F`), bulk publish/unpublish, weak-subject detection (below 60%), and comprehensive combined academic + attendance reports.
- **CSV Exports:** Download student attendance reports and department attendance summaries as CSV.
- **Campus Notices:** Create and list notices sorted newest first.
- **Opt-In Development Seeding:** Disabled by default (`SEED_DEFAULT_DATA=false`). When enabled with password environment variables configured, initializes sample departments, subjects, attendance, results, notices, and user accounts without hardcoding credentials.

### AI Service (`ai-service/`)
- **Health & Service Info Endpoints:** Reports service status, model load state, target class, max detections (`300`), and default confidence (`0.35`).
- **Person Detection & Counting:** Accepts classroom photos as multipart file uploads (`image`), JSON Base64 (`image_base64` or `image`), or URL-encoded form Base64 (`image_base64` or `image`).
- **Image Preprocessing:** EXIF orientation correction, RGB conversion, and thumbnail resizing up to `960x960` for CPU/low-RAM inference.
- **YOLOv8n Inference:** Runs CPU inference (`imgsz=320`, `classes=[0]`, configurable `conf`, `max_det=300`) and draws green bounding boxes on an annotated JPEG returned as a Base64 data URL.
- **Memory Cleanup:** Releases image/result references and runs garbage collection after each request.

## Technology Stack

### Backend
- **Runtime:** Node.js (CommonJS)
- **Framework:** Express `^5.2.1`
- **Database ODM:** Mongoose `^9.9.4` (MongoDB)
- **Security & Config:** `bcryptjs` `^3.0.3`, `jsonwebtoken` `^9.0.3`, `cors` `^2.8.6`, `dotenv` `^17.4.2`
- **Utilities:** `qrcode` `^1.5.4` (listed in `package.json`), `nodemon` `^3.1.14` (dev dependency)

### AI Service
- **Runtime:** Python 3
- **Web Framework & Server:** Flask, `flask-cors`, Gunicorn
- **Computer Vision:** Ultralytics (`yolov8n.pt` weights included), Pillow (`PIL`)

## Architecture

### Backend Architecture
The backend is structured around a single Express entry point (`backend/server.js`) and eight Mongoose models in `backend/models/`:

| Model | Purpose |
| --- | --- |
| `User` | Students, faculty, and admins with role, department, semester, and `assignedSubjects` |
| `Department` | Active/inactive academic departments with unique code and name |
| `Subject` | Subject catalog mapped by department, semester, and optional faculty assignment |
| `CampusConfig` | Central campus name, address, geofence parameters, and attendance threshold |
| `AttendanceSession` | Class session metadata, active/expiry state, and AI verification totals |
| `Attendance` | Per-student attendance records with unique `{ studentId, sessionId }` index and AI audit metadata |
| `Result` | Marks breakdown with `pre("save")` calculation of total, percentage, and letter grade |
| `Notice` | Campus notice records (`title`, `message`, timestamps) |

### AI Service Architecture
`ai-service/app.py` loads `yolov8n.pt` from the local service directory at startup (falling back to Ultralytics default resolution if missing), serves JSON status routes alongside `POST /count-people`, and is configured for Gunicorn single-worker execution (`--workers 1 --threads 1 --timeout 120`) in `ai-service/render.yaml` to stay within constrained memory budgets.

```text
Client / Frontend ──▶ Backend (Express :5000) ──▶ MongoDB
                              │
                              └── POST /api/ai/count-people ──▶ AI Service (Flask + YOLOv8n :5001)
```

## Folder Structure

```text
Smart-Campus-Management-System/
├── backend/
│   ├── models/
│   │   ├── Attendance.js
│   │   ├── AttendanceSession.js
│   │   ├── CampusConfig.js
│   │   ├── Department.js
│   │   ├── Notice.js
│   │   ├── Result.js
│   │   ├── Subject.js
│   │   └── User.js
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   ├── resetFaculty.js
│   ├── server.js
│   ├── test-ai-proxy.js
│   └── test-backend.js
├── ai-service/
│   ├── .env.example
│   ├── .gitignore
│   ├── app.py
│   ├── render.yaml
│   ├── requirements.txt
│   └── yolov8n.pt
├── .gitignore
└── README.md
```

## Installation

### Prerequisites
- Node.js (v18+ recommended; tested syntax with Node.js v22.15.0) and npm
- MongoDB instance (local or hosted URI)
- Python 3 with `pip` (required to run `ai-service/`)

### 1. Clone the Repository
```bash
git clone https://github.com/syedaqdas/Smart-Campus-Management-System.git
cd Smart-Campus-Management-System
```

### 2. Install Backend Dependencies
```bash
cd backend
npm install
```

### 3. Install AI Service Dependencies
```bash
cd ../ai-service
python -m venv .venv
# Linux/macOS:
source .venv/bin/activate
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

## Environment Setup

Copy each `.env.example` file to `.env` inside its service directory and fill in your own values. **Never commit `.env` files.**

### Backend (`backend/.env`)
```bash
cp backend/.env.example backend/.env
```

Key variables:
- `PORT` — HTTP port (default `5000`)
- `MONGO_URI` — **Required.** MongoDB connection string
- `JWT_SECRET` — **Required.** Strong random secret used to sign/verify JWTs
- `AI_SERVICE_URL` — Base URL for the Flask AI service (defaults to `http://127.0.0.1:5001`)
- `CAMPUS_LATITUDE`, `CAMPUS_LONGITUDE`, `CAMPUS_RADIUS_METERS`, `CAMPUS_MAX_ACCURACY`, `ATTENDANCE_THRESHOLD` — Default campus policy values
- `SEED_DEFAULT_DATA` — Set to `true` only in local/development environments to seed sample data
- `RESET_SEED_PASSWORDS` — Set to `true` only if you intentionally want seeding to overwrite existing seed user passwords
- `SEED_*_EMAIL` / `SEED_*_PASSWORD` — Credentials for optional dev seeding (accounts without a password variable are skipped)
- `FACULTY_EMAIL`, `FACULTY_NEW_PASSWORD` — Required when running `resetFaculty.js`
- `TEST_HOST`, `TEST_PORT`, `TEST_*_EMAIL`, `TEST_*_PASSWORD` — Optional variables for `test-backend.js`

### AI Service (`ai-service/.env`)
```bash
cp ai-service/.env.example ai-service/.env
```

Key variables:
- `PORT` — HTTP port for Flask development server (default `5001`)
- `YOLO_CONFIG_DIR` — Writable directory for Ultralytics config cache (e.g., `/tmp/Ultralytics`)

## Running the Services

### Run Backend
```bash
cd backend
npm start
# or for development auto-reload:
npm run dev
```

### Run AI Service
Development server:
```bash
cd ai-service
python app.py
```

Production-style WSGI server (matching `ai-service/render.yaml`):
```bash
cd ai-service
gunicorn --workers 1 --threads 1 --timeout 120 app:app
```

### Utility & Verification Scripts
- **Backend integration script** (requires a running backend connected to a test/dev MongoDB database):
  ```bash
  cd backend
  node test-backend.js
  ```
- **Faculty password reset utility** (reads `MONGO_URI`, `FACULTY_EMAIL`, and `FACULTY_NEW_PASSWORD` from `.env` and does not print passwords):
  ```bash
  cd backend
  node resetFaculty.js
  ```
- **AI proxy test script** (`backend/test-ai-proxy.js`): expects an image at `../frontend/mobile-app/assets/images/icon.png`, which is not part of this repository upload.

## API Reference

### Backend Endpoints (`backend/server.js`)

#### Service & Configuration
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Backend status, campus geofence, and attendance threshold |
| `GET` | `/api/campus-config` | Get current campus configuration |
| `PUT` | `/api/admin/campus-config` | Update campus configuration |

#### Authentication & Users
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Login with `{ email, password, role }`; returns JWT and user profile |
| `POST` | `/api/auth/register` | Register a user account |
| `GET` | `/api/admin/users` | List users without passwords (optional `role`, `department` query filters) |
| `POST` | `/api/admin/users` | Create a user account (password excluded from response) |
| `DELETE` | `/api/admin/users/:id` | Delete a user account |

#### Departments, Subjects & Faculty
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/departments` | List active and distinct departments |
| `POST` | `/api/admin/departments` | Create a department |
| `DELETE` | `/api/admin/departments/:id` | Soft-deactivate a department |
| `GET` | `/api/subjects` | List subjects (optional `department`, `semester` query filters) |
| `POST` | `/api/admin/subjects` | Create or update a subject and optionally assign faculty |
| `DELETE` | `/api/admin/subjects/:id` | Delete a subject |
| `GET` | `/api/faculty/my-subjects` | Fetch subjects assigned to a faculty member (`email`, `name` query params) |
| `GET` | `/api/faculty/recent-sessions` | List recent attendance sessions (`limit`, 1–20, default 5) |

#### Attendance & Sessions
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/session/create` | Create a timed attendance session |
| `POST` | `/api/session/close` | Close an active session by `sessionId` or `sessionCode` |
| `POST` | `/api/attendance/code` | Mark attendance using `studentId` and `sessionCode` |
| `POST` | `/api/attendance/mark` | Mark attendance using `studentId`, `sessionId`, `subject` (optional `sessionCode`) |
| `GET` | `/api/attendance/count-by-code/:sessionCode` | Attendance count, AI audit metadata, and students by session code |
| `GET` | `/api/attendance/count/:sessionId` | Attendance count, AI headcount, and students by session ID |
| `POST` | `/api/attendance/verify-session` | Record AI headcount vs attendance count verification |
| `GET` | `/api/attendance/student/:studentId` | Student attendance history |
| `GET` | `/api/attendance/student/:studentId/report` | Dynamic threshold student attendance report |
| `GET` | `/api/attendance/subject/:subject` | Subject-wise attendance statistics |
| `GET` | `/api/attendance/department/:department` | Department-wise student attendance summary |
| `GET` | `/api/attendance/admin/summary` | Filtered attendance summary (`department`, `semester`, `subject`, `from`, `to`) |

#### AI Bridge
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/ai/warmup` | Ping the configured AI service (`AI_SERVICE_URL`) |
| `POST` | `/api/ai/count-people` | Forward Base64 image (`image_base64` or `image`) to AI service `/count-people` |

#### Results, Reports, Analytics & Notices
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/results/upload` | Create or update student marks and compute total/grade |
| `POST` | `/api/results/publish` | Bulk publish results matching optional filters |
| `POST` | `/api/results/unpublish` | Bulk unpublish results matching optional filters |
| `GET` | `/api/results/student/:studentId` | Fetch published results (`?all=true` includes unpublished) |
| `GET` | `/api/results/all` | Fetch filtered results (`department`, `semester`, `subject`) |
| `GET` | `/api/reports/student/:studentId/full` | Combined attendance and academic performance report |
| `GET` | `/api/reports/student/:studentId/csv` | Export student attendance report as CSV |
| `GET` | `/api/reports/department/:department/csv` | Export department attendance summary as CSV |
| `GET` | `/api/admin/analytics` | Aggregate campus metrics and top low-attendance students |
| `POST` | `/api/notices` | Create a campus notice (`title`, `message`) |
| `GET` | `/api/notices` | List campus notices sorted newest first |

### AI Service Endpoints (`ai-service/app.py`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Service name, status, model name, and available endpoints |
| `GET` | `/health` | Model load status, target class, `max_detections`, and default confidence |
| `POST` | `/count-people` | Detect and count persons (class `0`); accepts multipart file `image`, JSON `image_base64`/`image`, or form field `image_base64`/`image`, with optional `conf` threshold (default `0.35`) |

## Deployment Configuration

- **AI Service (`ai-service/render.yaml`):** Defines a Python web service (`smart-campus-ai`) with:
  - Build command: `pip install -r requirements.txt`
  - Start command: `gunicorn --workers 1 --threads 1 --timeout 120 app:app`
  - Environment variable: `YOLO_CONFIG_DIR=/tmp/Ultralytics`
- **Backend:** Deploy as a Node.js web service running `npm install` and `npm start` inside `backend/`, with `MONGO_URI`, `JWT_SECRET`, and `AI_SERVICE_URL` configured via your hosting provider's environment settings.

No live deployment URLs are hardcoded in this repository.

## Security Notes

Before exposing this backend publicly in production, review the following items present in the current codebase:

- `authMiddleware` is defined in `backend/server.js` but is **not currently attached** to admin, faculty, results, session, or notice routes. Attach JWT verification and role-based authorization checks before production use.
- `POST /api/auth/register` currently accepts a caller-supplied `role` field. Restrict privileged role creation (`admin`, `faculty`) to authenticated administrators.
- CORS is open (`cors()` / `CORS(app)`) in both services; restrict allowed origins in production.
- Several subject/department queries construct `RegExp` instances from user input without escaping regex metacharacters.
- Hardcoded demo passwords, a personal email in the default seeder, password logging in `resetFaculty.js`, and a hardcoded external AI service URL have been removed and replaced with environment variables.

## Screenshots

No screenshots are included in this repository yet.

## Author

**Syed Aqdas Imam**
- GitHub: [https://github.com/syedaqdas](https://github.com/syedaqdas)
- LinkedIn: [https://www.linkedin.com/in/syedaqdas](https://www.linkedin.com/in/syedaqdas)

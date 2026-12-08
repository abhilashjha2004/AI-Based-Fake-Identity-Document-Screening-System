# Local Development Setup Guide

## VerifAI — AI-Based Fake Identity Document Screening System

This guide provides tested instructions for setting up, running, and verifying VerifAI locally on **Windows (PowerShell)** and Docker.

---

## 📋 Prerequisites

- **Python:** 3.11 or 3.12 recommended (for `rapidocr-onnxruntime` in `backend/requirements.txt`); on Python 3.13/3.14, install `rapidocr`, `onnxruntime`, and `opencv-python` instead of `rapidocr-onnxruntime`.
- **Node.js:** 20+ LTS (with `npm`)
- **MongoDB:** 6.0+ / 7.0+ (optional locally — the backend automatically falls back to a persistent JSON store at `backend/data/local_db.json` when MongoDB is unreachable)
- **Redis:** 7.0+ (optional — only needed when running the separate `celery_worker` background process)
- **Docker Desktop:** Optional, required for `docker compose up --build`
- **Git:** Windows Git with OpenSSL CA bundle (`C:\Program Files\Git\mingw64\etc\ssl\certs\ca-bundle.crt`)

---

## 📁 1. Repository & Git SSL Setup (Windows)

```powershell
git clone https://github.com/sumitkumarbarnwal/AI-Based-Fake-Identity-Document-Screening-System.git
cd AI-Based-Fake-Identity-Document-Screening-System
```

If `git fetch` fails on Windows with `schannel: SEC_E_UNTRUSTED_ROOT`, configure this repository locally to use Git's bundled OpenSSL CA certificates (keeps full TLS verification enabled without modifying global Git settings):

```powershell
git config --local http.sslbackend openssl
git config --local http.sslcainfo "C:/Program Files/Git/mingw64/etc/ssl/certs/ca-bundle.crt"
git fetch --all --prune
```

---

## 🗄️ 2. MongoDB Configuration

> **Owner:** Mohit Trivedi (Database Developer)

1. **Local MongoDB Community Service (Windows):**
   ```powershell
   net start MongoDB
   ```
   Verify `backend/.env` matches:
   ```env
   MONGODB_URL=mongodb://localhost:27017
   MONGODB_DB_NAME=screening_db
   ```
2. **Automatic Local Fallback:**
   If no MongoDB server is running on port `27017`, `backend/app/core/database.py` automatically switches to `LocalMongoDatabase` (`backend/data/local_db.json`) so authentication, document storage, and screening history continue to persist across restarts. `/health` reports `"database": "mongodb"` when connected to MongoDB and `"database": "mongodb (local-fallback)"` in fallback mode.

---

## ⚙️ 3. Backend Setup & Startup (Windows PowerShell)

> **Owners:** Sumit Kumar Barnwal (Core/Auth/Storage/Forgery ML) & Ansh (Screening/OCR/Classifier/Tests)

1. Create and activate a virtual environment inside `backend\`:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

2. Install dependencies:
   - **On Python 3.11 / 3.12:**
     ```powershell
     pip install -r requirements.txt
     ```
   - **On Python 3.13 / 3.14** (where `rapidocr-onnxruntime>=1.4.0` lacks wheels):
     ```powershell
     pip install fastapi uvicorn[standard] python-multipart pydantic pydantic-settings "pymongo>=4.9.0" "python-jose[cryptography]" "bcrypt>=4.1.0" python-dotenv celery redis boto3 aiofiles "pillow>=10.3.0" "numpy>=1.26.4" "pypdf>=4.0.0" "pypdfium2>=4.30.0" "scikit-learn>=1.5.0" "scikit-image>=0.22.0" "joblib>=1.3.0" httpx pytest pytest-asyncio email-validator rapidocr onnxruntime opencv-python
     ```

3. Configure environment variables:
   ```powershell
   Copy-Item .env.example .env
   ```

4. Start the FastAPI server from `backend\`:
   ```powershell
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
   - **Health Check:** `http://127.0.0.1:8000/health`
   - **Swagger UI:** `http://127.0.0.1:8000/docs`
   - **ReDoc:** `http://127.0.0.1:8000/redoc`

---

## 🎨 4. Frontend Setup & Startup (Windows PowerShell)

> **Owners:** Abhilash Jha (VerifAI Dashboard/Auth/Admin/Routing/State) & Shubham Kumar (Upload/History/Services)

Open a second PowerShell terminal from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

- **VerifAI Web Application:** `http://localhost:3000/`
- Vite proxies `/api/*` and `/health` directly to `http://localhost:8000` (configurable via `VITE_PROXY_TARGET`).

---

## 🔐 5. Demo Login & Admin Access

On backend startup, `seed_demo_users()` (`backend/app/api/routes/auth.py`) ensures two built-in demo accounts exist for local evaluation:

| Account | Email | Password | Role | Endpoint / UI Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **Demo Operator** | `demo@example.com` | `DemoPass123!` | `user` | Click **Sign In** → **Demo Login (Operator)** (`POST /api/v1/auth/demo` with `{"role": "user"}`) |
| **Demo Admin** | `admin@example.com` | `AdminPass123!` | `admin` | Click **Sign In** → **Demo Admin** (`POST /api/v1/auth/demo` with `{"role": "admin"}`) |

Standard operators can register new accounts via **Sign In** → **Create Account** (`POST /api/v1/auth/register`). Standard (`user`) accounts receive `403 Forbidden` on `/api/v1/admin/*` and see an access-restricted panel if visiting `#/admin`.

---

## 🧠 6. Current ML & OCR Pipeline Capabilities & Limitations

- **Active Capabilities:**
  - **OCR Extraction (`ml/models/ocr_pipeline/extractor.py`):** Extracts text and bounding boxes using `RapidOCR` (ONNX CPU), with `pypdf` / `pypdfium2` support for PDF files.
  - **Rule & Checksum Validation (`ml/models/ocr_pipeline/validator.py`):** Verhoeff check-digit validation (Aadhaar), PAN regex + surname/entity checks, Passport ICAO 9303 MRZ check-digit validation, Driving License, and Voter ID regex checks.
  - **Forensic Tampering Analysis (`ml/models/forgery_detector/model.py`):** Error Level Analysis (ELA) quadrant error metrics, Laplacian sharpness/resolution checks, and EXIF/PDF editing-tool metadata scanning.
  - **Document Classification (`ml/models/document_classifier/classifier.py`):** Deterministic keyword + regex classification across the 5 supported ID categories.
- **Known Limitations:**
  - Pre-trained neural network or classical ML weights (`ml/saved_models/forgery_detector.pth`, `doc_classifier.pth`, `svm.joblib`, `random_forest.joblib`) are **not** bundled in the repository. When absent, the pipeline runs the active OCR, algorithmic validator, ELA, and metadata checks above without fabricated ML scores.
  - A persistent backend `/api/v1/audit-logs` endpoint is not yet implemented; the Audit Logs view tracks current-session browser activity only.
  - VerifAI is a screening prototype and not an official government identity verification service.

---

## 🐳 7. Docker Compose Setup

> **Owner:** Sumit Kumar Barnwal

1. **Start Docker Desktop (Windows):**
   - Launch **Docker Desktop** from the Start Menu and wait until the engine status shows **Engine running** (verify with `docker info`).
2. **Validate & Start the Stack:**
   ```powershell
   docker compose config -q
   docker compose up --build
   ```
   Services started:
   - `frontend` → `http://localhost:3000`
   - `backend` → `http://localhost:8000`
   - `db` (`mongo:7.0`) → `localhost:27017`
   - `redis` (`redis:7-alpine`) → `localhost:6379`
   - `celery_worker` → Celery worker connected to `redis` and `db`
3. **Stop Services:**
   ```powershell
   docker compose down
   ```

---

## 🧪 8. Running Tests

```powershell
# Backend unit & pipeline integration tests
cd backend
.\.venv\Scripts\python.exe -m pytest tests/ -v

# Frontend production build verification
cd frontend
npm run build
```

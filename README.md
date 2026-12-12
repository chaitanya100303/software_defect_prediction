# DefectLens — An Explainable Software Defect Prediction System with Class Imbalance Handling

**Tagline:** *Detect Software Defects Before They Reach Testing.*

DefectLens is a full-stack web application that integrates a trained NASA software defect prediction pipeline (**CM1, PC1, KC1, KC2**) with class imbalance handling (**Original, SMOTE, Class Weighting**), **MCC-optimal threshold tuning**, **Platt probability calibration**, **effort-aware defect ranking**, and **SHAP explainable AI**.

---

## 1. Architecture

```text
React.js (Vite + Tailwind + Recharts)   ──►  /frontend   (http://localhost:5173)
        │  REST API + JWT (Axios)
        ▼
Node.js + Express.js + MongoDB/Mongoose ──►  /backend    (http://localhost:5000)
        │  Internal HTTP
        ▼
Python FastAPI + Scikit-learn/XGB/SHAP  ──►  /ml-service (http://localhost:8000)
```

- **Frontend (`/frontend`)**: React 18, Vite, Tailwind CSS, Axios, Recharts, React Router, Lucide Icons.
- **Backend (`/backend`)**: Node.js, Express.js, Mongoose, JWT + bcrypt authentication, Multer temp-file handling (deleted immediately after inference), `csv-parse`, and `pdfkit` PDF report generation.
- **ML Service (`/ml-service`)**: FastAPI service running the exact pipeline from `Defect_Prediction_Colab_v2.ipynb`:
  - Datasets: `cm1.csv`, `pc1.csv`, `kc1.csv`, `kc2.csv` (21 static software metrics).
  - Classifiers: `LogisticRegression`, `RandomForest`, `XGBoost`.
  - Imbalance Strategies: `original`, `smote`, `class_weighted`.
  - Calibration & Thresholding: Inner 3-fold out-of-fold Platt sigmoid calibration and MCC-optimal threshold tuning.
  - Explainability: `shap.Explainer` (Logistic Regression, log-odds) and `shap.TreeExplainer` (Random Forest probability / XGBoost log-odds), empirical training percentiles, actionable suggestions, and single-metric What-If counterfactuals against non-defective training medians.
  - Source Code Extraction: Deterministic Python (`.py`) AST + tokenizer extractor for all 21 LOC, McCabe, and Halstead metrics. Other languages (C/C++, Java, JS/TS) are intentionally marked unsupported for raw source upload and accept CSV / manual metrics instead.

---

## 2. Project Structure

```text
├── frontend/
│   ├── src/
│   │   ├── components/    # BrandMark, ProtectedRoute, RiskGauge, ShapCharts
│   │   ├── context/       # AuthContext (JWT & configurable risk bands)
│   │   ├── hooks/         # usePredictions
│   │   ├── layouts/       # DashboardLayout (responsive sidebar)
│   │   ├── pages/         # Landing, Auth, Dashboard, Predict/Upload, Results, XAI, History, Models, Reports, Profile
│   │   └── services/      # Axios API client & PDF download helper
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── config/            # MongoDB connection
│   ├── controllers/       # auth, prediction, model, report controllers
│   ├── middleware/        # JWT auth, Multer upload validation, error handler
│   ├── models/            # User, Prediction, Report Mongoose schemas
│   ├── routes/            # Express REST routers
│   ├── services/          # FastAPI ML client & PDFKit report generator
│   ├── utils/             # CSV parser
│   ├── package.json
│   └── .env.example
└── ml-service/
    ├── app/
    │   ├── api/           # FastAPI routes
    │   ├── config/        # Settings, supported languages, metric metadata
    │   ├── explainability/# SHAP attribution, percentiles, suggestions, What-If
    │   ├── extraction/    # Deterministic Python (.py) static metric extractor
    │   ├── models/        # Model artifact & experimental results registry
    │   ├── prediction/    # Inference, Platt calibration, confidence vs risk
    │   └── preprocessing/ # Exact 21-feature schema & order validator
    ├── data/              # cm1.csv, pc1.csv, kc1.csv, kc2.csv
    ├── artifacts/         # Exported .joblib models, registry.json, and CV results
    ├── train_and_export.py
    ├── main.py
    ├── requirements.txt
    └── .env.example
```

---

## 3. MongoDB Setup & Login Flow Steps (Windows)

### A. MongoDB Setup
1. Install **MongoDB Community Server** from https://www.mongodb.com/try/download/community (check "Install MongoDB as a Service" during setup), **or** use a MongoDB Atlas connection string.
2. Verify MongoDB is running locally on default port `27017`:
   ```powershell
   mongosh --eval "db.runCommand({ ping: 1 })"
   ```
3. Configure `backend/.env` (copied from `backend/.env.example`):
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/defectlens
   JWT_SECRET=your_long_random_secret_here
   ```

### B. End-to-End Authentication & MongoDB Login Flow
1. **Landing Page (`/`):** User clicks **Register** or **Get Started** (`/register`).
2. **Registration (`POST /api/auth/register`):**
   - Express validates `name`, `email`, and `password` (min 6 chars).
   - `bcryptjs` hashes the password (12 salt rounds) and saves `{ name, email, passwordHash, riskBands, createdAt }` in MongoDB's `users` collection.
   - Server signs a JWT (`{ id: user._id }`) and returns `{ token, user }`.
3. **Login (`POST /api/auth/login`):**
   - Express looks up the user by `email` in MongoDB, compares the password against `passwordHash` via `bcrypt.compare`, and returns a signed JWT + sanitized user object.
4. **Session Persistence & Protected Routes (`GET /api/auth/me`):**
   - React stores the JWT in `localStorage` (`defectlens_token`) and attaches `Authorization: Bearer <token>` on every Axios request.
   - On page reload, `AuthContext` calls `/api/auth/me` with `protect` middleware verifying the JWT and hydrating `req.user` from MongoDB before allowing access to `/dashboard`, `/predict`, `/upload`, `/history`, `/models`, `/reports`, `/explain`, and `/profile`.
5. **Logout:** Clears `defectlens_token` from `localStorage`, resets auth context, and redirects to `/login`.

---

## 4. Setup & Running All Services (Windows PowerShell)

### Step A: Python ML Service (`/ml-service`)

1. Install Python dependencies:
   ```powershell
   cd ml-service
   python -m pip install -r requirements.txt
   ```
2. (First time only, if `ml-service/artifacts/registry.json` is not yet generated) Run the training and artifact export script using the 4 NASA CSVs in `ml-service/data/`:
   ```powershell
   python train_and_export.py
   ```
3. Start the FastAPI ML service on port `8000`:
   ```powershell
   python main.py
   ```
   Verify at `http://127.0.0.1:8000/health`.

### Step B: Express Backend (`/backend`)

1. Copy `.env.example` to `.env` and update `JWT_SECRET` and `MONGODB_URI`.
2. Install dependencies and start the server on port `5000`:
   ```powershell
   cd backend
   npm install
   npm run dev
   ```
   Verify at `http://localhost:5000/api/health`.

### Step C: React Frontend (`/frontend`)

1. Copy `.env.example` to `.env`.
2. Install dependencies and start Vite dev server on port `5173`:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.

> **Windows PowerShell Note:** If `npm` fails with `running scripts is disabled on this system`, invoke `npm.cmd` instead of `npm` (e.g., `npm.cmd install`, `npm.cmd run dev`).

---

## 5. REST API Endpoints

### Auth
- `POST /api/auth/register` — Register a user (`bcrypt` hashed password, returns JWT)
- `POST /api/auth/login` — Authenticate and return JWT
- `GET /api/auth/me` — Get current authenticated user
- `PATCH /api/auth/preferences` — Update profile name and configurable UI risk bands

### Predictions (JWT Protected)
- `POST /api/predictions/upload` — Upload `.py` source code or `.csv` metrics file (temp file cleaned up immediately)
- `POST /api/predictions/manual` — Predict from manually entered 21 static metrics
- `GET /api/predictions` — Paginated, searchable, filterable history + dashboard aggregates
- `GET /api/predictions/:id` — Single prediction detail with SHAP & What-If
- `POST /api/predictions/:id/what-if` — Live single-metric counterfactual simulation
- `DELETE /api/predictions/:id` — Delete prediction & associated report entries

### Models
- `GET /api/models` — Supported datasets, models, strategies, feature schema, and supported source languages
- `GET /api/models/performance` — Real 5×2 CV experimental tables, Brier calibration, Wilcoxon tests, Effort-aware Recall@20%LOC, and SHAP stability

### Reports (JWT Protected)
- `GET /api/reports` — List generated PDF reports
- `POST /api/reports/:predictionId` — Generate PDF report for a prediction
- `GET /api/reports/:id/download` — Download PDF report

---

## 6. Cloud & Vercel Deployment Guide

Because DefectLens consists of three tiers (React UI, Express API + MongoDB Atlas, and Python ML Service with 36 Scikit-learn/XGBoost/SHAP models):

1. **Deploy ML Service (`/ml-service`) on Render / Railway (Docker):**
   - Connect `https://github.com/chaitanya100303/software_defect_prediction` with Root Directory `ml-service` using [ml-service/Dockerfile](ml-service/Dockerfile).
   - Set `ALLOWED_ORIGINS=*` (or your Vercel backend/frontend URLs).
   - Copy the deployed ML service URL (e.g., `https://defectlens-ml.onrender.com`).

2. **Deploy Backend (`/backend`) on Vercel (or Render):**
   - Quick Import: https://vercel.com/new/clone?repository-url=https://github.com/chaitanya100303/software_defect_prediction&root-directory=backend
   - Set Root Directory to `backend` (uses [backend/vercel.json](backend/vercel.json) & [backend/api/index.js](backend/api/index.js)).
   - Add Environment Variables:
     - `MONGODB_URI`: your MongoDB Atlas connection string
     - `JWT_SECRET`: strong random secret
     - `ML_SERVICE_URL`: your deployed ML service URL from Step 1
     - `CORS_ORIGIN`: your Vercel frontend URL (e.g., `https://defectlens.vercel.app`)

3. **Deploy Frontend (`/frontend`) on Vercel:**
   - Quick Import: https://vercel.com/new/clone?repository-url=https://github.com/chaitanya100303/software_defect_prediction&root-directory=frontend
   - Set Root Directory to `frontend` (uses [frontend/vercel.json](frontend/vercel.json) for SPA React Router support).
   - Add Environment Variable:
     - `VITE_API_URL`: `https://<your-backend-vercel-url>/api`

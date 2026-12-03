# AgroDB AI Advisor – Smart Crop Recommendation & Farm Resource Management System

**AgroDB AI Advisor** is a full-stack smart agriculture mobile & web application powered by **React Native + Expo**, **Python FastAPI**, **MongoDB**, and **Groq AI**.

> **Workspace Folder Note:** This repository uses `Backend/` (FastAPI + PyMongo + Groq AI) and `Fronted/` (React Native + Expo TypeScript + Web).

---

## 1. Key Capabilities

- **Authentication & Role-Based Access**: Email/Password login, Phone + Demo OTP login, Registration (`farmer`, `agronomist`, `admin`), Password Reset, Guest Demo Mode, SecureStore/AsyncStorage JWT persistence.
- **Home Dashboard**: Live MongoDB counts, 6 summary KPI cards, horizontal quick-navigation ribbon, recent farmers, active/harvested crop logs, top seasonal crops, and recent AI advisory reports.
- **Smart Crop Advisor & Resource Calculators**:
  - Multi-factor Crop Recommendation engine (soil type, soil pH, season, irrigation/water availability, optional temperature & rainfall) with explicit planning assumptions & disclaimers.
  - **NPK Fertilizer Calculator** (computes DAP first and subtracts Nitrogen supplied by DAP before computing Urea to prevent double-counting Nitrogen, plus custom N/P/K percentages and 50 kg bag counts).
  - **Seed Requirement Calculator**, **Water Requirement Calculator** (Drip/Sprinkler/Furrow/Flood/Rainfed efficiency), and **Profit & Cost ROI Calculator**.
- **Groq AI Smart Agronomist & Voice Crop Doctor**:
  - FastAPI backend proxy to **Groq AI** (`groq` SDK, `llama-3.3-70b-versatile` for text and `meta-llama/llama-4-scout-17b-16e-instruct` for crop photo vision) supporting **Hindi**, **Hinglish**, and **English**, conversation context, image upload crop diagnosis, structured 7-part advisory reports, and `expo-speech` Text-to-Speech.
  - Safe, transparent `demo_fallback` mode when `GROQ_API_KEY` is not set.
- **Farmers & Farms Management**: Full CRUD, Search & Filters, Farmer Profile with joined cultivation & AI advisory history, and privacy-safe **QR Farmer ID Card** (embeds only the opaque `qr_token` reference ID, never PII).
- **Crop Master Database & Farm Records DBMS**: Searchable/filterable 11-crop reference master collection + paginated/sortable `farm_records`.
- **Analytics & PDF Reports**: Interactive SVG Bar & Pie charts (`react-native-svg`), Report generator across 8 report types with date filters, and real PDF export via both Backend ReportLab (`/api/reports/{id}/pdf`) and Expo Print/Sharing.
- **Additional Modules**: Weather Dashboard, Market Price Reference Dashboard, Fertilizer Inventory, Irrigation Scheduler, Notifications, Settings (runtime Backend URL editor & EN/हिंदी switch), and Admin Dashboard.

---

## 2. MongoDB Database Architecture

All SQL / SQLite / SQLAlchemy / Alembic layers have been completely replaced with **MongoDB** (`pymongo`).

### Collections & Indexes (`Backend/app/core/database.py`)

1. **`users`**: `user_id` (unique), `email` (unique sparse), `phone` (unique sparse), `password_hash`, `role`, `preferred_language`, `is_active`, `created_at`.
2. **`farmers`**: `farmer_id` (unique), `user_id`, `farmer_name`, `phone` (unique), `village`, `district`, `state`, `kisan_tag` (unique sparse), `qr_token` (unique).
3. **`farms`**: `farm_id` (unique), `farmer_id` (indexed), `farm_name`, `land_area`, `soil_type`, `irrigation_type`, `location`.
4. **`crops`**: `crop_id` (unique), `crop_name` (unique), `hindi_name`, `suitable_soils`, `season`, agronomic & sample economic rates.
5. **`farm_records`**: `record_id` (unique), `farm_id` & `season` (compound index), `crop_id` (indexed), `cultivated_area`, `sowing_date`, `harvest_date`, `estimated_yield`, `total_cost`, `estimated_revenue`, `status`.
6. **Supporting Collections**: `crop_recommendations`, `ai_advisories`, `fertilizer_inventory`, `irrigation_schedules`, `generated_reports`, `notifications`, `otp_challenges`, and `counters` (atomic sequence IDs).

---

## 3. Running Instructions (Two Terminals)

### Terminal 1 – FastAPI Backend (`Backend/`)

```powershell
cd Backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env              # Set MONGODB_URL and GROQ_API_KEY
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Swagger API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`
- Seed data (3 demo users, 5 sample farmers, 5 farms, 11 crops, 5 farm records, inventory, irrigation schedules, notifications, and sample advisory) is inserted automatically on startup.
- If local `mongod` is not running and `ALLOW_MONGOMOCK_FALLBACK=true` in development, the backend falls back to in-memory `mongomock` and explicitly reports `database_mode: "mongomock_dev_fallback"` in `/api/health`. For persistent storage, run `mongod` locally or configure a MongoDB Atlas `MONGODB_URL` in `Backend/.env`.

### Terminal 2 – React Native + Expo Frontend (`Fronted/`)

```powershell
cd Fronted
npm install
npx expo start
```

- Press `w` for Web (uses `react-dom` + `react-native-web`), `a` for Android Emulator, or scan the QR code in Expo Go.
- **Android Emulator**: `http://10.0.2.2:8000`
- **Web / iOS Simulator**: `http://localhost:8000`
- **Physical Phone**: Set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:8000` in `Fronted/.env` or tap **Backend API URL** on the Login / Settings screen.

---

## 4. Environment Variables (`Backend/.env`)

- `MONGODB_URL`: MongoDB connection string (e.g., `mongodb://localhost:27017` or `mongodb+srv://...`).
- `MONGODB_DB_NAME`: Database name (default `agrodb_ai`).
- `GROQ_API_KEY`: Groq AI API key (kept strictly on the backend).
- `GROQ_MODEL`: Default `llama-3.3-70b-versatile`.
- `GROQ_VISION_MODEL`: Default `meta-llama/llama-4-scout-17b-16e-instruct`.
- `JWT_SECRET_KEY`: JWT signing secret.
- `ENABLE_DEMO_OTP`: `true` in development to display demo OTPs without an SMS gateway.

---

## 5. Testing

### Backend (`pytest`)

```powershell
cd Backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (`TypeScript` + `Node Test` + Web Export)

```powershell
cd Fronted
npm run typecheck
npm test
```

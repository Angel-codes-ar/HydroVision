<div align="center">
  <img src="public/favicon.svg" alt="HydroVision Logo" width="76" height="76" />
  <h1>HydroVision</h1>
  <p><strong>Urban Water Resilience, Rainwater Harvesting &amp; Flood-Risk Intelligence</strong></p>
  <p>
    Track rooftop water reserves, forecast building supply days, and pinpoint urban waterlogging
    hotspots through interactive maps and machine-learning risk modeling.
  </p>

  <p>
    <a href="https://raincheck-v2p9.arcada.app/"><strong>Launch HydroVision ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="https://raincheck-v2p9.arcada.app/app/overview"><strong>Demo Workspace ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="https://raincheck-v2p9.arcada.app/map"><strong>Live Map ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="#getting-started"><strong>Local Setup</strong></a>
  </p>
</div>

> [!NOTE]
> **Simulation & Prototype Notice:** Monitoring locations are real cities, while environmental inputs, rainfall/incident histories, and sample building records are **simulated** (no live sensor, weather, or government alert feeds are connected). HydroVision is a planning and exploration prototype, not an emergency warning system.

---

## Visual Tour

### Landing Page & 3D Terrain Relief
Interactive landing experience featuring a Three.js relief terrain of India, animated weather layers, and quick entry into the demo workspace or live geospatial map.

![HydroVision Landing Page](docs/landing.png)

### Workspace Overview Dashboard
Track registered buildings, rainwater collection potential, available tank storage, shortage warnings, monthly consumption vs. collection trends, and priority inspection zones in one view.

![HydroVision Overview Dashboard](docs/dashboard.png)

### Live Geospatial Risk Map
Explore city-level and site-level monitoring zones over OpenStreetMap/CARTO tiles with risk filters, location search, building pins, and an offline Natural Earth fallback.

![HydroVision Live Map](docs/map.png)

---

## Key Features

- **Workspace Overview (`/app/overview`)** — Portfolio KPIs, 6-month usage vs. collection trends, risk distribution, critical storage alerts, and global quick search (`Ctrl/⌘ + K`).
- **Water Resources & Building Storage (`/app/water`, `/app/buildings`)** — Register buildings with roof area, material runoff coefficients, tank capacity, and daily consumption logs to track remaining days of supply.
- **Resource Optimisation (`/app/optimisation`)** — Model conservation targets and explore how usage reductions extend reserve days without altering historical logs.
- **ML Risk Prediction (`/app/risk`)** — Interactive 72-tree Random Forest classifier evaluating rainfall intensity, 24-hour rainfall, incident history, drainage capacity, elevation, and vulnerability, complete with per-feature path contributions.
- **Live Map (`/map`, `/app/map`)** — Leaflet map combining zone risk markers and registered buildings across cities, with risk-level filtering and optional device location lookup.
- **Reports & Workspace Settings (`/app/reports`, `/app/settings`)** — Portfolio summaries, reserve-day thresholds, and workspace management.
- **Auth + Demo Mode (`/login`, `/signup`)** — Email/password and Google authentication via Supabase, plus an instant **Explore Platform** browser-scoped workspace with editable example buildings.

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + TypeScript + Vite<br/>Three.js · Leaflet · Recharts"]
  API["Vercel Serverless JS (/api/*)<br/>Buildings · Zones · Workspace"]
  PRED["POST /api/predict<br/>Portable Random Forest (Node)"]
  PY["Optional FastAPI ML Service<br/>(ml/service.py)"]
  DB["Supabase<br/>Auth · PostgreSQL · RLS"]

  UI --> API
  UI --> PRED
  API --> DB
  UI -.->|vite --mode fastapi| PY
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 7, Tailwind CSS v4, React Router v7 |
| **Visualization & Maps** | Three.js, Leaflet & React-Leaflet, Recharts, Framer Motion, Lucide Icons |
| **Backend & Database** | Vercel Serverless JavaScript (`api/`), Supabase (`@supabase/supabase-js`, RLS) |
| **Machine Learning** | Python, scikit-learn (72-tree Random Forest), FastAPI (`ml/`), Node inference (`api/predict.js`) |

---

## Water Calculations & ML Model

### Rainwater & Demand Logic
- **Collection potential:** `Rainfall (mm) × Rooftop Area (m²) × Runoff Coefficient`
  - Illustrative coefficients: **Metal** `0.90`, **Concrete** `0.85`, **Tiled** `0.80`, **Other** `0.70`
  - Single rainfall events can only fill remaining free space in the tank.
- **Consumption & reserve days:** Daily demand averages up to seven distinct days of logged consumption (falling back to the registered average). Storage divided by daily demand estimates days remaining; falling below the workspace target triggers a warning, and below half triggers a critical alert.

### Risk Classifier (`ml/` & `api/predict.js`)
- `ml/train.py` generates 9,000 deterministic scenarios with an 80/20 stratified split, fits a median imputer and a **72-tree scikit-learn Random Forest**, saves `ml/raincheck.joblib`, and exports learned thresholds and per-node probabilities for lightweight serverless inference.
- `POST /api/predict` accepts `samples` with `intensity` (mm/h), `rainfall` (mm / 24h), `frequency` (incidents / 5 years), `drainage` (mm/h), `elevation` (m), and `vulnerability` (0–1), returning class probabilities, imputed values, and mean parent-to-child path contributions.
- `api/predict.js` runs tree traversal directly in Node for serverless deployments; for Python hosting, run `python -m uvicorn ml.service:app --port 8000` and proxy `/api/predict` (built into Vite `fastapi` mode).

---

## Project Structure

```text
HydroVision/
├── api/          # Serverless endpoints (buildings, zones, workspace, predict)
├── docs/         # Screenshots used in documentation
├── ml/           # Python training pipeline and FastAPI inference service
├── public/       # Static assets (favicon, geography.geojson)
├── server/       # Shared Node helpers, env handling, and model loader
└── src/          # React + TypeScript application (pages, contexts, styles, lib)
```

---

## Getting Started

### 1. Clone & install dependencies

```bash
git clone https://github.com/Angel-codes-ar/HydroVision.git
cd HydroVision
npm ci
```

### 2. Configure environment variables

Create a `.env.local` file in the project root with your Supabase credentials (never commit `.env.local`—`*.local` is ignored by `.gitignore`):

```env
# Client-side (safe to expose via Vite)
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

# Server-side only (Vercel / Node /api/* functions)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

> [!IMPORTANT]
> **`SUPABASE_SERVICE_ROLE_KEY` must remain strictly server-side.** It is only read by Node serverless functions (`api/db-client.js`, `server/environment.js`), never prefixed with `VITE_`, and excluded from browser bundles by `vite.config.ts`. Never expose or commit it to GitHub.

### 3. Run locally & build

```bash
# Start Vite dev server
npm run dev

# Typecheck and build for production
npm run build

# Lint codebase
npm run lint
```

### 4. Optional: Retrain or run the Python ML service

```bash
python -m pip install -r ml/training-requirements.txt
python -m ml.train
python -m uvicorn ml.service:app --port 8000
```

---

## Data Boundaries & Disclaimer

- Monitoring locations represent real cities; environmental inputs, incident counts, and sample building histories are **simulations**. No live government, sensor, weather, or alert feeds are connected.
- OpenStreetMap supplies street tiles and optional place searches (with CARTO as an alternate layer and Natural Earth via `world-atlas` as an offline fallback). Device location is requested only on demand.
- Synthetic holdout metrics are not evidence of real-world accuracy. **HydroVision is a planning and exploration prototype, not an emergency warning system.**

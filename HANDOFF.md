# NASA TrackDyno — Project Handoff & Context

## Architecture
- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4. Runs 100% client-side via `frontend/src/offlineEngine.ts` + `frontend/src/xrkParser.ts` (all physics, multi-format parsing including native binary AiM RaceStudio `.xrk`/`.xrz`, 6-gate anti-cheat, zero-shot custom column mapper, and photo/weather priors work offline in the browser with no backend required — 100% compatible with Firebase Spark Free Tier).
- **Backend (`backend/`)**: Optional FastAPI + NumPy/SciPy reference engine (`backend/app/physics.py`, `backend/app/parsers.py`, `backend/app/xrk_parser.py`) kept in 0.00 WHP parity with the TypeScript offline engine, covered by `pytest` (`backend/tests/test_trackdyno.py`).
- **Static Hosting (`docs/`, `docs-redirect/`, `firebase.json`, `.firebaserc`)**: Pre-built static bundle deployed to Firebase Hosting at `https://lapdyno.web.app` (with `https://trackdyno-cf096.web.app` 301-redirecting to `https://lapdyno.web.app`).
- **Personas (`.agents/agents/`)**: `orchestrator`, `track_admin_end_user`, and `race_engineer_qa` persona definitions for `/teamwork` QA cycles.

## Quick Start (New Machine / Personal Account)

```bash
# 1. Frontend dev server & production build
cd frontend
npm ci
npm run dev      # local dev server
npm run build    # outputs to frontend/dist

# 2. Optional Python backend & test suite (requires Python 3.10+; Homebrew Python 3.12 on macOS)
cd ../backend
/opt/homebrew/opt/python@3.12/bin/python3.12 -m venv .venv
./.venv/bin/pip install -r requirements.txt
PYTHONPATH=. ./.venv/bin/pytest tests/test_trackdyno.py -q
PYTHONPATH=. ./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# 3. Firebase Hosting (Spark Free Tier — https://lapdyno.web.app)
cd ../frontend
npm run build:hosting     # builds frontend/dist and syncs ../docs (+ 404.html)
npm run deploy:firebase   # builds, syncs ../docs, and deploys via firebase-tools
```

### Restoring Optional Raw Telemetry Test Data (`data/`)
If using the lightweight code zip (without `data/`), only `pytest` / optional FastAPI presets need `data/`:
1. Extract `Full Session Data-20261106T214834Z-1-001.zip` so the 34 lap CSVs sit in `data/Full Session Data/`.
2. Generate `data/sample_logs/` with:
   ```bash
   PYTHONPATH=backend ./backend/.venv/bin/python backend/generate_sample_logs.py
   ```

## Baseline Calibration & Benchmarks (#036 BMW E46 M3)
- **Scale Weight (with driver):** `3,095 lbs` (~2,915 lbs without driver; weighed post-20-min session with ~11–12 gal fuel, full cage, no driver cooler).
- **Tires:** Maxxis VR2 (`r_comp_200tw`), aero trim enabled.
- **Ground-Truth Reference:** **297.37 WHP SAE** (MCE Racing Dynojet, CF: SAE — avg of 297.88 / 297.63 / 296.59, May 23 2026; 244 lb-ft).
- **TrackDyno Verified Output:** **296.80 WHP** (−0.19% vs. Dynojet) in both TS and Python engines; UI headline on `aj_nov_sample_2026.csv.zip`: **299.4 WHP @ 6,875 RPM**.
- **Native AiM `.xrk` / `.xrz` & Spec E46 Support:** Binary AiM RaceStudio 2/3 `.xrk` and zlib-compressed `.xrz` logs (standalone or inside `.zip`) decode directly in-browser (`frontend/src/xrkParser.ts`) and in Python (`backend/app/xrk_parser.py`) with 0.00 WHP parity, including `#046 BMW Spec E46 (330Ci M54B30)` (`bmw_spec_e46`, ST5, 3,150 lbs).
- **Hidden Internal Team Torque Mode:** Toggle with `Shift+T` or 5 rapid taps on the top-left gauge icon (strictly hidden from the default public impound view).

## Known Non-Blocking P2 Follow-Ups
- Multi-file `.zip` archives that mix a `README.txt` or RPM-less companion CSV alongside valid telemetry CSVs.
- Clean 5 Hz logs *with* a steering channel can trigger a false `GATE-03` flag (10 Hz+ logs are unaffected).
- Minor copy consolidation for advanced technical labels and column-mapper button names.

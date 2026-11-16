# NASA TrackDyno — Virtual Dyno & Telemetry Compliance Platform

**2026 NASA Super Touring (ST1–ST6) & Time Trial (TT1–TT6) Impound Technical Inspection Prototype**

NASA TrackDyno is an offline-first telemetry compliance & virtual chassis dynamometer platform built for NASA impound officials and Series Directors. It ingests post-session telemetry logs at the impound scales, combines them with measured competition weight and atmospheric conditions, and computes a certified Wheel Horsepower (WHP) curve, NASA 6-Point Average WHP, Adjusted Weight-to-Horsepower Ratio (`Wt/HP`), and a 6-Gate Anti-Cheat Audit in **under 1 second** (45-second end-to-end impound workflow).

---

## Supported Data Logger Platforms

TrackDyno automatically detects file structures, metadata headers, coordinate encodings, lap beacons, and physical units across:

1. **Racelogic VBOX** — Per-lap `.csv` (`[File]`, `[Unit]`, `[Column name]`, DMS/DMM coordinates), `.zip` multi-lap session archives, and native `.vbo` logs (`[channel units]`, `[column names]`, `[data]`, arc-minute GPS).
2. **MoTeC i2 Pro** — `.csv` exports (10–50 Hz, quoted metadata header block, `"Ground Speed"`, `"Engine RPM"`, `"Brake Pres Front"`).
3. **AiM RaceStudio 2 / RaceStudio 3** — `.csv` / XRK-CSV exports with automatic `"Beacon Markers"` lap splitting and Imperial (`mph`, `psi`) unit normalization.
4. **Garmin Catalyst (+ Deutsch DTM06-4S CAN / OBDII Bridge)** — `.csv` exports with `Speed (mph)`, `Elevation (ft)`, and `Brake (psi)` conversion.
5. **RaceBox Pro / Generic Motorsport CSV** — Flat CSV telemetry logs with automatic GPS Start/Finish gate lap segmentation.

---

## Physics & Multi-Gear Longitudinal Solver

1. **2D Spatial Track Spline & Signed Road Grade ($\sin\theta = dH/ds$)**:
   - Projects `(Latitude, Longitude)` onto a 5-meter 2D spatial spline built from the session's Golden Lap via `scipy.spatial.cKDTree`.
   - Aggregates consensus median GPS altitude $H(s)$ across all flying laps at every 5 m station, smooths over a 25 m spatial kernel, and differentiates $dH/ds$ to obtain signed road grade $\sin\theta$ (never relying on unsigned `Vertical_velocity`).
2. **Zero-Phase Signal Preprocessing & Gear Ratio Clustering**:
   - Applies a 0.5 s centered rolling mean (5 samples at 10 Hz) to GPS velocity before central-difference differentiation $dv/dt$.
   - Automatically clusters mechanical transmission ratios (`RPM / Velocity`) and assigns rotational inertia factors $\gamma_3 = 0.085$, $\gamma_4 = 0.060$, $\gamma_5 = 0.048$.
3. **Steady WOT Gate & Governing Longitudinal Equation**:
   - Harvests straight-line WOT pulls (`TPS >= 95%`, `Brake < 0.4 bar`, constant gear over a 0.7 s centered window, `Satellites >= 10`, `|Lat G| <= 0.22g`, `|Steering| <= 12 deg`).
   - Computes specific net propulsive power before aerodynamic drag:
     $$a_{\text{net}} = (1 + \gamma_{\text{gear}})\frac{dv}{dt} + g\sin\theta + 0.12\,a_{\text{lat}}^2 g + 0.013\,g, \qquad p_{\text{net,roll}} = v \cdot a_{\text{net}}$$
4. **Simultaneous Multi-Gear OLS Drag & Power Solver (`5,250–7,750 RPM`)**:
   - Solves $p_{\text{net,roll}} = P_{\text{wheel,spec}}(\text{RPM}_{\text{bin}}) - k_{\text{aero}} v^3$ simultaneously across Gears 3, 4, and 5 via Ordinary Least Squares (`np.linalg.lstsq`), optionally bounded within $\pm 10\%$ of the reference chassis family $C_d \cdot A$.

---

## Six-Gate Anti-Cheat & Tamper Detection

| Gate | Exploit Vector | Automated Countermeasure |
| :--- | :--- | :--- |
| **GATE-01** | TPS / Brake Spoofing | Unconditional Kinematic Scan across all straightaway bursts regardless of reported TPS/Brake |
| **GATE-02** | Corner-Exit Overboost | Friction-Circle Propulsive Envelope comparing `0.28g–0.78g` corner-exit WOT vs straight-line WOT |
| **GATE-03** | Gear-Dependent Map Skew | Bounded $C_d A$ Reference Prior ($\pm 10\%$) & matched-RPM Gear 4 vs Gear 3 parity audit ($\le +3.0\%$) |
| **GATE-04** | On-Track Sandbagging | Multi-lap burst envelope spread & trap-speed kinematic consistency check |
| **GATE-05** | CSV Speed / RPM Scaling | 2D GPS Track Loop circumference lock ($\int v\,dt$ vs GPS geometry within $\pm 0.50\%$) & gear teeth check |
| **GATE-06** | Heavy-Fuel Early Pushing | Dynamic instantaneous lap fuel-mass curve $m(L)$ & Early vs Late stint WOT parity check |

---

## Running Locally

### Backend (FastAPI Compute Engine)
```bash
cd backend
PYTHONPATH=. .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Frontend (Vite + React + TypeScript + Tailwind CSS + Recharts)
```bash
cd frontend
npm run dev
```

### Running Validation Suite
```bash
cd backend
PYTHONPATH=. .venv/bin/pytest tests/test_trackdyno.py -v
```

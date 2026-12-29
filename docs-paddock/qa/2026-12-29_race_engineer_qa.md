# LapDyno Paddock: Race Engineer QA Report (Thunderhill East WTCC, Jan 6 2027)

**Tester:** Senior Race Engineer QA (subagent) · **Date:** 2026-12-29 · **Code under test:** HEAD `73a961a`
**Method:** I ran the real paddock solve path in Node 22 via jiti: `expandUploadedTelemetryFiles` → `recognizeWeatherAndCircuitFromFile` → `buildSolveParams` → `parseAndSolveUploadedFile` → `getCorrectionScale` / `computeComparison`. Each case ran in a fresh process, measured with `/usr/bin/time -l`. I made no changes to the repo or the drive, and created, edited and deleted no cars on the server.
**Scratch / reproducibility:** everything is in `race_eng/`:
- Scripts: `harness.ts`, `run_matrix.py`, `run_sens.py`, `offline_and_logic.ts`
- Raw output: `results_dec21.jsonl`, `results_other.jsonl`, `results_sens.jsonl`, `offline_and_logic.log`, `inbox.json`
- Read-only copies of the VBOX files: `vbox/`

The live server's UI result for car #36 (AiM session 4, STD) is **313.2 WHP, +5.31%, flagged**. That is identical to my harness number, so the UI and the engine path agree.

---

## Verdict: **CONDITIONAL PASS**

Use it to **collect data and compare internally** on Jan 6. **Do not email drivers their numbers until P0-1 and P0-2 are resolved.**

**What works:**
- Parsing is robust: 37 files/cases, 0 crashes. Every format parsed, including AiM RS3 CSV, AiM native XRK, VBOX .vbo, VBOX per-lap CSV, Garmin, RaceBox and MoTeC i2 CSV.
- It is fast: the 44.8 MB RS3 CSV solves in 0.92 s.
- Auto weather and session-date detection are correct when online.
- The server inbox scan works.

**What is not ready:**
- **The comparison number for the reference car is biased.** All three AiM STD results come out **+5.3 to +6.3%** vs the 297.37 Dynojet, so all are flagged.
- **The same car in the same session can read differently on AiM and VBOX.** The aero (CdA) fit sticks to its allowed limits instead of settling between them, so the two loggers disagree by up to **6.8%**.

---

## A. Format matrix (paddock default params, auto weather from Open-Meteo/METAR)

Settings: #036 M3 = `bmw_e36_e46_m3`, `r_comp_200tw`, 3,095 lb. Spec E46 = `bmw_spec_e46`, 3,150 lb. Lotus = stock-spec `mid_engine_compact`, 2,100 lb.
"Solve" = `parseAndSolveUploadedFile` wall time; "WOT" = seconds of clean full-throttle data.

| File | Parse | Platform | Hz | Laps / fly | WOT s | GPS-only | Peak WHP SAE | Peak WHP STD | 6-pt SAE / STD | WTQ SAE | Peak RPM | Solve ms | Session detected | Weather used (°F / inHg / %RH / mph) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AiM CSV s1 `…2905…001.csv` (11.8 MB) | ✅ | AiM RaceStudio 3 (CSV) | 20 | 4/3 | 34.6 | no | **301.8** | **316.2** | 280.0 / 293.3 | 241.8 | 7375 | 281 | 2026-12-21 9:25 AM PST | 43.2 / 29.67 / 84 / 0.7 (KWLW) · ⚠ GATE-03 FAIL |
| AiM CSV s3 `…2908…003.csv` (26.0 MB) | ✅ | AiM RS3 (CSV) | 20 | 8/5 | 79.0 | no | **301.0** | **315.2** | 280.2 / 293.4 | 246.5 | 7375 | 550 | 2026-12-21 10:04 AM | 45.5 / 29.68 / 79 / 1.5 |
| AiM CSV s4 East `…2912…004.csv` (44.8 MB) | ✅ | AiM RS3 (CSV) | 20 | 14/12 | 178.8 | no | **299.2** | **313.2** | 280.8 / 293.9 | 248.2 | 7375 | 916–999 | 2026-12-21 11:03 AM | 48.5 / 29.70 / 74 / 2.7 · GATE-03 WARN |
| VBOX0001.vbo (s1 part 1) | ✅ | Racelogic VBOX (.VBO) | 10 | 3/2 | 24.4 | no | 305.6 | 320.1 | 264.6 / 277.2 | 229.5 | 7125 | 75 | 2026-12-21 9:17 AM | 42.8 / 29.66 / 85 / 0.6 |
| VBOX0002.vbo (s1 part 2) | ✅ | VBOX (.VBO) | 10 | 4/3 | 37.4 | no | 313.0 | 327.9 | 291.3 / 305.2 | 245.3 | 7625 | 105 | 9:24 AM | 43.4 / 29.67 / 84 / 0.7 |
| VBOX0003.vbo (129 KB fragment) | ❌ expected | – | – | – | 0 | – | – | – | – | – | – | – | 9:50 AM | error ① |
| VBOX0004.vbo (177 KB fragment) | ❌ expected | – | – | – | 0 | – | – | – | – | – | – | – | 9:56 AM | error ① |
| VBOX0005.vbo (s3) | ✅ | VBOX (.VBO) | 10 | 8/5 | 85.2 | no | 299.1 | 313.2 | 277.5 / 290.6 | 245.5 | 7375 | 168 | 10:04 AM | 45.5 / 29.68 / 79 / 1.5 |
| VBOX0006.vbo / VBOX0007.vbo (60 KB fragments) | ❌ expected | – | – | – | 0 | – | – | – | – | – | – | – | 11:00 AM | error ① |
| VBOX0008.vbo (s4 East) | ✅ | VBOX (.VBO) | 10 | 14/12 | 193.8 | no | **319.5** | **334.4** | 304.5 / 318.7 | 268.0 | 7625 | 274 | 11:03 AM | 48.5 / 29.71 / 74 / 2.7 |
| VBOX0009.vbo (PM) | ✅ | VBOX (.VBO) | 10 | 11/8 | 141.9 | no | 325.1 | 340.0 | 305.4 / 319.4 | 271.2 | 7625 | 198 | 1:31 PM | 52.2 / 29.68 / 57 / 2.1 |
| VBOX0010.vbo (PM) | ✅ | VBOX (.VBO) | 10 | 8/5 | 84.1 | no | 301.5 | 315.4 | 283.4 / 296.5 | 241.5 | 7625 | 168 | 2:31 PM | 52.4 / 29.68 / 51 / 2.0 · GATE-03 FAIL |
| Lotus Elise `…_1251.xrk` | ✅ | AiM RS3 (.XRK) | 4 | 9/6 | 31.0 | no | 211.4 | 220.4 | 200.9 / 209.5 | 167.5 | 7625 | 132 | **2025-05-12** 9:11 AM PDT (warns "not event day" ✅) | 61 / 29.49 / 55 / 13.1 |
| Spec E46 `…_0399.xrk` (27 MB) | ✅ | AiM RS3 (.XRK) | 25 | 36/31 | 208.3 | no | 219.1 | 229.0 | 192.3 / 201.0 | 220.8 | 5875 | 1535 | 2026-09-13 8:29 AM PDT | 60.6 / 29.94 / 66 / 8.3 · GATE-05 WARN |
| `data/nick` Nick / TRod / Val .xrk | ✅ ×3 | AiM (.XRK) | 25 | 15/12, 9/6, 9/7 | 106 / 37 / 64 | no | 210.2 / 222.0 / 213.4 | 219.7 / 231.7 / 223.0 | – | 214 / 212 / 207 | 5875–6125 | 516–687 | Nov 7–8 2026 | OK |
| `data/trod/Trod` 10 per-lap CSVs (together) | ✅ merged into 1 session | VBOX (CSV) archive | 10 | 10/8 | 46.1 | no | 279.3 (as M3) | 290.5 | 255.5 | – | 7375 | 219 | **no date** (climatology 86 °F) | ⚠ see P1-6 |
| `data/trod/Trod` Lap 1 only | ❌ expected | – | – | – | 6.0 | – | – | – | – | – | – | – | – | error ① |
| `data/Full Session Data` 34 per-lap CSVs (AJ Nov baseline) | ✅ merged | VBOX (CSV) archive | 10 | 34/31 | 246.4 | no | **295.4** | 307.2 | 279.7 / 290.9 | 259.8 | 7125 | 670 | no date | 77 / 29.53 / 31 (HANDOFF weather) |
| `sample_logs` AiM RS3 / Garmin / RaceBox / VBO / MoTeC i2 CSV | ✅ ×5 | correct platform names | 10 / 20 | 7/5 | 30–48 | no | 293.7 / 293.7 / 293.7 / 293.5 / 290.0 | 306.0 / … / 302.1 | – | 252–254 | 7125 | 115–197 | no date | – |
| `sample_logs` Tamper GATE01/02/03/05 | ✅ | Generic CSV | 10 | 7/5 | – | no | 301.8 / 284.6 / 297.8 / 284.1 | – | – | – | – | ~110 | – | **all 4 detected** (GATE-01, 02, 03, 05 FAIL) ✅ |

① Error text: *"Insufficient full-throttle (WOT) data for statistical relevance: found 0 clean straightaway WOT samples (0.0s at 10 Hz), minimum 150 required (~15s of full-throttle pulls). Please upload a multi-lap session…"* It doesn't crash, and the action ("upload a multi-lap session") is correct. But "WOT", "samples" and "statistical relevance" are engineer jargon, and the message doesn't say *"this looks like a short fragment, pick the big file from the same time"* (P2-1).

**Weather recognition:** online it worked for every timestamped file, taking 0.3–4.2 s. It found the correct circuit (Thunderhill / Sonoma) and the correct local session date and time. The VBOX header clock says `12:03:01` (the logger's clock is 1 h off, DST); the engine correctly used the GPS UTC time (19:03Z = 11:03 AM PST). **Offline it is a problem: see P1-1.**

**Not covered:** there is **no real MoTeC `.ld` file** anywhere in the repo; the only one is synthetic, in the Python tests. The one MoTeC car is a gap: ask that driver to also bring an i2 CSV export (the CSV path works: 290.0 WHP SAE on the sample).

---

## B. Accuracy vs MCE Dynojet 297.37 WHP (#036, Dec 21)

Weather was auto (KWLW at session time); paddock defaults otherwise.

| Session | Logger | STD WHP | Δ vs 297.37 (STD) | ≤2%? | ≤5%? | SAE WHP | Δ (SAE) |
|---|---|---|---|---|---|---|---|
| s1 (9:17–9:32) | AiM CSV | 316.2 | **+6.33%** | ❌ | ❌ flag | 301.8 | +1.49% |
| s1 | VBOX0001 only | 320.1 | +7.64% | ❌ | ❌ | 305.6 | +2.77% |
| s1 | VBOX0002 only | 327.9 | +10.27% | ❌ | ❌ | 313.0 | +5.26% |
| s3 (10:04) | AiM CSV | 315.2 | **+6.00%** | ❌ | ❌ flag | 301.0 | +1.22% |
| s3 | VBOX0005 | 313.2 | +5.32% | ❌ | ❌ | 299.1 | +0.58% |
| s4 East (11:03) | AiM CSV | 313.2 | **+5.32%** | ❌ | ❌ flag | 299.2 | +0.62% |
| s4 East | VBOX0008 | 334.4 | +12.45% | ❌ | ❌ | 319.5 | +7.44% |
| PM 1:31 | VBOX0009 | 340.0 | +14.34% | ❌ | ❌ | 325.1 | +9.33% |
| PM 2:31 | VBOX0010 | 315.4 | +6.06% | ❌ | ❌ | 301.5 | +1.39% |
| Sonoma Nov baseline (34 laps) | VBOX CSV | 307.2 | +3.31% | ❌ | ✅ | 295.4 | −0.66% |

**Why the numbers are off:**
1. **The correction label on the reference is inconsistent (systematic ≈ +4.0–4.7%).**
   - The engine was calibrated and regression-tested with its **SAE** number against 297.37. See `backend/tests/test_trackdyno.py:55-56, :135, :1151`: every check is `compliance.peak_whp`, which is the SAE J1349 value. HANDOFF's "296.80 verified" is also SAE.
   - The QA brief and `.agents/agents/race_engineer_qa/agent.md:33` say 297.37 is **STD**.
   - STD/SAE is 1.040 at Sonoma conditions and 1.047 at Thunderhill conditions. So if the sheet really is STD, every paddock STD number for #036 is biased about +4–5% before any physics error.
   - In SAE, the AiM numbers are +0.6 to +1.5% (inside the 2% target). In STD they are +5.3 to +6.3% (all flagged).
2. **The aero (CdA) fit sticks to its limits instead of finding a real value (≈ ±3.5% WHP).**
   - In every Thunderhill session the free fit (`k_aero_unconstrained`) lands outside the allowed band (±14% of 1.18 m²):
     - AiM: k = 0.00037–0.00039 → stuck at the **lower** limit, CdA 1.073
     - VBOX s4/s9: k = 0.00062–0.00076 → stuck at the **upper** limit, CdA 1.287
     - Sonoma baseline: no limit hit (1.171)
   - A CdA difference of 0.214 m² is about 20 hp at the speeds where peak power happens. That explains the VBOX0008 (+7.4% SAE) and VBOX0009 outliers.
   - When I pinned CdA at 1.17 (`run_sens.py`), AiM and VBOX agree within 0.6% (table C). But Thunderhill then reads SAE 308.6–310.8 (+3.8–4.5%).
   - So the "good" AiM SAE agreement is partly luck: the low CdA limit is cancelling a real high reading.
3. **Cold air (likely +2–3%).** It was 43–52 °F on Dec 21. Both J1349 and J607 scale with √T, but real charge density scales closer to 1/T. Cold-day corrected numbers read high on real dynos too: at 48.5 °F vs 77 °F the gap is about 2.7%. The dyno day's weather wasn't recorded in the repo; get it from the MCE sheet.
4. **Fuel load: negligible.** Dynamic vs static fuel changes the result 0.1–0.3% (s4: 299.2 vs 299.5).
5. **Lap selection: negligible.** All flying laps vs last 5 is ≤0.5% (except VBOX s4: −0.6%).
6. **Wind: not a factor.** 0.6–2.7 mph.
7. **Layout / bypass: not a factor.** All sessions identified as "East Bypass / Cyclone (3.00 mi)", golden laps 1:56–2:00. AiM's own track name "5mi_BY" on s1/s3 doesn't match ~2:00 laps; that's an AiM track-DB naming issue, not a LapDyno one.
8. **Sample rate / split files.** The VBOX s1 numbers come from split files (D): 2–3 flying laps each, and the 6-pt on VBOX0001 is only 264.6.

---

## C. Cross-logger consistency (same car, same session; fixed weather 50 °F / 29.75 inHg / 70% RH)

| Session | AiM SAE (shipped) | VBOX SAE (shipped) | Δ VBOX−AiM | AiM SAE (CdA pinned 1.17) | VBOX SAE (CdA pinned 1.17) | Δ pinned |
|---|---|---|---|---|---|---|
| s1 | 302.6 | 313.5 (VBOX0002) / 304.7 (VBOX0001) | +3.6% / +0.7% | 310.8 | 322.2 (VBOX0002) | +3.7% (different data: VBOX split) |
| s3 | 301.9 | 300.0 | **−0.6%** ✅ | 310.3 | 308.4 | **−0.6%** ✅ |
| s4 East | 300.4 | 320.2 | **+6.6%** ❌ | 308.6 | 309.5 | **+0.3%** ✅ |

Session-to-session spread as shipped:
- AiM: 299.2–301.8 SAE (**0.9%**) ✅
- VBOX: 299.1–325.1 SAE (**8.7%**) ❌. With CdA pinned, VBOX s3/s4/s9/s10 = 308.4 / 309.5 / 314.2 / 310.2 (1.9%).

**Conclusion:** the loggers agree. The disagreement comes from the aero fit sticking to its limits.

---

## D. Multi-file selection

- **VBOX0001 + VBOX0002** (one session split across two files): `expandUploadedTelemetryFiles` returns **2 separate files** (the .vbo names don't match the per-lap filename pattern). `loadTelemetryFile` then uses **only `files[0]`** (`paddockSolve.ts:110`).
  - Result: whichever file is first in `selected_files` wins. 1+2 gives 305.6 (VBOX0001 only); 2+1 gives 313.0 (VBOX0002 only).
  - The operator sees **no warning**, and the result card's file list shows both files, implying both were used.
- **Trod per-lap CSVs (10 files):** merged correctly into one 10-lap session ✅. Selecting a single lap gives the plain WOT error (6.0 s).
- **Sonoma 34 per-lap CSVs:** merged correctly (34/31 laps) ✅.

## E. Correction math

- **Factors check out.** I recomputed the CFs independently and they match the engine to 4 decimals. At 48.5 °F / 29.70 inHg / 74% RH: SAE **0.9600**, STD **1.0048**, DIN 0.9881; STD/SAE = **1.0467**. At 77 / 29.53 / 31: SAE 0.9998, STD 1.0399 (1.040).
- **Formulas:**
  - J1349: 1.18·(990/P_dry)·√(T/298.15) − 0.18 ✅
  - J607/STD: 29.92 inHg dry, 60 °F, √T ✅
  - DIN: total pressure, 20 °C ✅
- **Humidity note:** if a given Dynojet computes STD on *total* pressure (some WinPEP setups do), the STD numbers differ by 0.8–0.9% in cold humid air (0.25 inHg vapour). Write the dyno's CF from the sheet into `dyno.cf` and compare.
- **`computeComparison`:** best pull = max over the pulls, string WHP values are handled, no pulls / 0 WHP → `null` ✅. Flag is `|pct| > threshold`.
  - Exactly +5.00% (displayed) gets **flagged** because of float precision (P2-3).
  - A string threshold "5" works.
  - Threshold 0 flags everything.
- **`reviewChecks` with event date 2026-12-21:**
  - Lotus (2025-05-12) and Spec E46 (2026-09-13) correctly fail "Session is from the event day" ✅, and the live server shows the same.
  - A session with **no date** (per-lap VBOX CSV, Trod, AJ Nov) **passes** silently (P1-6).
  - Dyno correction changed after solving → "same correction" fails ✅.
  - Editing a dyno pull recomputes the comparison (`CarDetail.tsx:142`) ✅.

## F. Performance (Node 22 on Mac; a proxy for a Windows browser)

| File | Size | Parse + solve | Weather lookup | Total incl. module import | Peak RSS |
|---|---|---|---|---|---|
| AiM s4 CSV | 44.8 MB | **0.92 s** | 0.36 s | 1.31 s | **632 MB** |
| AiM s3 CSV | 26.0 MB | 0.55 s | 1.2 s | 1.9 s | 422 MB |
| Spec E46 XRK | 27.0 MB | 1.54 s | 1.7 s | 3.3 s | 508 MB |
| VBOX0008 | 7.2 MB | 0.27 s | 4.2 s (network) | 4.5 s | 217 MB |

All well under 15 s. Expect 2–4× slower on a mid-range Windows laptop in Chrome (~3–5 s worst case).
- The browser parses the file twice (weather recognition plus solve) and downloads it from the local server first.
- ~630 MB per 45 MB CSV solve is fine on 8 GB+. Have a 16 GB laptop for safety.
- **If the network hangs, every solve takes an extra +9.5 s** (each weather request runs into its 4.2–4.5 s timeout).

## G. Server

- **pytest:** `tests/test_paddock_server.py` **6 passed** in 0.39 s.
- **`GET /inbox?include_usb=true`:**
  - Took **0.07 s**.
  - Drives: `/Volumes/easystore` ✅.
  - All 10 `VBOX000x.vbo` files listed as `usb` ✅. All 10 `.mp4` files excluded ✅.
  - The 5 rs3_downloads files are listed as `watch` ✅.
  - Fragments (VBOX0003/4/6/7) are listed with no hint (P2-1).
  - This only worked because the test event has `lookback_hours: 400`. With the default 36 h, a card from a previous day would show nothing.

---

## Ranked bugs / gaps

### P0: fix or decide before emailing any driver
**P0-1. Reference-correction mismatch makes STD comparisons read about +4–5% high.**
- **Where:** `backend/tests/test_trackdyno.py:55,135,1151` (the engine is validated with its SAE value against 297.37); `paddockSolve.ts:195-211` (paddock reports the dyno's correction).
- **Effect:** all three #036 AiM sessions come out +5.3 to +6.3% in STD and get flagged. Expect most STD-sheet cars to flag on Jan 6.
- **Fix:**
  - (a) Look at the actual MCE sheet and confirm whether 297.37 is SAE or STD, and record its CF.
  - (b) If it's STD, the engine's absolute calibration is ~4% high. Re-baseline the regression tests on `peak_whp * stdScale` and adjust the calibration, or publish the known offset in the review notes.
  - (c) If it's SAE, fix the brief and agent docs, and make sure each car's sheet correction is entered explicitly (see P1-2).
  - Until then, keep emails on hold for flagged cars ("needs_tony").

**P0-2. The aero (CdA) fit sticks to its ±14% limits, so the same session reads up to 6.8% apart on AiM vs VBOX, and VBOX s9 is +9.3% SAE.**
- **Where:** `paddockSolve.ts:66,70,83` (`bound_cda_prior: true`, `cda_bound_pct: c.default_cda_bound_pct ?? 0.14`).
- **Fix for paddock mode:**
  - Pin CdA for catalog cars (`cda_override_m2 = chassis.cda_ref`, `cda_bound_pct = 0`), or tighten the band to ≤5%.
  - **Add a warning** when `|fitted_cda − ref|/ref ≥ 0.95·bound` ("Aero fit hit its limit — result less certain").
  - With CdA pinned, AiM vs VBOX agree within 0.6% (s3, s4).
- **Longer term:** find out why VBOX gives k_unconstrained ≈ 0.62–0.76e-3 while AiM gives ≈ 0.38e-3 for the same laps. The GPS altitude ranges are similar (37–38 m), so suspect the WOT/coast sample classification from the VBOX CAN throttle channel: WOT was 193.8 s on VBOX vs 178.8 s on AiM.

### P1: fix before Jan 6 if at all possible
**P1-1. Offline weather silently uses summer temperatures.**
- **Behaviour:** when fetch fails, `recognizeWeatherAndCircuitFromFile` returns **74.5 °F / 29.65 / 34% "Offline ISA Altitude Baro"** for a 48.5 °F December morning. `paddockSolve.ts:174-184` accepts it as `source: 'auto'`, and no warning is added (`:206` only warns on unknown sources).
- **Effect:** +2.2% SAE (305.9 vs 299.2) and +1.7% STD on s4. If the network hangs, it also adds 9.5 s.
- **Fix:**
  - Treat `source_badge` matching /Offline|Climatology|ISA/ as *incomplete*: force manual entry, or at least add a warning.
  - Better: fall back to the logger's own outside-air channel. AiM `TEMP OUTSIDE` median was 11 °C = 51.8 °F on s4, close to KWLW's 48.5 °F.
  - Have a cheap handheld weather station in the paddock.

**P1-2. The server pre-fills the dyno correction, which defeats the review gate.**
- **Where:** `server.py:385-389` sets `dyno.correction = event.default_correction` (SAE) for every new car.
- **Effect:** the "Dyno sheet correction recorded" check (`paddockSolve.ts:246`) and the amber border (`CarDetail.tsx:473`) can never trigger. The live server's cars #12, #46, #77 all show `sae_j1349` without anyone having entered it.
- **Effect:** if a sheet is STD and the operator forgets to change it, the result is −4.5% wrong and passes the gate.
- **Fix:** create cars with `correction` unset. Keep the event default only as a suggestion in the dropdown.

**P1-3. Selecting several files silently uses only the first.**
- **Where:** `paddockSolve.ts:105-111`.
- **Effect:** VBOX Video HD2 sessions are split across files (VBOX0001+0002 = session 1), and the result depends on selection order.
- **Fix:**
  - If `expanded.files.length > 1`, either concatenate .vbo files whose UTC time ranges are contiguous, or pick the file with the most WOT/laps.
  - Always push a warning: "Used VBOX0001.vbo only (1 of 2 files)".
  - Store the file actually used in `result.files`.

**P1-4. Weather is reused when the file changes.**
- **Where:** `CarDetail.tsx:160` persists `track_weather: out.weather` with `source: 'auto'`; `paddockSolve.ts:166/174` reuses any complete weather.
- **Effect:** re-solving with a different session's file keeps the first session's weather (e.g. the 9:17 AM 42.8 °F used for a 2:31 PM 52.4 °F session: about −0.9% on the result).
- **Fix:** store `track_weather.session_utc` / `file`. Refresh auto weather when the file or session changes; only manual weather sticks.

**P1-5. GATE-03 false positive on AJ's clean 20 Hz AiM logs, and it depends on the weather.**
- **Cases:** s1 FAIL in all runs (`tamper_flagged=true`). s4 FAIL with 50 °F fixed weather but only WARN with auto weather. VBOX0010 FAIL.
- **Effect:** the paddock shows "Log integrity gate flagged — check before trusting" on legitimate cars (`paddockSolve.ts:205`).
- **Fix:** relax GATE-03 for paddock mode, or make it a review note rather than an integrity warning. The gate result should not depend on the weather inputs (investigate in `offlineEngine.ts`, GATE-03).

**P1-6. A session with an unknown date passes the "event day" check.**
- **Where:** `paddockSolve.ts:248` (`!r.session_date` → ok).
- **Effect:** per-lap VBOX CSVs (Trod, AJ Nov) carry no date and quietly get **climatology weather** (86 °F "No date in CSV"), with no warning.
- **Fix:** with no date, show "Session date unknown — confirm with driver" (not ok until the operator ticks it). Treat climatology weather as incomplete (as in P1-1).

**P1-7. Backup with a blank destination always fails.**
- **Where:** `server.py:713-715`. The default `paddock_data/backups` is never created, so the UI's "Leave blank for paddock_data/backups" (`PaddockApp.tsx:622`) returns 400. The test only covers an explicit `dest`.
- **Fix:** `dest_dir.mkdir(parents=True, exist_ok=True)` when it's the default.

**P1-8. Gmail pull marks a message as seen even when an attachment download failed, so that attachment is never retried.**
- **Where:** `scripts/paddock_pull_gmail.py:147,154` then `:164`.
- **Fix:** add to `seen` only if every attachment succeeded. Write `seen` after each message so a crash doesn't cause duplicate downloads.

**P1-9. Gmail car-number match takes the first number in the subject.**
- **Where:** `paddock_pull_gmail.py:119` (`#?\s*(\d{1,4})`).
- **Effect:** "2003 BMW M3 – car 36" matches **2003**, and "Jan 6 test car 46" matches **6**. A dyno-sheet photo can be auto-attached to the **wrong driver's car**.
- **Fix:** `re.search(r"(?:\bcar\b|#)\s*(\d{1,4})", subject, re.I)`; with no match, save to the unassigned folder.

**P1-10. No real MoTeC `.ld` has been validated in the TS engine,** and one MoTeC car is expected. Get a real .ld + .ldx before Jan 6, or require an i2 CSV export as backup.

### P2
1. **Fragment and short-file UX.** The error text ① is jargon. In the inbox, label files < ~300 KB or < 3 min as "short fragment".
   - Suggested text: "This file is only about 2 minutes with no full-throttle laps. Pick the larger file from the same time."
   - Where: `offlineEngine.ts:~6068` and `server.py:331`.
2. **Inbox lookback is relative to now, not the event date** (`server.py:583`). Default 36 h hides an SD card from an earlier day. Use `max(36 h, now − event_date)` or a "show all on this drive" toggle.
3. **Exact-threshold flag** (`paddockSolve.ts:156`): compare the rounded `pct` (2 dp) so a displayed "5.00%" isn't flagged against "within ±5%".
4. **Windows drive scan** (`server.py:262`) treats every DRIVE_FIXED letter except C: as USB. It scans internal D:/E: data disks to depth 6 (up to 4,000 files), which could be slow. Prefer DRIVE_REMOVABLE plus USB bus type (`IOCTL_STORAGE_QUERY_PROPERTY`), or cap the time per drive.
5. **Windows file locking.** `os.replace` in `_write_json` (`server.py:89`) can raise PermissionError when Defender or OneDrive holds the file. Add a retry/backoff, and tell operators to keep `PADDOCK_DATA_DIR` out of OneDrive-synced Documents.
6. **Downloads watch-folder noise.** Any `.csv`/`.txt` ≥ 2 KB is offered (`server.py:310`), e.g. bank CSVs and the fuel reports `r1.txt`. Sniff the first 4 KB for telemetry headers before listing.
7. **CSV export is missing audit columns** (`server.py:675-704`): session date, platform, warnings, correction CF, weather source/label, fitted CdA.
8. **Changing the dyno correction after solving** forces a re-solve. Rescale the stored result automatically: `cf_new/cf_old` is available from compliance.
9. **Gmail `--max 50`** silently truncates results, and `-from:me` skips files AJ forwards to himself. RS3 CSVs over 25 MB arrive as Drive links, which the script doesn't handle; document "use the file-drop page instead".
10. **Body read isn't covered by the timeout.** The weather fetch clears its abort timer before `res.json()` (`weatherCircuitEngine.ts:1868-1869, 2202-2203`), so a stalled response body could hang a solve.

## Recommended Jan 6 operating procedure (if P0/P1 are not all fixed)
1. Enter each car's dyno correction **from the sheet** (don't trust the pre-filled SAE). Record the sheet's CF and the dyno-day weather.
2. Enter **manual weather** from a handheld station every hour. Don't rely on auto weather if the paddock Wi-Fi or LTE is flaky.
3. For VBOX cars, attach **one** .vbo: the largest one covering the session. Ignore files under 300 KB.
4. Treat any VBOX result that differs from the driver's AiM (if they have both) by more than 2%, and any result with fitted CdA at a limit, as "needs Tony".
5. Hold all emails until P0-1 is settled.


---

# Re-verification (2026-12-29, against the updated working tree)

**Method:** `race_eng/reverify.ts` calls the **real updated `solveCar()` end-to-end**. `paddockApi.fetchCarFile` is served from disk; everything else uses the real network, or fetch is forced to fail for the offline cases. Car #036: catalog M3, 200TW, 3,095 lb (scaled), dyno SAE pulls 297.88 / 297.63 / 296.59, sheet date 2026-05-23, photo on file. Event: 2026-12-21, "Thunderhill East". Raw output: `results_reverify.jsonl`, `reverify.log`.

**Reference resolved:** the MCE sheet is **SAE**, so P0-1 is closed. Note that `computeComparison` uses the **best** pull (297.88), not the 297.37 average; Δ is ~0.17 pt lower against the average.

## (a) SAE accuracy and new warnings

| Session | Logger | SAE WHP | Δ vs 297.88 best (vs 297.37 avg) | Flag | Aero fit hit its limit? (raw k vs ±14% band) | New warnings shown |
|---|---|---|---|---|---|---|
| s1 | AiM | 301.8 | +1.32% (+1.49%) | no | **LOW** | "Log consistency check… note only" |
| s3 | AiM | 301.0 | +1.05% (+1.22%) | no | **LOW** | none |
| s4 East | AiM | 299.2 | +0.44% (+0.62%) | no | **LOW** | none |
| s1 | VBOX0001 | 305.6 | +2.59% | no | none | none |
| s1 | VBOX0002 | 313.0 | +5.08% | **yes** | LOW | none |
| s3 | VBOX0005 | 299.1 | +0.41% (+0.58%) | no | **LOW** | none |
| s4 East | VBOX0008 | 319.5 | **+7.26%** (+7.44%) | **yes** | **HIGH** | **none** ❌ |
| PM | VBOX0009 | 325.1 | +9.14% | yes | **HIGH** | none ❌ |
| PM | VBOX0010 | 301.5 | +1.22% | no | LOW | "Log consistency check…" |

AiM s1/s3/s4 are all within the 2% target. VBOX s3 is too; VBOX s4 is not.

### NEW P1-A: the "aero drag estimate hit its limit" warning never fires
It fired in **0 of 20 solves**, although the raw aero fit was outside its band in 15 of them.
- **Cause** (`paddockSolve.ts`, CdA-limit block): the check compares `fitted_cda_m2` against `cda_ref·(1±0.14)` = 1.015 / 1.345.
- But the engine reports a **blend**: `fitted = 0.35·prior + 0.65·clamped(k)` (`offlineEngine.ts:6182-6206`). So the reported CdA can only reach `cda_ref·(1 ± 0.65·0.14)` = **1.073 / 1.287**, which are exactly the values seen.
- **Fix (one line):** test the raw fit instead:
  `const kU = analysis.k_aero_unconstrained_m_inv, kP = analysis.k_aero_prior_m_inv, b = analysis.cda_bound_pct;`
  `if (analysis.bound_cda_prior && kP > 0 && (kU <= (1-b)*kP || kU >= (1+b)*kP)) …`
- **Caution on noise:** with that fix, the warning fires on **every** Dec 21 Thunderhill solve. Every AiM session hits the LOW side, and those are the *good* numbers. On this data only the **HIGH** side lines up with over-reads: VBOX s4 +7.3% and s9 +9.1% were both HIGH (2 of 2 HIGH cases were over 5%). Recommendation:
  - HIGH → "Aero estimate hit its high limit — likely over-reads; get a 2nd review".
  - LOW → no warning (or an info-only note).

## (b) Offline → "type weather" ✅
- Offline AiM s4 and offline VBOX0008 now both stop with: *"Couldn't get real weather for this session (no internet, or the file has no date/time). Type the track temperature and barometer in step 5, then solve again."*
- The old 74.5 °F ISA numbers are no longer used.
- With manual weather typed in, offline gives 299.2 WHP, identical to online at the same weather ✅.
- Cosmetic: `session_time` still ends in "• Offline ISA" when solved offline with manual weather.
- Per-lap VBOX CSV with no date (Trod), online: correctly refuses climatology and asks for typed weather ✅.

## (c) Multi-file ✅
- **VBOX0001 + VBOX0002:** *"2 separate sessions are ticked (VBOX0001.vbo, VBOX0002.vbo). Tick just one session in step 2. (Per-lap files from one session are combined automatically.)"*
- **Trod 10 per-lap CSVs** with typed weather: still merged into one session (10 laps / 8 flying, 46.1 s WOT), solves to 270.7 WHP SAE.
  - Warnings: "Session date unknown", "Session looks like Sonoma Raceway, not Thunderhill East".
  - Review check fails on event day and event track ✅.
- **Fragment VBOX0006:** `friendlySolveError` turns the error into *"Not enough full-throttle running in this file (need about 15 seconds of flat-out straights). Pick a longer session file…"* ✅. Make sure the UI actually calls it (I verified the function only).

## (d) Wrong track ✅
- Spec E46 Sonoma .xrk vs event "Thunderhill East" warns *"Session looks like Sonoma Raceway, not Thunderhill East"* plus "Session date 2026-11-08 is not the event day". Review checks fail ✅.
- Lotus (Thunderhill, 2025-05-12): no track warning (correct); the date warning fires ✅.
- The matching uses only the first word of the event track, so Thunderhill East vs West is not distinguished. Acceptable.

## (e) Server tests ✅
`tests/test_paddock_server.py`: **9 passed** in 0.58 s.

## (f) Gmail pull: static re-check
- **Retry ✅:** a failed message is no longer marked as seen. Two remaining P2s:
  - On retry, attachments that already succeeded are downloaded **again**, creating "(2)" duplicates. Skip a file if an identical name and size already exists, or track seen per `(mid, attachmentId)`.
  - `seen` is still written only at the end of the run.
- **Regex: P1-B, still wrong in common cases.** I ran the new expression on test subjects:

  | Subject | Picks |
  |---|---|
  | "Car 46 - Tony" | 46 ✅ |
  | "2003 BMW M3 car 36" | 36 ✅ |
  | "#36 dyno sheet" | 36 ✅ |
  | "Re: 2003 BMW M3 dyno" | none ✅ |
  | **"Jan 6 test – logger file"** | **6** ❌ |
  | **"Dyno sheet 5/23"** | **5** ❌ |
  | **"LapDyno 3 files"** | **3** ❌ |
  | **"Tony's E46 2 dyno pulls"** | **2** ❌ |
  | **"Fwd: car36 AiM"** | none ❌ (`\bcar\b` needs a boundary) |
  | **"M3 #036"** | "036", which ≠ car "36" (string lookup) ❌ |

  - **Effect:** the bare-number fallback can attach a dyno-sheet photo to the **wrong checked-in car**.
  - **Fix:** use `re.search(r"(?:\bcar|#)\s*#?\s*0*(\d{1,3})\b", s, re.I)` (drop the `\b` after "car", strip leading zeros), and normalize lookups with `str(int(x))`.
  - **Drop the bare-number fallback**, or accept it only when it is the *only* number in the subject **and** matches a checked-in car. Anything else goes to `inbox/dyno_sheets/` for manual assignment.

## Other checks
- No correction picked → solve blocked with *"Pick SAE or STD (as printed on the dyno sheet)"* ✅.
- STD sheet → 313.2 STD, +5.32%, flagged; it correctly follows the sheet ✅.

## CdA recommendation for Jan 6
**Keep the shipped ±14% blended fit. Do not pin or re-tune a week out.** The data supports this:
- Pinning CdA at 1.17 moves the AiM reference to SAE 308.6–310.8 (**+3.8 to +4.5%**), and tightening the band moves it the same way. Either change makes the one car we have ground truth for *worse*, with no validation on any other car.
- The shipped fit gives AiM +0.4 to +1.5% on all three sessions and VBOX s3 +0.4%. The failures are specific: VBOX sessions whose fit hits the **HIGH** limit.

What to do instead:
1. Ship **P1-A** (the warning must test the raw fit, and fire as a second-review warning only on the HIGH side). It's a one-line fix and low risk.
2. **Procedure:** any car whose aero fit hit the HIGH limit, or any VBOX result >5% over, gets a 2nd review before email. If a car logs both AiM and VBOX, report AiM.
3. After Jan 6, use the ~20 cars with dyno truth to decide the CdA band and blend properly.

## Updated verdict: **CONDITIONAL PASS, now acceptable for the Jan 6 event, including emails for unflagged cars.** Conditions:
1. Fix **P1-A** (the aero-limit warning is currently dead code). Until it's fixed, operators must treat **every VBOX result >5% over** as a 2nd-review case.
2. Fix or neuter the **P1-B** Gmail bare-number fallback, or have AJ check every auto-attached dyno-sheet photo against its car.
3. Keep the hold-email rule for flagged cars.

Everything else from the original P0/P1 list I re-tested is fixed: offline weather, multiple files, correction required, unknown date, wrong track, backup, pytest.

## Final re-check (P1-A and P1-B fixes)

**P1-A ✅** The high-side aero warning and the "No high-side aero warning" review check now fire on:
- VBOX s4 (319.5 WHP)
- VBOX s9 (325.1 WHP)
- Off-event Sonoma Spec E46 and Lotus files, which are already blocked by the date/track checks

It does **not** fire on AiM s1/s3/s4, VBOX s3, VBOX0001/0002, VBOX s10, or the STD-sheet case.

**P1-B ✅** Gmail subject matching now gives:

| Subject | Car |
|---|---|
| "Jan 6 test" | none |
| "Dyno sheet 5/23" | none |
| "LapDyno 3 files" | none |
| "Scar 5" / "Oscar 12" | none |
| "car36" | 36 |
| "#036" | 36 |
| "2003 BMW M3 car 36" | 36 |

Car numbers on both sides are normalized with `int()`, and non-numeric car numbers are guarded. Remaining P2: two cars like "36" and "36A" would map to the same key.

**FINAL VERDICT: PASS (with procedure)** for LapDyno Paddock at Thunderhill East on Jan 6 2027:
- Hold emails for any flagged car or any car with the high-side aero warning until a 2nd review.
- Type weather whenever auto weather is refused.
- Report the AiM result when a car logs both AiM and VBOX.

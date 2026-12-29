# LapDyno Paddock — Track Administrator UX Report (Jan 6 Thunderhill East rehearsal)

Role-played as a non-technical event admin. Headless Chrome (CDP) against http://localhost:8765/, event "QA Rehearsal — Thunderhill East (Dec 21 data)". No project files modified. Screenshots: `/Users/race/.gemini/antigravity/brain/a370efcb-79fc-4089-b646-926bf7f5e1e4/scratch/qa2/admin_audit/`.

**Overall:** the 8 numbered steps are easy to follow. I checked in 5 cars, attached 5 files, solved 4 of them, reviewed one and put its email in the outbox without reading any docs. The main risks for Jan 6 are (a) error messages showing up where I can't see them, (b) the Inbox makes it easy to attach the wrong file, and (c) a few setup choices (dyno correction, car model naming) where a wrong pick still gives a number.

---

## 1. Top confusion and jargon points (exact wording)

| Where | Exact text | Why an admin stumbles |
|---|---|---|
| Check-in form | checkbox labelled just **"OK"** | OK to what? It only becomes clear on the car page: "Driver said OK to use their data and email results". |
| Car setup, after Look up | **"2005 Lotus Elise (Series 2 1.8L VVTL-i) · CdA 0.67 m² · RWD · est. 2165 lbs with driver (stock)"** | "CdA 0.67 m²" means nothing to me. Also the suggested 2165 lbs differs from the 2050 I typed, and nothing says which one is used. |
| Car model list | **"BMW E46 330i/Ci (M54B30 Spec) (ST5)"** | The paddock calls this car a "Spec E46". I only found it by searching for "Spec". The engine codes and "(ST4)/(ST5)" class codes in brackets are noise. |
| Car model list | placeholder **"Pick a race car profile…"** | Only 8 cars are listed. For a walk-up, I'm not sure whether to pick the closest one or use Look up. |
| Dyno sheet | **"CF"**, **"6-point avg WHP"**, **"Gear"** | "CF" is jargon. I can't tell whether these fields are optional (only 6-pt says "Optional"). |
| Dyno sheet | correction placeholder **"Pick SAE / STD…"** | With the correction left blank, the section title still reads **"Compare (SAE)"** and **Solve is still allowed**. |
| Result details line | **"AiM RaceStudio 3 (CSV) · 12/14 laps · 178.8s full throttle · 6-pt 293.9 WHP · STD CF 1.0048 · …"** | "6-pt" and "CF 1.0048" are jargon. Fine to keep for the engineer, but I can't use it. |
| Review checklist | **"✗ Gap within ±5% (else review with Tony)"**, button **"Review with Tony"**, tooltip **"All checks must pass. Use "OK with note" after reviewing with Tony."** | Who is Tony? On test day, car #46's driver is *also* named **Tony** Rodriguez, so the button reads as if it's about that driver. Use a role ("race engineer") or make the name configurable. |
| Error on broken file | **"Insufficient full-throttle (WOT) data for statistical relevance: found 0 clean straightaway WOT samples (0.0s at 10 Hz), minimum 150 required (~15s of full-throttle pulls). Please upload a multi-lap session…"** | "WOT", "statistical relevance", "samples", "10 Hz". The last sentence is the only part I can act on. |
| Results email | label **"Body (Markdown)"**; body shows raw `**Dyno peak:**` | I don't know what Markdown is. The asterisks look like typos, so I'd be tempted to delete them. |
| Results email | **"Outbox emails become Gmail drafts when you ask Antigravity: "Create Gmail drafts from the LapDyno outbox.""** | I wouldn't know what or where "Antigravity" is on the day. |
| Watching panel | **"✓ /Users/race/.gemini/antigravity/brain/…/scratch/qa2/rs3_downloads"** | A raw path wrapped over 3 lines. A friendly name ("RaceStudio downloads folder ✓") would do. |
| Header | **"2026-12-21 · 5 cars · 1 data in · 3 flagged · 1 email ready"** plus badge **"1 email in outbox"** | Mostly clear. "Email ready" and "email in outbox" are said twice in different words. "Data in" is used for a car whose solve **failed** (#99), so it looks fine when it isn't. |
| Car page | **"Car changed since dyno"** | Clear. |

## 2. Duplicate or cluttered controls

- **Inbox: every file has a bright orange "Attach to #<selected car>" button.** After the USB scan there were 10–14 files, each with an identical primary button (see `09_car36_1920x1080.png`). One misclick attaches another car's file, and nothing asks me to confirm or shows a summary like "matches #36?". The only hint is the filename. The AJ files contain "2003" (the car's year), and VBOX files have no name hint at all.
- **"Remove" appears twice on the car page:** a ghost "Remove" next to the car name (deletes the car) and a ghost "Remove" next to the file (detaches the file). They look the same. The car one is dangerous and sits right under the name.
- **Driver details twice:** the check-in form (left) and step 1 "Driver" (centre) have the same 4 fields. After a duplicate-cancel, the left form stays filled with "36 / AJ Mirwani / aj.test@…".
- **Review buttons:** "Reviewed OK", "OK with note", "Review with Tony", "Hold (don't send)" plus a status badge. At 1366 px they wrap to two rows and the status badge ("OK with note") looks like a fifth button (`09_car36_1366x768_compare.png`).
- **Email status shown 3 times:** header badge, list badge "Email ready", and a step-7 dropdown "In outbox / Draft in Gmail / Sent".
- **"Drives: easystore"** shows before I've pressed Scan USB / SD, so it's unclear whether I still need to scan.

## 3. Layout and overflow per viewport size, plus console errors

| Viewport | Horizontal scroll? (`scrollWidth > innerWidth`) | Grid columns | Notes |
|---|---|---|---|
| 1366×768 | **No** (1358 vs 1366) | 304 / 638 / 352 px | All 3 columns fit. The Compare result is about 1,800 px down the page, so every solve needs a long scroll. The file name wraps over 4 lines. Review buttons wrap. `09_car36_1366x768.png`, `_compare.png` |
| 1440×900 | **No** (1432 vs 1440) | 304 / 712 / 352 | Fine. Compare is about 1,750 px down. `09_car36_1440x900*.png` |
| 1920×1080 | **No** (1912 vs 1920) | 304 / 1192 / 352 | Roomy, nothing overlaps. `09_car36_1920x1080*.png` |

- No elements overflow the right edge and nothing is clipped at any size.
- Once you scroll down a car's page, the car list and Inbox scroll out of view (they don't stay pinned). To switch cars you scroll back to the top.
- **Console:** 33 × `Failed to load resource: 401 … generativelanguage.googleapis.com/v1beta/models/{gemini-3-flash-preview, gemini-3.5-flash-lite, gemini-3.8-flash}:generateContent`, in groups of 3.
  - They repeat every ~15–25 s, **even while I was idle**: 21:11:11 → 21:13:57.
  - Nothing in the UI tells me about them. The "Look up" took ~10 s, probably while these calls failed.
  - No JS exceptions and no other console errors. Full list in `console.log` in the audit folder.

## 4. Upload and error-recovery findings, incl. the 43 MB solve timing

- **#36 43 MB AiM CSV solve: ~2 s** (polled every 2 s; finished before the first poll). The button changes to "Solving…", but at that speed I only saw it flip to "Re-solve". The 180 s worry didn't come true here. It may have been helped by the race-engineer tester parsing the same file at the same time; I can't confirm caching.
- Every other solve (VBOX 6.9 MB, Lotus 5.6 MB, Sonoma 25.8 MB, broken fragment) also finished in ≈2 s.
- **Scan USB / SD:** took ~1 s and listed 10 VBOX files (VBOX0001–0010) with "USB/SD · size · time". Clear.
- **Attach:** toast "Attached VBOX0008.vbo to #46". The file then appears ticked in step 2. Good.
- **Look up (Lotus):** ~10 s with "Looking…". It worked and added "2005 Lotus Elise … (looked up)" to the model list.
- **Broken file #99 (VBOX0006.vbo, 61 KB): P0 problem.** After clicking Solve, *nothing visible changed near the button*. The red error box appears at the **top** of the car page, about 1,500 px above the Solve button, which is off-screen. My screenshot right after the solve shows only an unchanged "Solve LapDyno" button (`06_car99_after_solve.png`). On the day I would click Solve again and again. The error text is also jargon (see §1). It never says the plain version: "This file is too short. Pick a longer session from the same car."
  - The car then shows "**Data in**" in the list and header. There's no "Problem" badge, so it gets forgotten.
- **Solve doesn't require a dyno number:** #99 solved with no dyno pull entered. That's fine for collecting data, but worth knowing.
- **Duplicate #36 check-in:** the browser confirm says *"Car #36 (AJ Mirwani) is already checked in. Add another?"*
  - Cancel → the app selects the existing #36. That part is good.
  - But the left form keeps the typed values and nothing explains what happened.
  - "OK" on that dialog **creates a second #36**. For an admin in a hurry, "OK" is the reflex click. Wording like "Open existing #36 / Add a second #36" would be safer.
- **Check-in with no email** (#99) is allowed silently. Step 7 later says "Add an email address in step 1", which is fine.
- **Wrong-correction trap (found by accident):** my script first left Correction blank on #36 instead of STD. Solve was still allowed and the result showed **"Compare (SAE)"**, +0.6% green.
  - Set to STD, the same car shows **+5.3% FLAGGED**.
  - The review checklist does catch a blank correction ("✗ Dyno sheet correction recorded (not set)", confirmed on #46, `10_car46_blank_correction.png`). But the section title and the big Difference box suggest everything is fine.

## 5. Numbers per car

| Car | File | Dyno (best pull) | LapDyno peak | Difference | Warnings | Review checks failing |
|---|---|---|---|---|---|---|
| #36 AJ Mirwani (E46 M3, 3095 Scaled, STD, MCE Dynojet, 2026-11-06) | AJ_…2912…csv (42.8 MB) | 297.4 WHP / 252.0 lb-ft | 313.2 WHP @ 7375 RPM / 259.8 lb-ft (6-pt 293.9) | **+5.3% (+15.8 WHP) FLAGGED** | none. Weather auto: KWLW 48.5°F 29.7 inHg 74% 2.7 mph, Dec 21 11:03 AM | Gap within ±5% only → "Reviewed OK" disabled. Used **OK with note** → email put in outbox. |
| #36 with correction blank (accidental) | same | 297.4 | (SAE) | +0.6% ✓ | — | — (see §4) |
| #46 Tony Rodriguez (E46 M3, 3095 Estimated, SAE default) | VBOX0008.vbo | 290.0 WHP | 319.5 WHP @ 7625 / 268.0 lb-ft (6-pt 304.5) | **+10.2% (+29.5) FLAGGED** | none. Session time reported "Dec 21 11:03 AM", identical to #36 although the file time is 12:30 PM | Gap |
| #12 Val Lotus (looked up 2005 Elise, 2050, SAE) | Lotus Elise_THill EST…xrk | 170.0 WHP | 209.0 WHP @ 7625 / 165.7 lb-ft (6-pt 198.6) | **+22.9% (+39.0) FLAGGED** | ⚠ "Session date 2025-05-12 is not the event day (2026-12-21)". Only 31 s full throttle / 6 of 9 laps, yet "Enough full-throttle data" ✓ | Session from event day; Gap |
| #77 Nick Spec (E46 330i Spec, 3150, SAE) | Spec E46_Sonoma…xrk | 205.0 WHP | 218.5 WHP @ 6125 / 218.3 lb-ft (6-pt 170.8) | **+6.6% (+13.5) FLAGGED** | ⚠ "Session date 2026-09-13 is not the event day (2026-12-21)". **No warning that the track is Sonoma, not Thunderhill.** Weather silently came from "Official Airport METAR (KDVO / KAPC)" (Sonoma-area airports). | Session from event day; Gap |
| #99 Broken File (E46 M3, 3000) | VBOX0006.vbo (61 KB) | — | — | — | Error: "Insufficient full-throttle (WOT) data…" (off-screen) | n/a; status stays "Data in" |

- **Sonoma file (step 5):** the app warns about the *date* clearly (amber ⚠ line and a red ✗ in the checklist). It does **not** say "wrong track". If someone's Sonoma file happened to be from Jan 6, nothing would catch it.
- **Results email for #36** (read as the driver): friendly and short. "WHP", "lb-ft" and "STD corrected" are fine for racers. My note appears under "A note on your result". It's signed "Thanks, AJ", which would be confusing when the driver is also AJ. The subject includes the internal event name "QA Rehearsal — … (Dec 21 data)", so make sure the real event name is set on Jan 6.
- **Settings** (opened, then Cancel): Event name / date / Dyno default (empty) / Flag gap 5% / PIN 1229 / look-back 400 h / watch folders.
  - There's no setting for default SAE/STD and no track location.
  - The data folder is named `2026-12-29-wtcc-thunderhill-east` while the event date is 2026-12-21. Minor.
- **Backup** (opened, then Cancel): "Saves a zip of everything … to a USB stick or folder", with an "easystore" button and a destination box. Clear.
- **Export CSV:** the link works and returns all cars with plain-English column headers. Good for Excel people.

## 6. Prioritized changes

**P0: would cause a mistake or a stall on Jan 6**
1. **Show solve errors next to the Solve button** (step 6), or scroll to the error. Rewrite the error in plain words: "Not enough full-throttle running in this file (needs ~15 s). Pick a longer session from this car." Mark the car "Problem" instead of "Data in". (`06_car99_after_solve.png`)
2. **Make the Inbox harder to misclick:** one primary button only for a file that matches the selected car; others secondary or "Attach to…". Or add a quick confirm/undo toast ("Attached VBOX0008 to #46 — Undo"). Today there are 10+ identical orange "Attach to #36" buttons. (`09_car36_1920x1080.png`)
3. **Block Solve, or shout, when Correction is blank.** Don't show "Compare (SAE)" when nothing was picked. A forgotten STD/SAE pick changed #36 from +0.6% ✓ to +5.3% FLAGGED. (`10_car46_blank_correction.png`)
4. **Duplicate check-in dialog:** replace the native "Add another?" OK/Cancel with explicit buttons ("Open #36" / "Add second #36") and clear the form on cancel.

**P1**
5. Wrong-track check: warn when the session GPS isn't at the event track (Sonoma file → Thunderhill event).
6. Replace "Tony" with a role, or make it configurable (it clashes with driver Tony Rodriguez).
7. Plain-language model names (drop the engine codes; add aliases like "Spec E46"). Say which weight is used after Look up. Hide "CdA".
8. Label the check-in "OK" box as "Driver OK'd data/email".
9. Email editor: hide "Markdown", show a formatted preview, and use a configurable sign-off name. Replace the "ask Antigravity" text with a button or clear instruction.
10. Keep the car list / Inbox pinned while scrolling, or add a "jump to Compare" link. The result sits ~1,800 px down at 1366×768.
11. Investigate the repeating Gemini 401 calls (every ~20 s, 3 models). They waste time and may slow Look up (~10 s).

**P2**
12. Shorten the result details line (move "6-pt", "CF 1.0048" behind a "details" toggle).
13. Watching panel: show friendly folder names instead of raw paths.
14. The review status badge looks like a button; distinguish it.
15. The "Remove" (car) and "Remove" (file) buttons look the same; rename the car one "Remove car…".
16. Add a default SAE/STD setting to Event settings. Fix the data folder date mismatch.
17. "Enough full-throttle data" ✓ at only 31 s (#12). Consider showing a "marginal" level.

### Screenshot index
`01_first_impression.png`, `02a_checked_in_36.png`, `02_car36_before_solve.png`, `02_car36_after_solve(_full).png`, `inbox_after_scan_46.png`, `03_car46_after_solve(_full).png`, `04_car12_lookup.png`, `04_car12_after_solve(_full).png`, `05_car77_after_solve(_full).png`, `06_car99_after_solve(_full).png`, `06b_duplicate_36.png`, `07a_email_draft.png`, `07b_outbox.png`, `08a_backup.png`, `08b_settings.png`, `09_car36_{1366x768,1440x900,1920x1080}(_compare).png`, `10_car46_blank_correction.png`. Raw step logs: `s2_out.txt` … `s9_out.txt`, `console.log`.

State left on the server: cars #36 (OK with note, email in outbox), #46, #12, #77, #99 (all left Not reviewed). #46 correction was briefly blanked, then restored to SAE. Nothing was removed and Settings were not changed. My headless Chrome (port 9333) has been shut down.


---

# Re-test (after fixes, 2026-12-29 ~21:21Z)

Same approach: a fresh headless Chrome on port 9333, killed afterwards. Screenshots are prefixed `R*`; raw logs are in `r_out*.txt`.

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | #99 Solve error near the button, in plain words, plus a "Problem" badge | **PASS** | The red box sits directly under "Solve LapDyno" in section 6 and is inside the viewport: "Not enough full-throttle running in this file (need about 15 seconds of flat-out straights). Pick a longer session file for this car, or note it and move on." The list shows `#99 · Problem · Broken File`, and the page shows "Last solve failed: …". `R1_car99_error.png` |
| 2a | Attach buttons grey unless the filename's car number matches | **PASS** | All 10 "Attach to #99" buttons are white/outline (rgb 255,255,255). `R2a_inbox_buttons.png` |
| 2b | Attach VBOX → Undo in toast | **PASS, with a caveat** | VBOX0003 → #99: the toast "Attached VBOX0003.vbo to #99 · Undo" appeared in 0.26 s. Undo removed it from #99 and it reappeared unattached in the Inbox. **Caveat:** on my *first* attach after the restart (VBOX0007), nothing visible happened for more than 2 s. The toast only showed up later, while I was already on #46 doing the duplicate test (visible in `R4a_dup_inline.png`). An admin would probably click again or walk away. I removed VBOX0007 from #99 afterwards with "Remove file". `R2b_toast.png`, `R2c_after_undo.png` |
| 3 | Blank correction → Solve disabled, message, title | **PASS** | Button "Re-solve" is disabled. The text says "Before solving: Pick SAE or STD (as printed on the dyno sheet)" and the title reads "Compare (SAE/STD not set)". Checklist: ✗ "Dyno sheet on file with correction recorded (not set)". Minor: the *old* result (+10.2%, line says "SAE") stays visible under the disabled button. Restored to SAE. `R3_blank_corr.png` |
| 4 | Duplicate check-in, inline | **PASS** | No browser dialog fired (dialog count 0). An amber box in the form says "Car #36 (AJ Mirwani) is already checked in." with "Open #36" (orange) and "Add as a different car". "Open #36" cleared all form fields and selected #36. No duplicate was created (cars: #12, #36, #46, #77, #99). `R4a_dup_inline.png` |
| 5 | Wording | **PASS** | Check-in box: "OK to use data". Model: "BMW Spec E46 (330Ci/i — No-Aero Spec) (ST5)". Look-up message (~1 s now, was ~10 s): "Using 2005 Lotus Elise (Series 2 1.8L VVTL-i) (RWD). Stock weight is about 2165 lbs with driver; the weight you type in is what's used." (no CdA). Result line: "…6-point avg 170.8 WHP · SAE · …" (no CF). Buttons: "Needs 2nd review", and the checklist says "(else get a 2nd review)". Email label: "Email text (**word** shows as bold)". Also "Remove car" / "Remove file" are now distinct. Leftover: "ask Antigravity" text still in step 7. `R5_lookup.png` |
| 6 | #77 Sonoma track warning | **PASS** | "⚠ Session looks like Sonoma Raceway, not Thunderhill East" and "✗ Session is from the event track", alongside the date warning. Also ✗ "Dyno sheet on file…", because #77 has no photo or date. `R6_car77.png` |
| 7 | #36 re-solve numbers and the "Dyno sheet on file" check | **PASS for the checklist; NEW issues below** | STD: Dyno 297.4 WHP / 252.0 lb-ft vs LapDyno 313.2 WHP @ 7375 / 259.8 lb-ft, **+5.3% (+15.8 WHP) FLAGGED**, 6-point avg 293.9. That's the same as before. No "Aero drag estimate hit its limit" warning appeared. "✓ Dyno sheet on file with correction recorded (STD)" passes via the sheet date 2026-11-06 (0 photos), and fails on #77, which has neither. `R7_car36_std.png` |
| 8 | Sticky columns at 1366×768 | **PASS** | Both side columns stay in view: top 80–85 px, bottom 752 px at scrollY 0/900/1800/2600, with no horizontal scroll. Minor: at 1366×768 the car-list panel shows only about 3 cars below the check-in form, and it has its own inner scrollbar. With 20 cars that's a lot of inner scrolling. `R8_1366_scroll_*.png` |

**Console:** 0 errors or warnings during the whole re-test. The repeating Gemini 401s are gone.

## New issues found in the re-test

1. **P0: #36's correction had changed from STD to SAE by the time I re-tested.**
   - I had set it to STD (my original-run CSV showed `std`). When I re-solved for item 7, the dropdown read **SAE**.
   - That solve gave LapDyno 299.2 WHP / 248.2 lb-ft, 6-point 280.8, **+0.6%**, every check ✓, and "Reviewed OK" became enabled.
   - Sheet date, dyno make, pulls and weight were all intact; only the correction had flipped.
   - Possible causes: the new "SAE default correction" migration on restart, or the concurrent race-engineer tester. Worth checking that existing cars' saved correction is never overwritten.
   - I set it back to STD and re-solved, which restored +5.3%.
2. **P0: a re-solve doesn't reset the review or the outbox email.**
   - While #36 showed SAE +0.6% (`R8_1366_scroll_1800.png`), it still had review "OK with note", the "Email ready" badge, and the outbox email saying "STD corrected … 313.2 WHP … +15.8 WHP (+5.3%)".
   - Any time the numbers change after review, the review should drop back to "Not reviewed" and the outbox email be marked stale, or regenerated.
3. **P1:** the first attach after a server restart was slow with no feedback (see 2b). Show a spinner or disable the button while attaching.
4. **P2:** the CSV export still has the old vehicle label "BMW E36/E46 M3 (S52/S54)" for cars set up before the rename; the UI shows "(Aero Trim)".
5. **P2:** when Solve is disabled for a blank correction, the stale previous result is still displayed. Grey it out or label it "out of date".

Final server state: #36 has STD, a +5.3% result, OK with note and its email in the outbox. #46 has SAE. #99 has only VBOX0006 and a Problem badge. #12 and #77 were re-solved or re-looked-up. No cars were removed and Settings were not changed. Chrome is shut down.

---

# Re-test 2 (frontend fixes, page reload only, ~21:26Z)

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | New car #55 "Race Test": in ONE `Runtime.evaluate`, set Correction=STD, pull 1 WHP 297.4 + blur, pull 2 WHP 296 + blur, sheet date 2026-11-06, then reload the page | **PASS** | Before reload: std / 297.4 / 296 / 2026-11-06. After reload and re-selecting #55: **std / 297.4 / 296 / 2026-11-06**. `RR1_car55_after_reload.png` |
| 2 | #36: change correction, check the review/email reset, re-solve both ways | **PASS** | Start: STD, "OK with note", email "ready", list "Email ready", +5.3%. → Set SAE: review **"Not reviewed"**, email section back to "Available after the comparison is reviewed…" (status none), list "Flagged", header drops "1 email ready". → Re-solve: **+0.6%** (list "Solved"). → Set STD and re-solve: **+5.3% (+15.8) FLAGGED**, still "Not reviewed", email none. The CSV row shows `std … 313.2,259.8,293.9,std,15.8,5.31,Y,,pending,…,none`. `RR2a_36_sae_changed.png`, `RR2b_36_std_resolved.png` |
| 3 | Attach VBOX to #55: "Attaching…", then toast + Undo | **PASS** | Sampled every 30 ms: at 31 ms the button read "Attaching…" (disabled); at 152 ms the toast read "Attached VBOX0004.vbo to #55 · Undo". Undo → #55 shows "No file yet…" and VBOX0004 is back in the Inbox. `RR3a_attaching.png`, `RR3b_toast.png` |

Console: 0 errors.

**Remaining minor issues (P2):**
- **CSV vehicle label still not fixed for older cars:** the CSV still has `BMW E36/E46 M3 (S52/S54)` for #36 while the UI shows "BMW E36/E46 M3 (Aero Trim)". The stored label seems to be used for cars set up before the rename.
- **Out-of-date result not greyed out after a correction change:** between changing the correction and re-solving, the old result stays at full strength (`RR2a`). It shows 313.2 / +5.3%, and the details line now says "· SAE ·" even though those numbers were STD. Only the checklist hints at it ("✗ LapDyno uses the same correction as the dyno sheet"). The "Old result (out of date)" greying only appears when Solve is blocked; it should also appear whenever the correction no longer matches the result.
- **New jargon:** the checklist item "No high-side aero warning" means nothing to an admin. Something like "No aero/drag warning" would be clearer.

Final state: #36 is STD, +5.3%, **Not reviewed**, email none; its review note text is kept. #55 "Race Test" is checked in with STD, pulls 297.4 and 296, sheet date 2026-11-06, and no files. Chrome is shut down.

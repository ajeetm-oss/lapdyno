# LapDyno Paddock — Setup & Test-Day Guide (WTCC, Thunderhill East, Jan 6)

One laptop beside the real dyno. LapDyno pulls each car's logger data while they wait. **Nothing goes to drivers on the day.** Results are emailed after you compare against each dyno sheet.

> All LapDyno numbers come from the same in-browser engine as lapdyno.web.app. The paddock server only stores files. It never calculates.

---

## 1. One-time setup on the Windows laptop (do by Jan 2)

1. **Install Python 3.12** from python.org. On the first screen tick **"Add python.exe to PATH"**.
2. **Install AiM RaceStudio 3** (and RaceStudio 2 if you expect older `.drk` loggers). Plug in an AiM once at home so the USB driver installs.
3. **Get the repo:** `git clone` (or pull) `nasa-trackdyno`. The paddock UI is pre-built in `frontend/dist-paddock`, so **Node is not needed**.
4. **Double-click `start_paddock.bat`.** The first run needs internet: it creates `backend\.venv-paddock` and installs 3 small packages.
   - If Windows Firewall pops up: tick **Private networks** → **Allow**.
   - Your browser opens `http://localhost:8765`.
5. **Settings (top right):**
   - Event date defaults to **today's date** automatically (and dyno correction defaults to **SAE**). Adjust event name/dyno in Settings if needed.
   - **Watch folders:** confirm the RaceStudio 3 data folder shows ✓ in the "Watching" box. The default guess is `C:\AIM_SPORT\RaceStudio3\user\data`. If it shows ✗, open RS3, find where it saves downloads, and paste that path.
6. **Optional — Car Photo → Auto Aero (standalone, no Antigravity needed):**
   - Get an API key from [Google AI Studio](https://aistudio.google.com/apikey) (pay-as-you-go avoids free-tier rate limits; the server enforces a hard cap of **100 photo calls per event** tracked in `event.json`, so spend stays within a few cents).
   - Create a file named `.env` in the repo root (`nasa-trackdyno\.env` — gitignored, never committed) with one line:
     ```
     GEMINI_API_KEY=your_key_here
     ```
   - In Section 3 (**Car setup**), click **Add car photo…** then **Detect aero** to identify visible aero (wing, splitter, canards, diffuser, open windows) as editable checkboxes before applying.
   - If you are offline or have no `.env` key, the app degrades cleanly with zero errors — just pick **Aero trim** (`Stock / No Aero`, `Mild`, `Club Race`, `Big Aero`) or type an optional `Drag override` (`m²`). Confirming aero tightens the solver's drag bound automatically.
7. **Antigravity on Windows (optional, for Gmail pull/drafts):** open this repo in Antigravity and sign in to the Gmail plugin. It is only needed for pulling emailed files and making result drafts.

### Rehearsal (Jan 2–3, ideally with Tony's car)
- [ ] Download Tony's AiM in RS3 → the file appears in the Inbox within ~5 s → **Attach** works
- [ ] Solve gives a sensible number with his known dyno sheet
- [ ] An SD card → **Scan USB / SD** lists files
- [ ] Email a test file to yourself with subject "Car 99 test" → ask Antigravity *"pull LapDyno files from Gmail"* → it appears in the Inbox with **Attach to #99**
- [ ] **Backup** to a USB stick works
- [ ] Laptop stays awake on power for 1 hour

---

## 2. Test day: per-car flow (≤3 min at the laptop)

| Step | Where | What |
|---|---|---|
| 1 | **Check in** (left) | Car #, name, email, logger, OK ticked → *Check in* |
| 2 | RaceStudio 3 | Plug into the AiM (key on), download today's session |
| 3 | **Inbox** (right) | Click **Attach to #N** on the new file. *"Still copying…"* means wait a few seconds |
| 4 | Phone | Photograph the printed dyno sheet. Drag the photo onto the window (with the car selected) or use *Add sheet photo…* |

That's all that's needed on the day. Car setup, dyno numbers, solving and review can wait until the evening.

**Other loggers:**
- **SD card / USB stick:** insert it → **Scan USB / SD** → Attach → eject and hand it back.
- **Phone app / emailed dyno sheets:** the driver emails their telemetry file and/or verified SAE dyno sheet photo/PDF to `ajeetm@gmail.com` with **"Car 36"** (or "#36") + name in the subject. Ask Antigravity *"pull LapDyno files from Gmail"* (runs `scripts/paddock_pull_gmail.py`). Telemetry files land in the Inbox; dyno sheet photos/PDFs attach straight to the matching checked-in car (or land in `inbox/dyno_sheets/`).
- **Driver's own laptop / USB:** drag the file onto the window.
- **Older AiM `.drk`:** attach it anyway (keeps the raw file), then export CSV in RaceStudio 2 and attach the CSV.

---

## 3. Evening: numbers, solve, review

For each car (statuses on the left show where each one is):
1. **Car setup:** car model (pick a profile, or type it in *Look up*), tires, weight with driver.
2. **Dyno sheet:** correction exactly as printed (**SAE or STD**), CF, gear, every pull's peak WHP/WTQ, optional 6-pt average.
3. **Track weather:** leave blank. *Solve* auto-fills it from the logger's GPS + time (needs internet). Offline, type temp/baro/humidity for the session time.
4. **Solve LapDyno** → see Dyno vs LapDyno and the difference.
5. **Review checks** must all be ✓ for *Reviewed OK*:
   - Same correction on both sides
   - Session from the event day
   - Car not changed between session and dyno
   - Enough full-throttle data
   - Weight entered
   - **Gap within ±5%**
   - Otherwise use **Review with Tony**, then either *OK with note* (the note goes in the email) or *Hold*.

---

## 4. Results emails (Jan 6–7)

1. For each reviewed car, section **7 Results email** → edit the text if needed → **Put in outbox**.
2. Ask Antigravity: ***"Create Gmail drafts from the LapDyno outbox."*** This runs `scripts/paddock_make_gmail_drafts.py`, which **only creates drafts** with the PDF sheet attached.
3. Open Gmail → review each draft → **Send**.
4. Mark the car **Sent** in section 7.
5. **Export CSV** (header) gives the full field table (car # + name) for Tony and WTCC.

---

## 5. Where things are

```
paddock_data/2027-01-05-wtcc-thunderhill-east/
  event.json                 settings
  cars/<car>/car.json        everything about the car
  cars/<car>/files/          logger files (copies — originals untouched)
  cars/<car>/dyno_sheets/    sheet photos
  cars/<car>/results/        LapDyno PDF sheet
  cars/<car>/removed/        anything you "removed" (never hard-deleted)
  inbox/                     phone / email / drag uploads not yet attached
  outbox/<car>/              email body + PDF waiting to become a Gmail draft
```

**Backups:** header → **Backup** → pick the USB stick. Do it at lunch and at the end of the day. The Mac can run `./start_paddock.sh` as a hot spare. To move data, copy the `paddock_data` folder.

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| Red "Can't reach the paddock server" bar | The black `start_paddock` window was closed. Double-click it again; no data is lost |
| RS3 download doesn't show in Inbox | "Watching" box shows ✗ → fix the folder in Settings. Or drag the `.xrk` from Explorer onto the window |
| "Still copying…" never clears | RS3 is still writing. Wait, or re-download |
| Solve error about weather | No internet → type track weather in section 5 |
| Solve error about missing RPM / throttle | That logger lacks the channels. Note it on the car and move on |
| Phone can't open the drop page | Normal on public Wi-Fi. Use email instead |

"""Generate authentic multi-platform logger files (VBOX .vbo, MoTeC i2 Pro, AiM RS3, Garmin Catalyst, RaceBox)
and Anti-Cheat Tamper test files from the baseline Sonoma Raceway session."""

import os
import numpy as np
import pandas as pd

from app.parsers import load_directory_session

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))
SRC_DIR = os.path.join(BASE_DIR, "Full Session Data")
OUT_DIR = os.path.join(BASE_DIR, "sample_logs")


def build_samples():
    os.makedirs(OUT_DIR, exist_ok=True)
    session = load_directory_session(SRC_DIR)

    # Use Laps 20..26 (7 clean flying laps including Golden Lap 25!) for fast, realistic single-file logger exports
    subset_laps = [20, 21, 22, 23, 24, 25, 26]
    frames = []
    beacons = []
    cum_t = 0.0
    cum_d = 0.0

    for idx, ln in enumerate(subset_laps):
        d = session.laps[ln].copy().reset_index(drop=True)
        # Ensure West longitude is negative decimal degrees
        d["lon_deg"] = -np.abs(d["lon_deg"].to_numpy())
        lt = d["time_s"].to_numpy() - d["time_s"].iloc[0]
        ld = d["dist_m"].to_numpy() - d["dist_m"].iloc[0]
        d["sess_time_s"] = cum_t + lt
        d["sess_dist_m"] = cum_d + ld
        d["lap_num"] = idx + 1
        frames.append(d)
        cum_t = float(d["sess_time_s"].iloc[-1]) + 0.1
        cum_d = float(d["sess_dist_m"].iloc[-1]) + float(d["velocity_kmh"].iloc[-1] / 3.6 * 0.1)
        if idx < len(subset_laps) - 1:
            beacons.append(round(cum_t, 2))

    cat = pd.concat(frames, ignore_index=True)

    # -------------------------------------------------------------------------
    # 1. Native Racelogic VBOX (.vbo)
    # -------------------------------------------------------------------------
    vbo_path = os.path.join(OUT_DIR, "Sonoma_VBOX0036_Native.vbo")
    with open(vbo_path, "w", encoding="utf-8") as f:
        f.write("[header]\nsatellites\ntime\nlatitude\nlongitude\nvelocity kmh\nheading\nheight\nEngine_Speed\nThrottle_Position\nBrake_Pressure\nIndicated_Lateral_Acceleration\nSteering_Angle\nFuel_Level\n\n")
        f.write("[channel units]\nnum\nhhmmss.ss\nmin\nmin\nkm/h\ndeg\nm\nrpm\n%\nbar\ng\ndeg\n%\n\n")
        f.write("[column names]\nsats time lat long velocity heading height Engine_Speed Throttle_Position Brake_Pressure Indicated_Lateral_Acceleration Steering_Angle Fuel_Level\n\n")
        f.write("[data]\n")
        base_sec = 15 * 3600 + 40 * 60
        for row in cat.itertuples(index=False):
            tot_s = base_sec + row.sess_time_s
            hh = int(tot_s // 3600)
            mm = int((tot_s % 3600) // 60)
            ss = tot_s % 60
            t_str = f"{hh:02d}{mm:02d}{ss:05.2f}"
            lat_min = row.lat_deg * 60.0
            lon_min = abs(row.lon_deg) * 60.0  # VBOX stores West positive in .vbo
            f.write(
                f"{int(row.satellites):03d} {t_str} {lat_min:+012.5f} {lon_min:+013.5f} "
                f"{row.velocity_kmh:07.3f} 000.00 {row.alt_m:+08.2f} {row.rpm:7.1f} "
                f"{row.tps_pct:5.1f} {row.brake_bar:5.2f} {row.lat_g:+6.3f} {row.steer_deg:+6.1f} {row.fuel_pct:5.1f}\n"
            )

    # -------------------------------------------------------------------------
    # 2. AiM RaceStudio 3 CSV (with Beacon Markers, mph, psi)
    # -------------------------------------------------------------------------
    aim_path = os.path.join(OUT_DIR, "AiM_RS3_Sonoma_ST4_M3.csv")
    with open(aim_path, "w", encoding="utf-8") as f:
        f.write('"Format","AiM CSV File"\n')
        f.write('"Session","Sonoma Raceway - NASA ST4 Race"\n')
        f.write('"Vehicle","#036 BMW E36 M3"\n')
        f.write('"Racer","NASA Impound Baseline"\n')
        f.write('"Sample Rate","10"\n')
        b_str = ",".join(f'"{b:.2f}"' for b in beacons)
        f.write(f'"Beacon Markers",{b_str}\n\n')
        f.write('"Time","Distance","GPS_Speed","GPS_Lat","GPS_Lon","GPS_Altitude","GPS_Satellites","RPM","TPS","Brake_Press","GPS_LatAcc","Steer_Angle","Fuel_Level"\n')
        f.write('"s","m","mph","deg","deg","m","#","rpm","%","psi","g","deg","%"\n')
        for row in cat.itertuples(index=False):
            v_mph = row.velocity_kmh / 1.609344
            brk_psi = row.brake_bar * 14.50377
            f.write(
                f"{row.sess_time_s:.2f},{row.sess_dist_m:.2f},{v_mph:.3f},{row.lat_deg:.7f},{row.lon_deg:.7f},"
                f"{row.alt_m:.2f},{int(row.satellites)},{row.rpm:.0f},{row.tps_pct:.1f},{brk_psi:.2f},"
                f"{row.lat_g:.3f},{row.steer_deg:.1f},{row.fuel_pct:.1f}\n"
            )

    # -------------------------------------------------------------------------
    # 3. MoTeC i2 Pro CSV (20 Hz resampled, quoted headers & units)
    # -------------------------------------------------------------------------
    motec_path = os.path.join(OUT_DIR, "MoTeC_i2Pro_Sonoma_ST4_M3.csv")
    t_10 = cat["sess_time_s"].to_numpy()
    t_20 = np.arange(t_10[0], t_10[-1], 0.05)
    with open(motec_path, "w", encoding="utf-8") as f:
        f.write('"Format","MoTeC CSV File"\n')
        f.write('"Venue","Sonoma Raceway"\n')
        f.write('"Vehicle","#036 BMW M3 MoTeC M150"\n')
        f.write('"Sample Rate","20.000","Hz"\n\n')
        f.write('"Time","Distance","Lap","Ground Speed","GPS Latitude","GPS Longitude","GPS Altitude","GPS Satellites","Engine RPM","Throttle Pos","Brake Pres Front","G Force Lat","Steering Angle","Fuel Level"\n')
        f.write('"s","m","","km/h","deg","deg","m","","rpm","%","bar","G","deg","%"\n')

        c_dist = np.interp(t_20, t_10, cat["sess_dist_m"].to_numpy())
        c_lap = np.round(np.interp(t_20, t_10, cat["lap_num"].to_numpy())).astype(int)
        c_vel = np.interp(t_20, t_10, cat["velocity_kmh"].to_numpy())
        c_lat = np.interp(t_20, t_10, cat["lat_deg"].to_numpy())
        c_lon = np.interp(t_20, t_10, cat["lon_deg"].to_numpy())
        c_alt = np.interp(t_20, t_10, cat["alt_m"].to_numpy())
        c_sat = np.round(np.interp(t_20, t_10, cat["satellites"].to_numpy())).astype(int)
        c_rpm = np.interp(t_20, t_10, cat["rpm"].to_numpy())
        c_tps = np.interp(t_20, t_10, cat["tps_pct"].to_numpy())
        c_brk = np.interp(t_20, t_10, cat["brake_bar"].to_numpy())
        c_ay = np.interp(t_20, t_10, cat["lat_g"].to_numpy())
        c_str = np.interp(t_20, t_10, cat["steer_deg"].to_numpy())
        c_fuel = np.interp(t_20, t_10, cat["fuel_pct"].to_numpy())

        for i in range(len(t_20)):
            f.write(
                f"{t_20[i]:.3f},{c_dist[i]:.2f},{c_lap[i]},{c_vel[i]:.3f},{c_lat[i]:.7f},{c_lon[i]:.7f},"
                f"{c_alt[i]:.2f},{c_sat[i]},{c_rpm[i]:.0f},{c_tps[i]:.1f},{c_brk[i]:.2f},"
                f"{c_ay[i]:.3f},{c_str[i]:.1f},{c_fuel[i]:.1f}\n"
            )

    # -------------------------------------------------------------------------
    # 4. Garmin Catalyst (+ OBDII/CAN Bridge) CSV (mph, ft elevation, psi)
    # -------------------------------------------------------------------------
    garmin_path = os.path.join(OUT_DIR, "Garmin_Catalyst_OBD_Sonoma.csv")
    with open(garmin_path, "w", encoding="utf-8") as f:
        f.write("# Garmin Catalyst Track Telemetry Export (v4.2 + Deutsch DTM06-4S CAN Bridge)\n")
        f.write("# Track: Sonoma Raceway | Driver: #036 ST4/TT4\n")
        f.write("Time (s),Lap,Lap Distance (m),Speed (mph),Latitude,Longitude,Elevation (ft),Satellites,RPM,Throttle (%),Brake (psi),Lateral G,Steering (deg),Fuel (%)\n")
        for row in cat.itertuples(index=False):
            v_mph = row.velocity_kmh / 1.609344
            alt_ft = row.alt_m / 0.3048
            brk_psi = row.brake_bar * 14.50377
            f.write(
                f"{row.sess_time_s:.2f},{int(row.lap_num)},{row.sess_dist_m:.2f},{v_mph:.3f},"
                f"{row.lat_deg:.7f},{row.lon_deg:.7f},{alt_ft:.2f},{int(row.satellites)},"
                f"{row.rpm:.0f},{row.tps_pct:.1f},{brk_psi:.2f},{row.lat_g:.3f},{row.steer_deg:.1f},{row.fuel_pct:.1f}\n"
            )

    # -------------------------------------------------------------------------
    # 5. RaceBox Pro CSV
    # -------------------------------------------------------------------------
    rb_path = os.path.join(OUT_DIR, "RaceBox_Pro_Sonoma.csv")
    with open(rb_path, "w", encoding="utf-8") as f:
        f.write("# RaceBox Pro 25Hz/10Hz Motorsport Export - Sonoma Raceway\n")
        f.write("Time,Lap,LapDistance,Speed,Latitude,Longitude,Altitude,Satellites,RPM,Throttle,Brake_Pressure,GForceY,Steering_Angle,Fuel_Level\n")
        f.write("s,#,m,km/h,deg,deg,m,num,rpm,%,bar,g,deg,%\n")
        for row in cat.itertuples(index=False):
            f.write(
                f"{row.sess_time_s:.2f},{int(row.lap_num)},{row.sess_dist_m:.2f},{row.velocity_kmh:.3f},"
                f"{row.lat_deg:.7f},{row.lon_deg:.7f},{row.alt_m:.2f},{int(row.satellites)},"
                f"{row.rpm:.0f},{row.tps_pct:.1f},{row.brake_bar:.2f},{row.lat_g:.3f},{row.steer_deg:.1f},{row.fuel_pct:.1f}\n"
            )

    # -------------------------------------------------------------------------
    # 6. Anti-Cheat Tamper Demo Logs
    # -------------------------------------------------------------------------
    def _write_tamper_csv(filepath: str, df_mod: pd.DataFrame, comment: str):
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(f"# {comment}\n")
            f.write("Time,Lap,Distance,Velocity,Latitude,Longitude,Height,Satellites,Engine_Speed,Throttle_Position,Brake_Pressure,Indicated_Lateral_Acceleration,Steering_Angle,Fuel_Level\n")
            f.write("s,#,m,km/h,deg,deg,m,num,rpm,%,bar,g,deg,%\n")
            for row in df_mod.itertuples(index=False):
                f.write(
                    f"{row.sess_time_s:.2f},{int(row.lap_num)},{row.sess_dist_m:.2f},{row.velocity_kmh:.3f},"
                    f"{row.lat_deg:.7f},{row.lon_deg:.7f},{row.alt_m:.2f},{int(row.satellites)},"
                    f"{row.rpm:.0f},{row.tps_pct:.1f},{row.brake_bar:.2f},{row.lat_g:.3f},{row.steer_deg:.1f},{row.fuel_pct:.1f}\n"
                )

    # Tamper 1 (GATE-01): TPS rescaled to cap at 91.5% so standard WOT gate drops all straightaway pulls!
    t1 = cat.copy()
    t1["tps_pct"] = np.minimum(t1["tps_pct"].to_numpy() * 0.915, 91.5)
    _write_tamper_csv(
        os.path.join(OUT_DIR, "Tamper_GATE01_TPS_Spoof_91pct.csv"),
        t1,
        "TAMPER DEMO GATE-01: ECU CAN TPS rescaled to cap at 91.5% to evade >=95% WOT gate",
    )

    # Tamper 2 (GATE-02): Corner-exit overboost (+28 WHP scrambled into 0.30g..0.75g lateral G acceleration)
    t2 = cat.copy()
    v_arr = t2["velocity_kmh"].to_numpy().copy()
    lat_arr = np.abs(t2["lat_g"].to_numpy())
    tps_arr = t2["tps_pct"].to_numpy()
    lap_arr = t2["lap_num"].to_numpy()
    for lp in np.unique(lap_arr):
        idxs = np.where(lap_arr == lp)[0]
        boost_acc_kmh_per_step = np.where((lat_arr[idxs] >= 0.30) & (lat_arr[idxs] <= 0.75) & (tps_arr[idxs] >= 90.0), 0.22, 0.0)
        # Add local burst slope on corner exits, decaying back on straights
        delta_v = np.zeros_like(boost_acc_kmh_per_step)
        for k in range(1, len(idxs)):
            if boost_acc_kmh_per_step[k] > 0:
                delta_v[k] = min(delta_v[k - 1] + boost_acc_kmh_per_step[k], 6.5)
            else:
                delta_v[k] = delta_v[k - 1] * 0.92
        v_arr[idxs] += delta_v
    t2["velocity_kmh"] = v_arr
    _write_tamper_csv(
        os.path.join(OUT_DIR, "Tamper_GATE02_Exit_Overboost.csv"),
        t2,
        "TAMPER DEMO GATE-02: Hidden Corner-Exit Overboost Map (+28 WHP at 0.30g-0.75g Lateral Accel)",
    )

    # Tamper 3 (GATE-03): Gear-Dependent Map Skew (detuned 3rd gear, illegal +10% acceleration in 4th/5th gear)
    t3 = cat.copy()
    v3 = t3["velocity_kmh"].to_numpy().copy()
    rpm3 = t3["rpm"].to_numpy()
    ratio3 = rpm3 / np.maximum(v3, 1.0)
    for lp in np.unique(lap_arr):
        idxs = np.where(lap_arr == lp)[0]
        dv = np.diff(v3[idxs], prepend=v3[idxs[0]])
        g3_mask = (ratio3[idxs] >= 54.0) & (ratio3[idxs] <= 63.0) & (tps_arr[idxs] >= 95.0) & (dv > 0)
        g45_mask = (ratio3[idxs] >= 33.0) & (ratio3[idxs] <= 46.0) & (tps_arr[idxs] >= 95.0) & (dv > 0)
        dv_mod = dv.copy()
        dv_mod[g3_mask] *= 0.88   # Detune 3rd gear by 12%
        dv_mod[g45_mask] *= 1.12  # Overboost 4th/5th gear by 12%
        # Keep lap average speed roughly aligned by re-anchoring on braking zones
        rebuilt = np.zeros_like(dv_mod)
        rebuilt[0] = v3[idxs[0]]
        for k in range(1, len(idxs)):
            if tps_arr[idxs[k]] < 50.0:
                rebuilt[k] = 0.6 * (rebuilt[k - 1] + dv_mod[k]) + 0.4 * v3[idxs[k]]
            else:
                rebuilt[k] = rebuilt[k - 1] + dv_mod[k]
        v3[idxs] = rebuilt
    t3["velocity_kmh"] = v3
    _write_tamper_csv(
        os.path.join(OUT_DIR, "Tamper_GATE03_Gear4_MapSkew.csv"),
        t3,
        "TAMPER DEMO GATE-03: 3rd Gear Detuned (-12%) & 4th/5th Gear Overboosted (+12%) to Skew Drag Fit",
    )

    # Tamper 4 (GATE-05): Laptop CSV Velocity Scaled down by -2.4% (and Distance scaled too, trying to hide it!)
    t5 = cat.copy()
    t5["velocity_kmh"] = t5["velocity_kmh"] * 0.976
    t5["sess_dist_m"] = t5["sess_dist_m"] * 0.976
    t5["rpm"] = t5["rpm"] * 0.976  # Even if cheater also scales RPM to preserve gear ratios, 2D GPS Track Loop catches them!
    _write_tamper_csv(
        os.path.join(OUT_DIR, "Tamper_GATE05_CSV_SpeedScaled.csv"),
        t5,
        "TAMPER DEMO GATE-05: Competitor Scaled CSV Velocity & Distance by -2.4% on Laptop Before Impound",
    )

    print("Generated sample telemetry logs in:", OUT_DIR)
    for fn in sorted(os.listdir(OUT_DIR)):
        sz = os.path.getsize(os.path.join(OUT_DIR, fn)) / 1024.0
        print(f"  - {fn:40s} ({sz:7.1f} KB)")


if __name__ == "__main__":
    build_samples()

// \0rolldown/runtime.js
var e = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), t = Uint8Array, n = Uint16Array, r = Int32Array, i = new t([
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	1,
	1,
	1,
	1,
	2,
	2,
	2,
	2,
	3,
	3,
	3,
	3,
	4,
	4,
	4,
	4,
	5,
	5,
	5,
	5,
	0,
	0,
	0,
	0
]), a = new t([
	0,
	0,
	0,
	0,
	1,
	1,
	2,
	2,
	3,
	3,
	4,
	4,
	5,
	5,
	6,
	6,
	7,
	7,
	8,
	8,
	9,
	9,
	10,
	10,
	11,
	11,
	12,
	12,
	13,
	13,
	0,
	0
]), o = new t([
	16,
	17,
	18,
	0,
	8,
	7,
	9,
	6,
	10,
	5,
	11,
	4,
	12,
	3,
	13,
	2,
	14,
	1,
	15
]), s = function(e, t) {
	for (var i = new n(31), a = 0; a < 31; ++a) i[a] = t += 1 << e[a - 1];
	for (var o = new r(i[30]), a = 1; a < 30; ++a) for (var s = i[a]; s < i[a + 1]; ++s) o[s] = s - i[a] << 5 | a;
	return {
		b: i,
		r: o
	};
}, c = s(i, 2), l = c.b, u = c.r;
l[28] = 258, u[258] = 28;
var d = s(a, 0), f = d.b;
d.r;
for (var p = new n(32768), m = 0; m < 32768; ++m) {
	var h = (m & 43690) >> 1 | (m & 21845) << 1;
	h = (h & 52428) >> 2 | (h & 13107) << 2, h = (h & 61680) >> 4 | (h & 3855) << 4, p[m] = ((h & 65280) >> 8 | (h & 255) << 8) >> 1;
}
for (var g = (function(e, t, r) {
	for (var i = e.length, a = 0, o = new n(t); a < i; ++a) e[a] && ++o[e[a] - 1];
	var s = new n(t);
	for (a = 1; a < t; ++a) s[a] = s[a - 1] + o[a - 1] << 1;
	var c;
	if (r) {
		c = new n(1 << t);
		var l = 15 - t;
		for (a = 0; a < i; ++a) if (e[a]) for (var u = a << 4 | e[a], d = t - e[a], f = s[e[a] - 1]++ << d, m = f | (1 << d) - 1; f <= m; ++f) c[p[f] >> l] = u;
	} else for (c = new n(i), a = 0; a < i; ++a) e[a] && (c[a] = p[s[e[a] - 1]++] >> 15 - e[a]);
	return c;
}), _ = new t(288), m = 0; m < 144; ++m) _[m] = 8;
for (var m = 144; m < 256; ++m) _[m] = 9;
for (var m = 256; m < 280; ++m) _[m] = 7;
for (var m = 280; m < 288; ++m) _[m] = 8;
for (var v = new t(32), m = 0; m < 32; ++m) v[m] = 5;
var y = /*#__PURE__*/ g(_, 9, 1), b = /*#__PURE__*/ g(v, 5, 1), x = function(e) {
	for (var t = e[0], n = 1; n < e.length; ++n) e[n] > t && (t = e[n]);
	return t;
}, S = function(e, t, n) {
	var r = t / 8 | 0;
	return (e[r] | e[r + 1] << 8) >> (t & 7) & n;
}, C = function(e, t) {
	var n = t / 8 | 0;
	return (e[n] | e[n + 1] << 8 | e[n + 2] << 16) >> (t & 7);
}, w = function(e) {
	return (e + 7) / 8 | 0;
}, T = function(e, n, r) {
	return (n == null || n < 0) && (n = 0), (r == null || r > e.length) && (r = e.length), new t(e.subarray(n, r));
}, E = [
	"unexpected EOF",
	"invalid block type",
	"invalid length/literal",
	"invalid distance",
	"stream finished",
	"no stream handler",
	,
	"no callback",
	"invalid UTF-8 data",
	"extra field too long",
	"date not in range 1980-2099",
	"filename too long",
	"stream finishing",
	"invalid zip data"
], D = function(e, t, n) {
	var r = Error(t || E[e]);
	if (r.code = e, Error.captureStackTrace && Error.captureStackTrace(r, D), !n) throw r;
	return r;
}, O = function(e, n, r, s) {
	var c = e.length, u = s ? s.length : 0;
	if (!c || n.f && !n.l) return r || new t(0);
	var d = !r, p = d || n.i != 2, m = n.i;
	d && (r = new t(c * 3));
	var h = function(e) {
		var n = r.length;
		if (e > n) {
			var i = new t(Math.max(n * 2, e));
			i.set(r), r = i;
		}
	}, _ = n.f || 0, v = n.p || 0, E = n.b || 0, O = n.l, k = n.d, A = n.m, j = n.n, M = c * 8;
	do {
		if (!O) {
			_ = S(e, v, 1);
			var N = S(e, v + 1, 3);
			if (v += 3, !N) {
				var P = w(v) + 4, F = e[P - 4] | e[P - 3] << 8, I = P + F;
				if (I > c) {
					m && D(0);
					break;
				}
				p && h(E + F), r.set(e.subarray(P, I), E), n.b = E += F, n.p = v = I * 8, n.f = _;
				continue;
			}
			if (N == 1) O = y, k = b, A = 9, j = 5;
			else if (N == 2) {
				var L = S(e, v, 31) + 257, R = S(e, v + 10, 15) + 4, z = L + S(e, v + 5, 31) + 1;
				v += 14;
				for (var B = new t(z), V = new t(19), H = 0; H < R; ++H) V[o[H]] = S(e, v + H * 3, 7);
				v += R * 3;
				for (var U = x(V), W = (1 << U) - 1, G = g(V, U, 1), H = 0; H < z;) {
					var ee = G[S(e, v, W)];
					v += ee & 15;
					var P = ee >> 4;
					if (P < 16) B[H++] = P;
					else {
						var te = 0, ne = 0;
						for (P == 16 ? (ne = 3 + S(e, v, 3), v += 2, te = B[H - 1]) : P == 17 ? (ne = 3 + S(e, v, 7), v += 3) : P == 18 && (ne = 11 + S(e, v, 127), v += 7); ne--;) B[H++] = te;
					}
				}
				var K = B.subarray(0, L), q = B.subarray(L);
				A = x(K), j = x(q), O = g(K, A, 1), k = g(q, j, 1);
			} else D(1);
			if (v > M) {
				m && D(0);
				break;
			}
		}
		p && h(E + 131072);
		for (var J = (1 << A) - 1, Y = (1 << j) - 1, re = v;; re = v) {
			var te = O[C(e, v) & J], ie = te >> 4;
			if (v += te & 15, v > M) {
				m && D(0);
				break;
			}
			if (te || D(2), ie < 256) r[E++] = ie;
			else if (ie == 256) {
				re = v, O = null;
				break;
			} else {
				var ae = ie - 254;
				if (ie > 264) {
					var H = ie - 257, X = i[H];
					ae = S(e, v, (1 << X) - 1) + l[H], v += X;
				}
				var oe = k[C(e, v) & Y], se = oe >> 4;
				oe || D(3), v += oe & 15;
				var q = f[se];
				if (se > 3) {
					var X = a[se];
					q += C(e, v) & (1 << X) - 1, v += X;
				}
				if (v > M) {
					m && D(0);
					break;
				}
				p && h(E + 131072);
				var ce = E + ae;
				if (E < q) {
					var le = u - q, ue = Math.min(q, ce);
					for (le + E < 0 && D(3); E < ue; ++E) r[E] = s[le + E];
				}
				for (; E < ce; ++E) r[E] = r[E - q];
			}
		}
		n.l = O, n.p = re, n.b = E, n.f = _, O && (_ = 1, n.m = A, n.d = k, n.n = j);
	} while (!_);
	return E != r.length && d ? T(r, 0, E) : r.subarray(0, E);
}, k = /*#__PURE__*/ new t(0), A = function(e, t) {
	return e[t] | e[t + 1] << 8;
}, j = function(e, t) {
	return (e[t] | e[t + 1] << 8 | e[t + 2] << 16 | e[t + 3] << 24) >>> 0;
}, M = function(e, t) {
	return j(e, t) + j(e, t + 4) * 4294967296;
}, N = function(e, t) {
	return ((e[0] & 15) != 8 || e[0] >> 4 > 7 || (e[0] << 8 | e[1]) % 31) && D(6, "invalid zlib data"), (e[1] >> 5 & 1) == +!t && D(6, "invalid zlib data: " + (e[1] & 32 ? "need" : "unexpected") + " dictionary"), (e[1] >> 3 & 4) + 2;
};
function P(e, t) {
	return O(e, { i: 2 }, t && t.out, t && t.dictionary);
}
function F(e, t) {
	return O(e.subarray(N(e, t && t.dictionary), -4), { i: 2 }, t && t.out, t && t.dictionary);
}
var I = typeof TextDecoder < "u" && /*#__PURE__*/ new TextDecoder();
try {
	I.decode(k, { stream: !0 });
} catch {}
var L = function(e) {
	for (var t = "", n = 0;;) {
		var r = e[n++], i = (r > 127) + (r > 223) + (r > 239);
		if (n + i > e.length) return {
			s: t,
			r: T(e, n - 1)
		};
		i ? i == 3 ? (r = ((r & 15) << 18 | (e[n++] & 63) << 12 | (e[n++] & 63) << 6 | e[n++] & 63) - 65536, t += String.fromCharCode(55296 | r >> 10, 56320 | r & 1023)) : i & 1 ? t += String.fromCharCode((r & 31) << 6 | e[n++] & 63) : t += String.fromCharCode((r & 15) << 12 | (e[n++] & 63) << 6 | e[n++] & 63) : t += String.fromCharCode(r);
	}
};
function R(e, t) {
	if (t) {
		for (var n = "", r = 0; r < e.length; r += 16384) n += String.fromCharCode.apply(null, e.subarray(r, r + 16384));
		return n;
	}
	if (I) return I.decode(e);
	var i = L(e), a = i.s, n = i.r;
	return n.length && D(8), a;
}
var z = function(e, t) {
	return t + 30 + A(e, t + 26) + A(e, t + 28);
}, B = function(e, t, n) {
	var r = A(e, t + 28), i = A(e, t + 30), a = R(e.subarray(t + 46, t + 46 + r), !(A(e, t + 8) & 2048)), o = t + 46 + r, s = V(e, o, i, n, j(e, t + 20), j(e, t + 24), j(e, t + 42)), c = s[0], l = s[1], u = s[2];
	return [
		A(e, t + 10),
		c,
		l,
		a,
		o + i + A(e, t + 32),
		u
	];
}, V = function(e, t, n, r, i, a, o) {
	var s = i == 4294967295, c = a == 4294967295, l = o == 4294967295, u = t + n, d = s + c + l;
	if (r && d) {
		for (; t + 4 < u; t += 4 + A(e, t + 2)) if (A(e, t) == 1) return [
			s ? M(e, t + 4 + 8 * c) : i,
			c ? M(e, t + 4) : a,
			l ? M(e, t + 4 + 8 * (c + s)) : o,
			1
		];
		r < 2 && D(13);
	}
	return [
		i,
		a,
		o,
		0
	];
};
function H(e, n) {
	for (var r = {}, i = e.length - 22; j(e, i) != 101010256; --i) (!i || e.length - i > 65558) && D(13);
	var a = A(e, i + 8);
	if (!a) return {};
	var o = j(e, i + 16), s = j(e, i - 20) == 117853008;
	if (s) {
		var c = j(e, i - 12);
		s = j(e, c) == 101075792, s && (a = j(e, c + 32), o = j(e, c + 48));
	}
	for (var l = n && n.filter, u = 0; u < a; ++u) {
		var d = B(e, o, s), f = d[0], p = d[1], m = d[2], h = d[3], g = d[4], _ = d[5], v = z(e, _);
		o = g, (!l || l({
			name: h,
			size: p,
			originalSize: m,
			compression: f
		})) && (f ? f == 8 ? r[h] = P(e.subarray(v, v + p), { out: new t(m) }) : D(14, "unknown compression type " + f) : r[h] = T(e, v, v + p));
	}
	return r;
}
var U = {
	catalog: {
		classes: [
			{
				id: "ST1",
				label: "ST1 / TT1",
				st_class: "ST1",
				tt_class: "TT1",
				min_wt_hp: 5.5,
				pass_with_rounding: 5.495,
				description: "2026 NASA Super Touring 1 / Time Trial 1 (>= 5.50 : 1 Adjusted Wt/HP)"
			},
			{
				id: "ST2",
				label: "ST2 / TT2",
				st_class: "ST2",
				tt_class: "TT2",
				min_wt_hp: 8,
				pass_with_rounding: 7.995,
				description: "2026 NASA Super Touring 2 / Time Trial 2 (>= 8.00 : 1 Adjusted Wt/HP)"
			},
			{
				id: "ST3",
				label: "ST3 / TT3",
				st_class: "ST3",
				tt_class: "TT3",
				min_wt_hp: 10,
				pass_with_rounding: 9.995,
				description: "2026 NASA Super Touring 3 / Time Trial 3 (>= 10.00 : 1 Adjusted Wt/HP)"
			},
			{
				id: "ST4",
				label: "ST4 / TT4",
				st_class: "ST4",
				tt_class: "TT4",
				min_wt_hp: 12,
				pass_with_rounding: 11.995,
				description: "2026 NASA Super Touring 4 / Time Trial 4 (>= 12.00 : 1 Adjusted Wt/HP; >= 11.995 passes)"
			},
			{
				id: "ST5",
				label: "ST5 / TT5",
				st_class: "ST5",
				tt_class: "TT5",
				min_wt_hp: 14.5,
				pass_with_rounding: 14.495,
				description: "2026 NASA Super Touring 5 / Time Trial 5 (>= 14.50 : 1 Adjusted Wt/HP)"
			},
			{
				id: "ST6",
				label: "ST6 / TT6",
				st_class: "ST6",
				tt_class: "TT6",
				min_wt_hp: 19,
				pass_with_rounding: 18.995,
				description: "2026 NASA Super Touring 6 / Time Trial 6 (>= 19.00 : 1 Adjusted Wt/HP)"
			}
		],
		chassis_list: [
			{
				id: "bmw_e36_e46_m3",
				car_number: "036",
				name: "#036 BMW E36/E46 M3 (Aero Trim)",
				make_model: "BMW E36/E46 M3 (S52/S54)",
				default_class: "ST4",
				default_weight_lbs: 3095,
				default_mod_factor: -.4,
				cda_ref_m2: 1.18,
				ref_mass_kg: 1403.9,
				drivetrain_loss_pct: 14,
				fuel_tank_lbs: 95,
				declared_gear_ratios: {
					1: 4.26,
					2: 2.49,
					3: 1.69,
					4: 1.25,
					5: 1
				}
			},
			{
				id: "bmw_spec_e46",
				car_number: "046",
				name: "#046 BMW Spec E46 (330Ci/i — No-Aero Spec)",
				make_model: "BMW E46 330i/Ci (M54B30 Spec)",
				default_class: "ST5",
				default_weight_lbs: 2850,
				default_mod_factor: .4,
				cda_ref_m2: .72,
				ref_mass_kg: 1292.7,
				drivetrain_loss_pct: 14,
				fuel_tank_lbs: 102,
				declared_gear_ratios: {
					1: 4.21,
					2: 2.49,
					3: 1.66,
					4: 1.24,
					5: 1
				},
				default_tire_compound: "hoosier_rces",
				default_cda_bound_pct: .08
			},
			{
				id: "chevy_c5_z06",
				car_number: "077",
				name: "#077 Chevrolet Corvette C5 Z06",
				make_model: "Chevrolet Corvette C5 Z06 (LS6)",
				default_class: "ST2",
				default_weight_lbs: 3180,
				default_mod_factor: -.3,
				cda_ref_m2: .72,
				ref_mass_kg: 1420,
				drivetrain_loss_pct: 15,
				fuel_tank_lbs: 108,
				declared_gear_ratios: {
					1: 2.97,
					2: 2.07,
					3: 1.43,
					4: 1,
					5: .84
				}
			},
			{
				id: "porsche_981_cayman",
				car_number: "014",
				name: "#014 Porsche 981 Cayman S Clubsport",
				make_model: "Porsche Cayman S 3.4L",
				default_class: "ST3",
				default_weight_lbs: 3090,
				default_mod_factor: 0,
				cda_ref_m2: .74,
				ref_mass_kg: 1390,
				drivetrain_loss_pct: 13.5,
				fuel_tank_lbs: 98,
				declared_gear_ratios: {
					1: 3.31,
					2: 1.95,
					3: 1.41,
					4: 1.13,
					5: .95
				}
			},
			{
				id: "honda_s2000_cr",
				car_number: "088",
				name: "#088 Honda S2000 CR (ST4 Aero)",
				make_model: "Honda S2000 AP2 (F22C)",
				default_class: "ST4",
				default_weight_lbs: 2780,
				default_mod_factor: -.4,
				cda_ref_m2: .94,
				ref_mass_kg: 1260,
				drivetrain_loss_pct: 13.5,
				fuel_tank_lbs: 79,
				declared_gear_ratios: {
					1: 3.13,
					2: 2.05,
					3: 1.48,
					4: 1.16,
					5: .94
				}
			},
			{
				id: "mazda_nd_mx5_cup",
				car_number: "055",
				name: "#055 Mazda MX-5 Global Cup",
				make_model: "Mazda MX-5 ND2 (2.0L SkyActiv)",
				default_class: "ST5",
				default_weight_lbs: 2425,
				default_mod_factor: .3,
				cda_ref_m2: .73,
				ref_mass_kg: 1100,
				drivetrain_loss_pct: 13,
				fuel_tank_lbs: 71,
				declared_gear_ratios: {
					1: 5.09,
					2: 2.99,
					3: 2.04,
					4: 1.59,
					5: 1.29
				}
			},
			{
				id: "toyota_gr86",
				car_number: "019",
				name: "#019 Toyota GR86 / Subaru BRZ",
				make_model: "Toyota GR86 (FA24)",
				default_class: "ST5",
				default_weight_lbs: 2860,
				default_mod_factor: .2,
				cda_ref_m2: .71,
				ref_mass_kg: 1295,
				drivetrain_loss_pct: 14,
				fuel_tank_lbs: 79,
				declared_gear_ratios: {
					1: 3.63,
					2: 2.19,
					3: 1.54,
					4: 1.21,
					5: 1
				}
			},
			{
				id: "mazda_nb_miata",
				car_number: "009",
				name: "#009 Mazda Miata NB2 (ST6 / TT6)",
				make_model: "Mazda MX-5 NB2 (1.8L VVT)",
				default_class: "ST6",
				default_weight_lbs: 2360,
				default_mod_factor: .5,
				cda_ref_m2: .69,
				ref_mass_kg: 1070,
				drivetrain_loss_pct: 13,
				fuel_tank_lbs: 76,
				declared_gear_ratios: {
					1: 3.14,
					2: 1.89,
					3: 1.33,
					4: 1,
					5: .81
				}
			}
		],
		presets: [
			{
				id: "sonoma_vbox_34laps",
				label: "Sonoma VBOX0036-Race (Full 34-Lap Baseline)",
				platform: "Racelogic VBOX (CSV Archive)",
				category: "baseline",
				description: "Official 34-lap Sonoma Raceway ST4/TT4 race dataset (Laps 3–33 flying, Lap 25 Golden Lap 1:46.30).",
				filename: "Full Session Data (34 CSV Laps)"
			},
			{
				id: "vbox_native_vbo",
				label: "Racelogic VBOX Native (.VBO)",
				platform: "Racelogic VBOX (.VBO)",
				category: "logger_platform",
				description: "Native space-delimited Racelogic .VBO log with arc-minute GPS coordinates and HHMMSS.SS UTC clock.",
				filename: "Sonoma_VBOX0036_Native.vbo"
			},
			{
				id: "aim_rs3_csv",
				label: "AiM RaceStudio 3 (MXS / Solo2 DL)",
				platform: "AiM RaceStudio 3 (CSV/XRK)",
				category: "logger_platform",
				description: "AiM RS3 export using Beacon Markers for lap splits, Imperial speed (mph), and hydraulic brake (psi).",
				filename: "AiM_RS3_Sonoma_ST4_M3.csv"
			},
			{
				id: "motec_i2pro_csv",
				label: "MoTeC i2 Pro (C125 / M150 20Hz)",
				platform: "MoTeC i2 Pro (CSV)",
				category: "logger_platform",
				description: "20 Hz MoTeC i2 Pro telemetry export with quoted metadata headers, Ground Speed (km/h), and bar brake pressure.",
				filename: "MoTeC_i2Pro_Sonoma_ST4_M3.csv"
			},
			{
				id: "garmin_catalyst_csv",
				label: "Garmin Catalyst + OBDII/CAN Bridge",
				platform: "Garmin Catalyst (OBD/CSV)",
				category: "logger_platform",
				description: "Garmin Catalyst track export paired with NASA Deutsch DTM06-4S CAN bridge (mph speed, feet elevation, psi brake).",
				filename: "Garmin_Catalyst_OBD_Sonoma.csv"
			},
			{
				id: "racebox_pro_csv",
				label: "RaceBox Pro + CAN Telemetry",
				platform: "RaceBox Pro (CSV)",
				category: "logger_platform",
				description: "RaceBox flat CSV telemetry export with GForceY lateral acceleration and LapDistance.",
				filename: "RaceBox_Pro_Sonoma.csv"
			},
			{
				id: "tamper_gate01",
				label: "[Tamper Test] GATE-01: TPS Spoofed to 91.5%",
				platform: "Tamper Audit Simulation",
				category: "anticheat_demo",
				description: "Competitor rescaled CAN TPS to cap at 91.5% so standard >=95% WOT filter drops all straightaway pulls.",
				filename: "Tamper_GATE01_TPS_Spoof_91pct.csv"
			},
			{
				id: "tamper_gate02",
				label: "[Tamper Test] GATE-02: Corner-Exit Overboost",
				platform: "Tamper Audit Simulation",
				category: "anticheat_demo",
				description: "Hidden ECU map deploys +28 WHP only between 0.30g and 0.75g lateral acceleration on corner exits.",
				filename: "Tamper_GATE02_Exit_Overboost.csv"
			},
			{
				id: "tamper_gate03",
				label: "[Tamper Test] GATE-03: Gear 4/5 Map Skew",
				platform: "Tamper Audit Simulation",
				category: "anticheat_demo",
				description: "Tuner detunes 3rd gear (-12%) while running illegal overboost in 4th/5th gear (+12%) to corrupt drag regression.",
				filename: "Tamper_GATE03_Gear4_MapSkew.csv"
			},
			{
				id: "tamper_gate05",
				label: "[Tamper Test] GATE-05: CSV Velocity Scaled -2.4%",
				platform: "Tamper Audit Simulation",
				category: "anticheat_demo",
				description: "Competitor edited CSV on laptop before impound to scale Velocity & Distance down by -2.4%.",
				filename: "Tamper_GATE05_CSV_SpeedScaled.csv"
			}
		]
	},
	shared_sonoma_track_map: [
		{
			s_m: 0,
			x_m: 305.95,
			y_m: -150.92,
			lat_deg: 38.161577,
			lon_deg: -122.454672,
			altitude_m: 8.14,
			grade_pct: 1.39,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 10,
			x_m: 297.99,
			y_m: -144.81,
			lat_deg: 38.161631,
			lon_deg: -122.454763,
			altitude_m: 8.26,
			grade_pct: 1.02,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 20,
			x_m: 289.92,
			y_m: -138.86,
			lat_deg: 38.161685,
			lon_deg: -122.454856,
			altitude_m: 8.34,
			grade_pct: .65,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 30,
			x_m: 281.75,
			y_m: -133.05,
			lat_deg: 38.161737,
			lon_deg: -122.454949,
			altitude_m: 8.4,
			grade_pct: .62,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 40,
			x_m: 273.42,
			y_m: -127.42,
			lat_deg: 38.161788,
			lon_deg: -122.455044,
			altitude_m: 8.47,
			grade_pct: .8,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 50,
			x_m: 264.95,
			y_m: -122.06,
			lat_deg: 38.161836,
			lon_deg: -122.455141,
			altitude_m: 8.56,
			grade_pct: .98,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 60,
			x_m: 256.31,
			y_m: -117.02,
			lat_deg: 38.161881,
			lon_deg: -122.45524,
			altitude_m: 8.66,
			grade_pct: .97,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 70,
			x_m: 247.51,
			y_m: -112.28,
			lat_deg: 38.161924,
			lon_deg: -122.455341,
			altitude_m: 8.75,
			grade_pct: .78,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 80,
			x_m: 238.55,
			y_m: -107.84,
			lat_deg: 38.161964,
			lon_deg: -122.455443,
			altitude_m: 8.82,
			grade_pct: .59,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 90,
			x_m: 229.43,
			y_m: -103.69,
			lat_deg: 38.162001,
			lon_deg: -122.455548,
			altitude_m: 8.88,
			grade_pct: .57,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 100,
			x_m: 220.17,
			y_m: -99.9,
			lat_deg: 38.162035,
			lon_deg: -122.455654,
			altitude_m: 8.94,
			grade_pct: .78,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 110,
			x_m: 210.78,
			y_m: -96.44,
			lat_deg: 38.162066,
			lon_deg: -122.455761,
			altitude_m: 9.04,
			grade_pct: 1.08,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 120,
			x_m: 201.25,
			y_m: -93.38,
			lat_deg: 38.162094,
			lon_deg: -122.45587,
			altitude_m: 9.15,
			grade_pct: 1.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 130,
			x_m: 191.6,
			y_m: -90.73,
			lat_deg: 38.162118,
			lon_deg: -122.45598,
			altitude_m: 9.29,
			grade_pct: 1.46,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 140,
			x_m: 181.86,
			y_m: -88.47,
			lat_deg: 38.162138,
			lon_deg: -122.456092,
			altitude_m: 9.45,
			grade_pct: 1.77,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 150,
			x_m: 172.02,
			y_m: -86.63,
			lat_deg: 38.162155,
			lon_deg: -122.456204,
			altitude_m: 9.65,
			grade_pct: 2.23,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 160,
			x_m: 162.09,
			y_m: -85.27,
			lat_deg: 38.162167,
			lon_deg: -122.456318,
			altitude_m: 9.9,
			grade_pct: 2.86,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 170,
			x_m: 152.11,
			y_m: -84.41,
			lat_deg: 38.162175,
			lon_deg: -122.456432,
			altitude_m: 10.23,
			grade_pct: 3.64,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 180,
			x_m: 142.1,
			y_m: -84.06,
			lat_deg: 38.162178,
			lon_deg: -122.456546,
			altitude_m: 10.63,
			grade_pct: 4.46,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 190,
			x_m: 132.1,
			y_m: -84.22,
			lat_deg: 38.162176,
			lon_deg: -122.456661,
			altitude_m: 11.11,
			grade_pct: 5.12,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 200,
			x_m: 122.08,
			y_m: -84.84,
			lat_deg: 38.162171,
			lon_deg: -122.456776,
			altitude_m: 11.64,
			grade_pct: 5.4,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 210,
			x_m: 112.08,
			y_m: -85.91,
			lat_deg: 38.162161,
			lon_deg: -122.45689,
			altitude_m: 12.19,
			grade_pct: 5.6,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 220,
			x_m: 102.16,
			y_m: -87.38,
			lat_deg: 38.162148,
			lon_deg: -122.457003,
			altitude_m: 12.77,
			grade_pct: 6,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 230,
			x_m: 92.3,
			y_m: -89.36,
			lat_deg: 38.16213,
			lon_deg: -122.457116,
			altitude_m: 13.39,
			grade_pct: 6.35,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 240,
			x_m: 82.56,
			y_m: -91.71,
			lat_deg: 38.162109,
			lon_deg: -122.457228,
			altitude_m: 14.03,
			grade_pct: 6.58,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 250,
			x_m: 73.02,
			y_m: -94.64,
			lat_deg: 38.162083,
			lon_deg: -122.457337,
			altitude_m: 14.72,
			grade_pct: 7.39,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 260,
			x_m: 63.71,
			y_m: -98.14,
			lat_deg: 38.162051,
			lon_deg: -122.457443,
			altitude_m: 15.54,
			grade_pct: 9.13,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 270,
			x_m: 54.7,
			y_m: -102.39,
			lat_deg: 38.162013,
			lon_deg: -122.457546,
			altitude_m: 16.55,
			grade_pct: 10.87,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 280,
			x_m: 46.04,
			y_m: -107.35,
			lat_deg: 38.161968,
			lon_deg: -122.457645,
			altitude_m: 17.69,
			grade_pct: 11.94,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 290,
			x_m: 37.63,
			y_m: -112.83,
			lat_deg: 38.161919,
			lon_deg: -122.457741,
			altitude_m: 18.93,
			grade_pct: 12.81,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 300,
			x_m: 29.63,
			y_m: -118.64,
			lat_deg: 38.161867,
			lon_deg: -122.457833,
			altitude_m: 20.26,
			grade_pct: 13.91,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 310,
			x_m: 22.05,
			y_m: -125.09,
			lat_deg: 38.161809,
			lon_deg: -122.45792,
			altitude_m: 21.72,
			grade_pct: 15.38,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 320,
			x_m: 14.96,
			y_m: -132.17,
			lat_deg: 38.161745,
			lon_deg: -122.458001,
			altitude_m: 23.34,
			grade_pct: 16.92,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 330,
			x_m: 8.36,
			y_m: -139.85,
			lat_deg: 38.161676,
			lon_deg: -122.458076,
			altitude_m: 25.09,
			grade_pct: 17.83,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 340,
			x_m: 2.23,
			y_m: -147.85,
			lat_deg: 38.161604,
			lon_deg: -122.458146,
			altitude_m: 26.88,
			grade_pct: 17.69,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 350,
			x_m: -3.65,
			y_m: -156.01,
			lat_deg: 38.161531,
			lon_deg: -122.458214,
			altitude_m: 28.61,
			grade_pct: 16.81,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 360,
			x_m: -9.32,
			y_m: -164.2,
			lat_deg: 38.161457,
			lon_deg: -122.458278,
			altitude_m: 30.23,
			grade_pct: 15.7,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 370,
			x_m: -14.85,
			y_m: -172.34,
			lat_deg: 38.161384,
			lon_deg: -122.458342,
			altitude_m: 31.76,
			grade_pct: 14.91,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 380,
			x_m: -20.49,
			y_m: -180.35,
			lat_deg: 38.161312,
			lon_deg: -122.458406,
			altitude_m: 33.23,
			grade_pct: 14.7,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 390,
			x_m: -26.71,
			y_m: -187.89,
			lat_deg: 38.161244,
			lon_deg: -122.458477,
			altitude_m: 34.7,
			grade_pct: 14.79,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 400,
			x_m: -33.97,
			y_m: -194.54,
			lat_deg: 38.161184,
			lon_deg: -122.45856,
			altitude_m: 36.19,
			grade_pct: 14.87,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 410,
			x_m: -42.16,
			y_m: -199.99,
			lat_deg: 38.161135,
			lon_deg: -122.458654,
			altitude_m: 37.67,
			grade_pct: 14.41,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 420,
			x_m: -51.09,
			y_m: -204.03,
			lat_deg: 38.161099,
			lon_deg: -122.458756,
			altitude_m: 39.04,
			grade_pct: 12.71,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 430,
			x_m: -60.56,
			y_m: -206.56,
			lat_deg: 38.161076,
			lon_deg: -122.458865,
			altitude_m: 40.18,
			grade_pct: 10.05,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 440,
			x_m: -70.37,
			y_m: -207.49,
			lat_deg: 38.161068,
			lon_deg: -122.458977,
			altitude_m: 41.05,
			grade_pct: 7.45,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 450,
			x_m: -80.18,
			y_m: -207.03,
			lat_deg: 38.161072,
			lon_deg: -122.459089,
			altitude_m: 41.69,
			grade_pct: 5.58,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 460,
			x_m: -89.88,
			y_m: -205.05,
			lat_deg: 38.16109,
			lon_deg: -122.4592,
			altitude_m: 42.18,
			grade_pct: 4.36,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 470,
			x_m: -99.35,
			y_m: -201.97,
			lat_deg: 38.161117,
			lon_deg: -122.459308,
			altitude_m: 42.57,
			grade_pct: 3.4,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 480,
			x_m: -108.46,
			y_m: -197.85,
			lat_deg: 38.161154,
			lon_deg: -122.459412,
			altitude_m: 42.87,
			grade_pct: 2.78,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 490,
			x_m: -117.17,
			y_m: -192.87,
			lat_deg: 38.161199,
			lon_deg: -122.459512,
			altitude_m: 43.14,
			grade_pct: 2.73,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 500,
			x_m: -125.39,
			y_m: -187.11,
			lat_deg: 38.161251,
			lon_deg: -122.459606,
			altitude_m: 43.42,
			grade_pct: 2.87,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 510,
			x_m: -133.08,
			y_m: -180.7,
			lat_deg: 38.161309,
			lon_deg: -122.459694,
			altitude_m: 43.7,
			grade_pct: 2.54,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 520,
			x_m: -140.3,
			y_m: -173.73,
			lat_deg: 38.161371,
			lon_deg: -122.459777,
			altitude_m: 43.92,
			grade_pct: 1.96,
			wot_count: 7,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 530,
			x_m: -147.21,
			y_m: -166.45,
			lat_deg: 38.161437,
			lon_deg: -122.459856,
			altitude_m: 44.11,
			grade_pct: 1.92,
			wot_count: 16,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 540,
			x_m: -153.93,
			y_m: -159,
			lat_deg: 38.161504,
			lon_deg: -122.459933,
			altitude_m: 44.3,
			grade_pct: 1.69,
			wot_count: 15,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 550,
			x_m: -160.48,
			y_m: -151.42,
			lat_deg: 38.161572,
			lon_deg: -122.460007,
			altitude_m: 44.42,
			grade_pct: .45,
			wot_count: 21,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 560,
			x_m: -166.91,
			y_m: -143.75,
			lat_deg: 38.161641,
			lon_deg: -122.460081,
			altitude_m: 44.4,
			grade_pct: -.56,
			wot_count: 13,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 570,
			x_m: -173.2,
			y_m: -136,
			lat_deg: 38.161711,
			lon_deg: -122.460153,
			altitude_m: 44.33,
			grade_pct: -.8,
			wot_count: 5,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 580,
			x_m: -179.35,
			y_m: -128.2,
			lat_deg: 38.161781,
			lon_deg: -122.460223,
			altitude_m: 44.24,
			grade_pct: -1.08,
			wot_count: 13,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 590,
			x_m: -185.42,
			y_m: -120.27,
			lat_deg: 38.161852,
			lon_deg: -122.460293,
			altitude_m: 44.11,
			grade_pct: -1.42,
			wot_count: 5,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 600,
			x_m: -191.27,
			y_m: -112.15,
			lat_deg: 38.161925,
			lon_deg: -122.46036,
			altitude_m: 43.96,
			grade_pct: -1.38,
			wot_count: 8,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 610,
			x_m: -196.91,
			y_m: -103.85,
			lat_deg: 38.162,
			lon_deg: -122.460424,
			altitude_m: 43.83,
			grade_pct: -1.28,
			wot_count: 3,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 620,
			x_m: -202.41,
			y_m: -95.48,
			lat_deg: 38.162075,
			lon_deg: -122.460487,
			altitude_m: 43.69,
			grade_pct: -1.59,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 630,
			x_m: -207.95,
			y_m: -87.14,
			lat_deg: 38.16215,
			lon_deg: -122.46055,
			altitude_m: 43.51,
			grade_pct: -2.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 640,
			x_m: -213.6,
			y_m: -78.94,
			lat_deg: 38.162224,
			lon_deg: -122.460615,
			altitude_m: 43.29,
			grade_pct: -2.34,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 650,
			x_m: -219.51,
			y_m: -70.93,
			lat_deg: 38.162296,
			lon_deg: -122.460683,
			altitude_m: 43.05,
			grade_pct: -2.54,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 660,
			x_m: -225.9,
			y_m: -63.44,
			lat_deg: 38.162363,
			lon_deg: -122.460756,
			altitude_m: 42.8,
			grade_pct: -2.26,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 670,
			x_m: -232.99,
			y_m: -56.56,
			lat_deg: 38.162425,
			lon_deg: -122.460837,
			altitude_m: 42.62,
			grade_pct: -.94,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 680,
			x_m: -240.66,
			y_m: -50.37,
			lat_deg: 38.162481,
			lon_deg: -122.460924,
			altitude_m: 42.64,
			grade_pct: 1.45,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 690,
			x_m: -248.97,
			y_m: -44.92,
			lat_deg: 38.16253,
			lon_deg: -122.46102,
			altitude_m: 42.93,
			grade_pct: 4.47,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 700,
			x_m: -257.83,
			y_m: -40.47,
			lat_deg: 38.16257,
			lon_deg: -122.461121,
			altitude_m: 43.53,
			grade_pct: 7.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 710,
			x_m: -267.21,
			y_m: -37.18,
			lat_deg: 38.162599,
			lon_deg: -122.461228,
			altitude_m: 44.36,
			grade_pct: 9,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 720,
			x_m: -276.89,
			y_m: -34.95,
			lat_deg: 38.162619,
			lon_deg: -122.461339,
			altitude_m: 45.3,
			grade_pct: 9.69,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 730,
			x_m: -286.78,
			y_m: -33.97,
			lat_deg: 38.162628,
			lon_deg: -122.461452,
			altitude_m: 46.3,
			grade_pct: 10.42,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 740,
			x_m: -296.87,
			y_m: -33.84,
			lat_deg: 38.162629,
			lon_deg: -122.461567,
			altitude_m: 47.39,
			grade_pct: 11.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 750,
			x_m: -307,
			y_m: -33.94,
			lat_deg: 38.162628,
			lon_deg: -122.461683,
			altitude_m: 48.54,
			grade_pct: 11.58,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 760,
			x_m: -317.16,
			y_m: -33.59,
			lat_deg: 38.162632,
			lon_deg: -122.461799,
			altitude_m: 49.7,
			grade_pct: 11.59,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 770,
			x_m: -327.17,
			y_m: -32.52,
			lat_deg: 38.162641,
			lon_deg: -122.461914,
			altitude_m: 50.85,
			grade_pct: 11.31,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 780,
			x_m: -336.96,
			y_m: -30.5,
			lat_deg: 38.162659,
			lon_deg: -122.462026,
			altitude_m: 51.94,
			grade_pct: 10.46,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 790,
			x_m: -346.47,
			y_m: -27.53,
			lat_deg: 38.162686,
			lon_deg: -122.462135,
			altitude_m: 52.93,
			grade_pct: 9.07,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 800,
			x_m: -355.53,
			y_m: -23.53,
			lat_deg: 38.162722,
			lon_deg: -122.462238,
			altitude_m: 53.75,
			grade_pct: 7.19,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 810,
			x_m: -364.11,
			y_m: -18.52,
			lat_deg: 38.162767,
			lon_deg: -122.462336,
			altitude_m: 54.36,
			grade_pct: 5.02,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 820,
			x_m: -371.96,
			y_m: -12.4,
			lat_deg: 38.162822,
			lon_deg: -122.462426,
			altitude_m: 54.74,
			grade_pct: 2.56,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 830,
			x_m: -379.19,
			y_m: -5.44,
			lat_deg: 38.162885,
			lon_deg: -122.462509,
			altitude_m: 54.87,
			grade_pct: -.02,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 840,
			x_m: -386.05,
			y_m: 1.96,
			lat_deg: 38.162951,
			lon_deg: -122.462588,
			altitude_m: 54.74,
			grade_pct: -2.58,
			wot_count: 1,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 850,
			x_m: -392.49,
			y_m: 9.61,
			lat_deg: 38.16302,
			lon_deg: -122.462661,
			altitude_m: 54.35,
			grade_pct: -5.23,
			wot_count: 5,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 860,
			x_m: -398.5,
			y_m: 17.57,
			lat_deg: 38.163092,
			lon_deg: -122.46273,
			altitude_m: 53.69,
			grade_pct: -7.92,
			wot_count: 3,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 870,
			x_m: -403.96,
			y_m: 25.82,
			lat_deg: 38.163166,
			lon_deg: -122.462792,
			altitude_m: 52.78,
			grade_pct: -10.23,
			wot_count: 21,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 880,
			x_m: -409.25,
			y_m: 34,
			lat_deg: 38.16324,
			lon_deg: -122.462853,
			altitude_m: 51.67,
			grade_pct: -11.71,
			wot_count: 28,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 890,
			x_m: -414.54,
			y_m: 42.2,
			lat_deg: 38.163313,
			lon_deg: -122.462913,
			altitude_m: 50.47,
			grade_pct: -11.89,
			wot_count: 4,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 900,
			x_m: -419.94,
			y_m: 50.49,
			lat_deg: 38.163388,
			lon_deg: -122.462975,
			altitude_m: 49.32,
			grade_pct: -10.68,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 910,
			x_m: -425.43,
			y_m: 58.75,
			lat_deg: 38.163462,
			lon_deg: -122.463038,
			altitude_m: 48.34,
			grade_pct: -8.9,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 920,
			x_m: -430.92,
			y_m: 66.95,
			lat_deg: 38.163536,
			lon_deg: -122.463101,
			altitude_m: 47.53,
			grade_pct: -7.39,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 930,
			x_m: -436.27,
			y_m: 75.02,
			lat_deg: 38.163608,
			lon_deg: -122.463162,
			altitude_m: 46.86,
			grade_pct: -6.27,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 940,
			x_m: -441.49,
			y_m: 83.07,
			lat_deg: 38.163681,
			lon_deg: -122.463222,
			altitude_m: 46.27,
			grade_pct: -5.68,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 950,
			x_m: -446.62,
			y_m: 91.17,
			lat_deg: 38.163754,
			lon_deg: -122.46328,
			altitude_m: 45.71,
			grade_pct: -5.68,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 960,
			x_m: -451.27,
			y_m: 99.71,
			lat_deg: 38.16383,
			lon_deg: -122.463333,
			altitude_m: 45.13,
			grade_pct: -5.94,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 970,
			x_m: -454.26,
			y_m: 109.16,
			lat_deg: 38.163915,
			lon_deg: -122.463368,
			altitude_m: 44.51,
			grade_pct: -6.56,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 980,
			x_m: -455.24,
			y_m: 119.04,
			lat_deg: 38.164004,
			lon_deg: -122.463379,
			altitude_m: 43.8,
			grade_pct: -7.59,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 990,
			x_m: -453.83,
			y_m: 128.9,
			lat_deg: 38.164093,
			lon_deg: -122.463363,
			altitude_m: 42.99,
			grade_pct: -8.69,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1e3,
			x_m: -450.26,
			y_m: 138.24,
			lat_deg: 38.164177,
			lon_deg: -122.463322,
			altitude_m: 42.07,
			grade_pct: -9.63,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1010,
			x_m: -444.78,
			y_m: 146.68,
			lat_deg: 38.164253,
			lon_deg: -122.463259,
			altitude_m: 41.07,
			grade_pct: -10.48,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1020,
			x_m: -437.64,
			y_m: 153.72,
			lat_deg: 38.164316,
			lon_deg: -122.463178,
			altitude_m: 39.98,
			grade_pct: -11.32,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1030,
			x_m: -429.19,
			y_m: 159.41,
			lat_deg: 38.164367,
			lon_deg: -122.463081,
			altitude_m: 38.81,
			grade_pct: -11.93,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1040,
			x_m: -420.05,
			y_m: 163.9,
			lat_deg: 38.164408,
			lon_deg: -122.462976,
			altitude_m: 37.6,
			grade_pct: -12.08,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1050,
			x_m: -410.45,
			y_m: 167.29,
			lat_deg: 38.164438,
			lon_deg: -122.462867,
			altitude_m: 36.4,
			grade_pct: -11.85,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1060,
			x_m: -400.6,
			y_m: 169.73,
			lat_deg: 38.16446,
			lon_deg: -122.462754,
			altitude_m: 35.24,
			grade_pct: -11.31,
			wot_count: 24,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 1070,
			x_m: -390.79,
			y_m: 171.91,
			lat_deg: 38.16448,
			lon_deg: -122.462642,
			altitude_m: 34.15,
			grade_pct: -10.21,
			wot_count: 48,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 1080,
			x_m: -380.83,
			y_m: 173.53,
			lat_deg: 38.164494,
			lon_deg: -122.462528,
			altitude_m: 33.21,
			grade_pct: -8.5,
			wot_count: 33,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 1090,
			x_m: -370.79,
			y_m: 174.71,
			lat_deg: 38.164505,
			lon_deg: -122.462413,
			altitude_m: 32.46,
			grade_pct: -6.6,
			wot_count: 9,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 1100,
			x_m: -360.75,
			y_m: 175.66,
			lat_deg: 38.164514,
			lon_deg: -122.462298,
			altitude_m: 31.88,
			grade_pct: -5.12,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1110,
			x_m: -350.7,
			y_m: 176.4,
			lat_deg: 38.16452,
			lon_deg: -122.462183,
			altitude_m: 31.41,
			grade_pct: -4.52,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1120,
			x_m: -340.71,
			y_m: 176.9,
			lat_deg: 38.164525,
			lon_deg: -122.462069,
			altitude_m: 30.96,
			grade_pct: -4.52,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1130,
			x_m: -330.67,
			y_m: 177.19,
			lat_deg: 38.164527,
			lon_deg: -122.461954,
			altitude_m: 30.51,
			grade_pct: -4.53,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1140,
			x_m: -320.63,
			y_m: 177.21,
			lat_deg: 38.164527,
			lon_deg: -122.461839,
			altitude_m: 30.06,
			grade_pct: -4.42,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1150,
			x_m: -310.6,
			y_m: 176.71,
			lat_deg: 38.164523,
			lon_deg: -122.461724,
			altitude_m: 29.62,
			grade_pct: -4.26,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1160,
			x_m: -300.62,
			y_m: 175.63,
			lat_deg: 38.164513,
			lon_deg: -122.46161,
			altitude_m: 29.2,
			grade_pct: -4.19,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1170,
			x_m: -290.76,
			y_m: 173.76,
			lat_deg: 38.164496,
			lon_deg: -122.461498,
			altitude_m: 28.78,
			grade_pct: -4.31,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1180,
			x_m: -281.05,
			y_m: 171.22,
			lat_deg: 38.164474,
			lon_deg: -122.461386,
			altitude_m: 28.34,
			grade_pct: -4.51,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1190,
			x_m: -271.53,
			y_m: 167.99,
			lat_deg: 38.164445,
			lon_deg: -122.461278,
			altitude_m: 27.89,
			grade_pct: -4.43,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1200,
			x_m: -262.28,
			y_m: 164.12,
			lat_deg: 38.16441,
			lon_deg: -122.461172,
			altitude_m: 27.46,
			grade_pct: -3.93,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1210,
			x_m: -253.33,
			y_m: 159.63,
			lat_deg: 38.164369,
			lon_deg: -122.461069,
			altitude_m: 27.11,
			grade_pct: -3.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1220,
			x_m: -244.76,
			y_m: 154.44,
			lat_deg: 38.164323,
			lon_deg: -122.460971,
			altitude_m: 26.86,
			grade_pct: -2.03,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1230,
			x_m: -236.55,
			y_m: 148.67,
			lat_deg: 38.164271,
			lon_deg: -122.460877,
			altitude_m: 26.7,
			grade_pct: -1.38,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1240,
			x_m: -228.8,
			y_m: 142.34,
			lat_deg: 38.164214,
			lon_deg: -122.460789,
			altitude_m: 26.6,
			grade_pct: -.35,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1250,
			x_m: -221.5,
			y_m: 135.48,
			lat_deg: 38.164152,
			lon_deg: -122.460705,
			altitude_m: 26.65,
			grade_pct: 1.48,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1260,
			x_m: -214.74,
			y_m: 128.14,
			lat_deg: 38.164086,
			lon_deg: -122.460628,
			altitude_m: 26.89,
			grade_pct: 3.1,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1270,
			x_m: -208.47,
			y_m: 120.38,
			lat_deg: 38.164016,
			lon_deg: -122.460556,
			altitude_m: 27.25,
			grade_pct: 4.07,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1280,
			x_m: -202.76,
			y_m: 112.21,
			lat_deg: 38.163943,
			lon_deg: -122.460491,
			altitude_m: 27.7,
			grade_pct: 4.97,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1290,
			x_m: -197.52,
			y_m: 103.71,
			lat_deg: 38.163866,
			lon_deg: -122.460431,
			altitude_m: 28.25,
			grade_pct: 6.05,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1300,
			x_m: -192.64,
			y_m: 94.97,
			lat_deg: 38.163788,
			lon_deg: -122.460375,
			altitude_m: 28.91,
			grade_pct: 6.98,
			wot_count: 4,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 1310,
			x_m: -187.99,
			y_m: 86.1,
			lat_deg: 38.163708,
			lon_deg: -122.460322,
			altitude_m: 29.62,
			grade_pct: 7.04,
			wot_count: 9,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1320,
			x_m: -183.37,
			y_m: 77.2,
			lat_deg: 38.163628,
			lon_deg: -122.460269,
			altitude_m: 30.29,
			grade_pct: 6.07,
			wot_count: 2,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 1330,
			x_m: -178.67,
			y_m: 68.34,
			lat_deg: 38.163548,
			lon_deg: -122.460215,
			altitude_m: 30.83,
			grade_pct: 4.78,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1340,
			x_m: -173.79,
			y_m: 59.57,
			lat_deg: 38.163469,
			lon_deg: -122.46016,
			altitude_m: 31.24,
			grade_pct: 3.54,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1350,
			x_m: -168.71,
			y_m: 50.94,
			lat_deg: 38.163392,
			lon_deg: -122.460102,
			altitude_m: 31.53,
			grade_pct: 2.17,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1360,
			x_m: -163.48,
			y_m: 42.44,
			lat_deg: 38.163315,
			lon_deg: -122.460042,
			altitude_m: 31.68,
			grade_pct: .79,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1370,
			x_m: -158.09,
			y_m: 34.11,
			lat_deg: 38.16324,
			lon_deg: -122.45998,
			altitude_m: 31.69,
			grade_pct: -.77,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1380,
			x_m: -152.54,
			y_m: 25.99,
			lat_deg: 38.163168,
			lon_deg: -122.459917,
			altitude_m: 31.52,
			grade_pct: -2.57,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1390,
			x_m: -146.79,
			y_m: 18.02,
			lat_deg: 38.163096,
			lon_deg: -122.459851,
			altitude_m: 31.18,
			grade_pct: -4.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1400,
			x_m: -140.84,
			y_m: 10.22,
			lat_deg: 38.163026,
			lon_deg: -122.459783,
			altitude_m: 30.73,
			grade_pct: -5.1,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1410,
			x_m: -134.58,
			y_m: 2.63,
			lat_deg: 38.162957,
			lon_deg: -122.459711,
			altitude_m: 30.16,
			grade_pct: -6.38,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1420,
			x_m: -127.85,
			y_m: -4.66,
			lat_deg: 38.162892,
			lon_deg: -122.459634,
			altitude_m: 29.45,
			grade_pct: -7.85,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1430,
			x_m: -120.5,
			y_m: -11.4,
			lat_deg: 38.162831,
			lon_deg: -122.45955,
			altitude_m: 28.6,
			grade_pct: -9.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1440,
			x_m: -112.53,
			y_m: -17.42,
			lat_deg: 38.162777,
			lon_deg: -122.459459,
			altitude_m: 27.66,
			grade_pct: -9.61,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1450,
			x_m: -103.93,
			y_m: -22.51,
			lat_deg: 38.162731,
			lon_deg: -122.459361,
			altitude_m: 26.69,
			grade_pct: -9.71,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1460,
			x_m: -94.77,
			y_m: -26.47,
			lat_deg: 38.162696,
			lon_deg: -122.459256,
			altitude_m: 25.72,
			grade_pct: -9.53,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1470,
			x_m: -85.22,
			y_m: -29.42,
			lat_deg: 38.162669,
			lon_deg: -122.459147,
			altitude_m: 24.78,
			grade_pct: -9.32,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1480,
			x_m: -75.47,
			y_m: -31.36,
			lat_deg: 38.162652,
			lon_deg: -122.459035,
			altitude_m: 23.86,
			grade_pct: -9.22,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1490,
			x_m: -65.6,
			y_m: -32,
			lat_deg: 38.162646,
			lon_deg: -122.458922,
			altitude_m: 22.94,
			grade_pct: -9.21,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1500,
			x_m: -55.71,
			y_m: -31.29,
			lat_deg: 38.162652,
			lon_deg: -122.458809,
			altitude_m: 22.01,
			grade_pct: -9.48,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1510,
			x_m: -46.07,
			y_m: -29.19,
			lat_deg: 38.162671,
			lon_deg: -122.458699,
			altitude_m: 21.03,
			grade_pct: -10.21,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1520,
			x_m: -36.77,
			y_m: -25.83,
			lat_deg: 38.162702,
			lon_deg: -122.458592,
			altitude_m: 19.96,
			grade_pct: -10.97,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1530,
			x_m: -27.99,
			y_m: -21.25,
			lat_deg: 38.162743,
			lon_deg: -122.458492,
			altitude_m: 18.85,
			grade_pct: -11.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1540,
			x_m: -19.79,
			y_m: -15.61,
			lat_deg: 38.162793,
			lon_deg: -122.458398,
			altitude_m: 17.72,
			grade_pct: -11.15,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1550,
			x_m: -12.32,
			y_m: -8.96,
			lat_deg: 38.162853,
			lon_deg: -122.458313,
			altitude_m: 16.62,
			grade_pct: -10.77,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1560,
			x_m: -5.78,
			y_m: -1.37,
			lat_deg: 38.162921,
			lon_deg: -122.458238,
			altitude_m: 15.56,
			grade_pct: -10.51,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1570,
			x_m: -.08,
			y_m: 6.9,
			lat_deg: 38.162996,
			lon_deg: -122.458173,
			altitude_m: 14.51,
			grade_pct: -10.5,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1580,
			x_m: 4.67,
			y_m: 15.8,
			lat_deg: 38.163076,
			lon_deg: -122.458118,
			altitude_m: 13.48,
			grade_pct: -9.83,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1590,
			x_m: 8.36,
			y_m: 25.2,
			lat_deg: 38.16316,
			lon_deg: -122.458076,
			altitude_m: 12.58,
			grade_pct: -7.91,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1600,
			x_m: 10.95,
			y_m: 34.99,
			lat_deg: 38.163248,
			lon_deg: -122.458047,
			altitude_m: 11.91,
			grade_pct: -5.41,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1610,
			x_m: 12.37,
			y_m: 45.02,
			lat_deg: 38.163339,
			lon_deg: -122.45803,
			altitude_m: 11.49,
			grade_pct: -3.25,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1620,
			x_m: 12.57,
			y_m: 55.18,
			lat_deg: 38.16343,
			lon_deg: -122.458028,
			altitude_m: 11.25,
			grade_pct: -1.44,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1630,
			x_m: 11.69,
			y_m: 65.19,
			lat_deg: 38.16352,
			lon_deg: -122.458038,
			altitude_m: 11.19,
			grade_pct: .09,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1640,
			x_m: 9.72,
			y_m: 75.17,
			lat_deg: 38.16361,
			lon_deg: -122.458061,
			altitude_m: 11.26,
			grade_pct: 1.11,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1650,
			x_m: 6.99,
			y_m: 84.99,
			lat_deg: 38.163698,
			lon_deg: -122.458092,
			altitude_m: 11.4,
			grade_pct: 1.69,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1660,
			x_m: 3.53,
			y_m: 94.55,
			lat_deg: 38.163784,
			lon_deg: -122.458131,
			altitude_m: 11.59,
			grade_pct: 1.91,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1670,
			x_m: -.69,
			y_m: 103.77,
			lat_deg: 38.163867,
			lon_deg: -122.45818,
			altitude_m: 11.78,
			grade_pct: 2.1,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1680,
			x_m: -5.8,
			y_m: 112.6,
			lat_deg: 38.163946,
			lon_deg: -122.458238,
			altitude_m: 12.02,
			grade_pct: 2.69,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1690,
			x_m: -11.53,
			y_m: 121.02,
			lat_deg: 38.164022,
			lon_deg: -122.458304,
			altitude_m: 12.33,
			grade_pct: 3.47,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1700,
			x_m: -17.76,
			y_m: 129.01,
			lat_deg: 38.164094,
			lon_deg: -122.458375,
			altitude_m: 12.71,
			grade_pct: 4.15,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1710,
			x_m: -24.57,
			y_m: 136.51,
			lat_deg: 38.164161,
			lon_deg: -122.458453,
			altitude_m: 13.15,
			grade_pct: 4.56,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 1720,
			x_m: -31.89,
			y_m: 143.48,
			lat_deg: 38.164224,
			lon_deg: -122.458537,
			altitude_m: 13.61,
			grade_pct: 4.57,
			wot_count: 2,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 1730,
			x_m: -39.57,
			y_m: 149.97,
			lat_deg: 38.164282,
			lon_deg: -122.458624,
			altitude_m: 14.06,
			grade_pct: 4.48,
			wot_count: 5,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 1740,
			x_m: -47.5,
			y_m: 156.15,
			lat_deg: 38.164338,
			lon_deg: -122.458715,
			altitude_m: 14.51,
			grade_pct: 4.49,
			wot_count: 9,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1750,
			x_m: -55.5,
			y_m: 162.25,
			lat_deg: 38.164393,
			lon_deg: -122.458807,
			altitude_m: 14.96,
			grade_pct: 4.45,
			wot_count: 14,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1760,
			x_m: -63.56,
			y_m: 168.36,
			lat_deg: 38.164448,
			lon_deg: -122.458899,
			altitude_m: 15.4,
			grade_pct: 4.53,
			wot_count: 19,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1770,
			x_m: -71.71,
			y_m: 174.36,
			lat_deg: 38.164502,
			lon_deg: -122.458992,
			altitude_m: 15.86,
			grade_pct: 4.57,
			wot_count: 26,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1780,
			x_m: -79.94,
			y_m: 180.23,
			lat_deg: 38.164555,
			lon_deg: -122.459086,
			altitude_m: 16.32,
			grade_pct: 4.6,
			wot_count: 22,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1790,
			x_m: -88.26,
			y_m: 185.93,
			lat_deg: 38.164606,
			lon_deg: -122.459181,
			altitude_m: 16.78,
			grade_pct: 4.73,
			wot_count: 27,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1800,
			x_m: -96.68,
			y_m: 191.52,
			lat_deg: 38.164656,
			lon_deg: -122.459278,
			altitude_m: 17.26,
			grade_pct: 4.73,
			wot_count: 38,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1810,
			x_m: -105.16,
			y_m: 197,
			lat_deg: 38.164705,
			lon_deg: -122.459375,
			altitude_m: 17.72,
			grade_pct: 4.52,
			wot_count: 29,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1820,
			x_m: -113.72,
			y_m: 202.35,
			lat_deg: 38.164753,
			lon_deg: -122.459473,
			altitude_m: 18.17,
			grade_pct: 4.39,
			wot_count: 24,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1830,
			x_m: -122.34,
			y_m: 207.53,
			lat_deg: 38.1648,
			lon_deg: -122.459571,
			altitude_m: 18.61,
			grade_pct: 4.42,
			wot_count: 20,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1840,
			x_m: -131.03,
			y_m: 212.55,
			lat_deg: 38.164845,
			lon_deg: -122.459671,
			altitude_m: 19.05,
			grade_pct: 4.43,
			wot_count: 22,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1850,
			x_m: -139.8,
			y_m: 217.42,
			lat_deg: 38.164889,
			lon_deg: -122.459771,
			altitude_m: 19.49,
			grade_pct: 4.48,
			wot_count: 25,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1860,
			x_m: -148.63,
			y_m: 222.15,
			lat_deg: 38.164932,
			lon_deg: -122.459872,
			altitude_m: 19.94,
			grade_pct: 4.46,
			wot_count: 29,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1870,
			x_m: -157.5,
			y_m: 226.76,
			lat_deg: 38.164973,
			lon_deg: -122.459973,
			altitude_m: 20.38,
			grade_pct: 4.25,
			wot_count: 33,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1880,
			x_m: -166.43,
			y_m: 231.3,
			lat_deg: 38.165014,
			lon_deg: -122.460075,
			altitude_m: 20.79,
			grade_pct: 4.06,
			wot_count: 37,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1890,
			x_m: -175.37,
			y_m: 235.81,
			lat_deg: 38.165054,
			lon_deg: -122.460178,
			altitude_m: 21.2,
			grade_pct: 4.09,
			wot_count: 46,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1900,
			x_m: -184.34,
			y_m: 240.32,
			lat_deg: 38.165095,
			lon_deg: -122.46028,
			altitude_m: 21.61,
			grade_pct: 4.23,
			wot_count: 49,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1910,
			x_m: -193.29,
			y_m: 244.86,
			lat_deg: 38.165136,
			lon_deg: -122.460383,
			altitude_m: 22.04,
			grade_pct: 4.29,
			wot_count: 48,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1920,
			x_m: -202.24,
			y_m: 249.37,
			lat_deg: 38.165176,
			lon_deg: -122.460485,
			altitude_m: 22.47,
			grade_pct: 4.28,
			wot_count: 48,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1930,
			x_m: -211.19,
			y_m: 253.85,
			lat_deg: 38.165217,
			lon_deg: -122.460587,
			altitude_m: 22.9,
			grade_pct: 4.34,
			wot_count: 52,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1940,
			x_m: -220.16,
			y_m: 258.33,
			lat_deg: 38.165257,
			lon_deg: -122.46069,
			altitude_m: 23.34,
			grade_pct: 4.47,
			wot_count: 50,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1950,
			x_m: -229.14,
			y_m: 262.83,
			lat_deg: 38.165297,
			lon_deg: -122.460793,
			altitude_m: 23.79,
			grade_pct: 4.63,
			wot_count: 49,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1960,
			x_m: -238.11,
			y_m: 267.33,
			lat_deg: 38.165338,
			lon_deg: -122.460895,
			altitude_m: 24.27,
			grade_pct: 4.8,
			wot_count: 54,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1970,
			x_m: -247.07,
			y_m: 271.85,
			lat_deg: 38.165379,
			lon_deg: -122.460998,
			altitude_m: 24.75,
			grade_pct: 4.95,
			wot_count: 44,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1980,
			x_m: -256.01,
			y_m: 276.33,
			lat_deg: 38.165419,
			lon_deg: -122.4611,
			altitude_m: 25.26,
			grade_pct: 5.12,
			wot_count: 35,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 1990,
			x_m: -264.96,
			y_m: 280.83,
			lat_deg: 38.165459,
			lon_deg: -122.461203,
			altitude_m: 25.78,
			grade_pct: 5.36,
			wot_count: 11,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 2e3,
			x_m: -273.92,
			y_m: 285.36,
			lat_deg: 38.1655,
			lon_deg: -122.461305,
			altitude_m: 26.33,
			grade_pct: 5.64,
			wot_count: 3,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 2010,
			x_m: -282.89,
			y_m: 289.86,
			lat_deg: 38.16554,
			lon_deg: -122.461408,
			altitude_m: 26.9,
			grade_pct: 5.81,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2020,
			x_m: -291.86,
			y_m: 294.32,
			lat_deg: 38.165581,
			lon_deg: -122.46151,
			altitude_m: 27.49,
			grade_pct: 6.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2030,
			x_m: -300.71,
			y_m: 298.7,
			lat_deg: 38.16562,
			lon_deg: -122.461611,
			altitude_m: 28.11,
			grade_pct: 6.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2040,
			x_m: -309.43,
			y_m: 303.02,
			lat_deg: 38.165659,
			lon_deg: -122.461711,
			altitude_m: 28.74,
			grade_pct: 6.25,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2050,
			x_m: -318.11,
			y_m: 307.35,
			lat_deg: 38.165698,
			lon_deg: -122.46181,
			altitude_m: 29.35,
			grade_pct: 5.8,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2060,
			x_m: -326.71,
			y_m: 311.73,
			lat_deg: 38.165737,
			lon_deg: -122.461909,
			altitude_m: 29.9,
			grade_pct: 5.34,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2070,
			x_m: -335.23,
			y_m: 316.16,
			lat_deg: 38.165777,
			lon_deg: -122.462006,
			altitude_m: 30.41,
			grade_pct: 4.77,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2080,
			x_m: -343.61,
			y_m: 320.81,
			lat_deg: 38.165819,
			lon_deg: -122.462102,
			altitude_m: 30.85,
			grade_pct: 3.92,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2090,
			x_m: -351.83,
			y_m: 325.78,
			lat_deg: 38.165864,
			lon_deg: -122.462196,
			altitude_m: 31.2,
			grade_pct: 3.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2100,
			x_m: -359.82,
			y_m: 331.07,
			lat_deg: 38.165911,
			lon_deg: -122.462288,
			altitude_m: 31.51,
			grade_pct: 2.85,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2110,
			x_m: -367.47,
			y_m: 336.97,
			lat_deg: 38.165964,
			lon_deg: -122.462375,
			altitude_m: 31.77,
			grade_pct: 2.27,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2120,
			x_m: -374.47,
			y_m: 343.72,
			lat_deg: 38.166025,
			lon_deg: -122.462455,
			altitude_m: 31.96,
			grade_pct: 1.53,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2130,
			x_m: -380.58,
			y_m: 351.31,
			lat_deg: 38.166093,
			lon_deg: -122.462525,
			altitude_m: 32.07,
			grade_pct: .82,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2140,
			x_m: -385.28,
			y_m: 359.87,
			lat_deg: 38.16617,
			lon_deg: -122.462579,
			altitude_m: 32.12,
			grade_pct: .25,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2150,
			x_m: -387.5,
			y_m: 369.36,
			lat_deg: 38.166255,
			lon_deg: -122.462604,
			altitude_m: 32.13,
			grade_pct: -.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2160,
			x_m: -386.54,
			y_m: 379.06,
			lat_deg: 38.166343,
			lon_deg: -122.462593,
			altitude_m: 32.13,
			grade_pct: -.06,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2170,
			x_m: -381.94,
			y_m: 387.69,
			lat_deg: 38.16642,
			lon_deg: -122.46254,
			altitude_m: 32.12,
			grade_pct: -.22,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2180,
			x_m: -375.09,
			y_m: 395.18,
			lat_deg: 38.166488,
			lon_deg: -122.462462,
			altitude_m: 32.08,
			grade_pct: -.63,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2190,
			x_m: -366.46,
			y_m: 400.55,
			lat_deg: 38.166536,
			lon_deg: -122.462363,
			altitude_m: 31.99,
			grade_pct: -1.06,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2200,
			x_m: -356.69,
			y_m: 403.57,
			lat_deg: 38.166563,
			lon_deg: -122.462252,
			altitude_m: 31.88,
			grade_pct: -1.14,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2210,
			x_m: -346.52,
			y_m: 404.14,
			lat_deg: 38.166568,
			lon_deg: -122.462135,
			altitude_m: 31.77,
			grade_pct: -1.02,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2220,
			x_m: -336.5,
			y_m: 402.61,
			lat_deg: 38.166555,
			lon_deg: -122.462021,
			altitude_m: 31.67,
			grade_pct: -1.07,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2230,
			x_m: -326.72,
			y_m: 399.97,
			lat_deg: 38.166531,
			lon_deg: -122.461909,
			altitude_m: 31.54,
			grade_pct: -1.47,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2240,
			x_m: -317.21,
			y_m: 396.51,
			lat_deg: 38.1665,
			lon_deg: -122.4618,
			altitude_m: 31.37,
			grade_pct: -2.14,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2250,
			x_m: -308.18,
			y_m: 392.03,
			lat_deg: 38.166459,
			lon_deg: -122.461697,
			altitude_m: 31.12,
			grade_pct: -2.69,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2260,
			x_m: -299.71,
			y_m: 386.61,
			lat_deg: 38.166411,
			lon_deg: -122.4616,
			altitude_m: 30.83,
			grade_pct: -3.02,
			wot_count: 4,
			is_wot_zone: !1,
			dominant_gear: 3
		},
		{
			s_m: 2270,
			x_m: -291.72,
			y_m: 380.43,
			lat_deg: 38.166355,
			lon_deg: -122.461508,
			altitude_m: 30.52,
			grade_pct: -3.21,
			wot_count: 3,
			is_wot_zone: !1,
			dominant_gear: 3
		},
		{
			s_m: 2280,
			x_m: -284.03,
			y_m: 373.86,
			lat_deg: 38.166296,
			lon_deg: -122.461421,
			altitude_m: 30.2,
			grade_pct: -3.28,
			wot_count: 7,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 2290,
			x_m: -276.5,
			y_m: 367.11,
			lat_deg: 38.166235,
			lon_deg: -122.461334,
			altitude_m: 29.87,
			grade_pct: -3.24,
			wot_count: 22,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 2300,
			x_m: -268.98,
			y_m: 360.38,
			lat_deg: 38.166175,
			lon_deg: -122.461248,
			altitude_m: 29.55,
			grade_pct: -3.13,
			wot_count: 13,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 2310,
			x_m: -261.4,
			y_m: 353.72,
			lat_deg: 38.166115,
			lon_deg: -122.461162,
			altitude_m: 29.24,
			grade_pct: -3.11,
			wot_count: 4,
			is_wot_zone: !1,
			dominant_gear: 3
		},
		{
			s_m: 2320,
			x_m: -253.73,
			y_m: 347.19,
			lat_deg: 38.166056,
			lon_deg: -122.461074,
			altitude_m: 28.92,
			grade_pct: -3.24,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2330,
			x_m: -245.92,
			y_m: 340.83,
			lat_deg: 38.165999,
			lon_deg: -122.460985,
			altitude_m: 28.59,
			grade_pct: -3.41,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2340,
			x_m: -237.93,
			y_m: 334.79,
			lat_deg: 38.165945,
			lon_deg: -122.460893,
			altitude_m: 28.24,
			grade_pct: -3.6,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2350,
			x_m: -229.72,
			y_m: 329.01,
			lat_deg: 38.165893,
			lon_deg: -122.460799,
			altitude_m: 27.87,
			grade_pct: -3.78,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2360,
			x_m: -221.28,
			y_m: 323.56,
			lat_deg: 38.165844,
			lon_deg: -122.460703,
			altitude_m: 27.49,
			grade_pct: -3.92,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2370,
			x_m: -212.57,
			y_m: 318.57,
			lat_deg: 38.165799,
			lon_deg: -122.460603,
			altitude_m: 27.09,
			grade_pct: -3.96,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2380,
			x_m: -203.63,
			y_m: 314.01,
			lat_deg: 38.165758,
			lon_deg: -122.460501,
			altitude_m: 26.7,
			grade_pct: -3.9,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2390,
			x_m: -194.55,
			y_m: 309.74,
			lat_deg: 38.165719,
			lon_deg: -122.460397,
			altitude_m: 26.31,
			grade_pct: -3.95,
			wot_count: 1,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 2400,
			x_m: -185.51,
			y_m: 305.47,
			lat_deg: 38.165681,
			lon_deg: -122.460294,
			altitude_m: 25.9,
			grade_pct: -4.07,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2410,
			x_m: -176.59,
			y_m: 300.97,
			lat_deg: 38.16564,
			lon_deg: -122.460192,
			altitude_m: 25.49,
			grade_pct: -4.12,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2420,
			x_m: -167.9,
			y_m: 296.08,
			lat_deg: 38.165596,
			lon_deg: -122.460092,
			altitude_m: 25.08,
			grade_pct: -4.07,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2430,
			x_m: -159.53,
			y_m: 290.65,
			lat_deg: 38.165548,
			lon_deg: -122.459997,
			altitude_m: 24.68,
			grade_pct: -3.9,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2440,
			x_m: -151.57,
			y_m: 284.66,
			lat_deg: 38.165494,
			lon_deg: -122.459905,
			altitude_m: 24.3,
			grade_pct: -3.68,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2450,
			x_m: -143.98,
			y_m: 278.16,
			lat_deg: 38.165435,
			lon_deg: -122.459819,
			altitude_m: 23.95,
			grade_pct: -3.44,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2460,
			x_m: -136.68,
			y_m: 271.34,
			lat_deg: 38.165374,
			lon_deg: -122.459735,
			altitude_m: 23.62,
			grade_pct: -3.24,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2470,
			x_m: -129.4,
			y_m: 264.48,
			lat_deg: 38.165312,
			lon_deg: -122.459652,
			altitude_m: 23.3,
			grade_pct: -3.09,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2480,
			x_m: -121.98,
			y_m: 257.8,
			lat_deg: 38.165252,
			lon_deg: -122.459567,
			altitude_m: 23,
			grade_pct: -2.92,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2490,
			x_m: -114.29,
			y_m: 251.43,
			lat_deg: 38.165195,
			lon_deg: -122.459479,
			altitude_m: 22.71,
			grade_pct: -2.8,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2500,
			x_m: -106.3,
			y_m: 245.45,
			lat_deg: 38.165141,
			lon_deg: -122.459388,
			altitude_m: 22.43,
			grade_pct: -2.8,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2510,
			x_m: -97.96,
			y_m: 240.03,
			lat_deg: 38.165092,
			lon_deg: -122.459292,
			altitude_m: 22.15,
			grade_pct: -2.83,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2520,
			x_m: -89.25,
			y_m: 235.18,
			lat_deg: 38.165049,
			lon_deg: -122.459193,
			altitude_m: 21.86,
			grade_pct: -3.05,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2530,
			x_m: -80.19,
			y_m: 231.02,
			lat_deg: 38.165011,
			lon_deg: -122.459089,
			altitude_m: 21.54,
			grade_pct: -3.41,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2540,
			x_m: -70.86,
			y_m: 227.5,
			lat_deg: 38.16498,
			lon_deg: -122.458982,
			altitude_m: 21.18,
			grade_pct: -3.7,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2550,
			x_m: -61.3,
			y_m: 224.7,
			lat_deg: 38.164955,
			lon_deg: -122.458873,
			altitude_m: 20.8,
			grade_pct: -3.88,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2560,
			x_m: -51.58,
			y_m: 222.6,
			lat_deg: 38.164936,
			lon_deg: -122.458762,
			altitude_m: 20.41,
			grade_pct: -4.07,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2570,
			x_m: -41.72,
			y_m: 221.14,
			lat_deg: 38.164923,
			lon_deg: -122.458649,
			altitude_m: 19.99,
			grade_pct: -4.23,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2580,
			x_m: -31.75,
			y_m: 220.11,
			lat_deg: 38.164913,
			lon_deg: -122.458535,
			altitude_m: 19.57,
			grade_pct: -4.13,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2590,
			x_m: -21.75,
			y_m: 219.14,
			lat_deg: 38.164905,
			lon_deg: -122.458421,
			altitude_m: 19.17,
			grade_pct: -3.84,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2600,
			x_m: -11.8,
			y_m: 218.02,
			lat_deg: 38.164895,
			lon_deg: -122.458307,
			altitude_m: 18.8,
			grade_pct: -3.55,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2610,
			x_m: -1.95,
			y_m: 216.43,
			lat_deg: 38.16488,
			lon_deg: -122.458194,
			altitude_m: 18.46,
			grade_pct: -3.2,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2620,
			x_m: 7.76,
			y_m: 214.12,
			lat_deg: 38.164859,
			lon_deg: -122.458083,
			altitude_m: 18.17,
			grade_pct: -2.54,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2630,
			x_m: 17.25,
			y_m: 211.03,
			lat_deg: 38.164832,
			lon_deg: -122.457974,
			altitude_m: 17.96,
			grade_pct: -1.65,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2640,
			x_m: 26.44,
			y_m: 207.17,
			lat_deg: 38.164797,
			lon_deg: -122.457869,
			altitude_m: 17.84,
			grade_pct: -.82,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2650,
			x_m: 35.25,
			y_m: 202.56,
			lat_deg: 38.164755,
			lon_deg: -122.457769,
			altitude_m: 17.78,
			grade_pct: -.3,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2660,
			x_m: 43.7,
			y_m: 197.22,
			lat_deg: 38.164707,
			lon_deg: -122.457672,
			altitude_m: 17.77,
			grade_pct: .06,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2670,
			x_m: 51.78,
			y_m: 191.29,
			lat_deg: 38.164654,
			lon_deg: -122.45758,
			altitude_m: 17.79,
			grade_pct: .22,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2680,
			x_m: 59.39,
			y_m: 184.78,
			lat_deg: 38.164596,
			lon_deg: -122.457493,
			altitude_m: 17.81,
			grade_pct: -.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2690,
			x_m: 66.59,
			y_m: 177.78,
			lat_deg: 38.164533,
			lon_deg: -122.45741,
			altitude_m: 17.78,
			grade_pct: -.63,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2700,
			x_m: 73.4,
			y_m: 170.42,
			lat_deg: 38.164466,
			lon_deg: -122.457332,
			altitude_m: 17.67,
			grade_pct: -1.59,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2710,
			x_m: 79.95,
			y_m: 162.82,
			lat_deg: 38.164398,
			lon_deg: -122.457257,
			altitude_m: 17.46,
			grade_pct: -2.67,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2720,
			x_m: 86.24,
			y_m: 155,
			lat_deg: 38.164328,
			lon_deg: -122.457185,
			altitude_m: 17.14,
			grade_pct: -3.67,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2730,
			x_m: 92.26,
			y_m: 146.97,
			lat_deg: 38.164256,
			lon_deg: -122.457117,
			altitude_m: 16.72,
			grade_pct: -4.7,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2740,
			x_m: 98.06,
			y_m: 138.76,
			lat_deg: 38.164182,
			lon_deg: -122.45705,
			altitude_m: 16.2,
			grade_pct: -5.75,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2750,
			x_m: 103.61,
			y_m: 130.37,
			lat_deg: 38.164106,
			lon_deg: -122.456987,
			altitude_m: 15.58,
			grade_pct: -6.59,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2760,
			x_m: 108.9,
			y_m: 121.84,
			lat_deg: 38.164029,
			lon_deg: -122.456926,
			altitude_m: 14.89,
			grade_pct: -7.02,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2770,
			x_m: 113.93,
			y_m: 113.14,
			lat_deg: 38.163951,
			lon_deg: -122.456869,
			altitude_m: 14.19,
			grade_pct: -6.86,
			wot_count: 4,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 2780,
			x_m: 118.73,
			y_m: 104.32,
			lat_deg: 38.163872,
			lon_deg: -122.456814,
			altitude_m: 13.53,
			grade_pct: -6.27,
			wot_count: 15,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 2790,
			x_m: 123.54,
			y_m: 95.49,
			lat_deg: 38.163792,
			lon_deg: -122.456759,
			altitude_m: 12.94,
			grade_pct: -5.51,
			wot_count: 18,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 2800,
			x_m: 128.46,
			y_m: 86.72,
			lat_deg: 38.163714,
			lon_deg: -122.456703,
			altitude_m: 12.43,
			grade_pct: -4.71,
			wot_count: 2,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 2810,
			x_m: 133.61,
			y_m: 78.08,
			lat_deg: 38.163636,
			lon_deg: -122.456644,
			altitude_m: 12,
			grade_pct: -3.91,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2820,
			x_m: 139.04,
			y_m: 69.61,
			lat_deg: 38.16356,
			lon_deg: -122.456582,
			altitude_m: 11.65,
			grade_pct: -3.09,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2830,
			x_m: 144.75,
			y_m: 61.36,
			lat_deg: 38.163486,
			lon_deg: -122.456516,
			altitude_m: 11.38,
			grade_pct: -2.29,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2840,
			x_m: 150.75,
			y_m: 53.33,
			lat_deg: 38.163413,
			lon_deg: -122.456448,
			altitude_m: 11.19,
			grade_pct: -1.66,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2850,
			x_m: 157.05,
			y_m: 45.48,
			lat_deg: 38.163343,
			lon_deg: -122.456375,
			altitude_m: 11.04,
			grade_pct: -1.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2860,
			x_m: 163.68,
			y_m: 37.89,
			lat_deg: 38.163275,
			lon_deg: -122.4563,
			altitude_m: 10.92,
			grade_pct: -1.18,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2870,
			x_m: 170.52,
			y_m: 30.5,
			lat_deg: 38.163208,
			lon_deg: -122.456221,
			altitude_m: 10.8,
			grade_pct: -1.35,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2880,
			x_m: 177.65,
			y_m: 23.38,
			lat_deg: 38.163144,
			lon_deg: -122.45614,
			altitude_m: 10.65,
			grade_pct: -1.65,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2890,
			x_m: 184.99,
			y_m: 16.52,
			lat_deg: 38.163082,
			lon_deg: -122.456056,
			altitude_m: 10.47,
			grade_pct: -1.88,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2900,
			x_m: 192.58,
			y_m: 9.93,
			lat_deg: 38.163023,
			lon_deg: -122.455969,
			altitude_m: 10.28,
			grade_pct: -1.99,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2910,
			x_m: 200.38,
			y_m: 3.63,
			lat_deg: 38.162966,
			lon_deg: -122.45588,
			altitude_m: 10.08,
			grade_pct: -1.99,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2920,
			x_m: 208.34,
			y_m: -2.4,
			lat_deg: 38.162912,
			lon_deg: -122.455789,
			altitude_m: 9.88,
			grade_pct: -1.89,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2930,
			x_m: 216.47,
			y_m: -8.18,
			lat_deg: 38.16286,
			lon_deg: -122.455696,
			altitude_m: 9.7,
			grade_pct: -1.78,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2940,
			x_m: 224.83,
			y_m: -13.75,
			lat_deg: 38.16281,
			lon_deg: -122.4556,
			altitude_m: 9.53,
			grade_pct: -1.7,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2950,
			x_m: 233.32,
			y_m: -19.07,
			lat_deg: 38.162762,
			lon_deg: -122.455503,
			altitude_m: 9.36,
			grade_pct: -1.75,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2960,
			x_m: 242,
			y_m: -24.04,
			lat_deg: 38.162718,
			lon_deg: -122.455404,
			altitude_m: 9.17,
			grade_pct: -2,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2970,
			x_m: 250.9,
			y_m: -28.64,
			lat_deg: 38.162676,
			lon_deg: -122.455302,
			altitude_m: 8.96,
			grade_pct: -2.12,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2980,
			x_m: 259.97,
			y_m: -32.86,
			lat_deg: 38.162638,
			lon_deg: -122.455198,
			altitude_m: 8.75,
			grade_pct: -1.92,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 2990,
			x_m: 269.22,
			y_m: -36.66,
			lat_deg: 38.162604,
			lon_deg: -122.455093,
			altitude_m: 8.57,
			grade_pct: -1.75,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3e3,
			x_m: 278.57,
			y_m: -40.17,
			lat_deg: 38.162573,
			lon_deg: -122.454986,
			altitude_m: 8.4,
			grade_pct: -1.77,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3010,
			x_m: 288.01,
			y_m: -43.39,
			lat_deg: 38.162544,
			lon_deg: -122.454878,
			altitude_m: 8.22,
			grade_pct: -1.76,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3020,
			x_m: 297.56,
			y_m: -46.29,
			lat_deg: 38.162517,
			lon_deg: -122.454768,
			altitude_m: 8.05,
			grade_pct: -1.67,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3030,
			x_m: 307.12,
			y_m: -49,
			lat_deg: 38.162493,
			lon_deg: -122.454659,
			altitude_m: 7.88,
			grade_pct: -1.64,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3040,
			x_m: 316.7,
			y_m: -51.53,
			lat_deg: 38.16247,
			lon_deg: -122.454549,
			altitude_m: 7.72,
			grade_pct: -1.57,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3050,
			x_m: 326.23,
			y_m: -53.98,
			lat_deg: 38.162448,
			lon_deg: -122.45444,
			altitude_m: 7.57,
			grade_pct: -1.45,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3060,
			x_m: 335.71,
			y_m: -56.4,
			lat_deg: 38.162427,
			lon_deg: -122.454332,
			altitude_m: 7.43,
			grade_pct: -1.44,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3070,
			x_m: 345.2,
			y_m: -58.88,
			lat_deg: 38.162404,
			lon_deg: -122.454223,
			altitude_m: 7.28,
			grade_pct: -1.52,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3080,
			x_m: 354.69,
			y_m: -61.52,
			lat_deg: 38.16238,
			lon_deg: -122.454115,
			altitude_m: 7.13,
			grade_pct: -1.5,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3090,
			x_m: 364.15,
			y_m: -64.57,
			lat_deg: 38.162353,
			lon_deg: -122.454007,
			altitude_m: 6.98,
			grade_pct: -1.51,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3100,
			x_m: 373.46,
			y_m: -68.08,
			lat_deg: 38.162322,
			lon_deg: -122.4539,
			altitude_m: 6.82,
			grade_pct: -1.6,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3110,
			x_m: 382.65,
			y_m: -71.96,
			lat_deg: 38.162287,
			lon_deg: -122.453795,
			altitude_m: 6.67,
			grade_pct: -1.51,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3120,
			x_m: 391.63,
			y_m: -76.27,
			lat_deg: 38.162248,
			lon_deg: -122.453692,
			altitude_m: 6.53,
			grade_pct: -1.19,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3130,
			x_m: 400.3,
			y_m: -81.15,
			lat_deg: 38.162204,
			lon_deg: -122.453593,
			altitude_m: 6.43,
			grade_pct: -.83,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3140,
			x_m: 408.64,
			y_m: -86.59,
			lat_deg: 38.162155,
			lon_deg: -122.453498,
			altitude_m: 6.36,
			grade_pct: -.55,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3150,
			x_m: 416.58,
			y_m: -92.62,
			lat_deg: 38.162101,
			lon_deg: -122.453407,
			altitude_m: 6.31,
			grade_pct: -.43,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3160,
			x_m: 424.2,
			y_m: -99.1,
			lat_deg: 38.162043,
			lon_deg: -122.45332,
			altitude_m: 6.27,
			grade_pct: -.44,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3170,
			x_m: 431.4,
			y_m: -106.06,
			lat_deg: 38.16198,
			lon_deg: -122.453237,
			altitude_m: 6.22,
			grade_pct: -.61,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3180,
			x_m: 438.09,
			y_m: -113.5,
			lat_deg: 38.161913,
			lon_deg: -122.453161,
			altitude_m: 6.15,
			grade_pct: -.68,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3190,
			x_m: 444.26,
			y_m: -121.38,
			lat_deg: 38.161842,
			lon_deg: -122.45309,
			altitude_m: 6.09,
			grade_pct: -.4,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3200,
			x_m: 450.02,
			y_m: -129.56,
			lat_deg: 38.161769,
			lon_deg: -122.453024,
			altitude_m: 6.07,
			grade_pct: -.28,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3210,
			x_m: 455.34,
			y_m: -138.05,
			lat_deg: 38.161692,
			lon_deg: -122.452964,
			altitude_m: 6.03,
			grade_pct: -.38,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3220,
			x_m: 460.27,
			y_m: -146.75,
			lat_deg: 38.161614,
			lon_deg: -122.452907,
			altitude_m: 6,
			grade_pct: -.31,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3230,
			x_m: 464.76,
			y_m: -155.7,
			lat_deg: 38.161533,
			lon_deg: -122.452856,
			altitude_m: 5.97,
			grade_pct: -.33,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3240,
			x_m: 468.86,
			y_m: -164.84,
			lat_deg: 38.161451,
			lon_deg: -122.452809,
			altitude_m: 5.93,
			grade_pct: -.41,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3250,
			x_m: 472.61,
			y_m: -174.14,
			lat_deg: 38.161368,
			lon_deg: -122.452766,
			altitude_m: 5.89,
			grade_pct: -.27,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3260,
			x_m: 476.07,
			y_m: -183.55,
			lat_deg: 38.161283,
			lon_deg: -122.452727,
			altitude_m: 5.87,
			grade_pct: -.15,
			wot_count: 3,
			is_wot_zone: !1,
			dominant_gear: 5
		},
		{
			s_m: 3270,
			x_m: 479.26,
			y_m: -193.06,
			lat_deg: 38.161198,
			lon_deg: -122.45269,
			altitude_m: 5.86,
			grade_pct: -.14,
			wot_count: 4,
			is_wot_zone: !1,
			dominant_gear: 5
		},
		{
			s_m: 3280,
			x_m: 482.17,
			y_m: -202.66,
			lat_deg: 38.161111,
			lon_deg: -122.452657,
			altitude_m: 5.85,
			grade_pct: .02,
			wot_count: 6,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3290,
			x_m: 484.85,
			y_m: -212.33,
			lat_deg: 38.161024,
			lon_deg: -122.452626,
			altitude_m: 5.86,
			grade_pct: .16,
			wot_count: 10,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3300,
			x_m: 487.37,
			y_m: -222.04,
			lat_deg: 38.160937,
			lon_deg: -122.452597,
			altitude_m: 5.87,
			grade_pct: -.08,
			wot_count: 24,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3310,
			x_m: 489.78,
			y_m: -231.79,
			lat_deg: 38.160849,
			lon_deg: -122.45257,
			altitude_m: 5.85,
			grade_pct: -.37,
			wot_count: 49,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3320,
			x_m: 492.14,
			y_m: -241.56,
			lat_deg: 38.160761,
			lon_deg: -122.452543,
			altitude_m: 5.8,
			grade_pct: -.46,
			wot_count: 66,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3330,
			x_m: 494.49,
			y_m: -251.33,
			lat_deg: 38.160674,
			lon_deg: -122.452516,
			altitude_m: 5.75,
			grade_pct: -.77,
			wot_count: 64,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3340,
			x_m: 496.86,
			y_m: -261.08,
			lat_deg: 38.160586,
			lon_deg: -122.452489,
			altitude_m: 5.65,
			grade_pct: -1.01,
			wot_count: 68,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3350,
			x_m: 499.3,
			y_m: -270.84,
			lat_deg: 38.160498,
			lon_deg: -122.452461,
			altitude_m: 5.57,
			grade_pct: -.54,
			wot_count: 60,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3360,
			x_m: 501.8,
			y_m: -280.57,
			lat_deg: 38.160411,
			lon_deg: -122.452432,
			altitude_m: 5.54,
			grade_pct: -.02,
			wot_count: 54,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3370,
			x_m: 504.36,
			y_m: -290.29,
			lat_deg: 38.160323,
			lon_deg: -122.452403,
			altitude_m: 5.55,
			grade_pct: -.01,
			wot_count: 44,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3380,
			x_m: 507.03,
			y_m: -299.97,
			lat_deg: 38.160236,
			lon_deg: -122.452372,
			altitude_m: 5.55,
			grade_pct: .23,
			wot_count: 34,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3390,
			x_m: 509.84,
			y_m: -309.61,
			lat_deg: 38.160149,
			lon_deg: -122.45234,
			altitude_m: 5.61,
			grade_pct: .98,
			wot_count: 19,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3400,
			x_m: 512.76,
			y_m: -319.23,
			lat_deg: 38.160063,
			lon_deg: -122.452307,
			altitude_m: 5.74,
			grade_pct: 1.71,
			wot_count: 7,
			is_wot_zone: !0,
			dominant_gear: 5
		},
		{
			s_m: 3410,
			x_m: 515.78,
			y_m: -328.87,
			lat_deg: 38.159976,
			lon_deg: -122.452272,
			altitude_m: 5.94,
			grade_pct: 2.15,
			wot_count: 3,
			is_wot_zone: !1,
			dominant_gear: 5
		},
		{
			s_m: 3420,
			x_m: 518.82,
			y_m: -338.47,
			lat_deg: 38.15989,
			lon_deg: -122.452238,
			altitude_m: 6.17,
			grade_pct: 2.37,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3430,
			x_m: 521.95,
			y_m: -348.03,
			lat_deg: 38.159804,
			lon_deg: -122.452202,
			altitude_m: 6.41,
			grade_pct: 2.43,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3440,
			x_m: 524.96,
			y_m: -357.46,
			lat_deg: 38.159719,
			lon_deg: -122.452167,
			altitude_m: 6.65,
			grade_pct: 2.15,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3450,
			x_m: 527.95,
			y_m: -366.84,
			lat_deg: 38.159635,
			lon_deg: -122.452133,
			altitude_m: 6.83,
			grade_pct: 1.46,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3460,
			x_m: 530.9,
			y_m: -376.2,
			lat_deg: 38.159551,
			lon_deg: -122.452099,
			altitude_m: 6.94,
			grade_pct: .91,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3470,
			x_m: 533.82,
			y_m: -385.56,
			lat_deg: 38.159466,
			lon_deg: -122.452066,
			altitude_m: 7.03,
			grade_pct: .89,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3480,
			x_m: 536.76,
			y_m: -394.87,
			lat_deg: 38.159383,
			lon_deg: -122.452032,
			altitude_m: 7.12,
			grade_pct: .92,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3490,
			x_m: 539.77,
			y_m: -404.14,
			lat_deg: 38.159299,
			lon_deg: -122.451998,
			altitude_m: 7.2,
			grade_pct: .67,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3500,
			x_m: 542.79,
			y_m: -413.41,
			lat_deg: 38.159216,
			lon_deg: -122.451963,
			altitude_m: 7.25,
			grade_pct: .36,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3510,
			x_m: 545.65,
			y_m: -422.65,
			lat_deg: 38.159133,
			lon_deg: -122.451931,
			altitude_m: 7.28,
			grade_pct: .09,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3520,
			x_m: 548.05,
			y_m: -432,
			lat_deg: 38.159049,
			lon_deg: -122.451903,
			altitude_m: 7.27,
			grade_pct: -.12,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3530,
			x_m: 549.53,
			y_m: -441.64,
			lat_deg: 38.158962,
			lon_deg: -122.451886,
			altitude_m: 7.25,
			grade_pct: -.29,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3540,
			x_m: 549,
			y_m: -451.41,
			lat_deg: 38.158874,
			lon_deg: -122.451892,
			altitude_m: 7.21,
			grade_pct: -.61,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3550,
			x_m: 545.43,
			y_m: -460.6,
			lat_deg: 38.158791,
			lon_deg: -122.451933,
			altitude_m: 7.13,
			grade_pct: -1.06,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3560,
			x_m: 538.59,
			y_m: -467.71,
			lat_deg: 38.158728,
			lon_deg: -122.452011,
			altitude_m: 7.01,
			grade_pct: -1.17,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3570,
			x_m: 529.16,
			y_m: -470.93,
			lat_deg: 38.158699,
			lon_deg: -122.452119,
			altitude_m: 6.91,
			grade_pct: -.75,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3580,
			x_m: 519.16,
			y_m: -470.09,
			lat_deg: 38.158706,
			lon_deg: -122.452234,
			altitude_m: 6.86,
			grade_pct: -.23,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3590,
			x_m: 510.2,
			y_m: -465.5,
			lat_deg: 38.158747,
			lon_deg: -122.452336,
			altitude_m: 6.85,
			grade_pct: .03,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3600,
			x_m: 502.87,
			y_m: -458.4,
			lat_deg: 38.158811,
			lon_deg: -122.45242,
			altitude_m: 6.86,
			grade_pct: -.01,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3610,
			x_m: 496.96,
			y_m: -450.14,
			lat_deg: 38.158886,
			lon_deg: -122.452488,
			altitude_m: 6.85,
			grade_pct: -.23,
			wot_count: 1,
			is_wot_zone: !1,
			dominant_gear: 3
		},
		{
			s_m: 3620,
			x_m: 491.89,
			y_m: -441.36,
			lat_deg: 38.158965,
			lon_deg: -122.452546,
			altitude_m: 6.81,
			grade_pct: -.5,
			wot_count: 6,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3630,
			x_m: 487.08,
			y_m: -432.43,
			lat_deg: 38.159045,
			lon_deg: -122.452601,
			altitude_m: 6.75,
			grade_pct: -.72,
			wot_count: 20,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3640,
			x_m: 482.51,
			y_m: -423.38,
			lat_deg: 38.159126,
			lon_deg: -122.452653,
			altitude_m: 6.67,
			grade_pct: -.75,
			wot_count: 21,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3650,
			x_m: 478.27,
			y_m: -414.21,
			lat_deg: 38.159209,
			lon_deg: -122.452701,
			altitude_m: 6.6,
			grade_pct: -.6,
			wot_count: 43,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3660,
			x_m: 474.33,
			y_m: -404.9,
			lat_deg: 38.159292,
			lon_deg: -122.452747,
			altitude_m: 6.56,
			grade_pct: -.35,
			wot_count: 63,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3670,
			x_m: 470.63,
			y_m: -395.5,
			lat_deg: 38.159377,
			lon_deg: -122.452789,
			altitude_m: 6.53,
			grade_pct: -.14,
			wot_count: 81,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3680,
			x_m: 467.12,
			y_m: -386.03,
			lat_deg: 38.159462,
			lon_deg: -122.452829,
			altitude_m: 6.52,
			grade_pct: -.06,
			wot_count: 83,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3690,
			x_m: 463.85,
			y_m: -376.47,
			lat_deg: 38.159548,
			lon_deg: -122.452866,
			altitude_m: 6.52,
			grade_pct: -.02,
			wot_count: 82,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3700,
			x_m: 460.76,
			y_m: -366.86,
			lat_deg: 38.159635,
			lon_deg: -122.452902,
			altitude_m: 6.52,
			grade_pct: .13,
			wot_count: 67,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3710,
			x_m: 457.81,
			y_m: -357.2,
			lat_deg: 38.159721,
			lon_deg: -122.452935,
			altitude_m: 6.55,
			grade_pct: .31,
			wot_count: 30,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3720,
			x_m: 454.95,
			y_m: -347.53,
			lat_deg: 38.159808,
			lon_deg: -122.452968,
			altitude_m: 6.58,
			grade_pct: .36,
			wot_count: 8,
			is_wot_zone: !0,
			dominant_gear: 3
		},
		{
			s_m: 3730,
			x_m: 452.15,
			y_m: -337.91,
			lat_deg: 38.159895,
			lon_deg: -122.453,
			altitude_m: 6.61,
			grade_pct: .3,
			wot_count: 2,
			is_wot_zone: !1,
			dominant_gear: 3
		},
		{
			s_m: 3740,
			x_m: 449.34,
			y_m: -328.28,
			lat_deg: 38.159981,
			lon_deg: -122.453032,
			altitude_m: 6.64,
			grade_pct: .26,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3750,
			x_m: 446.42,
			y_m: -318.65,
			lat_deg: 38.160068,
			lon_deg: -122.453066,
			altitude_m: 6.67,
			grade_pct: .34,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3760,
			x_m: 443.28,
			y_m: -309.08,
			lat_deg: 38.160154,
			lon_deg: -122.453102,
			altitude_m: 6.71,
			grade_pct: .53,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3770,
			x_m: 439.84,
			y_m: -299.63,
			lat_deg: 38.160239,
			lon_deg: -122.453141,
			altitude_m: 6.78,
			grade_pct: .75,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3780,
			x_m: 436.05,
			y_m: -290.32,
			lat_deg: 38.160323,
			lon_deg: -122.453184,
			altitude_m: 6.86,
			grade_pct: .81,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3790,
			x_m: 431.81,
			y_m: -281.19,
			lat_deg: 38.160405,
			lon_deg: -122.453233,
			altitude_m: 6.93,
			grade_pct: .71,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3800,
			x_m: 427.09,
			y_m: -272.32,
			lat_deg: 38.160485,
			lon_deg: -122.453287,
			altitude_m: 7.01,
			grade_pct: .78,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3810,
			x_m: 421.94,
			y_m: -263.69,
			lat_deg: 38.160562,
			lon_deg: -122.453346,
			altitude_m: 7.09,
			grade_pct: .94,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3820,
			x_m: 416.37,
			y_m: -255.35,
			lat_deg: 38.160637,
			lon_deg: -122.453409,
			altitude_m: 7.19,
			grade_pct: .89,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3830,
			x_m: 410.36,
			y_m: -247.31,
			lat_deg: 38.16071,
			lon_deg: -122.453478,
			altitude_m: 7.27,
			grade_pct: .69,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3840,
			x_m: 404.06,
			y_m: -239.52,
			lat_deg: 38.16078,
			lon_deg: -122.45355,
			altitude_m: 7.32,
			grade_pct: .51,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3850,
			x_m: 397.45,
			y_m: -231.98,
			lat_deg: 38.160848,
			lon_deg: -122.453626,
			altitude_m: 7.37,
			grade_pct: .44,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3860,
			x_m: 390.6,
			y_m: -224.64,
			lat_deg: 38.160914,
			lon_deg: -122.453704,
			altitude_m: 7.42,
			grade_pct: .59,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3870,
			x_m: 383.51,
			y_m: -217.51,
			lat_deg: 38.160978,
			lon_deg: -122.453785,
			altitude_m: 7.49,
			grade_pct: .87,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		},
		{
			s_m: 3880,
			x_m: 376.27,
			y_m: -210.55,
			lat_deg: 38.16104,
			lon_deg: -122.453868,
			altitude_m: 7.58,
			grade_pct: .81,
			wot_count: 1,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 3890,
			x_m: 368.88,
			y_m: -203.72,
			lat_deg: 38.161102,
			lon_deg: -122.453953,
			altitude_m: 7.64,
			grade_pct: .44,
			wot_count: 6,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 3900,
			x_m: 361.41,
			y_m: -197,
			lat_deg: 38.161162,
			lon_deg: -122.454038,
			altitude_m: 7.68,
			grade_pct: .48,
			wot_count: 14,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 3910,
			x_m: 353.84,
			y_m: -190.4,
			lat_deg: 38.161221,
			lon_deg: -122.454125,
			altitude_m: 7.75,
			grade_pct: .89,
			wot_count: 23,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 3920,
			x_m: 346.2,
			y_m: -183.88,
			lat_deg: 38.16128,
			lon_deg: -122.454212,
			altitude_m: 7.85,
			grade_pct: .87,
			wot_count: 37,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 3930,
			x_m: 338.48,
			y_m: -177.45,
			lat_deg: 38.161338,
			lon_deg: -122.4543,
			altitude_m: 7.91,
			grade_pct: .29,
			wot_count: 53,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 3940,
			x_m: 330.68,
			y_m: -171.11,
			lat_deg: 38.161395,
			lon_deg: -122.45439,
			altitude_m: 7.92,
			grade_pct: .05,
			wot_count: 54,
			is_wot_zone: !0,
			dominant_gear: 4
		},
		{
			s_m: 3950,
			x_m: 322.79,
			y_m: -164.88,
			lat_deg: 38.161451,
			lon_deg: -122.45448,
			altitude_m: 7.95,
			grade_pct: .74,
			wot_count: 2,
			is_wot_zone: !1,
			dominant_gear: 4
		},
		{
			s_m: 3960,
			x_m: 314.83,
			y_m: -158.75,
			lat_deg: 38.161506,
			lon_deg: -122.454571,
			altitude_m: 8.06,
			grade_pct: 1.35,
			wot_count: 0,
			is_wot_zone: !1,
			dominant_gear: null
		}
	],
	presets: /* @__PURE__ */ JSON.parse("{\"sonoma_vbox_34laps\":{\"session_id\":\"545caf17\",\"session_label\":\"VBOX0036-Race (Sonoma 34-Lap Session)\",\"detected_platform\":\"Racelogic VBOX (CSV)\",\"file_count\":34,\"total_laps\":34,\"flying_laps_count\":31,\"golden_lap_number\":25,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.3,\"max_climb_pct\":17.9,\"max_drop_pct\":-12.1,\"sample_rate_hz\":10.0,\"total_samples\":38412,\"wot_samples\":2472,\"solve_time_ms\":169.2,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000486,\"k_aero_se_m_inv\":1e-05,\"k_aero_unconstrained_m_inv\":0.000485,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.173,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":156.3,\"peak_spec_se_w_kg\":0.48,\"peak_whp\":294.2,\"peak_whp_rounded\":294,\"peak_bhp_rounded\":342,\"peak_wtq_lbft\":258.6,\"peak_wtq_rpm\":5125,\"avg_wtq_lbft\":236.7,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":147.9,\"nasa_6pt_whp\":278.4,\"nasa_6pt_whp_rounded\":278,\"nasa_6pt_bhp_rounded\":324,\"certified_whp\":278.4,\"certified_whp_rounded\":278,\"base_wt_hp\":11.13,\"adjusted_wt_hp\":10.73,\"margin_wt_hp\":-1.27,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.73 : 1 is below ST4 / TT4 minimum 12.00 : 1 (278 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"ddd°mmm.mmmmm'\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"ElapsedTimeSeconds\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":148.84,\"relative_ratio\":4.3,\"sample_count\":8,\"inertia_gamma\":0.6309},{\"gear\":2,\"rpm_per_kmh\":85.49,\"relative_ratio\":2.47,\"sample_count\":84,\"inertia_gamma\":0.2406},{\"gear\":3,\"rpm_per_kmh\":58.6,\"relative_ratio\":1.69,\"sample_count\":10323,\"inertia_gamma\":0.1388},{\"gear\":4,\"rpm_per_kmh\":43.06,\"relative_ratio\":1.24,\"sample_count\":17361,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.59,\"relative_ratio\":1.0,\"sample_count\":3764,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":4875,\"p_spec_w_kg\":120.08,\"p_spec_se_w_kg\":3.31,\"whp\":226.0,\"whp_ci_low\":213.8,\"whp_ci_high\":238.2,\"bhp\":262.8,\"wtq_lbft\":243.5,\"wtq_ci_low\":230.3,\"wtq_ci_high\":256.7,\"ctq_lbft\":283.1,\"sample_count\":28,\"is_nasa_6pt\":false,\"v_mean_ms\":33.001,\"v_cube_mean\":38413.74,\"hdg_sin\":-0.306,\"hdg_cos\":0.139,\"gear3_whp\":232.0,\"gear3_wtq\":249.9,\"gear3_count\":3,\"gear3_hdg_sin\":-0.3974,\"gear3_hdg_cos\":0.9176,\"gear4_whp\":214.2,\"gear4_wtq\":230.8,\"gear4_count\":15,\"gear4_hdg_sin\":-0.6897,\"gear4_hdg_cos\":0.7125,\"gear5_whp\":242.0,\"gear5_wtq\":260.7,\"gear5_count\":10,\"gear5_hdg_sin\":0.2971,\"gear5_hdg_cos\":-0.9548},{\"rpm\":5125,\"p_spec_w_kg\":134.05,\"p_spec_se_w_kg\":1.99,\"whp\":252.3,\"whp_ci_low\":245.0,\"whp_ci_high\":259.6,\"bhp\":293.4,\"wtq_lbft\":258.6,\"wtq_ci_low\":251.1,\"wtq_ci_high\":266.1,\"ctq_lbft\":300.7,\"sample_count\":34,\"is_nasa_6pt\":true,\"v_mean_ms\":35.364,\"v_cube_mean\":45963.88,\"hdg_sin\":-0.3593,\"hdg_cos\":0.2543,\"gear3_whp\":null,\"gear3_wtq\":null,\"gear3_count\":0,\"gear3_hdg_sin\":null,\"gear3_hdg_cos\":null,\"gear4_whp\":252.5,\"gear4_wtq\":258.8,\"gear4_count\":23,\"gear4_hdg_sin\":-0.6385,\"gear4_hdg_cos\":0.7525,\"gear5_whp\":251.9,\"gear5_wtq\":258.1,\"gear5_count\":10,\"gear5_hdg_sin\":0.2854,\"gear5_hdg_cos\":-0.9584},{\"rpm\":5375,\"p_spec_w_kg\":130.37,\"p_spec_se_w_kg\":2.14,\"whp\":245.4,\"whp_ci_low\":237.5,\"whp_ci_high\":253.3,\"bhp\":285.3,\"wtq_lbft\":239.8,\"wtq_ci_low\":232.1,\"wtq_ci_high\":247.5,\"ctq_lbft\":278.8,\"sample_count\":79,\"is_nasa_6pt\":false,\"v_mean_ms\":35.978,\"v_cube_mean\":49729.47,\"hdg_sin\":-0.3693,\"hdg_cos\":0.2749,\"gear3_whp\":247.5,\"gear3_wtq\":241.8,\"gear3_count\":9,\"gear3_hdg_sin\":-0.3635,\"gear3_hdg_cos\":0.9282,\"gear4_whp\":233.5,\"gear4_wtq\":228.2,\"gear4_count\":48,\"gear4_hdg_sin\":-0.6633,\"gear4_hdg_cos\":0.7197,\"gear5_whp\":270.4,\"gear5_wtq\":264.2,\"gear5_count\":22,\"gear5_hdg_sin\":0.27,\"gear5_hdg_cos\":-0.9627},{\"rpm\":5625,\"p_spec_w_kg\":138.47,\"p_spec_se_w_kg\":1.44,\"whp\":260.6,\"whp_ci_low\":255.3,\"whp_ci_high\":265.9,\"bhp\":303.1,\"wtq_lbft\":243.3,\"wtq_ci_low\":238.4,\"wtq_ci_high\":248.3,\"ctq_lbft\":283.0,\"sample_count\":145,\"is_nasa_6pt\":true,\"v_mean_ms\":40.88,\"v_cube_mean\":73204.81,\"hdg_sin\":-0.0475,\"hdg_cos\":-0.3118,\"gear3_whp\":253.3,\"gear3_wtq\":236.5,\"gear3_count\":17,\"gear3_hdg_sin\":-0.3516,\"gear3_hdg_cos\":0.9334,\"gear4_whp\":236.4,\"gear4_wtq\":220.7,\"gear4_count\":37,\"gear4_hdg_sin\":-0.6594,\"gear4_hdg_cos\":0.7249,\"gear5_whp\":271.8,\"gear5_wtq\":253.8,\"gear5_count\":91,\"gear5_hdg_sin\":0.2581,\"gear5_hdg_cos\":-0.966},{\"rpm\":5875,\"p_spec_w_kg\":149.26,\"p_spec_se_w_kg\":0.95,\"whp\":280.9,\"whp_ci_low\":277.4,\"whp_ci_high\":284.4,\"bhp\":326.7,\"wtq_lbft\":251.2,\"wtq_ci_low\":248.0,\"wtq_ci_high\":254.3,\"ctq_lbft\":292.0,\"sample_count\":334,\"is_nasa_6pt\":false,\"v_mean_ms\":45.009,\"v_cube_mean\":94588.93,\"hdg_sin\":0.1134,\"hdg_cos\":-0.6771,\"gear3_whp\":264.6,\"gear3_wtq\":236.5,\"gear3_count\":20,\"gear3_hdg_sin\":-0.2877,\"gear3_hdg_cos\":0.859,\"gear4_whp\":245.9,\"gear4_wtq\":219.8,\"gear4_count\":37,\"gear4_hdg_sin\":-0.7246,\"gear4_hdg_cos\":0.6633,\"gear5_whp\":286.8,\"gear5_wtq\":256.4,\"gear5_count\":277,\"gear5_hdg_sin\":0.2543,\"gear5_hdg_cos\":-0.967},{\"rpm\":6125,\"p_spec_w_kg\":154.66,\"p_spec_se_w_kg\":1.23,\"whp\":291.1,\"whp_ci_low\":286.6,\"whp_ci_high\":295.6,\"bhp\":338.5,\"wtq_lbft\":249.6,\"wtq_ci_low\":245.7,\"wtq_ci_high\":253.5,\"ctq_lbft\":290.2,\"sample_count\":187,\"is_nasa_6pt\":true,\"v_mean_ms\":42.292,\"v_cube_mean\":83508.33,\"hdg_sin\":-0.0728,\"hdg_cos\":-0.2349,\"gear3_whp\":272.2,\"gear3_wtq\":233.4,\"gear3_count\":42,\"gear3_hdg_sin\":-0.1997,\"gear3_hdg_cos\":0.7697,\"gear4_whp\":265.6,\"gear4_wtq\":227.7,\"gear4_count\":41,\"gear4_hdg_sin\":-0.8065,\"gear4_hdg_cos\":0.5839,\"gear5_whp\":308.8,\"gear5_wtq\":264.8,\"gear5_count\":104,\"gear5_hdg_sin\":0.2677,\"gear5_hdg_cos\":-0.9634},{\"rpm\":6375,\"p_spec_w_kg\":147.11,\"p_spec_se_w_kg\":0.75,\"whp\":276.9,\"whp_ci_low\":274.1,\"whp_ci_high\":279.7,\"bhp\":322.0,\"wtq_lbft\":228.1,\"wtq_ci_low\":225.8,\"wtq_ci_high\":230.4,\"ctq_lbft\":265.3,\"sample_count\":137,\"is_nasa_6pt\":false,\"v_mean_ms\":35.179,\"v_cube_mean\":46503.71,\"hdg_sin\":-0.413,\"hdg_cos\":0.677,\"gear3_whp\":277.9,\"gear3_wtq\":229.0,\"gear3_count\":73,\"gear3_hdg_sin\":-0.0821,\"gear3_hdg_cos\":0.7829,\"gear4_whp\":275.7,\"gear4_wtq\":227.1,\"gear4_count\":64,\"gear4_hdg_sin\":-0.7905,\"gear4_hdg_cos\":0.5562,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":150.57,\"p_spec_se_w_kg\":0.53,\"whp\":283.4,\"whp_ci_low\":281.5,\"whp_ci_high\":285.3,\"bhp\":329.5,\"wtq_lbft\":224.7,\"wtq_ci_low\":223.1,\"wtq_ci_high\":226.2,\"ctq_lbft\":261.3,\"sample_count\":198,\"is_nasa_6pt\":true,\"v_mean_ms\":35.837,\"v_cube_mean\":49308.52,\"hdg_sin\":-0.2618,\"hdg_cos\":0.6219,\"gear3_whp\":280.3,\"gear3_wtq\":222.2,\"gear3_count\":121,\"gear3_hdg_sin\":0.0697,\"gear3_hdg_cos\":0.7031,\"gear4_whp\":288.3,\"gear4_wtq\":228.6,\"gear4_count\":77,\"gear4_hdg_sin\":-0.7827,\"gear4_hdg_cos\":0.4944,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":153.09,\"p_spec_se_w_kg\":0.57,\"whp\":288.1,\"whp_ci_low\":286.0,\"whp_ci_high\":290.2,\"bhp\":335.0,\"wtq_lbft\":220.1,\"wtq_ci_low\":218.5,\"wtq_ci_high\":221.7,\"ctq_lbft\":256.0,\"sample_count\":306,\"is_nasa_6pt\":false,\"v_mean_ms\":38.913,\"v_cube_mean\":62975.14,\"hdg_sin\":-0.3286,\"hdg_cos\":0.5464,\"gear3_whp\":284.1,\"gear3_wtq\":217.0,\"gear3_count\":143,\"gear3_hdg_sin\":0.0779,\"gear3_hdg_cos\":0.6997,\"gear4_whp\":291.7,\"gear4_wtq\":222.8,\"gear4_count\":163,\"gear4_hdg_sin\":-0.6852,\"gear4_hdg_cos\":0.4119,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":156.3,\"p_spec_se_w_kg\":0.48,\"whp\":294.2,\"whp_ci_low\":292.4,\"whp_ci_high\":295.9,\"bhp\":342.1,\"wtq_lbft\":216.9,\"wtq_ci_low\":215.6,\"wtq_ci_high\":218.1,\"ctq_lbft\":252.2,\"sample_count\":516,\"is_nasa_6pt\":true,\"v_mean_ms\":42.315,\"v_cube_mean\":79582.96,\"hdg_sin\":-0.5234,\"hdg_cos\":0.5042,\"gear3_whp\":292.1,\"gear3_wtq\":215.3,\"gear3_count\":156,\"gear3_hdg_sin\":-0.0781,\"gear3_hdg_cos\":0.7506,\"gear4_whp\":295.1,\"gear4_wtq\":217.5,\"gear4_count\":360,\"gear4_hdg_sin\":-0.7164,\"gear4_hdg_cos\":0.3974,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":155.18,\"p_spec_se_w_kg\":0.35,\"whp\":292.1,\"whp_ci_low\":290.8,\"whp_ci_high\":293.3,\"bhp\":339.6,\"wtq_lbft\":208.0,\"wtq_ci_low\":207.1,\"wtq_ci_high\":208.9,\"ctq_lbft\":241.9,\"sample_count\":390,\"is_nasa_6pt\":false,\"v_mean_ms\":43.71,\"v_cube_mean\":87820.53,\"hdg_sin\":-0.6323,\"hdg_cos\":0.4827,\"gear3_whp\":294.6,\"gear3_wtq\":209.8,\"gear3_count\":120,\"gear3_hdg_sin\":-0.0555,\"gear3_hdg_cos\":0.5384,\"gear4_whp\":290.9,\"gear4_wtq\":207.2,\"gear4_count\":270,\"gear4_hdg_sin\":-0.8887,\"gear4_hdg_cos\":0.4579,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":153.35,\"p_spec_se_w_kg\":0.92,\"whp\":288.6,\"whp_ci_low\":285.2,\"whp_ci_high\":292.0,\"bhp\":335.6,\"wtq_lbft\":198.8,\"wtq_ci_low\":196.5,\"wtq_ci_high\":201.2,\"ctq_lbft\":231.2,\"sample_count\":97,\"is_nasa_6pt\":true,\"v_mean_ms\":46.011,\"v_cube_mean\":101070.03,\"hdg_sin\":-0.7004,\"hdg_cos\":0.436,\"gear3_whp\":298.3,\"gear3_wtq\":205.5,\"gear3_count\":21,\"gear3_hdg_sin\":-0.0051,\"gear3_hdg_cos\":0.3821,\"gear4_whp\":286.0,\"gear4_wtq\":197.0,\"gear4_count\":76,\"gear4_hdg_sin\":-0.8925,\"gear4_hdg_cos\":0.451,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":4900,\"p_spec_w_kg\":122.31,\"whp\":230.2,\"whp_ci_low\":218.8,\"whp_ci_high\":241.7,\"bhp\":267.7,\"wtq_lbft\":246.8,\"wtq_ci_low\":234.5,\"wtq_ci_high\":259.1,\"ctq_lbft\":286.9,\"is_nasa_6pt\":false},{\"rpm\":4950,\"p_spec_w_kg\":126.45,\"whp\":238.0,\"whp_ci_low\":228.0,\"whp_ci_high\":248.0,\"bhp\":276.7,\"wtq_lbft\":252.5,\"wtq_ci_low\":241.9,\"wtq_ci_high\":263.2,\"ctq_lbft\":293.6,\"is_nasa_6pt\":false},{\"rpm\":5000,\"p_spec_w_kg\":129.91,\"whp\":244.5,\"whp_ci_low\":235.7,\"whp_ci_high\":253.3,\"bhp\":284.3,\"wtq_lbft\":256.9,\"wtq_ci_low\":247.6,\"wtq_ci_high\":266.1,\"ctq_lbft\":298.7,\"is_nasa_6pt\":false},{\"rpm\":5050,\"p_spec_w_kg\":132.47,\"whp\":249.3,\"whp_ci_low\":241.4,\"whp_ci_high\":257.2,\"bhp\":289.9,\"wtq_lbft\":259.3,\"wtq_ci_low\":251.1,\"wtq_ci_high\":267.5,\"ctq_lbft\":301.5,\"is_nasa_6pt\":false},{\"rpm\":5100,\"p_spec_w_kg\":133.86,\"whp\":252.0,\"whp_ci_low\":244.6,\"whp_ci_high\":259.4,\"bhp\":293.0,\"wtq_lbft\":259.5,\"wtq_ci_low\":251.9,\"wtq_ci_high\":267.1,\"ctq_lbft\":301.7,\"is_nasa_6pt\":false},{\"rpm\":5150,\"p_spec_w_kg\":133.95,\"whp\":252.1,\"whp_ci_low\":244.8,\"whp_ci_high\":259.5,\"bhp\":293.2,\"wtq_lbft\":257.1,\"wtq_ci_low\":249.6,\"wtq_ci_high\":264.6,\"ctq_lbft\":299.0,\"is_nasa_6pt\":false},{\"rpm\":5200,\"p_spec_w_kg\":133.26,\"whp\":250.8,\"whp_ci_low\":243.4,\"whp_ci_high\":258.3,\"bhp\":291.6,\"wtq_lbft\":253.3,\"wtq_ci_low\":245.8,\"wtq_ci_high\":260.9,\"ctq_lbft\":294.6,\"is_nasa_6pt\":false},{\"rpm\":5250,\"p_spec_w_kg\":132.21,\"whp\":248.9,\"whp_ci_low\":241.2,\"whp_ci_high\":256.5,\"bhp\":289.4,\"wtq_lbft\":249.0,\"wtq_ci_low\":241.3,\"wtq_ci_high\":256.6,\"ctq_lbft\":289.5,\"is_nasa_6pt\":false},{\"rpm\":5300,\"p_spec_w_kg\":131.17,\"whp\":246.9,\"whp_ci_low\":239.1,\"whp_ci_high\":254.6,\"bhp\":287.1,\"wtq_lbft\":244.7,\"wtq_ci_low\":237.0,\"wtq_ci_high\":252.3,\"ctq_lbft\":284.5,\"is_nasa_6pt\":false},{\"rpm\":5350,\"p_spec_w_kg\":130.48,\"whp\":245.6,\"whp_ci_low\":237.7,\"whp_ci_high\":253.4,\"bhp\":285.6,\"wtq_lbft\":241.1,\"wtq_ci_low\":233.4,\"wtq_ci_high\":248.8,\"ctq_lbft\":280.3,\"is_nasa_6pt\":false},{\"rpm\":5400,\"p_spec_w_kg\":130.52,\"whp\":245.7,\"whp_ci_low\":237.8,\"whp_ci_high\":253.5,\"bhp\":285.7,\"wtq_lbft\":238.9,\"wtq_ci_low\":231.3,\"wtq_ci_high\":246.5,\"ctq_lbft\":277.8,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":131.54,\"whp\":247.6,\"whp_ci_low\":240.1,\"whp_ci_high\":255.0,\"bhp\":287.9,\"wtq_lbft\":238.6,\"wtq_ci_low\":231.4,\"wtq_ci_high\":245.8,\"ctq_lbft\":277.4,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":133.26,\"whp\":250.8,\"whp_ci_low\":244.0,\"whp_ci_high\":257.7,\"bhp\":291.7,\"wtq_lbft\":239.5,\"wtq_ci_low\":233.0,\"wtq_ci_high\":246.1,\"ctq_lbft\":278.5,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":135.36,\"whp\":254.8,\"whp_ci_low\":248.6,\"whp_ci_high\":260.9,\"bhp\":296.3,\"wtq_lbft\":241.1,\"wtq_ci_low\":235.3,\"wtq_ci_high\":246.9,\"ctq_lbft\":280.4,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":137.49,\"whp\":258.8,\"whp_ci_low\":253.2,\"whp_ci_high\":264.3,\"bhp\":300.9,\"wtq_lbft\":242.7,\"wtq_ci_low\":237.5,\"wtq_ci_high\":247.9,\"ctq_lbft\":282.2,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":139.45,\"whp\":262.5,\"whp_ci_low\":257.4,\"whp_ci_high\":267.6,\"bhp\":305.2,\"wtq_lbft\":244.0,\"wtq_ci_low\":239.3,\"wtq_ci_high\":248.7,\"ctq_lbft\":283.7,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":141.71,\"whp\":266.7,\"whp_ci_low\":262.1,\"whp_ci_high\":271.3,\"bhp\":310.1,\"wtq_lbft\":245.8,\"wtq_ci_low\":241.5,\"wtq_ci_high\":250.0,\"ctq_lbft\":285.8,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":144.12,\"whp\":271.3,\"whp_ci_low\":267.1,\"whp_ci_high\":275.4,\"bhp\":315.4,\"wtq_lbft\":247.8,\"wtq_ci_low\":244.0,\"wtq_ci_high\":251.5,\"ctq_lbft\":288.1,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":146.45,\"whp\":275.7,\"whp_ci_low\":271.9,\"whp_ci_high\":279.4,\"bhp\":320.5,\"wtq_lbft\":249.6,\"wtq_ci_low\":246.2,\"wtq_ci_high\":253.0,\"ctq_lbft\":290.3,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":148.46,\"whp\":279.4,\"whp_ci_low\":275.9,\"whp_ci_high\":282.9,\"bhp\":324.9,\"wtq_lbft\":250.9,\"wtq_ci_low\":247.7,\"wtq_ci_high\":254.0,\"ctq_lbft\":291.7,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":149.99,\"whp\":282.3,\"whp_ci_low\":278.8,\"whp_ci_high\":285.8,\"bhp\":328.3,\"wtq_lbft\":251.3,\"wtq_ci_low\":248.2,\"wtq_ci_high\":254.4,\"ctq_lbft\":292.2,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":151.48,\"whp\":285.1,\"whp_ci_low\":281.4,\"whp_ci_high\":288.8,\"bhp\":331.5,\"wtq_lbft\":251.7,\"wtq_ci_low\":248.4,\"wtq_ci_high\":255.0,\"ctq_lbft\":292.7,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":152.86,\"whp\":287.7,\"whp_ci_low\":283.7,\"whp_ci_high\":291.7,\"bhp\":334.5,\"wtq_lbft\":251.8,\"wtq_ci_low\":248.3,\"wtq_ci_high\":255.4,\"ctq_lbft\":292.8,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":153.94,\"whp\":289.8,\"whp_ci_low\":285.4,\"whp_ci_high\":294.1,\"bhp\":336.9,\"wtq_lbft\":251.5,\"wtq_ci_low\":247.8,\"wtq_ci_high\":255.3,\"ctq_lbft\":292.5,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":154.57,\"whp\":290.9,\"whp_ci_low\":286.4,\"whp_ci_high\":295.4,\"bhp\":338.3,\"wtq_lbft\":250.5,\"wtq_ci_low\":246.6,\"wtq_ci_high\":254.4,\"ctq_lbft\":291.3,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":154.44,\"whp\":290.7,\"whp_ci_low\":286.2,\"whp_ci_high\":295.2,\"bhp\":338.0,\"wtq_lbft\":248.3,\"wtq_ci_low\":244.4,\"wtq_ci_high\":252.1,\"ctq_lbft\":288.7,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":153.03,\"whp\":288.0,\"whp_ci_low\":283.8,\"whp_ci_high\":292.3,\"bhp\":334.9,\"wtq_lbft\":244.0,\"wtq_ci_low\":240.4,\"wtq_ci_high\":247.6,\"ctq_lbft\":283.7,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":150.88,\"whp\":284.0,\"whp_ci_low\":280.2,\"whp_ci_high\":287.8,\"bhp\":330.2,\"wtq_lbft\":238.6,\"wtq_ci_low\":235.5,\"wtq_ci_high\":241.8,\"ctq_lbft\":277.5,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":148.74,\"whp\":280.0,\"whp_ci_low\":276.6,\"whp_ci_high\":283.3,\"bhp\":325.5,\"wtq_lbft\":233.4,\"wtq_ci_low\":230.6,\"wtq_ci_high\":236.2,\"ctq_lbft\":271.4,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":147.32,\"whp\":277.3,\"whp_ci_low\":274.4,\"whp_ci_high\":280.2,\"bhp\":322.4,\"wtq_lbft\":229.3,\"wtq_ci_low\":226.9,\"wtq_ci_high\":231.8,\"ctq_lbft\":266.7,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":147.18,\"whp\":277.0,\"whp_ci_low\":274.4,\"whp_ci_high\":279.7,\"bhp\":322.1,\"wtq_lbft\":227.3,\"wtq_ci_low\":225.2,\"wtq_ci_high\":229.5,\"ctq_lbft\":264.3,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":147.67,\"whp\":277.9,\"whp_ci_low\":275.5,\"whp_ci_high\":280.4,\"bhp\":323.2,\"wtq_lbft\":226.3,\"wtq_ci_low\":224.4,\"wtq_ci_high\":228.3,\"ctq_lbft\":263.2,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":148.47,\"whp\":279.5,\"whp_ci_low\":277.2,\"whp_ci_high\":281.7,\"bhp\":325.0,\"wtq_lbft\":225.8,\"wtq_ci_low\":224.0,\"wtq_ci_high\":227.6,\"ctq_lbft\":262.6,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":149.39,\"whp\":281.2,\"whp_ci_low\":279.1,\"whp_ci_high\":283.2,\"bhp\":327.0,\"wtq_lbft\":225.5,\"wtq_ci_low\":223.8,\"wtq_ci_high\":227.1,\"ctq_lbft\":262.2,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":150.24,\"whp\":282.8,\"whp_ci_low\":280.8,\"whp_ci_high\":284.7,\"bhp\":328.8,\"wtq_lbft\":225.0,\"wtq_ci_low\":223.5,\"wtq_ci_high\":226.6,\"ctq_lbft\":261.7,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":150.85,\"whp\":283.9,\"whp_ci_low\":282.0,\"whp_ci_high\":285.9,\"bhp\":330.2,\"wtq_lbft\":224.2,\"wtq_ci_low\":222.7,\"wtq_ci_high\":225.8,\"ctq_lbft\":260.8,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":151.36,\"whp\":284.9,\"whp_ci_low\":282.9,\"whp_ci_high\":286.9,\"bhp\":331.3,\"wtq_lbft\":223.3,\"wtq_ci_low\":221.8,\"wtq_ci_high\":224.9,\"ctq_lbft\":259.7,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":151.84,\"whp\":285.8,\"whp_ci_low\":283.8,\"whp_ci_high\":287.8,\"bhp\":332.3,\"wtq_lbft\":222.4,\"wtq_ci_low\":220.8,\"wtq_ci_high\":223.9,\"ctq_lbft\":258.6,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":152.31,\"whp\":286.7,\"whp_ci_low\":284.6,\"whp_ci_high\":288.7,\"bhp\":333.4,\"wtq_lbft\":221.4,\"wtq_ci_low\":219.8,\"wtq_ci_high\":223.0,\"ctq_lbft\":257.5,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":152.81,\"whp\":287.6,\"whp_ci_low\":285.5,\"whp_ci_high\":289.7,\"bhp\":334.4,\"wtq_lbft\":220.5,\"wtq_ci_low\":218.9,\"wtq_ci_high\":222.1,\"ctq_lbft\":256.4,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":153.4,\"whp\":288.7,\"whp_ci_low\":286.7,\"whp_ci_high\":290.8,\"bhp\":335.7,\"wtq_lbft\":219.8,\"wtq_ci_low\":218.2,\"wtq_ci_high\":221.4,\"ctq_lbft\":255.6,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":154.19,\"whp\":290.2,\"whp_ci_low\":288.2,\"whp_ci_high\":292.3,\"bhp\":337.5,\"wtq_lbft\":219.3,\"wtq_ci_low\":217.8,\"wtq_ci_high\":220.9,\"ctq_lbft\":255.0,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":155.04,\"whp\":291.8,\"whp_ci_low\":289.9,\"whp_ci_high\":293.8,\"bhp\":339.3,\"wtq_lbft\":219.0,\"wtq_ci_low\":217.5,\"wtq_ci_high\":220.4,\"ctq_lbft\":254.6,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":155.78,\"whp\":293.2,\"whp_ci_low\":291.3,\"whp_ci_high\":295.1,\"bhp\":340.9,\"wtq_lbft\":218.4,\"wtq_ci_low\":217.0,\"wtq_ci_high\":219.8,\"ctq_lbft\":254.0,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":156.23,\"whp\":294.1,\"whp_ci_low\":292.3,\"whp_ci_high\":295.9,\"bhp\":341.9,\"wtq_lbft\":217.5,\"wtq_ci_low\":216.2,\"wtq_ci_high\":218.9,\"ctq_lbft\":252.9,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":156.28,\"whp\":294.1,\"whp_ci_low\":292.4,\"whp_ci_high\":295.9,\"bhp\":342.0,\"wtq_lbft\":216.1,\"wtq_ci_low\":214.8,\"wtq_ci_high\":217.3,\"ctq_lbft\":251.2,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":156.14,\"whp\":293.9,\"whp_ci_low\":292.3,\"whp_ci_high\":295.5,\"bhp\":341.7,\"wtq_lbft\":214.4,\"wtq_ci_low\":213.2,\"wtq_ci_high\":215.5,\"ctq_lbft\":249.3,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":155.91,\"whp\":293.5,\"whp_ci_low\":292.0,\"whp_ci_high\":294.9,\"bhp\":341.2,\"wtq_lbft\":212.6,\"wtq_ci_low\":211.5,\"wtq_ci_high\":213.6,\"ctq_lbft\":247.2,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":155.62,\"whp\":292.9,\"whp_ci_low\":291.6,\"whp_ci_high\":294.3,\"bhp\":340.6,\"wtq_lbft\":210.7,\"wtq_ci_low\":209.8,\"wtq_ci_high\":211.7,\"ctq_lbft\":245.0,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":155.32,\"whp\":292.3,\"whp_ci_low\":291.1,\"whp_ci_high\":293.6,\"bhp\":339.9,\"wtq_lbft\":208.9,\"wtq_ci_low\":208.0,\"wtq_ci_high\":209.8,\"ctq_lbft\":242.9,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":155.03,\"whp\":291.8,\"whp_ci_low\":290.5,\"whp_ci_high\":293.1,\"bhp\":339.3,\"wtq_lbft\":207.1,\"wtq_ci_low\":206.2,\"wtq_ci_high\":208.0,\"ctq_lbft\":240.8,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":154.71,\"whp\":291.2,\"whp_ci_low\":289.7,\"whp_ci_high\":292.7,\"bhp\":338.6,\"wtq_lbft\":205.3,\"wtq_ci_low\":204.2,\"wtq_ci_high\":206.4,\"ctq_lbft\":238.7,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":154.36,\"whp\":290.5,\"whp_ci_low\":288.6,\"whp_ci_high\":292.5,\"bhp\":337.8,\"wtq_lbft\":203.5,\"wtq_ci_low\":202.1,\"wtq_ci_high\":204.8,\"ctq_lbft\":236.6,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":153.98,\"whp\":289.8,\"whp_ci_low\":287.4,\"whp_ci_high\":292.3,\"bhp\":337.0,\"wtq_lbft\":201.6,\"wtq_ci_low\":199.9,\"wtq_ci_high\":203.3,\"ctq_lbft\":234.4,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":153.57,\"whp\":289.0,\"whp_ci_low\":286.0,\"whp_ci_high\":292.1,\"bhp\":336.1,\"wtq_lbft\":199.7,\"wtq_ci_low\":197.6,\"wtq_ci_high\":201.9,\"ctq_lbft\":232.3,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":206.9,\"lap_time_formatted\":\"3:26.90\",\"gps_distance_m\":4010.6,\"integrated_v_distance_m\":4013.0,\"distance_error_pct\":0.061,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":117.2,\"top_speed_mph\":72.8},{\"lap_number\":2,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":114.6,\"lap_time_formatted\":\"1:54.60\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3961.9,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":177.8,\"top_speed_mph\":110.5},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3967.6,\"integrated_v_distance_m\":3970.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":61,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.8,\"lap_time_formatted\":\"1:47.80\",\"gps_distance_m\":3964.2,\"integrated_v_distance_m\":3965.2,\"distance_error_pct\":0.026,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":91,\"top_speed_kmh\":187.4,\"top_speed_mph\":116.5},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3959.4,\"integrated_v_distance_m\":3961.2,\"distance_error_pct\":0.044,\"avg_satellites\":12.0,\"fuel_level_pct\":44.0,\"estimated_mass_lbs\":3125.4,\"wot_sample_count\":65,\"top_speed_kmh\":187.7,\"top_speed_mph\":116.7},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.7,\"lap_time_formatted\":\"1:48.70\",\"gps_distance_m\":3958.0,\"integrated_v_distance_m\":3959.8,\"distance_error_pct\":0.046,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":84,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":7,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3959.7,\"integrated_v_distance_m\":3960.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":91,\"top_speed_kmh\":186.2,\"top_speed_mph\":115.7},{\"lap_number\":8,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":111.0,\"lap_time_formatted\":\"1:51.00\",\"gps_distance_m\":3957.8,\"integrated_v_distance_m\":3959.1,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":83,\"top_speed_kmh\":183.6,\"top_speed_mph\":114.1},{\"lap_number\":9,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":67,\"top_speed_kmh\":184.8,\"top_speed_mph\":114.9},{\"lap_number\":10,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.0,\"lap_time_formatted\":\"1:50.00\",\"gps_distance_m\":3970.0,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.092,\"avg_satellites\":12.0,\"fuel_level_pct\":41.0,\"estimated_mass_lbs\":3122.6,\"wot_sample_count\":80,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":11,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3954.7,\"integrated_v_distance_m\":3956.0,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":40.0,\"estimated_mass_lbs\":3121.6,\"wot_sample_count\":70,\"top_speed_kmh\":185.8,\"top_speed_mph\":115.5},{\"lap_number\":12,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3978.5,\"integrated_v_distance_m\":3980.1,\"distance_error_pct\":0.041,\"avg_satellites\":12.0,\"fuel_level_pct\":39.0,\"estimated_mass_lbs\":3120.7,\"wot_sample_count\":113,\"top_speed_kmh\":189.1,\"top_speed_mph\":117.5},{\"lap_number\":13,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.4,\"lap_time_formatted\":\"1:50.40\",\"gps_distance_m\":3969.6,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.101,\"avg_satellites\":12.0,\"fuel_level_pct\":37.0,\"estimated_mass_lbs\":3118.8,\"wot_sample_count\":78,\"top_speed_kmh\":181.9,\"top_speed_mph\":113.0},{\"lap_number\":14,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3982.1,\"integrated_v_distance_m\":3984.4,\"distance_error_pct\":0.059,\"avg_satellites\":12.0,\"fuel_level_pct\":36.0,\"estimated_mass_lbs\":3117.8,\"wot_sample_count\":105,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":15,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.7,\"lap_time_formatted\":\"1:49.70\",\"gps_distance_m\":3971.1,\"integrated_v_distance_m\":3973.8,\"distance_error_pct\":0.067,\"avg_satellites\":12.0,\"fuel_level_pct\":35.0,\"estimated_mass_lbs\":3116.8,\"wot_sample_count\":77,\"top_speed_kmh\":183.9,\"top_speed_mph\":114.3},{\"lap_number\":16,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.6,\"lap_time_formatted\":\"1:49.60\",\"gps_distance_m\":3972.4,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.06,\"avg_satellites\":12.0,\"fuel_level_pct\":33.0,\"estimated_mass_lbs\":3114.9,\"wot_sample_count\":89,\"top_speed_kmh\":184.4,\"top_speed_mph\":114.6},{\"lap_number\":17,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.2,\"lap_time_formatted\":\"1:47.20\",\"gps_distance_m\":3968.5,\"integrated_v_distance_m\":3970.1,\"distance_error_pct\":0.04,\"avg_satellites\":12.0,\"fuel_level_pct\":32.0,\"estimated_mass_lbs\":3114.0,\"wot_sample_count\":71,\"top_speed_kmh\":187.6,\"top_speed_mph\":116.6},{\"lap_number\":18,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3965.5,\"integrated_v_distance_m\":3967.9,\"distance_error_pct\":0.062,\"avg_satellites\":12.0,\"fuel_level_pct\":31.0,\"estimated_mass_lbs\":3113.1,\"wot_sample_count\":86,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":19,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.1,\"lap_time_formatted\":\"1:47.10\",\"gps_distance_m\":3971.8,\"integrated_v_distance_m\":3969.8,\"distance_error_pct\":-0.051,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":85,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":20,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":119,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":21,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3111.2,\"wot_sample_count\":54,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":22,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3110.2,\"wot_sample_count\":107,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":23,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3109.2,\"wot_sample_count\":90,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":24,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3108.3,\"wot_sample_count\":79,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":25,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3106.4,\"wot_sample_count\":57,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":26,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3105.4,\"wot_sample_count\":95,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":27,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.7,\"lap_time_formatted\":\"1:50.70\",\"gps_distance_m\":3962.3,\"integrated_v_distance_m\":3963.3,\"distance_error_pct\":0.023,\"avg_satellites\":12.0,\"fuel_level_pct\":22.0,\"estimated_mass_lbs\":3104.5,\"wot_sample_count\":61,\"top_speed_kmh\":183.7,\"top_speed_mph\":114.2},{\"lap_number\":28,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3972.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":21.0,\"estimated_mass_lbs\":3103.6,\"wot_sample_count\":88,\"top_speed_kmh\":185.2,\"top_speed_mph\":115.1},{\"lap_number\":29,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3960.3,\"integrated_v_distance_m\":3962.9,\"distance_error_pct\":0.065,\"avg_satellites\":12.0,\"fuel_level_pct\":20.0,\"estimated_mass_lbs\":3102.6,\"wot_sample_count\":70,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":30,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.6,\"lap_time_formatted\":\"1:50.60\",\"gps_distance_m\":3974.1,\"integrated_v_distance_m\":3974.4,\"distance_error_pct\":0.007,\"avg_satellites\":12.0,\"fuel_level_pct\":19.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":71,\"top_speed_kmh\":185.3,\"top_speed_mph\":115.2},{\"lap_number\":31,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3974.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":18.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":46,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":32,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3963.4,\"integrated_v_distance_m\":3965.4,\"distance_error_pct\":0.05,\"avg_satellites\":12.0,\"fuel_level_pct\":16.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":73,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":33,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.5,\"lap_time_formatted\":\"1:49.50\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3960.6,\"distance_error_pct\":0.045,\"avg_satellites\":12.0,\"fuel_level_pct\":15.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":66,\"top_speed_kmh\":185.1,\"top_speed_mph\":115.0},{\"lap_number\":34,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":139.4,\"lap_time_formatted\":\"2:19.40\",\"gps_distance_m\":3886.3,\"integrated_v_distance_m\":3889.2,\"distance_error_pct\":0.076,\"avg_satellites\":12.0,\"fuel_level_pct\":13.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":0,\"top_speed_kmh\":181.2,\"top_speed_mph\":112.6}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 203 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 2,472 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"286 WHP (-0.8% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 3,825 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-0.8%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: -1.24% | k_raw: 0.00048\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta -1.24% (limit <= +3.0%); unconstrained k_aero within 0.9% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +3.65%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 31 flying laps (top-3 lap envelope +3.65% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.04% | Gear Lock: 0.80%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.04% (limit +/-0.50%); gear ratios match declared transmission within 0.80%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 31.4 lbs | Early/Late: +1.9%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 31.4 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +1.9%.\"}]},\"vbox_native_vbo\":{\"session_id\":\"882cb575\",\"session_label\":\"Racelogic VBOX Native (.VBO)\",\"detected_platform\":\"Racelogic VBOX (.VBO)\",\"file_count\":1,\"total_laps\":8,\"flying_laps_count\":6,\"golden_lap_number\":6,\"golden_lap_time_s\":107.0,\"golden_lap_time_formatted\":\"1:47.00\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3971.8,\"elevation_delta_m\":49.4,\"max_climb_pct\":17.4,\"max_drop_pct\":-12.7,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":485,\"solve_time_ms\":68.5,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.0005,\"k_aero_se_m_inv\":2.1e-05,\"k_aero_unconstrained_m_inv\":0.000506,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.207,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":158.17,\"peak_spec_se_w_kg\":1.02,\"peak_whp\":297.7,\"peak_whp_rounded\":298,\"peak_bhp_rounded\":346,\"peak_wtq_lbft\":255.7,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":237.1,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":146.62,\"nasa_6pt_whp\":276.0,\"nasa_6pt_whp_rounded\":276,\"nasa_6pt_bhp_rounded\":321,\"certified_whp\":276.0,\"certified_whp_rounded\":276,\"base_wt_hp\":11.21,\"adjusted_wt_hp\":10.81,\"margin_wt_hp\":-1.19,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.81 : 1 is below ST4 / TT4 minimum 12.00 : 1 (276 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"lat, long\",\"source_unit\":\"min\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"sats\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"time\",\"source_unit\":\"hhmmss.ss\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Integrated v*dt\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"derived\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.26,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.49,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.97,\"relative_ratio\":1.7,\"sample_count\":1710,\"inertia_gamma\":0.1399},{\"gear\":4,\"rpm_per_kmh\":43.08,\"relative_ratio\":1.25,\"sample_count\":3834,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.6,\"relative_ratio\":1.0,\"sample_count\":796,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":4875,\"p_spec_w_kg\":123.53,\"p_spec_se_w_kg\":1.25,\"whp\":232.5,\"whp_ci_low\":227.9,\"whp_ci_high\":237.1,\"bhp\":270.4,\"wtq_lbft\":250.5,\"wtq_ci_low\":245.5,\"wtq_ci_high\":255.5,\"ctq_lbft\":291.3,\"sample_count\":3,\"is_nasa_6pt\":false,\"v_mean_ms\":23.231,\"v_cube_mean\":12545.27,\"hdg_sin\":-0.3975,\"hdg_cos\":0.9176,\"gear3_whp\":232.5,\"gear3_wtq\":250.5,\"gear3_count\":3,\"gear3_hdg_sin\":-0.3975,\"gear3_hdg_cos\":0.9176,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5125,\"p_spec_w_kg\":133.25,\"p_spec_se_w_kg\":4.0,\"whp\":250.8,\"whp_ci_low\":236.1,\"whp_ci_high\":265.6,\"bhp\":291.6,\"wtq_lbft\":257.0,\"wtq_ci_low\":241.9,\"wtq_ci_high\":272.2,\"ctq_lbft\":298.9,\"sample_count\":1,\"is_nasa_6pt\":true,\"v_mean_ms\":24.095,\"v_cube_mean\":13989.49,\"hdg_sin\":-0.3838,\"hdg_cos\":0.9234,\"gear3_whp\":null,\"gear3_wtq\":null,\"gear3_count\":0,\"gear3_hdg_sin\":null,\"gear3_hdg_cos\":null,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5375,\"p_spec_w_kg\":133.76,\"p_spec_se_w_kg\":1.25,\"whp\":251.8,\"whp_ci_low\":247.1,\"whp_ci_high\":256.4,\"bhp\":292.7,\"wtq_lbft\":246.0,\"wtq_ci_low\":241.5,\"wtq_ci_high\":250.5,\"ctq_lbft\":286.0,\"sample_count\":16,\"is_nasa_6pt\":false,\"v_mean_ms\":32.061,\"v_cube_mean\":37077.79,\"hdg_sin\":-0.3896,\"hdg_cos\":0.6405,\"gear3_whp\":247.7,\"gear3_wtq\":242.0,\"gear3_count\":7,\"gear3_hdg_sin\":-0.3965,\"gear3_hdg_cos\":0.9166,\"gear4_whp\":254.1,\"gear4_wtq\":248.3,\"gear4_count\":7,\"gear4_hdg_sin\":-0.5673,\"gear4_hdg_cos\":0.8235,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5625,\"p_spec_w_kg\":136.77,\"p_spec_se_w_kg\":2.67,\"whp\":257.4,\"whp_ci_low\":247.6,\"whp_ci_high\":267.3,\"bhp\":299.3,\"wtq_lbft\":240.4,\"wtq_ci_low\":231.2,\"wtq_ci_high\":249.6,\"ctq_lbft\":279.5,\"sample_count\":42,\"is_nasa_6pt\":true,\"v_mean_ms\":38.948,\"v_cube_mean\":65422.59,\"hdg_sin\":-0.0975,\"hdg_cos\":-0.0932,\"gear3_whp\":246.7,\"gear3_wtq\":230.3,\"gear3_count\":9,\"gear3_hdg_sin\":-0.371,\"gear3_hdg_cos\":0.9272,\"gear4_whp\":227.7,\"gear4_wtq\":212.6,\"gear4_count\":11,\"gear4_hdg_sin\":-0.5688,\"gear4_hdg_cos\":0.822,\"gear5_whp\":276.7,\"gear5_wtq\":258.4,\"gear5_count\":22,\"gear5_hdg_sin\":0.2499,\"gear5_hdg_cos\":-0.9683},{\"rpm\":5875,\"p_spec_w_kg\":151.96,\"p_spec_se_w_kg\":1.03,\"whp\":286.0,\"whp_ci_low\":282.2,\"whp_ci_high\":289.8,\"bhp\":332.6,\"wtq_lbft\":255.7,\"wtq_ci_low\":252.3,\"wtq_ci_high\":259.1,\"ctq_lbft\":297.3,\"sample_count\":73,\"is_nasa_6pt\":false,\"v_mean_ms\":43.569,\"v_cube_mean\":88977.06,\"hdg_sin\":0.1337,\"hdg_cos\":-0.6033,\"gear3_whp\":262.4,\"gear3_wtq\":234.6,\"gear3_count\":12,\"gear3_hdg_sin\":-0.2692,\"gear3_hdg_cos\":0.8007,\"gear4_whp\":258.6,\"gear4_wtq\":231.2,\"gear4_count\":3,\"gear4_hdg_sin\":-0.578,\"gear4_hdg_cos\":0.816,\"gear5_whp\":292.3,\"gear5_wtq\":261.3,\"gear5_count\":58,\"gear5_hdg_sin\":0.2539,\"gear5_hdg_cos\":-0.9671},{\"rpm\":6125,\"p_spec_w_kg\":148.71,\"p_spec_se_w_kg\":2.19,\"whp\":279.9,\"whp_ci_low\":271.8,\"whp_ci_high\":288.0,\"bhp\":325.5,\"wtq_lbft\":240.0,\"wtq_ci_low\":233.1,\"wtq_ci_high\":246.9,\"ctq_lbft\":279.1,\"sample_count\":19,\"is_nasa_6pt\":true,\"v_mean_ms\":34.184,\"v_cube_mean\":47879.87,\"hdg_sin\":0.0332,\"hdg_cos\":0.0915,\"gear3_whp\":270.6,\"gear3_wtq\":232.0,\"gear3_count\":14,\"gear3_hdg_sin\":-0.0509,\"gear3_hdg_cos\":0.468,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":305.9,\"gear5_wtq\":262.3,\"gear5_count\":5,\"gear5_hdg_sin\":0.2689,\"gear5_hdg_cos\":-0.9628},{\"rpm\":6375,\"p_spec_w_kg\":147.05,\"p_spec_se_w_kg\":0.72,\"whp\":276.8,\"whp_ci_low\":274.1,\"whp_ci_high\":279.4,\"bhp\":321.8,\"wtq_lbft\":228.0,\"wtq_ci_low\":225.8,\"wtq_ci_high\":230.2,\"ctq_lbft\":265.1,\"sample_count\":18,\"is_nasa_6pt\":false,\"v_mean_ms\":30.193,\"v_cube_mean\":27537.57,\"hdg_sin\":0.1464,\"hdg_cos\":0.506,\"gear3_whp\":276.8,\"gear3_wtq\":228.0,\"gear3_count\":18,\"gear3_hdg_sin\":0.1464,\"gear3_hdg_cos\":0.506,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":151.74,\"p_spec_se_w_kg\":0.5,\"whp\":285.6,\"whp_ci_low\":283.8,\"whp_ci_high\":287.5,\"bhp\":332.1,\"wtq_lbft\":226.4,\"wtq_ci_low\":225.0,\"wtq_ci_high\":227.9,\"ctq_lbft\":263.3,\"sample_count\":27,\"is_nasa_6pt\":true,\"v_mean_ms\":33.503,\"v_cube_mean\":39836.33,\"hdg_sin\":-0.1231,\"hdg_cos\":0.6488,\"gear3_whp\":284.8,\"gear3_wtq\":225.8,\"gear3_count\":22,\"gear3_hdg_sin\":0.0402,\"gear3_hdg_cos\":0.6737,\"gear4_whp\":289.3,\"gear4_wtq\":229.3,\"gear4_count\":5,\"gear4_hdg_sin\":-0.8418,\"gear4_hdg_cos\":0.5393,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":155.18,\"p_spec_se_w_kg\":1.53,\"whp\":292.1,\"whp_ci_low\":286.4,\"whp_ci_high\":297.7,\"bhp\":339.6,\"wtq_lbft\":223.1,\"wtq_ci_low\":218.8,\"wtq_ci_high\":227.4,\"ctq_lbft\":259.5,\"sample_count\":68,\"is_nasa_6pt\":false,\"v_mean_ms\":40.582,\"v_cube_mean\":70522.84,\"hdg_sin\":-0.3203,\"hdg_cos\":0.3841,\"gear3_whp\":290.5,\"gear3_wtq\":221.9,\"gear3_count\":22,\"gear3_hdg_sin\":0.0004,\"gear3_hdg_cos\":0.7801,\"gear4_whp\":292.8,\"gear4_wtq\":223.7,\"gear4_count\":46,\"gear4_hdg_sin\":-0.4737,\"gear4_hdg_cos\":0.1947,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":158.17,\"p_spec_se_w_kg\":1.02,\"whp\":297.7,\"whp_ci_low\":294.0,\"whp_ci_high\":301.5,\"bhp\":346.2,\"wtq_lbft\":219.5,\"wtq_ci_low\":216.7,\"wtq_ci_high\":222.2,\"ctq_lbft\":255.2,\"sample_count\":107,\"is_nasa_6pt\":true,\"v_mean_ms\":42.811,\"v_cube_mean\":82022.38,\"hdg_sin\":-0.5797,\"hdg_cos\":0.5719,\"gear3_whp\":293.1,\"gear3_wtq\":216.1,\"gear3_count\":28,\"gear3_hdg_sin\":0.0287,\"gear3_hdg_cos\":0.7302,\"gear4_whp\":299.4,\"gear4_wtq\":220.7,\"gear4_count\":79,\"gear4_hdg_sin\":-0.7954,\"gear4_hdg_cos\":0.5158,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":156.84,\"p_spec_se_w_kg\":0.82,\"whp\":295.2,\"whp_ci_low\":292.2,\"whp_ci_high\":298.2,\"bhp\":343.3,\"wtq_lbft\":210.2,\"wtq_ci_low\":208.1,\"wtq_ci_high\":212.4,\"ctq_lbft\":244.4,\"sample_count\":77,\"is_nasa_6pt\":false,\"v_mean_ms\":44.148,\"v_cube_mean\":90079.77,\"hdg_sin\":-0.6701,\"hdg_cos\":0.4832,\"gear3_whp\":299.0,\"gear3_wtq\":212.9,\"gear3_count\":21,\"gear3_hdg_sin\":-0.095,\"gear3_hdg_cos\":0.5419,\"gear4_whp\":293.8,\"gear4_wtq\":209.2,\"gear4_count\":56,\"gear4_hdg_sin\":-0.8857,\"gear4_hdg_cos\":0.4612,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":151.08,\"p_spec_se_w_kg\":1.57,\"whp\":284.4,\"whp_ci_low\":278.6,\"whp_ci_high\":290.2,\"bhp\":330.7,\"wtq_lbft\":195.9,\"wtq_ci_low\":191.9,\"wtq_ci_high\":199.9,\"ctq_lbft\":227.8,\"sample_count\":28,\"is_nasa_6pt\":true,\"v_mean_ms\":46.448,\"v_cube_mean\":103314.09,\"hdg_sin\":-0.5999,\"hdg_cos\":0.2511,\"gear3_whp\":298.2,\"gear3_wtq\":205.4,\"gear3_count\":5,\"gear3_hdg_sin\":0.7496,\"gear3_hdg_cos\":-0.6619,\"gear4_whp\":281.4,\"gear4_wtq\":193.8,\"gear4_count\":23,\"gear4_hdg_sin\":-0.8932,\"gear4_hdg_cos\":0.4496,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":4900,\"p_spec_w_kg\":124.95,\"whp\":235.2,\"whp_ci_low\":228.6,\"whp_ci_high\":241.7,\"bhp\":273.5,\"wtq_lbft\":252.1,\"wtq_ci_low\":245.1,\"wtq_ci_high\":259.1,\"ctq_lbft\":293.1,\"is_nasa_6pt\":false},{\"rpm\":4950,\"p_spec_w_kg\":127.68,\"whp\":240.3,\"whp_ci_low\":230.5,\"whp_ci_high\":250.1,\"bhp\":279.4,\"wtq_lbft\":255.0,\"wtq_ci_low\":244.6,\"wtq_ci_high\":265.4,\"ctq_lbft\":296.5,\"is_nasa_6pt\":false},{\"rpm\":5000,\"p_spec_w_kg\":130.06,\"whp\":244.8,\"whp_ci_low\":232.6,\"whp_ci_high\":257.0,\"bhp\":284.7,\"wtq_lbft\":257.1,\"wtq_ci_low\":244.3,\"wtq_ci_high\":270.0,\"ctq_lbft\":299.0,\"is_nasa_6pt\":false},{\"rpm\":5050,\"p_spec_w_kg\":131.91,\"whp\":248.3,\"whp_ci_low\":234.4,\"whp_ci_high\":262.1,\"bhp\":288.7,\"wtq_lbft\":258.2,\"wtq_ci_low\":243.8,\"wtq_ci_high\":272.6,\"ctq_lbft\":300.3,\"is_nasa_6pt\":false},{\"rpm\":5100,\"p_spec_w_kg\":133.03,\"whp\":250.4,\"whp_ci_low\":235.7,\"whp_ci_high\":265.0,\"bhp\":291.2,\"wtq_lbft\":257.9,\"wtq_ci_low\":242.8,\"wtq_ci_high\":273.0,\"ctq_lbft\":299.8,\"is_nasa_6pt\":false},{\"rpm\":5150,\"p_spec_w_kg\":133.34,\"whp\":251.0,\"whp_ci_low\":236.5,\"whp_ci_high\":265.4,\"bhp\":291.8,\"wtq_lbft\":255.9,\"wtq_ci_low\":241.2,\"wtq_ci_high\":270.7,\"ctq_lbft\":297.6,\"is_nasa_6pt\":false},{\"rpm\":5200,\"p_spec_w_kg\":133.45,\"whp\":251.2,\"whp_ci_low\":238.6,\"whp_ci_high\":263.7,\"bhp\":292.1,\"wtq_lbft\":253.7,\"wtq_ci_low\":241.0,\"wtq_ci_high\":266.4,\"ctq_lbft\":295.0,\"is_nasa_6pt\":false},{\"rpm\":5250,\"p_spec_w_kg\":133.52,\"whp\":251.3,\"whp_ci_low\":241.6,\"whp_ci_high\":261.0,\"bhp\":292.2,\"wtq_lbft\":251.4,\"wtq_ci_low\":241.7,\"wtq_ci_high\":261.1,\"ctq_lbft\":292.3,\"is_nasa_6pt\":false},{\"rpm\":5300,\"p_spec_w_kg\":133.58,\"whp\":251.4,\"whp_ci_low\":244.6,\"whp_ci_high\":258.2,\"bhp\":292.4,\"wtq_lbft\":249.2,\"wtq_ci_low\":242.4,\"wtq_ci_high\":255.9,\"ctq_lbft\":289.7,\"is_nasa_6pt\":false},{\"rpm\":5350,\"p_spec_w_kg\":133.68,\"whp\":251.6,\"whp_ci_low\":246.7,\"whp_ci_high\":256.5,\"bhp\":292.6,\"wtq_lbft\":247.0,\"wtq_ci_low\":242.2,\"wtq_ci_high\":251.8,\"ctq_lbft\":287.2,\"is_nasa_6pt\":false},{\"rpm\":5400,\"p_spec_w_kg\":133.86,\"whp\":252.0,\"whp_ci_low\":247.2,\"whp_ci_high\":256.7,\"bhp\":293.0,\"wtq_lbft\":245.1,\"wtq_ci_low\":240.4,\"wtq_ci_high\":249.7,\"ctq_lbft\":285.0,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":134.22,\"whp\":252.6,\"whp_ci_low\":246.9,\"whp_ci_high\":258.4,\"bhp\":293.7,\"wtq_lbft\":243.5,\"wtq_ci_low\":237.9,\"wtq_ci_high\":249.0,\"ctq_lbft\":283.1,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":134.74,\"whp\":253.6,\"whp_ci_low\":246.4,\"whp_ci_high\":260.9,\"bhp\":294.9,\"wtq_lbft\":242.2,\"wtq_ci_low\":235.3,\"wtq_ci_high\":249.1,\"ctq_lbft\":281.6,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":135.43,\"whp\":254.9,\"whp_ci_low\":246.2,\"whp_ci_high\":263.6,\"bhp\":296.4,\"wtq_lbft\":241.2,\"wtq_ci_low\":233.0,\"wtq_ci_high\":249.5,\"ctq_lbft\":280.5,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":136.29,\"whp\":256.5,\"whp_ci_low\":246.8,\"whp_ci_high\":266.2,\"bhp\":298.3,\"wtq_lbft\":240.6,\"wtq_ci_low\":231.5,\"wtq_ci_high\":249.7,\"ctq_lbft\":279.7,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":137.6,\"whp\":259.0,\"whp_ci_low\":249.3,\"whp_ci_high\":268.7,\"bhp\":301.2,\"wtq_lbft\":240.8,\"wtq_ci_low\":231.7,\"wtq_ci_high\":249.8,\"ctq_lbft\":280.0,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":140.79,\"whp\":265.0,\"whp_ci_low\":256.4,\"whp_ci_high\":273.6,\"bhp\":308.1,\"wtq_lbft\":244.2,\"wtq_ci_low\":236.3,\"wtq_ci_high\":252.1,\"ctq_lbft\":283.9,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":145.0,\"whp\":272.9,\"whp_ci_low\":266.1,\"whp_ci_high\":279.8,\"bhp\":317.3,\"wtq_lbft\":249.3,\"wtq_ci_low\":243.0,\"wtq_ci_high\":255.5,\"ctq_lbft\":289.9,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":149.0,\"whp\":280.4,\"whp_ci_low\":275.3,\"whp_ci_high\":285.6,\"bhp\":326.1,\"wtq_lbft\":254.0,\"wtq_ci_low\":249.3,\"wtq_ci_high\":258.6,\"ctq_lbft\":295.3,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":151.58,\"whp\":285.3,\"whp_ci_low\":281.3,\"whp_ci_high\":289.3,\"bhp\":331.8,\"wtq_lbft\":256.2,\"wtq_ci_low\":252.6,\"wtq_ci_high\":259.7,\"ctq_lbft\":297.9,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":151.89,\"whp\":285.9,\"whp_ci_low\":282.0,\"whp_ci_high\":289.8,\"bhp\":332.4,\"wtq_lbft\":254.5,\"wtq_ci_low\":251.0,\"wtq_ci_high\":258.0,\"ctq_lbft\":295.9,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":151.4,\"whp\":285.0,\"whp_ci_low\":280.2,\"whp_ci_high\":289.7,\"bhp\":331.4,\"wtq_lbft\":251.5,\"wtq_ci_low\":247.4,\"wtq_ci_high\":255.7,\"ctq_lbft\":292.5,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":150.62,\"whp\":283.5,\"whp_ci_low\":277.6,\"whp_ci_high\":289.4,\"bhp\":329.6,\"wtq_lbft\":248.2,\"wtq_ci_low\":243.0,\"wtq_ci_high\":253.3,\"ctq_lbft\":288.6,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":149.74,\"whp\":281.8,\"whp_ci_low\":274.7,\"whp_ci_high\":289.0,\"bhp\":327.7,\"wtq_lbft\":244.7,\"wtq_ci_low\":238.5,\"wtq_ci_high\":250.9,\"ctq_lbft\":284.5,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":148.98,\"whp\":280.4,\"whp_ci_low\":272.5,\"whp_ci_high\":288.4,\"bhp\":326.1,\"wtq_lbft\":241.4,\"wtq_ci_low\":234.6,\"wtq_ci_high\":248.3,\"ctq_lbft\":280.7,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":148.49,\"whp\":279.5,\"whp_ci_low\":271.6,\"whp_ci_high\":287.4,\"bhp\":325.0,\"wtq_lbft\":238.7,\"wtq_ci_low\":231.9,\"wtq_ci_high\":245.5,\"ctq_lbft\":277.5,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":148.03,\"whp\":278.6,\"whp_ci_low\":271.6,\"whp_ci_high\":285.6,\"bhp\":324.0,\"wtq_lbft\":236.0,\"wtq_ci_low\":230.1,\"wtq_ci_high\":241.9,\"ctq_lbft\":274.4,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":147.6,\"whp\":277.8,\"whp_ci_low\":272.3,\"whp_ci_high\":283.4,\"bhp\":323.0,\"wtq_lbft\":233.5,\"wtq_ci_low\":228.8,\"wtq_ci_high\":238.1,\"ctq_lbft\":271.5,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":147.27,\"whp\":277.2,\"whp_ci_low\":273.2,\"whp_ci_high\":281.2,\"bhp\":322.3,\"wtq_lbft\":231.1,\"wtq_ci_low\":227.7,\"wtq_ci_high\":234.4,\"ctq_lbft\":268.7,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":147.07,\"whp\":276.8,\"whp_ci_low\":273.9,\"whp_ci_high\":279.7,\"bhp\":321.9,\"wtq_lbft\":229.0,\"wtq_ci_low\":226.5,\"wtq_ci_high\":231.4,\"ctq_lbft\":266.2,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":147.14,\"whp\":277.0,\"whp_ci_low\":274.4,\"whp_ci_high\":279.5,\"bhp\":322.0,\"wtq_lbft\":227.3,\"wtq_ci_low\":225.2,\"wtq_ci_high\":229.3,\"ctq_lbft\":264.3,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":147.81,\"whp\":278.2,\"whp_ci_low\":275.9,\"whp_ci_high\":280.5,\"bhp\":323.5,\"wtq_lbft\":226.5,\"wtq_ci_low\":224.7,\"wtq_ci_high\":228.4,\"ctq_lbft\":263.4,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":148.9,\"whp\":280.3,\"whp_ci_low\":278.2,\"whp_ci_high\":282.3,\"bhp\":325.9,\"wtq_lbft\":226.4,\"wtq_ci_low\":224.8,\"wtq_ci_high\":228.1,\"ctq_lbft\":263.3,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":150.14,\"whp\":282.6,\"whp_ci_low\":280.7,\"whp_ci_high\":284.5,\"bhp\":328.6,\"wtq_lbft\":226.6,\"wtq_ci_low\":225.0,\"wtq_ci_high\":228.2,\"ctq_lbft\":263.5,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":151.28,\"whp\":284.7,\"whp_ci_low\":282.9,\"whp_ci_high\":286.6,\"bhp\":331.1,\"wtq_lbft\":226.6,\"wtq_ci_low\":225.1,\"wtq_ci_high\":228.1,\"ctq_lbft\":263.5,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":152.13,\"whp\":286.3,\"whp_ci_low\":284.4,\"whp_ci_high\":288.3,\"bhp\":332.9,\"wtq_lbft\":226.1,\"wtq_ci_low\":224.6,\"wtq_ci_high\":227.7,\"ctq_lbft\":263.0,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":152.86,\"whp\":287.7,\"whp_ci_low\":285.1,\"whp_ci_high\":290.4,\"bhp\":334.6,\"wtq_lbft\":225.5,\"wtq_ci_low\":223.5,\"wtq_ci_high\":227.6,\"ctq_lbft\":262.3,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":153.55,\"whp\":289.0,\"whp_ci_low\":285.3,\"whp_ci_high\":292.8,\"bhp\":336.1,\"wtq_lbft\":224.9,\"wtq_ci_low\":222.0,\"wtq_ci_high\":227.8,\"ctq_lbft\":261.5,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":154.21,\"whp\":290.3,\"whp_ci_low\":285.4,\"whp_ci_high\":295.1,\"bhp\":337.5,\"wtq_lbft\":224.2,\"wtq_ci_low\":220.5,\"wtq_ci_high\":227.9,\"ctq_lbft\":260.7,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":154.86,\"whp\":291.5,\"whp_ci_low\":285.9,\"whp_ci_high\":297.0,\"bhp\":338.9,\"wtq_lbft\":223.5,\"wtq_ci_low\":219.2,\"wtq_ci_high\":227.7,\"ctq_lbft\":259.9,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":155.52,\"whp\":292.7,\"whp_ci_low\":287.1,\"whp_ci_high\":298.3,\"bhp\":340.4,\"wtq_lbft\":222.8,\"wtq_ci_low\":218.6,\"wtq_ci_high\":227.1,\"ctq_lbft\":259.1,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":156.29,\"whp\":294.2,\"whp_ci_low\":288.9,\"whp_ci_high\":299.5,\"bhp\":342.1,\"wtq_lbft\":222.3,\"wtq_ci_low\":218.3,\"wtq_ci_high\":226.3,\"ctq_lbft\":258.5,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":157.07,\"whp\":295.6,\"whp_ci_low\":290.8,\"whp_ci_high\":300.5,\"bhp\":343.8,\"wtq_lbft\":221.8,\"wtq_ci_low\":218.2,\"wtq_ci_high\":225.4,\"ctq_lbft\":257.9,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":157.73,\"whp\":296.9,\"whp_ci_low\":292.6,\"whp_ci_high\":301.2,\"bhp\":345.2,\"wtq_lbft\":221.2,\"wtq_ci_low\":218.0,\"wtq_ci_high\":224.4,\"ctq_lbft\":257.2,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":158.12,\"whp\":297.6,\"whp_ci_low\":293.7,\"whp_ci_high\":301.5,\"bhp\":346.1,\"wtq_lbft\":220.2,\"wtq_ci_low\":217.3,\"wtq_ci_high\":223.0,\"ctq_lbft\":256.0,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":158.15,\"whp\":297.7,\"whp_ci_low\":294.0,\"whp_ci_high\":301.3,\"bhp\":346.1,\"wtq_lbft\":218.7,\"wtq_ci_low\":216.0,\"wtq_ci_high\":221.3,\"ctq_lbft\":254.3,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":158.02,\"whp\":297.4,\"whp_ci_low\":294.0,\"whp_ci_high\":300.9,\"bhp\":345.8,\"wtq_lbft\":217.0,\"wtq_ci_low\":214.5,\"wtq_ci_high\":219.5,\"ctq_lbft\":252.3,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":157.77,\"whp\":297.0,\"whp_ci_low\":293.7,\"whp_ci_high\":300.2,\"bhp\":345.3,\"wtq_lbft\":215.1,\"wtq_ci_low\":212.8,\"wtq_ci_high\":217.5,\"ctq_lbft\":250.2,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":157.44,\"whp\":296.3,\"whp_ci_low\":293.2,\"whp_ci_high\":299.5,\"bhp\":344.6,\"wtq_lbft\":213.2,\"wtq_ci_low\":211.0,\"wtq_ci_high\":215.5,\"ctq_lbft\":247.9,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":157.05,\"whp\":295.6,\"whp_ci_low\":292.6,\"whp_ci_high\":298.6,\"bhp\":343.7,\"wtq_lbft\":211.2,\"wtq_ci_low\":209.1,\"wtq_ci_high\":213.4,\"ctq_lbft\":245.6,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":156.57,\"whp\":294.7,\"whp_ci_low\":291.6,\"whp_ci_high\":297.8,\"bhp\":342.7,\"wtq_lbft\":209.2,\"wtq_ci_low\":207.0,\"wtq_ci_high\":211.3,\"ctq_lbft\":243.2,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":155.78,\"whp\":293.2,\"whp_ci_low\":289.9,\"whp_ci_high\":296.5,\"bhp\":340.9,\"wtq_lbft\":206.7,\"wtq_ci_low\":204.3,\"wtq_ci_high\":209.1,\"ctq_lbft\":240.4,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":154.68,\"whp\":291.1,\"whp_ci_low\":287.3,\"whp_ci_high\":295.0,\"bhp\":338.5,\"wtq_lbft\":203.9,\"wtq_ci_low\":201.2,\"wtq_ci_high\":206.6,\"ctq_lbft\":237.1,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":153.36,\"whp\":288.7,\"whp_ci_low\":284.1,\"whp_ci_high\":293.2,\"bhp\":335.6,\"wtq_lbft\":200.8,\"wtq_ci_low\":197.6,\"wtq_ci_high\":203.9,\"ctq_lbft\":233.5,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":151.87,\"whp\":285.8,\"whp_ci_low\":280.5,\"whp_ci_high\":291.2,\"bhp\":332.4,\"wtq_lbft\":197.5,\"wtq_ci_low\":193.8,\"wtq_ci_high\":201.2,\"ctq_lbft\":229.7,\"is_nasa_6pt\":false}],\"track_map\":[{\"s_m\":0.0,\"x_m\":136.37,\"y_m\":65.47,\"lat_deg\":38.163506,\"lon_deg\":-122.456577,\"altitude_m\":12.05,\"grade_pct\":-2.6,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":10.0,\"x_m\":142.29,\"y_m\":57.41,\"lat_deg\":38.163433,\"lon_deg\":-122.45651,\"altitude_m\":11.81,\"grade_pct\":-2.08,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":20.0,\"x_m\":148.53,\"y_m\":49.58,\"lat_deg\":38.163363,\"lon_deg\":-122.456438,\"altitude_m\":11.63,\"grade_pct\":-1.7,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":30.0,\"x_m\":155.07,\"y_m\":42.01,\"lat_deg\":38.163295,\"lon_deg\":-122.456363,\"altitude_m\":11.46,\"grade_pct\":-1.67,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":40.0,\"x_m\":161.91,\"y_m\":34.69,\"lat_deg\":38.163229,\"lon_deg\":-122.456285,\"altitude_m\":11.29,\"grade_pct\":-1.68,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":50.0,\"x_m\":169.05,\"y_m\":27.66,\"lat_deg\":38.163166,\"lon_deg\":-122.456204,\"altitude_m\":11.13,\"grade_pct\":-1.73,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":60.0,\"x_m\":176.41,\"y_m\":20.9,\"lat_deg\":38.163105,\"lon_deg\":-122.456119,\"altitude_m\":10.94,\"grade_pct\":-1.98,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":70.0,\"x_m\":183.98,\"y_m\":14.37,\"lat_deg\":38.163046,\"lon_deg\":-122.456033,\"altitude_m\":10.73,\"grade_pct\":-2.25,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":80.0,\"x_m\":191.77,\"y_m\":8.09,\"lat_deg\":38.16299,\"lon_deg\":-122.455944,\"altitude_m\":10.5,\"grade_pct\":-2.31,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":90.0,\"x_m\":199.73,\"y_m\":2.01,\"lat_deg\":38.162935,\"lon_deg\":-122.455853,\"altitude_m\":10.27,\"grade_pct\":-2.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":100.0,\"x_m\":207.88,\"y_m\":-3.78,\"lat_deg\":38.162883,\"lon_deg\":-122.455759,\"altitude_m\":10.09,\"grade_pct\":-1.69,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":110.0,\"x_m\":216.23,\"y_m\":-9.28,\"lat_deg\":38.162834,\"lon_deg\":-122.455664,\"altitude_m\":9.93,\"grade_pct\":-1.53,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":120.0,\"x_m\":224.73,\"y_m\":-14.55,\"lat_deg\":38.162786,\"lon_deg\":-122.455567,\"altitude_m\":9.77,\"grade_pct\":-1.61,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":130.0,\"x_m\":233.37,\"y_m\":-19.56,\"lat_deg\":38.162741,\"lon_deg\":-122.455468,\"altitude_m\":9.6,\"grade_pct\":-1.82,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":140.0,\"x_m\":242.17,\"y_m\":-24.32,\"lat_deg\":38.162698,\"lon_deg\":-122.455367,\"altitude_m\":9.41,\"grade_pct\":-2.0,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":150.0,\"x_m\":251.13,\"y_m\":-28.74,\"lat_deg\":38.162659,\"lon_deg\":-122.455265,\"altitude_m\":9.22,\"grade_pct\":-1.78,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":160.0,\"x_m\":260.24,\"y_m\":-32.83,\"lat_deg\":38.162622,\"lon_deg\":-122.455161,\"altitude_m\":9.06,\"grade_pct\":-1.46,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":170.0,\"x_m\":269.47,\"y_m\":-36.6,\"lat_deg\":38.162588,\"lon_deg\":-122.455055,\"altitude_m\":8.91,\"grade_pct\":-1.56,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":180.0,\"x_m\":278.83,\"y_m\":-40.07,\"lat_deg\":38.162557,\"lon_deg\":-122.454948,\"altitude_m\":8.74,\"grade_pct\":-1.72,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":190.0,\"x_m\":288.27,\"y_m\":-43.22,\"lat_deg\":38.162528,\"lon_deg\":-122.45484,\"altitude_m\":8.57,\"grade_pct\":-1.73,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":200.0,\"x_m\":297.8,\"y_m\":-46.07,\"lat_deg\":38.162503,\"lon_deg\":-122.454731,\"altitude_m\":8.4,\"grade_pct\":-1.62,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":210.0,\"x_m\":307.4,\"y_m\":-48.64,\"lat_deg\":38.16248,\"lon_deg\":-122.454621,\"altitude_m\":8.25,\"grade_pct\":-1.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":220.0,\"x_m\":317.02,\"y_m\":-51.1,\"lat_deg\":38.162457,\"lon_deg\":-122.454511,\"altitude_m\":8.12,\"grade_pct\":-1.47,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":230.0,\"x_m\":326.61,\"y_m\":-53.56,\"lat_deg\":38.162435,\"lon_deg\":-122.454401,\"altitude_m\":7.95,\"grade_pct\":-1.84,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":240.0,\"x_m\":336.2,\"y_m\":-56.07,\"lat_deg\":38.162413,\"lon_deg\":-122.454292,\"altitude_m\":7.76,\"grade_pct\":-1.96,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":250.0,\"x_m\":345.8,\"y_m\":-58.62,\"lat_deg\":38.16239,\"lon_deg\":-122.454182,\"altitude_m\":7.57,\"grade_pct\":-1.75,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":260.0,\"x_m\":355.36,\"y_m\":-61.32,\"lat_deg\":38.162366,\"lon_deg\":-122.454073,\"altitude_m\":7.41,\"grade_pct\":-1.4,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":270.0,\"x_m\":364.84,\"y_m\":-64.41,\"lat_deg\":38.162338,\"lon_deg\":-122.453964,\"altitude_m\":7.28,\"grade_pct\":-1.16,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":280.0,\"x_m\":374.16,\"y_m\":-67.95,\"lat_deg\":38.162306,\"lon_deg\":-122.453857,\"altitude_m\":7.18,\"grade_pct\":-1.03,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":290.0,\"x_m\":383.32,\"y_m\":-71.91,\"lat_deg\":38.16227,\"lon_deg\":-122.453753,\"altitude_m\":7.07,\"grade_pct\":-1.01,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":300.0,\"x_m\":392.24,\"y_m\":-76.39,\"lat_deg\":38.16223,\"lon_deg\":-122.453651,\"altitude_m\":6.97,\"grade_pct\":-0.94,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":310.0,\"x_m\":400.83,\"y_m\":-81.43,\"lat_deg\":38.162185,\"lon_deg\":-122.453552,\"altitude_m\":6.89,\"grade_pct\":-0.64,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":320.0,\"x_m\":409.12,\"y_m\":-87.0,\"lat_deg\":38.162135,\"lon_deg\":-122.453458,\"altitude_m\":6.85,\"grade_pct\":-0.33,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":330.0,\"x_m\":416.94,\"y_m\":-93.16,\"lat_deg\":38.162079,\"lon_deg\":-122.453368,\"altitude_m\":6.82,\"grade_pct\":-0.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":340.0,\"x_m\":424.43,\"y_m\":-99.76,\"lat_deg\":38.16202,\"lon_deg\":-122.453283,\"altitude_m\":6.78,\"grade_pct\":-0.45,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":350.0,\"x_m\":431.45,\"y_m\":-106.85,\"lat_deg\":38.161956,\"lon_deg\":-122.453202,\"altitude_m\":6.74,\"grade_pct\":-0.3,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":360.0,\"x_m\":438.03,\"y_m\":-114.36,\"lat_deg\":38.161889,\"lon_deg\":-122.453127,\"altitude_m\":6.71,\"grade_pct\":-0.22,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":370.0,\"x_m\":444.08,\"y_m\":-122.32,\"lat_deg\":38.161817,\"lon_deg\":-122.453058,\"altitude_m\":6.69,\"grade_pct\":-0.29,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":380.0,\"x_m\":449.59,\"y_m\":-130.65,\"lat_deg\":38.161742,\"lon_deg\":-122.452995,\"altitude_m\":6.65,\"grade_pct\":-0.4,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":390.0,\"x_m\":454.73,\"y_m\":-139.21,\"lat_deg\":38.161665,\"lon_deg\":-122.452936,\"altitude_m\":6.61,\"grade_pct\":-0.39,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":400.0,\"x_m\":459.47,\"y_m\":-148.02,\"lat_deg\":38.161586,\"lon_deg\":-122.452882,\"altitude_m\":6.59,\"grade_pct\":-0.02,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":410.0,\"x_m\":463.8,\"y_m\":-157.04,\"lat_deg\":38.161505,\"lon_deg\":-122.452832,\"altitude_m\":6.59,\"grade_pct\":-0.11,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":420.0,\"x_m\":467.76,\"y_m\":-166.23,\"lat_deg\":38.161422,\"lon_deg\":-122.452787,\"altitude_m\":6.55,\"grade_pct\":-0.75,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":430.0,\"x_m\":471.34,\"y_m\":-175.55,\"lat_deg\":38.161338,\"lon_deg\":-122.452746,\"altitude_m\":6.47,\"grade_pct\":-0.48,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":440.0,\"x_m\":474.63,\"y_m\":-185.01,\"lat_deg\":38.161253,\"lon_deg\":-122.452708,\"altitude_m\":6.47,\"grade_pct\":0.24,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":450.0,\"x_m\":477.72,\"y_m\":-194.53,\"lat_deg\":38.161168,\"lon_deg\":-122.452673,\"altitude_m\":6.49,\"grade_pct\":0.11,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":460.0,\"x_m\":480.6,\"y_m\":-204.13,\"lat_deg\":38.161081,\"lon_deg\":-122.45264,\"altitude_m\":6.48,\"grade_pct\":-0.33,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":470.0,\"x_m\":483.31,\"y_m\":-213.77,\"lat_deg\":38.160995,\"lon_deg\":-122.452609,\"altitude_m\":6.44,\"grade_pct\":-0.34,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":480.0,\"x_m\":485.88,\"y_m\":-223.46,\"lat_deg\":38.160907,\"lon_deg\":-122.45258,\"altitude_m\":6.42,\"grade_pct\":0.05,\"wot_count\":7,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":490.0,\"x_m\":488.35,\"y_m\":-233.19,\"lat_deg\":38.16082,\"lon_deg\":-122.452551,\"altitude_m\":6.44,\"grade_pct\":0.21,\"wot_count\":10,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":500.0,\"x_m\":490.8,\"y_m\":-242.9,\"lat_deg\":38.160733,\"lon_deg\":-122.452523,\"altitude_m\":6.45,\"grade_pct\":-0.11,\"wot_count\":12,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":510.0,\"x_m\":493.24,\"y_m\":-252.63,\"lat_deg\":38.160645,\"lon_deg\":-122.452495,\"altitude_m\":6.43,\"grade_pct\":-0.26,\"wot_count\":12,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":520.0,\"x_m\":495.67,\"y_m\":-262.37,\"lat_deg\":38.160557,\"lon_deg\":-122.452468,\"altitude_m\":6.41,\"grade_pct\":-0.05,\"wot_count\":14,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":530.0,\"x_m\":498.1,\"y_m\":-272.1,\"lat_deg\":38.16047,\"lon_deg\":-122.45244,\"altitude_m\":6.42,\"grade_pct\":0.23,\"wot_count\":9,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":540.0,\"x_m\":500.56,\"y_m\":-281.83,\"lat_deg\":38.160383,\"lon_deg\":-122.452412,\"altitude_m\":6.47,\"grade_pct\":0.95,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":550.0,\"x_m\":503.14,\"y_m\":-291.54,\"lat_deg\":38.160295,\"lon_deg\":-122.452382,\"altitude_m\":6.62,\"grade_pct\":1.9,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":560.0,\"x_m\":506.07,\"y_m\":-301.17,\"lat_deg\":38.160209,\"lon_deg\":-122.452349,\"altitude_m\":6.83,\"grade_pct\":2.32,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":5},{\"s_m\":570.0,\"x_m\":509.15,\"y_m\":-310.73,\"lat_deg\":38.160123,\"lon_deg\":-122.452313,\"altitude_m\":7.08,\"grade_pct\":2.88,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":580.0,\"x_m\":512.26,\"y_m\":-320.24,\"lat_deg\":38.160037,\"lon_deg\":-122.452278,\"altitude_m\":7.43,\"grade_pct\":4.15,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":590.0,\"x_m\":515.36,\"y_m\":-329.76,\"lat_deg\":38.159951,\"lon_deg\":-122.452242,\"altitude_m\":7.9,\"grade_pct\":5.07,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":600.0,\"x_m\":518.46,\"y_m\":-339.25,\"lat_deg\":38.159866,\"lon_deg\":-122.452207,\"altitude_m\":8.42,\"grade_pct\":5.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":610.0,\"x_m\":521.56,\"y_m\":-348.68,\"lat_deg\":38.159781,\"lon_deg\":-122.452172,\"altitude_m\":8.91,\"grade_pct\":4.74,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":620.0,\"x_m\":524.52,\"y_m\":-358.08,\"lat_deg\":38.159697,\"lon_deg\":-122.452138,\"altitude_m\":9.37,\"grade_pct\":4.45,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":630.0,\"x_m\":527.38,\"y_m\":-367.54,\"lat_deg\":38.159612,\"lon_deg\":-122.452105,\"altitude_m\":9.79,\"grade_pct\":3.88,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":640.0,\"x_m\":530.21,\"y_m\":-377.01,\"lat_deg\":38.159526,\"lon_deg\":-122.452073,\"altitude_m\":10.14,\"grade_pct\":3.24,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":650.0,\"x_m\":532.95,\"y_m\":-386.52,\"lat_deg\":38.159441,\"lon_deg\":-122.452041,\"altitude_m\":10.45,\"grade_pct\":2.72,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":660.0,\"x_m\":535.66,\"y_m\":-396.04,\"lat_deg\":38.159355,\"lon_deg\":-122.45201,\"altitude_m\":10.68,\"grade_pct\":1.84,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":670.0,\"x_m\":538.43,\"y_m\":-405.55,\"lat_deg\":38.15927,\"lon_deg\":-122.451979,\"altitude_m\":10.84,\"grade_pct\":1.9,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":680.0,\"x_m\":541.33,\"y_m\":-415.02,\"lat_deg\":38.159185,\"lon_deg\":-122.451945,\"altitude_m\":11.09,\"grade_pct\":3.12,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":690.0,\"x_m\":544.3,\"y_m\":-424.46,\"lat_deg\":38.1591,\"lon_deg\":-122.451911,\"altitude_m\":11.46,\"grade_pct\":4.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":700.0,\"x_m\":547.0,\"y_m\":-433.98,\"lat_deg\":38.159014,\"lon_deg\":-122.451881,\"altitude_m\":11.86,\"grade_pct\":3.38,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":710.0,\"x_m\":548.13,\"y_m\":-443.75,\"lat_deg\":38.158926,\"lon_deg\":-122.451868,\"altitude_m\":12.07,\"grade_pct\":0.25,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":720.0,\"x_m\":546.22,\"y_m\":-453.46,\"lat_deg\":38.158839,\"lon_deg\":-122.451889,\"altitude_m\":11.88,\"grade_pct\":-3.93,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":730.0,\"x_m\":540.56,\"y_m\":-461.65,\"lat_deg\":38.158765,\"lon_deg\":-122.451954,\"altitude_m\":11.33,\"grade_pct\":-6.27,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":740.0,\"x_m\":532.1,\"y_m\":-466.95,\"lat_deg\":38.158718,\"lon_deg\":-122.452051,\"altitude_m\":10.73,\"grade_pct\":-4.91,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":750.0,\"x_m\":522.27,\"y_m\":-468.55,\"lat_deg\":38.158703,\"lon_deg\":-122.452163,\"altitude_m\":10.39,\"grade_pct\":-2.11,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":760.0,\"x_m\":512.5,\"y_m\":-466.37,\"lat_deg\":38.158723,\"lon_deg\":-122.452275,\"altitude_m\":10.28,\"grade_pct\":-0.39,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":770.0,\"x_m\":503.95,\"y_m\":-460.96,\"lat_deg\":38.158771,\"lon_deg\":-122.452373,\"altitude_m\":10.28,\"grade_pct\":0.26,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":780.0,\"x_m\":496.6,\"y_m\":-453.99,\"lat_deg\":38.158834,\"lon_deg\":-122.452457,\"altitude_m\":10.31,\"grade_pct\":0.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":790.0,\"x_m\":490.37,\"y_m\":-446.07,\"lat_deg\":38.158905,\"lon_deg\":-122.452528,\"altitude_m\":10.36,\"grade_pct\":0.46,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":800.0,\"x_m\":484.92,\"y_m\":-437.58,\"lat_deg\":38.158982,\"lon_deg\":-122.452591,\"altitude_m\":10.39,\"grade_pct\":0.09,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":810.0,\"x_m\":480.19,\"y_m\":-428.73,\"lat_deg\":38.159061,\"lon_deg\":-122.452645,\"altitude_m\":10.36,\"grade_pct\":-0.92,\"wot_count\":11,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":820.0,\"x_m\":476.33,\"y_m\":-419.43,\"lat_deg\":38.159145,\"lon_deg\":-122.452689,\"altitude_m\":10.21,\"grade_pct\":-1.75,\"wot_count\":10,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":830.0,\"x_m\":473.06,\"y_m\":-409.91,\"lat_deg\":38.159231,\"lon_deg\":-122.452726,\"altitude_m\":10.03,\"grade_pct\":-1.7,\"wot_count\":11,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":840.0,\"x_m\":470.07,\"y_m\":-400.31,\"lat_deg\":38.159317,\"lon_deg\":-122.45276,\"altitude_m\":9.9,\"grade_pct\":-0.74,\"wot_count\":13,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":850.0,\"x_m\":467.22,\"y_m\":-390.66,\"lat_deg\":38.159404,\"lon_deg\":-122.452793,\"altitude_m\":9.87,\"grade_pct\":-0.06,\"wot_count\":16,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":860.0,\"x_m\":464.44,\"y_m\":-380.99,\"lat_deg\":38.159491,\"lon_deg\":-122.452825,\"altitude_m\":9.87,\"grade_pct\":-0.1,\"wot_count\":15,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":870.0,\"x_m\":461.66,\"y_m\":-371.3,\"lat_deg\":38.159578,\"lon_deg\":-122.452857,\"altitude_m\":9.85,\"grade_pct\":-0.26,\"wot_count\":15,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":880.0,\"x_m\":458.84,\"y_m\":-361.65,\"lat_deg\":38.159665,\"lon_deg\":-122.452889,\"altitude_m\":9.82,\"grade_pct\":-0.29,\"wot_count\":14,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":890.0,\"x_m\":455.96,\"y_m\":-352.02,\"lat_deg\":38.159751,\"lon_deg\":-122.452922,\"altitude_m\":9.79,\"grade_pct\":-0.27,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":900.0,\"x_m\":453.0,\"y_m\":-342.41,\"lat_deg\":38.159838,\"lon_deg\":-122.452956,\"altitude_m\":9.77,\"grade_pct\":-0.1,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":910.0,\"x_m\":449.98,\"y_m\":-332.82,\"lat_deg\":38.159924,\"lon_deg\":-122.45299,\"altitude_m\":9.77,\"grade_pct\":0.08,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":920.0,\"x_m\":446.92,\"y_m\":-323.27,\"lat_deg\":38.16001,\"lon_deg\":-122.453025,\"altitude_m\":9.78,\"grade_pct\":-0.08,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":930.0,\"x_m\":443.79,\"y_m\":-313.73,\"lat_deg\":38.160096,\"lon_deg\":-122.453061,\"altitude_m\":9.76,\"grade_pct\":-0.2,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":940.0,\"x_m\":440.54,\"y_m\":-304.23,\"lat_deg\":38.160181,\"lon_deg\":-122.453098,\"altitude_m\":9.75,\"grade_pct\":0.15,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":950.0,\"x_m\":437.02,\"y_m\":-294.81,\"lat_deg\":38.160266,\"lon_deg\":-122.453139,\"altitude_m\":9.78,\"grade_pct\":0.13,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":960.0,\"x_m\":433.11,\"y_m\":-285.55,\"lat_deg\":38.160349,\"lon_deg\":-122.453183,\"altitude_m\":9.76,\"grade_pct\":-0.51,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":970.0,\"x_m\":428.76,\"y_m\":-276.5,\"lat_deg\":38.16043,\"lon_deg\":-122.453233,\"altitude_m\":9.7,\"grade_pct\":-0.47,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":980.0,\"x_m\":423.94,\"y_m\":-267.71,\"lat_deg\":38.160509,\"lon_deg\":-122.453288,\"altitude_m\":9.68,\"grade_pct\":-0.01,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":990.0,\"x_m\":418.67,\"y_m\":-259.16,\"lat_deg\":38.160586,\"lon_deg\":-122.453348,\"altitude_m\":9.68,\"grade_pct\":0.01,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1000.0,\"x_m\":413.04,\"y_m\":-250.87,\"lat_deg\":38.160661,\"lon_deg\":-122.453413,\"altitude_m\":9.68,\"grade_pct\":0.03,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1010.0,\"x_m\":407.04,\"y_m\":-242.82,\"lat_deg\":38.160733,\"lon_deg\":-122.453481,\"altitude_m\":9.7,\"grade_pct\":0.57,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1020.0,\"x_m\":400.73,\"y_m\":-235.04,\"lat_deg\":38.160803,\"lon_deg\":-122.453554,\"altitude_m\":9.78,\"grade_pct\":0.85,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1030.0,\"x_m\":394.1,\"y_m\":-227.51,\"lat_deg\":38.160871,\"lon_deg\":-122.453629,\"altitude_m\":9.86,\"grade_pct\":0.63,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1040.0,\"x_m\":387.13,\"y_m\":-220.29,\"lat_deg\":38.160936,\"lon_deg\":-122.453709,\"altitude_m\":9.93,\"grade_pct\":0.96,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1050.0,\"x_m\":379.9,\"y_m\":-213.34,\"lat_deg\":38.160998,\"lon_deg\":-122.453792,\"altitude_m\":10.04,\"grade_pct\":1.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1060.0,\"x_m\":372.5,\"y_m\":-206.59,\"lat_deg\":38.161059,\"lon_deg\":-122.453876,\"altitude_m\":10.13,\"grade_pct\":0.58,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1070.0,\"x_m\":364.98,\"y_m\":-199.94,\"lat_deg\":38.161119,\"lon_deg\":-122.453962,\"altitude_m\":10.19,\"grade_pct\":1.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1080.0,\"x_m\":357.4,\"y_m\":-193.38,\"lat_deg\":38.161178,\"lon_deg\":-122.454049,\"altitude_m\":10.35,\"grade_pct\":1.86,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1090.0,\"x_m\":349.74,\"y_m\":-186.92,\"lat_deg\":38.161236,\"lon_deg\":-122.454137,\"altitude_m\":10.52,\"grade_pct\":1.1,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1100.0,\"x_m\":342.02,\"y_m\":-180.53,\"lat_deg\":38.161294,\"lon_deg\":-122.454225,\"altitude_m\":10.56,\"grade_pct\":-0.05,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1110.0,\"x_m\":334.25,\"y_m\":-174.19,\"lat_deg\":38.161351,\"lon_deg\":-122.454314,\"altitude_m\":10.53,\"grade_pct\":-0.51,\"wot_count\":10,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1120.0,\"x_m\":326.47,\"y_m\":-167.87,\"lat_deg\":38.161407,\"lon_deg\":-122.454403,\"altitude_m\":10.48,\"grade_pct\":-0.05,\"wot_count\":12,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1130.0,\"x_m\":318.67,\"y_m\":-161.57,\"lat_deg\":38.161464,\"lon_deg\":-122.454492,\"altitude_m\":10.55,\"grade_pct\":1.53,\"wot_count\":9,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1140.0,\"x_m\":310.86,\"y_m\":-155.32,\"lat_deg\":38.16152,\"lon_deg\":-122.454582,\"altitude_m\":10.77,\"grade_pct\":2.39,\"wot_count\":7,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1150.0,\"x_m\":302.99,\"y_m\":-149.11,\"lat_deg\":38.161576,\"lon_deg\":-122.454672,\"altitude_m\":10.96,\"grade_pct\":0.99,\"wot_count\":1,\"is_wot_zone\":false,\"dominant_gear\":4},{\"s_m\":1160.0,\"x_m\":295.03,\"y_m\":-143.02,\"lat_deg\":38.161631,\"lon_deg\":-122.454763,\"altitude_m\":10.97,\"grade_pct\":-0.62,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1170.0,\"x_m\":286.98,\"y_m\":-137.07,\"lat_deg\":38.161684,\"lon_deg\":-122.454855,\"altitude_m\":10.88,\"grade_pct\":-0.8,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1180.0,\"x_m\":278.83,\"y_m\":-131.26,\"lat_deg\":38.161737,\"lon_deg\":-122.454948,\"altitude_m\":10.81,\"grade_pct\":-0.65,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1190.0,\"x_m\":270.52,\"y_m\":-125.65,\"lat_deg\":38.161787,\"lon_deg\":-122.455043,\"altitude_m\":10.76,\"grade_pct\":-0.26,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1200.0,\"x_m\":262.06,\"y_m\":-120.29,\"lat_deg\":38.161835,\"lon_deg\":-122.45514,\"altitude_m\":10.79,\"grade_pct\":1.02,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1210.0,\"x_m\":253.43,\"y_m\":-115.24,\"lat_deg\":38.161881,\"lon_deg\":-122.455238,\"altitude_m\":10.94,\"grade_pct\":1.45,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1220.0,\"x_m\":244.64,\"y_m\":-110.5,\"lat_deg\":38.161923,\"lon_deg\":-122.455339,\"altitude_m\":11.03,\"grade_pct\":0.12,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1230.0,\"x_m\":235.69,\"y_m\":-106.06,\"lat_deg\":38.161963,\"lon_deg\":-122.455441,\"altitude_m\":10.97,\"grade_pct\":-0.88,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1240.0,\"x_m\":226.58,\"y_m\":-101.92,\"lat_deg\":38.162,\"lon_deg\":-122.455546,\"altitude_m\":10.87,\"grade_pct\":-0.93,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1250.0,\"x_m\":217.33,\"y_m\":-98.12,\"lat_deg\":38.162035,\"lon_deg\":-122.455651,\"altitude_m\":10.8,\"grade_pct\":-0.3,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1260.0,\"x_m\":207.95,\"y_m\":-94.65,\"lat_deg\":38.162066,\"lon_deg\":-122.455759,\"altitude_m\":10.83,\"grade_pct\":0.72,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1270.0,\"x_m\":198.43,\"y_m\":-91.59,\"lat_deg\":38.162093,\"lon_deg\":-122.455868,\"altitude_m\":10.93,\"grade_pct\":1.02,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1280.0,\"x_m\":188.79,\"y_m\":-88.93,\"lat_deg\":38.162117,\"lon_deg\":-122.455978,\"altitude_m\":11.02,\"grade_pct\":0.77,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1290.0,\"x_m\":179.06,\"y_m\":-86.66,\"lat_deg\":38.162138,\"lon_deg\":-122.456089,\"altitude_m\":11.09,\"grade_pct\":0.83,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1300.0,\"x_m\":169.22,\"y_m\":-84.81,\"lat_deg\":38.162154,\"lon_deg\":-122.456202,\"altitude_m\":11.2,\"grade_pct\":1.52,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1310.0,\"x_m\":159.3,\"y_m\":-83.44,\"lat_deg\":38.162167,\"lon_deg\":-122.456315,\"altitude_m\":11.42,\"grade_pct\":2.99,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1320.0,\"x_m\":149.31,\"y_m\":-82.56,\"lat_deg\":38.162175,\"lon_deg\":-122.456429,\"altitude_m\":11.79,\"grade_pct\":4.42,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1330.0,\"x_m\":139.3,\"y_m\":-82.2,\"lat_deg\":38.162178,\"lon_deg\":-122.456544,\"altitude_m\":12.28,\"grade_pct\":5.34,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1340.0,\"x_m\":129.29,\"y_m\":-82.35,\"lat_deg\":38.162176,\"lon_deg\":-122.456658,\"altitude_m\":12.85,\"grade_pct\":5.81,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1350.0,\"x_m\":119.26,\"y_m\":-82.96,\"lat_deg\":38.162171,\"lon_deg\":-122.456773,\"altitude_m\":13.41,\"grade_pct\":4.96,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1360.0,\"x_m\":109.26,\"y_m\":-84.02,\"lat_deg\":38.162161,\"lon_deg\":-122.456887,\"altitude_m\":13.83,\"grade_pct\":3.57,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1370.0,\"x_m\":99.32,\"y_m\":-85.49,\"lat_deg\":38.162148,\"lon_deg\":-122.457001,\"altitude_m\":14.17,\"grade_pct\":3.88,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1380.0,\"x_m\":89.46,\"y_m\":-87.46,\"lat_deg\":38.162131,\"lon_deg\":-122.457114,\"altitude_m\":14.64,\"grade_pct\":5.55,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1390.0,\"x_m\":79.69,\"y_m\":-89.8,\"lat_deg\":38.162109,\"lon_deg\":-122.457226,\"altitude_m\":15.28,\"grade_pct\":7.06,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1400.0,\"x_m\":70.11,\"y_m\":-92.73,\"lat_deg\":38.162083,\"lon_deg\":-122.457335,\"altitude_m\":16.04,\"grade_pct\":8.13,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1410.0,\"x_m\":60.75,\"y_m\":-96.25,\"lat_deg\":38.162051,\"lon_deg\":-122.457442,\"altitude_m\":16.92,\"grade_pct\":9.65,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1420.0,\"x_m\":51.68,\"y_m\":-100.52,\"lat_deg\":38.162013,\"lon_deg\":-122.457546,\"altitude_m\":17.98,\"grade_pct\":11.6,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1430.0,\"x_m\":42.99,\"y_m\":-105.5,\"lat_deg\":38.161968,\"lon_deg\":-122.457645,\"altitude_m\":19.21,\"grade_pct\":12.57,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1440.0,\"x_m\":34.56,\"y_m\":-110.99,\"lat_deg\":38.161919,\"lon_deg\":-122.457742,\"altitude_m\":20.47,\"grade_pct\":12.53,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1450.0,\"x_m\":26.52,\"y_m\":-116.84,\"lat_deg\":38.161866,\"lon_deg\":-122.457834,\"altitude_m\":21.72,\"grade_pct\":12.65,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1460.0,\"x_m\":18.9,\"y_m\":-123.33,\"lat_deg\":38.161808,\"lon_deg\":-122.457921,\"altitude_m\":23.02,\"grade_pct\":13.59,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1470.0,\"x_m\":11.79,\"y_m\":-130.45,\"lat_deg\":38.161744,\"lon_deg\":-122.458002,\"altitude_m\":24.46,\"grade_pct\":15.31,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1480.0,\"x_m\":5.21,\"y_m\":-138.15,\"lat_deg\":38.161675,\"lon_deg\":-122.458078,\"altitude_m\":26.08,\"grade_pct\":16.93,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1490.0,\"x_m\":-0.94,\"y_m\":-146.18,\"lat_deg\":38.161602,\"lon_deg\":-122.458148,\"altitude_m\":27.81,\"grade_pct\":17.41,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1500.0,\"x_m\":-6.84,\"y_m\":-154.36,\"lat_deg\":38.161529,\"lon_deg\":-122.458215,\"altitude_m\":29.53,\"grade_pct\":16.89,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1510.0,\"x_m\":-12.53,\"y_m\":-162.6,\"lat_deg\":38.161455,\"lon_deg\":-122.45828,\"altitude_m\":31.18,\"grade_pct\":16.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1520.0,\"x_m\":-18.15,\"y_m\":-170.83,\"lat_deg\":38.161381,\"lon_deg\":-122.458345,\"altitude_m\":32.75,\"grade_pct\":15.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1530.0,\"x_m\":-23.88,\"y_m\":-178.96,\"lat_deg\":38.161308,\"lon_deg\":-122.45841,\"altitude_m\":34.27,\"grade_pct\":15.1,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1540.0,\"x_m\":-30.28,\"y_m\":-186.57,\"lat_deg\":38.161239,\"lon_deg\":-122.458483,\"altitude_m\":35.78,\"grade_pct\":15.15,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1550.0,\"x_m\":-37.67,\"y_m\":-193.21,\"lat_deg\":38.161179,\"lon_deg\":-122.458568,\"altitude_m\":37.29,\"grade_pct\":14.78,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1560.0,\"x_m\":-46.01,\"y_m\":-198.57,\"lat_deg\":38.161131,\"lon_deg\":-122.458663,\"altitude_m\":38.72,\"grade_pct\":13.56,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1570.0,\"x_m\":-55.03,\"y_m\":-202.51,\"lat_deg\":38.161096,\"lon_deg\":-122.458767,\"altitude_m\":39.98,\"grade_pct\":11.65,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1580.0,\"x_m\":-64.59,\"y_m\":-204.87,\"lat_deg\":38.161075,\"lon_deg\":-122.458876,\"altitude_m\":41.04,\"grade_pct\":9.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1590.0,\"x_m\":-74.41,\"y_m\":-205.62,\"lat_deg\":38.161068,\"lon_deg\":-122.458988,\"altitude_m\":41.85,\"grade_pct\":6.92,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1600.0,\"x_m\":-84.16,\"y_m\":-205.0,\"lat_deg\":38.161073,\"lon_deg\":-122.4591,\"altitude_m\":42.43,\"grade_pct\":4.86,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1610.0,\"x_m\":-93.81,\"y_m\":-202.94,\"lat_deg\":38.161092,\"lon_deg\":-122.45921,\"altitude_m\":42.85,\"grade_pct\":3.88,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1620.0,\"x_m\":-103.2,\"y_m\":-199.8,\"lat_deg\":38.16112,\"lon_deg\":-122.459318,\"altitude_m\":43.23,\"grade_pct\":3.84,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1630.0,\"x_m\":-112.23,\"y_m\":-195.6,\"lat_deg\":38.161158,\"lon_deg\":-122.459421,\"altitude_m\":43.62,\"grade_pct\":3.87,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1640.0,\"x_m\":-120.86,\"y_m\":-190.59,\"lat_deg\":38.161203,\"lon_deg\":-122.45952,\"altitude_m\":44.0,\"grade_pct\":3.62,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1650.0,\"x_m\":-129.0,\"y_m\":-184.8,\"lat_deg\":38.161255,\"lon_deg\":-122.459613,\"altitude_m\":44.35,\"grade_pct\":3.42,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1660.0,\"x_m\":-136.61,\"y_m\":-178.39,\"lat_deg\":38.161313,\"lon_deg\":-122.4597,\"altitude_m\":44.68,\"grade_pct\":3.37,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1670.0,\"x_m\":-143.78,\"y_m\":-171.41,\"lat_deg\":38.161376,\"lon_deg\":-122.459782,\"altitude_m\":45.01,\"grade_pct\":3.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1680.0,\"x_m\":-150.65,\"y_m\":-164.15,\"lat_deg\":38.161441,\"lon_deg\":-122.45986,\"altitude_m\":45.29,\"grade_pct\":2.43,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":1690.0,\"x_m\":-157.32,\"y_m\":-156.74,\"lat_deg\":38.161507,\"lon_deg\":-122.459937,\"altitude_m\":45.5,\"grade_pct\":1.69,\"wot_count\":1,\"is_wot_zone\":false,\"dominant_gear\":3},{\"s_m\":1700.0,\"x_m\":-163.83,\"y_m\":-149.18,\"lat_deg\":38.161575,\"lon_deg\":-122.460011,\"altitude_m\":45.63,\"grade_pct\":0.97,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":1710.0,\"x_m\":-170.23,\"y_m\":-141.54,\"lat_deg\":38.161644,\"lon_deg\":-122.460084,\"altitude_m\":45.69,\"grade_pct\":0.14,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1720.0,\"x_m\":-176.49,\"y_m\":-133.81,\"lat_deg\":38.161714,\"lon_deg\":-122.460156,\"altitude_m\":45.66,\"grade_pct\":-0.61,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1730.0,\"x_m\":-182.64,\"y_m\":-126.01,\"lat_deg\":38.161784,\"lon_deg\":-122.460226,\"altitude_m\":45.57,\"grade_pct\":-1.15,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1740.0,\"x_m\":-188.69,\"y_m\":-118.1,\"lat_deg\":38.161855,\"lon_deg\":-122.460295,\"altitude_m\":45.43,\"grade_pct\":-1.6,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":1750.0,\"x_m\":-194.51,\"y_m\":-109.99,\"lat_deg\":38.161928,\"lon_deg\":-122.460362,\"altitude_m\":45.25,\"grade_pct\":-1.99,\"wot_count\":1,\"is_wot_zone\":false,\"dominant_gear\":4},{\"s_m\":1760.0,\"x_m\":-200.12,\"y_m\":-101.71,\"lat_deg\":38.162002,\"lon_deg\":-122.460426,\"altitude_m\":45.04,\"grade_pct\":-2.32,\"wot_count\":1,\"is_wot_zone\":false,\"dominant_gear\":4},{\"s_m\":1770.0,\"x_m\":-205.6,\"y_m\":-93.38,\"lat_deg\":38.162077,\"lon_deg\":-122.460489,\"altitude_m\":44.79,\"grade_pct\":-2.69,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1780.0,\"x_m\":-211.14,\"y_m\":-85.05,\"lat_deg\":38.162152,\"lon_deg\":-122.460552,\"altitude_m\":44.5,\"grade_pct\":-3.15,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1790.0,\"x_m\":-216.79,\"y_m\":-76.85,\"lat_deg\":38.162226,\"lon_deg\":-122.460617,\"altitude_m\":44.16,\"grade_pct\":-3.43,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1800.0,\"x_m\":-222.71,\"y_m\":-68.86,\"lat_deg\":38.162298,\"lon_deg\":-122.460684,\"altitude_m\":43.82,\"grade_pct\":-3.23,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1810.0,\"x_m\":-229.14,\"y_m\":-61.36,\"lat_deg\":38.162365,\"lon_deg\":-122.460758,\"altitude_m\":43.53,\"grade_pct\":-2.38,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1820.0,\"x_m\":-236.27,\"y_m\":-54.48,\"lat_deg\":38.162427,\"lon_deg\":-122.46084,\"altitude_m\":43.37,\"grade_pct\":-0.62,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1830.0,\"x_m\":-244.0,\"y_m\":-48.28,\"lat_deg\":38.162483,\"lon_deg\":-122.460928,\"altitude_m\":43.43,\"grade_pct\":2.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1840.0,\"x_m\":-252.39,\"y_m\":-42.83,\"lat_deg\":38.162532,\"lon_deg\":-122.461024,\"altitude_m\":43.8,\"grade_pct\":5.19,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1850.0,\"x_m\":-261.32,\"y_m\":-38.42,\"lat_deg\":38.162572,\"lon_deg\":-122.461126,\"altitude_m\":44.46,\"grade_pct\":7.9,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1860.0,\"x_m\":-270.78,\"y_m\":-35.17,\"lat_deg\":38.162601,\"lon_deg\":-122.461234,\"altitude_m\":45.35,\"grade_pct\":9.65,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1870.0,\"x_m\":-280.52,\"y_m\":-33.0,\"lat_deg\":38.16262,\"lon_deg\":-122.461346,\"altitude_m\":46.37,\"grade_pct\":10.39,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1880.0,\"x_m\":-290.49,\"y_m\":-32.08,\"lat_deg\":38.162628,\"lon_deg\":-122.46146,\"altitude_m\":47.42,\"grade_pct\":10.55,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1890.0,\"x_m\":-300.58,\"y_m\":-31.98,\"lat_deg\":38.162629,\"lon_deg\":-122.461575,\"altitude_m\":48.48,\"grade_pct\":10.67,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1900.0,\"x_m\":-310.69,\"y_m\":-32.08,\"lat_deg\":38.162628,\"lon_deg\":-122.461691,\"altitude_m\":49.56,\"grade_pct\":11.01,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1910.0,\"x_m\":-320.82,\"y_m\":-31.69,\"lat_deg\":38.162632,\"lon_deg\":-122.461807,\"altitude_m\":50.68,\"grade_pct\":11.31,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1920.0,\"x_m\":-330.85,\"y_m\":-30.56,\"lat_deg\":38.162642,\"lon_deg\":-122.461921,\"altitude_m\":51.81,\"grade_pct\":11.16,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1930.0,\"x_m\":-340.66,\"y_m\":-28.46,\"lat_deg\":38.162661,\"lon_deg\":-122.462034,\"altitude_m\":52.89,\"grade_pct\":10.37,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1940.0,\"x_m\":-350.16,\"y_m\":-25.4,\"lat_deg\":38.162689,\"lon_deg\":-122.462142,\"altitude_m\":53.86,\"grade_pct\":8.9,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1950.0,\"x_m\":-359.24,\"y_m\":-21.32,\"lat_deg\":38.162725,\"lon_deg\":-122.462246,\"altitude_m\":54.66,\"grade_pct\":6.9,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1960.0,\"x_m\":-367.8,\"y_m\":-16.23,\"lat_deg\":38.162771,\"lon_deg\":-122.462344,\"altitude_m\":55.24,\"grade_pct\":4.76,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1970.0,\"x_m\":-375.58,\"y_m\":-10.02,\"lat_deg\":38.162827,\"lon_deg\":-122.462433,\"altitude_m\":55.62,\"grade_pct\":2.81,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1980.0,\"x_m\":-382.75,\"y_m\":-3.04,\"lat_deg\":38.16289,\"lon_deg\":-122.462515,\"altitude_m\":55.8,\"grade_pct\":0.86,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":1990.0,\"x_m\":-389.54,\"y_m\":4.33,\"lat_deg\":38.162956,\"lon_deg\":-122.462593,\"altitude_m\":55.77,\"grade_pct\":-1.6,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2000.0,\"x_m\":-395.93,\"y_m\":11.97,\"lat_deg\":38.163025,\"lon_deg\":-122.462666,\"altitude_m\":55.47,\"grade_pct\":-4.69,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2010.0,\"x_m\":-401.88,\"y_m\":19.91,\"lat_deg\":38.163096,\"lon_deg\":-122.462734,\"altitude_m\":54.84,\"grade_pct\":-7.8,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2020.0,\"x_m\":-407.27,\"y_m\":28.12,\"lat_deg\":38.16317,\"lon_deg\":-122.462796,\"altitude_m\":53.93,\"grade_pct\":-10.11,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2030.0,\"x_m\":-412.55,\"y_m\":36.27,\"lat_deg\":38.163243,\"lon_deg\":-122.462856,\"altitude_m\":52.84,\"grade_pct\":-11.32,\"wot_count\":5,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2040.0,\"x_m\":-417.82,\"y_m\":44.44,\"lat_deg\":38.163317,\"lon_deg\":-122.462916,\"altitude_m\":51.69,\"grade_pct\":-11.4,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2050.0,\"x_m\":-423.21,\"y_m\":52.7,\"lat_deg\":38.163391,\"lon_deg\":-122.462978,\"altitude_m\":50.59,\"grade_pct\":-10.48,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2060.0,\"x_m\":-428.69,\"y_m\":60.95,\"lat_deg\":38.163465,\"lon_deg\":-122.46304,\"altitude_m\":49.61,\"grade_pct\":-8.87,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2070.0,\"x_m\":-434.21,\"y_m\":69.19,\"lat_deg\":38.163539,\"lon_deg\":-122.463104,\"altitude_m\":48.81,\"grade_pct\":-7.28,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2080.0,\"x_m\":-439.62,\"y_m\":77.36,\"lat_deg\":38.163613,\"lon_deg\":-122.463165,\"altitude_m\":48.14,\"grade_pct\":-6.41,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2090.0,\"x_m\":-444.91,\"y_m\":85.54,\"lat_deg\":38.163686,\"lon_deg\":-122.463226,\"altitude_m\":47.51,\"grade_pct\":-6.22,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2100.0,\"x_m\":-450.12,\"y_m\":93.8,\"lat_deg\":38.163761,\"lon_deg\":-122.463286,\"altitude_m\":46.89,\"grade_pct\":-6.33,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2110.0,\"x_m\":-454.7,\"y_m\":102.51,\"lat_deg\":38.163839,\"lon_deg\":-122.463338,\"altitude_m\":46.24,\"grade_pct\":-6.63,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2120.0,\"x_m\":-457.49,\"y_m\":112.09,\"lat_deg\":38.163925,\"lon_deg\":-122.46337,\"altitude_m\":45.56,\"grade_pct\":-7.19,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2130.0,\"x_m\":-458.24,\"y_m\":122.0,\"lat_deg\":38.164014,\"lon_deg\":-122.463378,\"altitude_m\":44.8,\"grade_pct\":-8.11,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2140.0,\"x_m\":-456.57,\"y_m\":131.85,\"lat_deg\":38.164103,\"lon_deg\":-122.463359,\"altitude_m\":43.92,\"grade_pct\":-9.39,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2150.0,\"x_m\":-452.78,\"y_m\":141.09,\"lat_deg\":38.164186,\"lon_deg\":-122.463316,\"altitude_m\":42.92,\"grade_pct\":-10.68,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2160.0,\"x_m\":-447.16,\"y_m\":149.34,\"lat_deg\":38.16426,\"lon_deg\":-122.463252,\"altitude_m\":41.8,\"grade_pct\":-11.59,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2170.0,\"x_m\":-439.88,\"y_m\":156.22,\"lat_deg\":38.164322,\"lon_deg\":-122.463168,\"altitude_m\":40.61,\"grade_pct\":-12.18,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2180.0,\"x_m\":-431.41,\"y_m\":161.73,\"lat_deg\":38.164372,\"lon_deg\":-122.463072,\"altitude_m\":39.37,\"grade_pct\":-12.51,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2190.0,\"x_m\":-422.3,\"y_m\":166.1,\"lat_deg\":38.164411,\"lon_deg\":-122.462967,\"altitude_m\":38.11,\"grade_pct\":-12.66,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2200.0,\"x_m\":-412.75,\"y_m\":169.37,\"lat_deg\":38.16444,\"lon_deg\":-122.462858,\"altitude_m\":36.84,\"grade_pct\":-12.67,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2210.0,\"x_m\":-402.98,\"y_m\":171.76,\"lat_deg\":38.164462,\"lon_deg\":-122.462746,\"altitude_m\":35.59,\"grade_pct\":-12.04,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":2220.0,\"x_m\":-393.2,\"y_m\":173.89,\"lat_deg\":38.164481,\"lon_deg\":-122.462635,\"altitude_m\":34.46,\"grade_pct\":-10.49,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":2230.0,\"x_m\":-383.31,\"y_m\":175.47,\"lat_deg\":38.164495,\"lon_deg\":-122.462521,\"altitude_m\":33.51,\"grade_pct\":-8.39,\"wot_count\":7,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":2240.0,\"x_m\":-373.32,\"y_m\":176.63,\"lat_deg\":38.164506,\"lon_deg\":-122.462407,\"altitude_m\":32.77,\"grade_pct\":-6.5,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2250.0,\"x_m\":-363.34,\"y_m\":177.56,\"lat_deg\":38.164514,\"lon_deg\":-122.462293,\"altitude_m\":32.19,\"grade_pct\":-5.42,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2260.0,\"x_m\":-353.34,\"y_m\":178.29,\"lat_deg\":38.16452,\"lon_deg\":-122.462179,\"altitude_m\":31.67,\"grade_pct\":-5.04,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2270.0,\"x_m\":-343.36,\"y_m\":178.79,\"lat_deg\":38.164525,\"lon_deg\":-122.462064,\"altitude_m\":31.18,\"grade_pct\":-4.72,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2280.0,\"x_m\":-333.35,\"y_m\":179.05,\"lat_deg\":38.164527,\"lon_deg\":-122.46195,\"altitude_m\":30.73,\"grade_pct\":-4.27,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2290.0,\"x_m\":-323.34,\"y_m\":179.05,\"lat_deg\":38.164527,\"lon_deg\":-122.461836,\"altitude_m\":30.32,\"grade_pct\":-4.0,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2300.0,\"x_m\":-313.34,\"y_m\":178.55,\"lat_deg\":38.164523,\"lon_deg\":-122.461721,\"altitude_m\":29.92,\"grade_pct\":-4.06,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2310.0,\"x_m\":-303.38,\"y_m\":177.45,\"lat_deg\":38.164513,\"lon_deg\":-122.461607,\"altitude_m\":29.51,\"grade_pct\":-4.25,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2320.0,\"x_m\":-293.54,\"y_m\":175.56,\"lat_deg\":38.164496,\"lon_deg\":-122.461495,\"altitude_m\":29.07,\"grade_pct\":-4.46,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2330.0,\"x_m\":-283.87,\"y_m\":173.01,\"lat_deg\":38.164473,\"lon_deg\":-122.461384,\"altitude_m\":28.62,\"grade_pct\":-4.6,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2340.0,\"x_m\":-274.38,\"y_m\":169.78,\"lat_deg\":38.164444,\"lon_deg\":-122.461276,\"altitude_m\":28.16,\"grade_pct\":-4.52,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2350.0,\"x_m\":-265.15,\"y_m\":165.91,\"lat_deg\":38.164409,\"lon_deg\":-122.46117,\"altitude_m\":27.72,\"grade_pct\":-4.07,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2360.0,\"x_m\":-256.23,\"y_m\":161.41,\"lat_deg\":38.164369,\"lon_deg\":-122.461068,\"altitude_m\":27.36,\"grade_pct\":-3.2,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2370.0,\"x_m\":-247.68,\"y_m\":156.23,\"lat_deg\":38.164322,\"lon_deg\":-122.46097,\"altitude_m\":27.09,\"grade_pct\":-2.11,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2380.0,\"x_m\":-239.5,\"y_m\":150.47,\"lat_deg\":38.16427,\"lon_deg\":-122.460877,\"altitude_m\":26.93,\"grade_pct\":-1.01,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2390.0,\"x_m\":-231.76,\"y_m\":144.14,\"lat_deg\":38.164213,\"lon_deg\":-122.460788,\"altitude_m\":26.89,\"grade_pct\":0.1,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2400.0,\"x_m\":-224.49,\"y_m\":137.28,\"lat_deg\":38.164152,\"lon_deg\":-122.460705,\"altitude_m\":26.96,\"grade_pct\":1.29,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2410.0,\"x_m\":-217.73,\"y_m\":129.95,\"lat_deg\":38.164086,\"lon_deg\":-122.460628,\"altitude_m\":27.14,\"grade_pct\":2.39,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2420.0,\"x_m\":-211.47,\"y_m\":122.2,\"lat_deg\":38.164016,\"lon_deg\":-122.460556,\"altitude_m\":27.43,\"grade_pct\":3.34,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2430.0,\"x_m\":-205.77,\"y_m\":114.03,\"lat_deg\":38.163943,\"lon_deg\":-122.460491,\"altitude_m\":27.81,\"grade_pct\":4.43,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2440.0,\"x_m\":-200.54,\"y_m\":105.54,\"lat_deg\":38.163866,\"lon_deg\":-122.460431,\"altitude_m\":28.32,\"grade_pct\":5.62,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2450.0,\"x_m\":-195.67,\"y_m\":96.82,\"lat_deg\":38.163788,\"lon_deg\":-122.460375,\"altitude_m\":28.93,\"grade_pct\":6.39,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2460.0,\"x_m\":-191.02,\"y_m\":87.96,\"lat_deg\":38.163708,\"lon_deg\":-122.460322,\"altitude_m\":29.58,\"grade_pct\":6.57,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2470.0,\"x_m\":-186.41,\"y_m\":79.07,\"lat_deg\":38.163628,\"lon_deg\":-122.460269,\"altitude_m\":30.23,\"grade_pct\":6.15,\"wot_count\":1,\"is_wot_zone\":false,\"dominant_gear\":4},{\"s_m\":2480.0,\"x_m\":-181.72,\"y_m\":70.22,\"lat_deg\":38.163549,\"lon_deg\":-122.460216,\"altitude_m\":30.8,\"grade_pct\":5.24,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2490.0,\"x_m\":-176.85,\"y_m\":61.47,\"lat_deg\":38.16347,\"lon_deg\":-122.46016,\"altitude_m\":31.27,\"grade_pct\":3.96,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2500.0,\"x_m\":-171.76,\"y_m\":52.83,\"lat_deg\":38.163392,\"lon_deg\":-122.460102,\"altitude_m\":31.58,\"grade_pct\":2.28,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2510.0,\"x_m\":-166.53,\"y_m\":44.31,\"lat_deg\":38.163316,\"lon_deg\":-122.460042,\"altitude_m\":31.72,\"grade_pct\":0.54,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2520.0,\"x_m\":-161.1,\"y_m\":35.93,\"lat_deg\":38.16324,\"lon_deg\":-122.45998,\"altitude_m\":31.7,\"grade_pct\":-0.96,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2530.0,\"x_m\":-155.49,\"y_m\":27.74,\"lat_deg\":38.163167,\"lon_deg\":-122.459916,\"altitude_m\":31.53,\"grade_pct\":-2.3,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2540.0,\"x_m\":-149.68,\"y_m\":19.69,\"lat_deg\":38.163094,\"lon_deg\":-122.459849,\"altitude_m\":31.24,\"grade_pct\":-3.63,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2550.0,\"x_m\":-143.65,\"y_m\":11.81,\"lat_deg\":38.163023,\"lon_deg\":-122.45978,\"altitude_m\":30.8,\"grade_pct\":-5.03,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2560.0,\"x_m\":-137.32,\"y_m\":4.16,\"lat_deg\":38.162954,\"lon_deg\":-122.459708,\"altitude_m\":30.23,\"grade_pct\":-6.55,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2570.0,\"x_m\":-130.52,\"y_m\":-3.16,\"lat_deg\":38.162889,\"lon_deg\":-122.45963,\"altitude_m\":29.49,\"grade_pct\":-8.01,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2580.0,\"x_m\":-123.11,\"y_m\":-9.89,\"lat_deg\":38.162828,\"lon_deg\":-122.459545,\"altitude_m\":28.64,\"grade_pct\":-8.83,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2590.0,\"x_m\":-115.09,\"y_m\":-15.88,\"lat_deg\":38.162774,\"lon_deg\":-122.459454,\"altitude_m\":27.75,\"grade_pct\":-8.84,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2600.0,\"x_m\":-106.44,\"y_m\":-20.92,\"lat_deg\":38.162729,\"lon_deg\":-122.459355,\"altitude_m\":26.88,\"grade_pct\":-8.61,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2610.0,\"x_m\":-97.26,\"y_m\":-24.83,\"lat_deg\":38.162694,\"lon_deg\":-122.45925,\"altitude_m\":26.02,\"grade_pct\":-8.64,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2620.0,\"x_m\":-87.71,\"y_m\":-27.7,\"lat_deg\":38.162668,\"lon_deg\":-122.45914,\"altitude_m\":25.14,\"grade_pct\":-9.14,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2630.0,\"x_m\":-77.94,\"y_m\":-29.57,\"lat_deg\":38.162651,\"lon_deg\":-122.459029,\"altitude_m\":24.19,\"grade_pct\":-9.63,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2640.0,\"x_m\":-68.07,\"y_m\":-30.14,\"lat_deg\":38.162646,\"lon_deg\":-122.458916,\"altitude_m\":23.22,\"grade_pct\":-9.73,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2650.0,\"x_m\":-58.19,\"y_m\":-29.34,\"lat_deg\":38.162653,\"lon_deg\":-122.458803,\"altitude_m\":22.25,\"grade_pct\":-9.86,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2660.0,\"x_m\":-48.55,\"y_m\":-27.17,\"lat_deg\":38.162673,\"lon_deg\":-122.458692,\"altitude_m\":21.24,\"grade_pct\":-10.22,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2670.0,\"x_m\":-39.28,\"y_m\":-23.73,\"lat_deg\":38.162704,\"lon_deg\":-122.458586,\"altitude_m\":20.19,\"grade_pct\":-10.8,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2680.0,\"x_m\":-30.53,\"y_m\":-19.08,\"lat_deg\":38.162745,\"lon_deg\":-122.458486,\"altitude_m\":19.08,\"grade_pct\":-11.34,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2690.0,\"x_m\":-22.38,\"y_m\":-13.4,\"lat_deg\":38.162797,\"lon_deg\":-122.458393,\"altitude_m\":17.94,\"grade_pct\":-11.39,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2700.0,\"x_m\":-14.99,\"y_m\":-6.71,\"lat_deg\":38.162857,\"lon_deg\":-122.458309,\"altitude_m\":16.82,\"grade_pct\":-10.97,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2710.0,\"x_m\":-8.51,\"y_m\":0.89,\"lat_deg\":38.162925,\"lon_deg\":-122.458235,\"altitude_m\":15.74,\"grade_pct\":-10.64,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2720.0,\"x_m\":-2.87,\"y_m\":9.17,\"lat_deg\":38.162999,\"lon_deg\":-122.45817,\"altitude_m\":14.69,\"grade_pct\":-10.43,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2730.0,\"x_m\":1.83,\"y_m\":18.07,\"lat_deg\":38.16308,\"lon_deg\":-122.458116,\"altitude_m\":13.67,\"grade_pct\":-9.54,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2740.0,\"x_m\":5.46,\"y_m\":27.47,\"lat_deg\":38.163164,\"lon_deg\":-122.458075,\"altitude_m\":12.8,\"grade_pct\":-7.66,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2750.0,\"x_m\":8.0,\"y_m\":37.26,\"lat_deg\":38.163252,\"lon_deg\":-122.458046,\"altitude_m\":12.16,\"grade_pct\":-5.1,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2760.0,\"x_m\":9.38,\"y_m\":47.27,\"lat_deg\":38.163342,\"lon_deg\":-122.45803,\"altitude_m\":11.79,\"grade_pct\":-2.21,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2770.0,\"x_m\":9.52,\"y_m\":57.41,\"lat_deg\":38.163433,\"lon_deg\":-122.458028,\"altitude_m\":11.7,\"grade_pct\":0.16,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2780.0,\"x_m\":8.59,\"y_m\":67.44,\"lat_deg\":38.163524,\"lon_deg\":-122.458039,\"altitude_m\":11.79,\"grade_pct\":1.38,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2790.0,\"x_m\":6.61,\"y_m\":77.41,\"lat_deg\":38.163613,\"lon_deg\":-122.458062,\"altitude_m\":11.96,\"grade_pct\":1.87,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2800.0,\"x_m\":3.85,\"y_m\":87.2,\"lat_deg\":38.163701,\"lon_deg\":-122.458093,\"altitude_m\":12.16,\"grade_pct\":2.12,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2810.0,\"x_m\":0.37,\"y_m\":96.73,\"lat_deg\":38.163787,\"lon_deg\":-122.458133,\"altitude_m\":12.39,\"grade_pct\":2.39,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2820.0,\"x_m\":-3.88,\"y_m\":105.93,\"lat_deg\":38.16387,\"lon_deg\":-122.458182,\"altitude_m\":12.64,\"grade_pct\":2.77,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2830.0,\"x_m\":-9.01,\"y_m\":114.74,\"lat_deg\":38.163949,\"lon_deg\":-122.45824,\"altitude_m\":12.94,\"grade_pct\":3.24,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2840.0,\"x_m\":-14.75,\"y_m\":123.12,\"lat_deg\":38.164024,\"lon_deg\":-122.458306,\"altitude_m\":13.29,\"grade_pct\":3.56,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2850.0,\"x_m\":-20.98,\"y_m\":131.08,\"lat_deg\":38.164096,\"lon_deg\":-122.458377,\"altitude_m\":13.65,\"grade_pct\":3.7,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2860.0,\"x_m\":-27.79,\"y_m\":138.57,\"lat_deg\":38.164163,\"lon_deg\":-122.458455,\"altitude_m\":14.04,\"grade_pct\":4.12,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2870.0,\"x_m\":-35.11,\"y_m\":145.52,\"lat_deg\":38.164226,\"lon_deg\":-122.458539,\"altitude_m\":14.47,\"grade_pct\":4.49,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2880.0,\"x_m\":-42.8,\"y_m\":151.99,\"lat_deg\":38.164284,\"lon_deg\":-122.458627,\"altitude_m\":14.92,\"grade_pct\":4.51,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2890.0,\"x_m\":-50.72,\"y_m\":158.15,\"lat_deg\":38.164339,\"lon_deg\":-122.458717,\"altitude_m\":15.37,\"grade_pct\":4.49,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2900.0,\"x_m\":-58.71,\"y_m\":164.25,\"lat_deg\":38.164394,\"lon_deg\":-122.458809,\"altitude_m\":15.82,\"grade_pct\":4.47,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2910.0,\"x_m\":-66.74,\"y_m\":170.33,\"lat_deg\":38.164449,\"lon_deg\":-122.458901,\"altitude_m\":16.27,\"grade_pct\":4.49,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2920.0,\"x_m\":-74.86,\"y_m\":176.31,\"lat_deg\":38.164503,\"lon_deg\":-122.458993,\"altitude_m\":16.72,\"grade_pct\":4.53,\"wot_count\":1,\"is_wot_zone\":false,\"dominant_gear\":4},{\"s_m\":2930.0,\"x_m\":-83.08,\"y_m\":182.16,\"lat_deg\":38.164555,\"lon_deg\":-122.459087,\"altitude_m\":17.17,\"grade_pct\":4.58,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":2940.0,\"x_m\":-91.38,\"y_m\":187.84,\"lat_deg\":38.164606,\"lon_deg\":-122.459182,\"altitude_m\":17.64,\"grade_pct\":4.75,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2950.0,\"x_m\":-99.77,\"y_m\":193.43,\"lat_deg\":38.164657,\"lon_deg\":-122.459278,\"altitude_m\":18.12,\"grade_pct\":4.83,\"wot_count\":9,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2960.0,\"x_m\":-108.24,\"y_m\":198.88,\"lat_deg\":38.164706,\"lon_deg\":-122.459375,\"altitude_m\":18.6,\"grade_pct\":4.66,\"wot_count\":5,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2970.0,\"x_m\":-116.77,\"y_m\":204.22,\"lat_deg\":38.164754,\"lon_deg\":-122.459473,\"altitude_m\":19.06,\"grade_pct\":4.78,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2980.0,\"x_m\":-125.39,\"y_m\":209.39,\"lat_deg\":38.1648,\"lon_deg\":-122.459571,\"altitude_m\":19.56,\"grade_pct\":5.17,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":2990.0,\"x_m\":-134.07,\"y_m\":214.41,\"lat_deg\":38.164845,\"lon_deg\":-122.459671,\"altitude_m\":20.08,\"grade_pct\":5.14,\"wot_count\":6,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3000.0,\"x_m\":-142.83,\"y_m\":219.28,\"lat_deg\":38.164889,\"lon_deg\":-122.459771,\"altitude_m\":20.58,\"grade_pct\":4.73,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3010.0,\"x_m\":-151.65,\"y_m\":224.01,\"lat_deg\":38.164932,\"lon_deg\":-122.459872,\"altitude_m\":21.03,\"grade_pct\":4.44,\"wot_count\":4,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3020.0,\"x_m\":-160.51,\"y_m\":228.61,\"lat_deg\":38.164973,\"lon_deg\":-122.459973,\"altitude_m\":21.47,\"grade_pct\":4.34,\"wot_count\":5,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3030.0,\"x_m\":-169.43,\"y_m\":233.15,\"lat_deg\":38.165014,\"lon_deg\":-122.460075,\"altitude_m\":21.91,\"grade_pct\":4.42,\"wot_count\":7,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3040.0,\"x_m\":-178.36,\"y_m\":237.64,\"lat_deg\":38.165054,\"lon_deg\":-122.460177,\"altitude_m\":22.36,\"grade_pct\":4.62,\"wot_count\":10,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3050.0,\"x_m\":-187.31,\"y_m\":242.15,\"lat_deg\":38.165095,\"lon_deg\":-122.46028,\"altitude_m\":22.83,\"grade_pct\":4.75,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3060.0,\"x_m\":-196.25,\"y_m\":246.68,\"lat_deg\":38.165135,\"lon_deg\":-122.460382,\"altitude_m\":23.3,\"grade_pct\":4.62,\"wot_count\":9,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3070.0,\"x_m\":-205.18,\"y_m\":251.19,\"lat_deg\":38.165176,\"lon_deg\":-122.460484,\"altitude_m\":23.75,\"grade_pct\":4.33,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3080.0,\"x_m\":-214.13,\"y_m\":255.66,\"lat_deg\":38.165216,\"lon_deg\":-122.460586,\"altitude_m\":24.17,\"grade_pct\":4.31,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3090.0,\"x_m\":-223.08,\"y_m\":260.13,\"lat_deg\":38.165256,\"lon_deg\":-122.460689,\"altitude_m\":24.62,\"grade_pct\":4.65,\"wot_count\":8,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3100.0,\"x_m\":-232.05,\"y_m\":264.62,\"lat_deg\":38.165297,\"lon_deg\":-122.460791,\"altitude_m\":25.1,\"grade_pct\":4.97,\"wot_count\":9,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3110.0,\"x_m\":-241.01,\"y_m\":269.13,\"lat_deg\":38.165337,\"lon_deg\":-122.460894,\"altitude_m\":25.61,\"grade_pct\":5.12,\"wot_count\":10,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3120.0,\"x_m\":-249.95,\"y_m\":273.63,\"lat_deg\":38.165378,\"lon_deg\":-122.460996,\"altitude_m\":26.13,\"grade_pct\":5.3,\"wot_count\":10,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3130.0,\"x_m\":-258.89,\"y_m\":278.12,\"lat_deg\":38.165418,\"lon_deg\":-122.461098,\"altitude_m\":26.67,\"grade_pct\":5.51,\"wot_count\":7,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3140.0,\"x_m\":-267.84,\"y_m\":282.6,\"lat_deg\":38.165459,\"lon_deg\":-122.461201,\"altitude_m\":27.23,\"grade_pct\":5.65,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3150.0,\"x_m\":-276.78,\"y_m\":287.13,\"lat_deg\":38.165499,\"lon_deg\":-122.461303,\"altitude_m\":27.79,\"grade_pct\":5.65,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3160.0,\"x_m\":-285.74,\"y_m\":291.62,\"lat_deg\":38.16554,\"lon_deg\":-122.461405,\"altitude_m\":28.36,\"grade_pct\":5.73,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3170.0,\"x_m\":-294.71,\"y_m\":296.08,\"lat_deg\":38.16558,\"lon_deg\":-122.461508,\"altitude_m\":28.95,\"grade_pct\":6.1,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3180.0,\"x_m\":-303.6,\"y_m\":300.49,\"lat_deg\":38.165619,\"lon_deg\":-122.46161,\"altitude_m\":29.57,\"grade_pct\":6.0,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3190.0,\"x_m\":-312.42,\"y_m\":304.86,\"lat_deg\":38.165659,\"lon_deg\":-122.461711,\"altitude_m\":30.13,\"grade_pct\":5.27,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3200.0,\"x_m\":-321.21,\"y_m\":309.25,\"lat_deg\":38.165698,\"lon_deg\":-122.461811,\"altitude_m\":30.64,\"grade_pct\":5.04,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3210.0,\"x_m\":-329.92,\"y_m\":313.68,\"lat_deg\":38.165738,\"lon_deg\":-122.461911,\"altitude_m\":31.15,\"grade_pct\":5.33,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3220.0,\"x_m\":-338.58,\"y_m\":318.19,\"lat_deg\":38.165779,\"lon_deg\":-122.46201,\"altitude_m\":31.7,\"grade_pct\":5.4,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3230.0,\"x_m\":-347.07,\"y_m\":322.93,\"lat_deg\":38.165821,\"lon_deg\":-122.462107,\"altitude_m\":32.22,\"grade_pct\":5.03,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3240.0,\"x_m\":-355.4,\"y_m\":327.98,\"lat_deg\":38.165867,\"lon_deg\":-122.462202,\"altitude_m\":32.69,\"grade_pct\":4.17,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3250.0,\"x_m\":-363.51,\"y_m\":333.37,\"lat_deg\":38.165915,\"lon_deg\":-122.462295,\"altitude_m\":33.05,\"grade_pct\":2.97,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3260.0,\"x_m\":-371.19,\"y_m\":339.43,\"lat_deg\":38.16597,\"lon_deg\":-122.462383,\"altitude_m\":33.29,\"grade_pct\":1.95,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3270.0,\"x_m\":-378.19,\"y_m\":346.34,\"lat_deg\":38.166032,\"lon_deg\":-122.462463,\"altitude_m\":33.45,\"grade_pct\":1.43,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3280.0,\"x_m\":-384.24,\"y_m\":354.1,\"lat_deg\":38.166102,\"lon_deg\":-122.462532,\"altitude_m\":33.58,\"grade_pct\":1.23,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3290.0,\"x_m\":-388.73,\"y_m\":362.81,\"lat_deg\":38.16618,\"lon_deg\":-122.462583,\"altitude_m\":33.7,\"grade_pct\":1.06,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3300.0,\"x_m\":-390.59,\"y_m\":372.46,\"lat_deg\":38.166267,\"lon_deg\":-122.462605,\"altitude_m\":33.8,\"grade_pct\":1.0,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3310.0,\"x_m\":-389.14,\"y_m\":382.12,\"lat_deg\":38.166354,\"lon_deg\":-122.462588,\"altitude_m\":33.9,\"grade_pct\":1.02,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3320.0,\"x_m\":-384.19,\"y_m\":390.66,\"lat_deg\":38.16643,\"lon_deg\":-122.462531,\"altitude_m\":33.98,\"grade_pct\":0.29,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3330.0,\"x_m\":-377.17,\"y_m\":397.83,\"lat_deg\":38.166495,\"lon_deg\":-122.462451,\"altitude_m\":33.94,\"grade_pct\":-0.99,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3340.0,\"x_m\":-368.4,\"y_m\":402.9,\"lat_deg\":38.16654,\"lon_deg\":-122.462351,\"altitude_m\":33.8,\"grade_pct\":-1.71,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3350.0,\"x_m\":-358.59,\"y_m\":405.62,\"lat_deg\":38.166565,\"lon_deg\":-122.462239,\"altitude_m\":33.59,\"grade_pct\":-2.74,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3360.0,\"x_m\":-348.5,\"y_m\":405.94,\"lat_deg\":38.166568,\"lon_deg\":-122.462123,\"altitude_m\":33.24,\"grade_pct\":-4.07,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3370.0,\"x_m\":-338.58,\"y_m\":404.23,\"lat_deg\":38.166552,\"lon_deg\":-122.46201,\"altitude_m\":32.83,\"grade_pct\":-3.48,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3380.0,\"x_m\":-328.89,\"y_m\":401.55,\"lat_deg\":38.166528,\"lon_deg\":-122.461899,\"altitude_m\":32.57,\"grade_pct\":-2.08,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3390.0,\"x_m\":-319.48,\"y_m\":398.04,\"lat_deg\":38.166497,\"lon_deg\":-122.461791,\"altitude_m\":32.37,\"grade_pct\":-2.18,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3400.0,\"x_m\":-310.54,\"y_m\":393.51,\"lat_deg\":38.166456,\"lon_deg\":-122.461689,\"altitude_m\":32.12,\"grade_pct\":-2.75,\"wot_count\":1,\"is_wot_zone\":false,\"dominant_gear\":3},{\"s_m\":3410.0,\"x_m\":-302.16,\"y_m\":388.06,\"lat_deg\":38.166407,\"lon_deg\":-122.461593,\"altitude_m\":31.84,\"grade_pct\":-2.9,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":3420.0,\"x_m\":-294.24,\"y_m\":381.87,\"lat_deg\":38.166351,\"lon_deg\":-122.461503,\"altitude_m\":31.55,\"grade_pct\":-2.75,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":3430.0,\"x_m\":-286.62,\"y_m\":375.33,\"lat_deg\":38.166292,\"lon_deg\":-122.461416,\"altitude_m\":31.28,\"grade_pct\":-2.71,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":3440.0,\"x_m\":-279.14,\"y_m\":368.61,\"lat_deg\":38.166232,\"lon_deg\":-122.46133,\"altitude_m\":30.98,\"grade_pct\":-3.49,\"wot_count\":6,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":3450.0,\"x_m\":-271.64,\"y_m\":361.91,\"lat_deg\":38.166172,\"lon_deg\":-122.461244,\"altitude_m\":30.58,\"grade_pct\":-4.27,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":3460.0,\"x_m\":-264.1,\"y_m\":355.29,\"lat_deg\":38.166112,\"lon_deg\":-122.461158,\"altitude_m\":30.17,\"grade_pct\":-3.85,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":3},{\"s_m\":3470.0,\"x_m\":-256.46,\"y_m\":348.79,\"lat_deg\":38.166054,\"lon_deg\":-122.461071,\"altitude_m\":29.82,\"grade_pct\":-3.37,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3480.0,\"x_m\":-248.67,\"y_m\":342.48,\"lat_deg\":38.165997,\"lon_deg\":-122.460981,\"altitude_m\":29.47,\"grade_pct\":-3.69,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3490.0,\"x_m\":-240.67,\"y_m\":336.44,\"lat_deg\":38.165943,\"lon_deg\":-122.46089,\"altitude_m\":29.09,\"grade_pct\":-3.74,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3500.0,\"x_m\":-232.48,\"y_m\":330.69,\"lat_deg\":38.165891,\"lon_deg\":-122.460796,\"altitude_m\":28.73,\"grade_pct\":-3.41,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3510.0,\"x_m\":-224.06,\"y_m\":325.27,\"lat_deg\":38.165842,\"lon_deg\":-122.4607,\"altitude_m\":28.4,\"grade_pct\":-3.24,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3520.0,\"x_m\":-215.38,\"y_m\":320.32,\"lat_deg\":38.165798,\"lon_deg\":-122.460601,\"altitude_m\":28.08,\"grade_pct\":-3.27,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3530.0,\"x_m\":-206.45,\"y_m\":315.77,\"lat_deg\":38.165757,\"lon_deg\":-122.460499,\"altitude_m\":27.74,\"grade_pct\":-3.63,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3540.0,\"x_m\":-197.4,\"y_m\":311.51,\"lat_deg\":38.165719,\"lon_deg\":-122.460395,\"altitude_m\":27.35,\"grade_pct\":-4.07,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3550.0,\"x_m\":-188.36,\"y_m\":307.24,\"lat_deg\":38.16568,\"lon_deg\":-122.460292,\"altitude_m\":26.93,\"grade_pct\":-4.26,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3560.0,\"x_m\":-179.46,\"y_m\":302.74,\"lat_deg\":38.16564,\"lon_deg\":-122.46019,\"altitude_m\":26.5,\"grade_pct\":-4.42,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3570.0,\"x_m\":-170.77,\"y_m\":297.83,\"lat_deg\":38.165595,\"lon_deg\":-122.46009,\"altitude_m\":26.05,\"grade_pct\":-4.48,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3580.0,\"x_m\":-162.39,\"y_m\":292.39,\"lat_deg\":38.165547,\"lon_deg\":-122.459995,\"altitude_m\":25.61,\"grade_pct\":-4.3,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3590.0,\"x_m\":-154.43,\"y_m\":286.38,\"lat_deg\":38.165492,\"lon_deg\":-122.459904,\"altitude_m\":25.19,\"grade_pct\":-3.91,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3600.0,\"x_m\":-146.85,\"y_m\":279.88,\"lat_deg\":38.165434,\"lon_deg\":-122.459817,\"altitude_m\":24.83,\"grade_pct\":-3.5,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3610.0,\"x_m\":-139.55,\"y_m\":273.05,\"lat_deg\":38.165373,\"lon_deg\":-122.459733,\"altitude_m\":24.49,\"grade_pct\":-3.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3620.0,\"x_m\":-132.27,\"y_m\":266.19,\"lat_deg\":38.165311,\"lon_deg\":-122.45965,\"altitude_m\":24.15,\"grade_pct\":-3.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3630.0,\"x_m\":-124.83,\"y_m\":259.51,\"lat_deg\":38.165251,\"lon_deg\":-122.459565,\"altitude_m\":23.82,\"grade_pct\":-3.09,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3640.0,\"x_m\":-117.14,\"y_m\":253.14,\"lat_deg\":38.165194,\"lon_deg\":-122.459477,\"altitude_m\":23.53,\"grade_pct\":-2.92,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3650.0,\"x_m\":-109.13,\"y_m\":247.17,\"lat_deg\":38.16514,\"lon_deg\":-122.459385,\"altitude_m\":23.24,\"grade_pct\":-2.88,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3660.0,\"x_m\":-100.76,\"y_m\":241.75,\"lat_deg\":38.165091,\"lon_deg\":-122.45929,\"altitude_m\":22.95,\"grade_pct\":-2.95,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3670.0,\"x_m\":-92.04,\"y_m\":236.91,\"lat_deg\":38.165048,\"lon_deg\":-122.45919,\"altitude_m\":22.63,\"grade_pct\":-3.62,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3680.0,\"x_m\":-82.96,\"y_m\":232.77,\"lat_deg\":38.16501,\"lon_deg\":-122.459086,\"altitude_m\":22.22,\"grade_pct\":-4.62,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3690.0,\"x_m\":-73.63,\"y_m\":229.28,\"lat_deg\":38.164979,\"lon_deg\":-122.458979,\"altitude_m\":21.73,\"grade_pct\":-4.79,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3700.0,\"x_m\":-64.08,\"y_m\":226.49,\"lat_deg\":38.164954,\"lon_deg\":-122.45887,\"altitude_m\":21.29,\"grade_pct\":-3.96,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3710.0,\"x_m\":-54.35,\"y_m\":224.42,\"lat_deg\":38.164935,\"lon_deg\":-122.458759,\"altitude_m\":20.93,\"grade_pct\":-3.28,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3720.0,\"x_m\":-44.51,\"y_m\":222.97,\"lat_deg\":38.164922,\"lon_deg\":-122.458646,\"altitude_m\":20.61,\"grade_pct\":-3.36,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3730.0,\"x_m\":-34.57,\"y_m\":221.95,\"lat_deg\":38.164913,\"lon_deg\":-122.458533,\"altitude_m\":20.26,\"grade_pct\":-3.55,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3740.0,\"x_m\":-24.6,\"y_m\":220.98,\"lat_deg\":38.164904,\"lon_deg\":-122.458418,\"altitude_m\":19.9,\"grade_pct\":-3.67,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3750.0,\"x_m\":-14.65,\"y_m\":219.86,\"lat_deg\":38.164894,\"lon_deg\":-122.458305,\"altitude_m\":19.52,\"grade_pct\":-3.8,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3760.0,\"x_m\":-4.78,\"y_m\":218.26,\"lat_deg\":38.16488,\"lon_deg\":-122.458192,\"altitude_m\":19.16,\"grade_pct\":-3.41,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3770.0,\"x_m\":4.94,\"y_m\":215.91,\"lat_deg\":38.164859,\"lon_deg\":-122.458081,\"altitude_m\":18.85,\"grade_pct\":-2.7,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3780.0,\"x_m\":14.44,\"y_m\":212.79,\"lat_deg\":38.164831,\"lon_deg\":-122.457972,\"altitude_m\":18.61,\"grade_pct\":-2.02,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3790.0,\"x_m\":23.65,\"y_m\":208.92,\"lat_deg\":38.164796,\"lon_deg\":-122.457867,\"altitude_m\":18.44,\"grade_pct\":-1.4,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3800.0,\"x_m\":32.46,\"y_m\":204.28,\"lat_deg\":38.164754,\"lon_deg\":-122.457766,\"altitude_m\":18.33,\"grade_pct\":-0.84,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3810.0,\"x_m\":40.91,\"y_m\":198.92,\"lat_deg\":38.164706,\"lon_deg\":-122.457669,\"altitude_m\":18.27,\"grade_pct\":-0.46,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3820.0,\"x_m\":48.96,\"y_m\":192.98,\"lat_deg\":38.164652,\"lon_deg\":-122.457577,\"altitude_m\":18.23,\"grade_pct\":-0.41,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3830.0,\"x_m\":56.54,\"y_m\":186.47,\"lat_deg\":38.164594,\"lon_deg\":-122.45749,\"altitude_m\":18.18,\"grade_pct\":-0.68,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3840.0,\"x_m\":63.72,\"y_m\":179.48,\"lat_deg\":38.164531,\"lon_deg\":-122.457408,\"altitude_m\":18.09,\"grade_pct\":-1.17,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3850.0,\"x_m\":70.5,\"y_m\":172.13,\"lat_deg\":38.164465,\"lon_deg\":-122.457331,\"altitude_m\":17.94,\"grade_pct\":-1.87,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3860.0,\"x_m\":77.03,\"y_m\":164.54,\"lat_deg\":38.164397,\"lon_deg\":-122.457256,\"altitude_m\":17.71,\"grade_pct\":-2.8,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3870.0,\"x_m\":83.3,\"y_m\":156.74,\"lat_deg\":38.164327,\"lon_deg\":-122.457184,\"altitude_m\":17.38,\"grade_pct\":-3.9,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3880.0,\"x_m\":89.3,\"y_m\":148.72,\"lat_deg\":38.164255,\"lon_deg\":-122.457116,\"altitude_m\":16.94,\"grade_pct\":-4.83,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3890.0,\"x_m\":95.07,\"y_m\":140.54,\"lat_deg\":38.164181,\"lon_deg\":-122.45705,\"altitude_m\":16.42,\"grade_pct\":-5.47,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3900.0,\"x_m\":100.61,\"y_m\":132.18,\"lat_deg\":38.164106,\"lon_deg\":-122.456986,\"altitude_m\":15.84,\"grade_pct\":-6.22,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3910.0,\"x_m\":105.88,\"y_m\":123.66,\"lat_deg\":38.164029,\"lon_deg\":-122.456926,\"altitude_m\":15.18,\"grade_pct\":-6.89,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3920.0,\"x_m\":110.89,\"y_m\":115.0,\"lat_deg\":38.163951,\"lon_deg\":-122.456869,\"altitude_m\":14.48,\"grade_pct\":-6.68,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3930.0,\"x_m\":115.69,\"y_m\":106.2,\"lat_deg\":38.163872,\"lon_deg\":-122.456814,\"altitude_m\":13.86,\"grade_pct\":-5.75,\"wot_count\":3,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3940.0,\"x_m\":120.48,\"y_m\":97.39,\"lat_deg\":38.163793,\"lon_deg\":-122.456759,\"altitude_m\":13.33,\"grade_pct\":-4.88,\"wot_count\":2,\"is_wot_zone\":true,\"dominant_gear\":4},{\"s_m\":3950.0,\"x_m\":125.39,\"y_m\":88.65,\"lat_deg\":38.163714,\"lon_deg\":-122.456703,\"altitude_m\":12.88,\"grade_pct\":-4.05,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3960.0,\"x_m\":130.52,\"y_m\":80.03,\"lat_deg\":38.163637,\"lon_deg\":-122.456644,\"altitude_m\":12.52,\"grade_pct\":-3.37,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null},{\"s_m\":3970.0,\"x_m\":135.93,\"y_m\":71.57,\"lat_deg\":38.163561,\"lon_deg\":-122.456582,\"altitude_m\":12.2,\"grade_pct\":-3.1,\"wot_count\":0,\"is_wot_zone\":false,\"dominant_gear\":null}],\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":80.0,\"lap_time_formatted\":\"1:20.00\",\"gps_distance_m\":2825.7,\"integrated_v_distance_m\":2827.0,\"distance_error_pct\":0.046,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":179.0,\"top_speed_mph\":111.2},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":111.0,\"lap_time_formatted\":\"1:51.00\",\"gps_distance_m\":3975.9,\"integrated_v_distance_m\":3977.1,\"distance_error_pct\":0.032,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":96,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.0,\"lap_time_formatted\":\"1:48.00\",\"gps_distance_m\":3966.4,\"integrated_v_distance_m\":3966.5,\"distance_error_pct\":0.004,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":76,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3967.8,\"integrated_v_distance_m\":3965.0,\"distance_error_pct\":-0.07,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":104,\"top_speed_kmh\":180.1,\"top_speed_mph\":111.9},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.5,\"lap_time_formatted\":\"1:47.50\",\"gps_distance_m\":3964.3,\"integrated_v_distance_m\":3964.5,\"distance_error_pct\":0.006,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":95,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":107.0,\"lap_time_formatted\":\"1:47.00\",\"gps_distance_m\":3970.5,\"integrated_v_distance_m\":3971.7,\"distance_error_pct\":0.031,\"avg_satellites\":12.0,\"fuel_level_pct\":25.0,\"estimated_mass_lbs\":3096.9,\"wot_sample_count\":68,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":7,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.4,\"lap_time_formatted\":\"1:50.40\",\"gps_distance_m\":3963.8,\"integrated_v_distance_m\":3966.1,\"distance_error_pct\":0.058,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":46,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":8,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":31.3,\"lap_time_formatted\":\"0:31.30\",\"gps_distance_m\":1135.5,\"integrated_v_distance_m\":1134.6,\"distance_error_pct\":-0.08,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 196 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 485 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"284 WHP (-2.6% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 682 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-2.6%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: -0.04% | k_raw: 0.00051\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta -0.04% (limit <= +3.0%); unconstrained k_aero within 3.5% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +1.51%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 6 flying laps (top-3 lap envelope +1.51% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.02% | Gear Lock: 0.59%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.02% (limit +/-0.50%); gear ratios match declared transmission within 0.59%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: +3.1%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +3.1%.\"}]},\"aim_rs3_csv\":{\"session_id\":\"444abebf\",\"session_label\":\"AiM RaceStudio 3 (MXS / Solo2 DL)\",\"detected_platform\":\"AiM RaceStudio 3 (CSV/XRK)\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.0,\"max_climb_pct\":16.1,\"max_drop_pct\":-13.2,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":387,\"solve_time_ms\":63.1,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000488,\"k_aero_se_m_inv\":2.4e-05,\"k_aero_unconstrained_m_inv\":0.000487,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.177,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":157.36,\"peak_spec_se_w_kg\":1.08,\"peak_whp\":296.2,\"peak_whp_rounded\":296,\"peak_bhp_rounded\":344,\"peak_wtq_lbft\":256.2,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":236.0,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":146.49,\"nasa_6pt_whp\":275.7,\"nasa_6pt_whp_rounded\":276,\"nasa_6pt_bhp_rounded\":321,\"certified_whp\":275.7,\"certified_whp_rounded\":276,\"base_wt_hp\":11.21,\"adjusted_wt_hp\":10.81,\"margin_wt_hp\":-1.19,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.81 : 1 is below ST4 / TT4 minimum 12.00 : 1 (276 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"GPS_Speed\",\"source_unit\":\"mph\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"GPS_Lat, GPS_Lon\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"GPS_Altitude\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"GPS_Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"RPM\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"TPS\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Press\",\"source_unit\":\"psi\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"GPS_LatAcc\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steer_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.26,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.49,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.97,\"relative_ratio\":1.7,\"sample_count\":1710,\"inertia_gamma\":0.1399},{\"gear\":4,\"rpm_per_kmh\":43.08,\"relative_ratio\":1.25,\"sample_count\":3834,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.59,\"relative_ratio\":1.0,\"sample_count\":796,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":5375,\"p_spec_w_kg\":133.1,\"p_spec_se_w_kg\":1.73,\"whp\":250.5,\"whp_ci_low\":244.1,\"whp_ci_high\":256.9,\"bhp\":291.3,\"wtq_lbft\":244.8,\"wtq_ci_low\":238.6,\"wtq_ci_high\":251.0,\"ctq_lbft\":284.7,\"sample_count\":12,\"is_nasa_6pt\":false,\"v_mean_ms\":34.348,\"v_cube_mean\":44096.69,\"hdg_sin\":-0.3978,\"hdg_cos\":0.5437,\"gear3_whp\":243.4,\"gear3_wtq\":237.8,\"gear3_count\":3,\"gear3_hdg_sin\":-0.4387,\"gear3_hdg_cos\":0.8974,\"gear4_whp\":253.3,\"gear4_wtq\":247.5,\"gear4_count\":7,\"gear4_hdg_sin\":-0.5672,\"gear4_hdg_cos\":0.8236,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5625,\"p_spec_w_kg\":135.73,\"p_spec_se_w_kg\":3.0,\"whp\":255.5,\"whp_ci_low\":244.4,\"whp_ci_high\":266.5,\"bhp\":297.1,\"wtq_lbft\":238.5,\"wtq_ci_low\":228.2,\"wtq_ci_high\":248.9,\"ctq_lbft\":277.4,\"sample_count\":36,\"is_nasa_6pt\":true,\"v_mean_ms\":39.904,\"v_cube_mean\":68757.67,\"hdg_sin\":-0.0904,\"hdg_cos\":-0.1596,\"gear3_whp\":250.9,\"gear3_wtq\":234.3,\"gear3_count\":5,\"gear3_hdg_sin\":-0.3996,\"gear3_hdg_cos\":0.9153,\"gear4_whp\":226.1,\"gear4_wtq\":211.1,\"gear4_count\":11,\"gear4_hdg_sin\":-0.5688,\"gear4_hdg_cos\":0.822,\"gear5_whp\":272.8,\"gear5_wtq\":254.7,\"gear5_count\":20,\"gear5_hdg_sin\":0.2501,\"gear5_hdg_cos\":-0.9682},{\"rpm\":5875,\"p_spec_w_kg\":152.27,\"p_spec_se_w_kg\":1.18,\"whp\":286.6,\"whp_ci_low\":282.2,\"whp_ci_high\":291.0,\"bhp\":333.3,\"wtq_lbft\":256.2,\"wtq_ci_low\":252.3,\"wtq_ci_high\":260.1,\"ctq_lbft\":297.9,\"sample_count\":56,\"is_nasa_6pt\":false,\"v_mean_ms\":44.214,\"v_cube_mean\":92104.89,\"hdg_sin\":0.1491,\"hdg_cos\":-0.6652,\"gear3_whp\":261.9,\"gear3_wtq\":234.1,\"gear3_count\":8,\"gear3_hdg_sin\":-0.3854,\"gear3_hdg_cos\":0.9212,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":291.4,\"gear5_wtq\":260.5,\"gear5_count\":47,\"gear5_hdg_sin\":0.2557,\"gear5_hdg_cos\":-0.9667},{\"rpm\":6125,\"p_spec_w_kg\":150.92,\"p_spec_se_w_kg\":3.65,\"whp\":284.1,\"whp_ci_low\":270.6,\"whp_ci_high\":297.5,\"bhp\":330.3,\"wtq_lbft\":243.6,\"wtq_ci_low\":232.0,\"wtq_ci_high\":255.1,\"ctq_lbft\":283.2,\"sample_count\":12,\"is_nasa_6pt\":true,\"v_mean_ms\":37.117,\"v_cube_mean\":61342.56,\"hdg_sin\":-0.1342,\"hdg_cos\":0.1131,\"gear3_whp\":266.3,\"gear3_wtq\":228.3,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4221,\"gear3_hdg_cos\":0.8816,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":309.0,\"gear5_wtq\":265.0,\"gear5_count\":5,\"gear5_hdg_sin\":0.2688,\"gear5_hdg_cos\":-0.9629},{\"rpm\":6375,\"p_spec_w_kg\":144.1,\"p_spec_se_w_kg\":0.66,\"whp\":271.2,\"whp_ci_low\":268.8,\"whp_ci_high\":273.7,\"bhp\":315.4,\"wtq_lbft\":223.5,\"wtq_ci_low\":221.5,\"wtq_ci_high\":225.5,\"ctq_lbft\":259.8,\"sample_count\":9,\"is_nasa_6pt\":false,\"v_mean_ms\":30.104,\"v_cube_mean\":27290.56,\"hdg_sin\":-0.34,\"hdg_cos\":0.9287,\"gear3_whp\":271.2,\"gear3_wtq\":223.4,\"gear3_count\":9,\"gear3_hdg_sin\":-0.34,\"gear3_hdg_cos\":0.9287,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":149.63,\"p_spec_se_w_kg\":0.91,\"whp\":281.6,\"whp_ci_low\":278.3,\"whp_ci_high\":285.0,\"bhp\":327.5,\"wtq_lbft\":223.3,\"wtq_ci_low\":220.6,\"wtq_ci_high\":225.9,\"ctq_lbft\":259.6,\"sample_count\":19,\"is_nasa_6pt\":true,\"v_mean_ms\":34.379,\"v_cube_mean\":43540.77,\"hdg_sin\":-0.3014,\"hdg_cos\":0.7685,\"gear3_whp\":278.3,\"gear3_wtq\":220.6,\"gear3_count\":14,\"gear3_hdg_sin\":-0.1085,\"gear3_hdg_cos\":0.8503,\"gear4_whp\":290.9,\"gear4_wtq\":230.6,\"gear4_count\":5,\"gear4_hdg_sin\":-0.8418,\"gear4_hdg_cos\":0.5394,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":154.37,\"p_spec_se_w_kg\":1.68,\"whp\":290.5,\"whp_ci_low\":284.4,\"whp_ci_high\":296.7,\"bhp\":337.8,\"wtq_lbft\":222.0,\"wtq_ci_low\":217.2,\"wtq_ci_high\":226.7,\"ctq_lbft\":258.1,\"sample_count\":62,\"is_nasa_6pt\":false,\"v_mean_ms\":40.961,\"v_cube_mean\":72194.89,\"hdg_sin\":-0.3287,\"hdg_cos\":0.3519,\"gear3_whp\":286.1,\"gear3_wtq\":218.6,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0074,\"gear3_hdg_cos\":0.7848,\"gear4_whp\":292.4,\"gear4_wtq\":223.4,\"gear4_count\":44,\"gear4_hdg_sin\":-0.4601,\"gear4_hdg_cos\":0.1748,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":157.36,\"p_spec_se_w_kg\":1.08,\"whp\":296.2,\"whp_ci_low\":292.2,\"whp_ci_high\":300.2,\"bhp\":344.4,\"wtq_lbft\":218.3,\"wtq_ci_low\":215.4,\"wtq_ci_high\":221.3,\"ctq_lbft\":253.9,\"sample_count\":83,\"is_nasa_6pt\":true,\"v_mean_ms\":42.757,\"v_cube_mean\":81672.42,\"hdg_sin\":-0.5879,\"hdg_cos\":0.5522,\"gear3_whp\":289.1,\"gear3_wtq\":213.1,\"gear3_count\":22,\"gear3_hdg_sin\":-0.0009,\"gear3_hdg_cos\":0.742,\"gear4_whp\":298.7,\"gear4_wtq\":220.2,\"gear4_count\":61,\"gear4_hdg_sin\":-0.7996,\"gear4_hdg_cos\":0.4837,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":154.67,\"p_spec_se_w_kg\":0.85,\"whp\":291.1,\"whp_ci_low\":288.0,\"whp_ci_high\":294.2,\"bhp\":338.5,\"wtq_lbft\":207.3,\"wtq_ci_low\":205.1,\"wtq_ci_high\":209.6,\"ctq_lbft\":241.1,\"sample_count\":70,\"is_nasa_6pt\":false,\"v_mean_ms\":44.385,\"v_cube_mean\":91358.02,\"hdg_sin\":-0.6793,\"hdg_cos\":0.4553,\"gear3_whp\":296.1,\"gear3_wtq\":210.9,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0605,\"gear3_hdg_cos\":0.4733,\"gear4_whp\":289.4,\"gear4_wtq\":206.1,\"gear4_count\":52,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.4491,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":152.22,\"p_spec_se_w_kg\":1.69,\"whp\":286.5,\"whp_ci_low\":280.3,\"whp_ci_high\":292.7,\"bhp\":333.1,\"wtq_lbft\":197.3,\"wtq_ci_low\":193.1,\"wtq_ci_high\":201.6,\"ctq_lbft\":229.5,\"sample_count\":28,\"is_nasa_6pt\":true,\"v_mean_ms\":46.448,\"v_cube_mean\":103313.99,\"hdg_sin\":-0.5999,\"hdg_cos\":0.2511,\"gear3_whp\":304.6,\"gear3_wtq\":209.8,\"gear3_count\":5,\"gear3_hdg_sin\":0.7496,\"gear3_hdg_cos\":-0.6619,\"gear4_whp\":282.6,\"gear4_wtq\":194.7,\"gear4_count\":23,\"gear4_hdg_sin\":-0.8932,\"gear4_hdg_cos\":0.4496,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5400,\"p_spec_w_kg\":133.14,\"whp\":250.6,\"whp_ci_low\":243.2,\"whp_ci_high\":257.9,\"bhp\":291.4,\"wtq_lbft\":243.7,\"wtq_ci_low\":236.6,\"wtq_ci_high\":250.9,\"ctq_lbft\":283.4,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":133.39,\"whp\":251.1,\"whp_ci_low\":242.1,\"whp_ci_high\":260.0,\"bhp\":291.9,\"wtq_lbft\":241.9,\"wtq_ci_low\":233.3,\"wtq_ci_high\":250.5,\"ctq_lbft\":281.3,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":133.85,\"whp\":251.9,\"whp_ci_low\":241.9,\"whp_ci_high\":262.0,\"bhp\":292.9,\"wtq_lbft\":240.6,\"wtq_ci_low\":231.0,\"wtq_ci_high\":250.1,\"ctq_lbft\":279.7,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":134.5,\"whp\":253.2,\"whp_ci_low\":242.5,\"whp_ci_high\":263.9,\"bhp\":294.4,\"wtq_lbft\":239.6,\"wtq_ci_low\":229.4,\"wtq_ci_high\":249.7,\"ctq_lbft\":278.6,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":135.29,\"whp\":254.6,\"whp_ci_low\":243.6,\"whp_ci_high\":265.7,\"bhp\":296.1,\"wtq_lbft\":238.8,\"wtq_ci_low\":228.5,\"wtq_ci_high\":249.2,\"ctq_lbft\":277.7,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":136.56,\"whp\":257.0,\"whp_ci_low\":246.2,\"whp_ci_high\":267.9,\"bhp\":298.9,\"wtq_lbft\":238.9,\"wtq_ci_low\":228.8,\"wtq_ci_high\":249.0,\"ctq_lbft\":277.8,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":139.97,\"whp\":263.5,\"whp_ci_low\":253.8,\"whp_ci_high\":273.1,\"bhp\":306.3,\"wtq_lbft\":242.8,\"wtq_ci_low\":233.9,\"wtq_ci_high\":251.6,\"ctq_lbft\":282.3,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":144.57,\"whp\":272.1,\"whp_ci_low\":264.4,\"whp_ci_high\":279.8,\"bhp\":316.4,\"wtq_lbft\":248.5,\"wtq_ci_low\":241.5,\"wtq_ci_high\":255.6,\"ctq_lbft\":289.0,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":148.98,\"whp\":280.4,\"whp_ci_low\":274.6,\"whp_ci_high\":286.2,\"bhp\":326.1,\"wtq_lbft\":253.9,\"wtq_ci_low\":248.7,\"wtq_ci_high\":259.2,\"ctq_lbft\":295.3,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":151.85,\"whp\":285.8,\"whp_ci_low\":281.3,\"whp_ci_high\":290.4,\"bhp\":332.3,\"wtq_lbft\":256.6,\"wtq_ci_low\":252.5,\"wtq_ci_high\":260.7,\"ctq_lbft\":298.4,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":152.25,\"whp\":286.6,\"whp_ci_low\":282.0,\"whp_ci_high\":291.2,\"bhp\":333.2,\"wtq_lbft\":255.1,\"wtq_ci_low\":251.0,\"wtq_ci_high\":259.2,\"ctq_lbft\":296.6,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":152.12,\"whp\":286.3,\"whp_ci_low\":280.0,\"whp_ci_high\":292.6,\"bhp\":332.9,\"wtq_lbft\":252.7,\"wtq_ci_low\":247.2,\"wtq_ci_high\":258.3,\"ctq_lbft\":293.9,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":151.88,\"whp\":285.9,\"whp_ci_low\":277.0,\"whp_ci_high\":294.8,\"bhp\":332.4,\"wtq_lbft\":250.2,\"wtq_ci_low\":242.4,\"wtq_ci_high\":258.0,\"ctq_lbft\":291.0,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":151.54,\"whp\":285.2,\"whp_ci_low\":273.7,\"whp_ci_high\":296.7,\"bhp\":331.7,\"wtq_lbft\":247.6,\"wtq_ci_low\":237.6,\"wtq_ci_high\":257.6,\"ctq_lbft\":287.9,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":151.14,\"whp\":284.5,\"whp_ci_low\":271.3,\"whp_ci_high\":297.7,\"bhp\":330.8,\"wtq_lbft\":244.9,\"wtq_ci_low\":233.6,\"wtq_ci_high\":256.3,\"ctq_lbft\":284.8,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":150.55,\"whp\":283.4,\"whp_ci_low\":270.2,\"whp_ci_high\":296.5,\"bhp\":329.5,\"wtq_lbft\":242.0,\"wtq_ci_low\":230.8,\"wtq_ci_high\":253.2,\"ctq_lbft\":281.4,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":149.12,\"whp\":280.7,\"whp_ci_low\":269.6,\"whp_ci_high\":291.8,\"bhp\":326.4,\"wtq_lbft\":237.8,\"wtq_ci_low\":228.4,\"wtq_ci_high\":247.1,\"ctq_lbft\":276.5,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":147.23,\"whp\":277.1,\"whp_ci_low\":269.2,\"whp_ci_high\":285.1,\"bhp\":322.2,\"wtq_lbft\":232.9,\"wtq_ci_low\":226.2,\"wtq_ci_high\":239.6,\"ctq_lbft\":270.8,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":145.43,\"whp\":273.7,\"whp_ci_low\":268.9,\"whp_ci_high\":278.6,\"bhp\":318.3,\"wtq_lbft\":228.2,\"wtq_ci_low\":224.2,\"wtq_ci_high\":232.2,\"ctq_lbft\":265.4,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":144.27,\"whp\":271.6,\"whp_ci_low\":268.8,\"whp_ci_high\":274.3,\"bhp\":315.8,\"wtq_lbft\":224.6,\"wtq_ci_low\":222.3,\"wtq_ci_high\":226.9,\"ctq_lbft\":261.2,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":144.21,\"whp\":271.4,\"whp_ci_low\":269.0,\"whp_ci_high\":273.9,\"bhp\":315.6,\"wtq_lbft\":222.8,\"wtq_ci_low\":220.8,\"wtq_ci_high\":224.8,\"ctq_lbft\":259.0,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":144.98,\"whp\":272.9,\"whp_ci_low\":270.3,\"whp_ci_high\":275.4,\"bhp\":317.3,\"wtq_lbft\":222.2,\"wtq_ci_low\":220.1,\"wtq_ci_high\":224.3,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":146.23,\"whp\":275.2,\"whp_ci_low\":272.5,\"whp_ci_high\":278.0,\"bhp\":320.0,\"wtq_lbft\":222.4,\"wtq_ci_low\":220.2,\"wtq_ci_high\":224.6,\"ctq_lbft\":258.6,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":147.68,\"whp\":278.0,\"whp_ci_low\":275.0,\"whp_ci_high\":280.9,\"bhp\":323.2,\"wtq_lbft\":222.9,\"wtq_ci_low\":220.5,\"wtq_ci_high\":225.3,\"ctq_lbft\":259.2,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":149.06,\"whp\":280.6,\"whp_ci_low\":277.3,\"whp_ci_high\":283.8,\"bhp\":326.2,\"wtq_lbft\":223.3,\"wtq_ci_low\":220.7,\"wtq_ci_high\":225.8,\"ctq_lbft\":259.6,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":150.14,\"whp\":282.6,\"whp_ci_low\":279.0,\"whp_ci_high\":286.2,\"bhp\":328.6,\"wtq_lbft\":223.2,\"wtq_ci_low\":220.4,\"wtq_ci_high\":226.0,\"ctq_lbft\":259.5,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":151.17,\"whp\":284.5,\"whp_ci_low\":280.3,\"whp_ci_high\":288.7,\"bhp\":330.8,\"wtq_lbft\":223.0,\"wtq_ci_low\":219.8,\"wtq_ci_high\":226.3,\"ctq_lbft\":259.4,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":152.17,\"whp\":286.4,\"whp_ci_low\":281.5,\"whp_ci_high\":291.4,\"bhp\":333.1,\"wtq_lbft\":222.9,\"wtq_ci_low\":219.0,\"wtq_ci_high\":226.7,\"ctq_lbft\":259.1,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":153.12,\"whp\":288.2,\"whp_ci_low\":282.5,\"whp_ci_high\":293.9,\"bhp\":335.1,\"wtq_lbft\":222.6,\"wtq_ci_low\":218.2,\"wtq_ci_high\":227.0,\"ctq_lbft\":258.8,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":153.98,\"whp\":289.8,\"whp_ci_low\":283.7,\"whp_ci_high\":296.0,\"bhp\":337.0,\"wtq_lbft\":222.2,\"wtq_ci_low\":217.5,\"wtq_ci_high\":226.9,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":154.75,\"whp\":291.3,\"whp_ci_low\":285.1,\"whp_ci_high\":297.4,\"bhp\":338.7,\"wtq_lbft\":221.7,\"wtq_ci_low\":217.0,\"wtq_ci_high\":226.4,\"ctq_lbft\":257.8,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":155.55,\"whp\":292.8,\"whp_ci_low\":287.0,\"whp_ci_high\":298.6,\"bhp\":340.4,\"wtq_lbft\":221.3,\"wtq_ci_low\":216.9,\"wtq_ci_high\":225.6,\"ctq_lbft\":257.3,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":156.32,\"whp\":294.2,\"whp_ci_low\":289.0,\"whp_ci_high\":299.5,\"bhp\":342.1,\"wtq_lbft\":220.8,\"wtq_ci_low\":216.8,\"wtq_ci_high\":224.7,\"ctq_lbft\":256.7,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":156.94,\"whp\":295.4,\"whp_ci_low\":290.7,\"whp_ci_high\":300.1,\"bhp\":343.5,\"wtq_lbft\":220.1,\"wtq_ci_low\":216.6,\"wtq_ci_high\":223.5,\"ctq_lbft\":255.9,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":157.31,\"whp\":296.1,\"whp_ci_low\":291.9,\"whp_ci_high\":300.2,\"bhp\":344.3,\"wtq_lbft\":219.0,\"wtq_ci_low\":215.9,\"wtq_ci_high\":222.1,\"ctq_lbft\":254.7,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":157.31,\"whp\":296.1,\"whp_ci_low\":292.2,\"whp_ci_high\":300.0,\"bhp\":344.3,\"wtq_lbft\":217.5,\"wtq_ci_low\":214.6,\"wtq_ci_high\":220.3,\"ctq_lbft\":252.9,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":156.94,\"whp\":295.4,\"whp_ci_low\":291.8,\"whp_ci_high\":299.0,\"bhp\":343.5,\"wtq_lbft\":215.5,\"wtq_ci_low\":212.8,\"wtq_ci_high\":218.1,\"ctq_lbft\":250.6,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":156.33,\"whp\":294.3,\"whp_ci_low\":290.8,\"whp_ci_high\":297.7,\"bhp\":342.2,\"wtq_lbft\":213.2,\"wtq_ci_low\":210.7,\"wtq_ci_high\":215.6,\"ctq_lbft\":247.9,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":155.63,\"whp\":292.9,\"whp_ci_low\":289.7,\"whp_ci_high\":296.2,\"bhp\":340.6,\"wtq_lbft\":210.7,\"wtq_ci_low\":208.4,\"wtq_ci_high\":213.1,\"ctq_lbft\":245.1,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":154.95,\"whp\":291.7,\"whp_ci_low\":288.5,\"whp_ci_high\":294.8,\"bhp\":339.1,\"wtq_lbft\":208.4,\"wtq_ci_low\":206.2,\"wtq_ci_high\":210.7,\"ctq_lbft\":242.3,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":154.42,\"whp\":290.6,\"whp_ci_low\":287.5,\"whp_ci_high\":293.8,\"bhp\":338.0,\"wtq_lbft\":206.3,\"wtq_ci_low\":204.0,\"wtq_ci_high\":208.5,\"ctq_lbft\":239.9,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":153.91,\"whp\":289.7,\"whp_ci_low\":286.2,\"whp_ci_high\":293.2,\"bhp\":336.9,\"wtq_lbft\":204.2,\"wtq_ci_low\":201.8,\"wtq_ci_high\":206.7,\"ctq_lbft\":237.5,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":153.42,\"whp\":288.8,\"whp_ci_low\":284.7,\"whp_ci_high\":292.8,\"bhp\":335.8,\"wtq_lbft\":202.2,\"wtq_ci_low\":199.4,\"wtq_ci_high\":205.0,\"ctq_lbft\":235.1,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":152.93,\"whp\":287.8,\"whp_ci_low\":283.0,\"whp_ci_high\":292.7,\"bhp\":334.7,\"wtq_lbft\":200.2,\"wtq_ci_low\":196.9,\"wtq_ci_high\":203.6,\"ctq_lbft\":232.8,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":152.45,\"whp\":287.0,\"whp_ci_low\":281.2,\"whp_ci_high\":292.7,\"bhp\":333.7,\"wtq_lbft\":198.3,\"wtq_ci_low\":194.3,\"wtq_ci_high\":202.3,\"ctq_lbft\":230.6,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":54,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":107,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":90,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":79,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":57,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 150 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 387 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"284 WHP (-2.2% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 592 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-2.2%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: +1.11% | k_raw: 0.00049\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta +1.11% (limit <= +3.0%); unconstrained k_aero within 0.4% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +1.04%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +1.04% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.02% | Gear Lock: 0.59%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.02% (limit +/-0.50%); gear ratios match declared transmission within 0.59%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: +0.5%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +0.5%.\"}]},\"motec_i2pro_csv\":{\"session_id\":\"ad24b6d0\",\"session_label\":\"MoTeC i2 Pro (C125 / M150 20Hz)\",\"detected_platform\":\"MoTeC i2 Pro (CSV)\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3965.5,\"elevation_delta_m\":49.0,\"max_climb_pct\":16.6,\"max_drop_pct\":-13.2,\"sample_rate_hz\":20.0,\"total_samples\":15272,\"wot_samples\":735,\"solve_time_ms\":115.2,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000493,\"k_aero_se_m_inv\":1.7e-05,\"k_aero_unconstrained_m_inv\":0.000495,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.19,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":158.12,\"peak_spec_se_w_kg\":0.8,\"peak_whp\":297.6,\"peak_whp_rounded\":298,\"peak_bhp_rounded\":346,\"peak_wtq_lbft\":257.6,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":236.7,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":146.36,\"nasa_6pt_whp\":275.5,\"nasa_6pt_whp_rounded\":275,\"nasa_6pt_bhp_rounded\":320,\"certified_whp\":275.5,\"certified_whp_rounded\":275,\"base_wt_hp\":11.25,\"adjusted_wt_hp\":10.85,\"margin_wt_hp\":-1.15,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.85 : 1 is below ST4 / TT4 minimum 12.00 : 1 (275 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Ground Speed\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"GPS Latitude, GPS Longitude\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"GPS Altitude\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"GPS Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine RPM\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle Pos\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake Pres Front\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"G Force Lat\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.26,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.49,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.98,\"relative_ratio\":1.7,\"sample_count\":3552,\"inertia_gamma\":0.14},{\"gear\":4,\"rpm_per_kmh\":43.08,\"relative_ratio\":1.25,\"sample_count\":7695,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.6,\"relative_ratio\":1.0,\"sample_count\":1600,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":5375,\"p_spec_w_kg\":134.22,\"p_spec_se_w_kg\":1.33,\"whp\":252.6,\"whp_ci_low\":247.7,\"whp_ci_high\":257.5,\"bhp\":293.8,\"wtq_lbft\":246.9,\"wtq_ci_low\":242.1,\"wtq_ci_high\":251.7,\"ctq_lbft\":287.0,\"sample_count\":22,\"is_nasa_6pt\":false,\"v_mean_ms\":33.762,\"v_cube_mean\":42652.66,\"hdg_sin\":-0.3782,\"hdg_cos\":0.5207,\"gear3_whp\":243.8,\"gear3_wtq\":238.2,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4423,\"gear3_hdg_cos\":0.8957,\"gear4_whp\":256.4,\"gear4_wtq\":250.5,\"gear4_count\":11,\"gear4_hdg_sin\":-0.5681,\"gear4_hdg_cos\":0.823,\"gear5_whp\":257.7,\"gear5_wtq\":251.8,\"gear5_count\":4,\"gear5_hdg_sin\":0.2563,\"gear5_hdg_cos\":-0.9666},{\"rpm\":5625,\"p_spec_w_kg\":137.21,\"p_spec_se_w_kg\":2.05,\"whp\":258.3,\"whp_ci_low\":250.7,\"whp_ci_high\":265.8,\"bhp\":300.3,\"wtq_lbft\":241.1,\"wtq_ci_low\":234.1,\"wtq_ci_high\":248.2,\"ctq_lbft\":280.4,\"sample_count\":70,\"is_nasa_6pt\":true,\"v_mean_ms\":40.158,\"v_cube_mean\":70090.36,\"hdg_sin\":-0.0649,\"hdg_cos\":-0.2133,\"gear3_whp\":251.3,\"gear3_wtq\":234.6,\"gear3_count\":10,\"gear3_hdg_sin\":-0.3978,\"gear3_hdg_cos\":0.9161,\"gear4_whp\":227.9,\"gear4_wtq\":212.8,\"gear4_count\":19,\"gear4_hdg_sin\":-0.5696,\"gear4_hdg_cos\":0.8215,\"gear5_whp\":274.0,\"gear5_wtq\":255.8,\"gear5_count\":41,\"gear5_hdg_sin\":0.2502,\"gear5_hdg_cos\":-0.9682},{\"rpm\":5875,\"p_spec_w_kg\":153.11,\"p_spec_se_w_kg\":0.9,\"whp\":288.2,\"whp_ci_low\":284.9,\"whp_ci_high\":291.5,\"bhp\":335.1,\"wtq_lbft\":257.6,\"wtq_ci_low\":254.7,\"wtq_ci_high\":260.6,\"ctq_lbft\":299.6,\"sample_count\":111,\"is_nasa_6pt\":false,\"v_mean_ms\":44.543,\"v_cube_mean\":93530.78,\"hdg_sin\":0.1596,\"hdg_cos\":-0.6965,\"gear3_whp\":260.3,\"gear3_wtq\":232.7,\"gear3_count\":14,\"gear3_hdg_sin\":-0.3854,\"gear3_hdg_cos\":0.9212,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":293.0,\"gear5_wtq\":261.9,\"gear5_count\":95,\"gear5_hdg_sin\":0.2556,\"gear5_hdg_cos\":-0.9667},{\"rpm\":6125,\"p_spec_w_kg\":148.49,\"p_spec_se_w_kg\":2.47,\"whp\":279.5,\"whp_ci_low\":270.4,\"whp_ci_high\":288.6,\"bhp\":325.0,\"wtq_lbft\":239.7,\"wtq_ci_low\":231.8,\"wtq_ci_high\":247.5,\"ctq_lbft\":278.7,\"sample_count\":20,\"is_nasa_6pt\":true,\"v_mean_ms\":35.781,\"v_cube_mean\":55355.49,\"hdg_sin\":-0.1542,\"hdg_cos\":0.2541,\"gear3_whp\":265.6,\"gear3_wtq\":227.7,\"gear3_count\":13,\"gear3_hdg_sin\":-0.3788,\"gear3_hdg_cos\":0.9103,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":305.3,\"gear5_wtq\":261.8,\"gear5_count\":7,\"gear5_hdg_sin\":0.2629,\"gear5_hdg_cos\":-0.9646},{\"rpm\":6375,\"p_spec_w_kg\":144.45,\"p_spec_se_w_kg\":0.43,\"whp\":271.9,\"whp_ci_low\":270.3,\"whp_ci_high\":273.5,\"bhp\":316.1,\"wtq_lbft\":224.0,\"wtq_ci_low\":222.7,\"wtq_ci_high\":225.3,\"ctq_lbft\":260.5,\"sample_count\":19,\"is_nasa_6pt\":false,\"v_mean_ms\":30.111,\"v_cube_mean\":27309.67,\"hdg_sin\":-0.3581,\"hdg_cos\":0.9177,\"gear3_whp\":271.9,\"gear3_wtq\":224.0,\"gear3_count\":19,\"gear3_hdg_sin\":-0.3581,\"gear3_hdg_cos\":0.9177,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":150.34,\"p_spec_se_w_kg\":0.7,\"whp\":283.0,\"whp_ci_low\":280.4,\"whp_ci_high\":285.6,\"bhp\":329.0,\"wtq_lbft\":224.3,\"wtq_ci_low\":222.3,\"wtq_ci_high\":226.4,\"ctq_lbft\":260.9,\"sample_count\":35,\"is_nasa_6pt\":true,\"v_mean_ms\":33.688,\"v_cube_mean\":40631.56,\"hdg_sin\":-0.2553,\"hdg_cos\":0.7873,\"gear3_whp\":280.5,\"gear3_wtq\":222.4,\"gear3_count\":28,\"gear3_hdg_sin\":-0.1082,\"gear3_hdg_cos\":0.8502,\"gear4_whp\":292.9,\"gear4_wtq\":232.2,\"gear4_count\":7,\"gear4_hdg_sin\":-0.844,\"gear4_hdg_cos\":0.5359,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":155.19,\"p_spec_se_w_kg\":1.14,\"whp\":292.1,\"whp_ci_low\":287.9,\"whp_ci_high\":296.3,\"bhp\":339.7,\"wtq_lbft\":223.2,\"wtq_ci_low\":219.9,\"wtq_ci_high\":226.4,\"ctq_lbft\":259.5,\"sample_count\":116,\"is_nasa_6pt\":false,\"v_mean_ms\":40.811,\"v_cube_mean\":71467.1,\"hdg_sin\":-0.3689,\"hdg_cos\":0.4005,\"gear3_whp\":288.6,\"gear3_wtq\":220.5,\"gear3_count\":35,\"gear3_hdg_sin\":-0.0355,\"gear3_hdg_cos\":0.8026,\"gear4_whp\":293.6,\"gear4_wtq\":224.3,\"gear4_count\":81,\"gear4_hdg_sin\":-0.513,\"gear4_hdg_cos\":0.2268,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":158.12,\"p_spec_se_w_kg\":0.8,\"whp\":297.6,\"whp_ci_low\":294.7,\"whp_ci_high\":300.6,\"bhp\":346.1,\"wtq_lbft\":219.4,\"wtq_ci_low\":217.2,\"wtq_ci_high\":221.6,\"ctq_lbft\":255.1,\"sample_count\":163,\"is_nasa_6pt\":true,\"v_mean_ms\":42.767,\"v_cube_mean\":81711.07,\"hdg_sin\":-0.5891,\"hdg_cos\":0.5422,\"gear3_whp\":291.7,\"gear3_wtq\":215.0,\"gear3_count\":43,\"gear3_hdg_sin\":-0.055,\"gear3_hdg_cos\":0.7891,\"gear4_whp\":299.7,\"gear4_wtq\":220.9,\"gear4_count\":120,\"gear4_hdg_sin\":-0.7804,\"gear4_hdg_cos\":0.4537,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":155.46,\"p_spec_se_w_kg\":0.56,\"whp\":292.6,\"whp_ci_low\":290.5,\"whp_ci_high\":294.7,\"bhp\":340.3,\"wtq_lbft\":208.4,\"wtq_ci_low\":206.9,\"wtq_ci_high\":209.9,\"ctq_lbft\":242.3,\"sample_count\":132,\"is_nasa_6pt\":false,\"v_mean_ms\":44.841,\"v_cube_mean\":93744.19,\"hdg_sin\":-0.6875,\"hdg_cos\":0.4346,\"gear3_whp\":298.5,\"gear3_wtq\":212.6,\"gear3_count\":29,\"gear3_hdg_sin\":0.044,\"gear3_hdg_cos\":0.3834,\"gear4_whp\":290.9,\"gear4_wtq\":207.2,\"gear4_count\":103,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.449,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":149.79,\"p_spec_se_w_kg\":1.17,\"whp\":281.9,\"whp_ci_low\":277.6,\"whp_ci_high\":286.3,\"bhp\":327.8,\"wtq_lbft\":194.2,\"wtq_ci_low\":191.2,\"wtq_ci_high\":197.2,\"ctq_lbft\":225.8,\"sample_count\":47,\"is_nasa_6pt\":true,\"v_mean_ms\":46.807,\"v_cube_mean\":105265.54,\"hdg_sin\":-0.6485,\"hdg_cos\":0.2843,\"gear3_whp\":299.5,\"gear3_wtq\":206.3,\"gear3_count\":7,\"gear3_hdg_sin\":0.7493,\"gear3_hdg_cos\":-0.6622,\"gear4_whp\":278.9,\"gear4_wtq\":192.1,\"gear4_count\":40,\"gear4_hdg_sin\":-0.8931,\"gear4_hdg_cos\":0.4499,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5400,\"p_spec_w_kg\":134.26,\"whp\":252.7,\"whp_ci_low\":247.2,\"whp_ci_high\":258.2,\"bhp\":293.8,\"wtq_lbft\":245.8,\"wtq_ci_low\":240.5,\"wtq_ci_high\":251.1,\"ctq_lbft\":285.8,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":134.55,\"whp\":253.3,\"whp_ci_low\":246.9,\"whp_ci_high\":259.6,\"bhp\":294.5,\"wtq_lbft\":244.1,\"wtq_ci_low\":237.9,\"wtq_ci_high\":250.2,\"ctq_lbft\":283.8,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":135.09,\"whp\":254.3,\"whp_ci_low\":247.3,\"whp_ci_high\":261.2,\"bhp\":295.7,\"wtq_lbft\":242.8,\"wtq_ci_low\":236.1,\"wtq_ci_high\":249.5,\"ctq_lbft\":282.3,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":135.83,\"whp\":255.7,\"whp_ci_low\":248.3,\"whp_ci_high\":263.0,\"bhp\":297.3,\"wtq_lbft\":241.9,\"wtq_ci_low\":235.0,\"wtq_ci_high\":248.9,\"ctq_lbft\":281.3,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":136.72,\"whp\":257.3,\"whp_ci_low\":249.8,\"whp_ci_high\":264.9,\"bhp\":299.2,\"wtq_lbft\":241.3,\"wtq_ci_low\":234.3,\"wtq_ci_high\":248.4,\"ctq_lbft\":280.6,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":138.06,\"whp\":259.9,\"whp_ci_low\":252.4,\"whp_ci_high\":267.3,\"bhp\":302.2,\"wtq_lbft\":241.6,\"wtq_ci_low\":234.7,\"wtq_ci_high\":248.5,\"ctq_lbft\":280.9,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":141.38,\"whp\":266.1,\"whp_ci_low\":259.5,\"whp_ci_high\":272.8,\"bhp\":309.4,\"wtq_lbft\":245.2,\"wtq_ci_low\":239.1,\"wtq_ci_high\":251.3,\"ctq_lbft\":285.1,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":145.79,\"whp\":274.4,\"whp_ci_low\":269.0,\"whp_ci_high\":279.8,\"bhp\":319.1,\"wtq_lbft\":250.6,\"wtq_ci_low\":245.7,\"wtq_ci_high\":255.6,\"ctq_lbft\":291.4,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":149.99,\"whp\":282.3,\"whp_ci_low\":278.1,\"whp_ci_high\":286.6,\"bhp\":328.3,\"wtq_lbft\":255.7,\"wtq_ci_low\":251.8,\"wtq_ci_high\":259.5,\"ctq_lbft\":297.3,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":152.71,\"whp\":287.4,\"whp_ci_low\":284.0,\"whp_ci_high\":290.9,\"bhp\":334.2,\"wtq_lbft\":258.1,\"wtq_ci_low\":255.0,\"wtq_ci_high\":261.2,\"ctq_lbft\":300.1,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":153.02,\"whp\":288.0,\"whp_ci_low\":284.5,\"whp_ci_high\":291.5,\"bhp\":334.9,\"wtq_lbft\":256.4,\"wtq_ci_low\":253.3,\"wtq_ci_high\":259.5,\"ctq_lbft\":298.1,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":152.38,\"whp\":286.8,\"whp_ci_low\":282.2,\"whp_ci_high\":291.4,\"bhp\":333.5,\"wtq_lbft\":253.2,\"wtq_ci_low\":249.1,\"wtq_ci_high\":257.2,\"ctq_lbft\":294.4,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":151.34,\"whp\":284.9,\"whp_ci_low\":278.6,\"whp_ci_high\":291.1,\"bhp\":331.2,\"wtq_lbft\":249.3,\"wtq_ci_low\":243.9,\"wtq_ci_high\":254.8,\"ctq_lbft\":289.9,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":150.12,\"whp\":282.6,\"whp_ci_low\":274.7,\"whp_ci_high\":290.4,\"bhp\":328.6,\"wtq_lbft\":245.3,\"wtq_ci_low\":238.5,\"wtq_ci_high\":252.1,\"ctq_lbft\":285.2,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":148.97,\"whp\":280.4,\"whp_ci_low\":271.4,\"whp_ci_high\":289.3,\"bhp\":326.0,\"wtq_lbft\":241.4,\"wtq_ci_low\":233.7,\"wtq_ci_high\":249.1,\"ctq_lbft\":280.7,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":148.03,\"whp\":278.6,\"whp_ci_low\":269.7,\"whp_ci_high\":287.5,\"bhp\":324.0,\"wtq_lbft\":237.9,\"wtq_ci_low\":230.3,\"wtq_ci_high\":245.5,\"ctq_lbft\":276.7,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":146.98,\"whp\":276.7,\"whp_ci_low\":269.2,\"whp_ci_high\":284.1,\"bhp\":321.7,\"wtq_lbft\":234.4,\"wtq_ci_low\":228.0,\"wtq_ci_high\":240.7,\"ctq_lbft\":272.5,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":145.93,\"whp\":274.7,\"whp_ci_low\":269.3,\"whp_ci_high\":280.0,\"bhp\":319.4,\"wtq_lbft\":230.8,\"wtq_ci_low\":226.3,\"wtq_ci_high\":235.3,\"ctq_lbft\":268.4,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":145.05,\"whp\":273.0,\"whp_ci_low\":269.8,\"whp_ci_high\":276.2,\"bhp\":317.5,\"wtq_lbft\":227.6,\"wtq_ci_low\":224.9,\"wtq_ci_high\":230.3,\"ctq_lbft\":264.7,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":144.52,\"whp\":272.0,\"whp_ci_low\":270.2,\"whp_ci_high\":273.8,\"bhp\":316.3,\"wtq_lbft\":225.0,\"wtq_ci_low\":223.5,\"wtq_ci_high\":226.5,\"ctq_lbft\":261.6,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":144.57,\"whp\":272.1,\"whp_ci_low\":270.5,\"whp_ci_high\":273.7,\"bhp\":316.4,\"wtq_lbft\":223.3,\"wtq_ci_low\":222.0,\"wtq_ci_high\":224.6,\"ctq_lbft\":259.7,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":145.39,\"whp\":273.6,\"whp_ci_low\":271.9,\"whp_ci_high\":275.4,\"bhp\":318.2,\"wtq_lbft\":222.8,\"wtq_ci_low\":221.4,\"wtq_ci_high\":224.2,\"ctq_lbft\":259.1,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":146.73,\"whp\":276.2,\"whp_ci_low\":274.3,\"whp_ci_high\":278.1,\"bhp\":321.1,\"wtq_lbft\":223.2,\"wtq_ci_low\":221.6,\"wtq_ci_high\":224.7,\"ctq_lbft\":259.5,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":148.29,\"whp\":279.1,\"whp_ci_low\":276.9,\"whp_ci_high\":281.3,\"bhp\":324.5,\"wtq_lbft\":223.8,\"wtq_ci_low\":222.0,\"wtq_ci_high\":225.6,\"ctq_lbft\":260.2,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":149.75,\"whp\":281.9,\"whp_ci_low\":279.4,\"whp_ci_high\":284.3,\"bhp\":327.7,\"wtq_lbft\":224.3,\"wtq_ci_low\":222.3,\"wtq_ci_high\":226.3,\"ctq_lbft\":260.8,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":150.88,\"whp\":284.0,\"whp_ci_low\":281.2,\"whp_ci_high\":286.7,\"bhp\":330.2,\"wtq_lbft\":224.3,\"wtq_ci_low\":222.1,\"wtq_ci_high\":226.5,\"ctq_lbft\":260.8,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":151.94,\"whp\":286.0,\"whp_ci_low\":282.9,\"whp_ci_high\":289.1,\"bhp\":332.5,\"wtq_lbft\":224.2,\"wtq_ci_low\":221.7,\"wtq_ci_high\":226.6,\"ctq_lbft\":260.7,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":152.98,\"whp\":287.9,\"whp_ci_low\":284.4,\"whp_ci_high\":291.5,\"bhp\":334.8,\"wtq_lbft\":224.0,\"wtq_ci_low\":221.3,\"wtq_ci_high\":226.8,\"ctq_lbft\":260.5,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":153.95,\"whp\":289.8,\"whp_ci_low\":285.8,\"whp_ci_high\":293.7,\"bhp\":336.9,\"wtq_lbft\":223.8,\"wtq_ci_low\":220.8,\"wtq_ci_high\":226.8,\"ctq_lbft\":260.2,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":154.81,\"whp\":291.4,\"whp_ci_low\":287.2,\"whp_ci_high\":295.6,\"bhp\":338.8,\"wtq_lbft\":223.4,\"wtq_ci_low\":220.2,\"wtq_ci_high\":226.6,\"ctq_lbft\":259.8,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":155.57,\"whp\":292.8,\"whp_ci_low\":288.6,\"whp_ci_high\":297.0,\"bhp\":340.5,\"wtq_lbft\":222.9,\"wtq_ci_low\":219.7,\"wtq_ci_high\":226.1,\"ctq_lbft\":259.2,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":156.36,\"whp\":294.3,\"whp_ci_low\":290.3,\"whp_ci_high\":298.3,\"bhp\":342.2,\"wtq_lbft\":222.4,\"wtq_ci_low\":219.4,\"wtq_ci_high\":225.4,\"ctq_lbft\":258.6,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":157.11,\"whp\":295.7,\"whp_ci_low\":292.0,\"whp_ci_high\":299.4,\"bhp\":343.9,\"wtq_lbft\":221.9,\"wtq_ci_low\":219.1,\"wtq_ci_high\":224.7,\"ctq_lbft\":258.0,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":157.72,\"whp\":296.9,\"whp_ci_low\":293.5,\"whp_ci_high\":300.2,\"bhp\":345.2,\"wtq_lbft\":221.2,\"wtq_ci_low\":218.6,\"wtq_ci_high\":223.7,\"ctq_lbft\":257.2,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":158.07,\"whp\":297.5,\"whp_ci_low\":294.5,\"whp_ci_high\":300.6,\"bhp\":346.0,\"wtq_lbft\":220.1,\"wtq_ci_low\":217.8,\"wtq_ci_high\":222.4,\"ctq_lbft\":255.9,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":158.08,\"whp\":297.5,\"whp_ci_low\":294.7,\"whp_ci_high\":300.4,\"bhp\":346.0,\"wtq_lbft\":218.6,\"wtq_ci_low\":216.5,\"wtq_ci_high\":220.6,\"ctq_lbft\":254.1,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":157.77,\"whp\":297.0,\"whp_ci_low\":294.4,\"whp_ci_high\":299.6,\"bhp\":345.3,\"wtq_lbft\":216.6,\"wtq_ci_low\":214.7,\"wtq_ci_high\":218.5,\"ctq_lbft\":251.9,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":157.24,\"whp\":296.0,\"whp_ci_low\":293.6,\"whp_ci_high\":298.4,\"bhp\":344.1,\"wtq_lbft\":214.4,\"wtq_ci_low\":212.7,\"wtq_ci_high\":216.1,\"ctq_lbft\":249.3,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":156.57,\"whp\":294.7,\"whp_ci_low\":292.5,\"whp_ci_high\":296.9,\"bhp\":342.7,\"wtq_lbft\":212.0,\"wtq_ci_low\":210.4,\"wtq_ci_high\":213.6,\"ctq_lbft\":246.5,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":155.83,\"whp\":293.3,\"whp_ci_low\":291.2,\"whp_ci_high\":295.4,\"bhp\":341.1,\"wtq_lbft\":209.6,\"wtq_ci_low\":208.1,\"wtq_ci_high\":211.1,\"ctq_lbft\":243.7,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":155.08,\"whp\":291.9,\"whp_ci_low\":289.8,\"whp_ci_high\":294.0,\"bhp\":339.4,\"wtq_lbft\":207.2,\"wtq_ci_low\":205.7,\"wtq_ci_high\":208.7,\"ctq_lbft\":240.9,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":154.16,\"whp\":290.2,\"whp_ci_low\":287.8,\"whp_ci_high\":292.5,\"bhp\":337.4,\"wtq_lbft\":204.6,\"wtq_ci_low\":202.9,\"wtq_ci_high\":206.2,\"ctq_lbft\":237.9,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":153.07,\"whp\":288.1,\"whp_ci_low\":285.4,\"whp_ci_high\":290.8,\"bhp\":335.0,\"wtq_lbft\":201.8,\"wtq_ci_low\":199.9,\"wtq_ci_high\":203.7,\"ctq_lbft\":234.6,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":151.84,\"whp\":285.8,\"whp_ci_low\":282.5,\"whp_ci_high\":289.1,\"bhp\":332.3,\"wtq_lbft\":198.8,\"wtq_ci_low\":196.5,\"wtq_ci_high\":201.1,\"ctq_lbft\":231.2,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":150.5,\"whp\":283.3,\"whp_ci_low\":279.3,\"whp_ci_high\":287.2,\"bhp\":329.4,\"wtq_lbft\":195.8,\"wtq_ci_low\":193.0,\"wtq_ci_high\":198.5,\"ctq_lbft\":227.6,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.75,\"lap_time_formatted\":\"1:50.75\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3981.5,\"integrated_v_distance_m\":3983.2,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":104,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3964.3,\"integrated_v_distance_m\":3964.5,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":205,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3974.1,\"integrated_v_distance_m\":3970.0,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":167,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3973.1,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":149,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3964.6,\"integrated_v_distance_m\":3965.5,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":110,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.05,\"lap_time_formatted\":\"1:52.05\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 164 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 735 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"284 WHP (-2.4% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 1,191 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-2.4%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: -1.73% | k_raw: 0.00050\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta -1.73% (limit <= +3.0%); unconstrained k_aero within 1.3% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +0.90%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +0.90% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.02% | Gear Lock: 0.59%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.02% (limit +/-0.50%); gear ratios match declared transmission within 0.59%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: +0.8%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +0.8%.\"}]},\"garmin_catalyst_csv\":{\"session_id\":\"eea6d38c\",\"session_label\":\"Garmin Catalyst + OBDII/CAN Bridge\",\"detected_platform\":\"Garmin Catalyst (OBD/CSV)\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.0,\"max_climb_pct\":16.1,\"max_drop_pct\":-13.2,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":387,\"solve_time_ms\":73.2,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000488,\"k_aero_se_m_inv\":2.4e-05,\"k_aero_unconstrained_m_inv\":0.000487,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.177,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":157.36,\"peak_spec_se_w_kg\":1.08,\"peak_whp\":296.2,\"peak_whp_rounded\":296,\"peak_bhp_rounded\":344,\"peak_wtq_lbft\":256.2,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":236.0,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":146.49,\"nasa_6pt_whp\":275.7,\"nasa_6pt_whp_rounded\":276,\"nasa_6pt_bhp_rounded\":321,\"certified_whp\":275.7,\"certified_whp_rounded\":276,\"base_wt_hp\":11.21,\"adjusted_wt_hp\":10.81,\"margin_wt_hp\":-1.19,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.81 : 1 is below ST4 / TT4 minimum 12.00 : 1 (276 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Speed (mph)\",\"source_unit\":\"mph\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Elevation (ft)\",\"source_unit\":\"ft\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"RPM\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle (%)\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake (psi)\",\"source_unit\":\"psi\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time (s)\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Lateral G\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering (deg)\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Lap Distance (m)\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel (%)\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.26,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.49,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.97,\"relative_ratio\":1.7,\"sample_count\":1710,\"inertia_gamma\":0.1399},{\"gear\":4,\"rpm_per_kmh\":43.08,\"relative_ratio\":1.25,\"sample_count\":3834,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.59,\"relative_ratio\":1.0,\"sample_count\":796,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":5375,\"p_spec_w_kg\":133.1,\"p_spec_se_w_kg\":1.73,\"whp\":250.5,\"whp_ci_low\":244.1,\"whp_ci_high\":256.9,\"bhp\":291.3,\"wtq_lbft\":244.8,\"wtq_ci_low\":238.6,\"wtq_ci_high\":251.0,\"ctq_lbft\":284.7,\"sample_count\":12,\"is_nasa_6pt\":false,\"v_mean_ms\":34.348,\"v_cube_mean\":44096.69,\"hdg_sin\":-0.3978,\"hdg_cos\":0.5437,\"gear3_whp\":243.4,\"gear3_wtq\":237.8,\"gear3_count\":3,\"gear3_hdg_sin\":-0.4387,\"gear3_hdg_cos\":0.8974,\"gear4_whp\":253.3,\"gear4_wtq\":247.5,\"gear4_count\":7,\"gear4_hdg_sin\":-0.5672,\"gear4_hdg_cos\":0.8236,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5625,\"p_spec_w_kg\":135.73,\"p_spec_se_w_kg\":3.0,\"whp\":255.5,\"whp_ci_low\":244.4,\"whp_ci_high\":266.5,\"bhp\":297.1,\"wtq_lbft\":238.5,\"wtq_ci_low\":228.2,\"wtq_ci_high\":248.9,\"ctq_lbft\":277.4,\"sample_count\":36,\"is_nasa_6pt\":true,\"v_mean_ms\":39.904,\"v_cube_mean\":68757.67,\"hdg_sin\":-0.0904,\"hdg_cos\":-0.1596,\"gear3_whp\":250.9,\"gear3_wtq\":234.3,\"gear3_count\":5,\"gear3_hdg_sin\":-0.3996,\"gear3_hdg_cos\":0.9153,\"gear4_whp\":226.1,\"gear4_wtq\":211.1,\"gear4_count\":11,\"gear4_hdg_sin\":-0.5688,\"gear4_hdg_cos\":0.822,\"gear5_whp\":272.8,\"gear5_wtq\":254.7,\"gear5_count\":20,\"gear5_hdg_sin\":0.2501,\"gear5_hdg_cos\":-0.9682},{\"rpm\":5875,\"p_spec_w_kg\":152.27,\"p_spec_se_w_kg\":1.18,\"whp\":286.6,\"whp_ci_low\":282.2,\"whp_ci_high\":291.0,\"bhp\":333.3,\"wtq_lbft\":256.2,\"wtq_ci_low\":252.3,\"wtq_ci_high\":260.1,\"ctq_lbft\":297.9,\"sample_count\":56,\"is_nasa_6pt\":false,\"v_mean_ms\":44.214,\"v_cube_mean\":92104.89,\"hdg_sin\":0.1491,\"hdg_cos\":-0.6652,\"gear3_whp\":261.9,\"gear3_wtq\":234.1,\"gear3_count\":8,\"gear3_hdg_sin\":-0.3854,\"gear3_hdg_cos\":0.9212,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":291.4,\"gear5_wtq\":260.5,\"gear5_count\":47,\"gear5_hdg_sin\":0.2557,\"gear5_hdg_cos\":-0.9667},{\"rpm\":6125,\"p_spec_w_kg\":150.92,\"p_spec_se_w_kg\":3.65,\"whp\":284.1,\"whp_ci_low\":270.6,\"whp_ci_high\":297.5,\"bhp\":330.3,\"wtq_lbft\":243.6,\"wtq_ci_low\":232.0,\"wtq_ci_high\":255.1,\"ctq_lbft\":283.2,\"sample_count\":12,\"is_nasa_6pt\":true,\"v_mean_ms\":37.117,\"v_cube_mean\":61342.56,\"hdg_sin\":-0.1342,\"hdg_cos\":0.1131,\"gear3_whp\":266.3,\"gear3_wtq\":228.3,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4221,\"gear3_hdg_cos\":0.8816,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":309.0,\"gear5_wtq\":265.0,\"gear5_count\":5,\"gear5_hdg_sin\":0.2688,\"gear5_hdg_cos\":-0.9629},{\"rpm\":6375,\"p_spec_w_kg\":144.1,\"p_spec_se_w_kg\":0.66,\"whp\":271.2,\"whp_ci_low\":268.8,\"whp_ci_high\":273.7,\"bhp\":315.4,\"wtq_lbft\":223.5,\"wtq_ci_low\":221.5,\"wtq_ci_high\":225.5,\"ctq_lbft\":259.8,\"sample_count\":9,\"is_nasa_6pt\":false,\"v_mean_ms\":30.104,\"v_cube_mean\":27290.56,\"hdg_sin\":-0.34,\"hdg_cos\":0.9287,\"gear3_whp\":271.2,\"gear3_wtq\":223.4,\"gear3_count\":9,\"gear3_hdg_sin\":-0.34,\"gear3_hdg_cos\":0.9287,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":149.63,\"p_spec_se_w_kg\":0.91,\"whp\":281.6,\"whp_ci_low\":278.3,\"whp_ci_high\":285.0,\"bhp\":327.5,\"wtq_lbft\":223.3,\"wtq_ci_low\":220.6,\"wtq_ci_high\":225.9,\"ctq_lbft\":259.6,\"sample_count\":19,\"is_nasa_6pt\":true,\"v_mean_ms\":34.379,\"v_cube_mean\":43540.77,\"hdg_sin\":-0.3014,\"hdg_cos\":0.7685,\"gear3_whp\":278.3,\"gear3_wtq\":220.6,\"gear3_count\":14,\"gear3_hdg_sin\":-0.1085,\"gear3_hdg_cos\":0.8503,\"gear4_whp\":290.9,\"gear4_wtq\":230.6,\"gear4_count\":5,\"gear4_hdg_sin\":-0.8418,\"gear4_hdg_cos\":0.5394,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":154.36,\"p_spec_se_w_kg\":1.68,\"whp\":290.5,\"whp_ci_low\":284.3,\"whp_ci_high\":296.7,\"bhp\":337.8,\"wtq_lbft\":222.0,\"wtq_ci_low\":217.2,\"wtq_ci_high\":226.7,\"ctq_lbft\":258.1,\"sample_count\":62,\"is_nasa_6pt\":false,\"v_mean_ms\":40.961,\"v_cube_mean\":72194.89,\"hdg_sin\":-0.3287,\"hdg_cos\":0.3519,\"gear3_whp\":286.1,\"gear3_wtq\":218.6,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0074,\"gear3_hdg_cos\":0.7848,\"gear4_whp\":292.3,\"gear4_wtq\":223.3,\"gear4_count\":44,\"gear4_hdg_sin\":-0.4601,\"gear4_hdg_cos\":0.1748,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":157.36,\"p_spec_se_w_kg\":1.08,\"whp\":296.2,\"whp_ci_low\":292.2,\"whp_ci_high\":300.2,\"bhp\":344.4,\"wtq_lbft\":218.3,\"wtq_ci_low\":215.4,\"wtq_ci_high\":221.3,\"ctq_lbft\":253.9,\"sample_count\":83,\"is_nasa_6pt\":true,\"v_mean_ms\":42.757,\"v_cube_mean\":81672.42,\"hdg_sin\":-0.5879,\"hdg_cos\":0.5522,\"gear3_whp\":289.1,\"gear3_wtq\":213.1,\"gear3_count\":22,\"gear3_hdg_sin\":-0.0009,\"gear3_hdg_cos\":0.742,\"gear4_whp\":298.7,\"gear4_wtq\":220.2,\"gear4_count\":61,\"gear4_hdg_sin\":-0.7996,\"gear4_hdg_cos\":0.4837,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":154.67,\"p_spec_se_w_kg\":0.85,\"whp\":291.1,\"whp_ci_low\":288.0,\"whp_ci_high\":294.2,\"bhp\":338.5,\"wtq_lbft\":207.3,\"wtq_ci_low\":205.1,\"wtq_ci_high\":209.5,\"ctq_lbft\":241.1,\"sample_count\":70,\"is_nasa_6pt\":false,\"v_mean_ms\":44.385,\"v_cube_mean\":91358.02,\"hdg_sin\":-0.6793,\"hdg_cos\":0.4553,\"gear3_whp\":296.1,\"gear3_wtq\":210.9,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0605,\"gear3_hdg_cos\":0.4733,\"gear4_whp\":289.4,\"gear4_wtq\":206.1,\"gear4_count\":52,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.4491,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":152.22,\"p_spec_se_w_kg\":1.69,\"whp\":286.5,\"whp_ci_low\":280.3,\"whp_ci_high\":292.7,\"bhp\":333.1,\"wtq_lbft\":197.3,\"wtq_ci_low\":193.1,\"wtq_ci_high\":201.6,\"ctq_lbft\":229.5,\"sample_count\":28,\"is_nasa_6pt\":true,\"v_mean_ms\":46.448,\"v_cube_mean\":103313.99,\"hdg_sin\":-0.5999,\"hdg_cos\":0.2511,\"gear3_whp\":304.6,\"gear3_wtq\":209.8,\"gear3_count\":5,\"gear3_hdg_sin\":0.7496,\"gear3_hdg_cos\":-0.6619,\"gear4_whp\":282.6,\"gear4_wtq\":194.7,\"gear4_count\":23,\"gear4_hdg_sin\":-0.8932,\"gear4_hdg_cos\":0.4496,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5400,\"p_spec_w_kg\":133.14,\"whp\":250.6,\"whp_ci_low\":243.2,\"whp_ci_high\":257.9,\"bhp\":291.4,\"wtq_lbft\":243.7,\"wtq_ci_low\":236.6,\"wtq_ci_high\":250.9,\"ctq_lbft\":283.4,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":133.39,\"whp\":251.1,\"whp_ci_low\":242.1,\"whp_ci_high\":260.0,\"bhp\":291.9,\"wtq_lbft\":241.9,\"wtq_ci_low\":233.4,\"wtq_ci_high\":250.5,\"ctq_lbft\":281.3,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":133.85,\"whp\":251.9,\"whp_ci_low\":241.9,\"whp_ci_high\":262.0,\"bhp\":293.0,\"wtq_lbft\":240.6,\"wtq_ci_low\":231.0,\"wtq_ci_high\":250.2,\"ctq_lbft\":279.7,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":134.5,\"whp\":253.2,\"whp_ci_low\":242.5,\"whp_ci_high\":263.9,\"bhp\":294.4,\"wtq_lbft\":239.6,\"wtq_ci_low\":229.4,\"wtq_ci_high\":249.7,\"ctq_lbft\":278.6,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":135.29,\"whp\":254.7,\"whp_ci_low\":243.6,\"whp_ci_high\":265.7,\"bhp\":296.1,\"wtq_lbft\":238.8,\"wtq_ci_low\":228.5,\"wtq_ci_high\":249.2,\"ctq_lbft\":277.7,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":136.57,\"whp\":257.0,\"whp_ci_low\":246.2,\"whp_ci_high\":267.9,\"bhp\":298.9,\"wtq_lbft\":238.9,\"wtq_ci_low\":228.8,\"wtq_ci_high\":249.0,\"ctq_lbft\":277.8,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":139.97,\"whp\":263.5,\"whp_ci_low\":253.8,\"whp_ci_high\":273.1,\"bhp\":306.3,\"wtq_lbft\":242.8,\"wtq_ci_low\":233.9,\"wtq_ci_high\":251.6,\"ctq_lbft\":282.3,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":144.57,\"whp\":272.1,\"whp_ci_low\":264.4,\"whp_ci_high\":279.8,\"bhp\":316.4,\"wtq_lbft\":248.5,\"wtq_ci_low\":241.5,\"wtq_ci_high\":255.6,\"ctq_lbft\":289.0,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":148.98,\"whp\":280.4,\"whp_ci_low\":274.6,\"whp_ci_high\":286.2,\"bhp\":326.1,\"wtq_lbft\":253.9,\"wtq_ci_low\":248.7,\"wtq_ci_high\":259.2,\"ctq_lbft\":295.3,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":151.85,\"whp\":285.8,\"whp_ci_low\":281.3,\"whp_ci_high\":290.4,\"bhp\":332.3,\"wtq_lbft\":256.6,\"wtq_ci_low\":252.5,\"wtq_ci_high\":260.7,\"ctq_lbft\":298.4,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":152.25,\"whp\":286.6,\"whp_ci_low\":282.0,\"whp_ci_high\":291.2,\"bhp\":333.2,\"wtq_lbft\":255.1,\"wtq_ci_low\":251.0,\"wtq_ci_high\":259.2,\"ctq_lbft\":296.6,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":152.12,\"whp\":286.3,\"whp_ci_low\":280.0,\"whp_ci_high\":292.6,\"bhp\":332.9,\"wtq_lbft\":252.7,\"wtq_ci_low\":247.2,\"wtq_ci_high\":258.3,\"ctq_lbft\":293.9,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":151.87,\"whp\":285.9,\"whp_ci_low\":276.9,\"whp_ci_high\":294.8,\"bhp\":332.4,\"wtq_lbft\":250.2,\"wtq_ci_low\":242.4,\"wtq_ci_high\":258.0,\"ctq_lbft\":291.0,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":151.54,\"whp\":285.2,\"whp_ci_low\":273.7,\"whp_ci_high\":296.7,\"bhp\":331.7,\"wtq_lbft\":247.6,\"wtq_ci_low\":237.6,\"wtq_ci_high\":257.6,\"ctq_lbft\":287.9,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":151.14,\"whp\":284.5,\"whp_ci_low\":271.3,\"whp_ci_high\":297.7,\"bhp\":330.8,\"wtq_lbft\":244.9,\"wtq_ci_low\":233.6,\"wtq_ci_high\":256.3,\"ctq_lbft\":284.8,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":150.54,\"whp\":283.4,\"whp_ci_low\":270.2,\"whp_ci_high\":296.5,\"bhp\":329.5,\"wtq_lbft\":242.0,\"wtq_ci_low\":230.8,\"wtq_ci_high\":253.2,\"ctq_lbft\":281.4,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":149.11,\"whp\":280.7,\"whp_ci_low\":269.6,\"whp_ci_high\":291.7,\"bhp\":326.4,\"wtq_lbft\":237.8,\"wtq_ci_low\":228.4,\"wtq_ci_high\":247.1,\"ctq_lbft\":276.5,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":147.23,\"whp\":277.1,\"whp_ci_low\":269.2,\"whp_ci_high\":285.1,\"bhp\":322.2,\"wtq_lbft\":232.9,\"wtq_ci_low\":226.2,\"wtq_ci_high\":239.5,\"ctq_lbft\":270.8,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":145.43,\"whp\":273.7,\"whp_ci_low\":268.9,\"whp_ci_high\":278.5,\"bhp\":318.3,\"wtq_lbft\":228.2,\"wtq_ci_low\":224.2,\"wtq_ci_high\":232.2,\"ctq_lbft\":265.4,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":144.27,\"whp\":271.5,\"whp_ci_low\":268.8,\"whp_ci_high\":274.3,\"bhp\":315.8,\"wtq_lbft\":224.6,\"wtq_ci_low\":222.3,\"wtq_ci_high\":226.9,\"ctq_lbft\":261.2,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":144.21,\"whp\":271.4,\"whp_ci_low\":269.0,\"whp_ci_high\":273.9,\"bhp\":315.6,\"wtq_lbft\":222.7,\"wtq_ci_low\":220.7,\"wtq_ci_high\":224.8,\"ctq_lbft\":259.0,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":144.97,\"whp\":272.9,\"whp_ci_low\":270.3,\"whp_ci_high\":275.4,\"bhp\":317.3,\"wtq_lbft\":222.2,\"wtq_ci_low\":220.1,\"wtq_ci_high\":224.3,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":146.23,\"whp\":275.2,\"whp_ci_low\":272.5,\"whp_ci_high\":278.0,\"bhp\":320.0,\"wtq_lbft\":222.4,\"wtq_ci_low\":220.2,\"wtq_ci_high\":224.6,\"ctq_lbft\":258.6,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":147.68,\"whp\":278.0,\"whp_ci_low\":275.0,\"whp_ci_high\":280.9,\"bhp\":323.2,\"wtq_lbft\":222.9,\"wtq_ci_low\":220.5,\"wtq_ci_high\":225.3,\"ctq_lbft\":259.2,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":149.06,\"whp\":280.6,\"whp_ci_low\":277.3,\"whp_ci_high\":283.8,\"bhp\":326.2,\"wtq_lbft\":223.3,\"wtq_ci_low\":220.7,\"wtq_ci_high\":225.8,\"ctq_lbft\":259.6,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":150.14,\"whp\":282.6,\"whp_ci_low\":279.0,\"whp_ci_high\":286.2,\"bhp\":328.6,\"wtq_lbft\":223.2,\"wtq_ci_low\":220.4,\"wtq_ci_high\":226.0,\"ctq_lbft\":259.5,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":151.17,\"whp\":284.5,\"whp_ci_low\":280.3,\"whp_ci_high\":288.7,\"bhp\":330.8,\"wtq_lbft\":223.0,\"wtq_ci_low\":219.8,\"wtq_ci_high\":226.3,\"ctq_lbft\":259.4,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":152.17,\"whp\":286.4,\"whp_ci_low\":281.5,\"whp_ci_high\":291.4,\"bhp\":333.0,\"wtq_lbft\":222.9,\"wtq_ci_low\":219.0,\"wtq_ci_high\":226.7,\"ctq_lbft\":259.1,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":153.12,\"whp\":288.2,\"whp_ci_low\":282.5,\"whp_ci_high\":293.9,\"bhp\":335.1,\"wtq_lbft\":222.6,\"wtq_ci_low\":218.2,\"wtq_ci_high\":227.0,\"ctq_lbft\":258.8,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":153.98,\"whp\":289.8,\"whp_ci_low\":283.7,\"whp_ci_high\":296.0,\"bhp\":337.0,\"wtq_lbft\":222.2,\"wtq_ci_low\":217.5,\"wtq_ci_high\":226.9,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":154.74,\"whp\":291.3,\"whp_ci_low\":285.1,\"whp_ci_high\":297.4,\"bhp\":338.7,\"wtq_lbft\":221.7,\"wtq_ci_low\":217.0,\"wtq_ci_high\":226.4,\"ctq_lbft\":257.8,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":155.55,\"whp\":292.8,\"whp_ci_low\":287.0,\"whp_ci_high\":298.6,\"bhp\":340.4,\"wtq_lbft\":221.3,\"wtq_ci_low\":216.9,\"wtq_ci_high\":225.6,\"ctq_lbft\":257.3,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":156.32,\"whp\":294.2,\"whp_ci_low\":289.0,\"whp_ci_high\":299.5,\"bhp\":342.1,\"wtq_lbft\":220.8,\"wtq_ci_low\":216.8,\"wtq_ci_high\":224.7,\"ctq_lbft\":256.7,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":156.94,\"whp\":295.4,\"whp_ci_low\":290.7,\"whp_ci_high\":300.1,\"bhp\":343.5,\"wtq_lbft\":220.1,\"wtq_ci_low\":216.6,\"wtq_ci_high\":223.5,\"ctq_lbft\":255.9,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":157.31,\"whp\":296.1,\"whp_ci_low\":291.9,\"whp_ci_high\":300.2,\"bhp\":344.3,\"wtq_lbft\":219.0,\"wtq_ci_low\":215.9,\"wtq_ci_high\":222.1,\"ctq_lbft\":254.7,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":157.31,\"whp\":296.1,\"whp_ci_low\":292.2,\"whp_ci_high\":300.0,\"bhp\":344.3,\"wtq_lbft\":217.5,\"wtq_ci_low\":214.6,\"wtq_ci_high\":220.3,\"ctq_lbft\":252.9,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":156.94,\"whp\":295.4,\"whp_ci_low\":291.8,\"whp_ci_high\":299.0,\"bhp\":343.5,\"wtq_lbft\":215.5,\"wtq_ci_low\":212.8,\"wtq_ci_high\":218.1,\"ctq_lbft\":250.6,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":156.33,\"whp\":294.3,\"whp_ci_low\":290.8,\"whp_ci_high\":297.7,\"bhp\":342.2,\"wtq_lbft\":213.2,\"wtq_ci_low\":210.7,\"wtq_ci_high\":215.6,\"ctq_lbft\":247.9,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":155.63,\"whp\":292.9,\"whp_ci_low\":289.7,\"whp_ci_high\":296.2,\"bhp\":340.6,\"wtq_lbft\":210.7,\"wtq_ci_low\":208.4,\"wtq_ci_high\":213.1,\"ctq_lbft\":245.1,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":154.95,\"whp\":291.7,\"whp_ci_low\":288.5,\"whp_ci_high\":294.8,\"bhp\":339.1,\"wtq_lbft\":208.4,\"wtq_ci_low\":206.2,\"wtq_ci_high\":210.7,\"ctq_lbft\":242.3,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":154.41,\"whp\":290.6,\"whp_ci_low\":287.5,\"whp_ci_high\":293.8,\"bhp\":338.0,\"wtq_lbft\":206.3,\"wtq_ci_low\":204.0,\"wtq_ci_high\":208.5,\"ctq_lbft\":239.9,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":153.91,\"whp\":289.7,\"whp_ci_low\":286.2,\"whp_ci_high\":293.2,\"bhp\":336.8,\"wtq_lbft\":204.2,\"wtq_ci_low\":201.8,\"wtq_ci_high\":206.7,\"ctq_lbft\":237.5,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":153.41,\"whp\":288.8,\"whp_ci_low\":284.7,\"whp_ci_high\":292.8,\"bhp\":335.8,\"wtq_lbft\":202.2,\"wtq_ci_low\":199.4,\"wtq_ci_high\":205.0,\"ctq_lbft\":235.1,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":152.93,\"whp\":287.8,\"whp_ci_low\":283.0,\"whp_ci_high\":292.7,\"bhp\":334.7,\"wtq_lbft\":200.2,\"wtq_ci_low\":196.9,\"wtq_ci_high\":203.6,\"ctq_lbft\":232.8,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":152.45,\"whp\":286.9,\"whp_ci_low\":281.2,\"whp_ci_high\":292.7,\"bhp\":333.7,\"wtq_lbft\":198.3,\"wtq_ci_low\":194.3,\"wtq_ci_high\":202.3,\"ctq_lbft\":230.6,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":54,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":107,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":90,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":79,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":57,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 150 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 387 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"284 WHP (-2.2% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 592 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-2.2%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: +1.11% | k_raw: 0.00049\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta +1.11% (limit <= +3.0%); unconstrained k_aero within 0.4% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +1.04%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +1.04% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.02% | Gear Lock: 0.59%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.02% (limit +/-0.50%); gear ratios match declared transmission within 0.59%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: +0.5%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +0.5%.\"}]},\"racebox_pro_csv\":{\"session_id\":\"8ec40fd4\",\"session_label\":\"RaceBox Pro + CAN Telemetry\",\"detected_platform\":\"RaceBox Pro (CSV)\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.0,\"max_climb_pct\":16.1,\"max_drop_pct\":-13.2,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":387,\"solve_time_ms\":79.7,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000488,\"k_aero_se_m_inv\":2.4e-05,\"k_aero_unconstrained_m_inv\":0.000487,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.177,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":157.35,\"peak_spec_se_w_kg\":1.08,\"peak_whp\":296.2,\"peak_whp_rounded\":296,\"peak_bhp_rounded\":344,\"peak_wtq_lbft\":256.2,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":236.0,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":146.49,\"nasa_6pt_whp\":275.7,\"nasa_6pt_whp_rounded\":276,\"nasa_6pt_bhp_rounded\":321,\"certified_whp\":275.7,\"certified_whp_rounded\":276,\"base_wt_hp\":11.21,\"adjusted_wt_hp\":10.81,\"margin_wt_hp\":-1.19,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.81 : 1 is below ST4 / TT4 minimum 12.00 : 1 (276 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Speed\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Altitude\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"RPM\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"GForceY\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"LapDistance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.26,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.49,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.97,\"relative_ratio\":1.7,\"sample_count\":1710,\"inertia_gamma\":0.1399},{\"gear\":4,\"rpm_per_kmh\":43.08,\"relative_ratio\":1.25,\"sample_count\":3834,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.6,\"relative_ratio\":1.0,\"sample_count\":796,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":5375,\"p_spec_w_kg\":133.11,\"p_spec_se_w_kg\":1.73,\"whp\":250.5,\"whp_ci_low\":244.2,\"whp_ci_high\":256.9,\"bhp\":291.3,\"wtq_lbft\":244.8,\"wtq_ci_low\":238.6,\"wtq_ci_high\":251.0,\"ctq_lbft\":284.7,\"sample_count\":12,\"is_nasa_6pt\":false,\"v_mean_ms\":34.348,\"v_cube_mean\":44096.85,\"hdg_sin\":-0.3978,\"hdg_cos\":0.5437,\"gear3_whp\":243.4,\"gear3_wtq\":237.8,\"gear3_count\":3,\"gear3_hdg_sin\":-0.4387,\"gear3_hdg_cos\":0.8974,\"gear4_whp\":253.3,\"gear4_wtq\":247.5,\"gear4_count\":7,\"gear4_hdg_sin\":-0.5672,\"gear4_hdg_cos\":0.8236,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5625,\"p_spec_w_kg\":135.73,\"p_spec_se_w_kg\":3.0,\"whp\":255.5,\"whp_ci_low\":244.4,\"whp_ci_high\":266.5,\"bhp\":297.1,\"wtq_lbft\":238.5,\"wtq_ci_low\":228.2,\"wtq_ci_high\":248.9,\"ctq_lbft\":277.4,\"sample_count\":36,\"is_nasa_6pt\":true,\"v_mean_ms\":39.904,\"v_cube_mean\":68757.76,\"hdg_sin\":-0.0904,\"hdg_cos\":-0.1596,\"gear3_whp\":250.9,\"gear3_wtq\":234.3,\"gear3_count\":5,\"gear3_hdg_sin\":-0.3996,\"gear3_hdg_cos\":0.9153,\"gear4_whp\":226.0,\"gear4_wtq\":211.0,\"gear4_count\":11,\"gear4_hdg_sin\":-0.5688,\"gear4_hdg_cos\":0.822,\"gear5_whp\":272.8,\"gear5_wtq\":254.7,\"gear5_count\":20,\"gear5_hdg_sin\":0.2501,\"gear5_hdg_cos\":-0.9682},{\"rpm\":5875,\"p_spec_w_kg\":152.26,\"p_spec_se_w_kg\":1.18,\"whp\":286.6,\"whp_ci_low\":282.2,\"whp_ci_high\":291.0,\"bhp\":333.2,\"wtq_lbft\":256.2,\"wtq_ci_low\":252.3,\"wtq_ci_high\":260.1,\"ctq_lbft\":297.9,\"sample_count\":56,\"is_nasa_6pt\":false,\"v_mean_ms\":44.214,\"v_cube_mean\":92104.82,\"hdg_sin\":0.1491,\"hdg_cos\":-0.6652,\"gear3_whp\":261.9,\"gear3_wtq\":234.1,\"gear3_count\":8,\"gear3_hdg_sin\":-0.3854,\"gear3_hdg_cos\":0.9212,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":291.4,\"gear5_wtq\":260.5,\"gear5_count\":47,\"gear5_hdg_sin\":0.2557,\"gear5_hdg_cos\":-0.9667},{\"rpm\":6125,\"p_spec_w_kg\":150.92,\"p_spec_se_w_kg\":3.65,\"whp\":284.1,\"whp_ci_low\":270.6,\"whp_ci_high\":297.5,\"bhp\":330.3,\"wtq_lbft\":243.6,\"wtq_ci_low\":232.0,\"wtq_ci_high\":255.1,\"ctq_lbft\":283.2,\"sample_count\":12,\"is_nasa_6pt\":true,\"v_mean_ms\":37.117,\"v_cube_mean\":61342.61,\"hdg_sin\":-0.1342,\"hdg_cos\":0.1131,\"gear3_whp\":266.2,\"gear3_wtq\":228.3,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4221,\"gear3_hdg_cos\":0.8816,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":309.0,\"gear5_wtq\":265.0,\"gear5_count\":5,\"gear5_hdg_sin\":0.2688,\"gear5_hdg_cos\":-0.9629},{\"rpm\":6375,\"p_spec_w_kg\":144.1,\"p_spec_se_w_kg\":0.66,\"whp\":271.2,\"whp_ci_low\":268.8,\"whp_ci_high\":273.7,\"bhp\":315.4,\"wtq_lbft\":223.5,\"wtq_ci_low\":221.5,\"wtq_ci_high\":225.5,\"ctq_lbft\":259.8,\"sample_count\":9,\"is_nasa_6pt\":false,\"v_mean_ms\":30.103,\"v_cube_mean\":27290.48,\"hdg_sin\":-0.34,\"hdg_cos\":0.9287,\"gear3_whp\":271.2,\"gear3_wtq\":223.4,\"gear3_count\":9,\"gear3_hdg_sin\":-0.34,\"gear3_hdg_cos\":0.9287,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":149.63,\"p_spec_se_w_kg\":0.91,\"whp\":281.6,\"whp_ci_low\":278.3,\"whp_ci_high\":285.0,\"bhp\":327.5,\"wtq_lbft\":223.3,\"wtq_ci_low\":220.6,\"wtq_ci_high\":225.9,\"ctq_lbft\":259.6,\"sample_count\":19,\"is_nasa_6pt\":true,\"v_mean_ms\":34.379,\"v_cube_mean\":43540.84,\"hdg_sin\":-0.3014,\"hdg_cos\":0.7685,\"gear3_whp\":278.3,\"gear3_wtq\":220.6,\"gear3_count\":14,\"gear3_hdg_sin\":-0.1085,\"gear3_hdg_cos\":0.8503,\"gear4_whp\":290.9,\"gear4_wtq\":230.6,\"gear4_count\":5,\"gear4_hdg_sin\":-0.8418,\"gear4_hdg_cos\":0.5394,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":154.36,\"p_spec_se_w_kg\":1.68,\"whp\":290.5,\"whp_ci_low\":284.3,\"whp_ci_high\":296.7,\"bhp\":337.8,\"wtq_lbft\":222.0,\"wtq_ci_low\":217.2,\"wtq_ci_high\":226.7,\"ctq_lbft\":258.1,\"sample_count\":62,\"is_nasa_6pt\":false,\"v_mean_ms\":40.961,\"v_cube_mean\":72194.79,\"hdg_sin\":-0.3287,\"hdg_cos\":0.3519,\"gear3_whp\":286.1,\"gear3_wtq\":218.6,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0074,\"gear3_hdg_cos\":0.7848,\"gear4_whp\":292.3,\"gear4_wtq\":223.3,\"gear4_count\":44,\"gear4_hdg_sin\":-0.4601,\"gear4_hdg_cos\":0.1748,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":157.35,\"p_spec_se_w_kg\":1.08,\"whp\":296.2,\"whp_ci_low\":292.2,\"whp_ci_high\":300.2,\"bhp\":344.4,\"wtq_lbft\":218.3,\"wtq_ci_low\":215.4,\"wtq_ci_high\":221.3,\"ctq_lbft\":253.9,\"sample_count\":83,\"is_nasa_6pt\":true,\"v_mean_ms\":42.757,\"v_cube_mean\":81672.39,\"hdg_sin\":-0.5879,\"hdg_cos\":0.5522,\"gear3_whp\":289.1,\"gear3_wtq\":213.1,\"gear3_count\":22,\"gear3_hdg_sin\":-0.0009,\"gear3_hdg_cos\":0.742,\"gear4_whp\":298.7,\"gear4_wtq\":220.2,\"gear4_count\":61,\"gear4_hdg_sin\":-0.7996,\"gear4_hdg_cos\":0.4837,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":154.67,\"p_spec_se_w_kg\":0.85,\"whp\":291.1,\"whp_ci_low\":288.0,\"whp_ci_high\":294.2,\"bhp\":338.5,\"wtq_lbft\":207.3,\"wtq_ci_low\":205.1,\"wtq_ci_high\":209.5,\"ctq_lbft\":241.1,\"sample_count\":70,\"is_nasa_6pt\":false,\"v_mean_ms\":44.385,\"v_cube_mean\":91358.11,\"hdg_sin\":-0.6793,\"hdg_cos\":0.4553,\"gear3_whp\":296.1,\"gear3_wtq\":210.9,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0605,\"gear3_hdg_cos\":0.4733,\"gear4_whp\":289.4,\"gear4_wtq\":206.1,\"gear4_count\":52,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.4491,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":152.21,\"p_spec_se_w_kg\":1.69,\"whp\":286.5,\"whp_ci_low\":280.3,\"whp_ci_high\":292.7,\"bhp\":333.1,\"wtq_lbft\":197.3,\"wtq_ci_low\":193.0,\"wtq_ci_high\":201.6,\"ctq_lbft\":229.5,\"sample_count\":28,\"is_nasa_6pt\":true,\"v_mean_ms\":46.448,\"v_cube_mean\":103314.09,\"hdg_sin\":-0.5999,\"hdg_cos\":0.2511,\"gear3_whp\":304.6,\"gear3_wtq\":209.8,\"gear3_count\":5,\"gear3_hdg_sin\":0.7496,\"gear3_hdg_cos\":-0.6619,\"gear4_whp\":282.6,\"gear4_wtq\":194.7,\"gear4_count\":23,\"gear4_hdg_sin\":-0.8932,\"gear4_hdg_cos\":0.4496,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5400,\"p_spec_w_kg\":133.14,\"whp\":250.6,\"whp_ci_low\":243.3,\"whp_ci_high\":258.0,\"bhp\":291.4,\"wtq_lbft\":243.7,\"wtq_ci_low\":236.6,\"wtq_ci_high\":250.9,\"ctq_lbft\":283.4,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":133.39,\"whp\":251.1,\"whp_ci_low\":242.2,\"whp_ci_high\":260.0,\"bhp\":291.9,\"wtq_lbft\":242.0,\"wtq_ci_low\":233.4,\"wtq_ci_high\":250.5,\"ctq_lbft\":281.3,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":133.85,\"whp\":251.9,\"whp_ci_low\":241.9,\"whp_ci_high\":262.0,\"bhp\":293.0,\"wtq_lbft\":240.6,\"wtq_ci_low\":231.0,\"wtq_ci_high\":250.1,\"ctq_lbft\":279.8,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":134.5,\"whp\":253.2,\"whp_ci_low\":242.5,\"whp_ci_high\":263.9,\"bhp\":294.4,\"wtq_lbft\":239.6,\"wtq_ci_low\":229.4,\"wtq_ci_high\":249.7,\"ctq_lbft\":278.6,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":135.29,\"whp\":254.6,\"whp_ci_low\":243.6,\"whp_ci_high\":265.7,\"bhp\":296.1,\"wtq_lbft\":238.8,\"wtq_ci_low\":228.5,\"wtq_ci_high\":249.2,\"ctq_lbft\":277.7,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":136.56,\"whp\":257.0,\"whp_ci_low\":246.2,\"whp_ci_high\":267.9,\"bhp\":298.9,\"wtq_lbft\":238.9,\"wtq_ci_low\":228.8,\"wtq_ci_high\":249.0,\"ctq_lbft\":277.8,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":139.96,\"whp\":263.4,\"whp_ci_low\":253.8,\"whp_ci_high\":273.1,\"bhp\":306.3,\"wtq_lbft\":242.7,\"wtq_ci_low\":233.9,\"wtq_ci_high\":251.6,\"ctq_lbft\":282.3,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":144.56,\"whp\":272.1,\"whp_ci_low\":264.4,\"whp_ci_high\":279.8,\"bhp\":316.4,\"wtq_lbft\":248.5,\"wtq_ci_low\":241.5,\"wtq_ci_high\":255.6,\"ctq_lbft\":289.0,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":148.98,\"whp\":280.4,\"whp_ci_low\":274.6,\"whp_ci_high\":286.2,\"bhp\":326.1,\"wtq_lbft\":253.9,\"wtq_ci_low\":248.7,\"wtq_ci_high\":259.2,\"ctq_lbft\":295.3,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":151.84,\"whp\":285.8,\"whp_ci_low\":281.3,\"whp_ci_high\":290.3,\"bhp\":332.3,\"wtq_lbft\":256.6,\"wtq_ci_low\":252.5,\"wtq_ci_high\":260.7,\"ctq_lbft\":298.4,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":152.25,\"whp\":286.6,\"whp_ci_low\":281.9,\"whp_ci_high\":291.2,\"bhp\":333.2,\"wtq_lbft\":255.1,\"wtq_ci_low\":251.0,\"wtq_ci_high\":259.2,\"ctq_lbft\":296.6,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":152.11,\"whp\":286.3,\"whp_ci_low\":280.0,\"whp_ci_high\":292.6,\"bhp\":332.9,\"wtq_lbft\":252.7,\"wtq_ci_low\":247.1,\"wtq_ci_high\":258.3,\"ctq_lbft\":293.9,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":151.87,\"whp\":285.9,\"whp_ci_low\":276.9,\"whp_ci_high\":294.8,\"bhp\":332.4,\"wtq_lbft\":250.2,\"wtq_ci_low\":242.4,\"wtq_ci_high\":258.0,\"ctq_lbft\":291.0,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":151.54,\"whp\":285.2,\"whp_ci_low\":273.7,\"whp_ci_high\":296.7,\"bhp\":331.7,\"wtq_lbft\":247.6,\"wtq_ci_low\":237.6,\"wtq_ci_high\":257.6,\"ctq_lbft\":287.9,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":151.14,\"whp\":284.5,\"whp_ci_low\":271.3,\"whp_ci_high\":297.7,\"bhp\":330.8,\"wtq_lbft\":244.9,\"wtq_ci_low\":233.6,\"wtq_ci_high\":256.3,\"ctq_lbft\":284.8,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":150.54,\"whp\":283.4,\"whp_ci_low\":270.2,\"whp_ci_high\":296.5,\"bhp\":329.5,\"wtq_lbft\":242.0,\"wtq_ci_low\":230.8,\"wtq_ci_high\":253.2,\"ctq_lbft\":281.4,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":149.11,\"whp\":280.7,\"whp_ci_low\":269.6,\"whp_ci_high\":291.7,\"bhp\":326.4,\"wtq_lbft\":237.8,\"wtq_ci_low\":228.4,\"wtq_ci_high\":247.1,\"ctq_lbft\":276.5,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":147.23,\"whp\":277.1,\"whp_ci_low\":269.2,\"whp_ci_high\":285.1,\"bhp\":322.2,\"wtq_lbft\":232.9,\"wtq_ci_low\":226.2,\"wtq_ci_high\":239.5,\"ctq_lbft\":270.8,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":145.43,\"whp\":273.7,\"whp_ci_low\":268.9,\"whp_ci_high\":278.5,\"bhp\":318.3,\"wtq_lbft\":228.2,\"wtq_ci_low\":224.2,\"wtq_ci_high\":232.2,\"ctq_lbft\":265.4,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":144.27,\"whp\":271.6,\"whp_ci_low\":268.8,\"whp_ci_high\":274.3,\"bhp\":315.8,\"wtq_lbft\":224.6,\"wtq_ci_low\":222.3,\"wtq_ci_high\":226.9,\"ctq_lbft\":261.2,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":144.21,\"whp\":271.4,\"whp_ci_low\":269.0,\"whp_ci_high\":273.9,\"bhp\":315.6,\"wtq_lbft\":222.8,\"wtq_ci_low\":220.8,\"wtq_ci_high\":224.8,\"ctq_lbft\":259.0,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":144.97,\"whp\":272.9,\"whp_ci_low\":270.3,\"whp_ci_high\":275.4,\"bhp\":317.3,\"wtq_lbft\":222.2,\"wtq_ci_low\":220.1,\"wtq_ci_high\":224.3,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":146.23,\"whp\":275.2,\"whp_ci_low\":272.5,\"whp_ci_high\":277.9,\"bhp\":320.0,\"wtq_lbft\":222.4,\"wtq_ci_low\":220.2,\"wtq_ci_high\":224.6,\"ctq_lbft\":258.6,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":147.68,\"whp\":278.0,\"whp_ci_low\":275.0,\"whp_ci_high\":280.9,\"bhp\":323.2,\"wtq_lbft\":222.9,\"wtq_ci_low\":220.5,\"wtq_ci_high\":225.3,\"ctq_lbft\":259.2,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":149.06,\"whp\":280.6,\"whp_ci_low\":277.3,\"whp_ci_high\":283.8,\"bhp\":326.2,\"wtq_lbft\":223.3,\"wtq_ci_low\":220.7,\"wtq_ci_high\":225.8,\"ctq_lbft\":259.6,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":150.14,\"whp\":282.6,\"whp_ci_low\":279.0,\"whp_ci_high\":286.2,\"bhp\":328.6,\"wtq_lbft\":223.2,\"wtq_ci_low\":220.4,\"wtq_ci_high\":226.0,\"ctq_lbft\":259.5,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":151.17,\"whp\":284.5,\"whp_ci_low\":280.3,\"whp_ci_high\":288.7,\"bhp\":330.9,\"wtq_lbft\":223.0,\"wtq_ci_low\":219.8,\"wtq_ci_high\":226.3,\"ctq_lbft\":259.4,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":152.17,\"whp\":286.4,\"whp_ci_low\":281.5,\"whp_ci_high\":291.4,\"bhp\":333.0,\"wtq_lbft\":222.9,\"wtq_ci_low\":219.0,\"wtq_ci_high\":226.7,\"ctq_lbft\":259.1,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":153.12,\"whp\":288.2,\"whp_ci_low\":282.5,\"whp_ci_high\":293.9,\"bhp\":335.1,\"wtq_lbft\":222.6,\"wtq_ci_low\":218.2,\"wtq_ci_high\":227.0,\"ctq_lbft\":258.8,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":153.98,\"whp\":289.8,\"whp_ci_low\":283.7,\"whp_ci_high\":295.9,\"bhp\":337.0,\"wtq_lbft\":222.2,\"wtq_ci_low\":217.5,\"wtq_ci_high\":226.9,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":154.74,\"whp\":291.3,\"whp_ci_low\":285.1,\"whp_ci_high\":297.4,\"bhp\":338.7,\"wtq_lbft\":221.7,\"wtq_ci_low\":217.0,\"wtq_ci_high\":226.4,\"ctq_lbft\":257.8,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":155.55,\"whp\":292.8,\"whp_ci_low\":287.0,\"whp_ci_high\":298.6,\"bhp\":340.4,\"wtq_lbft\":221.2,\"wtq_ci_low\":216.9,\"wtq_ci_high\":225.6,\"ctq_lbft\":257.3,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":156.32,\"whp\":294.2,\"whp_ci_low\":289.0,\"whp_ci_high\":299.5,\"bhp\":342.1,\"wtq_lbft\":220.8,\"wtq_ci_low\":216.8,\"wtq_ci_high\":224.7,\"ctq_lbft\":256.7,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":156.94,\"whp\":295.4,\"whp_ci_low\":290.7,\"whp_ci_high\":300.0,\"bhp\":343.5,\"wtq_lbft\":220.1,\"wtq_ci_low\":216.6,\"wtq_ci_high\":223.5,\"ctq_lbft\":255.9,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":157.3,\"whp\":296.1,\"whp_ci_low\":291.9,\"whp_ci_high\":300.2,\"bhp\":344.3,\"wtq_lbft\":219.0,\"wtq_ci_low\":215.9,\"wtq_ci_high\":222.1,\"ctq_lbft\":254.7,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":157.3,\"whp\":296.1,\"whp_ci_low\":292.2,\"whp_ci_high\":299.9,\"bhp\":344.3,\"wtq_lbft\":217.5,\"wtq_ci_low\":214.6,\"wtq_ci_high\":220.3,\"ctq_lbft\":252.9,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":156.94,\"whp\":295.4,\"whp_ci_low\":291.8,\"whp_ci_high\":299.0,\"bhp\":343.5,\"wtq_lbft\":215.5,\"wtq_ci_low\":212.8,\"wtq_ci_high\":218.1,\"ctq_lbft\":250.5,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":156.33,\"whp\":294.2,\"whp_ci_low\":290.8,\"whp_ci_high\":297.7,\"bhp\":342.1,\"wtq_lbft\":213.2,\"wtq_ci_low\":210.7,\"wtq_ci_high\":215.6,\"ctq_lbft\":247.9,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":155.62,\"whp\":292.9,\"whp_ci_low\":289.7,\"whp_ci_high\":296.2,\"bhp\":340.6,\"wtq_lbft\":210.7,\"wtq_ci_low\":208.4,\"wtq_ci_high\":213.1,\"ctq_lbft\":245.1,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":154.95,\"whp\":291.6,\"whp_ci_low\":288.5,\"whp_ci_high\":294.8,\"bhp\":339.1,\"wtq_lbft\":208.4,\"wtq_ci_low\":206.2,\"wtq_ci_high\":210.6,\"ctq_lbft\":242.3,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":154.41,\"whp\":290.6,\"whp_ci_low\":287.5,\"whp_ci_high\":293.8,\"bhp\":337.9,\"wtq_lbft\":206.3,\"wtq_ci_low\":204.0,\"wtq_ci_high\":208.5,\"ctq_lbft\":239.9,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":153.91,\"whp\":289.7,\"whp_ci_low\":286.2,\"whp_ci_high\":293.2,\"bhp\":336.8,\"wtq_lbft\":204.2,\"wtq_ci_low\":201.8,\"wtq_ci_high\":206.7,\"ctq_lbft\":237.5,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":153.41,\"whp\":288.8,\"whp_ci_low\":284.7,\"whp_ci_high\":292.8,\"bhp\":335.8,\"wtq_lbft\":202.2,\"wtq_ci_low\":199.4,\"wtq_ci_high\":205.0,\"ctq_lbft\":235.1,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":152.92,\"whp\":287.8,\"whp_ci_low\":283.0,\"whp_ci_high\":292.6,\"bhp\":334.7,\"wtq_lbft\":200.2,\"wtq_ci_low\":196.9,\"wtq_ci_high\":203.6,\"ctq_lbft\":232.8,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":152.45,\"whp\":286.9,\"whp_ci_low\":281.2,\"whp_ci_high\":292.7,\"bhp\":333.6,\"wtq_lbft\":198.3,\"wtq_ci_low\":194.3,\"wtq_ci_high\":202.3,\"ctq_lbft\":230.6,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":54,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":107,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":90,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":79,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":57,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 150 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 387 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"284 WHP (-2.2% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 592 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-2.2%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: +1.11% | k_raw: 0.00049\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta +1.11% (limit <= +3.0%); unconstrained k_aero within 0.4% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +1.04%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +1.04% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.02% | Gear Lock: 0.59%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.02% (limit +/-0.50%); gear ratios match declared transmission within 0.59%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: +0.5%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +0.5%.\"}]},\"tamper_gate01\":{\"session_id\":\"cc850045\",\"session_label\":\"[Tamper Test] GATE-01: TPS Spoofed to 91.5%\",\"detected_platform\":\"Generic Motorsport CSV\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.0,\"max_climb_pct\":16.1,\"max_drop_pct\":-13.2,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":480,\"solve_time_ms\":149.1,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000534,\"k_aero_se_m_inv\":3.9e-05,\"k_aero_unconstrained_m_inv\":0.00059,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.287,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":161.47,\"peak_spec_se_w_kg\":1.09,\"peak_whp\":303.9,\"peak_whp_rounded\":304,\"peak_bhp_rounded\":353,\"peak_wtq_lbft\":240.9,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":226.5,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":144.35,\"nasa_6pt_whp\":271.7,\"nasa_6pt_whp_rounded\":272,\"nasa_6pt_bhp_rounded\":316,\"certified_whp\":271.7,\"certified_whp_rounded\":272,\"base_wt_hp\":11.38,\"adjusted_wt_hp\":10.98,\"margin_wt_hp\":-1.02,\"verdict\":\"FLAGGED\",\"verdict_title\":\"TAMPER FLAG — TECH AUDIT REQUIRED (GATE-01)\",\"verdict_subtitle\":\"Telemetry integrity check failed (GATE-01). Vehicle held for Series Director ECU/CAN inspection.\",\"tamper_flagged\":true},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.26,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.49,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.97,\"relative_ratio\":1.7,\"sample_count\":1710,\"inertia_gamma\":0.1399},{\"gear\":4,\"rpm_per_kmh\":43.08,\"relative_ratio\":1.25,\"sample_count\":3834,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.6,\"relative_ratio\":1.0,\"sample_count\":796,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":5375,\"p_spec_w_kg\":126.36,\"p_spec_se_w_kg\":6.76,\"whp\":237.8,\"whp_ci_low\":212.9,\"whp_ci_high\":262.8,\"bhp\":276.5,\"wtq_lbft\":232.4,\"wtq_ci_low\":208.0,\"wtq_ci_high\":256.8,\"ctq_lbft\":270.2,\"sample_count\":14,\"is_nasa_6pt\":false,\"v_mean_ms\":34.63,\"v_cube_mean\":44649.96,\"hdg_sin\":-0.4204,\"hdg_cos\":0.5847,\"gear3_whp\":244.8,\"gear3_wtq\":239.2,\"gear3_count\":3,\"gear3_hdg_sin\":-0.4387,\"gear3_hdg_cos\":0.8974,\"gear4_whp\":230.9,\"gear4_wtq\":225.6,\"gear4_count\":9,\"gear4_hdg_sin\":-0.5648,\"gear4_hdg_cos\":0.8252,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5625,\"p_spec_w_kg\":122.13,\"p_spec_se_w_kg\":4.49,\"whp\":229.9,\"whp_ci_low\":213.3,\"whp_ci_high\":246.4,\"bhp\":267.3,\"wtq_lbft\":214.6,\"wtq_ci_low\":199.2,\"wtq_ci_high\":230.1,\"ctq_lbft\":249.6,\"sample_count\":55,\"is_nasa_6pt\":true,\"v_mean_ms\":38.81,\"v_cube_mean\":62143.26,\"hdg_sin\":-0.2522,\"hdg_cos\":0.182,\"gear3_whp\":252.5,\"gear3_wtq\":235.8,\"gear3_count\":5,\"gear3_hdg_sin\":-0.3996,\"gear3_hdg_cos\":0.9153,\"gear4_whp\":192.1,\"gear4_wtq\":179.4,\"gear4_count\":30,\"gear4_hdg_sin\":-0.5625,\"gear4_hdg_cos\":0.8265,\"gear5_whp\":280.8,\"gear5_wtq\":262.2,\"gear5_count\":20,\"gear5_hdg_sin\":0.2501,\"gear5_hdg_cos\":-0.9682},{\"rpm\":5875,\"p_spec_w_kg\":143.17,\"p_spec_se_w_kg\":3.33,\"whp\":269.5,\"whp_ci_low\":257.2,\"whp_ci_high\":281.8,\"bhp\":313.3,\"wtq_lbft\":240.9,\"wtq_ci_low\":229.9,\"wtq_ci_high\":251.9,\"ctq_lbft\":280.1,\"sample_count\":81,\"is_nasa_6pt\":false,\"v_mean_ms\":42.459,\"v_cube_mean\":81489.44,\"hdg_sin\":-0.0655,\"hdg_cos\":-0.2305,\"gear3_whp\":263.7,\"gear3_wtq\":235.7,\"gear3_count\":8,\"gear3_hdg_sin\":-0.3854,\"gear3_hdg_cos\":0.9212,\"gear4_whp\":210.9,\"gear4_wtq\":188.5,\"gear4_count\":25,\"gear4_hdg_sin\":-0.5802,\"gear4_hdg_cos\":0.8143,\"gear5_whp\":300.9,\"gear5_wtq\":269.0,\"gear5_count\":48,\"gear5_hdg_sin\":0.2559,\"gear5_hdg_cos\":-0.9666},{\"rpm\":6125,\"p_spec_w_kg\":146.76,\"p_spec_se_w_kg\":4.82,\"whp\":276.2,\"whp_ci_low\":258.4,\"whp_ci_high\":294.0,\"bhp\":321.2,\"wtq_lbft\":236.9,\"wtq_ci_low\":221.6,\"wtq_ci_high\":252.1,\"ctq_lbft\":275.4,\"sample_count\":28,\"is_nasa_6pt\":true,\"v_mean_ms\":41.678,\"v_cube_mean\":80487.82,\"hdg_sin\":-0.0756,\"hdg_cos\":-0.1178,\"gear3_whp\":268.4,\"gear3_wtq\":230.1,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4221,\"gear3_hdg_cos\":0.8816,\"gear4_whp\":207.6,\"gear4_wtq\":178.0,\"gear4_count\":6,\"gear4_hdg_sin\":-0.5786,\"gear4_hdg_cos\":0.8156,\"gear5_whp\":307.3,\"gear5_wtq\":263.5,\"gear5_count\":15,\"gear5_hdg_sin\":0.2873,\"gear5_hdg_cos\":-0.9575},{\"rpm\":6375,\"p_spec_w_kg\":134.19,\"p_spec_se_w_kg\":8.21,\"whp\":252.6,\"whp_ci_low\":222.3,\"whp_ci_high\":282.9,\"bhp\":293.7,\"wtq_lbft\":208.1,\"wtq_ci_low\":183.1,\"wtq_ci_high\":233.1,\"ctq_lbft\":242.0,\"sample_count\":13,\"is_nasa_6pt\":false,\"v_mean_ms\":34.216,\"v_cube_mean\":44835.29,\"hdg_sin\":0.0092,\"hdg_cos\":0.5151,\"gear3_whp\":273.6,\"gear3_wtq\":225.4,\"gear3_count\":9,\"gear3_hdg_sin\":-0.34,\"gear3_hdg_cos\":0.9287,\"gear4_whp\":181.0,\"gear4_wtq\":149.1,\"gear4_count\":3,\"gear4_hdg_sin\":0.959,\"gear4_hdg_cos\":-0.2362,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":151.63,\"p_spec_se_w_kg\":1.1,\"whp\":285.4,\"whp_ci_low\":281.3,\"whp_ci_high\":289.5,\"bhp\":331.9,\"wtq_lbft\":226.3,\"wtq_ci_low\":223.0,\"wtq_ci_high\":229.5,\"ctq_lbft\":263.1,\"sample_count\":19,\"is_nasa_6pt\":true,\"v_mean_ms\":34.379,\"v_cube_mean\":43540.84,\"hdg_sin\":-0.3014,\"hdg_cos\":0.7685,\"gear3_whp\":281.0,\"gear3_wtq\":222.8,\"gear3_count\":14,\"gear3_hdg_sin\":-0.1085,\"gear3_hdg_cos\":0.8503,\"gear4_whp\":297.8,\"gear4_wtq\":236.1,\"gear4_count\":5,\"gear4_hdg_sin\":-0.8418,\"gear4_hdg_cos\":0.5394,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":157.35,\"p_spec_se_w_kg\":1.72,\"whp\":296.2,\"whp_ci_low\":289.8,\"whp_ci_high\":302.5,\"bhp\":344.4,\"wtq_lbft\":226.3,\"wtq_ci_low\":221.4,\"wtq_ci_high\":231.1,\"ctq_lbft\":263.1,\"sample_count\":65,\"is_nasa_6pt\":false,\"v_mean_ms\":41.148,\"v_cube_mean\":73071.94,\"hdg_sin\":-0.2893,\"hdg_cos\":0.2963,\"gear3_whp\":289.1,\"gear3_wtq\":220.9,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0074,\"gear3_hdg_cos\":0.7848,\"gear4_whp\":298.9,\"gear4_wtq\":228.3,\"gear4_count\":47,\"gear4_hdg_sin\":-0.3973,\"gear4_hdg_cos\":0.1093,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":161.47,\"p_spec_se_w_kg\":1.09,\"whp\":303.9,\"whp_ci_low\":299.9,\"whp_ci_high\":308.0,\"bhp\":353.4,\"wtq_lbft\":224.0,\"wtq_ci_low\":221.1,\"wtq_ci_high\":227.0,\"ctq_lbft\":260.5,\"sample_count\":87,\"is_nasa_6pt\":true,\"v_mean_ms\":42.88,\"v_cube_mean\":82234.16,\"hdg_sin\":-0.5371,\"hdg_cos\":0.4874,\"gear3_whp\":292.4,\"gear3_wtq\":215.5,\"gear3_count\":22,\"gear3_hdg_sin\":-0.0009,\"gear3_hdg_cos\":0.742,\"gear4_whp\":307.8,\"gear4_wtq\":226.9,\"gear4_count\":65,\"gear4_hdg_sin\":-0.7186,\"gear4_hdg_cos\":0.4013,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":158.83,\"p_spec_se_w_kg\":0.79,\"whp\":299.0,\"whp_ci_low\":296.0,\"whp_ci_high\":301.9,\"bhp\":347.6,\"wtq_lbft\":212.9,\"wtq_ci_low\":210.8,\"wtq_ci_high\":215.0,\"ctq_lbft\":247.6,\"sample_count\":74,\"is_nasa_6pt\":false,\"v_mean_ms\":43.908,\"v_cube_mean\":88853.89,\"hdg_sin\":-0.6724,\"hdg_cos\":0.4748,\"gear3_whp\":299.4,\"gear3_wtq\":213.2,\"gear3_count\":22,\"gear3_hdg_sin\":-0.1498,\"gear3_hdg_cos\":0.5356,\"gear4_whp\":298.8,\"gear4_wtq\":212.8,\"gear4_count\":52,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.4491,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":157.78,\"p_spec_se_w_kg\":1.55,\"whp\":297.0,\"whp_ci_low\":291.3,\"whp_ci_high\":302.7,\"bhp\":345.3,\"wtq_lbft\":204.6,\"wtq_ci_low\":200.6,\"wtq_ci_high\":208.5,\"ctq_lbft\":237.9,\"sample_count\":44,\"is_nasa_6pt\":true,\"v_mean_ms\":46.808,\"v_cube_mean\":105479.46,\"hdg_sin\":-0.6559,\"hdg_cos\":0.309,\"gear3_whp\":309.6,\"gear3_wtq\":213.3,\"gear3_count\":7,\"gear3_hdg_sin\":0.6002,\"gear3_hdg_cos\":-0.4313,\"gear4_whp\":294.6,\"gear4_wtq\":202.9,\"gear4_count\":37,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.4491,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5400,\"p_spec_w_kg\":125.21,\"whp\":235.7,\"whp_ci_low\":211.8,\"whp_ci_high\":259.6,\"bhp\":274.0,\"wtq_lbft\":229.2,\"wtq_ci_low\":206.0,\"wtq_ci_high\":252.5,\"ctq_lbft\":266.5,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":123.58,\"whp\":232.6,\"whp_ci_low\":210.6,\"whp_ci_high\":254.6,\"bhp\":270.5,\"wtq_lbft\":224.2,\"wtq_ci_low\":203.0,\"wtq_ci_high\":245.3,\"ctq_lbft\":260.6,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":122.66,\"whp\":230.9,\"whp_ci_low\":210.7,\"whp_ci_high\":251.0,\"bhp\":268.4,\"wtq_lbft\":220.5,\"wtq_ci_low\":201.2,\"wtq_ci_high\":239.7,\"ctq_lbft\":256.3,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":122.24,\"whp\":230.1,\"whp_ci_low\":211.5,\"whp_ci_high\":248.6,\"bhp\":267.5,\"wtq_lbft\":217.7,\"wtq_ci_low\":200.2,\"wtq_ci_high\":235.3,\"ctq_lbft\":253.2,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":122.13,\"whp\":229.9,\"whp_ci_low\":212.7,\"whp_ci_high\":247.0,\"bhp\":267.3,\"wtq_lbft\":215.6,\"wtq_ci_low\":199.5,\"wtq_ci_high\":231.7,\"ctq_lbft\":250.7,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":122.66,\"whp\":230.9,\"whp_ci_low\":214.9,\"whp_ci_high\":246.9,\"bhp\":268.5,\"wtq_lbft\":214.6,\"wtq_ci_low\":199.8,\"wtq_ci_high\":229.5,\"ctq_lbft\":249.6,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":126.29,\"whp\":237.7,\"whp_ci_low\":222.9,\"whp_ci_high\":252.5,\"bhp\":276.4,\"wtq_lbft\":219.0,\"wtq_ci_low\":205.4,\"wtq_ci_high\":232.7,\"ctq_lbft\":254.7,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":131.88,\"whp\":248.2,\"whp_ci_low\":234.5,\"whp_ci_high\":262.0,\"bhp\":288.6,\"wtq_lbft\":226.7,\"wtq_ci_low\":214.2,\"wtq_ci_high\":239.3,\"ctq_lbft\":263.6,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":137.72,\"whp\":259.2,\"whp_ci_low\":246.4,\"whp_ci_high\":272.1,\"bhp\":301.4,\"wtq_lbft\":234.7,\"wtq_ci_low\":223.1,\"wtq_ci_high\":246.4,\"ctq_lbft\":272.9,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":142.08,\"whp\":267.4,\"whp_ci_low\":255.1,\"whp_ci_high\":279.8,\"bhp\":311.0,\"wtq_lbft\":240.1,\"wtq_ci_low\":229.0,\"wtq_ci_high\":251.2,\"ctq_lbft\":279.2,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":143.77,\"whp\":270.6,\"whp_ci_low\":258.2,\"whp_ci_high\":283.0,\"bhp\":314.6,\"wtq_lbft\":240.9,\"wtq_ci_low\":229.9,\"wtq_ci_high\":251.9,\"ctq_lbft\":280.1,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":144.85,\"whp\":272.6,\"whp_ci_low\":259.6,\"whp_ci_high\":285.6,\"bhp\":317.0,\"wtq_lbft\":240.7,\"wtq_ci_low\":229.2,\"wtq_ci_high\":252.1,\"ctq_lbft\":279.8,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":145.73,\"whp\":274.3,\"whp_ci_low\":260.2,\"whp_ci_high\":288.4,\"bhp\":319.0,\"wtq_lbft\":240.1,\"wtq_ci_low\":227.8,\"wtq_ci_high\":252.4,\"ctq_lbft\":279.2,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":146.37,\"whp\":275.5,\"whp_ci_low\":260.0,\"whp_ci_high\":291.0,\"bhp\":320.4,\"wtq_lbft\":239.2,\"wtq_ci_low\":225.7,\"wtq_ci_high\":252.6,\"ctq_lbft\":278.1,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":146.71,\"whp\":276.1,\"whp_ci_low\":259.1,\"whp_ci_high\":293.2,\"bhp\":321.1,\"wtq_lbft\":237.8,\"wtq_ci_low\":223.1,\"wtq_ci_high\":252.4,\"ctq_lbft\":276.5,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":146.41,\"whp\":275.6,\"whp_ci_low\":256.8,\"whp_ci_high\":294.3,\"bhp\":320.4,\"wtq_lbft\":235.3,\"wtq_ci_low\":219.3,\"wtq_ci_high\":251.4,\"ctq_lbft\":273.6,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":144.05,\"whp\":271.1,\"whp_ci_low\":249.5,\"whp_ci_high\":292.7,\"bhp\":315.3,\"wtq_lbft\":229.7,\"wtq_ci_low\":211.4,\"wtq_ci_high\":248.0,\"ctq_lbft\":267.1,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":140.48,\"whp\":264.4,\"whp_ci_low\":239.4,\"whp_ci_high\":289.4,\"bhp\":307.5,\"wtq_lbft\":222.2,\"wtq_ci_low\":201.2,\"wtq_ci_high\":243.2,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":136.91,\"whp\":257.7,\"whp_ci_low\":229.6,\"whp_ci_high\":285.8,\"bhp\":299.6,\"wtq_lbft\":214.8,\"wtq_ci_low\":191.4,\"wtq_ci_high\":238.2,\"ctq_lbft\":249.8,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":134.55,\"whp\":253.2,\"whp_ci_low\":223.2,\"whp_ci_high\":283.3,\"bhp\":294.5,\"wtq_lbft\":209.5,\"wtq_ci_low\":184.6,\"wtq_ci_high\":234.3,\"ctq_lbft\":243.6,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":134.6,\"whp\":253.4,\"whp_ci_low\":223.8,\"whp_ci_high\":282.9,\"bhp\":294.6,\"wtq_lbft\":207.9,\"wtq_ci_low\":183.6,\"wtq_ci_high\":232.2,\"ctq_lbft\":241.8,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":137.42,\"whp\":258.6,\"whp_ci_low\":234.0,\"whp_ci_high\":283.3,\"bhp\":300.8,\"wtq_lbft\":210.6,\"wtq_ci_low\":190.6,\"wtq_ci_high\":230.7,\"ctq_lbft\":244.9,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":141.83,\"whp\":267.0,\"whp_ci_low\":249.8,\"whp_ci_high\":284.1,\"bhp\":310.4,\"wtq_lbft\":215.7,\"wtq_ci_low\":201.8,\"wtq_ci_high\":229.6,\"ctq_lbft\":250.8,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":146.59,\"whp\":275.9,\"whp_ci_low\":266.2,\"whp_ci_high\":285.7,\"bhp\":320.8,\"wtq_lbft\":221.2,\"wtq_ci_low\":213.4,\"wtq_ci_high\":229.1,\"ctq_lbft\":257.3,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":150.44,\"whp\":283.2,\"whp_ci_low\":278.4,\"whp_ci_high\":288.0,\"bhp\":329.3,\"wtq_lbft\":225.3,\"wtq_ci_low\":221.5,\"wtq_ci_high\":229.2,\"ctq_lbft\":262.0,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":152.44,\"whp\":286.9,\"whp_ci_low\":282.8,\"whp_ci_high\":291.1,\"bhp\":333.6,\"wtq_lbft\":226.6,\"wtq_ci_low\":223.3,\"wtq_ci_high\":229.9,\"ctq_lbft\":263.5,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":153.83,\"whp\":289.5,\"whp_ci_low\":285.0,\"whp_ci_high\":294.1,\"bhp\":336.7,\"wtq_lbft\":227.0,\"wtq_ci_low\":223.4,\"wtq_ci_high\":230.5,\"ctq_lbft\":263.9,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":154.97,\"whp\":291.7,\"whp_ci_low\":286.5,\"whp_ci_high\":296.9,\"bhp\":339.2,\"wtq_lbft\":227.0,\"wtq_ci_low\":222.9,\"wtq_ci_high\":231.0,\"ctq_lbft\":263.9,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":155.95,\"whp\":293.5,\"whp_ci_low\":287.7,\"whp_ci_high\":299.4,\"bhp\":341.3,\"wtq_lbft\":226.7,\"wtq_ci_low\":222.2,\"wtq_ci_high\":231.2,\"ctq_lbft\":263.6,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":156.88,\"whp\":295.3,\"whp_ci_low\":289.0,\"whp_ci_high\":301.6,\"bhp\":343.4,\"wtq_lbft\":226.4,\"wtq_ci_low\":221.6,\"wtq_ci_high\":231.2,\"ctq_lbft\":263.3,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":157.85,\"whp\":297.1,\"whp_ci_low\":290.8,\"whp_ci_high\":303.4,\"bhp\":345.5,\"wtq_lbft\":226.2,\"wtq_ci_low\":221.4,\"wtq_ci_high\":231.0,\"ctq_lbft\":263.0,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":158.95,\"whp\":299.2,\"whp_ci_low\":293.2,\"whp_ci_high\":305.1,\"bhp\":347.9,\"wtq_lbft\":226.1,\"wtq_ci_low\":221.6,\"wtq_ci_high\":230.6,\"ctq_lbft\":262.9,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":160.01,\"whp\":301.2,\"whp_ci_low\":295.8,\"whp_ci_high\":306.6,\"bhp\":350.2,\"wtq_lbft\":226.0,\"wtq_ci_low\":221.9,\"wtq_ci_high\":230.0,\"ctq_lbft\":262.8,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":160.88,\"whp\":302.8,\"whp_ci_low\":298.1,\"whp_ci_high\":307.6,\"bhp\":352.1,\"wtq_lbft\":225.6,\"wtq_ci_low\":222.1,\"wtq_ci_high\":229.1,\"ctq_lbft\":262.3,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":161.4,\"whp\":303.8,\"whp_ci_low\":299.6,\"whp_ci_high\":308.0,\"bhp\":353.2,\"wtq_lbft\":224.7,\"wtq_ci_low\":221.6,\"wtq_ci_high\":227.8,\"ctq_lbft\":261.3,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":161.41,\"whp\":303.8,\"whp_ci_low\":299.9,\"whp_ci_high\":307.7,\"bhp\":353.3,\"wtq_lbft\":223.2,\"wtq_ci_low\":220.3,\"wtq_ci_high\":226.0,\"ctq_lbft\":259.5,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":161.0,\"whp\":303.0,\"whp_ci_low\":299.5,\"whp_ci_high\":306.6,\"bhp\":352.4,\"wtq_lbft\":221.0,\"wtq_ci_low\":218.4,\"wtq_ci_high\":223.6,\"ctq_lbft\":257.0,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":160.34,\"whp\":301.8,\"whp_ci_low\":298.5,\"whp_ci_high\":305.1,\"bhp\":350.9,\"wtq_lbft\":218.6,\"wtq_ci_low\":216.3,\"wtq_ci_high\":221.0,\"ctq_lbft\":254.2,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":159.62,\"whp\":300.4,\"whp_ci_low\":297.4,\"whp_ci_high\":303.5,\"bhp\":349.4,\"wtq_lbft\":216.2,\"wtq_ci_low\":214.0,\"wtq_ci_high\":218.4,\"ctq_lbft\":251.3,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":159.03,\"whp\":299.3,\"whp_ci_low\":296.4,\"whp_ci_high\":302.3,\"bhp\":348.1,\"wtq_lbft\":213.9,\"wtq_ci_low\":211.8,\"wtq_ci_high\":216.0,\"ctq_lbft\":248.7,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":158.68,\"whp\":298.7,\"whp_ci_low\":295.7,\"whp_ci_high\":301.6,\"bhp\":347.3,\"wtq_lbft\":212.0,\"wtq_ci_low\":209.9,\"wtq_ci_high\":214.1,\"ctq_lbft\":246.5,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":158.4,\"whp\":298.1,\"whp_ci_low\":294.9,\"whp_ci_high\":301.4,\"bhp\":346.7,\"wtq_lbft\":210.2,\"wtq_ci_low\":207.9,\"wtq_ci_high\":212.5,\"ctq_lbft\":244.4,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":158.15,\"whp\":297.7,\"whp_ci_low\":294.0,\"whp_ci_high\":301.4,\"bhp\":346.1,\"wtq_lbft\":208.5,\"wtq_ci_low\":205.9,\"wtq_ci_high\":211.1,\"ctq_lbft\":242.4,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":157.95,\"whp\":297.3,\"whp_ci_low\":292.9,\"whp_ci_high\":301.7,\"bhp\":345.7,\"wtq_lbft\":206.8,\"wtq_ci_low\":203.8,\"wtq_ci_high\":209.9,\"ctq_lbft\":240.5,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":157.82,\"whp\":297.0,\"whp_ci_low\":291.8,\"whp_ci_high\":302.3,\"bhp\":345.4,\"wtq_lbft\":205.3,\"wtq_ci_low\":201.7,\"wtq_ci_high\":208.9,\"ctq_lbft\":238.7,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":0,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":0,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":0,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":0,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":0,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"FAIL\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 90.6% | Sub-95% Mean: 281 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"TAMPER DETECTED: Straightaway bursts average 281.3 WHP while reporting <95% TPS (max 90.6%) or brake offset (0.18 bar).\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"0.0% Delta (Low N)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Corner-exit acceleration envelope within straight-line power limit.\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: +1.11% | k_raw: 0.00059\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta +1.11% (limit <= +3.0%); unconstrained k_aero within 20.6% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +1.26%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +1.26% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.02% | Gear Lock: 0.59%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.02% (limit +/-0.50%); gear ratios match declared transmission within 0.59%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: -1.8%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity -1.8%.\"}]},\"tamper_gate02\":{\"session_id\":\"785e2f7c\",\"session_label\":\"[Tamper Test] GATE-02: Corner-Exit Overboost\",\"detected_platform\":\"Generic Motorsport CSV\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.0,\"max_climb_pct\":16.1,\"max_drop_pct\":-13.2,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":388,\"solve_time_ms\":77.7,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000502,\"k_aero_se_m_inv\":2.9e-05,\"k_aero_unconstrained_m_inv\":0.000509,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.21,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7375,\"peak_spec_w_kg\":152.44,\"peak_spec_se_w_kg\":0.86,\"peak_whp\":286.9,\"peak_whp_rounded\":287,\"peak_bhp_rounded\":334,\"peak_wtq_lbft\":241.0,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":221.6,\"nasa_6pt_rpms\":[5375,5875,6375,6875,7375,7875],\"nasa_6pt_spec_w_kg\":142.05,\"nasa_6pt_whp\":267.4,\"nasa_6pt_whp_rounded\":267,\"nasa_6pt_bhp_rounded\":311,\"certified_whp\":267.4,\"certified_whp_rounded\":267,\"base_wt_hp\":11.59,\"adjusted_wt_hp\":11.19,\"margin_wt_hp\":-0.81,\"verdict\":\"FLAGGED\",\"verdict_title\":\"TAMPER FLAG — TECH AUDIT REQUIRED (GATE-02)\",\"verdict_subtitle\":\"Telemetry integrity check failed (GATE-02). Vehicle held for Series Director ECU/CAN inspection.\",\"tamper_flagged\":true},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.28,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.5,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.6,\"relative_ratio\":1.7,\"sample_count\":1711,\"inertia_gamma\":0.1388},{\"gear\":4,\"rpm_per_kmh\":42.84,\"relative_ratio\":1.24,\"sample_count\":3835,\"inertia_gamma\":0.0967},{\"gear\":5,\"rpm_per_kmh\":34.44,\"relative_ratio\":1.0,\"sample_count\":797,\"inertia_gamma\":0.0797}],\"dyno_bins\":[{\"rpm\":5375,\"p_spec_w_kg\":127.08,\"p_spec_se_w_kg\":2.64,\"whp\":239.2,\"whp_ci_low\":229.5,\"whp_ci_high\":248.9,\"bhp\":278.1,\"wtq_lbft\":233.7,\"wtq_ci_low\":224.2,\"wtq_ci_high\":243.2,\"ctq_lbft\":271.8,\"sample_count\":12,\"is_nasa_6pt\":true,\"v_mean_ms\":34.866,\"v_cube_mean\":45830.33,\"hdg_sin\":-0.3978,\"hdg_cos\":0.5437,\"gear3_whp\":234.6,\"gear3_wtq\":229.2,\"gear3_count\":3,\"gear3_hdg_sin\":-0.4387,\"gear3_hdg_cos\":0.8974,\"gear4_whp\":236.9,\"gear4_wtq\":231.5,\"gear4_count\":7,\"gear4_hdg_sin\":-0.5672,\"gear4_hdg_cos\":0.8236,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5625,\"p_spec_w_kg\":124.98,\"p_spec_se_w_kg\":3.29,\"whp\":235.2,\"whp_ci_low\":223.1,\"whp_ci_high\":247.4,\"bhp\":273.5,\"wtq_lbft\":219.6,\"wtq_ci_low\":208.3,\"wtq_ci_high\":231.0,\"ctq_lbft\":255.4,\"sample_count\":37,\"is_nasa_6pt\":false,\"v_mean_ms\":40.272,\"v_cube_mean\":70256.51,\"hdg_sin\":-0.1042,\"hdg_cos\":-0.1337,\"gear3_whp\":227.3,\"gear3_wtq\":212.2,\"gear3_count\":5,\"gear3_hdg_sin\":-0.3996,\"gear3_hdg_cos\":0.9153,\"gear4_whp\":201.7,\"gear4_wtq\":188.3,\"gear4_count\":12,\"gear4_hdg_sin\":-0.5716,\"gear4_hdg_cos\":0.82,\"gear5_whp\":257.3,\"gear5_wtq\":240.2,\"gear5_count\":20,\"gear5_hdg_sin\":0.2501,\"gear5_hdg_cos\":-0.9682},{\"rpm\":5875,\"p_spec_w_kg\":143.25,\"p_spec_se_w_kg\":1.76,\"whp\":269.6,\"whp_ci_low\":263.1,\"whp_ci_high\":276.1,\"bhp\":313.5,\"wtq_lbft\":241.0,\"wtq_ci_low\":235.2,\"wtq_ci_high\":246.8,\"ctq_lbft\":280.3,\"sample_count\":56,\"is_nasa_6pt\":true,\"v_mean_ms\":44.535,\"v_cube_mean\":93928.53,\"hdg_sin\":0.1491,\"hdg_cos\":-0.6652,\"gear3_whp\":242.4,\"gear3_wtq\":216.7,\"gear3_count\":8,\"gear3_hdg_sin\":-0.3854,\"gear3_hdg_cos\":0.9212,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":275.0,\"gear5_wtq\":245.8,\"gear5_count\":47,\"gear5_hdg_sin\":0.2557,\"gear5_hdg_cos\":-0.9667},{\"rpm\":6125,\"p_spec_w_kg\":143.36,\"p_spec_se_w_kg\":3.89,\"whp\":269.8,\"whp_ci_low\":255.5,\"whp_ci_high\":284.2,\"bhp\":313.8,\"wtq_lbft\":231.4,\"wtq_ci_low\":219.1,\"wtq_ci_high\":243.7,\"ctq_lbft\":269.0,\"sample_count\":12,\"is_nasa_6pt\":false,\"v_mean_ms\":37.469,\"v_cube_mean\":62759.6,\"hdg_sin\":-0.1342,\"hdg_cos\":0.1131,\"gear3_whp\":253.7,\"gear3_wtq\":217.5,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4221,\"gear3_hdg_cos\":0.8816,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":292.4,\"gear5_wtq\":250.7,\"gear5_count\":5,\"gear5_hdg_sin\":0.2688,\"gear5_hdg_cos\":-0.9629},{\"rpm\":6375,\"p_spec_w_kg\":136.03,\"p_spec_se_w_kg\":1.4,\"whp\":256.0,\"whp_ci_low\":250.9,\"whp_ci_high\":261.2,\"bhp\":297.7,\"wtq_lbft\":210.9,\"wtq_ci_low\":206.7,\"wtq_ci_high\":215.2,\"ctq_lbft\":245.3,\"sample_count\":9,\"is_nasa_6pt\":true,\"v_mean_ms\":30.542,\"v_cube_mean\":28505.01,\"hdg_sin\":-0.34,\"hdg_cos\":0.9287,\"gear3_whp\":256.0,\"gear3_wtq\":210.9,\"gear3_count\":9,\"gear3_hdg_sin\":-0.34,\"gear3_hdg_cos\":0.9287,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":139.44,\"p_spec_se_w_kg\":2.06,\"whp\":262.5,\"whp_ci_low\":254.9,\"whp_ci_high\":270.0,\"bhp\":305.2,\"wtq_lbft\":208.1,\"wtq_ci_low\":202.1,\"wtq_ci_high\":214.1,\"ctq_lbft\":241.9,\"sample_count\":19,\"is_nasa_6pt\":false,\"v_mean_ms\":34.883,\"v_cube_mean\":45438.65,\"hdg_sin\":-0.3014,\"hdg_cos\":0.7685,\"gear3_whp\":259.4,\"gear3_wtq\":205.6,\"gear3_count\":14,\"gear3_hdg_sin\":-0.1085,\"gear3_hdg_cos\":0.8503,\"gear4_whp\":270.9,\"gear4_wtq\":214.8,\"gear4_count\":5,\"gear4_hdg_sin\":-0.8418,\"gear4_hdg_cos\":0.5394,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":143.46,\"p_spec_se_w_kg\":2.02,\"whp\":270.0,\"whp_ci_low\":262.5,\"whp_ci_high\":277.5,\"bhp\":314.0,\"wtq_lbft\":206.3,\"wtq_ci_low\":200.6,\"wtq_ci_high\":212.0,\"ctq_lbft\":239.9,\"sample_count\":62,\"is_nasa_6pt\":true,\"v_mean_ms\":41.375,\"v_cube_mean\":74408.78,\"hdg_sin\":-0.3287,\"hdg_cos\":0.3519,\"gear3_whp\":270.9,\"gear3_wtq\":207.0,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0074,\"gear3_hdg_cos\":0.7848,\"gear4_whp\":269.7,\"gear4_wtq\":206.0,\"gear4_count\":44,\"gear4_hdg_sin\":-0.4601,\"gear4_hdg_cos\":0.1748,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":148.71,\"p_spec_se_w_kg\":1.63,\"whp\":279.9,\"whp_ci_low\":273.9,\"whp_ci_high\":285.9,\"bhp\":325.5,\"wtq_lbft\":206.3,\"wtq_ci_low\":201.9,\"wtq_ci_high\":210.8,\"ctq_lbft\":239.9,\"sample_count\":83,\"is_nasa_6pt\":false,\"v_mean_ms\":43.064,\"v_cube_mean\":83396.37,\"hdg_sin\":-0.5879,\"hdg_cos\":0.5522,\"gear3_whp\":276.3,\"gear3_wtq\":203.7,\"gear3_count\":22,\"gear3_hdg_sin\":-0.0009,\"gear3_hdg_cos\":0.742,\"gear4_whp\":281.2,\"gear4_wtq\":207.3,\"gear4_count\":61,\"gear4_hdg_sin\":-0.7996,\"gear4_hdg_cos\":0.4837,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":152.44,\"p_spec_se_w_kg\":0.86,\"whp\":286.9,\"whp_ci_low\":283.8,\"whp_ci_high\":290.1,\"bhp\":333.6,\"wtq_lbft\":204.3,\"wtq_ci_low\":202.1,\"wtq_ci_high\":206.6,\"ctq_lbft\":237.6,\"sample_count\":70,\"is_nasa_6pt\":true,\"v_mean_ms\":44.513,\"v_cube_mean\":91981.72,\"hdg_sin\":-0.6793,\"hdg_cos\":0.4553,\"gear3_whp\":284.8,\"gear3_wtq\":202.8,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0605,\"gear3_hdg_cos\":0.4733,\"gear4_whp\":287.7,\"gear4_wtq\":204.9,\"gear4_count\":52,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.4491,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":150.06,\"p_spec_se_w_kg\":1.68,\"whp\":282.4,\"whp_ci_low\":276.2,\"whp_ci_high\":288.6,\"bhp\":328.4,\"wtq_lbft\":194.5,\"wtq_ci_low\":190.3,\"wtq_ci_high\":198.8,\"ctq_lbft\":226.2,\"sample_count\":28,\"is_nasa_6pt\":false,\"v_mean_ms\":46.553,\"v_cube_mean\":103895.47,\"hdg_sin\":-0.5999,\"hdg_cos\":0.2511,\"gear3_whp\":289.7,\"gear3_wtq\":199.5,\"gear3_count\":5,\"gear3_hdg_sin\":0.7496,\"gear3_hdg_cos\":-0.6619,\"gear4_whp\":280.9,\"gear4_wtq\":193.5,\"gear4_count\":23,\"gear4_hdg_sin\":-0.8932,\"gear4_hdg_cos\":0.4496,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5400,\"p_spec_w_kg\":126.51,\"whp\":238.1,\"whp_ci_low\":227.8,\"whp_ci_high\":248.4,\"bhp\":276.9,\"wtq_lbft\":231.6,\"wtq_ci_low\":221.6,\"wtq_ci_high\":241.6,\"ctq_lbft\":269.3,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":125.7,\"whp\":236.6,\"whp_ci_low\":225.4,\"whp_ci_high\":247.8,\"bhp\":275.1,\"wtq_lbft\":228.0,\"wtq_ci_low\":217.2,\"wtq_ci_high\":238.8,\"ctq_lbft\":265.1,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":125.24,\"whp\":235.7,\"whp_ci_low\":224.0,\"whp_ci_high\":247.5,\"bhp\":274.1,\"wtq_lbft\":225.1,\"wtq_ci_low\":213.9,\"wtq_ci_high\":236.3,\"ctq_lbft\":261.8,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":125.04,\"whp\":235.3,\"whp_ci_low\":223.3,\"whp_ci_high\":247.4,\"bhp\":273.7,\"wtq_lbft\":222.7,\"wtq_ci_low\":211.3,\"wtq_ci_high\":234.1,\"ctq_lbft\":259.0,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":124.98,\"whp\":235.2,\"whp_ci_low\":223.1,\"whp_ci_high\":247.4,\"bhp\":273.5,\"wtq_lbft\":220.6,\"wtq_ci_low\":209.2,\"wtq_ci_high\":232.0,\"ctq_lbft\":256.5,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":125.49,\"whp\":236.2,\"whp_ci_low\":224.2,\"whp_ci_high\":248.2,\"bhp\":274.6,\"wtq_lbft\":219.6,\"wtq_ci_low\":208.4,\"wtq_ci_high\":230.7,\"ctq_lbft\":255.3,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":128.91,\"whp\":242.6,\"whp_ci_low\":231.7,\"whp_ci_high\":253.6,\"bhp\":282.1,\"wtq_lbft\":223.6,\"wtq_ci_low\":213.5,\"wtq_ci_high\":233.6,\"ctq_lbft\":260.0,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":134.09,\"whp\":252.4,\"whp_ci_low\":243.1,\"whp_ci_high\":261.7,\"bhp\":293.5,\"wtq_lbft\":230.5,\"wtq_ci_low\":222.0,\"wtq_ci_high\":239.0,\"ctq_lbft\":268.1,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":139.28,\"whp\":262.1,\"whp_ci_low\":254.4,\"whp_ci_high\":269.9,\"bhp\":304.8,\"wtq_lbft\":237.4,\"wtq_ci_low\":230.4,\"wtq_ci_high\":244.4,\"ctq_lbft\":276.0,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":142.73,\"whp\":268.6,\"whp_ci_low\":262.0,\"whp_ci_high\":275.3,\"bhp\":312.4,\"wtq_lbft\":241.2,\"wtq_ci_low\":235.2,\"wtq_ci_high\":247.1,\"ctq_lbft\":280.4,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":143.27,\"whp\":269.7,\"whp_ci_low\":263.0,\"whp_ci_high\":276.4,\"bhp\":313.6,\"wtq_lbft\":240.1,\"wtq_ci_low\":234.1,\"wtq_ci_high\":246.0,\"ctq_lbft\":279.1,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":143.31,\"whp\":269.7,\"whp_ci_low\":261.6,\"whp_ci_high\":277.9,\"bhp\":313.6,\"wtq_lbft\":238.1,\"wtq_ci_low\":230.9,\"wtq_ci_high\":245.3,\"ctq_lbft\":276.9,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":143.33,\"whp\":269.8,\"whp_ci_low\":259.4,\"whp_ci_high\":280.2,\"bhp\":313.7,\"wtq_lbft\":236.2,\"wtq_ci_low\":227.0,\"wtq_ci_high\":245.3,\"ctq_lbft\":274.6,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":143.35,\"whp\":269.8,\"whp_ci_low\":257.2,\"whp_ci_high\":282.5,\"bhp\":313.7,\"wtq_lbft\":234.2,\"wtq_ci_low\":223.3,\"wtq_ci_high\":245.2,\"ctq_lbft\":272.4,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":143.36,\"whp\":269.8,\"whp_ci_low\":255.7,\"whp_ci_high\":283.9,\"bhp\":313.8,\"wtq_lbft\":232.3,\"wtq_ci_low\":220.2,\"wtq_ci_high\":244.5,\"ctq_lbft\":270.1,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":143.15,\"whp\":269.4,\"whp_ci_low\":255.4,\"whp_ci_high\":283.5,\"bhp\":313.3,\"wtq_lbft\":230.1,\"wtq_ci_low\":218.1,\"wtq_ci_high\":242.1,\"ctq_lbft\":267.6,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":141.78,\"whp\":266.9,\"whp_ci_low\":254.5,\"whp_ci_high\":279.2,\"bhp\":310.3,\"wtq_lbft\":226.1,\"wtq_ci_low\":215.6,\"wtq_ci_high\":236.5,\"ctq_lbft\":262.9,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":139.69,\"whp\":262.9,\"whp_ci_low\":253.2,\"whp_ci_high\":272.7,\"bhp\":305.7,\"wtq_lbft\":221.0,\"wtq_ci_low\":212.8,\"wtq_ci_high\":229.2,\"ctq_lbft\":256.9,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":137.61,\"whp\":259.0,\"whp_ci_low\":251.9,\"whp_ci_high\":266.2,\"bhp\":301.2,\"wtq_lbft\":215.9,\"wtq_ci_low\":210.0,\"wtq_ci_high\":221.9,\"ctq_lbft\":251.1,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":136.23,\"whp\":256.4,\"whp_ci_low\":251.0,\"whp_ci_high\":261.9,\"bhp\":298.2,\"wtq_lbft\":212.1,\"wtq_ci_low\":207.6,\"wtq_ci_high\":216.6,\"ctq_lbft\":246.6,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":136.09,\"whp\":256.2,\"whp_ci_low\":250.9,\"whp_ci_high\":261.4,\"bhp\":297.9,\"wtq_lbft\":210.2,\"wtq_ci_low\":205.9,\"wtq_ci_high\":214.5,\"ctq_lbft\":244.4,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":136.53,\"whp\":257.0,\"whp_ci_low\":251.3,\"whp_ci_high\":262.7,\"bhp\":298.8,\"wtq_lbft\":209.3,\"wtq_ci_low\":204.6,\"wtq_ci_high\":213.9,\"ctq_lbft\":243.3,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":137.27,\"whp\":258.4,\"whp_ci_low\":252.0,\"whp_ci_high\":264.8,\"bhp\":300.4,\"wtq_lbft\":208.8,\"wtq_ci_low\":203.6,\"wtq_ci_high\":213.9,\"ctq_lbft\":242.8,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":138.16,\"whp\":260.0,\"whp_ci_low\":253.0,\"whp_ci_high\":267.1,\"bhp\":302.4,\"wtq_lbft\":208.5,\"wtq_ci_low\":202.9,\"wtq_ci_high\":214.2,\"ctq_lbft\":242.5,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":139.05,\"whp\":261.7,\"whp_ci_low\":254.2,\"whp_ci_high\":269.2,\"bhp\":304.3,\"wtq_lbft\":208.3,\"wtq_ci_low\":202.3,\"wtq_ci_high\":214.2,\"ctq_lbft\":242.2,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":139.81,\"whp\":263.2,\"whp_ci_low\":255.6,\"whp_ci_high\":270.7,\"bhp\":306.0,\"wtq_lbft\":207.8,\"wtq_ci_low\":201.8,\"wtq_ci_high\":213.8,\"ctq_lbft\":241.7,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":140.56,\"whp\":264.6,\"whp_ci_low\":257.0,\"whp_ci_high\":272.1,\"bhp\":307.6,\"wtq_lbft\":207.4,\"wtq_ci_low\":201.5,\"wtq_ci_high\":213.3,\"ctq_lbft\":241.2,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":141.34,\"whp\":266.0,\"whp_ci_low\":258.5,\"whp_ci_high\":273.6,\"bhp\":309.3,\"wtq_lbft\":207.0,\"wtq_ci_low\":201.1,\"wtq_ci_high\":212.9,\"ctq_lbft\":240.7,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":142.15,\"whp\":267.6,\"whp_ci_low\":260.0,\"whp_ci_high\":275.1,\"bhp\":311.1,\"wtq_lbft\":206.7,\"wtq_ci_low\":200.8,\"wtq_ci_high\":212.5,\"ctq_lbft\":240.3,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":143.01,\"whp\":269.2,\"whp_ci_low\":261.7,\"whp_ci_high\":276.7,\"bhp\":313.0,\"wtq_lbft\":206.4,\"wtq_ci_low\":200.6,\"wtq_ci_high\":212.1,\"ctq_lbft\":240.0,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":143.93,\"whp\":270.9,\"whp_ci_low\":263.5,\"whp_ci_high\":278.3,\"bhp\":315.0,\"wtq_lbft\":206.2,\"wtq_ci_low\":200.6,\"wtq_ci_high\":211.9,\"ctq_lbft\":239.8,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":144.99,\"whp\":272.9,\"whp_ci_low\":265.7,\"whp_ci_high\":280.1,\"bhp\":317.3,\"wtq_lbft\":206.2,\"wtq_ci_low\":200.8,\"wtq_ci_high\":211.7,\"ctq_lbft\":239.8,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":146.11,\"whp\":275.0,\"whp_ci_low\":268.1,\"whp_ci_high\":282.0,\"bhp\":319.8,\"wtq_lbft\":206.3,\"wtq_ci_low\":201.1,\"wtq_ci_high\":211.6,\"ctq_lbft\":239.9,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":147.23,\"whp\":277.1,\"whp_ci_low\":270.5,\"whp_ci_high\":283.7,\"bhp\":322.2,\"wtq_lbft\":206.4,\"wtq_ci_low\":201.5,\"wtq_ci_high\":211.4,\"ctq_lbft\":240.0,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":148.26,\"whp\":279.0,\"whp_ci_low\":272.8,\"whp_ci_high\":285.3,\"bhp\":324.5,\"wtq_lbft\":206.4,\"wtq_ci_low\":201.8,\"wtq_ci_high\":211.0,\"ctq_lbft\":240.0,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":149.17,\"whp\":280.8,\"whp_ci_low\":275.0,\"whp_ci_high\":286.6,\"bhp\":326.5,\"wtq_lbft\":206.2,\"wtq_ci_low\":202.0,\"wtq_ci_high\":210.5,\"ctq_lbft\":239.8,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":150.16,\"whp\":282.6,\"whp_ci_low\":277.5,\"whp_ci_high\":287.7,\"bhp\":328.6,\"wtq_lbft\":206.2,\"wtq_ci_low\":202.4,\"wtq_ci_high\":209.9,\"ctq_lbft\":239.7,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":151.12,\"whp\":284.4,\"whp_ci_low\":280.1,\"whp_ci_high\":288.8,\"bhp\":330.7,\"wtq_lbft\":206.1,\"wtq_ci_low\":202.9,\"wtq_ci_high\":209.2,\"ctq_lbft\":239.6,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":151.91,\"whp\":285.9,\"whp_ci_low\":282.3,\"whp_ci_high\":289.6,\"bhp\":332.5,\"wtq_lbft\":205.7,\"wtq_ci_low\":203.1,\"wtq_ci_high\":208.4,\"ctq_lbft\":239.2,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":152.37,\"whp\":286.8,\"whp_ci_low\":283.6,\"whp_ci_high\":290.0,\"bhp\":333.5,\"wtq_lbft\":204.9,\"wtq_ci_low\":202.6,\"wtq_ci_high\":207.3,\"ctq_lbft\":238.3,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":152.42,\"whp\":286.9,\"whp_ci_low\":283.7,\"whp_ci_high\":290.1,\"bhp\":333.6,\"wtq_lbft\":203.6,\"wtq_ci_low\":201.3,\"wtq_ci_high\":205.9,\"ctq_lbft\":236.8,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":152.27,\"whp\":286.6,\"whp_ci_low\":283.2,\"whp_ci_high\":290.0,\"bhp\":333.3,\"wtq_lbft\":202.0,\"wtq_ci_low\":199.6,\"wtq_ci_high\":204.5,\"ctq_lbft\":234.9,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":151.93,\"whp\":286.0,\"whp_ci_low\":282.0,\"whp_ci_high\":289.9,\"bhp\":332.5,\"wtq_lbft\":200.3,\"wtq_ci_low\":197.5,\"wtq_ci_high\":203.0,\"ctq_lbft\":232.9,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":151.37,\"whp\":284.9,\"whp_ci_low\":280.2,\"whp_ci_high\":289.6,\"bhp\":331.3,\"wtq_lbft\":198.2,\"wtq_ci_low\":195.0,\"wtq_ci_high\":201.4,\"ctq_lbft\":230.5,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":150.57,\"whp\":283.4,\"whp_ci_low\":277.8,\"whp_ci_high\":289.0,\"bhp\":329.5,\"wtq_lbft\":195.8,\"wtq_ci_low\":192.0,\"wtq_ci_high\":199.7,\"ctq_lbft\":227.7,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3987.9,\"distance_error_pct\":0.483,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":185.1,\"top_speed_mph\":115.0},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":4001.1,\"distance_error_pct\":0.553,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":54,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.476,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":107,\"top_speed_kmh\":180.0,\"top_speed_mph\":111.8},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3989.5,\"distance_error_pct\":0.448,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":90,\"top_speed_kmh\":186.1,\"top_speed_mph\":115.6},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3986.5,\"distance_error_pct\":0.43,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":80,\"top_speed_kmh\":184.4,\"top_speed_mph\":114.6},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3982.9,\"distance_error_pct\":0.522,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":57,\"top_speed_kmh\":187.1,\"top_speed_mph\":116.3},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3987.4,\"distance_error_pct\":0.644,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":186.5,\"top_speed_mph\":115.9}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 154 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 388 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"FAIL\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"321 WHP (+16.6% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"TAMPER DETECTED: Corner-exit WOT power (0.28–0.78g) averages 321.3 WHP (+16.6% above matched straight-line WOT).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: +0.29% | k_raw: 0.00051\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta +0.29% (limit <= +3.0%); unconstrained k_aero within 4.0% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +0.46%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +0.46% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"WARN\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.48% | Gear Lock: 0.80%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.48% (limit +/-0.50%); gear ratios match declared transmission within 0.80%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: -1.2%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity -1.2%.\"}]},\"tamper_gate03\":{\"session_id\":\"b7c75f77\",\"session_label\":\"[Tamper Test] GATE-03: Gear 4/5 Map Skew\",\"detected_platform\":\"Generic Motorsport CSV\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.0,\"max_climb_pct\":16.1,\"max_drop_pct\":-13.2,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":387,\"solve_time_ms\":77.6,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000445,\"k_aero_se_m_inv\":2.4e-05,\"k_aero_unconstrained_m_inv\":-7.2e-05,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.073,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":159.34,\"peak_spec_se_w_kg\":2.43,\"peak_whp\":299.9,\"peak_whp_rounded\":300,\"peak_bhp_rounded\":349,\"peak_wtq_lbft\":265.5,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":231.5,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":146.29,\"nasa_6pt_whp\":275.3,\"nasa_6pt_whp_rounded\":275,\"nasa_6pt_bhp_rounded\":320,\"certified_whp\":275.3,\"certified_whp_rounded\":275,\"base_wt_hp\":11.25,\"adjusted_wt_hp\":10.85,\"margin_wt_hp\":-1.15,\"verdict\":\"FLAGGED\",\"verdict_title\":\"TAMPER FLAG — TECH AUDIT REQUIRED (GATE-03)\",\"verdict_subtitle\":\"Telemetry integrity check failed (GATE-03). Vehicle held for Series Director ECU/CAN inspection.\",\"tamper_flagged\":true},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.31,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.51,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":60.37,\"relative_ratio\":1.76,\"sample_count\":1700,\"inertia_gamma\":0.1443},{\"gear\":4,\"rpm_per_kmh\":42.8,\"relative_ratio\":1.25,\"sample_count\":3832,\"inertia_gamma\":0.0967},{\"gear\":5,\"rpm_per_kmh\":34.26,\"relative_ratio\":1.0,\"sample_count\":795,\"inertia_gamma\":0.0794}],\"dyno_bins\":[{\"rpm\":5375,\"p_spec_w_kg\":141.0,\"p_spec_se_w_kg\":5.7,\"whp\":265.4,\"whp_ci_low\":244.4,\"whp_ci_high\":286.4,\"bhp\":308.6,\"wtq_lbft\":259.3,\"wtq_ci_low\":238.8,\"wtq_ci_high\":279.9,\"ctq_lbft\":301.5,\"sample_count\":12,\"is_nasa_6pt\":false,\"v_mean_ms\":34.663,\"v_cube_mean\":45884.72,\"hdg_sin\":-0.3978,\"hdg_cos\":0.5437,\"gear3_whp\":208.2,\"gear3_wtq\":203.4,\"gear3_count\":3,\"gear3_hdg_sin\":-0.4387,\"gear3_hdg_cos\":0.8974,\"gear4_whp\":289.0,\"gear4_wtq\":282.4,\"gear4_count\":7,\"gear4_hdg_sin\":-0.5672,\"gear4_hdg_cos\":0.8236,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5625,\"p_spec_w_kg\":142.38,\"p_spec_se_w_kg\":3.49,\"whp\":268.0,\"whp_ci_low\":255.1,\"whp_ci_high\":280.9,\"bhp\":311.6,\"wtq_lbft\":250.2,\"wtq_ci_low\":238.2,\"wtq_ci_high\":262.2,\"ctq_lbft\":291.0,\"sample_count\":36,\"is_nasa_6pt\":true,\"v_mean_ms\":40.219,\"v_cube_mean\":71006.77,\"hdg_sin\":-0.0904,\"hdg_cos\":-0.1596,\"gear3_whp\":213.8,\"gear3_wtq\":199.6,\"gear3_count\":5,\"gear3_hdg_sin\":-0.3996,\"gear3_hdg_cos\":0.9153,\"gear4_whp\":250.8,\"gear4_wtq\":234.2,\"gear4_count\":11,\"gear4_hdg_sin\":-0.5688,\"gear4_hdg_cos\":0.822,\"gear5_whp\":291.0,\"gear5_wtq\":271.7,\"gear5_count\":20,\"gear5_hdg_sin\":0.2501,\"gear5_hdg_cos\":-0.9682},{\"rpm\":5875,\"p_spec_w_kg\":157.76,\"p_spec_se_w_kg\":2.42,\"whp\":296.9,\"whp_ci_low\":288.0,\"whp_ci_high\":305.9,\"bhp\":345.3,\"wtq_lbft\":265.5,\"wtq_ci_low\":257.5,\"wtq_ci_high\":273.4,\"ctq_lbft\":308.7,\"sample_count\":56,\"is_nasa_6pt\":false,\"v_mean_ms\":44.649,\"v_cube_mean\":95778.26,\"hdg_sin\":0.1491,\"hdg_cos\":-0.6652,\"gear3_whp\":222.1,\"gear3_wtq\":198.6,\"gear3_count\":8,\"gear3_hdg_sin\":-0.3854,\"gear3_hdg_cos\":0.9212,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":310.0,\"gear5_wtq\":277.1,\"gear5_count\":47,\"gear5_hdg_sin\":0.2557,\"gear5_hdg_cos\":-0.9667},{\"rpm\":6125,\"p_spec_w_kg\":143.46,\"p_spec_se_w_kg\":7.99,\"whp\":270.0,\"whp_ci_low\":240.5,\"whp_ci_high\":299.5,\"bhp\":314.0,\"wtq_lbft\":231.5,\"wtq_ci_low\":206.3,\"wtq_ci_high\":256.8,\"ctq_lbft\":269.2,\"sample_count\":12,\"is_nasa_6pt\":true,\"v_mean_ms\":36.908,\"v_cube_mean\":62352.6,\"hdg_sin\":-0.1342,\"hdg_cos\":0.1131,\"gear3_whp\":228.6,\"gear3_wtq\":196.0,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4221,\"gear3_hdg_cos\":0.8816,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":327.9,\"gear5_wtq\":281.2,\"gear5_count\":5,\"gear5_hdg_sin\":0.2688,\"gear5_hdg_cos\":-0.9629},{\"rpm\":6375,\"p_spec_w_kg\":122.0,\"p_spec_se_w_kg\":1.16,\"whp\":229.6,\"whp_ci_low\":225.3,\"whp_ci_high\":233.9,\"bhp\":267.0,\"wtq_lbft\":189.2,\"wtq_ci_low\":185.7,\"wtq_ci_high\":192.7,\"ctq_lbft\":220.0,\"sample_count\":9,\"is_nasa_6pt\":false,\"v_mean_ms\":28.865,\"v_cube_mean\":24065.28,\"hdg_sin\":-0.34,\"hdg_cos\":0.9287,\"gear3_whp\":229.6,\"gear3_wtq\":189.2,\"gear3_count\":9,\"gear3_hdg_sin\":-0.34,\"gear3_hdg_cos\":0.9287,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":135.19,\"p_spec_se_w_kg\":4.44,\"whp\":254.4,\"whp_ci_low\":238.1,\"whp_ci_high\":270.8,\"bhp\":295.9,\"wtq_lbft\":201.7,\"wtq_ci_low\":188.7,\"wtq_ci_high\":214.7,\"ctq_lbft\":234.6,\"sample_count\":19,\"is_nasa_6pt\":true,\"v_mean_ms\":33.626,\"v_cube_mean\":42175.4,\"hdg_sin\":-0.3014,\"hdg_cos\":0.7685,\"gear3_whp\":233.4,\"gear3_wtq\":185.0,\"gear3_count\":14,\"gear3_hdg_sin\":-0.1085,\"gear3_hdg_cos\":0.8503,\"gear4_whp\":313.3,\"gear4_wtq\":248.4,\"gear4_count\":5,\"gear4_hdg_sin\":-0.8418,\"gear4_hdg_cos\":0.5394,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":155.15,\"p_spec_se_w_kg\":3.07,\"whp\":292.0,\"whp_ci_low\":280.7,\"whp_ci_high\":303.3,\"bhp\":339.6,\"wtq_lbft\":223.1,\"wtq_ci_low\":214.4,\"wtq_ci_high\":231.7,\"ctq_lbft\":259.4,\"sample_count\":62,\"is_nasa_6pt\":false,\"v_mean_ms\":41.106,\"v_cube_mean\":74320.82,\"hdg_sin\":-0.3287,\"hdg_cos\":0.3519,\"gear3_whp\":239.5,\"gear3_wtq\":183.0,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0074,\"gear3_hdg_cos\":0.7848,\"gear4_whp\":313.5,\"gear4_wtq\":239.5,\"gear4_count\":44,\"gear4_hdg_sin\":-0.4601,\"gear4_hdg_cos\":0.1748,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":159.34,\"p_spec_se_w_kg\":2.43,\"whp\":299.9,\"whp_ci_low\":290.9,\"whp_ci_high\":308.9,\"bhp\":348.7,\"wtq_lbft\":221.1,\"wtq_ci_low\":214.5,\"wtq_ci_high\":227.7,\"ctq_lbft\":257.1,\"sample_count\":83,\"is_nasa_6pt\":true,\"v_mean_ms\":43.113,\"v_cube_mean\":85383.18,\"hdg_sin\":-0.5879,\"hdg_cos\":0.5522,\"gear3_whp\":241.4,\"gear3_wtq\":177.9,\"gear3_count\":22,\"gear3_hdg_sin\":-0.0009,\"gear3_hdg_cos\":0.742,\"gear4_whp\":321.0,\"gear4_wtq\":236.6,\"gear4_count\":61,\"gear4_hdg_sin\":-0.7996,\"gear4_hdg_cos\":0.4837,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":156.74,\"p_spec_se_w_kg\":2.0,\"whp\":295.0,\"whp_ci_low\":287.7,\"whp_ci_high\":302.4,\"bhp\":343.1,\"wtq_lbft\":210.1,\"wtq_ci_low\":204.9,\"wtq_ci_high\":215.3,\"ctq_lbft\":244.3,\"sample_count\":70,\"is_nasa_6pt\":false,\"v_mean_ms\":45.088,\"v_cube_mean\":97771.03,\"hdg_sin\":-0.6793,\"hdg_cos\":0.4553,\"gear3_whp\":248.1,\"gear3_wtq\":176.7,\"gear3_count\":18,\"gear3_hdg_sin\":-0.0605,\"gear3_hdg_cos\":0.4733,\"gear4_whp\":311.3,\"gear4_wtq\":221.7,\"gear4_count\":52,\"gear4_hdg_sin\":-0.8935,\"gear4_hdg_cos\":0.4491,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":156.36,\"p_spec_se_w_kg\":2.46,\"whp\":294.3,\"whp_ci_low\":285.2,\"whp_ci_high\":303.4,\"bhp\":342.2,\"wtq_lbft\":202.7,\"wtq_ci_low\":196.5,\"wtq_ci_high\":209.0,\"ctq_lbft\":235.7,\"sample_count\":28,\"is_nasa_6pt\":true,\"v_mean_ms\":47.589,\"v_cube_mean\":112682.76,\"hdg_sin\":-0.5999,\"hdg_cos\":0.2511,\"gear3_whp\":255.8,\"gear3_wtq\":176.2,\"gear3_count\":5,\"gear3_hdg_sin\":0.7496,\"gear3_hdg_cos\":-0.6619,\"gear4_whp\":302.7,\"gear4_wtq\":208.5,\"gear4_count\":23,\"gear4_hdg_sin\":-0.8932,\"gear4_hdg_cos\":0.4496,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5400,\"p_spec_w_kg\":141.02,\"whp\":265.4,\"whp_ci_low\":245.4,\"whp_ci_high\":285.4,\"bhp\":308.6,\"wtq_lbft\":258.2,\"wtq_ci_low\":238.7,\"wtq_ci_high\":277.6,\"ctq_lbft\":300.2,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":141.14,\"whp\":265.7,\"whp_ci_low\":247.6,\"whp_ci_high\":283.7,\"bhp\":308.9,\"wtq_lbft\":256.0,\"wtq_ci_low\":238.6,\"wtq_ci_high\":273.4,\"ctq_lbft\":297.7,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":141.38,\"whp\":266.1,\"whp_ci_low\":249.8,\"whp_ci_high\":282.4,\"bhp\":309.4,\"wtq_lbft\":254.1,\"wtq_ci_low\":238.5,\"wtq_ci_high\":269.7,\"ctq_lbft\":295.5,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":141.71,\"whp\":266.7,\"whp_ci_low\":252.0,\"whp_ci_high\":281.5,\"bhp\":310.2,\"wtq_lbft\":252.4,\"wtq_ci_low\":238.4,\"wtq_ci_high\":266.4,\"ctq_lbft\":293.5,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":142.14,\"whp\":267.5,\"whp_ci_low\":254.1,\"whp_ci_high\":281.0,\"bhp\":311.1,\"wtq_lbft\":250.9,\"wtq_ci_low\":238.3,\"wtq_ci_high\":263.5,\"ctq_lbft\":291.8,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":143.01,\"whp\":269.2,\"whp_ci_low\":256.9,\"whp_ci_high\":281.5,\"bhp\":313.0,\"wtq_lbft\":250.2,\"wtq_ci_low\":238.8,\"wtq_ci_high\":261.7,\"ctq_lbft\":291.0,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":146.07,\"whp\":274.9,\"whp_ci_low\":263.7,\"whp_ci_high\":286.2,\"bhp\":319.7,\"wtq_lbft\":253.3,\"wtq_ci_low\":243.0,\"wtq_ci_high\":263.7,\"ctq_lbft\":294.6,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":150.39,\"whp\":283.1,\"whp_ci_low\":272.8,\"whp_ci_high\":293.3,\"bhp\":329.1,\"wtq_lbft\":258.5,\"wtq_ci_low\":249.2,\"wtq_ci_high\":267.9,\"ctq_lbft\":300.6,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":154.6,\"whp\":291.0,\"whp_ci_low\":281.5,\"whp_ci_high\":300.4,\"bhp\":338.4,\"wtq_lbft\":263.5,\"wtq_ci_low\":254.9,\"wtq_ci_high\":272.0,\"ctq_lbft\":306.4,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":157.35,\"whp\":296.2,\"whp_ci_low\":287.2,\"whp_ci_high\":305.2,\"bhp\":344.4,\"wtq_lbft\":265.9,\"wtq_ci_low\":257.8,\"wtq_ci_high\":274.0,\"ctq_lbft\":309.2,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":157.51,\"whp\":296.5,\"whp_ci_low\":287.0,\"whp_ci_high\":306.0,\"bhp\":344.7,\"wtq_lbft\":263.9,\"wtq_ci_low\":255.5,\"wtq_ci_high\":272.4,\"ctq_lbft\":306.9,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":155.75,\"whp\":293.2,\"whp_ci_low\":279.8,\"whp_ci_high\":306.5,\"bhp\":340.9,\"wtq_lbft\":258.8,\"wtq_ci_low\":247.0,\"wtq_ci_high\":270.6,\"ctq_lbft\":300.9,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":152.75,\"whp\":287.5,\"whp_ci_low\":268.3,\"whp_ci_high\":306.7,\"bhp\":334.3,\"wtq_lbft\":251.7,\"wtq_ci_low\":234.9,\"wtq_ci_high\":268.5,\"ctq_lbft\":292.6,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":149.07,\"whp\":280.6,\"whp_ci_low\":255.5,\"whp_ci_high\":305.6,\"bhp\":326.3,\"wtq_lbft\":243.6,\"wtq_ci_low\":221.8,\"wtq_ci_high\":265.3,\"ctq_lbft\":283.2,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":145.25,\"whp\":273.4,\"whp_ci_low\":244.5,\"whp_ci_high\":302.3,\"bhp\":317.9,\"wtq_lbft\":235.4,\"wtq_ci_low\":210.5,\"wtq_ci_high\":260.3,\"ctq_lbft\":273.7,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":141.46,\"whp\":266.3,\"whp_ci_low\":237.5,\"whp_ci_high\":295.0,\"bhp\":309.6,\"wtq_lbft\":227.4,\"wtq_ci_low\":202.8,\"wtq_ci_high\":252.0,\"ctq_lbft\":264.4,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":136.3,\"whp\":256.5,\"whp_ci_low\":232.5,\"whp_ci_high\":280.6,\"bhp\":298.3,\"wtq_lbft\":217.3,\"wtq_ci_low\":197.0,\"wtq_ci_high\":237.7,\"ctq_lbft\":252.7,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":130.58,\"whp\":245.8,\"whp_ci_low\":228.9,\"whp_ci_high\":262.7,\"bhp\":285.8,\"wtq_lbft\":206.5,\"wtq_ci_low\":192.4,\"wtq_ci_high\":220.7,\"ctq_lbft\":240.2,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":125.55,\"whp\":236.3,\"whp_ci_low\":226.6,\"whp_ci_high\":246.0,\"bhp\":274.8,\"wtq_lbft\":197.0,\"wtq_ci_low\":188.9,\"wtq_ci_high\":205.1,\"ctq_lbft\":229.1,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":122.45,\"whp\":230.5,\"whp_ci_low\":225.5,\"whp_ci_high\":235.5,\"bhp\":268.0,\"wtq_lbft\":190.6,\"wtq_ci_low\":186.5,\"wtq_ci_high\":194.7,\"ctq_lbft\":221.7,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":122.23,\"whp\":230.1,\"whp_ci_low\":225.4,\"whp_ci_high\":234.7,\"bhp\":267.5,\"wtq_lbft\":188.8,\"wtq_ci_low\":185.0,\"wtq_ci_high\":192.6,\"ctq_lbft\":219.5,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":123.85,\"whp\":233.1,\"whp_ci_low\":226.2,\"whp_ci_high\":240.0,\"bhp\":271.1,\"wtq_lbft\":189.8,\"wtq_ci_low\":184.2,\"wtq_ci_high\":195.4,\"ctq_lbft\":220.7,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":126.61,\"whp\":238.3,\"whp_ci_low\":228.0,\"whp_ci_high\":248.6,\"bhp\":277.1,\"wtq_lbft\":192.6,\"wtq_ci_low\":184.2,\"wtq_ci_high\":200.9,\"ctq_lbft\":223.9,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":130.0,\"whp\":244.7,\"whp_ci_low\":230.9,\"whp_ci_high\":258.5,\"bhp\":284.5,\"wtq_lbft\":196.2,\"wtq_ci_low\":185.2,\"wtq_ci_high\":207.3,\"ctq_lbft\":228.1,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":133.53,\"whp\":251.3,\"whp_ci_low\":235.3,\"whp_ci_high\":267.4,\"bhp\":292.2,\"wtq_lbft\":200.0,\"wtq_ci_low\":187.2,\"wtq_ci_high\":212.8,\"ctq_lbft\":232.6,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":136.97,\"whp\":257.8,\"whp_ci_low\":241.5,\"whp_ci_high\":274.1,\"bhp\":299.8,\"wtq_lbft\":203.6,\"wtq_ci_low\":190.8,\"wtq_ci_high\":216.5,\"ctq_lbft\":236.8,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":141.4,\"whp\":266.1,\"whp_ci_low\":250.6,\"whp_ci_high\":281.6,\"bhp\":309.5,\"wtq_lbft\":208.6,\"wtq_ci_low\":196.5,\"wtq_ci_high\":220.8,\"ctq_lbft\":242.6,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":146.29,\"whp\":275.3,\"whp_ci_low\":261.1,\"whp_ci_high\":289.6,\"bhp\":320.2,\"wtq_lbft\":214.2,\"wtq_ci_low\":203.2,\"wtq_ci_high\":225.3,\"ctq_lbft\":249.1,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":150.82,\"whp\":283.9,\"whp_ci_low\":271.0,\"whp_ci_high\":296.7,\"bhp\":330.1,\"wtq_lbft\":219.3,\"wtq_ci_low\":209.3,\"wtq_ci_high\":229.2,\"ctq_lbft\":254.9,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":154.17,\"whp\":290.2,\"whp_ci_low\":278.5,\"whp_ci_high\":301.9,\"bhp\":337.4,\"wtq_lbft\":222.5,\"wtq_ci_low\":213.5,\"wtq_ci_high\":231.5,\"ctq_lbft\":258.7,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":155.83,\"whp\":293.3,\"whp_ci_low\":282.3,\"whp_ci_high\":304.3,\"bhp\":341.0,\"wtq_lbft\":223.3,\"wtq_ci_low\":214.9,\"wtq_ci_high\":231.6,\"ctq_lbft\":259.6,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":157.07,\"whp\":295.6,\"whp_ci_low\":285.2,\"whp_ci_high\":306.1,\"bhp\":343.8,\"wtq_lbft\":223.4,\"wtq_ci_low\":215.5,\"wtq_ci_high\":231.3,\"ctq_lbft\":259.8,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":158.11,\"whp\":297.6,\"whp_ci_low\":287.6,\"whp_ci_high\":307.6,\"bhp\":346.0,\"wtq_lbft\":223.3,\"wtq_ci_low\":215.8,\"wtq_ci_high\":230.8,\"ctq_lbft\":259.6,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":158.87,\"whp\":299.0,\"whp_ci_low\":289.5,\"whp_ci_high\":308.6,\"bhp\":347.7,\"wtq_lbft\":222.8,\"wtq_ci_low\":215.7,\"wtq_ci_high\":229.9,\"ctq_lbft\":259.0,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":159.29,\"whp\":299.8,\"whp_ci_low\":290.7,\"whp_ci_high\":309.0,\"bhp\":348.6,\"wtq_lbft\":221.8,\"wtq_ci_low\":215.0,\"wtq_ci_high\":228.6,\"ctq_lbft\":257.9,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":159.28,\"whp\":299.8,\"whp_ci_low\":291.0,\"whp_ci_high\":308.6,\"bhp\":348.6,\"wtq_lbft\":220.2,\"wtq_ci_low\":213.8,\"wtq_ci_high\":226.7,\"ctq_lbft\":256.1,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":158.82,\"whp\":298.9,\"whp_ci_low\":290.6,\"whp_ci_high\":307.3,\"bhp\":347.6,\"wtq_lbft\":218.1,\"wtq_ci_low\":212.0,\"wtq_ci_high\":224.2,\"ctq_lbft\":253.6,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":158.13,\"whp\":297.6,\"whp_ci_low\":289.7,\"whp_ci_high\":305.6,\"bhp\":346.1,\"wtq_lbft\":215.6,\"wtq_ci_low\":209.9,\"wtq_ci_high\":221.4,\"ctq_lbft\":250.7,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":157.4,\"whp\":296.3,\"whp_ci_low\":288.7,\"whp_ci_high\":303.9,\"bhp\":344.5,\"wtq_lbft\":213.2,\"wtq_ci_low\":207.7,\"wtq_ci_high\":218.6,\"ctq_lbft\":247.9,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":156.87,\"whp\":295.3,\"whp_ci_low\":287.9,\"whp_ci_high\":302.7,\"bhp\":343.3,\"wtq_lbft\":211.0,\"wtq_ci_low\":205.7,\"wtq_ci_high\":216.3,\"ctq_lbft\":245.3,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":156.68,\"whp\":294.9,\"whp_ci_low\":287.5,\"whp_ci_high\":302.3,\"bhp\":342.9,\"wtq_lbft\":209.3,\"wtq_ci_low\":204.1,\"wtq_ci_high\":214.5,\"ctq_lbft\":243.4,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":156.56,\"whp\":294.7,\"whp_ci_low\":287.2,\"whp_ci_high\":302.2,\"bhp\":342.7,\"wtq_lbft\":207.7,\"wtq_ci_low\":202.4,\"wtq_ci_high\":213.0,\"ctq_lbft\":241.6,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":156.47,\"whp\":294.5,\"whp_ci_low\":286.7,\"whp_ci_high\":302.3,\"bhp\":342.4,\"wtq_lbft\":206.2,\"wtq_ci_low\":200.8,\"wtq_ci_high\":211.7,\"ctq_lbft\":239.8,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":156.4,\"whp\":294.4,\"whp_ci_low\":286.2,\"whp_ci_high\":302.6,\"bhp\":342.3,\"wtq_lbft\":204.8,\"wtq_ci_low\":199.1,\"wtq_ci_high\":210.5,\"ctq_lbft\":238.1,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":156.36,\"whp\":294.3,\"whp_ci_low\":285.6,\"whp_ci_high\":303.1,\"bhp\":342.2,\"wtq_lbft\":203.4,\"wtq_ci_low\":197.3,\"wtq_ci_high\":209.4,\"ctq_lbft\":236.5,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3968.1,\"distance_error_pct\":-0.017,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":186.6,\"top_speed_mph\":115.9},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3989.2,\"distance_error_pct\":0.254,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":54,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.8,\"distance_error_pct\":0.023,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":107,\"top_speed_kmh\":183.4,\"top_speed_mph\":114.0},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3972.6,\"distance_error_pct\":0.022,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":90,\"top_speed_kmh\":187.4,\"top_speed_mph\":116.4},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3981.3,\"distance_error_pct\":0.301,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":79,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3966.9,\"distance_error_pct\":0.118,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":57,\"top_speed_kmh\":188.9,\"top_speed_mph\":117.4},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3970.9,\"distance_error_pct\":0.227,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":187.3,\"top_speed_mph\":116.4}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 150 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 387 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"284 WHP (-2.2% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 581 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-2.2%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"FAIL\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: +31.82% | k_raw: -0.00007\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"TAMPER DETECTED: 4th-gear WHP exceeds 3rd-gear WHP by +31.82% (> +3.0% limit) / unconstrained drag skewed (-0.15x prior).\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +2.95%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +2.95% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.12% | Gear Lock: 4.14%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.12% (limit +/-0.50%); gear ratios match declared transmission within 4.14%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: +4.3%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +4.3%.\"}]},\"tamper_gate05\":{\"session_id\":\"84a771b3\",\"session_label\":\"[Tamper Test] GATE-05: CSV Velocity Scaled -2.4%\",\"detected_platform\":\"Generic Motorsport CSV\",\"file_count\":1,\"total_laps\":7,\"flying_laps_count\":5,\"golden_lap_number\":6,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3962.2,\"elevation_delta_m\":49.1,\"max_climb_pct\":17.1,\"max_drop_pct\":-12.7,\"sample_rate_hz\":10.0,\"total_samples\":7637,\"wot_samples\":387,\"solve_time_ms\":79.2,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000522,\"k_aero_se_m_inv\":2.6e-05,\"k_aero_unconstrained_m_inv\":0.00054,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.259,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":152.21,\"peak_spec_se_w_kg\":0.67,\"peak_whp\":286.5,\"peak_whp_rounded\":286,\"peak_bhp_rounded\":333,\"peak_wtq_lbft\":253.4,\"peak_wtq_rpm\":5875,\"avg_wtq_lbft\":228.2,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":141.43,\"nasa_6pt_whp\":266.2,\"nasa_6pt_whp_rounded\":266,\"nasa_6pt_bhp_rounded\":310,\"certified_whp\":266.2,\"certified_whp_rounded\":266,\"base_wt_hp\":11.64,\"adjusted_wt_hp\":11.24,\"margin_wt_hp\":-0.76,\"verdict\":\"FLAGGED\",\"verdict_title\":\"TAMPER FLAG — TECH AUDIT REQUIRED (GATE-05)\",\"verdict_subtitle\":\"Telemetry integrity check failed (GATE-05). Vehicle held for Series Director ECU/CAN inspection.\",\"tamper_flagged\":true},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"Time\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":147.5,\"relative_ratio\":4.26,\"sample_count\":0,\"inertia_gamma\":0.6205},{\"gear\":2,\"rpm_per_kmh\":86.0,\"relative_ratio\":2.49,\"sample_count\":0,\"inertia_gamma\":0.243},{\"gear\":3,\"rpm_per_kmh\":58.97,\"relative_ratio\":1.7,\"sample_count\":1710,\"inertia_gamma\":0.1399},{\"gear\":4,\"rpm_per_kmh\":43.08,\"relative_ratio\":1.25,\"sample_count\":3834,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.59,\"relative_ratio\":1.0,\"sample_count\":796,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":5125,\"p_spec_w_kg\":125.62,\"p_spec_se_w_kg\":0.72,\"whp\":236.4,\"whp_ci_low\":233.8,\"whp_ci_high\":239.1,\"bhp\":274.9,\"wtq_lbft\":242.3,\"wtq_ci_low\":239.6,\"wtq_ci_high\":245.0,\"ctq_lbft\":281.8,\"sample_count\":3,\"is_nasa_6pt\":true,\"v_mean_ms\":30.952,\"v_cube_mean\":31246.96,\"hdg_sin\":-0.5079,\"hdg_cos\":0.8552,\"gear3_whp\":null,\"gear3_wtq\":null,\"gear3_count\":0,\"gear3_hdg_sin\":null,\"gear3_hdg_cos\":null,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":5375,\"p_spec_w_kg\":125.1,\"p_spec_se_w_kg\":3.54,\"whp\":235.5,\"whp_ci_low\":222.4,\"whp_ci_high\":248.5,\"bhp\":273.8,\"wtq_lbft\":230.1,\"wtq_ci_low\":217.3,\"wtq_ci_high\":242.8,\"ctq_lbft\":267.5,\"sample_count\":27,\"is_nasa_6pt\":false,\"v_mean_ms\":35.305,\"v_cube_mean\":48870.47,\"hdg_sin\":-0.2527,\"hdg_cos\":0.2497,\"gear3_whp\":237.7,\"gear3_wtq\":232.3,\"gear3_count\":7,\"gear3_hdg_sin\":-0.4192,\"gear3_hdg_cos\":0.9062,\"gear4_whp\":217.1,\"gear4_wtq\":212.1,\"gear4_count\":11,\"gear4_hdg_sin\":-0.5605,\"gear4_hdg_cos\":0.8279,\"gear5_whp\":256.2,\"gear5_wtq\":250.3,\"gear5_count\":9,\"gear5_hdg_sin\":0.253,\"gear5_hdg_cos\":-0.9675},{\"rpm\":5625,\"p_spec_w_kg\":140.72,\"p_spec_se_w_kg\":0.99,\"whp\":264.9,\"whp_ci_low\":261.2,\"whp_ci_high\":268.5,\"bhp\":308.0,\"wtq_lbft\":247.3,\"wtq_ci_low\":243.9,\"wtq_ci_high\":250.7,\"ctq_lbft\":287.6,\"sample_count\":47,\"is_nasa_6pt\":true,\"v_mean_ms\":42.061,\"v_cube_mean\":78796.63,\"hdg_sin\":0.0755,\"hdg_cos\":-0.5403,\"gear3_whp\":247.7,\"gear3_wtq\":231.3,\"gear3_count\":5,\"gear3_hdg_sin\":-0.4001,\"gear3_hdg_cos\":0.9151,\"gear4_whp\":242.6,\"gear4_wtq\":226.5,\"gear4_count\":6,\"gear4_hdg_sin\":-0.5835,\"gear4_hdg_cos\":0.812,\"gear5_whp\":271.0,\"gear5_wtq\":253.0,\"gear5_count\":36,\"gear5_hdg_sin\":0.2514,\"gear5_hdg_cos\":-0.9678},{\"rpm\":5875,\"p_spec_w_kg\":150.62,\"p_spec_se_w_kg\":2.03,\"whp\":283.5,\"whp_ci_low\":276.0,\"whp_ci_high\":291.0,\"bhp\":329.6,\"wtq_lbft\":253.4,\"wtq_ci_low\":246.7,\"wtq_ci_high\":260.1,\"ctq_lbft\":294.7,\"sample_count\":34,\"is_nasa_6pt\":false,\"v_mean_ms\":43.813,\"v_cube_mean\":89391.34,\"hdg_sin\":0.1717,\"hdg_cos\":-0.6853,\"gear3_whp\":246.2,\"gear3_wtq\":220.1,\"gear3_count\":5,\"gear3_hdg_sin\":-0.3422,\"gear3_hdg_cos\":0.9386,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":289.9,\"gear5_wtq\":259.2,\"gear5_count\":29,\"gear5_hdg_sin\":0.2603,\"gear5_hdg_cos\":-0.9653},{\"rpm\":6125,\"p_spec_w_kg\":133.46,\"p_spec_se_w_kg\":1.18,\"whp\":251.2,\"whp_ci_low\":246.9,\"whp_ci_high\":255.5,\"bhp\":292.1,\"wtq_lbft\":215.4,\"wtq_ci_low\":211.7,\"wtq_ci_high\":219.1,\"ctq_lbft\":250.5,\"sample_count\":11,\"is_nasa_6pt\":true,\"v_mean_ms\":28.932,\"v_cube_mean\":24228.58,\"hdg_sin\":-0.4112,\"hdg_cos\":0.8871,\"gear3_whp\":251.2,\"gear3_wtq\":215.4,\"gear3_count\":11,\"gear3_hdg_sin\":-0.4112,\"gear3_hdg_cos\":0.8871,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6375,\"p_spec_w_kg\":137.82,\"p_spec_se_w_kg\":1.3,\"whp\":259.4,\"whp_ci_low\":254.6,\"whp_ci_high\":264.2,\"bhp\":301.6,\"wtq_lbft\":213.7,\"wtq_ci_low\":209.8,\"wtq_ci_high\":217.6,\"ctq_lbft\":248.5,\"sample_count\":17,\"is_nasa_6pt\":false,\"v_mean_ms\":31.624,\"v_cube_mean\":32991.73,\"hdg_sin\":-0.2049,\"hdg_cos\":0.8215,\"gear3_whp\":257.3,\"gear3_wtq\":212.0,\"gear3_count\":15,\"gear3_hdg_sin\":-0.1211,\"gear3_hdg_cos\":0.8573,\"gear4_whp\":null,\"gear4_wtq\":null,\"gear4_count\":0,\"gear4_hdg_sin\":null,\"gear4_hdg_cos\":null,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":148.62,\"p_spec_se_w_kg\":1.48,\"whp\":279.7,\"whp_ci_low\":274.3,\"whp_ci_high\":285.2,\"bhp\":325.3,\"wtq_lbft\":221.8,\"wtq_ci_low\":217.4,\"wtq_ci_high\":226.1,\"ctq_lbft\":257.9,\"sample_count\":39,\"is_nasa_6pt\":true,\"v_mean_ms\":38.488,\"v_cube_mean\":60470.85,\"hdg_sin\":-0.4578,\"hdg_cos\":0.5763,\"gear3_whp\":272.9,\"gear3_wtq\":216.3,\"gear3_count\":15,\"gear3_hdg_sin\":-0.0389,\"gear3_hdg_cos\":0.803,\"gear4_whp\":284.0,\"gear4_wtq\":225.1,\"gear4_count\":24,\"gear4_hdg_sin\":-0.7197,\"gear4_hdg_cos\":0.4347,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":150.06,\"p_spec_se_w_kg\":1.37,\"whp\":282.4,\"whp_ci_low\":277.4,\"whp_ci_high\":287.5,\"bhp\":328.4,\"wtq_lbft\":215.8,\"wtq_ci_low\":211.9,\"wtq_ci_high\":219.6,\"ctq_lbft\":250.9,\"sample_count\":84,\"is_nasa_6pt\":false,\"v_mean_ms\":42.096,\"v_cube_mean\":77180.75,\"hdg_sin\":-0.4724,\"hdg_cos\":0.3906,\"gear3_whp\":278.1,\"gear3_wtq\":212.5,\"gear3_count\":16,\"gear3_hdg_sin\":0.0403,\"gear3_hdg_cos\":0.7631,\"gear4_whp\":283.5,\"gear4_wtq\":216.6,\"gear4_count\":68,\"gear4_hdg_sin\":-0.593,\"gear4_hdg_cos\":0.303,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":152.21,\"p_spec_se_w_kg\":0.67,\"whp\":286.5,\"whp_ci_low\":284.0,\"whp_ci_high\":289.0,\"bhp\":333.1,\"wtq_lbft\":211.2,\"wtq_ci_low\":209.4,\"wtq_ci_high\":213.0,\"ctq_lbft\":245.6,\"sample_count\":80,\"is_nasa_6pt\":true,\"v_mean_ms\":41.745,\"v_cube_mean\":76862.39,\"hdg_sin\":-0.6092,\"hdg_cos\":0.5155,\"gear3_whp\":290.2,\"gear3_wtq\":213.9,\"gear3_count\":28,\"gear3_hdg_sin\":-0.0934,\"gear3_hdg_cos\":0.6179,\"gear4_whp\":284.5,\"gear4_wtq\":209.7,\"gear4_count\":52,\"gear4_hdg_sin\":-0.8869,\"gear4_hdg_cos\":0.4604,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":147.94,\"p_spec_se_w_kg\":1.13,\"whp\":278.5,\"whp_ci_low\":274.3,\"whp_ci_high\":282.6,\"bhp\":323.8,\"wtq_lbft\":198.3,\"wtq_ci_low\":195.3,\"wtq_ci_high\":201.3,\"ctq_lbft\":230.6,\"sample_count\":45,\"is_nasa_6pt\":false,\"v_mean_ms\":45.696,\"v_cube_mean\":97676.83,\"hdg_sin\":-0.6746,\"hdg_cos\":0.3006,\"gear3_whp\":290.3,\"gear3_wtq\":206.7,\"gear3_count\":6,\"gear3_hdg_sin\":0.749,\"gear3_hdg_cos\":-0.6626,\"gear4_whp\":276.6,\"gear4_wtq\":197.0,\"gear4_count\":39,\"gear4_hdg_sin\":-0.8937,\"gear4_hdg_cos\":0.4487,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":5150,\"p_spec_w_kg\":125.48,\"whp\":236.2,\"whp_ci_low\":231.6,\"whp_ci_high\":240.8,\"bhp\":274.6,\"wtq_lbft\":240.9,\"wtq_ci_low\":236.2,\"wtq_ci_high\":245.5,\"ctq_lbft\":280.1,\"is_nasa_6pt\":false},{\"rpm\":5200,\"p_spec_w_kg\":125.28,\"whp\":235.8,\"whp_ci_low\":227.9,\"whp_ci_high\":243.7,\"bhp\":274.2,\"wtq_lbft\":238.2,\"wtq_ci_low\":230.2,\"wtq_ci_high\":246.1,\"ctq_lbft\":276.9,\"is_nasa_6pt\":false},{\"rpm\":5250,\"p_spec_w_kg\":125.16,\"whp\":235.6,\"whp_ci_low\":225.2,\"whp_ci_high\":246.0,\"bhp\":273.9,\"wtq_lbft\":235.7,\"wtq_ci_low\":225.3,\"wtq_ci_high\":246.1,\"ctq_lbft\":274.0,\"is_nasa_6pt\":false},{\"rpm\":5300,\"p_spec_w_kg\":125.11,\"whp\":235.5,\"whp_ci_low\":223.4,\"whp_ci_high\":247.6,\"bhp\":273.8,\"wtq_lbft\":233.4,\"wtq_ci_low\":221.4,\"wtq_ci_high\":245.3,\"ctq_lbft\":271.3,\"is_nasa_6pt\":false},{\"rpm\":5350,\"p_spec_w_kg\":125.1,\"whp\":235.5,\"whp_ci_low\":222.5,\"whp_ci_high\":248.4,\"bhp\":273.8,\"wtq_lbft\":231.2,\"wtq_ci_low\":218.5,\"wtq_ci_high\":243.9,\"ctq_lbft\":268.8,\"is_nasa_6pt\":false},{\"rpm\":5400,\"p_spec_w_kg\":125.43,\"whp\":236.1,\"whp_ci_low\":223.3,\"whp_ci_high\":248.9,\"bhp\":274.5,\"wtq_lbft\":229.6,\"wtq_ci_low\":217.2,\"wtq_ci_high\":242.0,\"ctq_lbft\":267.0,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":127.71,\"whp\":240.4,\"whp_ci_low\":229.4,\"whp_ci_high\":251.4,\"bhp\":279.5,\"wtq_lbft\":231.6,\"wtq_ci_low\":221.0,\"wtq_ci_high\":242.3,\"ctq_lbft\":269.4,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":131.39,\"whp\":247.3,\"whp_ci_low\":239.0,\"whp_ci_high\":255.7,\"bhp\":287.6,\"wtq_lbft\":236.2,\"wtq_ci_low\":228.2,\"wtq_ci_high\":244.1,\"ctq_lbft\":274.6,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":135.56,\"whp\":255.2,\"whp_ci_low\":249.5,\"whp_ci_high\":260.8,\"bhp\":296.7,\"wtq_lbft\":241.5,\"wtq_ci_low\":236.1,\"wtq_ci_high\":246.8,\"ctq_lbft\":280.8,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":139.3,\"whp\":262.2,\"whp_ci_low\":258.3,\"whp_ci_high\":266.1,\"bhp\":304.9,\"wtq_lbft\":245.9,\"wtq_ci_low\":242.2,\"wtq_ci_high\":249.6,\"ctq_lbft\":285.9,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":141.98,\"whp\":267.2,\"whp_ci_low\":263.5,\"whp_ci_high\":271.0,\"bhp\":310.7,\"wtq_lbft\":248.4,\"wtq_ci_low\":244.9,\"wtq_ci_high\":251.9,\"ctq_lbft\":288.9,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":144.64,\"whp\":272.2,\"whp_ci_low\":267.8,\"whp_ci_high\":276.7,\"bhp\":316.6,\"wtq_lbft\":250.9,\"wtq_ci_low\":246.7,\"wtq_ci_high\":255.0,\"ctq_lbft\":291.7,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":147.19,\"whp\":277.0,\"whp_ci_low\":271.5,\"whp_ci_high\":282.6,\"bhp\":322.1,\"wtq_lbft\":253.0,\"wtq_ci_low\":248.0,\"wtq_ci_high\":258.1,\"ctq_lbft\":294.2,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":149.25,\"whp\":280.9,\"whp_ci_low\":274.2,\"whp_ci_high\":287.6,\"bhp\":326.6,\"wtq_lbft\":254.4,\"wtq_ci_low\":248.3,\"wtq_ci_high\":260.4,\"ctq_lbft\":295.8,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":150.45,\"whp\":283.2,\"whp_ci_low\":275.8,\"whp_ci_high\":290.6,\"bhp\":329.3,\"wtq_lbft\":254.2,\"wtq_ci_low\":247.6,\"wtq_ci_high\":260.9,\"ctq_lbft\":295.6,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":150.14,\"whp\":282.6,\"whp_ci_low\":275.2,\"whp_ci_high\":290.0,\"bhp\":328.6,\"wtq_lbft\":251.6,\"wtq_ci_low\":245.0,\"wtq_ci_high\":258.2,\"ctq_lbft\":292.5,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":146.91,\"whp\":276.5,\"whp_ci_low\":269.7,\"whp_ci_high\":283.3,\"bhp\":321.5,\"wtq_lbft\":244.1,\"wtq_ci_low\":238.1,\"wtq_ci_high\":250.1,\"ctq_lbft\":283.8,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":142.04,\"whp\":267.3,\"whp_ci_low\":261.4,\"whp_ci_high\":273.3,\"bhp\":310.9,\"wtq_lbft\":234.0,\"wtq_ci_low\":228.8,\"wtq_ci_high\":239.2,\"ctq_lbft\":272.1,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":137.17,\"whp\":258.2,\"whp_ci_low\":253.2,\"whp_ci_high\":263.2,\"bhp\":300.2,\"wtq_lbft\":224.1,\"wtq_ci_low\":219.8,\"wtq_ci_high\":228.5,\"ctq_lbft\":260.6,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":133.94,\"whp\":252.1,\"whp_ci_low\":247.7,\"whp_ci_high\":256.5,\"bhp\":293.1,\"wtq_lbft\":217.1,\"wtq_ci_low\":213.2,\"wtq_ci_high\":220.9,\"ctq_lbft\":252.4,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":133.53,\"whp\":251.3,\"whp_ci_low\":247.0,\"whp_ci_high\":255.7,\"bhp\":292.2,\"wtq_lbft\":214.6,\"wtq_ci_low\":210.9,\"wtq_ci_high\":218.3,\"ctq_lbft\":249.6,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":134.01,\"whp\":252.2,\"whp_ci_low\":247.8,\"whp_ci_high\":256.6,\"bhp\":293.3,\"wtq_lbft\":213.7,\"wtq_ci_low\":209.9,\"wtq_ci_high\":217.4,\"ctq_lbft\":248.5,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":134.86,\"whp\":253.8,\"whp_ci_low\":249.3,\"whp_ci_high\":258.3,\"bhp\":295.2,\"wtq_lbft\":213.3,\"wtq_ci_low\":209.5,\"wtq_ci_high\":217.1,\"ctq_lbft\":248.0,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":135.96,\"whp\":255.9,\"whp_ci_low\":251.3,\"whp_ci_high\":260.5,\"bhp\":297.6,\"wtq_lbft\":213.3,\"wtq_ci_low\":209.5,\"wtq_ci_high\":217.2,\"ctq_lbft\":248.1,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":137.19,\"whp\":258.2,\"whp_ci_low\":253.5,\"whp_ci_high\":263.0,\"bhp\":300.3,\"wtq_lbft\":213.6,\"wtq_ci_low\":209.7,\"wtq_ci_high\":217.5,\"ctq_lbft\":248.3,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":138.6,\"whp\":260.9,\"whp_ci_low\":256.0,\"whp_ci_high\":265.7,\"bhp\":303.3,\"wtq_lbft\":214.1,\"wtq_ci_low\":210.1,\"wtq_ci_high\":218.1,\"ctq_lbft\":248.9,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":140.9,\"whp\":265.2,\"whp_ci_low\":260.2,\"whp_ci_high\":270.2,\"bhp\":308.4,\"wtq_lbft\":216.0,\"wtq_ci_low\":211.9,\"wtq_ci_high\":220.0,\"ctq_lbft\":251.1,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":143.68,\"whp\":270.4,\"whp_ci_low\":265.2,\"whp_ci_high\":275.6,\"bhp\":314.5,\"wtq_lbft\":218.5,\"wtq_ci_low\":214.3,\"wtq_ci_high\":222.7,\"ctq_lbft\":254.1,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":146.31,\"whp\":275.4,\"whp_ci_low\":270.0,\"whp_ci_high\":280.7,\"bhp\":320.2,\"wtq_lbft\":220.8,\"wtq_ci_low\":216.5,\"wtq_ci_high\":225.1,\"ctq_lbft\":256.8,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":148.17,\"whp\":278.9,\"whp_ci_low\":273.4,\"whp_ci_high\":284.3,\"bhp\":324.3,\"wtq_lbft\":221.9,\"wtq_ci_low\":217.6,\"wtq_ci_high\":226.3,\"ctq_lbft\":258.1,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":148.85,\"whp\":280.2,\"whp_ci_low\":274.7,\"whp_ci_high\":285.6,\"bhp\":325.8,\"wtq_lbft\":221.3,\"wtq_ci_low\":217.0,\"wtq_ci_high\":225.6,\"ctq_lbft\":257.3,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":149.2,\"whp\":280.8,\"whp_ci_low\":275.4,\"whp_ci_high\":286.2,\"bhp\":326.5,\"wtq_lbft\":220.1,\"wtq_ci_low\":215.9,\"wtq_ci_high\":224.4,\"ctq_lbft\":256.0,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":149.44,\"whp\":281.3,\"whp_ci_low\":275.9,\"whp_ci_high\":286.6,\"bhp\":327.1,\"wtq_lbft\":218.9,\"wtq_ci_low\":214.7,\"wtq_ci_high\":223.0,\"ctq_lbft\":254.5,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":149.66,\"whp\":281.7,\"whp_ci_low\":276.4,\"whp_ci_high\":286.9,\"bhp\":327.5,\"wtq_lbft\":217.6,\"wtq_ci_low\":213.5,\"wtq_ci_high\":221.6,\"ctq_lbft\":253.0,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":149.9,\"whp\":282.1,\"whp_ci_low\":277.0,\"whp_ci_high\":287.3,\"bhp\":328.1,\"wtq_lbft\":216.3,\"wtq_ci_low\":212.4,\"wtq_ci_high\":220.3,\"ctq_lbft\":251.5,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":150.26,\"whp\":282.8,\"whp_ci_low\":277.9,\"whp_ci_high\":287.7,\"bhp\":328.9,\"wtq_lbft\":215.3,\"wtq_ci_low\":211.5,\"wtq_ci_high\":219.0,\"ctq_lbft\":250.3,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":150.78,\"whp\":283.8,\"whp_ci_low\":279.4,\"whp_ci_high\":288.2,\"bhp\":330.0,\"wtq_lbft\":214.5,\"wtq_ci_low\":211.1,\"wtq_ci_high\":217.8,\"ctq_lbft\":249.4,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":151.35,\"whp\":284.9,\"whp_ci_low\":281.2,\"whp_ci_high\":288.6,\"bhp\":331.3,\"wtq_lbft\":213.7,\"wtq_ci_low\":211.0,\"wtq_ci_high\":216.5,\"ctq_lbft\":248.5,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":151.86,\"whp\":285.8,\"whp_ci_low\":282.8,\"whp_ci_high\":288.8,\"bhp\":332.4,\"wtq_lbft\":212.9,\"wtq_ci_low\":210.7,\"wtq_ci_high\":215.2,\"ctq_lbft\":247.6,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":152.17,\"whp\":286.4,\"whp_ci_low\":283.9,\"whp_ci_high\":289.0,\"bhp\":333.0,\"wtq_lbft\":211.9,\"wtq_ci_low\":210.0,\"wtq_ci_high\":213.8,\"ctq_lbft\":246.4,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":152.16,\"whp\":286.4,\"whp_ci_low\":283.9,\"whp_ci_high\":288.9,\"bhp\":333.0,\"wtq_lbft\":210.4,\"wtq_ci_low\":208.5,\"wtq_ci_high\":212.2,\"ctq_lbft\":244.6,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":151.76,\"whp\":285.6,\"whp_ci_low\":283.0,\"whp_ci_high\":288.3,\"bhp\":332.1,\"wtq_lbft\":208.4,\"wtq_ci_low\":206.5,\"wtq_ci_high\":210.3,\"ctq_lbft\":242.3,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":151.01,\"whp\":284.2,\"whp_ci_low\":281.4,\"whp_ci_high\":287.1,\"bhp\":330.5,\"wtq_lbft\":205.9,\"wtq_ci_low\":203.8,\"wtq_ci_high\":208.0,\"ctq_lbft\":239.4,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":149.96,\"whp\":282.3,\"whp_ci_low\":279.0,\"whp_ci_high\":285.5,\"bhp\":328.2,\"wtq_lbft\":203.1,\"wtq_ci_low\":200.7,\"wtq_ci_high\":205.4,\"ctq_lbft\":236.1,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":148.67,\"whp\":279.8,\"whp_ci_low\":276.0,\"whp_ci_high\":283.6,\"bhp\":325.4,\"wtq_lbft\":200.0,\"wtq_ci_low\":197.2,\"wtq_ci_high\":202.7,\"ctq_lbft\":232.5,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3874.1,\"distance_error_pct\":-2.385,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":0,\"top_speed_kmh\":180.6,\"top_speed_mph\":112.2},{\"lap_number\":2,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3885.3,\"distance_error_pct\":-2.358,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":54,\"top_speed_kmh\":181.1,\"top_speed_mph\":112.5},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3867.0,\"distance_error_pct\":-2.395,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3099.8,\"wot_sample_count\":107,\"top_speed_kmh\":175.4,\"top_speed_mph\":109.0},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3872.5,\"distance_error_pct\":-2.499,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":90,\"top_speed_kmh\":181.5,\"top_speed_mph\":112.8},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3875.4,\"distance_error_pct\":-2.366,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":79,\"top_speed_kmh\":179.9,\"top_speed_mph\":111.8},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3868.0,\"distance_error_pct\":-2.376,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":57,\"top_speed_kmh\":182.3,\"top_speed_mph\":113.3},{\"lap_number\":7,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3868.9,\"distance_error_pct\":-2.348,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3095.0,\"wot_sample_count\":0,\"top_speed_kmh\":181.9,\"top_speed_mph\":113.0}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 147 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 387 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"274 WHP (-2.3% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 593 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-2.3%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: +0.12% | k_raw: 0.00054\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta +0.12% (limit <= +3.0%); unconstrained k_aero within 10.3% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +0.74%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 5 flying laps (top-3 lap envelope +0.74% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"FAIL\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: -2.38% | Gear Lock: 0.59%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"TAMPER DETECTED: Integrated velocity distance deviates -2.38% from 2D GPS track loop (limit +/-0.50%) or gear ratio shift (0.6%).\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 6.7 lbs | Early/Late: -0.0%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 6.7 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity -0.0%.\"}]},\"sonoma_vbox_34laps__unbounded\":{\"session_id\":\"b5078d5a\",\"session_label\":\"VBOX0036-Race (Sonoma 34-Lap Session)\",\"detected_platform\":\"Racelogic VBOX (CSV)\",\"file_count\":34,\"total_laps\":34,\"flying_laps_count\":31,\"golden_lap_number\":25,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.3,\"max_climb_pct\":17.9,\"max_drop_pct\":-12.1,\"sample_rate_hz\":10.0,\"total_samples\":38412,\"wot_samples\":2472,\"solve_time_ms\":216.0,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":false,\"use_dynamic_fuel_mass\":false,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000485,\"k_aero_se_m_inv\":1e-05,\"k_aero_unconstrained_m_inv\":0.000485,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.169,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":156.17,\"peak_spec_se_w_kg\":0.47,\"peak_whp\":293.9,\"peak_whp_rounded\":294,\"peak_bhp_rounded\":342,\"peak_wtq_lbft\":258.4,\"peak_wtq_rpm\":5125,\"avg_wtq_lbft\":236.5,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":147.78,\"nasa_6pt_whp\":278.2,\"nasa_6pt_whp_rounded\":278,\"nasa_6pt_bhp_rounded\":323,\"certified_whp\":278.2,\"certified_whp_rounded\":278,\"base_wt_hp\":11.13,\"adjusted_wt_hp\":10.73,\"margin_wt_hp\":-1.27,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.73 : 1 is below ST4 / TT4 minimum 12.00 : 1 (278 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"ddd°mmm.mmmmm'\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"ElapsedTimeSeconds\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":148.84,\"relative_ratio\":4.3,\"sample_count\":8,\"inertia_gamma\":0.6309},{\"gear\":2,\"rpm_per_kmh\":85.49,\"relative_ratio\":2.47,\"sample_count\":84,\"inertia_gamma\":0.2406},{\"gear\":3,\"rpm_per_kmh\":58.6,\"relative_ratio\":1.69,\"sample_count\":10323,\"inertia_gamma\":0.1388},{\"gear\":4,\"rpm_per_kmh\":43.06,\"relative_ratio\":1.24,\"sample_count\":17361,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.59,\"relative_ratio\":1.0,\"sample_count\":3764,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":4875,\"p_spec_w_kg\":120.01,\"p_spec_se_w_kg\":3.31,\"whp\":225.9,\"whp_ci_low\":213.7,\"whp_ci_high\":238.1,\"bhp\":262.7,\"wtq_lbft\":243.4,\"wtq_ci_low\":230.2,\"wtq_ci_high\":256.5,\"ctq_lbft\":283.0,\"sample_count\":28,\"is_nasa_6pt\":false,\"v_mean_ms\":33.001,\"v_cube_mean\":38413.74,\"hdg_sin\":-0.306,\"hdg_cos\":0.139,\"gear3_whp\":232.0,\"gear3_wtq\":249.9,\"gear3_count\":3,\"gear3_hdg_sin\":-0.3974,\"gear3_hdg_cos\":0.9176,\"gear4_whp\":214.1,\"gear4_wtq\":230.7,\"gear4_count\":15,\"gear4_hdg_sin\":-0.6897,\"gear4_hdg_cos\":0.7125,\"gear5_whp\":241.8,\"gear5_wtq\":260.5,\"gear5_count\":10,\"gear5_hdg_sin\":0.2971,\"gear5_hdg_cos\":-0.9548},{\"rpm\":5125,\"p_spec_w_kg\":133.98,\"p_spec_se_w_kg\":1.99,\"whp\":252.2,\"whp_ci_low\":244.8,\"whp_ci_high\":259.5,\"bhp\":293.2,\"wtq_lbft\":258.4,\"wtq_ci_low\":250.9,\"wtq_ci_high\":265.9,\"ctq_lbft\":300.5,\"sample_count\":34,\"is_nasa_6pt\":true,\"v_mean_ms\":35.364,\"v_cube_mean\":45963.88,\"hdg_sin\":-0.3593,\"hdg_cos\":0.2543,\"gear3_whp\":null,\"gear3_wtq\":null,\"gear3_count\":0,\"gear3_hdg_sin\":null,\"gear3_hdg_cos\":null,\"gear4_whp\":252.3,\"gear4_wtq\":258.6,\"gear4_count\":23,\"gear4_hdg_sin\":-0.6385,\"gear4_hdg_cos\":0.7525,\"gear5_whp\":251.7,\"gear5_wtq\":257.9,\"gear5_count\":10,\"gear5_hdg_sin\":0.2854,\"gear5_hdg_cos\":-0.9584},{\"rpm\":5375,\"p_spec_w_kg\":130.29,\"p_spec_se_w_kg\":2.13,\"whp\":245.2,\"whp_ci_low\":237.4,\"whp_ci_high\":253.1,\"bhp\":285.2,\"wtq_lbft\":239.6,\"wtq_ci_low\":231.9,\"wtq_ci_high\":247.3,\"ctq_lbft\":278.6,\"sample_count\":79,\"is_nasa_6pt\":false,\"v_mean_ms\":35.978,\"v_cube_mean\":49729.47,\"hdg_sin\":-0.3693,\"hdg_cos\":0.2749,\"gear3_whp\":247.5,\"gear3_wtq\":241.8,\"gear3_count\":9,\"gear3_hdg_sin\":-0.3635,\"gear3_hdg_cos\":0.9282,\"gear4_whp\":233.4,\"gear4_wtq\":228.1,\"gear4_count\":48,\"gear4_hdg_sin\":-0.6633,\"gear4_hdg_cos\":0.7197,\"gear5_whp\":270.2,\"gear5_wtq\":264.0,\"gear5_count\":22,\"gear5_hdg_sin\":0.27,\"gear5_hdg_cos\":-0.9627},{\"rpm\":5625,\"p_spec_w_kg\":138.35,\"p_spec_se_w_kg\":1.44,\"whp\":260.4,\"whp_ci_low\":255.1,\"whp_ci_high\":265.7,\"bhp\":302.8,\"wtq_lbft\":243.1,\"wtq_ci_low\":238.2,\"wtq_ci_high\":248.1,\"ctq_lbft\":282.7,\"sample_count\":145,\"is_nasa_6pt\":true,\"v_mean_ms\":40.88,\"v_cube_mean\":73204.81,\"hdg_sin\":-0.0475,\"hdg_cos\":-0.3118,\"gear3_whp\":253.2,\"gear3_wtq\":236.4,\"gear3_count\":17,\"gear3_hdg_sin\":-0.3516,\"gear3_hdg_cos\":0.9334,\"gear4_whp\":236.3,\"gear4_wtq\":220.6,\"gear4_count\":37,\"gear4_hdg_sin\":-0.6594,\"gear4_hdg_cos\":0.7249,\"gear5_whp\":271.6,\"gear5_wtq\":253.6,\"gear5_count\":91,\"gear5_hdg_sin\":0.2581,\"gear5_hdg_cos\":-0.966},{\"rpm\":5875,\"p_spec_w_kg\":149.11,\"p_spec_se_w_kg\":0.95,\"whp\":280.7,\"whp_ci_low\":277.2,\"whp_ci_high\":284.1,\"bhp\":326.3,\"wtq_lbft\":250.9,\"wtq_ci_low\":247.8,\"wtq_ci_high\":254.0,\"ctq_lbft\":291.7,\"sample_count\":334,\"is_nasa_6pt\":false,\"v_mean_ms\":45.009,\"v_cube_mean\":94588.93,\"hdg_sin\":0.1134,\"hdg_cos\":-0.6771,\"gear3_whp\":264.5,\"gear3_wtq\":236.5,\"gear3_count\":20,\"gear3_hdg_sin\":-0.2877,\"gear3_hdg_cos\":0.859,\"gear4_whp\":245.8,\"gear4_wtq\":219.7,\"gear4_count\":37,\"gear4_hdg_sin\":-0.7246,\"gear4_hdg_cos\":0.6633,\"gear5_whp\":286.5,\"gear5_wtq\":256.1,\"gear5_count\":277,\"gear5_hdg_sin\":0.2543,\"gear5_hdg_cos\":-0.967},{\"rpm\":6125,\"p_spec_w_kg\":154.52,\"p_spec_se_w_kg\":1.23,\"whp\":290.8,\"whp_ci_low\":286.3,\"whp_ci_high\":295.4,\"bhp\":338.2,\"wtq_lbft\":249.4,\"wtq_ci_low\":245.5,\"wtq_ci_high\":253.3,\"ctq_lbft\":290.0,\"sample_count\":187,\"is_nasa_6pt\":true,\"v_mean_ms\":42.292,\"v_cube_mean\":83508.33,\"hdg_sin\":-0.0728,\"hdg_cos\":-0.2349,\"gear3_whp\":272.2,\"gear3_wtq\":233.4,\"gear3_count\":42,\"gear3_hdg_sin\":-0.1997,\"gear3_hdg_cos\":0.7697,\"gear4_whp\":265.4,\"gear4_wtq\":227.6,\"gear4_count\":41,\"gear4_hdg_sin\":-0.8065,\"gear4_hdg_cos\":0.5839,\"gear5_whp\":308.4,\"gear5_wtq\":264.4,\"gear5_count\":104,\"gear5_hdg_sin\":0.2677,\"gear5_hdg_cos\":-0.9634},{\"rpm\":6375,\"p_spec_w_kg\":147.03,\"p_spec_se_w_kg\":0.75,\"whp\":276.7,\"whp_ci_low\":274.0,\"whp_ci_high\":279.5,\"bhp\":321.8,\"wtq_lbft\":228.0,\"wtq_ci_low\":225.7,\"wtq_ci_high\":230.3,\"ctq_lbft\":265.1,\"sample_count\":137,\"is_nasa_6pt\":false,\"v_mean_ms\":35.179,\"v_cube_mean\":46503.71,\"hdg_sin\":-0.413,\"hdg_cos\":0.677,\"gear3_whp\":277.8,\"gear3_wtq\":228.9,\"gear3_count\":73,\"gear3_hdg_sin\":-0.0821,\"gear3_hdg_cos\":0.7829,\"gear4_whp\":275.5,\"gear4_wtq\":227.0,\"gear4_count\":64,\"gear4_hdg_sin\":-0.7905,\"gear4_hdg_cos\":0.5562,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":150.49,\"p_spec_se_w_kg\":0.53,\"whp\":283.3,\"whp_ci_low\":281.3,\"whp_ci_high\":285.2,\"bhp\":329.4,\"wtq_lbft\":224.6,\"wtq_ci_low\":223.0,\"wtq_ci_high\":226.1,\"ctq_lbft\":261.1,\"sample_count\":198,\"is_nasa_6pt\":true,\"v_mean_ms\":35.837,\"v_cube_mean\":49308.52,\"hdg_sin\":-0.2618,\"hdg_cos\":0.6219,\"gear3_whp\":280.2,\"gear3_wtq\":222.1,\"gear3_count\":121,\"gear3_hdg_sin\":0.0697,\"gear3_hdg_cos\":0.7031,\"gear4_whp\":288.1,\"gear4_wtq\":228.4,\"gear4_count\":77,\"gear4_hdg_sin\":-0.7827,\"gear4_hdg_cos\":0.4944,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":152.98,\"p_spec_se_w_kg\":0.57,\"whp\":287.9,\"whp_ci_low\":285.9,\"whp_ci_high\":290.0,\"bhp\":334.8,\"wtq_lbft\":220.0,\"wtq_ci_low\":218.4,\"wtq_ci_high\":221.6,\"ctq_lbft\":255.8,\"sample_count\":306,\"is_nasa_6pt\":false,\"v_mean_ms\":38.913,\"v_cube_mean\":62975.14,\"hdg_sin\":-0.3286,\"hdg_cos\":0.5464,\"gear3_whp\":284.0,\"gear3_wtq\":217.0,\"gear3_count\":143,\"gear3_hdg_sin\":0.0779,\"gear3_hdg_cos\":0.6997,\"gear4_whp\":291.4,\"gear4_wtq\":222.6,\"gear4_count\":163,\"gear4_hdg_sin\":-0.6852,\"gear4_hdg_cos\":0.4119,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":156.17,\"p_spec_se_w_kg\":0.47,\"whp\":293.9,\"whp_ci_low\":292.2,\"whp_ci_high\":295.7,\"bhp\":341.8,\"wtq_lbft\":216.7,\"wtq_ci_low\":215.4,\"wtq_ci_high\":218.0,\"ctq_lbft\":251.9,\"sample_count\":516,\"is_nasa_6pt\":true,\"v_mean_ms\":42.315,\"v_cube_mean\":79582.96,\"hdg_sin\":-0.5234,\"hdg_cos\":0.5042,\"gear3_whp\":292.0,\"gear3_wtq\":215.2,\"gear3_count\":156,\"gear3_hdg_sin\":-0.0781,\"gear3_hdg_cos\":0.7506,\"gear4_whp\":294.8,\"gear4_wtq\":217.3,\"gear4_count\":360,\"gear4_hdg_sin\":-0.7164,\"gear4_hdg_cos\":0.3974,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":155.04,\"p_spec_se_w_kg\":0.35,\"whp\":291.8,\"whp_ci_low\":290.5,\"whp_ci_high\":293.1,\"bhp\":339.3,\"wtq_lbft\":207.8,\"wtq_ci_low\":206.9,\"wtq_ci_high\":208.7,\"ctq_lbft\":241.6,\"sample_count\":390,\"is_nasa_6pt\":false,\"v_mean_ms\":43.71,\"v_cube_mean\":87820.53,\"hdg_sin\":-0.6323,\"hdg_cos\":0.4827,\"gear3_whp\":294.5,\"gear3_wtq\":209.7,\"gear3_count\":120,\"gear3_hdg_sin\":-0.0555,\"gear3_hdg_cos\":0.5384,\"gear4_whp\":290.6,\"gear4_wtq\":207.0,\"gear4_count\":270,\"gear4_hdg_sin\":-0.8887,\"gear4_hdg_cos\":0.4579,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":153.19,\"p_spec_se_w_kg\":0.92,\"whp\":288.3,\"whp_ci_low\":284.9,\"whp_ci_high\":291.7,\"bhp\":335.3,\"wtq_lbft\":198.6,\"wtq_ci_low\":196.3,\"wtq_ci_high\":201.0,\"ctq_lbft\":230.9,\"sample_count\":97,\"is_nasa_6pt\":true,\"v_mean_ms\":46.011,\"v_cube_mean\":101070.03,\"hdg_sin\":-0.7004,\"hdg_cos\":0.436,\"gear3_whp\":298.1,\"gear3_wtq\":205.3,\"gear3_count\":21,\"gear3_hdg_sin\":-0.0051,\"gear3_hdg_cos\":0.3821,\"gear4_whp\":285.6,\"gear4_wtq\":196.7,\"gear4_count\":76,\"gear4_hdg_sin\":-0.8925,\"gear4_hdg_cos\":0.451,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":4900,\"p_spec_w_kg\":122.25,\"whp\":230.1,\"whp_ci_low\":218.6,\"whp_ci_high\":241.6,\"bhp\":267.6,\"wtq_lbft\":246.6,\"wtq_ci_low\":234.4,\"wtq_ci_high\":258.9,\"ctq_lbft\":286.8,\"is_nasa_6pt\":false},{\"rpm\":4950,\"p_spec_w_kg\":126.38,\"whp\":237.9,\"whp_ci_low\":227.8,\"whp_ci_high\":247.9,\"bhp\":276.6,\"wtq_lbft\":252.4,\"wtq_ci_low\":241.7,\"wtq_ci_high\":263.0,\"ctq_lbft\":293.5,\"is_nasa_6pt\":false},{\"rpm\":5000,\"p_spec_w_kg\":129.84,\"whp\":244.4,\"whp_ci_low\":235.6,\"whp_ci_high\":253.2,\"bhp\":284.2,\"wtq_lbft\":256.7,\"wtq_ci_low\":247.4,\"wtq_ci_high\":266.0,\"ctq_lbft\":298.5,\"is_nasa_6pt\":false},{\"rpm\":5050,\"p_spec_w_kg\":132.4,\"whp\":249.2,\"whp_ci_low\":241.3,\"whp_ci_high\":257.1,\"bhp\":289.8,\"wtq_lbft\":259.2,\"wtq_ci_low\":250.9,\"wtq_ci_high\":267.4,\"ctq_lbft\":301.4,\"is_nasa_6pt\":false},{\"rpm\":5100,\"p_spec_w_kg\":133.79,\"whp\":251.8,\"whp_ci_low\":244.4,\"whp_ci_high\":259.2,\"bhp\":292.8,\"wtq_lbft\":259.3,\"wtq_ci_low\":251.7,\"wtq_ci_high\":267.0,\"ctq_lbft\":301.5,\"is_nasa_6pt\":false},{\"rpm\":5150,\"p_spec_w_kg\":133.87,\"whp\":252.0,\"whp_ci_low\":244.6,\"whp_ci_high\":259.3,\"bhp\":293.0,\"wtq_lbft\":257.0,\"wtq_ci_low\":249.5,\"wtq_ci_high\":264.5,\"ctq_lbft\":298.8,\"is_nasa_6pt\":false},{\"rpm\":5200,\"p_spec_w_kg\":133.18,\"whp\":250.7,\"whp_ci_low\":243.2,\"whp_ci_high\":258.1,\"bhp\":291.5,\"wtq_lbft\":253.2,\"wtq_ci_low\":245.7,\"wtq_ci_high\":260.7,\"ctq_lbft\":294.4,\"is_nasa_6pt\":false},{\"rpm\":5250,\"p_spec_w_kg\":132.13,\"whp\":248.7,\"whp_ci_low\":241.1,\"whp_ci_high\":256.3,\"bhp\":289.2,\"wtq_lbft\":248.8,\"wtq_ci_low\":241.2,\"wtq_ci_high\":256.4,\"ctq_lbft\":289.3,\"is_nasa_6pt\":false},{\"rpm\":5300,\"p_spec_w_kg\":131.09,\"whp\":246.7,\"whp_ci_low\":239.0,\"whp_ci_high\":254.5,\"bhp\":286.9,\"wtq_lbft\":244.5,\"wtq_ci_low\":236.8,\"wtq_ci_high\":252.2,\"ctq_lbft\":284.3,\"is_nasa_6pt\":false},{\"rpm\":5350,\"p_spec_w_kg\":130.4,\"whp\":245.4,\"whp_ci_low\":237.6,\"whp_ci_high\":253.3,\"bhp\":285.4,\"wtq_lbft\":240.9,\"wtq_ci_low\":233.2,\"wtq_ci_high\":248.7,\"ctq_lbft\":280.2,\"is_nasa_6pt\":false},{\"rpm\":5400,\"p_spec_w_kg\":130.44,\"whp\":245.5,\"whp_ci_low\":237.7,\"whp_ci_high\":253.3,\"bhp\":285.5,\"wtq_lbft\":238.8,\"wtq_ci_low\":231.2,\"wtq_ci_high\":246.4,\"ctq_lbft\":277.7,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":131.45,\"whp\":247.4,\"whp_ci_low\":240.0,\"whp_ci_high\":254.9,\"bhp\":287.7,\"wtq_lbft\":238.4,\"wtq_ci_low\":231.3,\"wtq_ci_high\":245.6,\"ctq_lbft\":277.3,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":133.17,\"whp\":250.7,\"whp_ci_low\":243.8,\"whp_ci_high\":257.5,\"bhp\":291.5,\"wtq_lbft\":239.4,\"wtq_ci_low\":232.8,\"wtq_ci_high\":245.9,\"ctq_lbft\":278.3,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":135.26,\"whp\":254.6,\"whp_ci_low\":248.4,\"whp_ci_high\":260.7,\"bhp\":296.0,\"wtq_lbft\":240.9,\"wtq_ci_low\":235.1,\"wtq_ci_high\":246.8,\"ctq_lbft\":280.1,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":137.38,\"whp\":258.6,\"whp_ci_low\":253.0,\"whp_ci_high\":264.1,\"bhp\":300.7,\"wtq_lbft\":242.5,\"wtq_ci_low\":237.3,\"wtq_ci_high\":247.7,\"ctq_lbft\":282.0,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":139.33,\"whp\":262.3,\"whp_ci_low\":257.2,\"whp_ci_high\":267.3,\"bhp\":304.9,\"wtq_lbft\":243.8,\"wtq_ci_low\":239.1,\"wtq_ci_high\":248.5,\"ctq_lbft\":283.5,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":141.57,\"whp\":266.5,\"whp_ci_low\":261.9,\"whp_ci_high\":271.1,\"bhp\":309.9,\"wtq_lbft\":245.5,\"wtq_ci_low\":241.3,\"wtq_ci_high\":249.8,\"ctq_lbft\":285.5,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":143.98,\"whp\":271.0,\"whp_ci_low\":266.9,\"whp_ci_high\":275.1,\"bhp\":315.1,\"wtq_lbft\":247.5,\"wtq_ci_low\":243.8,\"wtq_ci_high\":251.3,\"ctq_lbft\":287.8,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":146.31,\"whp\":275.4,\"whp_ci_low\":271.6,\"whp_ci_high\":279.1,\"bhp\":320.2,\"wtq_lbft\":249.4,\"wtq_ci_low\":246.0,\"wtq_ci_high\":252.8,\"ctq_lbft\":290.0,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":148.31,\"whp\":279.1,\"whp_ci_low\":275.6,\"whp_ci_high\":282.7,\"bhp\":324.6,\"wtq_lbft\":250.6,\"wtq_ci_low\":247.5,\"wtq_ci_high\":253.8,\"ctq_lbft\":291.4,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":149.84,\"whp\":282.0,\"whp_ci_low\":278.5,\"whp_ci_high\":285.6,\"bhp\":327.9,\"wtq_lbft\":251.1,\"wtq_ci_low\":247.9,\"wtq_ci_high\":254.2,\"ctq_lbft\":291.9,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":151.34,\"whp\":284.8,\"whp_ci_low\":281.1,\"whp_ci_high\":288.6,\"bhp\":331.2,\"wtq_lbft\":251.4,\"wtq_ci_low\":248.2,\"wtq_ci_high\":254.7,\"ctq_lbft\":292.4,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":152.72,\"whp\":287.4,\"whp_ci_low\":283.4,\"whp_ci_high\":291.5,\"bhp\":334.2,\"wtq_lbft\":251.6,\"wtq_ci_low\":248.1,\"wtq_ci_high\":255.1,\"ctq_lbft\":292.6,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":153.81,\"whp\":289.5,\"whp_ci_low\":285.2,\"whp_ci_high\":293.8,\"bhp\":336.6,\"wtq_lbft\":251.3,\"wtq_ci_low\":247.6,\"wtq_ci_high\":255.1,\"ctq_lbft\":292.2,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":154.44,\"whp\":290.7,\"whp_ci_low\":286.2,\"whp_ci_high\":295.2,\"bhp\":338.0,\"wtq_lbft\":250.3,\"wtq_ci_low\":246.4,\"wtq_ci_high\":254.2,\"ctq_lbft\":291.0,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":154.31,\"whp\":290.4,\"whp_ci_low\":286.0,\"whp_ci_high\":294.9,\"bhp\":337.7,\"wtq_lbft\":248.0,\"wtq_ci_low\":244.2,\"wtq_ci_high\":251.9,\"ctq_lbft\":288.4,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":152.9,\"whp\":287.8,\"whp_ci_low\":283.6,\"whp_ci_high\":292.0,\"bhp\":334.6,\"wtq_lbft\":243.8,\"wtq_ci_low\":240.2,\"wtq_ci_high\":247.4,\"ctq_lbft\":283.5,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":150.78,\"whp\":283.8,\"whp_ci_low\":280.0,\"whp_ci_high\":287.6,\"bhp\":330.0,\"wtq_lbft\":238.5,\"wtq_ci_low\":235.3,\"wtq_ci_high\":241.7,\"ctq_lbft\":277.3,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":148.65,\"whp\":279.8,\"whp_ci_low\":276.5,\"whp_ci_high\":283.1,\"bhp\":325.3,\"wtq_lbft\":233.3,\"wtq_ci_low\":230.5,\"wtq_ci_high\":236.0,\"ctq_lbft\":271.2,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":147.24,\"whp\":277.1,\"whp_ci_low\":274.2,\"whp_ci_high\":280.1,\"bhp\":322.3,\"wtq_lbft\":229.2,\"wtq_ci_low\":226.8,\"wtq_ci_high\":231.6,\"ctq_lbft\":266.5,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":147.1,\"whp\":276.9,\"whp_ci_low\":274.2,\"whp_ci_high\":279.5,\"bhp\":322.0,\"wtq_lbft\":227.2,\"wtq_ci_low\":225.0,\"wtq_ci_high\":229.4,\"ctq_lbft\":264.2,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":147.6,\"whp\":277.8,\"whp_ci_low\":275.4,\"whp_ci_high\":280.2,\"bhp\":323.0,\"wtq_lbft\":226.2,\"wtq_ci_low\":224.2,\"wtq_ci_high\":228.2,\"ctq_lbft\":263.0,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":148.4,\"whp\":279.3,\"whp_ci_low\":277.1,\"whp_ci_high\":281.5,\"bhp\":324.8,\"wtq_lbft\":225.7,\"wtq_ci_low\":223.9,\"wtq_ci_high\":227.5,\"ctq_lbft\":262.4,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":149.32,\"whp\":281.0,\"whp_ci_low\":279.0,\"whp_ci_high\":283.1,\"bhp\":326.8,\"wtq_lbft\":225.4,\"wtq_ci_low\":223.7,\"wtq_ci_high\":227.0,\"ctq_lbft\":262.0,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":150.16,\"whp\":282.6,\"whp_ci_low\":280.7,\"whp_ci_high\":284.6,\"bhp\":328.6,\"wtq_lbft\":224.9,\"wtq_ci_low\":223.4,\"wtq_ci_high\":226.5,\"ctq_lbft\":261.5,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":150.77,\"whp\":283.8,\"whp_ci_low\":281.8,\"whp_ci_high\":285.7,\"bhp\":330.0,\"wtq_lbft\":224.1,\"wtq_ci_low\":222.6,\"wtq_ci_high\":225.7,\"ctq_lbft\":260.6,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":151.28,\"whp\":284.7,\"whp_ci_low\":282.8,\"whp_ci_high\":286.7,\"bhp\":331.1,\"wtq_lbft\":223.2,\"wtq_ci_low\":221.7,\"wtq_ci_high\":224.8,\"ctq_lbft\":259.5,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":151.75,\"whp\":285.6,\"whp_ci_low\":283.6,\"whp_ci_high\":287.6,\"bhp\":332.1,\"wtq_lbft\":222.2,\"wtq_ci_low\":220.7,\"wtq_ci_high\":223.8,\"ctq_lbft\":258.4,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":152.22,\"whp\":286.5,\"whp_ci_low\":284.4,\"whp_ci_high\":288.6,\"bhp\":333.1,\"wtq_lbft\":221.3,\"wtq_ci_low\":219.7,\"wtq_ci_high\":222.9,\"ctq_lbft\":257.3,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":152.71,\"whp\":287.4,\"whp_ci_low\":285.4,\"whp_ci_high\":289.5,\"bhp\":334.2,\"wtq_lbft\":220.4,\"wtq_ci_low\":218.8,\"wtq_ci_high\":222.0,\"ctq_lbft\":256.3,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":153.3,\"whp\":288.5,\"whp_ci_low\":286.5,\"whp_ci_high\":290.6,\"bhp\":335.5,\"wtq_lbft\":219.6,\"wtq_ci_low\":218.0,\"wtq_ci_high\":221.2,\"ctq_lbft\":255.4,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":154.08,\"whp\":290.0,\"whp_ci_low\":288.0,\"whp_ci_high\":292.1,\"bhp\":337.2,\"wtq_lbft\":219.2,\"wtq_ci_low\":217.6,\"wtq_ci_high\":220.7,\"ctq_lbft\":254.8,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":154.93,\"whp\":291.6,\"whp_ci_low\":289.6,\"whp_ci_high\":293.6,\"bhp\":339.1,\"wtq_lbft\":218.8,\"wtq_ci_low\":217.3,\"wtq_ci_high\":220.3,\"ctq_lbft\":254.4,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":155.66,\"whp\":293.0,\"whp_ci_low\":291.1,\"whp_ci_high\":294.9,\"bhp\":340.7,\"wtq_lbft\":218.3,\"wtq_ci_low\":216.9,\"wtq_ci_high\":219.7,\"ctq_lbft\":253.8,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":156.1,\"whp\":293.8,\"whp_ci_low\":292.0,\"whp_ci_high\":295.6,\"bhp\":341.7,\"wtq_lbft\":217.4,\"wtq_ci_low\":216.0,\"wtq_ci_high\":218.7,\"ctq_lbft\":252.7,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":156.15,\"whp\":293.9,\"whp_ci_low\":292.2,\"whp_ci_high\":295.6,\"bhp\":341.8,\"wtq_lbft\":215.9,\"wtq_ci_low\":214.6,\"wtq_ci_high\":217.1,\"ctq_lbft\":251.0,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":156.01,\"whp\":293.6,\"whp_ci_low\":292.1,\"whp_ci_high\":295.2,\"bhp\":341.5,\"wtq_lbft\":214.2,\"wtq_ci_low\":213.0,\"wtq_ci_high\":215.4,\"ctq_lbft\":249.1,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":155.78,\"whp\":293.2,\"whp_ci_low\":291.7,\"whp_ci_high\":294.7,\"bhp\":340.9,\"wtq_lbft\":212.4,\"wtq_ci_low\":211.3,\"wtq_ci_high\":213.5,\"ctq_lbft\":247.0,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":155.49,\"whp\":292.7,\"whp_ci_low\":291.3,\"whp_ci_high\":294.0,\"bhp\":340.3,\"wtq_lbft\":210.6,\"wtq_ci_low\":209.6,\"wtq_ci_high\":211.5,\"ctq_lbft\":244.8,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":155.18,\"whp\":292.1,\"whp_ci_low\":290.8,\"whp_ci_high\":293.4,\"bhp\":339.6,\"wtq_lbft\":208.7,\"wtq_ci_low\":207.8,\"wtq_ci_high\":209.6,\"ctq_lbft\":242.7,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":154.89,\"whp\":291.5,\"whp_ci_low\":290.2,\"whp_ci_high\":292.8,\"bhp\":339.0,\"wtq_lbft\":206.9,\"wtq_ci_low\":206.0,\"wtq_ci_high\":207.8,\"ctq_lbft\":240.6,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":154.57,\"whp\":290.9,\"whp_ci_low\":289.4,\"whp_ci_high\":292.5,\"bhp\":338.3,\"wtq_lbft\":205.1,\"wtq_ci_low\":204.0,\"wtq_ci_high\":206.2,\"ctq_lbft\":238.5,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":154.21,\"whp\":290.3,\"whp_ci_low\":288.3,\"whp_ci_high\":292.2,\"bhp\":337.5,\"wtq_lbft\":203.3,\"wtq_ci_low\":201.9,\"wtq_ci_high\":204.6,\"ctq_lbft\":236.4,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":153.82,\"whp\":289.5,\"whp_ci_low\":287.1,\"whp_ci_high\":292.0,\"bhp\":336.7,\"wtq_lbft\":201.4,\"wtq_ci_low\":199.7,\"wtq_ci_high\":203.1,\"ctq_lbft\":234.2,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":153.41,\"whp\":288.7,\"whp_ci_low\":285.7,\"whp_ci_high\":291.8,\"bhp\":335.7,\"wtq_lbft\":199.5,\"wtq_ci_low\":197.4,\"wtq_ci_high\":201.7,\"ctq_lbft\":232.0,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":206.9,\"lap_time_formatted\":\"3:26.90\",\"gps_distance_m\":4010.6,\"integrated_v_distance_m\":4013.0,\"distance_error_pct\":0.061,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":117.2,\"top_speed_mph\":72.8},{\"lap_number\":2,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":114.6,\"lap_time_formatted\":\"1:54.60\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3961.9,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":177.8,\"top_speed_mph\":110.5},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3967.6,\"integrated_v_distance_m\":3970.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":61,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.8,\"lap_time_formatted\":\"1:47.80\",\"gps_distance_m\":3964.2,\"integrated_v_distance_m\":3965.2,\"distance_error_pct\":0.026,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":91,\"top_speed_kmh\":187.4,\"top_speed_mph\":116.5},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3959.4,\"integrated_v_distance_m\":3961.2,\"distance_error_pct\":0.044,\"avg_satellites\":12.0,\"fuel_level_pct\":44.0,\"estimated_mass_lbs\":3125.4,\"wot_sample_count\":65,\"top_speed_kmh\":187.7,\"top_speed_mph\":116.7},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.7,\"lap_time_formatted\":\"1:48.70\",\"gps_distance_m\":3958.0,\"integrated_v_distance_m\":3959.8,\"distance_error_pct\":0.046,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":84,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":7,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3959.7,\"integrated_v_distance_m\":3960.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":91,\"top_speed_kmh\":186.2,\"top_speed_mph\":115.7},{\"lap_number\":8,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":111.0,\"lap_time_formatted\":\"1:51.00\",\"gps_distance_m\":3957.8,\"integrated_v_distance_m\":3959.1,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":83,\"top_speed_kmh\":183.6,\"top_speed_mph\":114.1},{\"lap_number\":9,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":67,\"top_speed_kmh\":184.8,\"top_speed_mph\":114.9},{\"lap_number\":10,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.0,\"lap_time_formatted\":\"1:50.00\",\"gps_distance_m\":3970.0,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.092,\"avg_satellites\":12.0,\"fuel_level_pct\":41.0,\"estimated_mass_lbs\":3122.6,\"wot_sample_count\":80,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":11,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3954.7,\"integrated_v_distance_m\":3956.0,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":40.0,\"estimated_mass_lbs\":3121.6,\"wot_sample_count\":70,\"top_speed_kmh\":185.8,\"top_speed_mph\":115.5},{\"lap_number\":12,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3978.5,\"integrated_v_distance_m\":3980.1,\"distance_error_pct\":0.041,\"avg_satellites\":12.0,\"fuel_level_pct\":39.0,\"estimated_mass_lbs\":3120.7,\"wot_sample_count\":113,\"top_speed_kmh\":189.1,\"top_speed_mph\":117.5},{\"lap_number\":13,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.4,\"lap_time_formatted\":\"1:50.40\",\"gps_distance_m\":3969.6,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.101,\"avg_satellites\":12.0,\"fuel_level_pct\":37.0,\"estimated_mass_lbs\":3118.8,\"wot_sample_count\":78,\"top_speed_kmh\":181.9,\"top_speed_mph\":113.0},{\"lap_number\":14,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3982.1,\"integrated_v_distance_m\":3984.4,\"distance_error_pct\":0.059,\"avg_satellites\":12.0,\"fuel_level_pct\":36.0,\"estimated_mass_lbs\":3117.8,\"wot_sample_count\":105,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":15,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.7,\"lap_time_formatted\":\"1:49.70\",\"gps_distance_m\":3971.1,\"integrated_v_distance_m\":3973.8,\"distance_error_pct\":0.067,\"avg_satellites\":12.0,\"fuel_level_pct\":35.0,\"estimated_mass_lbs\":3116.8,\"wot_sample_count\":77,\"top_speed_kmh\":183.9,\"top_speed_mph\":114.3},{\"lap_number\":16,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.6,\"lap_time_formatted\":\"1:49.60\",\"gps_distance_m\":3972.4,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.06,\"avg_satellites\":12.0,\"fuel_level_pct\":33.0,\"estimated_mass_lbs\":3114.9,\"wot_sample_count\":89,\"top_speed_kmh\":184.4,\"top_speed_mph\":114.6},{\"lap_number\":17,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.2,\"lap_time_formatted\":\"1:47.20\",\"gps_distance_m\":3968.5,\"integrated_v_distance_m\":3970.1,\"distance_error_pct\":0.04,\"avg_satellites\":12.0,\"fuel_level_pct\":32.0,\"estimated_mass_lbs\":3114.0,\"wot_sample_count\":71,\"top_speed_kmh\":187.6,\"top_speed_mph\":116.6},{\"lap_number\":18,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3965.5,\"integrated_v_distance_m\":3967.9,\"distance_error_pct\":0.062,\"avg_satellites\":12.0,\"fuel_level_pct\":31.0,\"estimated_mass_lbs\":3113.1,\"wot_sample_count\":86,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":19,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.1,\"lap_time_formatted\":\"1:47.10\",\"gps_distance_m\":3971.8,\"integrated_v_distance_m\":3969.8,\"distance_error_pct\":-0.051,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":85,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":20,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":119,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":21,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3111.2,\"wot_sample_count\":54,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":22,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3110.2,\"wot_sample_count\":107,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":23,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3109.2,\"wot_sample_count\":90,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":24,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3108.3,\"wot_sample_count\":79,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":25,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3106.4,\"wot_sample_count\":57,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":26,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3105.4,\"wot_sample_count\":95,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":27,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.7,\"lap_time_formatted\":\"1:50.70\",\"gps_distance_m\":3962.3,\"integrated_v_distance_m\":3963.3,\"distance_error_pct\":0.023,\"avg_satellites\":12.0,\"fuel_level_pct\":22.0,\"estimated_mass_lbs\":3104.5,\"wot_sample_count\":61,\"top_speed_kmh\":183.7,\"top_speed_mph\":114.2},{\"lap_number\":28,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3972.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":21.0,\"estimated_mass_lbs\":3103.6,\"wot_sample_count\":88,\"top_speed_kmh\":185.2,\"top_speed_mph\":115.1},{\"lap_number\":29,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3960.3,\"integrated_v_distance_m\":3962.9,\"distance_error_pct\":0.065,\"avg_satellites\":12.0,\"fuel_level_pct\":20.0,\"estimated_mass_lbs\":3102.6,\"wot_sample_count\":70,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":30,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.6,\"lap_time_formatted\":\"1:50.60\",\"gps_distance_m\":3974.1,\"integrated_v_distance_m\":3974.4,\"distance_error_pct\":0.007,\"avg_satellites\":12.0,\"fuel_level_pct\":19.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":71,\"top_speed_kmh\":185.3,\"top_speed_mph\":115.2},{\"lap_number\":31,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3974.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":18.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":46,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":32,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3963.4,\"integrated_v_distance_m\":3965.4,\"distance_error_pct\":0.05,\"avg_satellites\":12.0,\"fuel_level_pct\":16.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":73,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":33,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.5,\"lap_time_formatted\":\"1:49.50\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3960.6,\"distance_error_pct\":0.045,\"avg_satellites\":12.0,\"fuel_level_pct\":15.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":66,\"top_speed_kmh\":185.1,\"top_speed_mph\":115.0},{\"lap_number\":34,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":139.4,\"lap_time_formatted\":\"2:19.40\",\"gps_distance_m\":3886.3,\"integrated_v_distance_m\":3889.2,\"distance_error_pct\":0.076,\"avg_satellites\":12.0,\"fuel_level_pct\":13.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":0,\"top_speed_kmh\":181.2,\"top_speed_mph\":112.6}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 203 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 2,472 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"286 WHP (-0.8% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 3,825 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-0.8%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: -1.24% | k_raw: 0.00048\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta -1.24% (limit <= +3.0%); unconstrained k_aero within 0.9% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +3.64%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 31 flying laps (top-3 lap envelope +3.64% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.04% | Gear Lock: 0.80%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.04% (limit +/-0.50%); gear ratios match declared transmission within 0.80%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 31.4 lbs | Early/Late: +1.9%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 31.4 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +1.9%.\"}]},\"sonoma_vbox_34laps__dynfuel\":{\"session_id\":\"f513d49a\",\"session_label\":\"VBOX0036-Race (Sonoma 34-Lap Session)\",\"detected_platform\":\"Racelogic VBOX (CSV)\",\"file_count\":34,\"total_laps\":34,\"flying_laps_count\":31,\"golden_lap_number\":25,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.3,\"max_climb_pct\":17.9,\"max_drop_pct\":-12.1,\"sample_rate_hz\":10.0,\"total_samples\":38412,\"wot_samples\":2472,\"solve_time_ms\":179.5,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":true,\"use_dynamic_fuel_mass\":true,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000488,\"k_aero_se_m_inv\":1e-05,\"k_aero_unconstrained_m_inv\":0.000487,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.177,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":157.14,\"peak_spec_se_w_kg\":0.48,\"peak_whp\":295.8,\"peak_whp_rounded\":296,\"peak_bhp_rounded\":344,\"peak_wtq_lbft\":260.0,\"peak_wtq_rpm\":5125,\"avg_wtq_lbft\":238.0,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":148.71,\"nasa_6pt_whp\":279.9,\"nasa_6pt_whp_rounded\":280,\"nasa_6pt_bhp_rounded\":325,\"certified_whp\":279.9,\"certified_whp_rounded\":280,\"base_wt_hp\":11.05,\"adjusted_wt_hp\":10.65,\"margin_wt_hp\":-1.35,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.65 : 1 is below ST4 / TT4 minimum 12.00 : 1 (280 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"ddd°mmm.mmmmm'\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"ElapsedTimeSeconds\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":148.84,\"relative_ratio\":4.3,\"sample_count\":8,\"inertia_gamma\":0.6309},{\"gear\":2,\"rpm_per_kmh\":85.49,\"relative_ratio\":2.47,\"sample_count\":84,\"inertia_gamma\":0.2406},{\"gear\":3,\"rpm_per_kmh\":58.6,\"relative_ratio\":1.69,\"sample_count\":10323,\"inertia_gamma\":0.1388},{\"gear\":4,\"rpm_per_kmh\":43.06,\"relative_ratio\":1.24,\"sample_count\":17361,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.59,\"relative_ratio\":1.0,\"sample_count\":3764,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":4875,\"p_spec_w_kg\":120.57,\"p_spec_se_w_kg\":3.32,\"whp\":226.9,\"whp_ci_low\":214.7,\"whp_ci_high\":239.2,\"bhp\":263.9,\"wtq_lbft\":244.5,\"wtq_ci_low\":231.3,\"wtq_ci_high\":257.7,\"ctq_lbft\":284.3,\"sample_count\":28,\"is_nasa_6pt\":false,\"v_mean_ms\":33.001,\"v_cube_mean\":38413.74,\"hdg_sin\":-0.306,\"hdg_cos\":0.139,\"gear3_whp\":233.3,\"gear3_wtq\":251.3,\"gear3_count\":3,\"gear3_hdg_sin\":-0.3974,\"gear3_hdg_cos\":0.9176,\"gear4_whp\":215.1,\"gear4_wtq\":231.7,\"gear4_count\":15,\"gear4_hdg_sin\":-0.6897,\"gear4_hdg_cos\":0.7125,\"gear5_whp\":242.8,\"gear5_wtq\":261.6,\"gear5_count\":10,\"gear5_hdg_sin\":0.2971,\"gear5_hdg_cos\":-0.9548},{\"rpm\":5125,\"p_spec_w_kg\":134.81,\"p_spec_se_w_kg\":2.0,\"whp\":253.7,\"whp_ci_low\":246.3,\"whp_ci_high\":261.1,\"bhp\":295.0,\"wtq_lbft\":260.0,\"wtq_ci_low\":252.5,\"wtq_ci_high\":267.6,\"ctq_lbft\":302.4,\"sample_count\":34,\"is_nasa_6pt\":true,\"v_mean_ms\":35.364,\"v_cube_mean\":45963.88,\"hdg_sin\":-0.3593,\"hdg_cos\":0.2543,\"gear3_whp\":null,\"gear3_wtq\":null,\"gear3_count\":0,\"gear3_hdg_sin\":null,\"gear3_hdg_cos\":null,\"gear4_whp\":254.1,\"gear4_wtq\":260.4,\"gear4_count\":23,\"gear4_hdg_sin\":-0.6385,\"gear4_hdg_cos\":0.7525,\"gear5_whp\":252.8,\"gear5_wtq\":259.1,\"gear5_count\":10,\"gear5_hdg_sin\":0.2854,\"gear5_hdg_cos\":-0.9584},{\"rpm\":5375,\"p_spec_w_kg\":131.11,\"p_spec_se_w_kg\":2.14,\"whp\":246.8,\"whp_ci_low\":238.9,\"whp_ci_high\":254.7,\"bhp\":286.9,\"wtq_lbft\":241.1,\"wtq_ci_low\":233.4,\"wtq_ci_high\":248.8,\"ctq_lbft\":280.4,\"sample_count\":79,\"is_nasa_6pt\":false,\"v_mean_ms\":35.978,\"v_cube_mean\":49729.47,\"hdg_sin\":-0.3693,\"hdg_cos\":0.2749,\"gear3_whp\":248.8,\"gear3_wtq\":243.1,\"gear3_count\":9,\"gear3_hdg_sin\":-0.3635,\"gear3_hdg_cos\":0.9282,\"gear4_whp\":234.9,\"gear4_wtq\":229.5,\"gear4_count\":48,\"gear4_hdg_sin\":-0.6633,\"gear4_hdg_cos\":0.7197,\"gear5_whp\":271.8,\"gear5_wtq\":265.6,\"gear5_count\":22,\"gear5_hdg_sin\":0.27,\"gear5_hdg_cos\":-0.9627},{\"rpm\":5625,\"p_spec_w_kg\":139.18,\"p_spec_se_w_kg\":1.45,\"whp\":262.0,\"whp_ci_low\":256.6,\"whp_ci_high\":267.3,\"bhp\":304.6,\"wtq_lbft\":244.6,\"wtq_ci_low\":239.6,\"wtq_ci_high\":249.6,\"ctq_lbft\":284.4,\"sample_count\":145,\"is_nasa_6pt\":true,\"v_mean_ms\":40.88,\"v_cube_mean\":73204.81,\"hdg_sin\":-0.0475,\"hdg_cos\":-0.3118,\"gear3_whp\":254.5,\"gear3_wtq\":237.6,\"gear3_count\":17,\"gear3_hdg_sin\":-0.3516,\"gear3_hdg_cos\":0.9334,\"gear4_whp\":237.6,\"gear4_wtq\":221.8,\"gear4_count\":37,\"gear4_hdg_sin\":-0.6594,\"gear4_hdg_cos\":0.7249,\"gear5_whp\":273.3,\"gear5_wtq\":255.2,\"gear5_count\":91,\"gear5_hdg_sin\":0.2581,\"gear5_hdg_cos\":-0.966},{\"rpm\":5875,\"p_spec_w_kg\":150.05,\"p_spec_se_w_kg\":0.96,\"whp\":282.4,\"whp_ci_low\":278.9,\"whp_ci_high\":285.9,\"bhp\":328.4,\"wtq_lbft\":252.5,\"wtq_ci_low\":249.3,\"wtq_ci_high\":255.6,\"ctq_lbft\":293.6,\"sample_count\":334,\"is_nasa_6pt\":false,\"v_mean_ms\":45.009,\"v_cube_mean\":94588.93,\"hdg_sin\":0.1134,\"hdg_cos\":-0.6771,\"gear3_whp\":265.7,\"gear3_wtq\":237.5,\"gear3_count\":20,\"gear3_hdg_sin\":-0.2877,\"gear3_hdg_cos\":0.859,\"gear4_whp\":247.0,\"gear4_wtq\":220.8,\"gear4_count\":37,\"gear4_hdg_sin\":-0.7246,\"gear4_hdg_cos\":0.6633,\"gear5_whp\":288.3,\"gear5_wtq\":257.7,\"gear5_count\":277,\"gear5_hdg_sin\":0.2543,\"gear5_hdg_cos\":-0.967},{\"rpm\":6125,\"p_spec_w_kg\":155.49,\"p_spec_se_w_kg\":1.24,\"whp\":292.7,\"whp_ci_low\":288.1,\"whp_ci_high\":297.2,\"bhp\":340.3,\"wtq_lbft\":251.0,\"wtq_ci_low\":247.0,\"wtq_ci_high\":254.9,\"ctq_lbft\":291.8,\"sample_count\":187,\"is_nasa_6pt\":true,\"v_mean_ms\":42.292,\"v_cube_mean\":83508.33,\"hdg_sin\":-0.0728,\"hdg_cos\":-0.2349,\"gear3_whp\":273.8,\"gear3_wtq\":234.8,\"gear3_count\":42,\"gear3_hdg_sin\":-0.1997,\"gear3_hdg_cos\":0.7697,\"gear4_whp\":266.8,\"gear4_wtq\":228.8,\"gear4_count\":41,\"gear4_hdg_sin\":-0.8065,\"gear4_hdg_cos\":0.5839,\"gear5_whp\":310.5,\"gear5_wtq\":266.2,\"gear5_count\":104,\"gear5_hdg_sin\":0.2677,\"gear5_hdg_cos\":-0.9634},{\"rpm\":6375,\"p_spec_w_kg\":147.9,\"p_spec_se_w_kg\":0.76,\"whp\":278.4,\"whp_ci_low\":275.6,\"whp_ci_high\":281.2,\"bhp\":323.7,\"wtq_lbft\":229.3,\"wtq_ci_low\":227.0,\"wtq_ci_high\":231.6,\"ctq_lbft\":266.7,\"sample_count\":137,\"is_nasa_6pt\":false,\"v_mean_ms\":35.179,\"v_cube_mean\":46503.71,\"hdg_sin\":-0.413,\"hdg_cos\":0.677,\"gear3_whp\":279.5,\"gear3_wtq\":230.3,\"gear3_count\":73,\"gear3_hdg_sin\":-0.0821,\"gear3_hdg_cos\":0.7829,\"gear4_whp\":277.1,\"gear4_wtq\":228.3,\"gear4_count\":64,\"gear4_hdg_sin\":-0.7905,\"gear4_hdg_cos\":0.5562,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":151.48,\"p_spec_se_w_kg\":0.53,\"whp\":285.1,\"whp_ci_low\":283.2,\"whp_ci_high\":287.1,\"bhp\":331.5,\"wtq_lbft\":226.0,\"wtq_ci_low\":224.5,\"wtq_ci_high\":227.6,\"ctq_lbft\":262.8,\"sample_count\":198,\"is_nasa_6pt\":true,\"v_mean_ms\":35.837,\"v_cube_mean\":49308.52,\"hdg_sin\":-0.2618,\"hdg_cos\":0.6219,\"gear3_whp\":281.9,\"gear3_wtq\":223.5,\"gear3_count\":121,\"gear3_hdg_sin\":0.0697,\"gear3_hdg_cos\":0.7031,\"gear4_whp\":290.1,\"gear4_wtq\":230.0,\"gear4_count\":77,\"gear4_hdg_sin\":-0.7827,\"gear4_hdg_cos\":0.4944,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":153.95,\"p_spec_se_w_kg\":0.57,\"whp\":289.8,\"whp_ci_low\":287.7,\"whp_ci_high\":291.9,\"bhp\":336.9,\"wtq_lbft\":221.4,\"wtq_ci_low\":219.8,\"wtq_ci_high\":223.0,\"ctq_lbft\":257.4,\"sample_count\":306,\"is_nasa_6pt\":false,\"v_mean_ms\":38.913,\"v_cube_mean\":62975.14,\"hdg_sin\":-0.3286,\"hdg_cos\":0.5464,\"gear3_whp\":285.9,\"gear3_wtq\":218.4,\"gear3_count\":143,\"gear3_hdg_sin\":0.0779,\"gear3_hdg_cos\":0.6997,\"gear4_whp\":293.2,\"gear4_wtq\":224.0,\"gear4_count\":163,\"gear4_hdg_sin\":-0.6852,\"gear4_hdg_cos\":0.4119,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":157.14,\"p_spec_se_w_kg\":0.48,\"whp\":295.8,\"whp_ci_low\":294.0,\"whp_ci_high\":297.5,\"bhp\":343.9,\"wtq_lbft\":218.0,\"wtq_ci_low\":216.7,\"wtq_ci_high\":219.3,\"ctq_lbft\":253.5,\"sample_count\":516,\"is_nasa_6pt\":true,\"v_mean_ms\":42.315,\"v_cube_mean\":79582.96,\"hdg_sin\":-0.5234,\"hdg_cos\":0.5042,\"gear3_whp\":293.8,\"gear3_wtq\":216.6,\"gear3_count\":156,\"gear3_hdg_sin\":-0.0781,\"gear3_hdg_cos\":0.7506,\"gear4_whp\":296.6,\"gear4_wtq\":218.6,\"gear4_count\":360,\"gear4_hdg_sin\":-0.7164,\"gear4_hdg_cos\":0.3974,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":156.03,\"p_spec_se_w_kg\":0.35,\"whp\":293.7,\"whp_ci_low\":292.4,\"whp_ci_high\":295.0,\"bhp\":341.5,\"wtq_lbft\":209.1,\"wtq_ci_low\":208.2,\"wtq_ci_high\":210.1,\"ctq_lbft\":243.2,\"sample_count\":390,\"is_nasa_6pt\":false,\"v_mean_ms\":43.71,\"v_cube_mean\":87820.53,\"hdg_sin\":-0.6323,\"hdg_cos\":0.4827,\"gear3_whp\":296.3,\"gear3_wtq\":211.0,\"gear3_count\":120,\"gear3_hdg_sin\":-0.0555,\"gear3_hdg_cos\":0.5384,\"gear4_whp\":292.5,\"gear4_wtq\":208.3,\"gear4_count\":270,\"gear4_hdg_sin\":-0.8887,\"gear4_hdg_cos\":0.4579,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":154.15,\"p_spec_se_w_kg\":0.94,\"whp\":290.2,\"whp_ci_low\":286.7,\"whp_ci_high\":293.6,\"bhp\":337.4,\"wtq_lbft\":199.9,\"wtq_ci_low\":197.5,\"wtq_ci_high\":202.2,\"ctq_lbft\":232.4,\"sample_count\":97,\"is_nasa_6pt\":true,\"v_mean_ms\":46.011,\"v_cube_mean\":101070.03,\"hdg_sin\":-0.7004,\"hdg_cos\":0.436,\"gear3_whp\":299.8,\"gear3_wtq\":206.5,\"gear3_count\":21,\"gear3_hdg_sin\":-0.0051,\"gear3_hdg_cos\":0.3821,\"gear4_whp\":287.5,\"gear4_wtq\":198.0,\"gear4_count\":76,\"gear4_hdg_sin\":-0.8925,\"gear4_hdg_cos\":0.451,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":4900,\"p_spec_w_kg\":122.85,\"whp\":231.2,\"whp_ci_low\":219.7,\"whp_ci_high\":242.7,\"bhp\":268.9,\"wtq_lbft\":247.8,\"wtq_ci_low\":235.5,\"wtq_ci_high\":260.2,\"ctq_lbft\":288.2,\"is_nasa_6pt\":false},{\"rpm\":4950,\"p_spec_w_kg\":127.06,\"whp\":239.1,\"whp_ci_low\":229.1,\"whp_ci_high\":249.2,\"bhp\":278.1,\"wtq_lbft\":253.7,\"wtq_ci_low\":243.0,\"wtq_ci_high\":264.5,\"ctq_lbft\":295.0,\"is_nasa_6pt\":false},{\"rpm\":5000,\"p_spec_w_kg\":130.59,\"whp\":245.8,\"whp_ci_low\":236.9,\"whp_ci_high\":254.7,\"bhp\":285.8,\"wtq_lbft\":258.2,\"wtq_ci_low\":248.9,\"wtq_ci_high\":267.5,\"ctq_lbft\":300.2,\"is_nasa_6pt\":false},{\"rpm\":5050,\"p_spec_w_kg\":133.2,\"whp\":250.7,\"whp_ci_low\":242.7,\"whp_ci_high\":258.7,\"bhp\":291.5,\"wtq_lbft\":260.7,\"wtq_ci_low\":252.4,\"wtq_ci_high\":269.0,\"ctq_lbft\":303.2,\"is_nasa_6pt\":false},{\"rpm\":5100,\"p_spec_w_kg\":134.62,\"whp\":253.4,\"whp_ci_low\":245.9,\"whp_ci_high\":260.8,\"bhp\":294.6,\"wtq_lbft\":260.9,\"wtq_ci_low\":253.3,\"wtq_ci_high\":268.6,\"ctq_lbft\":303.4,\"is_nasa_6pt\":false},{\"rpm\":5150,\"p_spec_w_kg\":134.71,\"whp\":253.5,\"whp_ci_low\":246.1,\"whp_ci_high\":261.0,\"bhp\":294.8,\"wtq_lbft\":258.6,\"wtq_ci_low\":251.0,\"wtq_ci_high\":266.1,\"ctq_lbft\":300.7,\"is_nasa_6pt\":false},{\"rpm\":5200,\"p_spec_w_kg\":134.01,\"whp\":252.2,\"whp_ci_low\":244.7,\"whp_ci_high\":259.7,\"bhp\":293.3,\"wtq_lbft\":254.8,\"wtq_ci_low\":247.2,\"wtq_ci_high\":262.3,\"ctq_lbft\":296.2,\"is_nasa_6pt\":false},{\"rpm\":5250,\"p_spec_w_kg\":132.96,\"whp\":250.3,\"whp_ci_low\":242.6,\"whp_ci_high\":257.9,\"bhp\":291.0,\"wtq_lbft\":250.4,\"wtq_ci_low\":242.7,\"wtq_ci_high\":258.0,\"ctq_lbft\":291.1,\"is_nasa_6pt\":false},{\"rpm\":5300,\"p_spec_w_kg\":131.91,\"whp\":248.3,\"whp_ci_low\":240.5,\"whp_ci_high\":256.1,\"bhp\":288.7,\"wtq_lbft\":246.0,\"wtq_ci_low\":238.3,\"wtq_ci_high\":253.8,\"ctq_lbft\":286.1,\"is_nasa_6pt\":false},{\"rpm\":5350,\"p_spec_w_kg\":131.21,\"whp\":247.0,\"whp_ci_low\":239.1,\"whp_ci_high\":254.9,\"bhp\":287.2,\"wtq_lbft\":242.4,\"wtq_ci_low\":234.7,\"wtq_ci_high\":250.2,\"ctq_lbft\":281.9,\"is_nasa_6pt\":false},{\"rpm\":5400,\"p_spec_w_kg\":131.25,\"whp\":247.0,\"whp_ci_low\":239.2,\"whp_ci_high\":254.9,\"bhp\":287.3,\"wtq_lbft\":240.3,\"wtq_ci_low\":232.6,\"wtq_ci_high\":247.9,\"ctq_lbft\":279.4,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":132.27,\"whp\":249.0,\"whp_ci_low\":241.5,\"whp_ci_high\":256.4,\"bhp\":289.5,\"wtq_lbft\":239.9,\"wtq_ci_low\":232.7,\"wtq_ci_high\":247.1,\"ctq_lbft\":279.0,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":133.99,\"whp\":252.2,\"whp_ci_low\":245.3,\"whp_ci_high\":259.1,\"bhp\":293.2,\"wtq_lbft\":240.8,\"wtq_ci_low\":234.3,\"wtq_ci_high\":247.4,\"ctq_lbft\":280.0,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":136.08,\"whp\":256.1,\"whp_ci_low\":249.9,\"whp_ci_high\":262.3,\"bhp\":297.8,\"wtq_lbft\":242.4,\"wtq_ci_low\":236.5,\"wtq_ci_high\":248.2,\"ctq_lbft\":281.8,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":138.21,\"whp\":260.1,\"whp_ci_low\":254.6,\"whp_ci_high\":265.7,\"bhp\":302.5,\"wtq_lbft\":244.0,\"wtq_ci_low\":238.7,\"wtq_ci_high\":249.2,\"ctq_lbft\":283.7,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":140.17,\"whp\":263.8,\"whp_ci_low\":258.7,\"whp_ci_high\":269.0,\"bhp\":306.8,\"wtq_lbft\":245.3,\"wtq_ci_low\":240.5,\"wtq_ci_high\":250.0,\"ctq_lbft\":285.2,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":142.44,\"whp\":268.1,\"whp_ci_low\":263.5,\"whp_ci_high\":272.7,\"bhp\":311.7,\"wtq_lbft\":247.0,\"wtq_ci_low\":242.8,\"wtq_ci_high\":251.3,\"ctq_lbft\":287.2,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":144.87,\"whp\":272.7,\"whp_ci_low\":268.5,\"whp_ci_high\":276.8,\"bhp\":317.1,\"wtq_lbft\":249.1,\"wtq_ci_low\":245.3,\"wtq_ci_high\":252.9,\"ctq_lbft\":289.6,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":147.22,\"whp\":277.1,\"whp_ci_low\":273.3,\"whp_ci_high\":280.9,\"bhp\":322.2,\"wtq_lbft\":250.9,\"wtq_ci_low\":247.5,\"wtq_ci_high\":254.3,\"ctq_lbft\":291.8,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":149.24,\"whp\":280.9,\"whp_ci_low\":277.3,\"whp_ci_high\":284.5,\"bhp\":326.6,\"wtq_lbft\":252.2,\"wtq_ci_low\":249.0,\"wtq_ci_high\":255.4,\"ctq_lbft\":293.2,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":150.79,\"whp\":283.8,\"whp_ci_low\":280.3,\"whp_ci_high\":287.4,\"bhp\":330.0,\"wtq_lbft\":252.6,\"wtq_ci_low\":249.5,\"wtq_ci_high\":255.8,\"ctq_lbft\":293.8,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":152.29,\"whp\":286.6,\"whp_ci_low\":282.9,\"whp_ci_high\":290.4,\"bhp\":333.3,\"wtq_lbft\":253.0,\"wtq_ci_low\":249.7,\"wtq_ci_high\":256.3,\"ctq_lbft\":294.2,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":153.67,\"whp\":289.2,\"whp_ci_low\":285.2,\"whp_ci_high\":293.3,\"bhp\":336.3,\"wtq_lbft\":253.2,\"wtq_ci_low\":249.7,\"wtq_ci_high\":256.7,\"ctq_lbft\":294.4,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":154.77,\"whp\":291.3,\"whp_ci_low\":287.0,\"whp_ci_high\":295.6,\"bhp\":338.7,\"wtq_lbft\":252.9,\"wtq_ci_low\":249.1,\"wtq_ci_high\":256.7,\"ctq_lbft\":294.1,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":155.4,\"whp\":292.5,\"whp_ci_low\":288.0,\"whp_ci_high\":297.0,\"bhp\":340.1,\"wtq_lbft\":251.8,\"wtq_ci_low\":247.9,\"wtq_ci_high\":255.7,\"ctq_lbft\":292.8,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":155.27,\"whp\":292.3,\"whp_ci_low\":287.7,\"whp_ci_high\":296.8,\"bhp\":339.8,\"wtq_lbft\":249.6,\"wtq_ci_low\":245.7,\"wtq_ci_high\":253.5,\"ctq_lbft\":290.2,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":153.85,\"whp\":289.6,\"whp_ci_low\":285.3,\"whp_ci_high\":293.8,\"bhp\":336.7,\"wtq_lbft\":245.3,\"wtq_ci_low\":241.7,\"wtq_ci_high\":248.9,\"ctq_lbft\":285.2,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":151.69,\"whp\":285.5,\"whp_ci_low\":281.7,\"whp_ci_high\":289.3,\"bhp\":332.0,\"wtq_lbft\":239.9,\"wtq_ci_low\":236.7,\"wtq_ci_high\":243.1,\"ctq_lbft\":279.0,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":149.54,\"whp\":281.5,\"whp_ci_low\":278.1,\"whp_ci_high\":284.8,\"bhp\":327.3,\"wtq_lbft\":234.6,\"wtq_ci_low\":231.9,\"wtq_ci_high\":237.4,\"ctq_lbft\":272.8,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":148.11,\"whp\":278.8,\"whp_ci_low\":275.8,\"whp_ci_high\":281.7,\"bhp\":324.2,\"wtq_lbft\":230.6,\"wtq_ci_low\":228.2,\"wtq_ci_high\":233.0,\"ctq_lbft\":268.1,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":147.97,\"whp\":278.5,\"whp_ci_low\":275.8,\"whp_ci_high\":281.2,\"bhp\":323.9,\"wtq_lbft\":228.6,\"wtq_ci_low\":226.4,\"wtq_ci_high\":230.8,\"ctq_lbft\":265.8,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":148.49,\"whp\":279.5,\"whp_ci_low\":277.1,\"whp_ci_high\":281.9,\"bhp\":325.0,\"wtq_lbft\":227.6,\"wtq_ci_low\":225.6,\"wtq_ci_high\":229.6,\"ctq_lbft\":264.6,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":149.33,\"whp\":281.1,\"whp_ci_low\":278.8,\"whp_ci_high\":283.3,\"bhp\":326.8,\"wtq_lbft\":227.1,\"wtq_ci_low\":225.3,\"wtq_ci_high\":228.9,\"ctq_lbft\":264.1,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":150.28,\"whp\":282.9,\"whp_ci_low\":280.8,\"whp_ci_high\":284.9,\"bhp\":328.9,\"wtq_lbft\":226.8,\"wtq_ci_low\":225.2,\"wtq_ci_high\":228.5,\"ctq_lbft\":263.7,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":151.14,\"whp\":284.5,\"whp_ci_low\":282.5,\"whp_ci_high\":286.4,\"bhp\":330.8,\"wtq_lbft\":226.4,\"wtq_ci_low\":224.8,\"wtq_ci_high\":227.9,\"ctq_lbft\":263.2,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":151.76,\"whp\":285.6,\"whp_ci_low\":283.7,\"whp_ci_high\":287.6,\"bhp\":332.1,\"wtq_lbft\":225.6,\"wtq_ci_low\":224.1,\"wtq_ci_high\":227.1,\"ctq_lbft\":262.3,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":152.27,\"whp\":286.6,\"whp_ci_low\":284.6,\"whp_ci_high\":288.6,\"bhp\":333.3,\"wtq_lbft\":224.7,\"wtq_ci_low\":223.1,\"wtq_ci_high\":226.2,\"ctq_lbft\":261.2,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":152.73,\"whp\":287.5,\"whp_ci_low\":285.5,\"whp_ci_high\":289.5,\"bhp\":334.3,\"wtq_lbft\":223.7,\"wtq_ci_low\":222.1,\"wtq_ci_high\":225.3,\"ctq_lbft\":260.1,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":153.19,\"whp\":288.3,\"whp_ci_low\":286.3,\"whp_ci_high\":290.4,\"bhp\":335.3,\"wtq_lbft\":222.7,\"wtq_ci_low\":221.1,\"wtq_ci_high\":224.3,\"ctq_lbft\":259.0,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":153.68,\"whp\":289.3,\"whp_ci_low\":287.2,\"whp_ci_high\":291.4,\"bhp\":336.3,\"wtq_lbft\":221.8,\"wtq_ci_low\":220.2,\"wtq_ci_high\":223.4,\"ctq_lbft\":257.9,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":154.26,\"whp\":290.4,\"whp_ci_low\":288.3,\"whp_ci_high\":292.4,\"bhp\":337.6,\"wtq_lbft\":221.0,\"wtq_ci_low\":219.4,\"wtq_ci_high\":222.6,\"ctq_lbft\":257.0,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":155.05,\"whp\":291.8,\"whp_ci_low\":289.8,\"whp_ci_high\":293.9,\"bhp\":339.3,\"wtq_lbft\":220.5,\"wtq_ci_low\":219.0,\"wtq_ci_high\":222.1,\"ctq_lbft\":256.4,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":155.89,\"whp\":293.4,\"whp_ci_low\":291.4,\"whp_ci_high\":295.4,\"bhp\":341.2,\"wtq_lbft\":220.2,\"wtq_ci_low\":218.7,\"wtq_ci_high\":221.6,\"ctq_lbft\":256.0,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":156.63,\"whp\":294.8,\"whp_ci_low\":292.9,\"whp_ci_high\":296.7,\"bhp\":342.8,\"wtq_lbft\":219.6,\"wtq_ci_low\":218.2,\"wtq_ci_high\":221.0,\"ctq_lbft\":255.4,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":157.08,\"whp\":295.7,\"whp_ci_low\":293.8,\"whp_ci_high\":297.5,\"bhp\":343.8,\"wtq_lbft\":218.7,\"wtq_ci_low\":217.4,\"wtq_ci_high\":220.0,\"ctq_lbft\":254.3,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":157.12,\"whp\":295.7,\"whp_ci_low\":294.0,\"whp_ci_high\":297.5,\"bhp\":343.9,\"wtq_lbft\":217.2,\"wtq_ci_low\":216.0,\"wtq_ci_high\":218.5,\"ctq_lbft\":252.6,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":156.99,\"whp\":295.5,\"whp_ci_low\":293.9,\"whp_ci_high\":297.1,\"bhp\":343.6,\"wtq_lbft\":215.5,\"wtq_ci_low\":214.4,\"wtq_ci_high\":216.7,\"ctq_lbft\":250.6,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":156.76,\"whp\":295.1,\"whp_ci_low\":293.6,\"whp_ci_high\":296.5,\"bhp\":343.1,\"wtq_lbft\":213.7,\"wtq_ci_low\":212.7,\"wtq_ci_high\":214.8,\"ctq_lbft\":248.5,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":156.48,\"whp\":294.5,\"whp_ci_low\":293.2,\"whp_ci_high\":295.9,\"bhp\":342.5,\"wtq_lbft\":211.9,\"wtq_ci_low\":210.9,\"wtq_ci_high\":212.9,\"ctq_lbft\":246.4,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":156.17,\"whp\":294.0,\"whp_ci_low\":292.7,\"whp_ci_high\":295.3,\"bhp\":341.8,\"wtq_lbft\":210.1,\"wtq_ci_low\":209.1,\"wtq_ci_high\":211.0,\"ctq_lbft\":244.2,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":155.88,\"whp\":293.4,\"whp_ci_low\":292.1,\"whp_ci_high\":294.7,\"bhp\":341.2,\"wtq_lbft\":208.2,\"wtq_ci_low\":207.3,\"wtq_ci_high\":209.2,\"ctq_lbft\":242.1,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":155.56,\"whp\":292.8,\"whp_ci_low\":291.3,\"whp_ci_high\":294.3,\"bhp\":340.5,\"wtq_lbft\":206.4,\"wtq_ci_low\":205.3,\"wtq_ci_high\":207.5,\"ctq_lbft\":240.0,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":155.2,\"whp\":292.1,\"whp_ci_low\":290.2,\"whp_ci_high\":294.1,\"bhp\":339.7,\"wtq_lbft\":204.6,\"wtq_ci_low\":203.2,\"wtq_ci_high\":205.9,\"ctq_lbft\":237.9,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":154.8,\"whp\":291.4,\"whp_ci_low\":288.9,\"whp_ci_high\":293.8,\"bhp\":338.8,\"wtq_lbft\":202.7,\"wtq_ci_low\":201.0,\"wtq_ci_high\":204.4,\"ctq_lbft\":235.7,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":154.38,\"whp\":290.6,\"whp_ci_low\":287.5,\"whp_ci_high\":293.7,\"bhp\":337.9,\"wtq_lbft\":200.8,\"wtq_ci_low\":198.7,\"wtq_ci_high\":203.0,\"ctq_lbft\":233.5,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":206.9,\"lap_time_formatted\":\"3:26.90\",\"gps_distance_m\":4010.6,\"integrated_v_distance_m\":4013.0,\"distance_error_pct\":0.061,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":117.2,\"top_speed_mph\":72.8},{\"lap_number\":2,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":114.6,\"lap_time_formatted\":\"1:54.60\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3961.9,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":177.8,\"top_speed_mph\":110.5},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3967.6,\"integrated_v_distance_m\":3970.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":61,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.8,\"lap_time_formatted\":\"1:47.80\",\"gps_distance_m\":3964.2,\"integrated_v_distance_m\":3965.2,\"distance_error_pct\":0.026,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":91,\"top_speed_kmh\":187.4,\"top_speed_mph\":116.5},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3959.4,\"integrated_v_distance_m\":3961.2,\"distance_error_pct\":0.044,\"avg_satellites\":12.0,\"fuel_level_pct\":44.0,\"estimated_mass_lbs\":3125.4,\"wot_sample_count\":65,\"top_speed_kmh\":187.7,\"top_speed_mph\":116.7},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.7,\"lap_time_formatted\":\"1:48.70\",\"gps_distance_m\":3958.0,\"integrated_v_distance_m\":3959.8,\"distance_error_pct\":0.046,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":84,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":7,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3959.7,\"integrated_v_distance_m\":3960.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":91,\"top_speed_kmh\":186.2,\"top_speed_mph\":115.7},{\"lap_number\":8,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":111.0,\"lap_time_formatted\":\"1:51.00\",\"gps_distance_m\":3957.8,\"integrated_v_distance_m\":3959.1,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":83,\"top_speed_kmh\":183.6,\"top_speed_mph\":114.1},{\"lap_number\":9,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":67,\"top_speed_kmh\":184.8,\"top_speed_mph\":114.9},{\"lap_number\":10,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.0,\"lap_time_formatted\":\"1:50.00\",\"gps_distance_m\":3970.0,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.092,\"avg_satellites\":12.0,\"fuel_level_pct\":41.0,\"estimated_mass_lbs\":3122.6,\"wot_sample_count\":80,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":11,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3954.7,\"integrated_v_distance_m\":3956.0,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":40.0,\"estimated_mass_lbs\":3121.6,\"wot_sample_count\":70,\"top_speed_kmh\":185.8,\"top_speed_mph\":115.5},{\"lap_number\":12,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3978.5,\"integrated_v_distance_m\":3980.1,\"distance_error_pct\":0.041,\"avg_satellites\":12.0,\"fuel_level_pct\":39.0,\"estimated_mass_lbs\":3120.7,\"wot_sample_count\":113,\"top_speed_kmh\":189.1,\"top_speed_mph\":117.5},{\"lap_number\":13,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.4,\"lap_time_formatted\":\"1:50.40\",\"gps_distance_m\":3969.6,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.101,\"avg_satellites\":12.0,\"fuel_level_pct\":37.0,\"estimated_mass_lbs\":3118.8,\"wot_sample_count\":78,\"top_speed_kmh\":181.9,\"top_speed_mph\":113.0},{\"lap_number\":14,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3982.1,\"integrated_v_distance_m\":3984.4,\"distance_error_pct\":0.059,\"avg_satellites\":12.0,\"fuel_level_pct\":36.0,\"estimated_mass_lbs\":3117.8,\"wot_sample_count\":105,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":15,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.7,\"lap_time_formatted\":\"1:49.70\",\"gps_distance_m\":3971.1,\"integrated_v_distance_m\":3973.8,\"distance_error_pct\":0.067,\"avg_satellites\":12.0,\"fuel_level_pct\":35.0,\"estimated_mass_lbs\":3116.8,\"wot_sample_count\":77,\"top_speed_kmh\":183.9,\"top_speed_mph\":114.3},{\"lap_number\":16,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.6,\"lap_time_formatted\":\"1:49.60\",\"gps_distance_m\":3972.4,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.06,\"avg_satellites\":12.0,\"fuel_level_pct\":33.0,\"estimated_mass_lbs\":3114.9,\"wot_sample_count\":89,\"top_speed_kmh\":184.4,\"top_speed_mph\":114.6},{\"lap_number\":17,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.2,\"lap_time_formatted\":\"1:47.20\",\"gps_distance_m\":3968.5,\"integrated_v_distance_m\":3970.1,\"distance_error_pct\":0.04,\"avg_satellites\":12.0,\"fuel_level_pct\":32.0,\"estimated_mass_lbs\":3114.0,\"wot_sample_count\":71,\"top_speed_kmh\":187.6,\"top_speed_mph\":116.6},{\"lap_number\":18,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3965.5,\"integrated_v_distance_m\":3967.9,\"distance_error_pct\":0.062,\"avg_satellites\":12.0,\"fuel_level_pct\":31.0,\"estimated_mass_lbs\":3113.1,\"wot_sample_count\":86,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":19,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.1,\"lap_time_formatted\":\"1:47.10\",\"gps_distance_m\":3971.8,\"integrated_v_distance_m\":3969.8,\"distance_error_pct\":-0.051,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":85,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":20,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":119,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":21,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3111.2,\"wot_sample_count\":54,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":22,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3110.2,\"wot_sample_count\":107,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":23,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3109.2,\"wot_sample_count\":90,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":24,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3108.3,\"wot_sample_count\":79,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":25,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3106.4,\"wot_sample_count\":57,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":26,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3105.4,\"wot_sample_count\":95,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":27,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.7,\"lap_time_formatted\":\"1:50.70\",\"gps_distance_m\":3962.3,\"integrated_v_distance_m\":3963.3,\"distance_error_pct\":0.023,\"avg_satellites\":12.0,\"fuel_level_pct\":22.0,\"estimated_mass_lbs\":3104.5,\"wot_sample_count\":61,\"top_speed_kmh\":183.7,\"top_speed_mph\":114.2},{\"lap_number\":28,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3972.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":21.0,\"estimated_mass_lbs\":3103.6,\"wot_sample_count\":88,\"top_speed_kmh\":185.2,\"top_speed_mph\":115.1},{\"lap_number\":29,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3960.3,\"integrated_v_distance_m\":3962.9,\"distance_error_pct\":0.065,\"avg_satellites\":12.0,\"fuel_level_pct\":20.0,\"estimated_mass_lbs\":3102.6,\"wot_sample_count\":70,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":30,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.6,\"lap_time_formatted\":\"1:50.60\",\"gps_distance_m\":3974.1,\"integrated_v_distance_m\":3974.4,\"distance_error_pct\":0.007,\"avg_satellites\":12.0,\"fuel_level_pct\":19.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":71,\"top_speed_kmh\":185.3,\"top_speed_mph\":115.2},{\"lap_number\":31,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3974.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":18.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":46,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":32,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3963.4,\"integrated_v_distance_m\":3965.4,\"distance_error_pct\":0.05,\"avg_satellites\":12.0,\"fuel_level_pct\":16.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":73,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":33,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.5,\"lap_time_formatted\":\"1:49.50\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3960.6,\"distance_error_pct\":0.045,\"avg_satellites\":12.0,\"fuel_level_pct\":15.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":66,\"top_speed_kmh\":185.1,\"top_speed_mph\":115.0},{\"lap_number\":34,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":139.4,\"lap_time_formatted\":\"2:19.40\",\"gps_distance_m\":3886.3,\"integrated_v_distance_m\":3889.2,\"distance_error_pct\":0.076,\"avg_satellites\":12.0,\"fuel_level_pct\":13.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":0,\"top_speed_kmh\":181.2,\"top_speed_mph\":112.6}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 204 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 2,472 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"288 WHP (-0.8% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 3,825 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-0.8%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: -1.33% | k_raw: 0.00049\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta -1.33% (limit <= +3.0%); unconstrained k_aero within 0.4% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +4.08%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 31 flying laps (top-3 lap envelope +4.08% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.04% | Gear Lock: 0.80%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.04% (limit +/-0.50%); gear ratios match declared transmission within 0.80%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 31.4 lbs | Early/Late: +2.5%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 31.4 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +2.5%.\"}]},\"sonoma_vbox_34laps__unbounded_dynfuel\":{\"session_id\":\"2afefb0d\",\"session_label\":\"VBOX0036-Race (Sonoma 34-Lap Session)\",\"detected_platform\":\"Racelogic VBOX (CSV)\",\"file_count\":34,\"total_laps\":34,\"flying_laps_count\":31,\"golden_lap_number\":25,\"golden_lap_time_s\":106.3,\"golden_lap_time_formatted\":\"1:46.30\",\"track_name\":\"Sonoma Raceway (Full 2.52 mi / 3.96 km)\",\"track_length_m\":3963.2,\"elevation_delta_m\":49.3,\"max_climb_pct\":17.9,\"max_drop_pct\":-12.1,\"sample_rate_hz\":10.0,\"total_samples\":38412,\"wot_samples\":2472,\"solve_time_ms\":177.6,\"chassis\":{\"id\":\"bmw_e36_e46_m3\",\"car_number\":\"036\",\"name\":\"#036 BMW E36/E46 M3 (Aero Trim)\",\"make_model\":\"BMW E36/E46 M3 (S52/S54)\",\"default_class\":\"ST4\",\"default_weight_lbs\":3095.0,\"default_mod_factor\":-0.4,\"cda_ref_m2\":1.18,\"ref_mass_kg\":1403.9,\"drivetrain_loss_pct\":14.0,\"fuel_tank_lbs\":95.0,\"declared_gear_ratios\":{\"1\":4.26,\"2\":2.49,\"3\":1.69,\"4\":1.25,\"5\":1.0}},\"effective_cda_ref_m2\":1.18,\"cda_bound_pct\":0.14,\"vision_override_active\":false,\"vision_override_label\":null,\"bound_cda_prior\":false,\"use_dynamic_fuel_mass\":true,\"tire_compound\":\"r_comp_200tw\",\"crr_used\":0.0195,\"wind_applied_mph\":0.0,\"wind_applied_dir_deg\":null,\"k_aero_m_inv\":0.000487,\"k_aero_se_m_inv\":1e-05,\"k_aero_unconstrained_m_inv\":0.000487,\"k_aero_prior_m_inv\":0.000489,\"fitted_cda_m2\":1.175,\"compliance\":{\"selected_class\":\"ST4\",\"min_class_ratio\":12.0,\"pass_floor_ratio\":11.995,\"filing_mode\":\"nasa_6pt\",\"scale_weight_lbs\":3095.0,\"scale_weight_kg\":1403.9,\"mod_factor\":-0.4,\"ambient_temp_f\":77.0,\"baro_inhg\":29.53,\"humidity_pct\":31.0,\"sae_j1349_factor\":0.9998,\"air_density_kg_m3\":1.1641,\"peak_rpm\":7125,\"peak_spec_w_kg\":157.09,\"peak_spec_se_w_kg\":0.48,\"peak_whp\":295.7,\"peak_whp_rounded\":296,\"peak_bhp_rounded\":344,\"peak_wtq_lbft\":260.0,\"peak_wtq_rpm\":5125,\"avg_wtq_lbft\":237.9,\"nasa_6pt_rpms\":[5125,5625,6125,6625,7125,7625],\"nasa_6pt_spec_w_kg\":148.66,\"nasa_6pt_whp\":279.8,\"nasa_6pt_whp_rounded\":280,\"nasa_6pt_bhp_rounded\":325,\"certified_whp\":279.8,\"certified_whp_rounded\":280,\"base_wt_hp\":11.05,\"adjusted_wt_hp\":10.65,\"margin_wt_hp\":-1.35,\"verdict\":\"FLAGGED\",\"verdict_title\":\"FLAGGED — EXCEEDS ST4 / TT4 CLASS LIMIT\",\"verdict_subtitle\":\"Adjusted Wt/HP 10.65 : 1 is below ST4 / TT4 minimum 12.00 : 1 (280 WHP @ 3095 lbs).\",\"tamper_flagged\":false},\"channel_mappings\":[{\"canonical_name\":\"Velocity\",\"source_column\":\"Velocity\",\"source_unit\":\"km/h\",\"target_unit\":\"km/h\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS 2D Position\",\"source_column\":\"Latitude, Longitude\",\"source_unit\":\"ddd°mmm.mmmmm'\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Altitude H(s)\",\"source_column\":\"Height\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"GPS Satellites\",\"source_column\":\"Satellites\",\"source_unit\":\"num\",\"target_unit\":\"num\",\"status\":\"mapped\"},{\"canonical_name\":\"Engine Speed\",\"source_column\":\"Engine_Speed\",\"source_unit\":\"rpm\",\"target_unit\":\"rpm\",\"status\":\"mapped\"},{\"canonical_name\":\"Throttle Position\",\"source_column\":\"Throttle_Position\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"},{\"canonical_name\":\"Brake Pressure\",\"source_column\":\"Brake_Pressure\",\"source_unit\":\"bar\",\"target_unit\":\"bar\",\"status\":\"mapped\"},{\"canonical_name\":\"Elapsed Time\",\"source_column\":\"ElapsedTimeSeconds\",\"source_unit\":\"s\",\"target_unit\":\"s\",\"status\":\"mapped\"},{\"canonical_name\":\"Lateral Accel\",\"source_column\":\"Indicated_Lateral_Acceleration\",\"source_unit\":\"g\",\"target_unit\":\"g\",\"status\":\"mapped\"},{\"canonical_name\":\"Steering Angle\",\"source_column\":\"Steering_Angle\",\"source_unit\":\"deg\",\"target_unit\":\"deg\",\"status\":\"mapped\"},{\"canonical_name\":\"Track Distance\",\"source_column\":\"Distance\",\"source_unit\":\"m\",\"target_unit\":\"m\",\"status\":\"mapped\"},{\"canonical_name\":\"Fuel Level\",\"source_column\":\"Fuel_Level\",\"source_unit\":\"%\",\"target_unit\":\"%\",\"status\":\"mapped\"}],\"gear_clusters\":[{\"gear\":1,\"rpm_per_kmh\":148.84,\"relative_ratio\":4.3,\"sample_count\":8,\"inertia_gamma\":0.6309},{\"gear\":2,\"rpm_per_kmh\":85.49,\"relative_ratio\":2.47,\"sample_count\":84,\"inertia_gamma\":0.2406},{\"gear\":3,\"rpm_per_kmh\":58.6,\"relative_ratio\":1.69,\"sample_count\":10323,\"inertia_gamma\":0.1388},{\"gear\":4,\"rpm_per_kmh\":43.06,\"relative_ratio\":1.24,\"sample_count\":17361,\"inertia_gamma\":0.0973},{\"gear\":5,\"rpm_per_kmh\":34.59,\"relative_ratio\":1.0,\"sample_count\":3764,\"inertia_gamma\":0.08}],\"dyno_bins\":[{\"rpm\":4875,\"p_spec_w_kg\":120.54,\"p_spec_se_w_kg\":3.32,\"whp\":226.9,\"whp_ci_low\":214.6,\"whp_ci_high\":239.1,\"bhp\":263.8,\"wtq_lbft\":244.4,\"wtq_ci_low\":231.2,\"wtq_ci_high\":257.6,\"ctq_lbft\":284.2,\"sample_count\":28,\"is_nasa_6pt\":false,\"v_mean_ms\":33.001,\"v_cube_mean\":38413.74,\"hdg_sin\":-0.306,\"hdg_cos\":0.139,\"gear3_whp\":233.3,\"gear3_wtq\":251.3,\"gear3_count\":3,\"gear3_hdg_sin\":-0.3974,\"gear3_hdg_cos\":0.9176,\"gear4_whp\":215.0,\"gear4_wtq\":231.6,\"gear4_count\":15,\"gear4_hdg_sin\":-0.6897,\"gear4_hdg_cos\":0.7125,\"gear5_whp\":242.7,\"gear5_wtq\":261.5,\"gear5_count\":10,\"gear5_hdg_sin\":0.2971,\"gear5_hdg_cos\":-0.9548},{\"rpm\":5125,\"p_spec_w_kg\":134.78,\"p_spec_se_w_kg\":2.0,\"whp\":253.7,\"whp_ci_low\":246.3,\"whp_ci_high\":261.1,\"bhp\":295.0,\"wtq_lbft\":260.0,\"wtq_ci_low\":252.4,\"wtq_ci_high\":267.6,\"ctq_lbft\":302.3,\"sample_count\":34,\"is_nasa_6pt\":true,\"v_mean_ms\":35.364,\"v_cube_mean\":45963.88,\"hdg_sin\":-0.3593,\"hdg_cos\":0.2543,\"gear3_whp\":null,\"gear3_wtq\":null,\"gear3_count\":0,\"gear3_hdg_sin\":null,\"gear3_hdg_cos\":null,\"gear4_whp\":254.1,\"gear4_wtq\":260.4,\"gear4_count\":23,\"gear4_hdg_sin\":-0.6385,\"gear4_hdg_cos\":0.7525,\"gear5_whp\":252.7,\"gear5_wtq\":259.0,\"gear5_count\":10,\"gear5_hdg_sin\":0.2854,\"gear5_hdg_cos\":-0.9584},{\"rpm\":5375,\"p_spec_w_kg\":131.07,\"p_spec_se_w_kg\":2.14,\"whp\":246.7,\"whp_ci_low\":238.8,\"whp_ci_high\":254.6,\"bhp\":286.9,\"wtq_lbft\":241.1,\"wtq_ci_low\":233.3,\"wtq_ci_high\":248.8,\"ctq_lbft\":280.3,\"sample_count\":79,\"is_nasa_6pt\":false,\"v_mean_ms\":35.978,\"v_cube_mean\":49729.47,\"hdg_sin\":-0.3693,\"hdg_cos\":0.2749,\"gear3_whp\":248.8,\"gear3_wtq\":243.1,\"gear3_count\":9,\"gear3_hdg_sin\":-0.3635,\"gear3_hdg_cos\":0.9282,\"gear4_whp\":234.9,\"gear4_wtq\":229.5,\"gear4_count\":48,\"gear4_hdg_sin\":-0.6633,\"gear4_hdg_cos\":0.7197,\"gear5_whp\":271.7,\"gear5_wtq\":265.5,\"gear5_count\":22,\"gear5_hdg_sin\":0.27,\"gear5_hdg_cos\":-0.9627},{\"rpm\":5625,\"p_spec_w_kg\":139.13,\"p_spec_se_w_kg\":1.45,\"whp\":261.9,\"whp_ci_low\":256.5,\"whp_ci_high\":267.2,\"bhp\":304.5,\"wtq_lbft\":244.5,\"wtq_ci_low\":239.5,\"wtq_ci_high\":249.5,\"ctq_lbft\":284.3,\"sample_count\":145,\"is_nasa_6pt\":true,\"v_mean_ms\":40.88,\"v_cube_mean\":73204.81,\"hdg_sin\":-0.0475,\"hdg_cos\":-0.3118,\"gear3_whp\":254.5,\"gear3_wtq\":237.6,\"gear3_count\":17,\"gear3_hdg_sin\":-0.3516,\"gear3_hdg_cos\":0.9334,\"gear4_whp\":237.5,\"gear4_wtq\":221.8,\"gear4_count\":37,\"gear4_hdg_sin\":-0.6594,\"gear4_hdg_cos\":0.7249,\"gear5_whp\":273.2,\"gear5_wtq\":255.1,\"gear5_count\":91,\"gear5_hdg_sin\":0.2581,\"gear5_hdg_cos\":-0.966},{\"rpm\":5875,\"p_spec_w_kg\":149.98,\"p_spec_se_w_kg\":0.95,\"whp\":282.3,\"whp_ci_low\":278.8,\"whp_ci_high\":285.8,\"bhp\":328.2,\"wtq_lbft\":252.4,\"wtq_ci_low\":249.2,\"wtq_ci_high\":255.5,\"ctq_lbft\":293.4,\"sample_count\":334,\"is_nasa_6pt\":false,\"v_mean_ms\":45.009,\"v_cube_mean\":94588.93,\"hdg_sin\":0.1134,\"hdg_cos\":-0.6771,\"gear3_whp\":265.7,\"gear3_wtq\":237.5,\"gear3_count\":20,\"gear3_hdg_sin\":-0.2877,\"gear3_hdg_cos\":0.859,\"gear4_whp\":247.0,\"gear4_wtq\":220.8,\"gear4_count\":37,\"gear4_hdg_sin\":-0.7246,\"gear4_hdg_cos\":0.6633,\"gear5_whp\":288.2,\"gear5_wtq\":257.6,\"gear5_count\":277,\"gear5_hdg_sin\":0.2543,\"gear5_hdg_cos\":-0.967},{\"rpm\":6125,\"p_spec_w_kg\":155.43,\"p_spec_se_w_kg\":1.24,\"whp\":292.5,\"whp_ci_low\":288.0,\"whp_ci_high\":297.1,\"bhp\":340.2,\"wtq_lbft\":250.9,\"wtq_ci_low\":246.9,\"wtq_ci_high\":254.8,\"ctq_lbft\":291.7,\"sample_count\":187,\"is_nasa_6pt\":true,\"v_mean_ms\":42.292,\"v_cube_mean\":83508.33,\"hdg_sin\":-0.0728,\"hdg_cos\":-0.2349,\"gear3_whp\":273.8,\"gear3_wtq\":234.8,\"gear3_count\":42,\"gear3_hdg_sin\":-0.1997,\"gear3_hdg_cos\":0.7697,\"gear4_whp\":266.8,\"gear4_wtq\":228.8,\"gear4_count\":41,\"gear4_hdg_sin\":-0.8065,\"gear4_hdg_cos\":0.5839,\"gear5_whp\":310.3,\"gear5_wtq\":266.1,\"gear5_count\":104,\"gear5_hdg_sin\":0.2677,\"gear5_hdg_cos\":-0.9634},{\"rpm\":6375,\"p_spec_w_kg\":147.87,\"p_spec_se_w_kg\":0.76,\"whp\":278.3,\"whp_ci_low\":275.5,\"whp_ci_high\":281.1,\"bhp\":323.6,\"wtq_lbft\":229.3,\"wtq_ci_low\":227.0,\"wtq_ci_high\":231.6,\"ctq_lbft\":266.6,\"sample_count\":137,\"is_nasa_6pt\":false,\"v_mean_ms\":35.179,\"v_cube_mean\":46503.71,\"hdg_sin\":-0.413,\"hdg_cos\":0.677,\"gear3_whp\":279.5,\"gear3_wtq\":230.3,\"gear3_count\":73,\"gear3_hdg_sin\":-0.0821,\"gear3_hdg_cos\":0.7829,\"gear4_whp\":277.0,\"gear4_wtq\":228.2,\"gear4_count\":64,\"gear4_hdg_sin\":-0.7905,\"gear4_hdg_cos\":0.5562,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6625,\"p_spec_w_kg\":151.45,\"p_spec_se_w_kg\":0.53,\"whp\":285.1,\"whp_ci_low\":283.1,\"whp_ci_high\":287.0,\"bhp\":331.5,\"wtq_lbft\":226.0,\"wtq_ci_low\":224.4,\"wtq_ci_high\":227.5,\"ctq_lbft\":262.8,\"sample_count\":198,\"is_nasa_6pt\":true,\"v_mean_ms\":35.837,\"v_cube_mean\":49308.52,\"hdg_sin\":-0.2618,\"hdg_cos\":0.6219,\"gear3_whp\":281.9,\"gear3_wtq\":223.5,\"gear3_count\":121,\"gear3_hdg_sin\":0.0697,\"gear3_hdg_cos\":0.7031,\"gear4_whp\":290.0,\"gear4_wtq\":229.9,\"gear4_count\":77,\"gear4_hdg_sin\":-0.7827,\"gear4_hdg_cos\":0.4944,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":6875,\"p_spec_w_kg\":153.9,\"p_spec_se_w_kg\":0.57,\"whp\":289.7,\"whp_ci_low\":287.6,\"whp_ci_high\":291.8,\"bhp\":336.8,\"wtq_lbft\":221.3,\"wtq_ci_low\":219.7,\"wtq_ci_high\":222.9,\"ctq_lbft\":257.3,\"sample_count\":306,\"is_nasa_6pt\":false,\"v_mean_ms\":38.913,\"v_cube_mean\":62975.14,\"hdg_sin\":-0.3286,\"hdg_cos\":0.5464,\"gear3_whp\":285.8,\"gear3_wtq\":218.3,\"gear3_count\":143,\"gear3_hdg_sin\":0.0779,\"gear3_hdg_cos\":0.6997,\"gear4_whp\":293.1,\"gear4_wtq\":223.9,\"gear4_count\":163,\"gear4_hdg_sin\":-0.6852,\"gear4_hdg_cos\":0.4119,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7125,\"p_spec_w_kg\":157.09,\"p_spec_se_w_kg\":0.48,\"whp\":295.7,\"whp_ci_low\":293.9,\"whp_ci_high\":297.4,\"bhp\":343.8,\"wtq_lbft\":217.9,\"wtq_ci_low\":216.6,\"wtq_ci_high\":219.3,\"ctq_lbft\":253.4,\"sample_count\":516,\"is_nasa_6pt\":true,\"v_mean_ms\":42.315,\"v_cube_mean\":79582.96,\"hdg_sin\":-0.5234,\"hdg_cos\":0.5042,\"gear3_whp\":293.7,\"gear3_wtq\":216.5,\"gear3_count\":156,\"gear3_hdg_sin\":-0.0781,\"gear3_hdg_cos\":0.7506,\"gear4_whp\":296.5,\"gear4_wtq\":218.6,\"gear4_count\":360,\"gear4_hdg_sin\":-0.7164,\"gear4_hdg_cos\":0.3974,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7375,\"p_spec_w_kg\":155.97,\"p_spec_se_w_kg\":0.35,\"whp\":293.6,\"whp_ci_low\":292.3,\"whp_ci_high\":294.9,\"bhp\":341.4,\"wtq_lbft\":209.1,\"wtq_ci_low\":208.1,\"wtq_ci_high\":210.0,\"ctq_lbft\":243.1,\"sample_count\":390,\"is_nasa_6pt\":false,\"v_mean_ms\":43.71,\"v_cube_mean\":87820.53,\"hdg_sin\":-0.6323,\"hdg_cos\":0.4827,\"gear3_whp\":296.2,\"gear3_wtq\":210.9,\"gear3_count\":120,\"gear3_hdg_sin\":-0.0555,\"gear3_hdg_cos\":0.5384,\"gear4_whp\":292.4,\"gear4_wtq\":208.2,\"gear4_count\":270,\"gear4_hdg_sin\":-0.8887,\"gear4_hdg_cos\":0.4579,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null},{\"rpm\":7625,\"p_spec_w_kg\":154.08,\"p_spec_se_w_kg\":0.94,\"whp\":290.0,\"whp_ci_low\":286.6,\"whp_ci_high\":293.5,\"bhp\":337.2,\"wtq_lbft\":199.8,\"wtq_ci_low\":197.4,\"wtq_ci_high\":202.1,\"ctq_lbft\":232.3,\"sample_count\":97,\"is_nasa_6pt\":true,\"v_mean_ms\":46.011,\"v_cube_mean\":101070.03,\"hdg_sin\":-0.7004,\"hdg_cos\":0.436,\"gear3_whp\":299.7,\"gear3_wtq\":206.4,\"gear3_count\":21,\"gear3_hdg_sin\":-0.0051,\"gear3_hdg_cos\":0.3821,\"gear4_whp\":287.3,\"gear4_wtq\":197.9,\"gear4_count\":76,\"gear4_hdg_sin\":-0.8925,\"gear4_hdg_cos\":0.451,\"gear5_whp\":null,\"gear5_wtq\":null,\"gear5_count\":0,\"gear5_hdg_sin\":null,\"gear5_hdg_cos\":null}],\"dyno_smooth_50rpm\":[{\"rpm\":4900,\"p_spec_w_kg\":122.82,\"whp\":231.2,\"whp_ci_low\":219.7,\"whp_ci_high\":242.7,\"bhp\":268.8,\"wtq_lbft\":247.8,\"wtq_ci_low\":235.5,\"wtq_ci_high\":260.1,\"ctq_lbft\":288.1,\"is_nasa_6pt\":false},{\"rpm\":4950,\"p_spec_w_kg\":127.03,\"whp\":239.1,\"whp_ci_low\":229.0,\"whp_ci_high\":249.2,\"bhp\":278.0,\"wtq_lbft\":253.7,\"wtq_ci_low\":243.0,\"wtq_ci_high\":264.4,\"ctq_lbft\":295.0,\"is_nasa_6pt\":false},{\"rpm\":5000,\"p_spec_w_kg\":130.56,\"whp\":245.7,\"whp_ci_low\":236.9,\"whp_ci_high\":254.6,\"bhp\":285.7,\"wtq_lbft\":258.1,\"wtq_ci_low\":248.8,\"wtq_ci_high\":267.5,\"ctq_lbft\":300.2,\"is_nasa_6pt\":false},{\"rpm\":5050,\"p_spec_w_kg\":133.16,\"whp\":250.6,\"whp_ci_low\":242.7,\"whp_ci_high\":258.6,\"bhp\":291.4,\"wtq_lbft\":260.7,\"wtq_ci_low\":252.4,\"wtq_ci_high\":269.0,\"ctq_lbft\":303.1,\"is_nasa_6pt\":false},{\"rpm\":5100,\"p_spec_w_kg\":134.59,\"whp\":253.3,\"whp_ci_low\":245.9,\"whp_ci_high\":260.8,\"bhp\":294.6,\"wtq_lbft\":260.9,\"wtq_ci_low\":253.2,\"wtq_ci_high\":268.6,\"ctq_lbft\":303.3,\"is_nasa_6pt\":false},{\"rpm\":5150,\"p_spec_w_kg\":134.67,\"whp\":253.5,\"whp_ci_low\":246.1,\"whp_ci_high\":260.9,\"bhp\":294.7,\"wtq_lbft\":258.5,\"wtq_ci_low\":251.0,\"wtq_ci_high\":266.1,\"ctq_lbft\":300.6,\"is_nasa_6pt\":false},{\"rpm\":5200,\"p_spec_w_kg\":133.98,\"whp\":252.2,\"whp_ci_low\":244.7,\"whp_ci_high\":259.7,\"bhp\":293.2,\"wtq_lbft\":254.7,\"wtq_ci_low\":247.1,\"wtq_ci_high\":262.3,\"ctq_lbft\":296.2,\"is_nasa_6pt\":false},{\"rpm\":5250,\"p_spec_w_kg\":132.92,\"whp\":250.2,\"whp_ci_low\":242.5,\"whp_ci_high\":257.8,\"bhp\":290.9,\"wtq_lbft\":250.3,\"wtq_ci_low\":242.6,\"wtq_ci_high\":257.9,\"ctq_lbft\":291.0,\"is_nasa_6pt\":false},{\"rpm\":5300,\"p_spec_w_kg\":131.87,\"whp\":248.2,\"whp_ci_low\":240.4,\"whp_ci_high\":256.0,\"bhp\":288.6,\"wtq_lbft\":246.0,\"wtq_ci_low\":238.3,\"wtq_ci_high\":253.7,\"ctq_lbft\":286.0,\"is_nasa_6pt\":false},{\"rpm\":5350,\"p_spec_w_kg\":131.18,\"whp\":246.9,\"whp_ci_low\":239.0,\"whp_ci_high\":254.8,\"bhp\":287.1,\"wtq_lbft\":242.4,\"wtq_ci_low\":234.6,\"wtq_ci_high\":250.1,\"ctq_lbft\":281.8,\"is_nasa_6pt\":false},{\"rpm\":5400,\"p_spec_w_kg\":131.21,\"whp\":247.0,\"whp_ci_low\":239.1,\"whp_ci_high\":254.8,\"bhp\":287.2,\"wtq_lbft\":240.2,\"wtq_ci_low\":232.6,\"wtq_ci_high\":247.8,\"ctq_lbft\":279.3,\"is_nasa_6pt\":false},{\"rpm\":5450,\"p_spec_w_kg\":132.23,\"whp\":248.9,\"whp_ci_low\":241.4,\"whp_ci_high\":256.4,\"bhp\":289.4,\"wtq_lbft\":239.8,\"wtq_ci_low\":232.6,\"wtq_ci_high\":247.1,\"ctq_lbft\":278.9,\"is_nasa_6pt\":false},{\"rpm\":5500,\"p_spec_w_kg\":133.95,\"whp\":252.1,\"whp_ci_low\":245.2,\"whp_ci_high\":259.0,\"bhp\":293.2,\"wtq_lbft\":240.8,\"wtq_ci_low\":234.2,\"wtq_ci_high\":247.3,\"ctq_lbft\":279.9,\"is_nasa_6pt\":false},{\"rpm\":5550,\"p_spec_w_kg\":136.03,\"whp\":256.0,\"whp_ci_low\":249.8,\"whp_ci_high\":262.2,\"bhp\":297.7,\"wtq_lbft\":242.3,\"wtq_ci_low\":236.4,\"wtq_ci_high\":248.2,\"ctq_lbft\":281.7,\"is_nasa_6pt\":false},{\"rpm\":5600,\"p_spec_w_kg\":138.16,\"whp\":260.0,\"whp_ci_low\":254.5,\"whp_ci_high\":265.6,\"bhp\":302.4,\"wtq_lbft\":243.9,\"wtq_ci_low\":238.7,\"wtq_ci_high\":249.1,\"ctq_lbft\":283.6,\"is_nasa_6pt\":false},{\"rpm\":5650,\"p_spec_w_kg\":140.12,\"whp\":263.7,\"whp_ci_low\":258.6,\"whp_ci_high\":268.8,\"bhp\":306.7,\"wtq_lbft\":245.2,\"wtq_ci_low\":240.4,\"wtq_ci_high\":249.9,\"ctq_lbft\":285.1,\"is_nasa_6pt\":false},{\"rpm\":5700,\"p_spec_w_kg\":142.38,\"whp\":268.0,\"whp_ci_low\":263.4,\"whp_ci_high\":272.6,\"bhp\":311.6,\"wtq_lbft\":246.9,\"wtq_ci_low\":242.7,\"wtq_ci_high\":251.2,\"ctq_lbft\":287.1,\"is_nasa_6pt\":false},{\"rpm\":5750,\"p_spec_w_kg\":144.81,\"whp\":272.6,\"whp_ci_low\":268.4,\"whp_ci_high\":276.7,\"bhp\":316.9,\"wtq_lbft\":249.0,\"wtq_ci_low\":245.2,\"wtq_ci_high\":252.8,\"ctq_lbft\":289.5,\"is_nasa_6pt\":false},{\"rpm\":5800,\"p_spec_w_kg\":147.15,\"whp\":277.0,\"whp_ci_low\":273.2,\"whp_ci_high\":280.8,\"bhp\":322.1,\"wtq_lbft\":250.8,\"wtq_ci_low\":247.4,\"wtq_ci_high\":254.2,\"ctq_lbft\":291.6,\"is_nasa_6pt\":false},{\"rpm\":5850,\"p_spec_w_kg\":149.17,\"whp\":280.8,\"whp_ci_low\":277.2,\"whp_ci_high\":284.3,\"bhp\":326.5,\"wtq_lbft\":252.1,\"wtq_ci_low\":248.9,\"wtq_ci_high\":255.3,\"ctq_lbft\":293.1,\"is_nasa_6pt\":false},{\"rpm\":5900,\"p_spec_w_kg\":150.72,\"whp\":283.7,\"whp_ci_low\":280.1,\"whp_ci_high\":287.2,\"bhp\":329.9,\"wtq_lbft\":252.5,\"wtq_ci_low\":249.4,\"wtq_ci_high\":255.7,\"ctq_lbft\":293.6,\"is_nasa_6pt\":false},{\"rpm\":5950,\"p_spec_w_kg\":152.22,\"whp\":286.5,\"whp_ci_low\":282.8,\"whp_ci_high\":290.3,\"bhp\":333.2,\"wtq_lbft\":252.9,\"wtq_ci_low\":249.6,\"wtq_ci_high\":256.2,\"ctq_lbft\":294.1,\"is_nasa_6pt\":false},{\"rpm\":6000,\"p_spec_w_kg\":153.61,\"whp\":289.1,\"whp_ci_low\":285.1,\"whp_ci_high\":293.2,\"bhp\":336.2,\"wtq_lbft\":253.1,\"wtq_ci_low\":249.6,\"wtq_ci_high\":256.6,\"ctq_lbft\":294.3,\"is_nasa_6pt\":false},{\"rpm\":6050,\"p_spec_w_kg\":154.71,\"whp\":291.2,\"whp_ci_low\":286.9,\"whp_ci_high\":295.5,\"bhp\":338.6,\"wtq_lbft\":252.8,\"wtq_ci_low\":249.0,\"wtq_ci_high\":256.6,\"ctq_lbft\":293.9,\"is_nasa_6pt\":false},{\"rpm\":6100,\"p_spec_w_kg\":155.34,\"whp\":292.4,\"whp_ci_low\":287.9,\"whp_ci_high\":296.9,\"bhp\":340.0,\"wtq_lbft\":251.7,\"wtq_ci_low\":247.8,\"wtq_ci_high\":255.6,\"ctq_lbft\":292.7,\"is_nasa_6pt\":false},{\"rpm\":6150,\"p_spec_w_kg\":155.22,\"whp\":292.2,\"whp_ci_low\":287.6,\"whp_ci_high\":296.7,\"bhp\":339.7,\"wtq_lbft\":249.5,\"wtq_ci_low\":245.6,\"wtq_ci_high\":253.4,\"ctq_lbft\":290.1,\"is_nasa_6pt\":false},{\"rpm\":6200,\"p_spec_w_kg\":153.79,\"whp\":289.5,\"whp_ci_low\":285.2,\"whp_ci_high\":293.7,\"bhp\":336.6,\"wtq_lbft\":245.2,\"wtq_ci_low\":241.6,\"wtq_ci_high\":248.8,\"ctq_lbft\":285.1,\"is_nasa_6pt\":false},{\"rpm\":6250,\"p_spec_w_kg\":151.65,\"whp\":285.4,\"whp_ci_low\":281.6,\"whp_ci_high\":289.3,\"bhp\":331.9,\"wtq_lbft\":239.9,\"wtq_ci_low\":236.7,\"wtq_ci_high\":243.1,\"ctq_lbft\":278.9,\"is_nasa_6pt\":false},{\"rpm\":6300,\"p_spec_w_kg\":149.5,\"whp\":281.4,\"whp_ci_low\":278.1,\"whp_ci_high\":284.7,\"bhp\":327.2,\"wtq_lbft\":234.6,\"wtq_ci_low\":231.8,\"wtq_ci_high\":237.4,\"ctq_lbft\":272.8,\"is_nasa_6pt\":false},{\"rpm\":6350,\"p_spec_w_kg\":148.08,\"whp\":278.7,\"whp_ci_low\":275.8,\"whp_ci_high\":281.6,\"bhp\":324.1,\"wtq_lbft\":230.5,\"wtq_ci_low\":228.1,\"wtq_ci_high\":233.0,\"ctq_lbft\":268.1,\"is_nasa_6pt\":false},{\"rpm\":6400,\"p_spec_w_kg\":147.94,\"whp\":278.5,\"whp_ci_low\":275.8,\"whp_ci_high\":281.1,\"bhp\":323.8,\"wtq_lbft\":228.5,\"wtq_ci_low\":226.3,\"wtq_ci_high\":230.7,\"ctq_lbft\":265.7,\"is_nasa_6pt\":false},{\"rpm\":6450,\"p_spec_w_kg\":148.46,\"whp\":279.4,\"whp_ci_low\":277.0,\"whp_ci_high\":281.9,\"bhp\":324.9,\"wtq_lbft\":227.5,\"wtq_ci_low\":225.5,\"wtq_ci_high\":229.5,\"ctq_lbft\":264.6,\"is_nasa_6pt\":false},{\"rpm\":6500,\"p_spec_w_kg\":149.29,\"whp\":281.0,\"whp_ci_low\":278.8,\"whp_ci_high\":283.2,\"bhp\":326.7,\"wtq_lbft\":227.1,\"wtq_ci_low\":225.3,\"wtq_ci_high\":228.8,\"ctq_lbft\":264.0,\"is_nasa_6pt\":false},{\"rpm\":6550,\"p_spec_w_kg\":150.24,\"whp\":282.8,\"whp_ci_low\":280.7,\"whp_ci_high\":284.8,\"bhp\":328.8,\"wtq_lbft\":226.8,\"wtq_ci_low\":225.1,\"wtq_ci_high\":228.4,\"ctq_lbft\":263.7,\"is_nasa_6pt\":false},{\"rpm\":6600,\"p_spec_w_kg\":151.11,\"whp\":284.4,\"whp_ci_low\":282.5,\"whp_ci_high\":286.4,\"bhp\":330.7,\"wtq_lbft\":226.3,\"wtq_ci_low\":224.8,\"wtq_ci_high\":227.9,\"ctq_lbft\":263.2,\"is_nasa_6pt\":false},{\"rpm\":6650,\"p_spec_w_kg\":151.73,\"whp\":285.6,\"whp_ci_low\":283.6,\"whp_ci_high\":287.5,\"bhp\":332.1,\"wtq_lbft\":225.5,\"wtq_ci_low\":224.0,\"wtq_ci_high\":227.1,\"ctq_lbft\":262.3,\"is_nasa_6pt\":false},{\"rpm\":6700,\"p_spec_w_kg\":152.23,\"whp\":286.5,\"whp_ci_low\":284.6,\"whp_ci_high\":288.5,\"bhp\":333.2,\"wtq_lbft\":224.6,\"wtq_ci_low\":223.1,\"wtq_ci_high\":226.2,\"ctq_lbft\":261.2,\"is_nasa_6pt\":false},{\"rpm\":6750,\"p_spec_w_kg\":152.69,\"whp\":287.4,\"whp_ci_low\":285.4,\"whp_ci_high\":289.4,\"bhp\":334.2,\"wtq_lbft\":223.6,\"wtq_ci_low\":222.1,\"wtq_ci_high\":225.2,\"ctq_lbft\":260.0,\"is_nasa_6pt\":false},{\"rpm\":6800,\"p_spec_w_kg\":153.15,\"whp\":288.3,\"whp_ci_low\":286.2,\"whp_ci_high\":290.3,\"bhp\":335.2,\"wtq_lbft\":222.6,\"wtq_ci_low\":221.0,\"wtq_ci_high\":224.2,\"ctq_lbft\":258.9,\"is_nasa_6pt\":false},{\"rpm\":6850,\"p_spec_w_kg\":153.64,\"whp\":289.2,\"whp_ci_low\":287.1,\"whp_ci_high\":291.3,\"bhp\":336.2,\"wtq_lbft\":221.7,\"wtq_ci_low\":220.1,\"wtq_ci_high\":223.3,\"ctq_lbft\":257.8,\"is_nasa_6pt\":false},{\"rpm\":6900,\"p_spec_w_kg\":154.22,\"whp\":290.3,\"whp_ci_low\":288.2,\"whp_ci_high\":292.4,\"bhp\":337.5,\"wtq_lbft\":220.9,\"wtq_ci_low\":219.4,\"wtq_ci_high\":222.5,\"ctq_lbft\":256.9,\"is_nasa_6pt\":false},{\"rpm\":6950,\"p_spec_w_kg\":155.0,\"whp\":291.7,\"whp_ci_low\":289.7,\"whp_ci_high\":293.8,\"bhp\":339.2,\"wtq_lbft\":220.5,\"wtq_ci_low\":218.9,\"wtq_ci_high\":222.0,\"ctq_lbft\":256.4,\"is_nasa_6pt\":false},{\"rpm\":7000,\"p_spec_w_kg\":155.84,\"whp\":293.3,\"whp_ci_low\":291.3,\"whp_ci_high\":295.3,\"bhp\":341.1,\"wtq_lbft\":220.1,\"wtq_ci_low\":218.6,\"wtq_ci_high\":221.6,\"ctq_lbft\":255.9,\"is_nasa_6pt\":false},{\"rpm\":7050,\"p_spec_w_kg\":156.57,\"whp\":294.7,\"whp_ci_low\":292.8,\"whp_ci_high\":296.6,\"bhp\":342.7,\"wtq_lbft\":219.5,\"wtq_ci_low\":218.1,\"wtq_ci_high\":221.0,\"ctq_lbft\":255.3,\"is_nasa_6pt\":false},{\"rpm\":7100,\"p_spec_w_kg\":157.02,\"whp\":295.5,\"whp_ci_low\":293.7,\"whp_ci_high\":297.4,\"bhp\":343.7,\"wtq_lbft\":218.6,\"wtq_ci_low\":217.3,\"wtq_ci_high\":220.0,\"ctq_lbft\":254.2,\"is_nasa_6pt\":false},{\"rpm\":7150,\"p_spec_w_kg\":157.07,\"whp\":295.6,\"whp_ci_low\":293.9,\"whp_ci_high\":297.4,\"bhp\":343.8,\"wtq_lbft\":217.2,\"wtq_ci_low\":215.9,\"wtq_ci_high\":218.4,\"ctq_lbft\":252.5,\"is_nasa_6pt\":false},{\"rpm\":7200,\"p_spec_w_kg\":156.93,\"whp\":295.4,\"whp_ci_low\":293.8,\"whp_ci_high\":297.0,\"bhp\":343.5,\"wtq_lbft\":215.5,\"wtq_ci_low\":214.3,\"wtq_ci_high\":216.6,\"ctq_lbft\":250.5,\"is_nasa_6pt\":false},{\"rpm\":7250,\"p_spec_w_kg\":156.7,\"whp\":294.9,\"whp_ci_low\":293.5,\"whp_ci_high\":296.4,\"bhp\":343.0,\"wtq_lbft\":213.7,\"wtq_ci_low\":212.6,\"wtq_ci_high\":214.7,\"ctq_lbft\":248.5,\"is_nasa_6pt\":false},{\"rpm\":7300,\"p_spec_w_kg\":156.42,\"whp\":294.4,\"whp_ci_low\":293.0,\"whp_ci_high\":295.8,\"bhp\":342.3,\"wtq_lbft\":211.8,\"wtq_ci_low\":210.8,\"wtq_ci_high\":212.8,\"ctq_lbft\":246.3,\"is_nasa_6pt\":false},{\"rpm\":7350,\"p_spec_w_kg\":156.11,\"whp\":293.8,\"whp_ci_low\":292.5,\"whp_ci_high\":295.1,\"bhp\":341.7,\"wtq_lbft\":210.0,\"wtq_ci_low\":209.0,\"wtq_ci_high\":210.9,\"ctq_lbft\":244.1,\"is_nasa_6pt\":false},{\"rpm\":7400,\"p_spec_w_kg\":155.82,\"whp\":293.3,\"whp_ci_low\":292.0,\"whp_ci_high\":294.6,\"bhp\":341.0,\"wtq_lbft\":208.2,\"wtq_ci_low\":207.2,\"wtq_ci_high\":209.1,\"ctq_lbft\":242.0,\"is_nasa_6pt\":false},{\"rpm\":7450,\"p_spec_w_kg\":155.5,\"whp\":292.7,\"whp_ci_low\":291.1,\"whp_ci_high\":294.2,\"bhp\":340.3,\"wtq_lbft\":206.3,\"wtq_ci_low\":205.2,\"wtq_ci_high\":207.4,\"ctq_lbft\":239.9,\"is_nasa_6pt\":false},{\"rpm\":7500,\"p_spec_w_kg\":155.13,\"whp\":292.0,\"whp_ci_low\":290.1,\"whp_ci_high\":293.9,\"bhp\":339.5,\"wtq_lbft\":204.5,\"wtq_ci_low\":203.1,\"wtq_ci_high\":205.8,\"ctq_lbft\":237.8,\"is_nasa_6pt\":false},{\"rpm\":7550,\"p_spec_w_kg\":154.73,\"whp\":291.2,\"whp_ci_low\":288.8,\"whp_ci_high\":293.7,\"bhp\":338.7,\"wtq_lbft\":202.6,\"wtq_ci_low\":200.9,\"wtq_ci_high\":204.3,\"ctq_lbft\":235.6,\"is_nasa_6pt\":false},{\"rpm\":7600,\"p_spec_w_kg\":154.31,\"whp\":290.4,\"whp_ci_low\":287.3,\"whp_ci_high\":293.5,\"bhp\":337.7,\"wtq_lbft\":200.7,\"wtq_ci_low\":198.6,\"wtq_ci_high\":202.9,\"ctq_lbft\":233.4,\"is_nasa_6pt\":false}],\"track_map\":\"__SHARED_SONOMA__\",\"laps\":[{\"lap_number\":1,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":206.9,\"lap_time_formatted\":\"3:26.90\",\"gps_distance_m\":4010.6,\"integrated_v_distance_m\":4013.0,\"distance_error_pct\":0.061,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":117.2,\"top_speed_mph\":72.8},{\"lap_number\":2,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":114.6,\"lap_time_formatted\":\"1:54.60\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3961.9,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":46.0,\"estimated_mass_lbs\":3127.3,\"wot_sample_count\":0,\"top_speed_kmh\":177.8,\"top_speed_mph\":110.5},{\"lap_number\":3,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3967.6,\"integrated_v_distance_m\":3970.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":61,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":4,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.8,\"lap_time_formatted\":\"1:47.80\",\"gps_distance_m\":3964.2,\"integrated_v_distance_m\":3965.2,\"distance_error_pct\":0.026,\"avg_satellites\":12.0,\"fuel_level_pct\":45.0,\"estimated_mass_lbs\":3126.3,\"wot_sample_count\":91,\"top_speed_kmh\":187.4,\"top_speed_mph\":116.5},{\"lap_number\":5,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.5,\"lap_time_formatted\":\"1:48.50\",\"gps_distance_m\":3959.4,\"integrated_v_distance_m\":3961.2,\"distance_error_pct\":0.044,\"avg_satellites\":12.0,\"fuel_level_pct\":44.0,\"estimated_mass_lbs\":3125.4,\"wot_sample_count\":65,\"top_speed_kmh\":187.7,\"top_speed_mph\":116.7},{\"lap_number\":6,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.7,\"lap_time_formatted\":\"1:48.70\",\"gps_distance_m\":3958.0,\"integrated_v_distance_m\":3959.8,\"distance_error_pct\":0.046,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":84,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":7,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3959.7,\"integrated_v_distance_m\":3960.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":43.0,\"estimated_mass_lbs\":3124.4,\"wot_sample_count\":91,\"top_speed_kmh\":186.2,\"top_speed_mph\":115.7},{\"lap_number\":8,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":111.0,\"lap_time_formatted\":\"1:51.00\",\"gps_distance_m\":3957.8,\"integrated_v_distance_m\":3959.1,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":83,\"top_speed_kmh\":183.6,\"top_speed_mph\":114.1},{\"lap_number\":9,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.075,\"avg_satellites\":12.0,\"fuel_level_pct\":42.0,\"estimated_mass_lbs\":3123.5,\"wot_sample_count\":67,\"top_speed_kmh\":184.8,\"top_speed_mph\":114.9},{\"lap_number\":10,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.0,\"lap_time_formatted\":\"1:50.00\",\"gps_distance_m\":3970.0,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.092,\"avg_satellites\":12.0,\"fuel_level_pct\":41.0,\"estimated_mass_lbs\":3122.6,\"wot_sample_count\":80,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":11,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3954.7,\"integrated_v_distance_m\":3956.0,\"distance_error_pct\":0.033,\"avg_satellites\":12.0,\"fuel_level_pct\":40.0,\"estimated_mass_lbs\":3121.6,\"wot_sample_count\":70,\"top_speed_kmh\":185.8,\"top_speed_mph\":115.5},{\"lap_number\":12,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.0,\"lap_time_formatted\":\"1:49.00\",\"gps_distance_m\":3978.5,\"integrated_v_distance_m\":3980.1,\"distance_error_pct\":0.041,\"avg_satellites\":12.0,\"fuel_level_pct\":39.0,\"estimated_mass_lbs\":3120.7,\"wot_sample_count\":113,\"top_speed_kmh\":189.1,\"top_speed_mph\":117.5},{\"lap_number\":13,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.4,\"lap_time_formatted\":\"1:50.40\",\"gps_distance_m\":3969.6,\"integrated_v_distance_m\":3973.6,\"distance_error_pct\":0.101,\"avg_satellites\":12.0,\"fuel_level_pct\":37.0,\"estimated_mass_lbs\":3118.8,\"wot_sample_count\":78,\"top_speed_kmh\":181.9,\"top_speed_mph\":113.0},{\"lap_number\":14,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.9,\"lap_time_formatted\":\"1:49.90\",\"gps_distance_m\":3982.1,\"integrated_v_distance_m\":3984.4,\"distance_error_pct\":0.059,\"avg_satellites\":12.0,\"fuel_level_pct\":36.0,\"estimated_mass_lbs\":3117.8,\"wot_sample_count\":105,\"top_speed_kmh\":186.3,\"top_speed_mph\":115.8},{\"lap_number\":15,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.7,\"lap_time_formatted\":\"1:49.70\",\"gps_distance_m\":3971.1,\"integrated_v_distance_m\":3973.8,\"distance_error_pct\":0.067,\"avg_satellites\":12.0,\"fuel_level_pct\":35.0,\"estimated_mass_lbs\":3116.8,\"wot_sample_count\":77,\"top_speed_kmh\":183.9,\"top_speed_mph\":114.3},{\"lap_number\":16,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.6,\"lap_time_formatted\":\"1:49.60\",\"gps_distance_m\":3972.4,\"integrated_v_distance_m\":3974.7,\"distance_error_pct\":0.06,\"avg_satellites\":12.0,\"fuel_level_pct\":33.0,\"estimated_mass_lbs\":3114.9,\"wot_sample_count\":89,\"top_speed_kmh\":184.4,\"top_speed_mph\":114.6},{\"lap_number\":17,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.2,\"lap_time_formatted\":\"1:47.20\",\"gps_distance_m\":3968.5,\"integrated_v_distance_m\":3970.1,\"distance_error_pct\":0.04,\"avg_satellites\":12.0,\"fuel_level_pct\":32.0,\"estimated_mass_lbs\":3114.0,\"wot_sample_count\":71,\"top_speed_kmh\":187.6,\"top_speed_mph\":116.6},{\"lap_number\":18,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3965.5,\"integrated_v_distance_m\":3967.9,\"distance_error_pct\":0.062,\"avg_satellites\":12.0,\"fuel_level_pct\":31.0,\"estimated_mass_lbs\":3113.1,\"wot_sample_count\":86,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":19,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.1,\"lap_time_formatted\":\"1:47.10\",\"gps_distance_m\":3971.8,\"integrated_v_distance_m\":3969.8,\"distance_error_pct\":-0.051,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":85,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":20,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.8,\"lap_time_formatted\":\"1:50.80\",\"gps_distance_m\":3968.8,\"integrated_v_distance_m\":3969.4,\"distance_error_pct\":0.015,\"avg_satellites\":12.0,\"fuel_level_pct\":30.0,\"estimated_mass_lbs\":3112.1,\"wot_sample_count\":119,\"top_speed_kmh\":185.0,\"top_speed_mph\":114.9},{\"lap_number\":21,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.3,\"lap_time_formatted\":\"1:50.30\",\"gps_distance_m\":3979.1,\"integrated_v_distance_m\":3980.8,\"distance_error_pct\":0.043,\"avg_satellites\":12.0,\"fuel_level_pct\":29.0,\"estimated_mass_lbs\":3111.2,\"wot_sample_count\":54,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":22,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3962.1,\"distance_error_pct\":0.005,\"avg_satellites\":12.0,\"fuel_level_pct\":28.0,\"estimated_mass_lbs\":3110.2,\"wot_sample_count\":107,\"top_speed_kmh\":179.7,\"top_speed_mph\":111.7},{\"lap_number\":23,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3971.7,\"integrated_v_distance_m\":3967.7,\"distance_error_pct\":-0.102,\"avg_satellites\":12.0,\"fuel_level_pct\":27.0,\"estimated_mass_lbs\":3109.2,\"wot_sample_count\":90,\"top_speed_kmh\":186.0,\"top_speed_mph\":115.6},{\"lap_number\":24,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3969.4,\"integrated_v_distance_m\":3970.7,\"distance_error_pct\":0.034,\"avg_satellites\":12.0,\"fuel_level_pct\":26.0,\"estimated_mass_lbs\":3108.3,\"wot_sample_count\":79,\"top_speed_kmh\":184.3,\"top_speed_mph\":114.5},{\"lap_number\":25,\"is_flying\":true,\"is_golden\":true,\"lap_time_s\":106.3,\"lap_time_formatted\":\"1:46.30\",\"gps_distance_m\":3962.2,\"integrated_v_distance_m\":3963.2,\"distance_error_pct\":0.024,\"avg_satellites\":12.0,\"fuel_level_pct\":24.0,\"estimated_mass_lbs\":3106.4,\"wot_sample_count\":57,\"top_speed_kmh\":186.8,\"top_speed_mph\":116.1},{\"lap_number\":26,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":112.1,\"lap_time_formatted\":\"1:52.10\",\"gps_distance_m\":3961.9,\"integrated_v_distance_m\":3964.0,\"distance_error_pct\":0.053,\"avg_satellites\":12.0,\"fuel_level_pct\":23.0,\"estimated_mass_lbs\":3105.4,\"wot_sample_count\":95,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":27,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.7,\"lap_time_formatted\":\"1:50.70\",\"gps_distance_m\":3962.3,\"integrated_v_distance_m\":3963.3,\"distance_error_pct\":0.023,\"avg_satellites\":12.0,\"fuel_level_pct\":22.0,\"estimated_mass_lbs\":3104.5,\"wot_sample_count\":61,\"top_speed_kmh\":183.7,\"top_speed_mph\":114.2},{\"lap_number\":28,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":107.7,\"lap_time_formatted\":\"1:47.70\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3972.7,\"distance_error_pct\":0.027,\"avg_satellites\":12.0,\"fuel_level_pct\":21.0,\"estimated_mass_lbs\":3103.6,\"wot_sample_count\":88,\"top_speed_kmh\":185.2,\"top_speed_mph\":115.1},{\"lap_number\":29,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.8,\"lap_time_formatted\":\"1:48.80\",\"gps_distance_m\":3960.3,\"integrated_v_distance_m\":3962.9,\"distance_error_pct\":0.065,\"avg_satellites\":12.0,\"fuel_level_pct\":20.0,\"estimated_mass_lbs\":3102.6,\"wot_sample_count\":70,\"top_speed_kmh\":186.4,\"top_speed_mph\":115.8},{\"lap_number\":30,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":110.6,\"lap_time_formatted\":\"1:50.60\",\"gps_distance_m\":3974.1,\"integrated_v_distance_m\":3974.4,\"distance_error_pct\":0.007,\"avg_satellites\":12.0,\"fuel_level_pct\":19.0,\"estimated_mass_lbs\":3101.7,\"wot_sample_count\":71,\"top_speed_kmh\":185.3,\"top_speed_mph\":115.2},{\"lap_number\":31,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.4,\"lap_time_formatted\":\"1:48.40\",\"gps_distance_m\":3971.6,\"integrated_v_distance_m\":3974.8,\"distance_error_pct\":0.082,\"avg_satellites\":12.0,\"fuel_level_pct\":18.0,\"estimated_mass_lbs\":3100.7,\"wot_sample_count\":46,\"top_speed_kmh\":182.4,\"top_speed_mph\":113.3},{\"lap_number\":32,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":108.1,\"lap_time_formatted\":\"1:48.10\",\"gps_distance_m\":3963.4,\"integrated_v_distance_m\":3965.4,\"distance_error_pct\":0.05,\"avg_satellites\":12.0,\"fuel_level_pct\":16.0,\"estimated_mass_lbs\":3098.8,\"wot_sample_count\":73,\"top_speed_kmh\":185.5,\"top_speed_mph\":115.3},{\"lap_number\":33,\"is_flying\":true,\"is_golden\":false,\"lap_time_s\":109.5,\"lap_time_formatted\":\"1:49.50\",\"gps_distance_m\":3958.9,\"integrated_v_distance_m\":3960.6,\"distance_error_pct\":0.045,\"avg_satellites\":12.0,\"fuel_level_pct\":15.0,\"estimated_mass_lbs\":3097.8,\"wot_sample_count\":66,\"top_speed_kmh\":185.1,\"top_speed_mph\":115.0},{\"lap_number\":34,\"is_flying\":false,\"is_golden\":false,\"lap_time_s\":139.4,\"lap_time_formatted\":\"2:19.40\",\"gps_distance_m\":3886.3,\"integrated_v_distance_m\":3889.2,\"distance_error_pct\":0.076,\"avg_satellites\":12.0,\"fuel_level_pct\":13.0,\"estimated_mass_lbs\":3095.9,\"wot_sample_count\":0,\"top_speed_kmh\":181.2,\"top_speed_mph\":112.6}],\"anticheat_gates\":[{\"gate_id\":\"GATE-01\",\"name\":\"TPS / Brake Spoofing\",\"exploit_vector\":\"Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter\",\"countermeasure\":\"Unconditional Kinematic Scan across all straightaway accelerations\",\"status\":\"PASS\",\"metric_label\":\"Unconditional Scan\",\"metric_value\":\"Max TPS 99.0% | Sub-95% Mean: 204 WHP\",\"threshold_label\":\"Sub-95% <= 250 WHP\",\"detail\":\"Verified 2,472 clean WOT samples (max TPS 99.0%, baseline brake 0.18 bar). Unconditional scan clean.\"},{\"gate_id\":\"GATE-02\",\"name\":\"Corner-Exit Overboost\",\"exploit_vector\":\"Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit\",\"countermeasure\":\"Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)\",\"status\":\"PASS\",\"metric_label\":\"Exit vs Straight\",\"metric_value\":\"287 WHP (-0.8% vs Straight)\",\"threshold_label\":\"<= +5.0% vs WOT\",\"detail\":\"Evaluated 3,825 corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (-0.8%).\"},{\"gate_id\":\"GATE-03\",\"name\":\"Gear-Dependent Map Skew\",\"exploit_vector\":\"Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression\",\"countermeasure\":\"Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity\",\"status\":\"PASS\",\"metric_label\":\"G4/G3 Parity\",\"metric_value\":\"G4 vs G3: -1.33% | k_raw: 0.00049\",\"threshold_label\":\"G4 - G3 <= +3.0%\",\"detail\":\"Cross-gear convergence verified: 4th vs 3rd gear delta -1.33% (limit <= +3.0%); unconstrained k_aero within 0.4% of reference prior.\"},{\"gate_id\":\"GATE-04\",\"name\":\"On-Track Sandbagging\",\"exploit_vector\":\"Lifts early or drags brake on straights once ahead to depress mean WOT power\",\"countermeasure\":\"98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit\",\"status\":\"PASS\",\"metric_label\":\"Burst Envelope\",\"metric_value\":\"Top-3 Lap Spread: +4.07%\",\"threshold_label\":\"Spread <= +6.0%\",\"detail\":\"Consistent WOT deployment across 31 flying laps (top-3 lap envelope +4.07% vs session median; repeatability +/-1.5%).\"},{\"gate_id\":\"GATE-05\",\"name\":\"CSV Speed / RPM Scaling\",\"exploit_vector\":\"Scales CSV Velocity down by 2% or shifts RPM by -500 RPM before impound\",\"countermeasure\":\"2D GPS Loop Circumference Lock (integral v*dt vs GPS) & Gear Teeth Ratio Check\",\"status\":\"PASS\",\"metric_label\":\"GPS Loop Lock\",\"metric_value\":\"Loop Err: +0.04% | Gear Lock: 0.80%\",\"threshold_label\":\"Error within +/-0.50%\",\"detail\":\"Integrated v*dt matches 2D GPS track geometry within +0.04% (limit +/-0.50%); gear ratios match declared transmission within 0.80%.\"},{\"gate_id\":\"GATE-06\",\"name\":\"Heavy-Fuel Early Pushing\",\"exploit_vector\":\"Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP\",\"countermeasure\":\"Dynamic Lap Fuel-Mass Back-Calculation m(L) & Early/Late Stint Audit\",\"status\":\"PASS\",\"metric_label\":\"Fuel Mass Audit\",\"metric_value\":\"Burn: 31.4 lbs | Early/Late: +2.5%\",\"threshold_label\":\"Early-Late <= +5.5%\",\"detail\":\"Tracked 31.4 lbs fuel burn across stint; dynamic lap mass m(L) applied. Early vs late WOT parity +2.5%.\"}]}}")
};
// src/exportDynoCsv.ts
function W(e, t, n) {
	let r = (e - 32) * 5 / 9, i = r + 273.15, a = Math.max(700, t * 33.8638866667), o = 6.1078 * 10 ** (7.5 * r / (r + 237.3)), s = Math.max(0, Math.min(100, n) / 100) * o, c = Math.max(700, a - s), l = 1.18 * (990 / c * (i / 298.15) ** .5) - .18, u = Math.max(.8, Math.min(1.25, l)), d = 1013.207489067664 / c * (i / 288.7055555555555) ** .5, f = Math.max(.85, Math.min(1.28, d)), p = 1013 / a * (i / 293.15) ** .5, m = Math.max(.85, Math.min(1.26, p)), h = c * 100, g = s * 100;
	return {
		saeCf: u,
		stdCf: f,
		dinCf: m,
		rhoAir: h / (287.058 * i) + g / (461.495 * i)
	};
}
// node_modules/retry/lib/retry_operation.js
var G = /* @__PURE__ */ e(((e, t) => {
	function n(e, t) {
		typeof t == "boolean" && (t = { forever: t }), this._originalTimeouts = JSON.parse(JSON.stringify(e)), this._timeouts = e, this._options = t || {}, this._maxRetryTime = t && t.maxRetryTime || Infinity, this._fn = null, this._errors = [], this._attempts = 1, this._operationTimeout = null, this._operationTimeoutCb = null, this._timeout = null, this._operationStart = null, this._timer = null, this._options.forever && (this._cachedTimeouts = this._timeouts.slice(0));
	}
	t.exports = n, n.prototype.reset = function() {
		this._attempts = 1, this._timeouts = this._originalTimeouts.slice(0);
	}, n.prototype.stop = function() {
		this._timeout && clearTimeout(this._timeout), this._timer && clearTimeout(this._timer), this._timeouts = [], this._cachedTimeouts = null;
	}, n.prototype.retry = function(e) {
		if (this._timeout && clearTimeout(this._timeout), !e) return !1;
		var t = (/* @__PURE__ */ new Date()).getTime();
		if (e && t - this._operationStart >= this._maxRetryTime) return this._errors.push(e), this._errors.unshift(/* @__PURE__ */ Error("RetryOperation timeout occurred")), !1;
		this._errors.push(e);
		var n = this._timeouts.shift();
		if (n === void 0) {
			if (this._cachedTimeouts) this._errors.splice(0, this._errors.length - 1), n = this._cachedTimeouts.slice(-1);
			else return !1;
		}
		var r = this;
		return this._timer = setTimeout(function() {
			r._attempts++, r._operationTimeoutCb && (r._timeout = setTimeout(function() {
				r._operationTimeoutCb(r._attempts);
			}, r._operationTimeout), r._options.unref && r._timeout.unref()), r._fn(r._attempts);
		}, n), this._options.unref && this._timer.unref(), !0;
	}, n.prototype.attempt = function(e, t) {
		this._fn = e, t && (t.timeout && (this._operationTimeout = t.timeout), t.cb && (this._operationTimeoutCb = t.cb));
		var n = this;
		this._operationTimeoutCb && (this._timeout = setTimeout(function() {
			n._operationTimeoutCb();
		}, n._operationTimeout)), this._operationStart = (/* @__PURE__ */ new Date()).getTime(), this._fn(this._attempts);
	}, n.prototype.try = function(e) {
		console.log("Using RetryOperation.try() is deprecated"), this.attempt(e);
	}, n.prototype.start = function(e) {
		console.log("Using RetryOperation.start() is deprecated"), this.attempt(e);
	}, n.prototype.start = n.prototype.try, n.prototype.errors = function() {
		return this._errors;
	}, n.prototype.attempts = function() {
		return this._attempts;
	}, n.prototype.mainError = function() {
		if (this._errors.length === 0) return null;
		for (var e = {}, t = null, n = 0, r = 0; r < this._errors.length; r++) {
			var i = this._errors[r], a = i.message, o = (e[a] || 0) + 1;
			e[a] = o, o >= n && (t = i, n = o);
		}
		return t;
	};
})), ee = /* @__PURE__ */ e(((e) => {
	var t = G();
	e.operation = function(n) {
		return new t(e.timeouts(n), {
			forever: n && (n.forever || n.retries === Infinity),
			unref: n && n.unref,
			maxRetryTime: n && n.maxRetryTime
		});
	}, e.timeouts = function(e) {
		if (e instanceof Array) return [].concat(e);
		var t = {
			retries: 10,
			factor: 2,
			minTimeout: 1e3,
			maxTimeout: Infinity,
			randomize: !1
		};
		for (var n in e) t[n] = e[n];
		if (t.minTimeout > t.maxTimeout) throw Error("minTimeout is greater than maxTimeout");
		for (var r = [], i = 0; i < t.retries; i++) r.push(this.createTimeout(i, t));
		return e && e.forever && !r.length && r.push(this.createTimeout(i, t)), r.sort(function(e, t) {
			return e - t;
		}), r;
	}, e.createTimeout = function(e, t) {
		var n = t.randomize ? Math.random() + 1 : 1, r = Math.round(n * Math.max(t.minTimeout, 1) * t.factor ** +e);
		return r = Math.min(r, t.maxTimeout), r;
	}, e.wrap = function(t, n, r) {
		if (n instanceof Array && (r = n, n = null), !r) for (var i in r = [], t) typeof t[i] == "function" && r.push(i);
		for (var a = 0; a < r.length; a++) {
			var o = r[a], s = t[o];
			t[o] = function(r) {
				var i = e.operation(n), a = Array.prototype.slice.call(arguments, 1), o = a.pop();
				a.push(function(e) {
					i.retry(e) || (e && (arguments[0] = i.mainError()), o.apply(this, arguments));
				}), i.attempt(function() {
					r.apply(t, a);
				});
			}.bind(t, s), t[o].options = n;
		}
	};
})), te = /* @__PURE__ */ e(((e, t) => {
	t.exports = ee();
}));
(/* @__PURE__ */ e(((e, t) => {
	var n = te(), r = [
		"Failed to fetch",
		"NetworkError when attempting to fetch resource.",
		"The Internet connection appears to be offline.",
		"Network request failed"
	], i = class extends Error {
		constructor(e) {
			super(), e instanceof Error ? (this.originalError = e, {message: e} = e) : (this.originalError = Error(e), this.originalError.stack = this.stack), this.name = "AbortError", this.message = e;
		}
	}, a = (e, t, n) => {
		let r = n.retries - (t - 1);
		return e.attemptNumber = t, e.retriesLeft = r, e;
	}, o = (e) => r.includes(e), s = (e, t) => new Promise((r, s) => {
		t = {
			onFailedAttempt: () => {},
			retries: 10,
			...t
		};
		let c = n.operation(t);
		c.attempt(async (n) => {
			try {
				r(await e(n));
			} catch (e) {
				if (!(e instanceof Error)) {
					s(/* @__PURE__ */ TypeError(`Non-error was thrown: "${e}". You should only throw errors.`));
					return;
				}
				if (e instanceof i) c.stop(), s(e.originalError);
				else if (e instanceof TypeError && !o(e.message)) c.stop(), s(e);
				else {
					a(e, n, t);
					try {
						await t.onFailedAttempt(e);
					} catch (e) {
						s(e);
						return;
					}
					c.retry(e) || s(c.mainError());
				}
			}
		});
	});
	t.exports = s, t.exports.default = s, t.exports.AbortError = i;
})))();
var ne = class {};
function K(e, t) {
	return e.replace(/\{([^}]+)\}/g, (e, n) => {
		if (t && Object.prototype.hasOwnProperty.call(t, n)) {
			let e = t[n];
			return e == null ? "" : String(e);
		}
		if (n === "api_version") return e;
		throw Error(`Key '${n}' not found in valueMap.`);
	});
}
function q(e, t, n) {
	for (let r = 0; r < t.length - 1; r++) {
		let i = t[r];
		if (i.endsWith("[]")) {
			let a = i.slice(0, -2);
			if (!(a in e)) {
				if (Array.isArray(n)) e[a] = Array.from({ length: n.length }, () => ({}));
				else throw Error(`Value must be a list given an array path ${i}`);
			}
			if (Array.isArray(e[a])) {
				let i = e[a];
				if (Array.isArray(n)) for (let e = 0; e < i.length; e++) {
					let a = i[e];
					q(a, t.slice(r + 1), n[e]);
				}
				else for (let e of i) q(e, t.slice(r + 1), n);
			}
			return;
		}
		if (i.endsWith("[0]")) {
			let a = i.slice(0, -3);
			a in e || (e[a] = [{}]);
			let o = e[a];
			q(o[0], t.slice(r + 1), n);
			return;
		}
		e[i] && typeof e[i] == "object" || (e[i] = {}), e = e[i];
	}
	let r = t[t.length - 1], i = e[r];
	if (i !== void 0) {
		if (!n || typeof n == "object" && Object.keys(n).length === 0 || n === i) return;
		if (typeof i == "object" && typeof n == "object" && i !== null && n !== null) Object.assign(i, n);
		else throw Error(`Cannot set value for an existing key. Key: ${r}`);
	} else r === "_self" && typeof n == "object" && n && !Array.isArray(n) ? Object.assign(e, n) : e[r] = n;
}
function J(e, t, n = void 0) {
	try {
		if (t.length === 1 && t[0] === "_self") return e;
		for (let r = 0; r < t.length; r++) {
			if (typeof e != "object" || !e) return n;
			let i = t[r];
			if (i.endsWith("[]")) {
				let a = i.slice(0, -2);
				if (a in e) {
					let i = e[a];
					return Array.isArray(i) ? i.map((e) => J(e, t.slice(r + 1), n)) : n;
				}
				return n;
			}
			e = e[i];
		}
		return e;
	} catch (e) {
		if (e instanceof TypeError) return n;
		throw e;
	}
}
function Y(e) {
	if (typeof e != "string") throw Error("fromImageBytes must be a string");
	return e;
}
function re(e) {
	let t = {}, n = J(e, ["name"]);
	n != null && q(t, ["name"], n);
	let r = J(e, ["metadata"]);
	r != null && q(t, ["metadata"], r);
	let i = J(e, ["done"]);
	i != null && q(t, ["done"], i);
	let a = J(e, ["error"]);
	a != null && q(t, ["error"], a);
	let o = J(e, ["response", "generateVideoResponse"]);
	return o != null && q(t, ["response"], ae(o)), t;
}
function ie(e) {
	let t = {}, n = J(e, ["name"]);
	n != null && q(t, ["name"], n);
	let r = J(e, ["metadata"]);
	r != null && q(t, ["metadata"], r);
	let i = J(e, ["done"]);
	i != null && q(t, ["done"], i);
	let a = J(e, ["error"]);
	a != null && q(t, ["error"], a);
	let o = J(e, ["response"]);
	return o != null && q(t, ["response"], X(o)), t;
}
function ae(e) {
	let t = {}, n = J(e, ["generatedSamples"]);
	if (n != null) {
		let e = n;
		Array.isArray(e) && (e = e.map((e) => oe(e))), q(t, ["generatedVideos"], e);
	}
	let r = J(e, ["raiMediaFilteredCount"]);
	r != null && q(t, ["raiMediaFilteredCount"], r);
	let i = J(e, ["raiMediaFilteredReasons"]);
	return i != null && q(t, ["raiMediaFilteredReasons"], i), t;
}
function X(e) {
	let t = {}, n = J(e, ["videos"]);
	if (n != null) {
		let e = n;
		Array.isArray(e) && (e = e.map((e) => se(e))), q(t, ["generatedVideos"], e);
	}
	let r = J(e, ["raiMediaFilteredCount"]);
	r != null && q(t, ["raiMediaFilteredCount"], r);
	let i = J(e, ["raiMediaFilteredReasons"]);
	return i != null && q(t, ["raiMediaFilteredReasons"], i), t;
}
function oe(e) {
	let t = {}, n = J(e, ["video"]);
	return n != null && q(t, ["video"], ce(n)), t;
}
function se(e) {
	let t = {}, n = J(e, ["_self"]);
	return n != null && q(t, ["video"], le(n)), t;
}
function ce(e) {
	let t = {}, n = J(e, ["uri"]);
	n != null && q(t, ["uri"], n);
	let r = J(e, ["encodedVideo"]);
	r != null && q(t, ["videoBytes"], Y(r));
	let i = J(e, ["encoding"]);
	return i != null && q(t, ["mimeType"], i), t;
}
function le(e) {
	let t = {}, n = J(e, ["gcsUri"]);
	n != null && q(t, ["uri"], n);
	let r = J(e, ["bytesBase64Encoded"]);
	r != null && q(t, ["videoBytes"], Y(r));
	let i = J(e, ["mimeType"]);
	return i != null && q(t, ["mimeType"], i), t;
}
var ue;
(function(e) {
	e.MEDIA_PROCESSING_UNSPECIFIED = "MEDIA_PROCESSING_UNSPECIFIED", e.STATIC = "STATIC", e.AGENTIC = "AGENTIC";
})(ue ||= {});
var de;
(function(e) {
	e.OUTCOME_UNSPECIFIED = "OUTCOME_UNSPECIFIED", e.OUTCOME_OK = "OUTCOME_OK", e.OUTCOME_FAILED = "OUTCOME_FAILED", e.OUTCOME_DEADLINE_EXCEEDED = "OUTCOME_DEADLINE_EXCEEDED";
})(de ||= {});
var fe;
(function(e) {
	e.LANGUAGE_UNSPECIFIED = "LANGUAGE_UNSPECIFIED", e.PYTHON = "PYTHON";
})(fe ||= {});
var pe;
(function(e) {
	e.SCHEDULING_UNSPECIFIED = "SCHEDULING_UNSPECIFIED", e.SILENT = "SILENT", e.WHEN_IDLE = "WHEN_IDLE", e.INTERRUPT = "INTERRUPT";
})(pe ||= {});
var me;
(function(e) {
	e.TYPE_UNSPECIFIED = "TYPE_UNSPECIFIED", e.STRING = "STRING", e.NUMBER = "NUMBER", e.INTEGER = "INTEGER", e.BOOLEAN = "BOOLEAN", e.ARRAY = "ARRAY", e.OBJECT = "OBJECT", e.NULL = "NULL";
})(me ||= {});
var he;
(function(e) {
	e.AUTH_TYPE_UNSPECIFIED = "AUTH_TYPE_UNSPECIFIED", e.NO_AUTH = "NO_AUTH", e.API_KEY_AUTH = "API_KEY_AUTH", e.HTTP_BASIC_AUTH = "HTTP_BASIC_AUTH", e.GOOGLE_SERVICE_ACCOUNT_AUTH = "GOOGLE_SERVICE_ACCOUNT_AUTH", e.OAUTH = "OAUTH", e.OIDC_AUTH = "OIDC_AUTH";
})(he ||= {});
var ge;
(function(e) {
	e.HTTP_IN_UNSPECIFIED = "HTTP_IN_UNSPECIFIED", e.HTTP_IN_QUERY = "HTTP_IN_QUERY", e.HTTP_IN_HEADER = "HTTP_IN_HEADER", e.HTTP_IN_PATH = "HTTP_IN_PATH", e.HTTP_IN_BODY = "HTTP_IN_BODY", e.HTTP_IN_COOKIE = "HTTP_IN_COOKIE";
})(ge ||= {});
var _e;
(function(e) {
	e.API_SPEC_UNSPECIFIED = "API_SPEC_UNSPECIFIED", e.SIMPLE_SEARCH = "SIMPLE_SEARCH", e.ELASTIC_SEARCH = "ELASTIC_SEARCH";
})(_e ||= {});
var ve;
(function(e) {
	e.SAFETY_POLICY_UNSPECIFIED = "SAFETY_POLICY_UNSPECIFIED", e.FINANCIAL_TRANSACTIONS = "FINANCIAL_TRANSACTIONS", e.SENSITIVE_DATA_MODIFICATION = "SENSITIVE_DATA_MODIFICATION", e.COMMUNICATION_TOOL = "COMMUNICATION_TOOL", e.ACCOUNT_CREATION = "ACCOUNT_CREATION", e.DATA_MODIFICATION = "DATA_MODIFICATION", e.USER_CONSENT_MANAGEMENT = "USER_CONSENT_MANAGEMENT", e.LEGAL_TERMS_AND_AGREEMENTS = "LEGAL_TERMS_AND_AGREEMENTS";
})(ve ||= {});
var ye;
(function(e) {
	e.ENVIRONMENT_UNSPECIFIED = "ENVIRONMENT_UNSPECIFIED", e.ENVIRONMENT_BROWSER = "ENVIRONMENT_BROWSER", e.ENVIRONMENT_MOBILE = "ENVIRONMENT_MOBILE", e.ENVIRONMENT_DESKTOP = "ENVIRONMENT_DESKTOP";
})(ye ||= {});
var be;
(function(e) {
	e.PHISH_BLOCK_THRESHOLD_UNSPECIFIED = "PHISH_BLOCK_THRESHOLD_UNSPECIFIED", e.BLOCK_LOW_AND_ABOVE = "BLOCK_LOW_AND_ABOVE", e.BLOCK_MEDIUM_AND_ABOVE = "BLOCK_MEDIUM_AND_ABOVE", e.BLOCK_HIGH_AND_ABOVE = "BLOCK_HIGH_AND_ABOVE", e.BLOCK_HIGHER_AND_ABOVE = "BLOCK_HIGHER_AND_ABOVE", e.BLOCK_VERY_HIGH_AND_ABOVE = "BLOCK_VERY_HIGH_AND_ABOVE", e.BLOCK_ONLY_EXTREMELY_HIGH = "BLOCK_ONLY_EXTREMELY_HIGH";
})(be ||= {});
var xe;
(function(e) {
	e.UNSPECIFIED = "UNSPECIFIED", e.BLOCKING = "BLOCKING", e.NON_BLOCKING = "NON_BLOCKING";
})(xe ||= {});
var Se;
(function(e) {
	e.MODE_UNSPECIFIED = "MODE_UNSPECIFIED", e.MODE_DYNAMIC = "MODE_DYNAMIC";
})(Se ||= {});
var Ce;
(function(e) {
	e.THINKING_LEVEL_UNSPECIFIED = "THINKING_LEVEL_UNSPECIFIED", e.MINIMAL = "MINIMAL", e.LOW = "LOW", e.MEDIUM = "MEDIUM", e.HIGH = "HIGH", e.XHIGH = "XHIGH";
})(Ce ||= {});
var we;
(function(e) {
	e.DONT_ALLOW = "DONT_ALLOW", e.ALLOW_ADULT = "ALLOW_ADULT", e.ALLOW_ALL = "ALLOW_ALL";
})(we ||= {});
var Te;
(function(e) {
	e.PROMINENT_PEOPLE_UNSPECIFIED = "PROMINENT_PEOPLE_UNSPECIFIED", e.ALLOW_PROMINENT_PEOPLE = "ALLOW_PROMINENT_PEOPLE", e.BLOCK_PROMINENT_PEOPLE = "BLOCK_PROMINENT_PEOPLE";
})(Te ||= {});
var Ee;
(function(e) {
	e.HARM_CATEGORY_UNSPECIFIED = "HARM_CATEGORY_UNSPECIFIED", e.HARM_CATEGORY_HARASSMENT = "HARM_CATEGORY_HARASSMENT", e.HARM_CATEGORY_HATE_SPEECH = "HARM_CATEGORY_HATE_SPEECH", e.HARM_CATEGORY_SEXUALLY_EXPLICIT = "HARM_CATEGORY_SEXUALLY_EXPLICIT", e.HARM_CATEGORY_DANGEROUS_CONTENT = "HARM_CATEGORY_DANGEROUS_CONTENT", e.HARM_CATEGORY_CIVIC_INTEGRITY = "HARM_CATEGORY_CIVIC_INTEGRITY", e.HARM_CATEGORY_JAILBREAK = "HARM_CATEGORY_JAILBREAK", e.HARM_CATEGORY_IMAGE_HATE = "HARM_CATEGORY_IMAGE_HATE", e.HARM_CATEGORY_IMAGE_DANGEROUS_CONTENT = "HARM_CATEGORY_IMAGE_DANGEROUS_CONTENT", e.HARM_CATEGORY_IMAGE_HARASSMENT = "HARM_CATEGORY_IMAGE_HARASSMENT", e.HARM_CATEGORY_IMAGE_SEXUALLY_EXPLICIT = "HARM_CATEGORY_IMAGE_SEXUALLY_EXPLICIT";
})(Ee ||= {});
var De;
(function(e) {
	e.HARM_BLOCK_METHOD_UNSPECIFIED = "HARM_BLOCK_METHOD_UNSPECIFIED", e.SEVERITY = "SEVERITY", e.PROBABILITY = "PROBABILITY";
})(De ||= {});
var Oe;
(function(e) {
	e.HARM_BLOCK_THRESHOLD_UNSPECIFIED = "HARM_BLOCK_THRESHOLD_UNSPECIFIED", e.BLOCK_LOW_AND_ABOVE = "BLOCK_LOW_AND_ABOVE", e.BLOCK_MEDIUM_AND_ABOVE = "BLOCK_MEDIUM_AND_ABOVE", e.BLOCK_ONLY_HIGH = "BLOCK_ONLY_HIGH", e.BLOCK_NONE = "BLOCK_NONE", e.OFF = "OFF";
})(Oe ||= {});
var ke;
(function(e) {
	e.MODE_UNSPECIFIED = "MODE_UNSPECIFIED", e.AUTO = "AUTO", e.ANY = "ANY", e.NONE = "NONE", e.VALIDATED = "VALIDATED";
})(ke ||= {});
var Ae;
(function(e) {
	e.MODE_UNSPECIFIED = "MODE_UNSPECIFIED", e.VERBATIM = "VERBATIM", e.SMART = "SMART";
})(Ae ||= {});
var je;
(function(e) {
	e.FINISH_REASON_UNSPECIFIED = "FINISH_REASON_UNSPECIFIED", e.STOP = "STOP", e.MAX_TOKENS = "MAX_TOKENS", e.SAFETY = "SAFETY", e.RECITATION = "RECITATION", e.LANGUAGE = "LANGUAGE", e.OTHER = "OTHER", e.BLOCKLIST = "BLOCKLIST", e.PROHIBITED_CONTENT = "PROHIBITED_CONTENT", e.SPII = "SPII", e.MALFORMED_FUNCTION_CALL = "MALFORMED_FUNCTION_CALL", e.IMAGE_SAFETY = "IMAGE_SAFETY", e.IMAGE_PROHIBITED_CONTENT = "IMAGE_PROHIBITED_CONTENT", e.IMAGE_OTHER = "IMAGE_OTHER", e.NO_IMAGE = "NO_IMAGE", e.IMAGE_RECITATION = "IMAGE_RECITATION", e.UNEXPECTED_TOOL_CALL = "UNEXPECTED_TOOL_CALL", e.TOO_MANY_TOOL_CALLS = "TOO_MANY_TOOL_CALLS", e.MISSING_THOUGHT_SIGNATURE = "MISSING_THOUGHT_SIGNATURE", e.MALFORMED_RESPONSE = "MALFORMED_RESPONSE", e.ESCALATION = "ESCALATION", e.PUP_LIMITED_DISABLED = "PUP_LIMITED_DISABLED", e.CONTINUATION = "CONTINUATION", e.MODEL_ARMOR = "MODEL_ARMOR";
})(je ||= {});
var Me;
(function(e) {
	e.HARM_PROBABILITY_UNSPECIFIED = "HARM_PROBABILITY_UNSPECIFIED", e.NEGLIGIBLE = "NEGLIGIBLE", e.LOW = "LOW", e.MEDIUM = "MEDIUM", e.HIGH = "HIGH";
})(Me ||= {});
var Ne;
(function(e) {
	e.HARM_SEVERITY_UNSPECIFIED = "HARM_SEVERITY_UNSPECIFIED", e.HARM_SEVERITY_NEGLIGIBLE = "HARM_SEVERITY_NEGLIGIBLE", e.HARM_SEVERITY_LOW = "HARM_SEVERITY_LOW", e.HARM_SEVERITY_MEDIUM = "HARM_SEVERITY_MEDIUM", e.HARM_SEVERITY_HIGH = "HARM_SEVERITY_HIGH";
})(Ne ||= {});
var Pe;
(function(e) {
	e.URL_RETRIEVAL_STATUS_UNSPECIFIED = "URL_RETRIEVAL_STATUS_UNSPECIFIED", e.URL_RETRIEVAL_STATUS_SUCCESS = "URL_RETRIEVAL_STATUS_SUCCESS", e.URL_RETRIEVAL_STATUS_ERROR = "URL_RETRIEVAL_STATUS_ERROR", e.URL_RETRIEVAL_STATUS_PAYWALL = "URL_RETRIEVAL_STATUS_PAYWALL", e.URL_RETRIEVAL_STATUS_UNSAFE = "URL_RETRIEVAL_STATUS_UNSAFE";
})(Pe ||= {});
var Fe;
(function(e) {
	e.BLOCKED_REASON_UNSPECIFIED = "BLOCKED_REASON_UNSPECIFIED", e.SAFETY = "SAFETY", e.OTHER = "OTHER", e.BLOCKLIST = "BLOCKLIST", e.PROHIBITED_CONTENT = "PROHIBITED_CONTENT", e.IMAGE_SAFETY = "IMAGE_SAFETY", e.MODEL_ARMOR = "MODEL_ARMOR", e.JAILBREAK = "JAILBREAK";
})(Fe ||= {});
var Ie;
(function(e) {
	e.TRAFFIC_TYPE_UNSPECIFIED = "TRAFFIC_TYPE_UNSPECIFIED", e.ON_DEMAND = "ON_DEMAND", e.ON_DEMAND_PRIORITY = "ON_DEMAND_PRIORITY", e.ON_DEMAND_FLEX = "ON_DEMAND_FLEX", e.ON_DEMAND_OFFPEAK = "ON_DEMAND_OFFPEAK", e.PROVISIONED_THROUGHPUT = "PROVISIONED_THROUGHPUT";
})(Ie ||= {});
var Le;
(function(e) {
	e.MODALITY_UNSPECIFIED = "MODALITY_UNSPECIFIED", e.TEXT = "TEXT", e.IMAGE = "IMAGE", e.VIDEO = "VIDEO", e.AUDIO = "AUDIO", e.DOCUMENT = "DOCUMENT";
})(Le ||= {});
var Re;
(function(e) {
	e.MODEL_STAGE_UNSPECIFIED = "MODEL_STAGE_UNSPECIFIED", e.UNSTABLE_EXPERIMENTAL = "UNSTABLE_EXPERIMENTAL", e.EXPERIMENTAL = "EXPERIMENTAL", e.PREVIEW = "PREVIEW", e.STABLE = "STABLE", e.LEGACY = "LEGACY", e.DEPRECATED = "DEPRECATED", e.RETIRED = "RETIRED";
})(Re ||= {});
var ze;
(function(e) {
	e.UNSPECIFIED = "unspecified", e.FLEX = "flex", e.STANDARD = "standard", e.PRIORITY = "priority";
})(ze ||= {});
var Be;
(function(e) {
	e.MEDIA_RESOLUTION_UNSPECIFIED = "MEDIA_RESOLUTION_UNSPECIFIED", e.MEDIA_RESOLUTION_LOW = "MEDIA_RESOLUTION_LOW", e.MEDIA_RESOLUTION_MEDIUM = "MEDIA_RESOLUTION_MEDIUM", e.MEDIA_RESOLUTION_HIGH = "MEDIA_RESOLUTION_HIGH";
})(Be ||= {});
var Ve;
(function(e) {
	e.MODALITY_UNSPECIFIED = "MODALITY_UNSPECIFIED", e.TEXT = "TEXT", e.IMAGE = "IMAGE", e.AUDIO = "AUDIO", e.VIDEO = "VIDEO";
})(Ve ||= {});
var He;
(function(e) {
	e.DELIVERY_UNSPECIFIED = "DELIVERY_UNSPECIFIED", e.INLINE = "INLINE", e.URI = "URI";
})(He ||= {});
var Ue;
(function(e) {
	e.ASPECT_RATIO_UNSPECIFIED = "ASPECT_RATIO_UNSPECIFIED", e.ASPECT_RATIO_ONE_BY_ONE = "ASPECT_RATIO_ONE_BY_ONE", e.ASPECT_RATIO_TWO_BY_THREE = "ASPECT_RATIO_TWO_BY_THREE", e.ASPECT_RATIO_THREE_BY_TWO = "ASPECT_RATIO_THREE_BY_TWO", e.ASPECT_RATIO_THREE_BY_FOUR = "ASPECT_RATIO_THREE_BY_FOUR", e.ASPECT_RATIO_FOUR_BY_THREE = "ASPECT_RATIO_FOUR_BY_THREE", e.ASPECT_RATIO_FOUR_BY_FIVE = "ASPECT_RATIO_FOUR_BY_FIVE", e.ASPECT_RATIO_FIVE_BY_FOUR = "ASPECT_RATIO_FIVE_BY_FOUR", e.ASPECT_RATIO_NINE_BY_SIXTEEN = "ASPECT_RATIO_NINE_BY_SIXTEEN", e.ASPECT_RATIO_SIXTEEN_BY_NINE = "ASPECT_RATIO_SIXTEEN_BY_NINE", e.ASPECT_RATIO_TWENTY_ONE_BY_NINE = "ASPECT_RATIO_TWENTY_ONE_BY_NINE", e.ASPECT_RATIO_ONE_BY_EIGHT = "ASPECT_RATIO_ONE_BY_EIGHT", e.ASPECT_RATIO_EIGHT_BY_ONE = "ASPECT_RATIO_EIGHT_BY_ONE", e.ASPECT_RATIO_ONE_BY_FOUR = "ASPECT_RATIO_ONE_BY_FOUR", e.ASPECT_RATIO_FOUR_BY_ONE = "ASPECT_RATIO_FOUR_BY_ONE";
})(Ue ||= {});
var We;
(function(e) {
	e.IMAGE_SIZE_UNSPECIFIED = "IMAGE_SIZE_UNSPECIFIED", e.IMAGE_SIZE_FIVE_TWELVE = "IMAGE_SIZE_FIVE_TWELVE", e.IMAGE_SIZE_ONE_K = "IMAGE_SIZE_ONE_K", e.IMAGE_SIZE_TWO_K = "IMAGE_SIZE_TWO_K", e.IMAGE_SIZE_FOUR_K = "IMAGE_SIZE_FOUR_K";
})(We ||= {});
var Ge;
(function(e) {
	e.TUNING_MODE_UNSPECIFIED = "TUNING_MODE_UNSPECIFIED", e.TUNING_MODE_FULL = "TUNING_MODE_FULL", e.TUNING_MODE_PEFT_ADAPTER = "TUNING_MODE_PEFT_ADAPTER";
})(Ge ||= {});
var Ke;
(function(e) {
	e.ADAPTER_SIZE_UNSPECIFIED = "ADAPTER_SIZE_UNSPECIFIED", e.ADAPTER_SIZE_ONE = "ADAPTER_SIZE_ONE", e.ADAPTER_SIZE_TWO = "ADAPTER_SIZE_TWO", e.ADAPTER_SIZE_FOUR = "ADAPTER_SIZE_FOUR", e.ADAPTER_SIZE_EIGHT = "ADAPTER_SIZE_EIGHT", e.ADAPTER_SIZE_SIXTEEN = "ADAPTER_SIZE_SIXTEEN", e.ADAPTER_SIZE_THIRTY_TWO = "ADAPTER_SIZE_THIRTY_TWO";
})(Ke ||= {});
var qe;
(function(e) {
	e.RESPONSE_PARSE_TYPE_UNSPECIFIED = "RESPONSE_PARSE_TYPE_UNSPECIFIED", e.IDENTITY = "IDENTITY", e.REGEX_EXTRACT = "REGEX_EXTRACT";
})(qe ||= {});
var Je;
(function(e) {
	e.MATCH_OPERATION_UNSPECIFIED = "MATCH_OPERATION_UNSPECIFIED", e.REGEX_CONTAINS = "REGEX_CONTAINS", e.PARTIAL_MATCH = "PARTIAL_MATCH", e.EXACT_MATCH = "EXACT_MATCH";
})(Je ||= {});
var Ye;
(function(e) {
	e.REINFORCEMENT_TUNING_THINKING_LEVEL_UNSPECIFIED = "REINFORCEMENT_TUNING_THINKING_LEVEL_UNSPECIFIED", e.MINIMAL = "MINIMAL", e.LOW = "LOW", e.MEDIUM = "MEDIUM", e.HIGH = "HIGH";
})(Ye ||= {});
var Xe;
(function(e) {
	e.JOB_STATE_UNSPECIFIED = "JOB_STATE_UNSPECIFIED", e.JOB_STATE_QUEUED = "JOB_STATE_QUEUED", e.JOB_STATE_PENDING = "JOB_STATE_PENDING", e.JOB_STATE_RUNNING = "JOB_STATE_RUNNING", e.JOB_STATE_SUCCEEDED = "JOB_STATE_SUCCEEDED", e.JOB_STATE_FAILED = "JOB_STATE_FAILED", e.JOB_STATE_CANCELLING = "JOB_STATE_CANCELLING", e.JOB_STATE_CANCELLED = "JOB_STATE_CANCELLED", e.JOB_STATE_PAUSED = "JOB_STATE_PAUSED", e.JOB_STATE_EXPIRED = "JOB_STATE_EXPIRED", e.JOB_STATE_UPDATING = "JOB_STATE_UPDATING", e.JOB_STATE_PARTIALLY_SUCCEEDED = "JOB_STATE_PARTIALLY_SUCCEEDED";
})(Xe ||= {});
var Ze;
(function(e) {
	e.TUNING_JOB_STATE_UNSPECIFIED = "TUNING_JOB_STATE_UNSPECIFIED", e.TUNING_JOB_STATE_WAITING_FOR_QUOTA = "TUNING_JOB_STATE_WAITING_FOR_QUOTA", e.TUNING_JOB_STATE_PROCESSING_DATASET = "TUNING_JOB_STATE_PROCESSING_DATASET", e.TUNING_JOB_STATE_WAITING_FOR_CAPACITY = "TUNING_JOB_STATE_WAITING_FOR_CAPACITY", e.TUNING_JOB_STATE_TUNING = "TUNING_JOB_STATE_TUNING", e.TUNING_JOB_STATE_POST_PROCESSING = "TUNING_JOB_STATE_POST_PROCESSING";
})(Ze ||= {});
var Qe;
(function(e) {
	e.AGGREGATION_METRIC_UNSPECIFIED = "AGGREGATION_METRIC_UNSPECIFIED", e.AVERAGE = "AVERAGE", e.MODE = "MODE", e.STANDARD_DEVIATION = "STANDARD_DEVIATION", e.VARIANCE = "VARIANCE", e.MINIMUM = "MINIMUM", e.MAXIMUM = "MAXIMUM", e.MEDIAN = "MEDIAN", e.PERCENTILE_P90 = "PERCENTILE_P90", e.PERCENTILE_P95 = "PERCENTILE_P95", e.PERCENTILE_P99 = "PERCENTILE_P99";
})(Qe ||= {});
var $e;
(function(e) {
	e.PAIRWISE_CHOICE_UNSPECIFIED = "PAIRWISE_CHOICE_UNSPECIFIED", e.BASELINE = "BASELINE", e.CANDIDATE = "CANDIDATE", e.TIE = "TIE";
})($e ||= {});
var et;
(function(e) {
	e.VIDEO_ORIENTATION_UNSPECIFIED = "VIDEO_ORIENTATION_UNSPECIFIED", e.LANDSCAPE = "LANDSCAPE", e.PORTRAIT = "PORTRAIT";
})(et ||= {});
var tt;
(function(e) {
	e.TUNING_SPEED_UNSPECIFIED = "TUNING_SPEED_UNSPECIFIED", e.REGULAR = "REGULAR", e.FAST = "FAST";
})(tt ||= {});
var nt;
(function(e) {
	e.TUNING_TASK_UNSPECIFIED = "TUNING_TASK_UNSPECIFIED", e.TUNING_TASK_I2V = "TUNING_TASK_I2V", e.TUNING_TASK_T2V = "TUNING_TASK_T2V", e.TUNING_TASK_R2V = "TUNING_TASK_R2V";
})(nt ||= {});
var rt;
(function(e) {
	e.STATE_UNSPECIFIED = "STATE_UNSPECIFIED", e.STATE_PENDING = "STATE_PENDING", e.STATE_ACTIVE = "STATE_ACTIVE", e.STATE_FAILED = "STATE_FAILED";
})(rt ||= {});
var it;
(function(e) {
	e.MEDIA_RESOLUTION_UNSPECIFIED = "MEDIA_RESOLUTION_UNSPECIFIED", e.MEDIA_RESOLUTION_LOW = "MEDIA_RESOLUTION_LOW", e.MEDIA_RESOLUTION_MEDIUM = "MEDIA_RESOLUTION_MEDIUM", e.MEDIA_RESOLUTION_HIGH = "MEDIA_RESOLUTION_HIGH", e.MEDIA_RESOLUTION_ULTRA_HIGH = "MEDIA_RESOLUTION_ULTRA_HIGH";
})(it ||= {});
var at;
(function(e) {
	e.TOOL_TYPE_UNSPECIFIED = "TOOL_TYPE_UNSPECIFIED", e.GOOGLE_SEARCH_WEB = "GOOGLE_SEARCH_WEB", e.GOOGLE_SEARCH_IMAGE = "GOOGLE_SEARCH_IMAGE", e.URL_CONTEXT = "URL_CONTEXT", e.GOOGLE_MAPS = "GOOGLE_MAPS", e.FILE_SEARCH = "FILE_SEARCH", e.MEDIA_PROCESSING = "MEDIA_PROCESSING";
})(at ||= {});
var ot;
(function(e) {
	e.COLLECTION = "COLLECTION";
})(ot ||= {});
var st;
(function(e) {
	e.FEATURE_SELECTION_PREFERENCE_UNSPECIFIED = "FEATURE_SELECTION_PREFERENCE_UNSPECIFIED", e.PRIORITIZE_QUALITY = "PRIORITIZE_QUALITY", e.BALANCED = "BALANCED", e.PRIORITIZE_COST = "PRIORITIZE_COST";
})(st ||= {});
var ct;
(function(e) {
	e.PREDICT = "PREDICT", e.EMBED_CONTENT = "EMBED_CONTENT";
})(ct ||= {});
var lt;
(function(e) {
	e.BLOCK_LOW_AND_ABOVE = "BLOCK_LOW_AND_ABOVE", e.BLOCK_MEDIUM_AND_ABOVE = "BLOCK_MEDIUM_AND_ABOVE", e.BLOCK_ONLY_HIGH = "BLOCK_ONLY_HIGH", e.BLOCK_NONE = "BLOCK_NONE";
})(lt ||= {});
var ut;
(function(e) {
	e.auto = "auto", e.en = "en", e.ja = "ja", e.ko = "ko", e.hi = "hi", e.zh = "zh", e.pt = "pt", e.es = "es";
})(ut ||= {});
var dt;
(function(e) {
	e.MASK_MODE_DEFAULT = "MASK_MODE_DEFAULT", e.MASK_MODE_USER_PROVIDED = "MASK_MODE_USER_PROVIDED", e.MASK_MODE_BACKGROUND = "MASK_MODE_BACKGROUND", e.MASK_MODE_FOREGROUND = "MASK_MODE_FOREGROUND", e.MASK_MODE_SEMANTIC = "MASK_MODE_SEMANTIC";
})(dt ||= {});
var ft;
(function(e) {
	e.CONTROL_TYPE_DEFAULT = "CONTROL_TYPE_DEFAULT", e.CONTROL_TYPE_CANNY = "CONTROL_TYPE_CANNY", e.CONTROL_TYPE_SCRIBBLE = "CONTROL_TYPE_SCRIBBLE", e.CONTROL_TYPE_FACE_MESH = "CONTROL_TYPE_FACE_MESH";
})(ft ||= {});
var pt;
(function(e) {
	e.SUBJECT_TYPE_DEFAULT = "SUBJECT_TYPE_DEFAULT", e.SUBJECT_TYPE_PERSON = "SUBJECT_TYPE_PERSON", e.SUBJECT_TYPE_ANIMAL = "SUBJECT_TYPE_ANIMAL", e.SUBJECT_TYPE_PRODUCT = "SUBJECT_TYPE_PRODUCT";
})(pt ||= {});
var mt;
(function(e) {
	e.EDIT_MODE_DEFAULT = "EDIT_MODE_DEFAULT", e.EDIT_MODE_INPAINT_REMOVAL = "EDIT_MODE_INPAINT_REMOVAL", e.EDIT_MODE_INPAINT_INSERTION = "EDIT_MODE_INPAINT_INSERTION", e.EDIT_MODE_OUTPAINT = "EDIT_MODE_OUTPAINT", e.EDIT_MODE_CONTROLLED_EDITING = "EDIT_MODE_CONTROLLED_EDITING", e.EDIT_MODE_STYLE = "EDIT_MODE_STYLE", e.EDIT_MODE_BGSWAP = "EDIT_MODE_BGSWAP", e.EDIT_MODE_PRODUCT_IMAGE = "EDIT_MODE_PRODUCT_IMAGE";
})(mt ||= {});
var ht;
(function(e) {
	e.FOREGROUND = "FOREGROUND", e.BACKGROUND = "BACKGROUND", e.PROMPT = "PROMPT", e.SEMANTIC = "SEMANTIC", e.INTERACTIVE = "INTERACTIVE";
})(ht ||= {});
var gt;
(function(e) {
	e.ASSET = "ASSET", e.STYLE = "STYLE";
})(gt ||= {});
var _t;
(function(e) {
	e.INSERT = "INSERT", e.REMOVE = "REMOVE", e.REMOVE_STATIC = "REMOVE_STATIC", e.OUTPAINT = "OUTPAINT";
})(_t ||= {});
var vt;
(function(e) {
	e.OPTIMIZED = "OPTIMIZED", e.LOSSLESS = "LOSSLESS";
})(vt ||= {});
var yt;
(function(e) {
	e.CROP = "CROP", e.PAD = "PAD";
})(yt ||= {});
var bt;
(function(e) {
	e.SUPERVISED_FINE_TUNING = "SUPERVISED_FINE_TUNING", e.PREFERENCE_TUNING = "PREFERENCE_TUNING", e.DISTILLATION = "DISTILLATION", e.REINFORCEMENT_TUNING = "REINFORCEMENT_TUNING";
})(bt ||= {});
var xt;
(function(e) {
	e.STATE_UNSPECIFIED = "STATE_UNSPECIFIED", e.PROCESSING = "PROCESSING", e.ACTIVE = "ACTIVE", e.FAILED = "FAILED";
})(xt ||= {});
var St;
(function(e) {
	e.SOURCE_UNSPECIFIED = "SOURCE_UNSPECIFIED", e.UPLOADED = "UPLOADED", e.GENERATED = "GENERATED", e.REGISTERED = "REGISTERED";
})(St ||= {});
var Ct;
(function(e) {
	e.TURN_COMPLETE_REASON_UNSPECIFIED = "TURN_COMPLETE_REASON_UNSPECIFIED", e.MALFORMED_FUNCTION_CALL = "MALFORMED_FUNCTION_CALL", e.RESPONSE_REJECTED = "RESPONSE_REJECTED", e.NEED_MORE_INPUT = "NEED_MORE_INPUT", e.PROHIBITED_INPUT_CONTENT = "PROHIBITED_INPUT_CONTENT", e.IMAGE_PROHIBITED_INPUT_CONTENT = "IMAGE_PROHIBITED_INPUT_CONTENT", e.INPUT_TEXT_CONTAIN_PROMINENT_PERSON_PROHIBITED = "INPUT_TEXT_CONTAIN_PROMINENT_PERSON_PROHIBITED", e.INPUT_IMAGE_CELEBRITY = "INPUT_IMAGE_CELEBRITY", e.INPUT_IMAGE_PHOTO_REALISTIC_CHILD_PROHIBITED = "INPUT_IMAGE_PHOTO_REALISTIC_CHILD_PROHIBITED", e.INPUT_TEXT_NCII_PROHIBITED = "INPUT_TEXT_NCII_PROHIBITED", e.INPUT_OTHER = "INPUT_OTHER", e.INPUT_IP_PROHIBITED = "INPUT_IP_PROHIBITED", e.BLOCKLIST = "BLOCKLIST", e.UNSAFE_PROMPT_FOR_IMAGE_GENERATION = "UNSAFE_PROMPT_FOR_IMAGE_GENERATION", e.GENERATED_IMAGE_SAFETY = "GENERATED_IMAGE_SAFETY", e.GENERATED_CONTENT_SAFETY = "GENERATED_CONTENT_SAFETY", e.GENERATED_AUDIO_SAFETY = "GENERATED_AUDIO_SAFETY", e.GENERATED_VIDEO_SAFETY = "GENERATED_VIDEO_SAFETY", e.GENERATED_CONTENT_PROHIBITED = "GENERATED_CONTENT_PROHIBITED", e.GENERATED_CONTENT_BLOCKLIST = "GENERATED_CONTENT_BLOCKLIST", e.GENERATED_IMAGE_PROHIBITED = "GENERATED_IMAGE_PROHIBITED", e.GENERATED_IMAGE_CELEBRITY = "GENERATED_IMAGE_CELEBRITY", e.GENERATED_IMAGE_PROMINENT_PEOPLE_DETECTED_BY_REWRITER = "GENERATED_IMAGE_PROMINENT_PEOPLE_DETECTED_BY_REWRITER", e.GENERATED_IMAGE_IDENTIFIABLE_PEOPLE = "GENERATED_IMAGE_IDENTIFIABLE_PEOPLE", e.GENERATED_IMAGE_MINORS = "GENERATED_IMAGE_MINORS", e.OUTPUT_IMAGE_IP_PROHIBITED = "OUTPUT_IMAGE_IP_PROHIBITED", e.GENERATED_OTHER = "GENERATED_OTHER", e.MAX_REGENERATION_REACHED = "MAX_REGENERATION_REACHED";
})(Ct ||= {});
var wt;
(function(e) {
	e.INTERACTION_STATUS_UNSPECIFIED = "INTERACTION_STATUS_UNSPECIFIED", e.IN_PROGRESS = "IN_PROGRESS", e.REQUIRES_ACTION = "REQUIRES_ACTION", e.IDLE = "IDLE";
})(wt ||= {});
var Tt;
(function(e) {
	e.VAD_SIGNAL_TYPE_UNSPECIFIED = "VAD_SIGNAL_TYPE_UNSPECIFIED", e.VAD_SIGNAL_TYPE_SOS = "VAD_SIGNAL_TYPE_SOS", e.VAD_SIGNAL_TYPE_EOS = "VAD_SIGNAL_TYPE_EOS";
})(Tt ||= {});
var Et;
(function(e) {
	e.TYPE_UNSPECIFIED = "TYPE_UNSPECIFIED", e.ACTIVITY_START = "ACTIVITY_START", e.ACTIVITY_END = "ACTIVITY_END";
})(Et ||= {});
var Dt;
(function(e) {
	e.START_SENSITIVITY_UNSPECIFIED = "START_SENSITIVITY_UNSPECIFIED", e.START_SENSITIVITY_HIGH = "START_SENSITIVITY_HIGH", e.START_SENSITIVITY_LOW = "START_SENSITIVITY_LOW";
})(Dt ||= {});
var Ot;
(function(e) {
	e.END_SENSITIVITY_UNSPECIFIED = "END_SENSITIVITY_UNSPECIFIED", e.END_SENSITIVITY_HIGH = "END_SENSITIVITY_HIGH", e.END_SENSITIVITY_LOW = "END_SENSITIVITY_LOW";
})(Ot ||= {});
var kt;
(function(e) {
	e.ACTIVITY_HANDLING_UNSPECIFIED = "ACTIVITY_HANDLING_UNSPECIFIED", e.START_OF_ACTIVITY_INTERRUPTS = "START_OF_ACTIVITY_INTERRUPTS", e.NO_INTERRUPTION = "NO_INTERRUPTION";
})(kt ||= {});
var At;
(function(e) {
	e.TURN_COVERAGE_UNSPECIFIED = "TURN_COVERAGE_UNSPECIFIED", e.TURN_INCLUDES_ONLY_ACTIVITY = "TURN_INCLUDES_ONLY_ACTIVITY", e.TURN_INCLUDES_ALL_INPUT = "TURN_INCLUDES_ALL_INPUT", e.TURN_INCLUDES_AUDIO_ACTIVITY_AND_ALL_VIDEO = "TURN_INCLUDES_AUDIO_ACTIVITY_AND_ALL_VIDEO";
})(At ||= {});
var jt;
(function(e) {
	e.SCALE_UNSPECIFIED = "SCALE_UNSPECIFIED", e.C_MAJOR_A_MINOR = "C_MAJOR_A_MINOR", e.D_FLAT_MAJOR_B_FLAT_MINOR = "D_FLAT_MAJOR_B_FLAT_MINOR", e.D_MAJOR_B_MINOR = "D_MAJOR_B_MINOR", e.E_FLAT_MAJOR_C_MINOR = "E_FLAT_MAJOR_C_MINOR", e.E_MAJOR_D_FLAT_MINOR = "E_MAJOR_D_FLAT_MINOR", e.F_MAJOR_D_MINOR = "F_MAJOR_D_MINOR", e.G_FLAT_MAJOR_E_FLAT_MINOR = "G_FLAT_MAJOR_E_FLAT_MINOR", e.G_MAJOR_E_MINOR = "G_MAJOR_E_MINOR", e.A_FLAT_MAJOR_F_MINOR = "A_FLAT_MAJOR_F_MINOR", e.A_MAJOR_G_FLAT_MINOR = "A_MAJOR_G_FLAT_MINOR", e.B_FLAT_MAJOR_G_MINOR = "B_FLAT_MAJOR_G_MINOR", e.B_MAJOR_A_FLAT_MINOR = "B_MAJOR_A_FLAT_MINOR";
})(jt ||= {});
var Mt;
(function(e) {
	e.MUSIC_GENERATION_MODE_UNSPECIFIED = "MUSIC_GENERATION_MODE_UNSPECIFIED", e.QUALITY = "QUALITY", e.DIVERSITY = "DIVERSITY", e.VOCALIZATION = "VOCALIZATION";
})(Mt ||= {});
var Nt;
(function(e) {
	e.PLAYBACK_CONTROL_UNSPECIFIED = "PLAYBACK_CONTROL_UNSPECIFIED", e.PLAY = "PLAY", e.PAUSE = "PAUSE", e.STOP = "STOP", e.RESET_CONTEXT = "RESET_CONTEXT";
})(Nt ||= {});
var Pt = class {
	constructor(e) {
		let t = {};
		for (let n of e.headers.entries()) t[n[0]] = n[1];
		this.headers = t, this.responseInternal = e;
	}
	json() {
		return this.responseInternal.json();
	}
}, Ft = class {}, It = class {}, Lt = class {
	get text() {
		if (this.candidates?.[0]?.content?.parts?.length === 0) return;
		this.candidates && this.candidates.length > 1 && console.warn("there are multiple candidates in the response, returning text from the first one.");
		let e = "", t = !1, n = [];
		for (let r of this.candidates?.[0]?.content?.parts ?? []) {
			for (let [e, t] of Object.entries(r)) e !== "text" && e !== "thought" && e !== "thoughtSignature" && (t !== null || t !== void 0) && n.push(e);
			if (typeof r.text == "string") {
				if (typeof r.thought == "boolean" && r.thought) continue;
				t = !0, e += r.text;
			}
		}
		return n.length > 0 && console.warn(`there are non-text parts ${n} in the response, returning concatenation of all text parts. Please refer to the non text parts for a full response from model.`), t ? e : void 0;
	}
	get data() {
		if (this.candidates?.[0]?.content?.parts?.length === 0) return;
		this.candidates && this.candidates.length > 1 && console.warn("there are multiple candidates in the response, returning data from the first one.");
		let e = "", t = [];
		for (let n of this.candidates?.[0]?.content?.parts ?? []) {
			for (let [e, r] of Object.entries(n)) e !== "inlineData" && (r !== null || r !== void 0) && t.push(e);
			n.inlineData && typeof n.inlineData.data == "string" && (e += atob(n.inlineData.data));
		}
		return t.length > 0 && console.warn(`there are non-data parts ${t} in the response, returning concatenation of all data parts. Please refer to the non data parts for a full response from model.`), e.length > 0 ? btoa(e) : void 0;
	}
	get functionCalls() {
		if (this.candidates?.[0]?.content?.parts?.length === 0) return;
		this.candidates && this.candidates.length > 1 && console.warn("there are multiple candidates in the response, returning function calls from the first one.");
		let e = (this.candidates?.[0]?.content?.parts)?.filter((e) => e.functionCall).map((e) => e.functionCall).filter((e) => e !== void 0);
		if (e?.length !== 0) return e;
	}
	get executableCode() {
		if (this.candidates?.[0]?.content?.parts?.length === 0) return;
		this.candidates && this.candidates.length > 1 && console.warn("there are multiple candidates in the response, returning executable code from the first one.");
		let e = (this.candidates?.[0]?.content?.parts)?.filter((e) => e.executableCode).map((e) => e.executableCode).filter((e) => e !== void 0);
		if (e?.length !== 0) return e?.[0]?.code;
	}
	get codeExecutionResult() {
		if (this.candidates?.[0]?.content?.parts?.length === 0) return;
		this.candidates && this.candidates.length > 1 && console.warn("there are multiple candidates in the response, returning code execution result from the first one.");
		let e = (this.candidates?.[0]?.content?.parts)?.filter((e) => e.codeExecutionResult).map((e) => e.codeExecutionResult).filter((e) => e !== void 0);
		if (e?.length !== 0) return e?.[0]?.output;
	}
	get initialPromptTokenCount() {
		if (this.usageMetadata) return this.usageMetadata._initialPromptTokenCount ?? this.usageMetadata.promptTokenCount;
	}
}, Rt = class {}, zt = class {}, Bt = class {}, Vt = class {}, Ht = class {}, Ut = class {}, Wt = class {}, Gt = class {}, Kt = class {}, qt = class {}, Jt = class e {
	_fromAPIResponse({ apiResponse: t, _isVertexAI: n }) {
		let r = new e(), i, a = t;
		return i = n ? ie(a) : re(a), Object.assign(r, i), r;
	}
};
function Yt(e, t) {
	if (!t || typeof t != "string") throw Error("model is required and must be a string");
	if (t.includes("..") || t.includes("?") || t.includes("&")) throw Error("invalid model parameter");
	if (e.isVertexAI()) {
		if (t.startsWith("publishers/") || t.startsWith("projects/") || t.startsWith("models/")) return t;
		if (t.indexOf("/") >= 0) {
			let e = t.split("/", 2);
			return `publishers/${e[0]}/models/${e[1]}`;
		}
		return `publishers/google/models/${t}`;
	}
	return t.startsWith("models/") || t.startsWith("tunedModels/") ? t : `models/${t}`;
}
function Xt(e) {
	if (e == null) throw Error("PartUnion is required");
	if (typeof e == "object") return e;
	if (typeof e == "string") return { text: e };
	throw Error(`Unsupported part type: ${typeof e}`);
}
function Zt(e) {
	if (e == null || Array.isArray(e) && e.length === 0) throw Error("PartListUnion is required");
	return Array.isArray(e) ? e.map((e) => Xt(e)) : [Xt(e)];
}
function Qt(e) {
	return typeof e == "object" && !!e && "parts" in e && Array.isArray(e.parts);
}
function $t(e) {
	return typeof e == "object" && !!e && "functionCall" in e;
}
function en(e) {
	return typeof e == "object" && !!e && "functionResponse" in e;
}
function tn(e) {
	if (e == null) throw Error("ContentUnion is required");
	return Qt(e) ? e : {
		role: "user",
		parts: Zt(e)
	};
}
function nn(e, t) {
	if (!t) return [];
	if (e.isVertexAI() && Array.isArray(t)) return t.flatMap((e) => {
		let t = tn(e);
		return t.parts && t.parts.length > 0 && t.parts[0].text !== void 0 ? [t.parts[0].text] : [];
	});
	if (e.isVertexAI()) {
		let e = tn(t);
		return e.parts && e.parts.length > 0 && e.parts[0].text !== void 0 ? [e.parts[0].text] : [];
	}
	return Array.isArray(t) ? t.map((e) => tn(e)) : [tn(t)];
}
function rn(e) {
	if (e == null || Array.isArray(e) && e.length === 0) throw Error("contents are required");
	if (!Array.isArray(e)) {
		if ($t(e) || en(e)) throw Error("To specify functionCall or functionResponse parts, please wrap them in a Content object, specifying the role for them");
		return [tn(e)];
	}
	let t = [], n = [], r = Qt(e[0]);
	for (let i of e) {
		let e = Qt(i);
		if (e != r) throw Error("Mixing Content and Parts is not supported, please group the parts into a the appropriate Content objects and specify the roles for them");
		if (e) t.push(i);
		else if ($t(i) || en(i)) throw Error("To specify functionCall or functionResponse parts, please wrap them, and any other parts, in Content objects as appropriate, specifying the role for them");
		else n.push(i);
	}
	return r || t.push({
		role: "user",
		parts: Zt(n)
	}), t;
}
function an(e, t) {
	e.includes("null") && (t.nullable = !0);
	let n = e.filter((e) => e !== "null");
	if (n.length === 1) t.type = Object.values(me).includes(n[0].toUpperCase()) ? n[0].toUpperCase() : me.TYPE_UNSPECIFIED;
	else {
		t.anyOf = [];
		for (let e of n) t.anyOf.push({ type: Object.values(me).includes(e.toUpperCase()) ? e.toUpperCase() : me.TYPE_UNSPECIFIED });
	}
}
function on(e) {
	let t = {}, n = ["items"], r = ["anyOf"], i = ["properties"];
	if (e.type && e.anyOf) throw Error("type and anyOf cannot be both populated.");
	let a = e.anyOf;
	a != null && a.length == 2 && (a[0].type === "null" ? (t.nullable = !0, e = a[1]) : a[1].type === "null" && (t.nullable = !0, e = a[0])), e.type instanceof Array && an(e.type, t);
	for (let [a, o] of Object.entries(e)) if (o != null) {
		if (a == "type") {
			if (o === "null") throw Error("type: null can not be the only possible type for the field.");
			if (o instanceof Array) continue;
			t.type = Object.values(me).includes(o.toUpperCase()) ? o.toUpperCase() : me.TYPE_UNSPECIFIED;
		} else if (n.includes(a)) t[a] = on(o);
		else if (r.includes(a)) {
			let e = [];
			for (let n of o) n.type == "null" ? t.nullable = !0 : e.push(on(n));
			t[a] = e;
		} else if (i.includes(a)) {
			let e = {};
			for (let [t, n] of Object.entries(o)) e[t] = on(n);
			t[a] = e;
		} else {
			if (a === "additionalProperties") continue;
			t[a] = o;
		}
	}
	return t;
}
function sn(e) {
	return on(e);
}
function cn(e) {
	return e;
}
function ln(e) {
	if (typeof e == "object") return e;
	if (typeof e == "string") return { voiceConfig: { prebuiltVoiceConfig: { voiceName: e } } };
	throw Error(`Unsupported speechConfig type: ${typeof e}`);
}
function un(e) {
	if (e.functionDeclarations) for (let t of e.functionDeclarations) t.parameters && (Object.keys(t.parameters).includes("$schema") ? t.parametersJsonSchema || (t.parametersJsonSchema = t.parameters, delete t.parameters) : t.parameters = on(t.parameters)), t.response && (Object.keys(t.response).includes("$schema") ? t.responseJsonSchema || (t.responseJsonSchema = t.response, delete t.response) : t.response = on(t.response));
	return e;
}
function dn(e) {
	if (e == null) throw Error("tools is required");
	if (!Array.isArray(e)) throw Error("tools is required and must be an array of Tools");
	let t = [];
	for (let n of e) t.push(n);
	return t;
}
function fn(e, t, n, r = 1) {
	let i = !t.startsWith(`${n}/`) && t.split("/").length === r;
	return e.isVertexAI() ? t.startsWith("projects/") ? t : t.startsWith("locations/") ? `projects/${e.getProject()}/${t}` : t.startsWith(`${n}/`) ? `projects/${e.getProject()}/locations/${e.getLocation()}/${t}` : i ? `projects/${e.getProject()}/locations/${e.getLocation()}/${n}/${t}` : t : i ? `${n}/${t}` : t;
}
function pn(e, t) {
	if (typeof t != "string") throw Error("name must be a string");
	return fn(e, t, "cachedContents");
}
function mn(e) {
	return Y(e);
}
function hn(e, t) {
	let n;
	return n = e.isVertexAI() ? t ? "publishers/google/models" : "models" : t ? "models" : "tunedModels", n;
}
function gn(e) {
	for (let t of [
		"models",
		"tunedModels",
		"publisherModels"
	]) if (_n(e, t)) return e[t];
	return [];
}
function _n(e, t) {
	return typeof e == "object" && !!e && t in e;
}
function vn(e, t = {}) {
	let n = e, r = {
		name: n.name,
		description: n.description,
		parametersJsonSchema: n.inputSchema
	};
	return n.outputSchema && (r.responseJsonSchema = n.outputSchema), t.behavior && (r.behavior = t.behavior), { functionDeclarations: [r] };
}
function yn(e, t = {}) {
	let n = [], r = /* @__PURE__ */ new Set();
	for (let i of e) {
		let e = i.name;
		if (r.has(e)) throw Error(`Duplicate function name ${e} found in MCP tools. Please ensure function names are unique.`);
		r.add(e);
		let a = vn(i, t);
		a.functionDeclarations && n.push(...a.functionDeclarations);
	}
	return { functionDeclarations: n };
}
function bn(e) {
	return e.includes("gemini") && e !== "gemini-embedding-001" || e.includes("maas");
}
var xn;
(function(e) {
	e.PAGED_ITEM_BATCH_JOBS = "batchJobs", e.PAGED_ITEM_MODELS = "models", e.PAGED_ITEM_TUNING_JOBS = "tuningJobs", e.PAGED_ITEM_FILES = "files", e.PAGED_ITEM_CACHED_CONTENTS = "cachedContents", e.PAGED_ITEM_FILE_SEARCH_STORES = "fileSearchStores", e.PAGED_ITEM_DOCUMENTS = "documents", e.PAGED_ITEM_SKILLS = "skills";
})(xn ||= {});
var Sn = class {
	constructor(e, t, n, r) {
		this.pageInternal = [], this.paramsInternal = {}, this.requestInternal = t, this.init(e, n, r);
	}
	init(e, t, n) {
		this.nameInternal = e, this.pageInternal = t[this.nameInternal] || [], this.sdkHttpResponseInternal = t?.sdkHttpResponse, this.idxInternal = 0;
		let r = { config: {} };
		r = !n || Object.keys(n).length === 0 ? { config: {} } : typeof n == "object" ? Object.assign({}, n) : n, r.config && (r.config.pageToken = t.nextPageToken), this.paramsInternal = r, this.pageInternalSize = r.config?.pageSize ?? this.pageInternal.length;
	}
	initNextPage(e) {
		this.init(this.nameInternal, e, this.paramsInternal);
	}
	get page() {
		return this.pageInternal;
	}
	get name() {
		return this.nameInternal;
	}
	get pageSize() {
		return this.pageInternalSize;
	}
	get sdkHttpResponse() {
		return this.sdkHttpResponseInternal;
	}
	get params() {
		return this.paramsInternal;
	}
	get pageLength() {
		return this.pageInternal.length;
	}
	getItem(e) {
		return this.pageInternal[e];
	}
	[Symbol.asyncIterator]() {
		return {
			next: async () => {
				if (this.idxInternal >= this.pageLength) {
					if (this.hasNextPage()) await this.nextPage();
					else return {
						value: void 0,
						done: !0
					};
				}
				let e = this.getItem(this.idxInternal);
				return this.idxInternal += 1, {
					value: e,
					done: !1
				};
			},
			return: async () => ({
				value: void 0,
				done: !0
			})
		};
	}
	async nextPage() {
		if (!this.hasNextPage()) throw Error("No more pages to fetch.");
		let e = await this.requestInternal(this.params);
		return this.initNextPage(e), this.page;
	}
	hasNextPage() {
		return this.params.config?.pageToken !== void 0;
	}
};
function Cn(e) {
	var t = typeof Symbol == "function" && Symbol.iterator, n = t && e[t], r = 0;
	if (n) return n.call(e);
	if (e && typeof e.length == "number") return { next: function() {
		return e && r >= e.length && (e = void 0), {
			value: e && e[r++],
			done: !e
		};
	} };
	throw TypeError(t ? "Object is not iterable." : "Symbol.iterator is not defined.");
}
function Z(e) {
	return this instanceof Z ? (this.v = e, this) : new Z(e);
}
function wn(e, t, n) {
	if (!Symbol.asyncIterator) throw TypeError("Symbol.asyncIterator is not defined.");
	var r = n.apply(e, t || []), i, a = [];
	return i = Object.create((typeof AsyncIterator == "function" ? AsyncIterator : Object).prototype), s("next"), s("throw"), s("return", o), i[Symbol.asyncIterator] = function() {
		return this;
	}, i;
	function o(e) {
		return function(t) {
			return Promise.resolve(t).then(e, d);
		};
	}
	function s(e, t) {
		r[e] && (i[e] = function(t) {
			return new Promise(function(n, r) {
				a.push([
					e,
					t,
					n,
					r
				]) > 1 || c(e, t);
			});
		}, t && (i[e] = t(i[e])));
	}
	function c(e, t) {
		try {
			l(r[e](t));
		} catch (e) {
			f(a[0][3], e);
		}
	}
	function l(e) {
		e.value instanceof Z ? Promise.resolve(e.value.v).then(u, d) : f(a[0][2], e);
	}
	function u(e) {
		c("next", e);
	}
	function d(e) {
		c("throw", e);
	}
	function f(e, t) {
		e(t), a.shift(), a.length && c(a[0][0], a[0][1]);
	}
}
function Tn(e) {
	if (!Symbol.asyncIterator) throw TypeError("Symbol.asyncIterator is not defined.");
	var t = e[Symbol.asyncIterator], n;
	return t ? t.call(e) : (e = typeof Cn == "function" ? Cn(e) : e[Symbol.iterator](), n = {}, r("next"), r("throw"), r("return"), n[Symbol.asyncIterator] = function() {
		return this;
	}, n);
	function r(t) {
		n[t] = e[t] && function(n) {
			return new Promise(function(r, a) {
				n = e[t](n), i(r, a, n.done, n.value);
			});
		};
	}
	function i(e, t, n, r) {
		Promise.resolve(r).then(function(t) {
			e({
				value: t,
				done: n
			});
		}, t);
	}
}
var En = class e extends Error {
	constructor(t) {
		super(t.message), this.name = "ApiError", this.status = t.status, Object.setPrototypeOf(this, e.prototype);
	}
};
function Dn(e, t) {
	let n = {}, r = J(e, ["apiKey"]);
	if (r != null && q(n, ["apiKey"], r), J(e, ["apiKeyConfig"]) !== void 0) throw Error("apiKeyConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["authType"]) !== void 0) throw Error("authType parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["googleServiceAccountConfig"]) !== void 0) throw Error("googleServiceAccountConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["httpBasicAuthConfig"]) !== void 0) throw Error("httpBasicAuthConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["oauthConfig"]) !== void 0) throw Error("oauthConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["oidcConfig"]) !== void 0) throw Error("oidcConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	return n;
}
function On(e, t) {
	let n = {}, r = J(e, ["content"]);
	r != null && q(n, ["content"], r);
	let i = J(e, ["citationMetadata"]);
	i != null && q(n, ["citationMetadata"], kn(i));
	let a = J(e, ["tokenCount"]);
	a != null && q(n, ["tokenCount"], a);
	let o = J(e, ["finishReason"]);
	o != null && q(n, ["finishReason"], o);
	let s = J(e, ["groundingMetadata"]);
	s != null && q(n, ["groundingMetadata"], s);
	let c = J(e, ["avgLogprobs"]);
	c != null && q(n, ["avgLogprobs"], c);
	let l = J(e, ["index"]);
	l != null && q(n, ["index"], l);
	let u = J(e, ["logprobsResult"]);
	u != null && q(n, ["logprobsResult"], u);
	let d = J(e, ["safetyRatings"]);
	if (d != null) {
		let e = d;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["safetyRatings"], e);
	}
	let f = J(e, ["urlContextMetadata"]);
	f != null && q(n, ["urlContextMetadata"], f);
	let p = J(e, ["continuationToken"]);
	return p != null && q(n, ["continuationToken"], p), n;
}
function kn(e, t) {
	let n = {}, r = J(e, ["citationSources"]);
	if (r != null) {
		let e = r;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["citations"], e);
	}
	return n;
}
function An(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["contents"]);
	if (a != null) {
		let e = rn(a);
		Array.isArray(e) && (e = e.map((e) => Fn(e))), q(r, ["contents"], e);
	}
	return r;
}
function jn(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["tokensInfo"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["tokensInfo"], e);
	}
	return n;
}
function Mn(e, t) {
	let n = {}, r = J(e, ["values"]);
	r != null && q(n, ["values"], r);
	let i = J(e, ["statistics"]);
	return i != null && q(n, ["statistics"], Nn(i)), n;
}
function Nn(e, t) {
	let n = {}, r = J(e, ["truncated"]);
	r != null && q(n, ["truncated"], r);
	let i = J(e, ["token_count"]);
	i != null && q(n, ["tokenCount"], i);
	let a = J(e, ["tokensDetails"]);
	if (a != null) {
		let e = a;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["tokensDetails"], e);
	}
	return n;
}
function Pn(e, t) {
	let n = {}, r = J(e, ["parts"]);
	if (r != null) {
		let e = r;
		Array.isArray(e) && (e = e.map((e) => Wr(e))), q(n, ["parts"], e);
	}
	let i = J(e, ["role"]);
	return i != null && q(n, ["role"], i), n;
}
function Fn(e, t) {
	let n = {}, r = J(e, ["parts"]);
	if (r != null) {
		let e = r;
		Array.isArray(e) && (e = e.map((e) => Gr(e))), q(n, ["parts"], e);
	}
	let i = J(e, ["role"]);
	return i != null && q(n, ["role"], i), n;
}
function In(e, t) {
	let n = {}, r = J(e, ["controlType"]);
	r != null && q(n, ["controlType"], r);
	let i = J(e, ["enableControlImageComputation"]);
	return i != null && q(n, ["computeControl"], i), n;
}
function Ln(e, t) {
	let n = {};
	if (J(e, ["systemInstruction"]) !== void 0) throw Error("systemInstruction parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["tools"]) !== void 0) throw Error("tools parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["generationConfig"]) !== void 0) throw Error("generationConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	return n;
}
function Rn(e, t, n) {
	let r = {}, i = J(e, ["systemInstruction"]);
	t !== void 0 && i != null && q(t, ["systemInstruction"], Fn(tn(i)));
	let a = J(e, ["tools"]);
	if (t !== void 0 && a != null) {
		let e = a;
		Array.isArray(e) && (e = e.map((e) => di(e))), q(t, ["tools"], e);
	}
	let o = J(e, ["generationConfig"]);
	return t !== void 0 && o != null && q(t, ["generationConfig"], wr(o)), r;
}
function zn(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["contents"]);
	if (a != null) {
		let e = rn(a);
		Array.isArray(e) && (e = e.map((e) => Pn(e))), q(r, ["contents"], e);
	}
	let o = J(t, ["config"]);
	return o != null && Ln(o), r;
}
function Bn(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["contents"]);
	if (a != null) {
		let e = rn(a);
		Array.isArray(e) && (e = e.map((e) => Fn(e))), q(r, ["contents"], e);
	}
	let o = J(t, ["config"]);
	return o != null && Rn(o, r), r;
}
function Vn(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["totalTokens"]);
	i != null && q(n, ["totalTokens"], i);
	let a = J(e, ["cachedContentTokenCount"]);
	return a != null && q(n, ["cachedContentTokenCount"], a), n;
}
function Hn(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["totalTokens"]);
	return i != null && q(n, ["totalTokens"], i), n;
}
function Un(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	return i != null && q(r, ["_url", "name"], Yt(e, i)), r;
}
function Wn(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	return i != null && q(r, ["_url", "name"], Yt(e, i)), r;
}
function Gn(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	return r != null && q(n, ["sdkHttpResponse"], r), n;
}
function Kn(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	return r != null && q(n, ["sdkHttpResponse"], r), n;
}
function qn(e, t, n) {
	let r = {}, i = J(e, ["outputGcsUri"]);
	t !== void 0 && i != null && q(t, ["parameters", "storageUri"], i);
	let a = J(e, ["negativePrompt"]);
	t !== void 0 && a != null && q(t, ["parameters", "negativePrompt"], a);
	let o = J(e, ["numberOfImages"]);
	t !== void 0 && o != null && q(t, ["parameters", "sampleCount"], o);
	let s = J(e, ["aspectRatio"]);
	t !== void 0 && s != null && q(t, ["parameters", "aspectRatio"], s);
	let c = J(e, ["guidanceScale"]);
	t !== void 0 && c != null && q(t, ["parameters", "guidanceScale"], c);
	let l = J(e, ["seed"]);
	t !== void 0 && l != null && q(t, ["parameters", "seed"], l);
	let u = J(e, ["safetyFilterLevel"]);
	t !== void 0 && u != null && q(t, ["parameters", "safetySetting"], u);
	let d = J(e, ["personGeneration"]);
	t !== void 0 && d != null && q(t, ["parameters", "personGeneration"], d);
	let f = J(e, ["includeSafetyAttributes"]);
	t !== void 0 && f != null && q(t, ["parameters", "includeSafetyAttributes"], f);
	let p = J(e, ["includeRaiReason"]);
	t !== void 0 && p != null && q(t, ["parameters", "includeRaiReason"], p);
	let m = J(e, ["language"]);
	t !== void 0 && m != null && q(t, ["parameters", "language"], m);
	let h = J(e, ["outputMimeType"]);
	t !== void 0 && h != null && q(t, [
		"parameters",
		"outputOptions",
		"mimeType"
	], h);
	let g = J(e, ["outputCompressionQuality"]);
	t !== void 0 && g != null && q(t, [
		"parameters",
		"outputOptions",
		"compressionQuality"
	], g);
	let _ = J(e, ["addWatermark"]);
	t !== void 0 && _ != null && q(t, ["parameters", "addWatermark"], _);
	let v = J(e, ["labels"]);
	t !== void 0 && v != null && q(t, ["labels"], v);
	let y = J(e, ["editMode"]);
	t !== void 0 && y != null && q(t, ["parameters", "editMode"], y);
	let b = J(e, ["baseSteps"]);
	return t !== void 0 && b != null && q(t, [
		"parameters",
		"editConfig",
		"baseSteps"
	], b), r;
}
function Jn(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["prompt"]);
	a != null && q(r, ["instances[0]", "prompt"], a);
	let o = J(t, ["referenceImages"]);
	if (o != null) {
		let e = o;
		Array.isArray(e) && (e = e.map((e) => Zr(e))), q(r, ["instances[0]", "referenceImages"], e);
	}
	let s = J(t, ["config"]);
	return s != null && qn(s, r), r;
}
function Yn(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["predictions"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => xr(e))), q(n, ["generatedImages"], e);
	}
	return n;
}
function Xn(e, t, n) {
	let r = {}, i = J(e, ["taskType"]);
	t !== void 0 && i != null && q(t, ["requests[]", "taskType"], i);
	let a = J(e, ["title"]);
	t !== void 0 && a != null && q(t, ["requests[]", "title"], a);
	let o = J(e, ["outputDimensionality"]);
	if (t !== void 0 && o != null && q(t, ["requests[]", "outputDimensionality"], o), J(e, ["mimeType"]) !== void 0) throw Error("mimeType parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["autoTruncate"]) !== void 0) throw Error("autoTruncate parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["documentOcr"]) !== void 0) throw Error("documentOcr parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["audioTrackExtraction"]) !== void 0) throw Error("audioTrackExtraction parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	return r;
}
function Zn(e, t, n) {
	let r = {}, i = J(n, ["embeddingApiType"]);
	if (i === void 0 && (i = "PREDICT"), i === "PREDICT") {
		let n = J(e, ["taskType"]);
		t !== void 0 && n != null && q(t, ["instances[]", "task_type"], n);
	} else if (i === "EMBED_CONTENT") {
		let n = J(e, ["taskType"]);
		t !== void 0 && n != null && q(t, ["embedContentConfig", "taskType"], n);
	}
	let a = J(n, ["embeddingApiType"]);
	if (a === void 0 && (a = "PREDICT"), a === "PREDICT") {
		let n = J(e, ["title"]);
		t !== void 0 && n != null && q(t, ["instances[]", "title"], n);
	} else if (a === "EMBED_CONTENT") {
		let n = J(e, ["title"]);
		t !== void 0 && n != null && q(t, ["embedContentConfig", "title"], n);
	}
	let o = J(n, ["embeddingApiType"]);
	if (o === void 0 && (o = "PREDICT"), o === "PREDICT") {
		let n = J(e, ["outputDimensionality"]);
		t !== void 0 && n != null && q(t, ["parameters", "outputDimensionality"], n);
	} else if (o === "EMBED_CONTENT") {
		let n = J(e, ["outputDimensionality"]);
		t !== void 0 && n != null && q(t, ["embedContentConfig", "outputDimensionality"], n);
	}
	let s = J(n, ["embeddingApiType"]);
	if (s === void 0 && (s = "PREDICT"), s === "PREDICT") {
		let n = J(e, ["mimeType"]);
		t !== void 0 && n != null && q(t, ["instances[]", "mimeType"], n);
	}
	let c = J(n, ["embeddingApiType"]);
	if (c === void 0 && (c = "PREDICT"), c === "PREDICT") {
		let n = J(e, ["autoTruncate"]);
		t !== void 0 && n != null && q(t, ["parameters", "autoTruncate"], n);
	} else if (c === "EMBED_CONTENT") {
		let n = J(e, ["autoTruncate"]);
		t !== void 0 && n != null && q(t, ["embedContentConfig", "autoTruncate"], n);
	}
	let l = J(n, ["embeddingApiType"]);
	if (l === void 0 && (l = "PREDICT"), l === "EMBED_CONTENT") {
		let n = J(e, ["documentOcr"]);
		t !== void 0 && n != null && q(t, ["embedContentConfig", "documentOcr"], n);
	}
	let u = J(n, ["embeddingApiType"]);
	if (u === void 0 && (u = "PREDICT"), u === "EMBED_CONTENT") {
		let n = J(e, ["audioTrackExtraction"]);
		t !== void 0 && n != null && q(t, ["embedContentConfig", "audioTrackExtraction"], n);
	}
	return r;
}
function Qn(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["contents"]);
	if (a != null) {
		let t = nn(e, a);
		Array.isArray(t) && (t = t.map((e) => e)), q(r, ["requests[]", "content"], t);
	}
	let o = J(t, ["content"]);
	o != null && Pn(tn(o));
	let s = J(t, ["config"]);
	s != null && Xn(s, r);
	let c = J(t, ["model"]);
	return c !== void 0 && q(r, ["requests[]", "model"], Yt(e, c)), r;
}
function $n(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(n, ["embeddingApiType"]);
	if (a === void 0 && (a = "PREDICT"), a === "PREDICT") {
		let n = J(t, ["contents"]);
		if (n != null) {
			let t = nn(e, n);
			Array.isArray(t) && (t = t.map((e) => e)), q(r, ["instances[]", "content"], t);
		}
	}
	let o = J(n, ["embeddingApiType"]);
	if (o === void 0 && (o = "PREDICT"), o === "EMBED_CONTENT") {
		let e = J(t, ["content"]);
		e != null && q(r, ["content"], Fn(tn(e)));
	}
	let s = J(t, ["config"]);
	return s != null && Zn(s, r, n), r;
}
function er(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["embeddings"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["embeddings"], e);
	}
	let a = J(e, ["metadata"]);
	a != null && q(n, ["metadata"], a);
	let o = J(e, ["usageMetadata"]);
	return o != null && q(n, ["usageMetadata"], o), n;
}
function tr(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["predictions[]", "embeddings"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => Mn(e))), q(n, ["embeddings"], e);
	}
	let a = J(e, ["metadata"]);
	a != null && q(n, ["metadata"], a);
	let o = J(e, ["truncated"]);
	o != null && q(n, ["truncated"], o);
	let s = J(e, ["usageMetadata"]);
	if (s != null && q(n, ["usageMetadata"], xi(s)), t && J(t, ["embeddingApiType"]) === "EMBED_CONTENT") {
		let t = J(e, ["embedding"]), r = J(e, ["usageMetadata"]), i = J(e, ["truncated"]);
		if (t) {
			let e = {};
			r && r.promptTokenCount && (e.tokenCount = r.promptTokenCount), r && r.promptTokensDetails && (e.tokensDetails = r.promptTokensDetails), i && (e.truncated = i), t.statistics = e, q(n, ["embeddings"], [t]);
		}
	}
	return n;
}
function nr(e, t) {
	let n = {}, r = J(e, ["endpoint"]);
	r != null && q(n, ["name"], r);
	let i = J(e, ["deployedModelId"]);
	return i != null && q(n, ["deployedModelId"], i), n;
}
function rr(e, t) {
	let n = {}, r = J(e, ["args"]);
	r != null && q(n, ["args"], r);
	let i = J(e, ["id"]);
	i != null && q(n, ["id"], i);
	let a = J(e, ["name"]);
	if (a != null && q(n, ["name"], a), J(e, ["partialArgs"]) !== void 0) throw Error("partialArgs parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["willContinue"]) !== void 0) throw Error("willContinue parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	return n;
}
function ir(e, t) {
	let n = {}, r = J(e, ["allowedFunctionNames"]);
	r != null && q(n, ["allowedFunctionNames"], r);
	let i = J(e, ["mode"]);
	if (i != null && q(n, ["mode"], i), J(e, ["streamFunctionCallArguments"]) !== void 0) throw Error("streamFunctionCallArguments parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	return n;
}
function ar(e, t) {
	let n = {}, r = J(e, ["fileData"]);
	r != null && q(n, ["fileData"], r);
	let i = J(e, ["inlineData"]);
	if (i != null && q(n, ["inlineData"], i), J(e, ["mediaProcessing"]) !== void 0) throw Error("mediaProcessing parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	return n;
}
function or(e, t) {
	let n = {}, r = J(e, ["id"]);
	r != null && q(n, ["id"], r);
	let i = J(e, ["name"]);
	i != null && q(n, ["name"], i);
	let a = J(e, ["parts"]);
	if (a != null) {
		let e = a;
		Array.isArray(e) && (e = e.map((e) => ar(e))), q(n, ["parts"], e);
	}
	let o = J(e, ["response"]);
	o != null && q(n, ["response"], o);
	let s = J(e, ["scheduling"]);
	if (s != null && q(n, ["scheduling"], s), J(e, ["willContinue"]) !== void 0) throw Error("willContinue parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	return n;
}
function sr(e, t, n, r) {
	let i = {}, a = J(t, ["serviceTier"]);
	n !== void 0 && a != null && q(n, ["serviceTier"], a);
	let o = J(t, ["systemInstruction"]);
	n !== void 0 && o != null && q(n, ["systemInstruction"], Pn(tn(o)));
	let s = J(t, ["temperature"]);
	s != null && q(i, ["temperature"], s);
	let c = J(t, ["topP"]);
	c != null && q(i, ["topP"], c);
	let l = J(t, ["topK"]);
	l != null && q(i, ["topK"], l);
	let u = J(t, ["candidateCount"]);
	u != null && q(i, ["candidateCount"], u);
	let d = J(t, ["maxOutputTokens"]);
	d != null && q(i, ["maxOutputTokens"], d);
	let f = J(t, ["stopSequences"]);
	f != null && q(i, ["stopSequences"], f);
	let p = J(t, ["responseLogprobs"]);
	p != null && q(i, ["responseLogprobs"], p);
	let m = J(t, ["logprobs"]);
	m != null && q(i, ["logprobs"], m);
	let h = J(t, ["presencePenalty"]);
	h != null && q(i, ["presencePenalty"], h);
	let g = J(t, ["frequencyPenalty"]);
	g != null && q(i, ["frequencyPenalty"], g);
	let _ = J(t, ["seed"]);
	_ != null && q(i, ["seed"], _);
	let v = J(t, ["responseMimeType"]);
	v != null && q(i, ["responseMimeType"], v);
	let y = J(t, ["responseSchema"]);
	y != null && q(i, ["responseSchema"], sn(y));
	let b = J(t, ["responseJsonSchema"]);
	if (b != null && q(i, ["responseJsonSchema"], cn(b)), J(t, ["routingConfig"]) !== void 0) throw Error("routingConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(t, ["modelSelectionConfig"]) !== void 0) throw Error("modelSelectionConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let x = J(t, ["safetySettings"]);
	if (n !== void 0 && x != null) {
		let e = x;
		Array.isArray(e) && (e = e.map((e) => ei(e))), q(n, ["safetySettings"], e);
	}
	let S = J(t, ["tools"]);
	if (n !== void 0 && S != null) {
		let e = dn(S);
		Array.isArray(e) && (e = e.map((e) => ui(un(e)))), q(n, ["tools"], e);
	}
	let C = J(t, ["toolConfig"]);
	n !== void 0 && C != null && q(n, ["toolConfig"], ci(C));
	let w = J(t, ["labels"]);
	n !== void 0 && w != null && q(n, ["labels"], w);
	let T = J(t, ["cachedContent"]);
	n !== void 0 && T != null && q(n, ["cachedContent"], pn(e, T));
	let E = J(t, ["responseModalities"]);
	E != null && q(i, ["responseModalities"], E);
	let D = J(t, ["mediaResolution"]);
	D != null && q(i, ["mediaResolution"], D);
	let O = J(t, ["speechConfig"]);
	if (O != null && q(i, ["speechConfig"], ln(O)), J(t, ["audioTimestamp"]) !== void 0) throw Error("audioTimestamp parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let k = J(t, ["thinkingConfig"]);
	k != null && q(i, ["thinkingConfig"], k);
	let A = J(t, ["audioTranscriptionConfig"]);
	A != null && q(i, ["audioTranscriptionConfig"], A);
	let j = J(t, ["imageConfig"]);
	j != null && q(i, ["imageConfig"], kr(j));
	let M = J(t, ["enableEnhancedCivicAnswers"]);
	if (M != null && q(i, ["enableEnhancedCivicAnswers"], M), J(t, ["modelArmorConfig"]) !== void 0) throw Error("modelArmorConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let N = J(t, ["continuationToken"]);
	if (n !== void 0 && N != null && q(n, ["continuationToken"], N), J(t, ["generationOutputConfig"]) !== void 0) throw Error("generationOutputConfig parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let P = J(t, ["store"]);
	return n !== void 0 && P != null && q(n, ["store"], P), i;
}
function cr(e, t, n, r) {
	let i = {}, a = J(t, ["serviceTier"]);
	n !== void 0 && a != null && q(n, ["serviceTier"], a);
	let o = J(t, ["systemInstruction"]);
	n !== void 0 && o != null && q(n, ["systemInstruction"], Fn(tn(o)));
	let s = J(t, ["temperature"]);
	s != null && q(i, ["temperature"], s);
	let c = J(t, ["topP"]);
	c != null && q(i, ["topP"], c);
	let l = J(t, ["topK"]);
	l != null && q(i, ["topK"], l);
	let u = J(t, ["candidateCount"]);
	u != null && q(i, ["candidateCount"], u);
	let d = J(t, ["maxOutputTokens"]);
	d != null && q(i, ["maxOutputTokens"], d);
	let f = J(t, ["stopSequences"]);
	f != null && q(i, ["stopSequences"], f);
	let p = J(t, ["responseLogprobs"]);
	p != null && q(i, ["responseLogprobs"], p);
	let m = J(t, ["logprobs"]);
	m != null && q(i, ["logprobs"], m);
	let h = J(t, ["presencePenalty"]);
	h != null && q(i, ["presencePenalty"], h);
	let g = J(t, ["frequencyPenalty"]);
	g != null && q(i, ["frequencyPenalty"], g);
	let _ = J(t, ["seed"]);
	_ != null && q(i, ["seed"], _);
	let v = J(t, ["responseMimeType"]);
	v != null && q(i, ["responseMimeType"], v);
	let y = J(t, ["responseSchema"]);
	y != null && q(i, ["responseSchema"], sn(y));
	let b = J(t, ["responseJsonSchema"]);
	b != null && q(i, ["responseJsonSchema"], cn(b));
	let x = J(t, ["routingConfig"]);
	x != null && q(i, ["routingConfig"], x);
	let S = J(t, ["modelSelectionConfig"]);
	S != null && q(i, ["modelConfig"], S);
	let C = J(t, ["safetySettings"]);
	if (n !== void 0 && C != null) {
		let e = C;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["safetySettings"], e);
	}
	let w = J(t, ["tools"]);
	if (n !== void 0 && w != null) {
		let e = dn(w);
		Array.isArray(e) && (e = e.map((e) => di(un(e)))), q(n, ["tools"], e);
	}
	let T = J(t, ["toolConfig"]);
	n !== void 0 && T != null && q(n, ["toolConfig"], li(T));
	let E = J(t, ["labels"]);
	n !== void 0 && E != null && q(n, ["labels"], E);
	let D = J(t, ["cachedContent"]);
	n !== void 0 && D != null && q(n, ["cachedContent"], pn(e, D));
	let O = J(t, ["responseModalities"]);
	O != null && q(i, ["responseModalities"], O);
	let k = J(t, ["mediaResolution"]);
	k != null && q(i, ["mediaResolution"], k);
	let A = J(t, ["speechConfig"]);
	A != null && q(i, ["speechConfig"], si(ln(A)));
	let j = J(t, ["audioTimestamp"]);
	j != null && q(i, ["audioTimestamp"], j);
	let M = J(t, ["thinkingConfig"]);
	M != null && q(i, ["thinkingConfig"], M);
	let N = J(t, ["audioTranscriptionConfig"]);
	N != null && q(i, ["audioTranscriptionConfig"], N);
	let P = J(t, ["imageConfig"]);
	if (P != null && q(i, ["imageConfig"], Ar(P)), J(t, ["enableEnhancedCivicAnswers"]) !== void 0) throw Error("enableEnhancedCivicAnswers parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	let F = J(t, ["modelArmorConfig"]);
	n !== void 0 && F != null && q(n, ["modelArmorConfig"], F);
	let I = J(t, ["continuationToken"]);
	n !== void 0 && I != null && q(n, ["continuationToken"], I);
	let L = J(t, ["generationOutputConfig"]);
	if (n !== void 0 && L != null && q(n, ["outputConfig"], L), J(t, ["store"]) !== void 0) throw Error("store parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	return i;
}
function lr(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["contents"]);
	if (a != null) {
		let e = rn(a);
		Array.isArray(e) && (e = e.map((e) => Pn(e))), q(r, ["contents"], e);
	}
	let o = J(t, ["config"]);
	return o != null && q(r, ["generationConfig"], sr(e, o, r)), r;
}
function ur(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["contents"]);
	if (a != null) {
		let e = rn(a);
		Array.isArray(e) && (e = e.map((e) => Fn(e))), q(r, ["contents"], e);
	}
	let o = J(t, ["config"]);
	return o != null && q(r, ["generationConfig"], cr(e, o, r)), r;
}
function dr(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["candidates"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => On(e))), q(n, ["candidates"], e);
	}
	let a = J(e, ["modelVersion"]);
	a != null && q(n, ["modelVersion"], a);
	let o = J(e, ["promptFeedback"]);
	o != null && q(n, ["promptFeedback"], o);
	let s = J(e, ["responseId"]);
	s != null && q(n, ["responseId"], s);
	let c = J(e, ["usageMetadata"]);
	c != null && q(n, ["usageMetadata"], c);
	let l = J(e, ["modelStatus"]);
	return l != null && q(n, ["modelStatus"], l), n;
}
function fr(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["candidates"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["candidates"], e);
	}
	let a = J(e, ["createTime"]);
	a != null && q(n, ["createTime"], a);
	let o = J(e, ["modelVersion"]);
	o != null && q(n, ["modelVersion"], o);
	let s = J(e, ["promptFeedback"]);
	s != null && q(n, ["promptFeedback"], s);
	let c = J(e, ["responseId"]);
	c != null && q(n, ["responseId"], c);
	let l = J(e, ["usageMetadata"]);
	return l != null && q(n, ["usageMetadata"], l), n;
}
function pr(e, t, n) {
	let r = {}, i = J(e, ["outputGcsUri"]);
	t !== void 0 && i != null && q(t, ["parameters", "storageUri"], i);
	let a = J(e, ["negativePrompt"]);
	t !== void 0 && a != null && q(t, ["parameters", "negativePrompt"], a);
	let o = J(e, ["numberOfImages"]);
	t !== void 0 && o != null && q(t, ["parameters", "sampleCount"], o);
	let s = J(e, ["aspectRatio"]);
	t !== void 0 && s != null && q(t, ["parameters", "aspectRatio"], s);
	let c = J(e, ["guidanceScale"]);
	t !== void 0 && c != null && q(t, ["parameters", "guidanceScale"], c);
	let l = J(e, ["seed"]);
	t !== void 0 && l != null && q(t, ["parameters", "seed"], l);
	let u = J(e, ["safetyFilterLevel"]);
	t !== void 0 && u != null && q(t, ["parameters", "safetySetting"], u);
	let d = J(e, ["personGeneration"]);
	t !== void 0 && d != null && q(t, ["parameters", "personGeneration"], d);
	let f = J(e, ["includeSafetyAttributes"]);
	t !== void 0 && f != null && q(t, ["parameters", "includeSafetyAttributes"], f);
	let p = J(e, ["includeRaiReason"]);
	t !== void 0 && p != null && q(t, ["parameters", "includeRaiReason"], p);
	let m = J(e, ["language"]);
	t !== void 0 && m != null && q(t, ["parameters", "language"], m);
	let h = J(e, ["outputMimeType"]);
	t !== void 0 && h != null && q(t, [
		"parameters",
		"outputOptions",
		"mimeType"
	], h);
	let g = J(e, ["outputCompressionQuality"]);
	t !== void 0 && g != null && q(t, [
		"parameters",
		"outputOptions",
		"compressionQuality"
	], g);
	let _ = J(e, ["addWatermark"]);
	t !== void 0 && _ != null && q(t, ["parameters", "addWatermark"], _);
	let v = J(e, ["labels"]);
	t !== void 0 && v != null && q(t, ["labels"], v);
	let y = J(e, ["imageSize"]);
	t !== void 0 && y != null && q(t, ["parameters", "sampleImageSize"], y);
	let b = J(e, ["enhancePrompt"]);
	return t !== void 0 && b != null && q(t, ["parameters", "enhancePrompt"], b), r;
}
function mr(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["prompt"]);
	a != null && q(r, ["instances[0]", "prompt"], a);
	let o = J(t, ["config"]);
	return o != null && pr(o, r), r;
}
function hr(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["predictions"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => xr(e))), q(n, ["generatedImages"], e);
	}
	let a = J(e, ["positivePromptSafetyAttributes"]);
	return a != null && q(n, ["positivePromptSafetyAttributes"], $r(a)), n;
}
function gr(e, t, n) {
	let r = {}, i = J(e, ["numberOfVideos"]);
	t !== void 0 && i != null && q(t, ["parameters", "sampleCount"], i);
	let a = J(e, ["outputGcsUri"]);
	t !== void 0 && a != null && q(t, ["parameters", "storageUri"], a);
	let o = J(e, ["fps"]);
	t !== void 0 && o != null && q(t, ["parameters", "fps"], o);
	let s = J(e, ["durationSeconds"]);
	t !== void 0 && s != null && q(t, ["parameters", "durationSeconds"], s);
	let c = J(e, ["seed"]);
	t !== void 0 && c != null && q(t, ["parameters", "seed"], c);
	let l = J(e, ["aspectRatio"]);
	t !== void 0 && l != null && q(t, ["parameters", "aspectRatio"], l);
	let u = J(e, ["resolution"]);
	t !== void 0 && u != null && q(t, ["parameters", "resolution"], u);
	let d = J(e, ["personGeneration"]);
	t !== void 0 && d != null && q(t, ["parameters", "personGeneration"], d);
	let f = J(e, ["pubsubTopic"]);
	t !== void 0 && f != null && q(t, ["parameters", "pubsubTopic"], f);
	let p = J(e, ["negativePrompt"]);
	t !== void 0 && p != null && q(t, ["parameters", "negativePrompt"], p);
	let m = J(e, ["enhancePrompt"]);
	t !== void 0 && m != null && q(t, ["parameters", "enhancePrompt"], m);
	let h = J(e, ["generateAudio"]);
	t !== void 0 && h != null && q(t, ["parameters", "generateAudio"], h);
	let g = J(e, ["lastFrame"]);
	t !== void 0 && g != null && q(t, ["instances[0]", "lastFrame"], Mr(g));
	let _ = J(e, ["referenceImages"]);
	if (t !== void 0 && _ != null) {
		let e = _;
		Array.isArray(e) && (e = e.map((e) => wi(e))), q(t, ["instances[0]", "referenceImages"], e);
	}
	let v = J(e, ["mask"]);
	t !== void 0 && v != null && q(t, ["instances[0]", "mask"], Ci(v));
	let y = J(e, ["compressionQuality"]);
	t !== void 0 && y != null && q(t, ["parameters", "compressionQuality"], y);
	let b = J(e, ["labels"]);
	if (t !== void 0 && b != null && q(t, ["labels"], b), J(e, ["webhookConfig"]) !== void 0) throw Error("webhookConfig parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	let x = J(e, ["resizeMode"]);
	return t !== void 0 && x != null && q(t, ["parameters", "resizeMode"], x), r;
}
function _r(e, t) {
	let n = {}, r = J(e, ["name"]);
	r != null && q(n, ["name"], r);
	let i = J(e, ["metadata"]);
	i != null && q(n, ["metadata"], i);
	let a = J(e, ["done"]);
	a != null && q(n, ["done"], a);
	let o = J(e, ["error"]);
	o != null && q(n, ["error"], o);
	let s = J(e, ["response"]);
	return s != null && q(n, ["response"], yr(s)), n;
}
function vr(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["prompt"]);
	a != null && q(r, ["instances[0]", "prompt"], a);
	let o = J(t, ["image"]);
	o != null && q(r, ["instances[0]", "image"], Mr(o));
	let s = J(t, ["video"]);
	s != null && q(r, ["instances[0]", "video"], Ti(s));
	let c = J(t, ["source"]);
	c != null && br(c, r);
	let l = J(t, ["config"]);
	return l != null && gr(l, r), r;
}
function yr(e, t) {
	let n = {}, r = J(e, ["videos"]);
	if (r != null) {
		let e = r;
		Array.isArray(e) && (e = e.map((e) => Cr(e))), q(n, ["generatedVideos"], e);
	}
	let i = J(e, ["raiMediaFilteredCount"]);
	i != null && q(n, ["raiMediaFilteredCount"], i);
	let a = J(e, ["raiMediaFilteredReasons"]);
	return a != null && q(n, ["raiMediaFilteredReasons"], a), n;
}
function br(e, t, n) {
	let r = {}, i = J(e, ["prompt"]);
	t !== void 0 && i != null && q(t, ["instances[0]", "prompt"], i);
	let a = J(e, ["image"]);
	t !== void 0 && a != null && q(t, ["instances[0]", "image"], Mr(a));
	let o = J(e, ["video"]);
	return t !== void 0 && o != null && q(t, ["instances[0]", "video"], Ti(o)), r;
}
function xr(e, t) {
	let n = {}, r = J(e, ["_self"]);
	r != null && q(n, ["image"], jr(r));
	let i = J(e, ["raiFilteredReason"]);
	i != null && q(n, ["raiFilteredReason"], i);
	let a = J(e, ["_self"]);
	a != null && q(n, ["safetyAttributes"], $r(a));
	let o = J(e, ["prompt"]);
	return o != null && q(n, ["enhancedPrompt"], o), n;
}
function Sr(e, t) {
	let n = {}, r = J(e, ["_self"]);
	r != null && q(n, ["mask"], jr(r));
	let i = J(e, ["labels"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["labels"], e);
	}
	return n;
}
function Cr(e, t) {
	let n = {}, r = J(e, ["_self"]);
	return r != null && q(n, ["video"], Si(r)), n;
}
function wr(e, t) {
	let n = {}, r = J(e, ["modelSelectionConfig"]);
	r != null && q(n, ["modelConfig"], r);
	let i = J(e, ["responseJsonSchema"]);
	i != null && q(n, ["responseJsonSchema"], cn(i));
	let a = J(e, ["audioTranscriptionConfig"]);
	a != null && q(n, ["audioTranscriptionConfig"], a);
	let o = J(e, ["audioTimestamp"]);
	o != null && q(n, ["audioTimestamp"], o);
	let s = J(e, ["candidateCount"]);
	s != null && q(n, ["candidateCount"], s);
	let c = J(e, ["enableAffectiveDialog"]);
	c != null && q(n, ["enableAffectiveDialog"], c);
	let l = J(e, ["frequencyPenalty"]);
	l != null && q(n, ["frequencyPenalty"], l);
	let u = J(e, ["logprobs"]);
	u != null && q(n, ["logprobs"], u);
	let d = J(e, ["maxOutputTokens"]);
	d != null && q(n, ["maxOutputTokens"], d);
	let f = J(e, ["mediaResolution"]);
	f != null && q(n, ["mediaResolution"], f);
	let p = J(e, ["presencePenalty"]);
	p != null && q(n, ["presencePenalty"], p);
	let m = J(e, ["responseFormat"]);
	if (m != null) {
		let e = m;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["responseFormat"], e);
	}
	let h = J(e, ["responseLogprobs"]);
	h != null && q(n, ["responseLogprobs"], h);
	let g = J(e, ["responseMimeType"]);
	g != null && q(n, ["responseMimeType"], g);
	let _ = J(e, ["responseModalities"]);
	_ != null && q(n, ["responseModalities"], _);
	let v = J(e, ["responseSchema"]);
	v != null && q(n, ["responseSchema"], v);
	let y = J(e, ["routingConfig"]);
	y != null && q(n, ["routingConfig"], y);
	let b = J(e, ["seed"]);
	b != null && q(n, ["seed"], b);
	let x = J(e, ["speechConfig"]);
	x != null && q(n, ["speechConfig"], si(x));
	let S = J(e, ["stopSequences"]);
	S != null && q(n, ["stopSequences"], S);
	let C = J(e, ["temperature"]);
	C != null && q(n, ["temperature"], C);
	let w = J(e, ["thinkingConfig"]);
	w != null && q(n, ["thinkingConfig"], w);
	let T = J(e, ["topK"]);
	T != null && q(n, ["topK"], T);
	let E = J(e, ["topP"]);
	if (E != null && q(n, ["topP"], E), J(e, ["enableEnhancedCivicAnswers"]) !== void 0) throw Error("enableEnhancedCivicAnswers parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	let D = J(e, ["translationConfig"]);
	return D != null && q(n, ["translationConfig"], D), n;
}
function Tr(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	return i != null && q(r, ["_url", "name"], Yt(e, i)), r;
}
function Er(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	return i != null && q(r, ["_url", "name"], Yt(e, i)), r;
}
function Dr(e, t) {
	let n = {}, r = J(e, ["authConfig"]);
	r != null && q(n, ["authConfig"], Dn(r));
	let i = J(e, ["enableWidget"]);
	if (i != null && q(n, ["enableWidget"], i), J(e, ["groundingTypes"]) !== void 0) throw Error("groundingTypes parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	return n;
}
function Or(e, t) {
	let n = {};
	if (J(e, ["blockingConfidence"]) !== void 0) throw Error("blockingConfidence parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["excludeDomains"]) !== void 0) throw Error("excludeDomains parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let r = J(e, ["searchTypes"]);
	r != null && q(n, ["searchTypes"], r);
	let i = J(e, ["timeRangeFilter"]);
	return i != null && q(n, ["timeRangeFilter"], i), n;
}
function kr(e, t) {
	let n = {}, r = J(e, ["aspectRatio"]);
	r != null && q(n, ["aspectRatio"], r);
	let i = J(e, ["imageSize"]);
	if (i != null && q(n, ["imageSize"], i), J(e, ["personGeneration"]) !== void 0) throw Error("personGeneration parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["outputMimeType"]) !== void 0) throw Error("outputMimeType parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["outputCompressionQuality"]) !== void 0) throw Error("outputCompressionQuality parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["imageOutputOptions"]) !== void 0) throw Error("imageOutputOptions parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["prominentPeople"]) !== void 0) throw Error("prominentPeople parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	return n;
}
function Ar(e, t) {
	let n = {}, r = J(e, ["aspectRatio"]);
	r != null && q(n, ["aspectRatio"], r);
	let i = J(e, ["imageSize"]);
	i != null && q(n, ["imageSize"], i);
	let a = J(e, ["personGeneration"]);
	a != null && q(n, ["personGeneration"], a);
	let o = J(e, ["outputMimeType"]);
	o != null && q(n, ["imageOutputOptions", "mimeType"], o);
	let s = J(e, ["outputCompressionQuality"]);
	s != null && q(n, ["imageOutputOptions", "compressionQuality"], s);
	let c = J(e, ["imageOutputOptions"]);
	c != null && q(n, ["imageOutputOptions"], c);
	let l = J(e, ["prominentPeople"]);
	return l != null && q(n, ["prominentPeople"], l), n;
}
function jr(e, t) {
	let n = {}, r = J(e, ["gcsUri"]);
	r != null && q(n, ["gcsUri"], r);
	let i = J(e, ["bytesBase64Encoded"]);
	i != null && q(n, ["imageBytes"], mn(i));
	let a = J(e, ["mimeType"]);
	return a != null && q(n, ["mimeType"], a), n;
}
function Mr(e, t) {
	let n = {}, r = J(e, ["gcsUri"]);
	r != null && q(n, ["gcsUri"], r);
	let i = J(e, ["imageBytes"]);
	i != null && q(n, ["bytesBase64Encoded"], mn(i));
	let a = J(e, ["mimeType"]);
	return a != null && q(n, ["mimeType"], a), n;
}
function Nr(e, t, n, r) {
	let i = {}, a = J(t, ["pageSize"]);
	n !== void 0 && a != null && q(n, ["_query", "pageSize"], a);
	let o = J(t, ["pageToken"]);
	n !== void 0 && o != null && q(n, ["_query", "pageToken"], o);
	let s = J(t, ["filter"]);
	n !== void 0 && s != null && q(n, ["_query", "filter"], s);
	let c = J(t, ["queryBase"]);
	return n !== void 0 && c != null && q(n, ["_url", "models_url"], hn(e, c)), i;
}
function Pr(e, t, n, r) {
	let i = {}, a = J(t, ["pageSize"]);
	n !== void 0 && a != null && q(n, ["_query", "pageSize"], a);
	let o = J(t, ["pageToken"]);
	n !== void 0 && o != null && q(n, ["_query", "pageToken"], o);
	let s = J(t, ["filter"]);
	n !== void 0 && s != null && q(n, ["_query", "filter"], s);
	let c = J(t, ["queryBase"]);
	return n !== void 0 && c != null && q(n, ["_url", "models_url"], hn(e, c)), i;
}
function Fr(e, t, n) {
	let r = {}, i = J(t, ["config"]);
	return i != null && Nr(e, i, r), r;
}
function Ir(e, t, n) {
	let r = {}, i = J(t, ["config"]);
	return i != null && Pr(e, i, r), r;
}
function Lr(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["nextPageToken"]);
	i != null && q(n, ["nextPageToken"], i);
	let a = J(e, ["_self"]);
	if (a != null) {
		let e = gn(a);
		Array.isArray(e) && (e = e.map((e) => Vr(e))), q(n, ["models"], e);
	}
	return n;
}
function Rr(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["nextPageToken"]);
	i != null && q(n, ["nextPageToken"], i);
	let a = J(e, ["_self"]);
	if (a != null) {
		let e = gn(a);
		Array.isArray(e) && (e = e.map((e) => Hr(e))), q(n, ["models"], e);
	}
	return n;
}
function zr(e, t) {
	let n = {}, r = J(e, ["maskMode"]);
	r != null && q(n, ["maskMode"], r);
	let i = J(e, ["segmentationClasses"]);
	i != null && q(n, ["maskClasses"], i);
	let a = J(e, ["maskDilation"]);
	return a != null && q(n, ["dilation"], a), n;
}
function Br(e, t) {
	let n = {};
	if (J(e, ["name"]) !== void 0) throw Error("name parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	if (J(e, ["streamableHttpTransport"]) !== void 0) throw Error("streamableHttpTransport parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	return n;
}
function Vr(e, t) {
	let n = {}, r = J(e, ["name"]);
	r != null && q(n, ["name"], r);
	let i = J(e, ["displayName"]);
	i != null && q(n, ["displayName"], i);
	let a = J(e, ["description"]);
	a != null && q(n, ["description"], a);
	let o = J(e, ["version"]);
	o != null && q(n, ["version"], o);
	let s = J(e, ["_self"]);
	s != null && q(n, ["tunedModelInfo"], fi(s));
	let c = J(e, ["inputTokenLimit"]);
	c != null && q(n, ["inputTokenLimit"], c);
	let l = J(e, ["outputTokenLimit"]);
	l != null && q(n, ["outputTokenLimit"], l);
	let u = J(e, ["supportedGenerationMethods"]);
	u != null && q(n, ["supportedActions"], u);
	let d = J(e, ["temperature"]);
	d != null && q(n, ["temperature"], d);
	let f = J(e, ["maxTemperature"]);
	f != null && q(n, ["maxTemperature"], f);
	let p = J(e, ["topP"]);
	p != null && q(n, ["topP"], p);
	let m = J(e, ["topK"]);
	m != null && q(n, ["topK"], m);
	let h = J(e, ["thinking"]);
	return h != null && q(n, ["thinking"], h), n;
}
function Hr(e, t) {
	let n = {}, r = J(e, ["name"]);
	r != null && q(n, ["name"], r);
	let i = J(e, ["displayName"]);
	i != null && q(n, ["displayName"], i);
	let a = J(e, ["description"]);
	a != null && q(n, ["description"], a);
	let o = J(e, ["versionId"]);
	o != null && q(n, ["version"], o);
	let s = J(e, ["deployedModels"]);
	if (s != null) {
		let e = s;
		Array.isArray(e) && (e = e.map((e) => nr(e))), q(n, ["endpoints"], e);
	}
	let c = J(e, ["labels"]);
	c != null && q(n, ["labels"], c);
	let l = J(e, ["_self"]);
	l != null && q(n, ["tunedModelInfo"], pi(l));
	let u = J(e, ["defaultCheckpointId"]);
	u != null && q(n, ["defaultCheckpointId"], u);
	let d = J(e, ["checkpoints"]);
	if (d != null) {
		let e = d;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["checkpoints"], e);
	}
	return n;
}
function Ur(e, t) {
	let n = {}, r = J(e, ["speakerVoiceConfigs"]);
	if (r != null) {
		let e = r;
		Array.isArray(e) && (e = e.map((e) => oi(e))), q(n, ["speakerVoiceConfigs"], e);
	}
	return n;
}
function Wr(e, t) {
	let n = {}, r = J(e, ["mediaResolution"]);
	r != null && q(n, ["mediaResolution"], r);
	let i = J(e, ["toolCall"]);
	i != null && q(n, ["toolCall"], i);
	let a = J(e, ["toolResponse"]);
	a != null && q(n, ["toolResponse"], a);
	let o = J(e, ["audioTranscription"]);
	o != null && q(n, ["audioTranscription"], o);
	let s = J(e, ["codeExecutionResult"]);
	s != null && q(n, ["codeExecutionResult"], s);
	let c = J(e, ["executableCode"]);
	c != null && q(n, ["executableCode"], c);
	let l = J(e, ["fileData"]);
	l != null && q(n, ["fileData"], l);
	let u = J(e, ["functionCall"]);
	u != null && q(n, ["functionCall"], rr(u));
	let d = J(e, ["functionResponse"]);
	d != null && q(n, ["functionResponse"], d);
	let f = J(e, ["inlineData"]);
	f != null && q(n, ["inlineData"], f);
	let p = J(e, ["text"]);
	p != null && q(n, ["text"], p);
	let m = J(e, ["thought"]);
	m != null && q(n, ["thought"], m);
	let h = J(e, ["thoughtSignature"]);
	h != null && q(n, ["thoughtSignature"], h);
	let g = J(e, ["videoMetadata"]);
	g != null && q(n, ["videoMetadata"], g);
	let _ = J(e, ["partMetadata"]);
	_ != null && q(n, ["partMetadata"], _);
	let v = J(e, ["mediaProcessing"]);
	v != null && q(n, ["mediaProcessing"], v);
	let y = J(e, ["speechMetadata"]);
	return y != null && q(n, ["speechMetadata"], y), n;
}
function Gr(e, t) {
	let n = {}, r = J(e, ["mediaResolution"]);
	if (r != null && q(n, ["mediaResolution"], r), J(e, ["toolCall"]) !== void 0) throw Error("toolCall parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	if (J(e, ["toolResponse"]) !== void 0) throw Error("toolResponse parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	let i = J(e, ["audioTranscription"]);
	i != null && q(n, ["audioTranscription"], i);
	let a = J(e, ["codeExecutionResult"]);
	a != null && q(n, ["codeExecutionResult"], a);
	let o = J(e, ["executableCode"]);
	o != null && q(n, ["executableCode"], o);
	let s = J(e, ["fileData"]);
	s != null && q(n, ["fileData"], s);
	let c = J(e, ["functionCall"]);
	c != null && q(n, ["functionCall"], c);
	let l = J(e, ["functionResponse"]);
	l != null && q(n, ["functionResponse"], or(l));
	let u = J(e, ["inlineData"]);
	u != null && q(n, ["inlineData"], u);
	let d = J(e, ["text"]);
	d != null && q(n, ["text"], d);
	let f = J(e, ["thought"]);
	f != null && q(n, ["thought"], f);
	let p = J(e, ["thoughtSignature"]);
	p != null && q(n, ["thoughtSignature"], p);
	let m = J(e, ["videoMetadata"]);
	if (m != null && q(n, ["videoMetadata"], m), J(e, ["partMetadata"]) !== void 0) throw Error("partMetadata parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	let h = J(e, ["mediaProcessing"]);
	h != null && q(n, ["mediaProcessing"], h);
	let g = J(e, ["speechMetadata"]);
	return g != null && q(n, ["speechMetadata"], g), n;
}
function Kr(e, t) {
	let n = {}, r = J(e, ["productImage"]);
	return r != null && q(n, ["image"], Mr(r)), n;
}
function qr(e, t, n) {
	let r = {}, i = J(e, ["numberOfImages"]);
	t !== void 0 && i != null && q(t, ["parameters", "sampleCount"], i);
	let a = J(e, ["baseSteps"]);
	t !== void 0 && a != null && q(t, ["parameters", "baseSteps"], a);
	let o = J(e, ["outputGcsUri"]);
	t !== void 0 && o != null && q(t, ["parameters", "storageUri"], o);
	let s = J(e, ["seed"]);
	t !== void 0 && s != null && q(t, ["parameters", "seed"], s);
	let c = J(e, ["safetyFilterLevel"]);
	t !== void 0 && c != null && q(t, ["parameters", "safetySetting"], c);
	let l = J(e, ["personGeneration"]);
	t !== void 0 && l != null && q(t, ["parameters", "personGeneration"], l);
	let u = J(e, ["addWatermark"]);
	t !== void 0 && u != null && q(t, ["parameters", "addWatermark"], u);
	let d = J(e, ["outputMimeType"]);
	t !== void 0 && d != null && q(t, [
		"parameters",
		"outputOptions",
		"mimeType"
	], d);
	let f = J(e, ["outputCompressionQuality"]);
	t !== void 0 && f != null && q(t, [
		"parameters",
		"outputOptions",
		"compressionQuality"
	], f);
	let p = J(e, ["enhancePrompt"]);
	t !== void 0 && p != null && q(t, ["parameters", "enhancePrompt"], p);
	let m = J(e, ["labels"]);
	return t !== void 0 && m != null && q(t, ["labels"], m), r;
}
function Jr(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["source"]);
	a != null && Xr(a, r);
	let o = J(t, ["config"]);
	return o != null && qr(o, r), r;
}
function Yr(e, t) {
	let n = {}, r = J(e, ["predictions"]);
	if (r != null) {
		let e = r;
		Array.isArray(e) && (e = e.map((e) => xr(e))), q(n, ["generatedImages"], e);
	}
	return n;
}
function Xr(e, t, n) {
	let r = {}, i = J(e, ["prompt"]);
	t !== void 0 && i != null && q(t, ["instances[0]", "prompt"], i);
	let a = J(e, ["personImage"]);
	t !== void 0 && a != null && q(t, [
		"instances[0]",
		"personImage",
		"image"
	], Mr(a));
	let o = J(e, ["productImages"]);
	if (t !== void 0 && o != null) {
		let e = o;
		Array.isArray(e) && (e = e.map((e) => Kr(e))), q(t, ["instances[0]", "productImages"], e);
	}
	return r;
}
function Zr(e, t) {
	let n = {}, r = J(e, ["referenceImage"]);
	r != null && q(n, ["referenceImage"], Mr(r));
	let i = J(e, ["referenceId"]);
	i != null && q(n, ["referenceId"], i);
	let a = J(e, ["referenceType"]);
	a != null && q(n, ["referenceType"], a);
	let o = J(e, ["maskImageConfig"]);
	o != null && q(n, ["maskImageConfig"], zr(o));
	let s = J(e, ["controlImageConfig"]);
	s != null && q(n, ["controlImageConfig"], In(s));
	let c = J(e, ["styleImageConfig"]);
	c != null && q(n, ["styleImageConfig"], c);
	let l = J(e, ["subjectImageConfig"]);
	return l != null && q(n, ["subjectImageConfig"], l), n;
}
function Qr(e, t) {
	let n = {}, r = J(e, ["mimeType"]);
	r != null && q(n, ["mimeType"], r);
	let i = J(e, ["voiceSampleAudio"]);
	if (i != null && q(n, ["voiceSampleAudio"], i), J(e, ["consentAudio"]) !== void 0) throw Error("consentAudio parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	if (J(e, ["voiceConsentSignature"]) !== void 0) throw Error("voiceConsentSignature parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	return n;
}
function $r(e, t) {
	let n = {}, r = J(e, ["safetyAttributes", "categories"]);
	r != null && q(n, ["categories"], r);
	let i = J(e, ["safetyAttributes", "scores"]);
	i != null && q(n, ["scores"], i);
	let a = J(e, ["contentType"]);
	return a != null && q(n, ["contentType"], a), n;
}
function ei(e, t) {
	let n = {}, r = J(e, ["category"]);
	if (r != null && q(n, ["category"], r), J(e, ["method"]) !== void 0) throw Error("method parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let i = J(e, ["threshold"]);
	return i != null && q(n, ["threshold"], i), n;
}
function ti(e, t) {
	let n = {}, r = J(e, ["image"]);
	return r != null && q(n, ["image"], Mr(r)), n;
}
function ni(e, t, n) {
	let r = {}, i = J(e, ["mode"]);
	t !== void 0 && i != null && q(t, ["parameters", "mode"], i);
	let a = J(e, ["maxPredictions"]);
	t !== void 0 && a != null && q(t, ["parameters", "maxPredictions"], a);
	let o = J(e, ["confidenceThreshold"]);
	t !== void 0 && o != null && q(t, ["parameters", "confidenceThreshold"], o);
	let s = J(e, ["maskDilation"]);
	t !== void 0 && s != null && q(t, ["parameters", "maskDilation"], s);
	let c = J(e, ["binaryColorThreshold"]);
	t !== void 0 && c != null && q(t, ["parameters", "binaryColorThreshold"], c);
	let l = J(e, ["labels"]);
	return t !== void 0 && l != null && q(t, ["labels"], l), r;
}
function ri(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["source"]);
	a != null && ai(a, r);
	let o = J(t, ["config"]);
	return o != null && ni(o, r), r;
}
function ii(e, t) {
	let n = {}, r = J(e, ["predictions"]);
	if (r != null) {
		let e = r;
		Array.isArray(e) && (e = e.map((e) => Sr(e))), q(n, ["generatedMasks"], e);
	}
	return n;
}
function ai(e, t, n) {
	let r = {}, i = J(e, ["prompt"]);
	t !== void 0 && i != null && q(t, ["instances[0]", "prompt"], i);
	let a = J(e, ["image"]);
	t !== void 0 && a != null && q(t, ["instances[0]", "image"], Mr(a));
	let o = J(e, ["scribbleImage"]);
	return t !== void 0 && o != null && q(t, ["instances[0]", "scribble"], ti(o)), r;
}
function oi(e, t) {
	let n = {}, r = J(e, ["speaker"]);
	r != null && q(n, ["speaker"], r);
	let i = J(e, ["voiceConfig"]);
	return i != null && q(n, ["voiceConfig"], Ei(i)), n;
}
function si(e, t) {
	let n = {}, r = J(e, ["voiceConfig"]);
	r != null && q(n, ["voiceConfig"], Ei(r));
	let i = J(e, ["languageCode"]);
	i != null && q(n, ["languageCode"], i);
	let a = J(e, ["multiSpeakerVoiceConfig"]);
	return a != null && q(n, ["multiSpeakerVoiceConfig"], Ur(a)), n;
}
function ci(e, t) {
	let n = {}, r = J(e, ["functionCallingConfig"]);
	r != null && q(n, ["functionCallingConfig"], ir(r));
	let i = J(e, ["retrievalConfig"]);
	i != null && q(n, ["retrievalConfig"], i);
	let a = J(e, ["includeServerSideToolInvocations"]);
	return a != null && q(n, ["includeServerSideToolInvocations"], a), n;
}
function li(e, t) {
	let n = {}, r = J(e, ["functionCallingConfig"]);
	r != null && q(n, ["functionCallingConfig"], r);
	let i = J(e, ["retrievalConfig"]);
	if (i != null && q(n, ["retrievalConfig"], i), J(e, ["includeServerSideToolInvocations"]) !== void 0) throw Error("includeServerSideToolInvocations parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	return n;
}
function ui(e, t) {
	let n = {};
	if (J(e, ["retrieval"]) !== void 0) throw Error("retrieval parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let r = J(e, ["googleMaps"]);
	r != null && q(n, ["googleMaps"], Dr(r));
	let i = J(e, ["mcpServers"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["mcpServers"], e);
	}
	let a = J(e, ["codeExecution"]);
	a != null && q(n, ["codeExecution"], a);
	let o = J(e, ["computerUse"]);
	if (o != null && q(n, ["computerUse"], o), J(e, ["enterpriseWebSearch"]) !== void 0) throw Error("enterpriseWebSearch parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	if (J(e, ["exaAiSearch"]) !== void 0) throw Error("exaAiSearch parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let s = J(e, ["functionDeclarations"]);
	if (s != null) {
		let e = s;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["functionDeclarations"], e);
	}
	let c = J(e, ["googleSearch"]);
	c != null && q(n, ["googleSearch"], Or(c));
	let l = J(e, ["googleSearchRetrieval"]);
	if (l != null && q(n, ["googleSearchRetrieval"], l), J(e, ["parallelAiSearch"]) !== void 0) throw Error("parallelAiSearch parameter is only supported in Gemini Enterprise Agent Platform mode, not in Gemini Developer API mode.");
	let u = J(e, ["urlContext"]);
	u != null && q(n, ["urlContext"], u);
	let d = J(e, ["fileSearch"]);
	return d != null && q(n, ["fileSearch"], d), n;
}
function di(e, t) {
	let n = {}, r = J(e, ["retrieval"]);
	r != null && q(n, ["retrieval"], r);
	let i = J(e, ["googleMaps"]);
	i != null && q(n, ["googleMaps"], i);
	let a = J(e, ["mcpServers"]);
	if (a != null) {
		let e = a;
		Array.isArray(e) && (e = e.map((e) => Br(e))), q(n, ["mcpServers"], e);
	}
	let o = J(e, ["codeExecution"]);
	o != null && q(n, ["codeExecution"], o);
	let s = J(e, ["computerUse"]);
	s != null && q(n, ["computerUse"], s);
	let c = J(e, ["enterpriseWebSearch"]);
	c != null && q(n, ["enterpriseWebSearch"], c);
	let l = J(e, ["exaAiSearch"]);
	l != null && q(n, ["exaAiSearch"], l);
	let u = J(e, ["functionDeclarations"]);
	if (u != null) {
		let e = u;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["functionDeclarations"], e);
	}
	let d = J(e, ["googleSearch"]);
	d != null && q(n, ["googleSearch"], d);
	let f = J(e, ["googleSearchRetrieval"]);
	f != null && q(n, ["googleSearchRetrieval"], f);
	let p = J(e, ["parallelAiSearch"]);
	p != null && q(n, ["parallelAiSearch"], p);
	let m = J(e, ["urlContext"]);
	if (m != null && q(n, ["urlContext"], m), J(e, ["fileSearch"]) !== void 0) throw Error("fileSearch parameter is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
	return n;
}
function fi(e, t) {
	let n = {}, r = J(e, ["baseModel"]);
	r != null && q(n, ["baseModel"], r);
	let i = J(e, ["createTime"]);
	i != null && q(n, ["createTime"], i);
	let a = J(e, ["updateTime"]);
	return a != null && q(n, ["updateTime"], a), n;
}
function pi(e, t) {
	let n = {}, r = J(e, ["labels", "google-vertex-llm-tuning-base-model-id"]);
	r != null && q(n, ["baseModel"], r);
	let i = J(e, ["createTime"]);
	i != null && q(n, ["createTime"], i);
	let a = J(e, ["updateTime"]);
	return a != null && q(n, ["updateTime"], a), n;
}
function mi(e, t, n) {
	let r = {}, i = J(e, ["displayName"]);
	t !== void 0 && i != null && q(t, ["displayName"], i);
	let a = J(e, ["description"]);
	t !== void 0 && a != null && q(t, ["description"], a);
	let o = J(e, ["defaultCheckpointId"]);
	return t !== void 0 && o != null && q(t, ["defaultCheckpointId"], o), r;
}
function hi(e, t, n) {
	let r = {}, i = J(e, ["displayName"]);
	t !== void 0 && i != null && q(t, ["displayName"], i);
	let a = J(e, ["description"]);
	t !== void 0 && a != null && q(t, ["description"], a);
	let o = J(e, ["defaultCheckpointId"]);
	return t !== void 0 && o != null && q(t, ["defaultCheckpointId"], o), r;
}
function gi(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "name"], Yt(e, i));
	let a = J(t, ["config"]);
	return a != null && mi(a, r), r;
}
function _i(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["config"]);
	return a != null && hi(a, r), r;
}
function vi(e, t, n) {
	let r = {}, i = J(e, ["outputGcsUri"]);
	t !== void 0 && i != null && q(t, ["parameters", "storageUri"], i);
	let a = J(e, ["safetyFilterLevel"]);
	t !== void 0 && a != null && q(t, ["parameters", "safetySetting"], a);
	let o = J(e, ["personGeneration"]);
	t !== void 0 && o != null && q(t, ["parameters", "personGeneration"], o);
	let s = J(e, ["includeRaiReason"]);
	t !== void 0 && s != null && q(t, ["parameters", "includeRaiReason"], s);
	let c = J(e, ["outputMimeType"]);
	t !== void 0 && c != null && q(t, [
		"parameters",
		"outputOptions",
		"mimeType"
	], c);
	let l = J(e, ["outputCompressionQuality"]);
	t !== void 0 && l != null && q(t, [
		"parameters",
		"outputOptions",
		"compressionQuality"
	], l);
	let u = J(e, ["enhanceInputImage"]);
	t !== void 0 && u != null && q(t, [
		"parameters",
		"upscaleConfig",
		"enhanceInputImage"
	], u);
	let d = J(e, ["imagePreservationFactor"]);
	t !== void 0 && d != null && q(t, [
		"parameters",
		"upscaleConfig",
		"imagePreservationFactor"
	], d);
	let f = J(e, ["labels"]);
	t !== void 0 && f != null && q(t, ["labels"], f);
	let p = J(e, ["numberOfImages"]);
	t !== void 0 && p != null && q(t, ["parameters", "sampleCount"], p);
	let m = J(e, ["mode"]);
	return t !== void 0 && m != null && q(t, ["parameters", "mode"], m), r;
}
function yi(e, t, n) {
	let r = {}, i = J(t, ["model"]);
	i != null && q(r, ["_url", "model"], Yt(e, i));
	let a = J(t, ["image"]);
	a != null && q(r, ["instances[0]", "image"], Mr(a));
	let o = J(t, ["upscaleFactor"]);
	o != null && q(r, [
		"parameters",
		"upscaleConfig",
		"upscaleFactor"
	], o);
	let s = J(t, ["config"]);
	return s != null && vi(s, r), r;
}
function bi(e, t) {
	let n = {}, r = J(e, ["sdkHttpResponse"]);
	r != null && q(n, ["sdkHttpResponse"], r);
	let i = J(e, ["predictions"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => xr(e))), q(n, ["generatedImages"], e);
	}
	return n;
}
function xi(e, t) {
	let n = {}, r = J(e, ["candidatesTokenCount"]);
	r != null && q(n, ["responseTokenCount"], r);
	let i = J(e, ["candidatesTokensDetails"]);
	if (i != null) {
		let e = i;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["responseTokensDetails"], e);
	}
	let a = J(e, ["cacheTokensDetails"]);
	if (a != null) {
		let e = a;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["cacheTokensDetails"], e);
	}
	let o = J(e, ["cachedContentTokenCount"]);
	o != null && q(n, ["cachedContentTokenCount"], o);
	let s = J(e, ["promptTokenCount"]);
	s != null && q(n, ["promptTokenCount"], s);
	let c = J(e, ["promptTokensDetails"]);
	if (c != null) {
		let e = c;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["promptTokensDetails"], e);
	}
	let l = J(e, ["thoughtsTokenCount"]);
	l != null && q(n, ["thoughtsTokenCount"], l);
	let u = J(e, ["toolUsePromptTokenCount"]);
	u != null && q(n, ["toolUsePromptTokenCount"], u);
	let d = J(e, ["toolUsePromptTokensDetails"]);
	if (d != null) {
		let e = d;
		Array.isArray(e) && (e = e.map((e) => e)), q(n, ["toolUsePromptTokensDetails"], e);
	}
	let f = J(e, ["totalTokenCount"]);
	f != null && q(n, ["totalTokenCount"], f);
	let p = J(e, ["trafficType"]);
	return p != null && q(n, ["trafficType"], p), n;
}
function Si(e, t) {
	let n = {}, r = J(e, ["gcsUri"]);
	r != null && q(n, ["uri"], r);
	let i = J(e, ["bytesBase64Encoded"]);
	i != null && q(n, ["videoBytes"], mn(i));
	let a = J(e, ["mimeType"]);
	return a != null && q(n, ["mimeType"], a), n;
}
function Ci(e, t) {
	let n = {}, r = J(e, ["image"]);
	r != null && q(n, ["_self"], Mr(r));
	let i = J(e, ["maskMode"]);
	return i != null && q(n, ["maskMode"], i), n;
}
function wi(e, t) {
	let n = {}, r = J(e, ["image"]);
	r != null && q(n, ["image"], Mr(r));
	let i = J(e, ["referenceType"]);
	return i != null && q(n, ["referenceType"], i), n;
}
function Ti(e, t) {
	let n = {}, r = J(e, ["uri"]);
	r != null && q(n, ["gcsUri"], r);
	let i = J(e, ["videoBytes"]);
	i != null && q(n, ["bytesBase64Encoded"], mn(i));
	let a = J(e, ["mimeType"]);
	return a != null && q(n, ["mimeType"], a), n;
}
function Ei(e, t) {
	let n = {}, r = J(e, ["replicatedVoiceConfig"]);
	r != null && q(n, ["replicatedVoiceConfig"], Qr(r));
	let i = J(e, ["prebuiltVoiceConfig"]);
	i != null && q(n, ["prebuiltVoiceConfig"], i);
	let a = J(e, ["voice"]);
	return a != null && q(n, ["voice"], a), n;
}
var Di = "x-goog-api-client", Oi = "mcp_used/unknown", ki = !1;
function Ai(e) {
	for (let t of e) if (Mi(t) || typeof t == "object" && "inputSchema" in t) return !0;
	return ki;
}
function ji(e) {
	e[Di] = ((e[Di] ?? "") + ` ${Oi}`).trimStart();
}
function Mi(e) {
	return typeof e == "object" && !!e && e instanceof Pi;
}
function Ni(e) {
	return wn(this, arguments, function* (e, t = 100) {
		let n, r = 0;
		for (; r < t;) {
			let t = yield Z(e.listTools({ cursor: n }));
			for (let e of t.tools) yield yield Z(e), r++;
			if (!t.nextCursor) break;
			n = t.nextCursor;
		}
	});
}
var Pi = class e {
	constructor(e = [], t) {
		this.mcpTools = [], this.functionNameToMcpClient = {}, this.mcpClients = e, this.config = t;
	}
	static create(t, n) {
		return new e(t, n);
	}
	async initialize() {
		var e, t, n, r;
		if (this.mcpTools.length > 0) return;
		let i = {}, a = [];
		for (let l of this.mcpClients) try {
			for (var o = !0, s = (t = void 0, Tn(Ni(l))), c; c = await s.next(), e = c.done, !e; o = !0) {
				r = c.value, o = !1;
				let e = r;
				a.push(e);
				let t = e.name;
				if (i[t]) throw Error(`Duplicate function name ${t} found in MCP tools. Please ensure function names are unique.`);
				i[t] = l;
			}
		} catch (e) {
			t = { error: e };
		} finally {
			try {
				!o && !e && (n = s.return) && await n.call(s);
			} finally {
				if (t) throw t.error;
			}
		}
		this.mcpTools = a, this.functionNameToMcpClient = i;
	}
	async tool() {
		return await this.initialize(), yn(this.mcpTools, this.config);
	}
	async callTool(e) {
		await this.initialize();
		let t = [];
		for (let n of e) if (n.name in this.functionNameToMcpClient) {
			let e = this.functionNameToMcpClient[n.name], r;
			this.config.timeout && (r = { timeout: this.config.timeout });
			let i = await e.callTool({
				name: n.name,
				arguments: n.args
			}, void 0, r);
			t.push({ functionResponse: {
				name: n.name,
				response: i.isError ? { error: i } : i
			} });
		}
		return t;
	}
}, Fi = 10;
function Ii(e) {
	if (e?.automaticFunctionCalling?.disable) return !0;
	let t = !1;
	for (let n of e?.tools ?? []) if (Li(n)) {
		t = !0;
		break;
	}
	if (!t) return !0;
	let n = e?.automaticFunctionCalling?.maximumRemoteCalls;
	return n && (n < 0 || !Number.isInteger(n)) || n == 0 ? (console.warn("Invalid maximumRemoteCalls value provided for automatic function calling. Disabled automatic function calling. Please provide a valid integer value greater than 0. maximumRemoteCalls provided:", n), !0) : !1;
}
function Li(e) {
	return "callTool" in e && typeof e.callTool == "function";
}
function Ri(e) {
	return (e.config?.tools)?.some((e) => Li(e)) ?? !1;
}
function zi(e) {
	let t = [];
	return e?.config?.tools && e.config.tools.forEach((e, n) => {
		if (Li(e)) return;
		let r = e;
		r.functionDeclarations && r.functionDeclarations.length > 0 && t.push(n);
	}), t;
}
function Bi(e) {
	return !e?.automaticFunctionCalling?.ignoreCallHistory;
}
function Vi(e, t = !0) {
	return !e || e.automaticContinuation === void 0 || e.automaticContinuation === null ? t : !!e.automaticContinuation;
}
function Hi(e) {
	return e === void 0 || e === je.CONTINUATION;
}
function Ui(e, t, n, r = !1) {
	return e && !r && !!t && Hi(n);
}
var Wi = 3;
function Gi(e, t, n) {
	let r = e.candidates?.[0];
	r?.finishReason !== void 0 && Ui(t, n, r.finishReason) && (r.finishReason = void 0);
}
function Ki(e, t) {
	return !!t?.abortSignal?.aborted || e instanceof Error && e.name === "AbortError";
}
var qi = class {
	constructor(e) {
		this.config = e, this.reconnectsWithoutProgress = 0, this.hop = Ji(void 0), this.enableContinuation = Vi(e, !0);
	}
	startHop() {
		return this.hop = Ji(this.resumeToken), Xi(this.config, this.resumeToken);
	}
	observe(e) {
		let t = this.hop;
		if (t.receivedAnyChunk = !0, e.promptFeedback !== void 0 && e.promptFeedback !== null && (t.hasPromptFeedback = !0), e.usageMetadata) {
			if (this.accumulatedUsageAcrossHops) {
				let n = ia(this.accumulatedUsageAcrossHops, e.usageMetadata);
				e = Object.assign(new Lt(), e, { usageMetadata: n }), t.usage = n;
			} else ra(e.usageMetadata), t.usage = e.usageMetadata;
		}
		let n = e.candidates?.[0];
		return n && (n.content?.parts && n.content.parts.length > 0 && (t.hasYieldedContent = !0), n.finishReason !== void 0 && (t.finishReason = n.finishReason), n.continuationToken ? t.token = n.continuationToken : n.finishReason !== void 0 && !Hi(n.finishReason) && (t.token = void 0), Gi(e, this.enableContinuation, t.token)), e;
	}
	endHop(e) {
		let t = this.hop;
		if (t.usage && (this.accumulatedUsageAcrossHops = t.usage), e && (Ki(e.error, this.config) || e.error instanceof En && !t.receivedAnyChunk)) throw e.error;
		let n = t.hasYieldedContent || !!t.token && t.token !== t.startToken;
		if (e ? this.lastError = e : n && (this.lastError = void 0), [this.resumeToken, this.reconnectsWithoutProgress] = this.nextResumeToken(), Ui(this.enableContinuation, this.resumeToken, t.finishReason, t.hasPromptFeedback)) return !0;
		if (e) throw e.error;
		if (t.finishReason === void 0 && !t.hasPromptFeedback && this.lastError) throw this.lastError.error;
		return !1;
	}
	nextResumeToken() {
		let e = this.hop, t = this.reconnectsWithoutProgress;
		return e.finishReason !== void 0 || e.hasPromptFeedback ? e.finishReason === je.CONTINUATION && !e.hasPromptFeedback && e.token && e.token !== e.startToken ? [e.token, 0] : [void 0, 0] : e.token && e.token !== e.startToken ? [e.token, 0] : e.hasYieldedContent || t >= Wi ? [void 0, t] : [e.startToken, t + 1];
	}
};
function Ji(e) {
	return {
		startToken: e,
		hasPromptFeedback: !1,
		hasYieldedContent: !1,
		receivedAnyChunk: !1
	};
}
function Yi(e) {
	let t = e?.candidates?.[0];
	if (t?.continuationToken && Hi(t.finishReason)) return t.continuationToken;
}
function Xi(e, t, n = !1) {
	let r = e?.automaticContinuation !== void 0 && e?.automaticContinuation !== null, i = n && r;
	if (!t && !i) return e;
	if (!e) return t ? { continuationToken: t } : void 0;
	let a = Object.assign({}, e);
	return t && (a.continuationToken = t), i && delete a.automaticContinuation, a;
}
function Zi(e, t) {
	let n = /* @__PURE__ */ new Map(), r = [];
	for (let i of [...e, ...t]) {
		let e = i.modality;
		n.has(e) || (n.set(e, 0), r.push(e)), n.set(e, (n.get(e) ?? 0) + (i.tokenCount ?? 0));
	}
	return r.map((e) => ({
		modality: e,
		tokenCount: n.get(e) ?? 0
	}));
}
function Qi(e, t) {
	let n = /* @__PURE__ */ new Map(), r = [];
	for (let i of [...e, ...t]) {
		let e = i.category;
		n.has(e) || r.push(e), n.set(e, i);
	}
	return r.map((e) => n.get(e));
}
function $i(e) {
	if (typeof e != "object" || !e || Array.isArray(e) || e instanceof Pt) return !1;
	let t = Object.getPrototypeOf(e);
	return t === null || t === Object.prototype || e instanceof Lt || e instanceof Ft || e instanceof It;
}
function ea(e, t) {
	return e.endsWith("TokensDetails") ? !0 : t.length > 0 && typeof t[0] == "object" && t[0] !== null && "modality" in t[0];
}
function ta(e, t) {
	if (e.length === 0) return t;
	if (t.length === 0) return e.map((e) => oa(e, {}, !0, !1));
	let n = [], r = Math.min(e.length, t.length);
	for (let i = 0; i < r; i++) n.push(oa(e[i], t[i], !0, !1));
	return e.length > r && n.push(...e.slice(r)), t.length > r && n.push(...t.slice(r)), n;
}
function na(e) {
	if (e) return e._initialPromptTokenCount ?? e.promptTokenCount;
}
function ra(e, t) {
	let n = t ?? na(e);
	return n !== void 0 && Object.defineProperty(e, "_initialPromptTokenCount", {
		value: n,
		enumerable: !1,
		configurable: !0,
		writable: !0
	}), !(e instanceof It) && !Object.prototype.hasOwnProperty.call(e, "initialPromptTokenCount") && Object.defineProperty(e, "initialPromptTokenCount", {
		get() {
			return na(this);
		},
		enumerable: !1,
		configurable: !0
	}), e;
}
function ia(e, t) {
	if (!t) return e && ra(e);
	if (!e) return ra(t);
	let n = na(e) ?? na(t);
	return ra(oa(e, t, !1, !0), n);
}
function aa(e, t) {
	let n = t.groundingMetadata, r = n?.groundingSupports;
	if (!Array.isArray(r) || r.length === 0) return t;
	let i = e.content, a = Array.isArray(i?.parts) ? i.parts.length : 0, o = e.groundingMetadata, s = Array.isArray(o?.groundingChunks) ? o.groundingChunks.length : 0;
	if (a === 0 && s === 0) return t;
	let c = r.map((e) => {
		if (!e || typeof e != "object") return e;
		let t = Object.assign({}, e);
		return s > 0 && Array.isArray(e.groundingChunkIndices) && e.groundingChunkIndices.length > 0 && (t.groundingChunkIndices = e.groundingChunkIndices.map((e) => e + s)), a > 0 && e.segment && typeof e.segment == "object" && (t.segment = Object.assign(Object.assign({}, e.segment), { partIndex: (e.segment.partIndex ?? 0) + a })), t;
	});
	return Object.assign(Object.assign({}, t), { groundingMetadata: Object.assign(Object.assign({}, n), { groundingSupports: c }) });
}
function oa(e, t, n = !1, r = !1) {
	n && (t = aa(e, t));
	let i = {}, a = /* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)]);
	for (let o of a) {
		let a = e[o], s = t[o];
		if (n && (o === "continuationToken" || o === "finishReason" || o === "finishMessage")) s !== void 0 && (i[o] = s);
		else if (!n && !r && o === "candidates" && Array.isArray(a)) i[o] = ta(a, Array.isArray(s) ? s : []);
		else if (o === "usageMetadata") {
			let e = ia(a, s);
			e !== void 0 && (i[o] = e);
		} else s == null ? a !== void 0 && (i[o] = a) : i[o] = a == null ? s : typeof a == "number" && typeof s == "number" && (r || o === "tokenCount" || o.endsWith("TokenCount") || o.endsWith("Count") || o.endsWith("Sum")) ? a + s : Array.isArray(a) && Array.isArray(s) ? ea(o, a) || ea(o, s) ? Zi(a, s) : o === "safetyRatings" ? Qi(a, s) : [...a, ...s] : $i(a) && $i(s) ? oa(a, s, !1, o === "usageMetadata" || r) : s;
	}
	return i;
}
function sa(e) {
	if (e.length === 0) return new Lt();
	if (e.length === 1) return e[0].usageMetadata && ra(e[0].usageMetadata), e[0];
	let t = e[0];
	for (let n = 1; n < e.length; n++) t = oa(t, e[n], !1, !1);
	let n = new Lt();
	return Object.assign(n, t), n;
}
var ca = class e extends ne {
	constructor(t) {
		super(), this.apiClient = t, this.embedContent = async (e) => {
			if (!this.apiClient.isVertexAI()) return e.model.includes("gemini-embedding-2") && (e.contents = rn(e.contents)), await this.embedContentInternal(e);
			if (e.model.includes("gemini") && e.model !== "gemini-embedding-001" || e.model.includes("maas")) {
				let t = rn(e.contents);
				if (t.length > 1) throw Error("The embedContent API for this model only supports one content at a time.");
				let n = Object.assign(Object.assign({}, e), {
					content: t[0],
					embeddingApiType: ct.EMBED_CONTENT
				});
				return await this.embedContentInternal(n);
			}
			{
				let t = Object.assign(Object.assign({}, e), { embeddingApiType: ct.PREDICT });
				return await this.embedContentInternal(t);
			}
		}, this.generateContent = async (e) => {
			let t = await this.processParamsMaybeAddMcpUsage(e);
			if (this.maybeMoveToResponseJsonSchema(e), !Ri(e) || Ii(e.config)) return Vi(e.config, !0) ? await this.generateContentWithContinuation(t) : await this.generateContentInternal(t);
			let n = zi(e);
			if (n.length > 0) {
				let e = n.map((e) => `tools[${e}]`).join(", ");
				throw Error(`Automatic function calling with CallableTools (or MCP objects) and basic FunctionDeclarations is not yet supported. Incompatible tools found at ${e}.`);
			}
			let r, i, a = rn(t.contents), o = t.config?.automaticFunctionCalling?.maximumRemoteCalls ?? Fi, s = 0;
			for (; s < o && (r = await this.generateContentWithContinuation(t), r.functionCalls && r.functionCalls.length !== 0);) {
				let n = r.candidates[0].content, o = [];
				for (let t of e.config?.tools ?? []) if (Li(t)) {
					let e = await t.callTool(r.functionCalls);
					o.push(...e);
				}
				s++, i = {
					role: "user",
					parts: o
				}, t.contents = rn(t.contents), t.contents.push(n), t.contents.push(i), Bi(t.config) && (a.push(n), a.push(i));
			}
			return Bi(t.config) && (r.automaticFunctionCallingHistory = a), r;
		}, this.generateContentStream = async (e) => {
			if (this.maybeMoveToResponseJsonSchema(e), Ii(e.config)) {
				let t = await this.processParamsMaybeAddMcpUsage(e);
				return Vi(e.config, !0) ? await this.generateContentStreamWithContinuation(t) : await this.generateContentStreamInternal(t);
			}
			let t = zi(e);
			if (t.length > 0) {
				let e = t.map((e) => `tools[${e}]`).join(", ");
				throw Error(`Incompatible tools found at ${e}. Automatic function calling with CallableTools (or MCP objects) and basic FunctionDeclarations" is not yet supported.`);
			}
			let n = e?.config?.toolConfig?.functionCallingConfig?.streamFunctionCallArguments, r = e?.config?.automaticFunctionCalling?.disable;
			if (n && !r) throw Error("Running in streaming mode with 'streamFunctionCallArguments' enabled, this feature is not compatible with automatic function calling (AFC). Please set 'config.automaticFunctionCalling.disable' to true to disable AFC or leave 'config.toolConfig.functionCallingConfig.streamFunctionCallArguments' to be undefined or set to false to disable streaming function call arguments feature.");
			return await this.processAfcStream(e);
		}, this.generateImages = async (t) => (e.loggedGenerateImagesWarning || (e.loggedGenerateImagesWarning = !0, console.warn("The generateImages method is deprecated and will be removed in the next major release (not before Jan. 1 2027). Please use the generateContent method with image models instead. See https://aistudio.google.com/docs/deprecations#imagen-models and https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/image-generation#generate-images")), await this.generateImagesInternal(t).then((e) => {
			let t, n = [];
			if (e?.generatedImages) for (let r of e.generatedImages) r && r?.safetyAttributes && r?.safetyAttributes?.contentType === "Positive Prompt" ? t = r?.safetyAttributes : n.push(r);
			let r;
			return r = t ? {
				generatedImages: n,
				positivePromptSafetyAttributes: t,
				sdkHttpResponse: e.sdkHttpResponse
			} : {
				generatedImages: n,
				sdkHttpResponse: e.sdkHttpResponse
			}, r;
		})), this.list = async (e) => {
			let t = { config: Object.assign(Object.assign({}, { queryBase: !0 }), e?.config) };
			if (this.apiClient.isVertexAI() && !t.config.queryBase) {
				if (t.config?.filter) throw Error("Filtering tuned models list is only supported in Gemini Developer API mode, not in Gemini Enterprise Agent Platform mode.");
				t.config.filter = "labels.tune-type:*";
			}
			return new Sn(xn.PAGED_ITEM_MODELS, (e) => this.listInternal(e), await this.listInternal(t), t);
		}, this.editImage = async (t) => {
			e.loggedEditImageWarning || (e.loggedEditImageWarning = !0, console.warn("The editImage method is deprecated and will be removed in the next major release (not before Jan. 1 2027). Please use the generateContent method with image models instead. See https://aistudio.google.com/docs/deprecations#imagen-models and https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/capabilities/gemini-edit-images#edit-an-image"));
			let n = {
				model: t.model,
				prompt: t.prompt,
				referenceImages: [],
				config: t.config
			};
			return t.referenceImages && t.referenceImages && (n.referenceImages = t.referenceImages.map((e) => e.toReferenceImageAPI())), await this.editImageInternal(n);
		}, this.upscaleImage = async (e) => {
			let t = {
				numberOfImages: 1,
				mode: "upscale"
			};
			e.config && (t = Object.assign(Object.assign({}, t), e.config));
			let n = {
				model: e.model,
				image: e.image,
				upscaleFactor: e.upscaleFactor,
				config: t
			};
			return await this.upscaleImageInternal(n);
		}, this.generateVideos = async (t) => {
			if ((t.prompt || t.image || t.video) && t.source) throw Error("Source and prompt/image/video are mutually exclusive. Please only use source.");
			return (t.prompt || t.image || t.video) && (e.loggedGenerateVideosWarning || (e.loggedGenerateVideosWarning = !0, console.warn("The generateVideos method with prompt/image/video arguments is deprecated and will be removed in a future major release (not before 2026-07-31). Please use the source argument instead."))), this.apiClient.isVertexAI() || (t.video?.uri && t.video?.videoBytes ? t.video = {
				uri: t.video.uri,
				mimeType: t.video.mimeType
			} : t.source?.video?.uri && t.source?.video?.videoBytes && (t.source.video = {
				uri: t.source.video.uri,
				mimeType: t.source.video.mimeType
			})), await this.generateVideosInternal(t);
		};
	}
	async generateContentWithContinuation(e) {
		let t = Vi(e.config, !0), n, r = [];
		for (; r.length === 0 || t && n;) {
			let t = Xi(e.config, n), i = t === e.config ? e : Object.assign(Object.assign({}, e), { config: t }), a = await this.generateContentInternal(i);
			r.push(a), n = Yi(a);
		}
		return sa(r);
	}
	async generateContentStreamWithContinuation(e) {
		let t = new qi(e.config);
		t.startHop();
		let n = await this.generateContentStreamInternal(e);
		return (function(e, n, r) {
			return wn(this, arguments, function* () {
				var i, a, o, s;
				let c = async () => r;
				for (;;) {
					let r;
					try {
						try {
							for (var l = !0, u = (a = void 0, Tn(yield Z(c()))), d; d = yield Z(u.next()), i = d.done, !i; l = !0) {
								s = d.value, l = !1;
								let e = s;
								yield yield Z(t.observe(e));
							}
						} catch (e) {
							a = { error: e };
						} finally {
							try {
								!l && !i && (o = u.return) && (yield Z(o.call(u)));
							} finally {
								if (a) throw a.error;
							}
						}
					} catch (e) {
						r = { error: e };
					}
					if (!t.endHop(r)) return yield Z(void 0);
					let f = Object.assign(Object.assign({}, n), { config: t.startHop() });
					c = () => e.generateContentStreamInternal(f);
				}
			});
		})(this, e, n);
	}
	maybeMoveToResponseJsonSchema(e) {
		e.config && e.config.responseSchema && (e.config.responseJsonSchema || Object.keys(e.config.responseSchema).includes("$schema") && (e.config.responseJsonSchema = e.config.responseSchema, delete e.config.responseSchema));
	}
	async processParamsMaybeAddMcpUsage(e) {
		let t = e.config?.tools;
		if (!t) return e;
		let n = await Promise.all(t.map(async (e) => Li(e) ? await e.tool() : e)), r = {
			model: e.model,
			contents: e.contents,
			config: Object.assign(Object.assign({}, e.config), { tools: n })
		};
		if (r.config.tools = n, e.config && e.config.tools && Ai(e.config.tools)) {
			let t = e.config.httpOptions?.headers ?? {}, n = Object.assign({}, t);
			Object.keys(n).length === 0 && (n = this.apiClient.getDefaultHeaders()), ji(n), r.config.httpOptions = Object.assign(Object.assign({}, e.config.httpOptions), { headers: n });
		}
		return r;
	}
	async initAfcToolsMap(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e.config?.tools ?? []) if (Li(n)) {
			let e = n, r = await e.tool();
			for (let n of r.functionDeclarations ?? []) {
				if (!n.name) throw Error("Function declaration name is required.");
				if (t.has(n.name)) throw Error(`Duplicate tool declaration name: ${n.name}`);
				t.set(n.name, e);
			}
		}
		return t;
	}
	async processAfcStream(e) {
		let t = e.config?.automaticFunctionCalling?.maximumRemoteCalls ?? Fi, n = !1, r = 0, i = await this.initAfcToolsMap(e);
		return (function(e, i, a) {
			return wn(this, arguments, function* () {
				for (var o, s, c, l; r < t;) {
					n &&= (r++, !1);
					let p = yield Z(e.processParamsMaybeAddMcpUsage(a)), m = yield Z(e.generateContentStreamWithContinuation(p)), h = [], g = [];
					try {
						for (var u = !0, d = (s = void 0, Tn(m)), f; f = yield Z(d.next()), o = f.done, !o; u = !0) {
							l = f.value, u = !1;
							let e = l;
							if (yield yield Z(e), e.candidates && e.candidates[0]?.content) {
								g.push(e.candidates[0].content);
								for (let n of e.candidates[0].content.parts ?? []) if (r < t && n.functionCall) {
									if (!n.functionCall.name) throw Error("Function call name was not returned by the model.");
									if (i.has(n.functionCall.name)) {
										let e = yield Z(i.get(n.functionCall.name).callTool([n.functionCall]));
										h.push(...e);
									} else throw Error(`Automatic function calling was requested, but not all the tools the model used implement the CallableTool interface. Available tools: ${i.keys()}, missing tool: ${n.functionCall.name}`);
								}
							}
						}
					} catch (e) {
						s = { error: e };
					} finally {
						try {
							!u && !o && (c = d.return) && (yield Z(c.call(d)));
						} finally {
							if (s) throw s.error;
						}
					}
					if (h.length > 0) {
						n = !0;
						let e = new Lt();
						e.candidates = [{ content: {
							role: "user",
							parts: h
						} }], yield yield Z(e);
						let t = [];
						t.push(...g), t.push({
							role: "user",
							parts: h
						}), a.contents = rn(a.contents).concat(t);
					} else break;
				}
			});
		})(this, i, e);
	}
	async generateContentInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = ur(this.apiClient, e);
			return n = K("{model}:generateContent", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = fr(e), n = new Lt();
				return Object.assign(n, t), n;
			});
		}
		{
			let i = lr(this.apiClient, e);
			return n = K("{model}:generateContent", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = dr(e), n = new Lt();
				return Object.assign(n, t), n;
			});
		}
	}
	async generateContentStreamInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = ur(this.apiClient, e);
			return n = K("{model}:streamGenerateContent?alt=sse", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.requestStream({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}), t.then(function(t) {
				return wn(this, arguments, function* () {
					var n, r, i, a;
					try {
						for (var o = !0, s = Tn(t), c; c = yield Z(s.next()), n = c.done, !n; o = !0) {
							a = c.value, o = !1;
							let t = a, n = fr(yield Z(t.json()), e);
							n.sdkHttpResponse = { headers: t.headers };
							let r = new Lt();
							Object.assign(r, n), yield yield Z(r);
						}
					} catch (e) {
						r = { error: e };
					} finally {
						try {
							!o && !n && (i = s.return) && (yield Z(i.call(s)));
						} finally {
							if (r) throw r.error;
						}
					}
				});
			});
		}
		{
			let i = lr(this.apiClient, e);
			return n = K("{model}:streamGenerateContent?alt=sse", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.requestStream({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}), t.then(function(t) {
				return wn(this, arguments, function* () {
					var n, r, i, a;
					try {
						for (var o = !0, s = Tn(t), c; c = yield Z(s.next()), n = c.done, !n; o = !0) {
							a = c.value, o = !1;
							let t = a, n = dr(yield Z(t.json()), e);
							n.sdkHttpResponse = { headers: t.headers };
							let r = new Lt();
							Object.assign(r, n), yield yield Z(r);
						}
					} catch (e) {
						r = { error: e };
					} finally {
						try {
							!o && !n && (i = s.return) && (yield Z(i.call(s)));
						} finally {
							if (r) throw r.error;
						}
					}
				});
			});
		}
	}
	async embedContentInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = $n(this.apiClient, e, e);
			return n = K(bn(e.model) ? "{model}:embedContent" : "{model}:predict", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((t) => {
				let n = tr(t, e), r = new Rt();
				return Object.assign(r, n), r;
			});
		}
		{
			let i = Qn(this.apiClient, e);
			return n = K("{model}:batchEmbedContents", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = er(e), n = new Rt();
				return Object.assign(n, t), n;
			});
		}
	}
	async generateImagesInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = mr(this.apiClient, e);
			return n = K("{model}:predict", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = hr(e), n = new zt();
				return Object.assign(n, t), n;
			});
		}
		throw Error("This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI).");
	}
	async editImageInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = Jn(this.apiClient, e);
			return n = K("{model}:predict", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = Yn(e), n = new Bt();
				return Object.assign(n, t), n;
			});
		}
		throw Error("This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI).");
	}
	async upscaleImageInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = yi(this.apiClient, e);
			return n = K("{model}:predict", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = bi(e), n = new Vt();
				return Object.assign(n, t), n;
			});
		}
		throw Error("This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI).");
	}
	async recontextImage(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = Jr(this.apiClient, e);
			return n = K("{model}:predict", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json()), t.then((e) => {
				let t = Yr(e), n = new Ht();
				return Object.assign(n, t), n;
			});
		}
		throw Error("This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI).");
	}
	async segmentImage(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = ri(this.apiClient, e);
			return n = K("{model}:predict", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json()), t.then((e) => {
				let t = ii(e), n = new Ut();
				return Object.assign(n, t), n;
			});
		}
		throw Error("This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI).");
	}
	async get(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = Er(this.apiClient, e);
			return n = K("{name}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "GET",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json()), t.then((e) => Hr(e));
		}
		{
			let i = Tr(this.apiClient, e);
			return n = K("{name}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "GET",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json()), t.then((e) => Vr(e));
		}
	}
	async listInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = Ir(this.apiClient, e);
			return n = K("{models_url}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "GET",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = Rr(e), n = new Wt();
				return Object.assign(n, t), n;
			});
		}
		{
			let i = Fr(this.apiClient, e);
			return n = K("{models_url}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "GET",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = Lr(e), n = new Wt();
				return Object.assign(n, t), n;
			});
		}
	}
	async update(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = _i(this.apiClient, e);
			return n = K("{model}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "PATCH",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json()), t.then((e) => Hr(e));
		}
		{
			let i = gi(this.apiClient, e);
			return n = K("{name}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "PATCH",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json()), t.then((e) => Vr(e));
		}
	}
	async delete(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = Wn(this.apiClient, e);
			return n = K("{name}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "DELETE",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = Kn(e), n = new Gt();
				return Object.assign(n, t), n;
			});
		}
		{
			let i = Un(this.apiClient, e);
			return n = K("{name}", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "DELETE",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = Gn(e), n = new Gt();
				return Object.assign(n, t), n;
			});
		}
	}
	async countTokens(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = Bn(this.apiClient, e);
			return n = K("{model}:countTokens", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = Hn(e), n = new Kt();
				return Object.assign(n, t), n;
			});
		}
		{
			let i = zn(this.apiClient, e);
			return n = K("{model}:countTokens", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = Vn(e), n = new Kt();
				return Object.assign(n, t), n;
			});
		}
	}
	async computeTokens(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = An(this.apiClient, e);
			return n = K("{model}:computeTokens", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json().then((t) => {
				let n = t;
				return n.sdkHttpResponse = { headers: e.headers }, n;
			})), t.then((e) => {
				let t = jn(e), n = new qt();
				return Object.assign(n, t), n;
			});
		}
		throw Error("This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI).");
	}
	async generateVideosInternal(e) {
		let t, n = "", r = {};
		if (this.apiClient.isVertexAI()) {
			let i = vr(this.apiClient, e);
			return n = K("{model}:predictLongRunning", i._url), r = i._query, delete i._url, delete i._query, t = this.apiClient.request({
				path: n,
				queryParams: r,
				body: JSON.stringify(i),
				httpMethod: "POST",
				httpOptions: e.config?.httpOptions,
				abortSignal: e.config?.abortSignal
			}).then((e) => e.json()), t.then((e) => {
				let t = _r(e), n = new Jt();
				return Object.assign(n, t), n;
			});
		}
		throw Error("This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI).");
	}
};
ca.loggedGenerateImagesWarning = !1, ca.loggedEditImageWarning = !1, ca.loggedGenerateVideosWarning = !1, ReadableStream.prototype;
var la = 13, ua = 10;
[
	[
		la,
		ua,
		la,
		ua
	],
	[
		la,
		ua,
		la
	],
	[
		la,
		ua,
		ua
	],
	[
		la,
		la,
		ua
	],
	[
		ua,
		la,
		ua
	],
	[la, la],
	[ua, la],
	[ua, ua]
].reduce((e, t) => Math.max(e, t.length), 0);
var da = typeof globalThis > "u" ? null : globalThis;
typeof da == "object" && da && "importScripts" in da && typeof da.importScripts == "function" || typeof navigator < "u" && "serviceWorker" in navigator || typeof window == "object" && window.document;
var fa = {
	0: "",
	1: "%",
	2: "%/s",
	3: "g",
	4: "deg",
	5: "deg/s",
	6: "#",
	7: "Coord",
	8: "m",
	9: "Hz",
	10: "kg/s",
	11: "#",
	12: "mm",
	13: "kW",
	14: "bar",
	15: "rpm",
	16: "km/h",
	17: "C",
	18: "ms",
	19: "Nm",
	20: "km/h",
	21: "mV",
	22: "l",
	23: "l*Lap",
	24: "l/s",
	25: "Date",
	26: "ms",
	27: "A",
	28: "%",
	29: "rpm/s",
	30: "lambda",
	31: "gear",
	32: "V",
	33: "%",
	34: "l/hkm",
	35: "km/l",
	36: "ft/s2",
	37: "mG",
	38: "krpm",
	43: "kg"
}, pa = {
	0: [4, !1],
	1: [2, !0],
	3: [4, !1],
	4: [2, !1],
	6: [4, !0],
	8: [4, !1],
	11: [2, !1],
	12: [4, !1],
	13: [1, !1],
	15: [2, !1],
	20: [2, !0],
	22: [4, !1],
	24: [4, !1],
	26: [4, !1],
	27: [4, !1],
	31: [4, !1],
	32: [4, !1],
	33: [4, !1],
	37: [4, !1],
	38: [4, !1],
	39: [4, !1]
}, ma = /* @__PURE__ */ new Set([
	0,
	3,
	8,
	12,
	22,
	24,
	26,
	27,
	31,
	32,
	33,
	37,
	38,
	39
]), ha = 315964800, ga = 18, _a = 65533, va = 6e4, ya = 7e4;
function ba(e, t, n) {
	let r = "", i = Math.min(n, e.length);
	for (let n = t; n < i; n++) r += String.fromCharCode(e[n]);
	return r;
}
function xa(e, t, n) {
	let r = Math.min(n, e.length);
	for (let n = t; n < r; n++) if (e[n] === 0) {
		r = n;
		break;
	}
	return ba(e, t, r).trim();
}
function Sa(e) {
	let t = Math.min(e.length, 64);
	for (let n = 0; n + 12 <= e.length && n < t; n++) if (e[n] === 60 && e[n + 1] === 104 && e[n + 11] === 62) {
		let t = !0;
		for (let r = 2; r < 6; r++) {
			let i = e[n + r];
			if (!(i >= 32 && i <= 126 || i === 0)) {
				t = !1;
				break;
			}
		}
		if (t) return !0;
	}
	return !1;
}
function Ca(e) {
	if (e.length < 16) return !1;
	let t = e[0], n = e[1];
	return t === 120 && (t << 8 | n) % 31 == 0;
}
function wa(e, t = "") {
	if (Sa(e)) return {
		data: e,
		wasCompressed: !1
	};
	let n = t.toLowerCase();
	if (Ca(e) || n.endsWith(".xrz")) {
		try {
			let t = F(e);
			if (Sa(t)) return {
				data: t,
				wasCompressed: !0
			};
		} catch {}
		if (e.length > 2) try {
			let t = P(e.subarray(2));
			if (Sa(t)) return {
				data: t,
				wasCompressed: !0
			};
		} catch {}
		try {
			let t = P(e);
			if (Sa(t)) return {
				data: t,
				wasCompressed: !0
			};
		} catch {}
		if (n.endsWith(".xrz")) throw Error(`File '${t}' could not be decompressed as a valid AiM .XRZ telemetry archive.`);
	}
	return {
		data: e,
		wasCompressed: !1
	};
}
function Ta(e, t = "") {
	let n = t.toLowerCase();
	if (n.endsWith(".xrk") || n.endsWith(".xrz") || Sa(e)) return !0;
	if (Ca(e)) try {
		return Sa(F(e));
	} catch {
		return !1;
	}
	return !1;
}
function Ea(e) {
	let t = e & 32768 ? -1 : 1, n = e >>> 10 & 31, r = e & 1023;
	return n === 0 ? r === 0 ? t < 0 ? -0 : 0 : t * 2 ** -14 * (r / 1024) : n === 31 ? r === 0 ? t * Infinity : NaN : t * 2 ** (n - 15) * (1 + r / 1024);
}
function Da(e) {
	return e === 78 ? 0 : e >= 49 && e <= 54 ? e - 48 : e;
}
function Oa(e, t, n) {
	if (n < 8) return 0;
	let r = e.getUint32(t, !0);
	return r & 524288 ? 0 : r >>> 16 & 7;
}
function ka(e, t, n, r, i) {
	return i ? Oa(e, t, n) : ma.has(r) ? n >= 4 ? e.getInt32(t, !0) : NaN : r === 1 ? n >= 2 ? e.getUint16(t, !0) : NaN : r === 4 || r === 11 ? n >= 2 ? e.getInt16(t, !0) : NaN : r === 6 ? n >= 4 ? e.getFloat32(t, !0) : NaN : r === 13 ? n >= 1 ? e.getUint8(t) : NaN : r === 15 ? n >= 2 ? Da(e.getUint16(t, !0)) : NaN : r === 20 && n >= 2 ? Ea(e.getUint16(t, !0)) : NaN;
}
function Aa(e) {
	let t = e.length;
	if (t === 0) return 0;
	let n = t >>> 1;
	return (t & 1) == 1 ? e[n] : .5 * (e[n - 1] + e[n]);
}
function ja(e, t) {
	let n = e.length;
	if (n === 0) return NaN;
	if (n === 1) return e[0];
	let r = t / 100 * (n - 1), i = Math.floor(r), a = Math.min(n - 1, i + 1), o = r - i;
	return e[i] + o * (e[a] - e[i]);
}
function Ma(e) {
	if (e.length < 2) return;
	let t = !1;
	for (let n = 1; n < e.length; n++) if (e[n] < e[n - 1]) {
		t = !0;
		break;
	}
	if (t) for (let t = 1; t < e.length; t++) {
		let n = (Math.trunc(e[t]) - Math.trunc(e[t - 1]) & 65535 ^ 32768) - 32768;
		e[t] = e[t - 1] + n;
	}
}
function Na(e, t, n, r) {
	if (e.length < 2) return e;
	let i = new Float64Array(e), a = r * 10, o = [];
	for (let e = 0; e < i.length - 1; e++) i[e + 1] - i[e] > a && o.push(e);
	if (o.length === 0) return i;
	let s = [];
	if (t.length >= 2) {
		let e = i[i.length - 1] - t[t.length - 1];
		if (e >= 60533 && e <= 70533) {
			let e = o[0], t = i[e + 1] - i[e];
			for (let n of o) {
				let r = i[n + 1] - i[n];
				r > t && (t = r, e = n);
			}
			let n = t >= 60533 && t <= 70533 ? t - Math.trunc(r) : _a;
			s.push([i[e], n]);
		}
	}
	if (s.length === 0) for (let e of o) {
		let t = i[e + 1] - i[e];
		t >= va && t <= ya && s.push([i[e], t - Math.trunc(r)]);
	}
	if (s.length === 0 && n !== null) {
		let e = i[i.length - 1] - n;
		if (e >= va && e <= ya) {
			let e = o[0], t = i[e + 1] - i[e];
			for (let n of o) {
				let r = i[n + 1] - i[n];
				r > t && (t = r, e = n);
			}
			s.push([i[e], _a]);
		}
	}
	if (s.length > 0) {
		let e = new Float64Array(i);
		for (let [t, n] of s) for (let r = 0; r < i.length; r++) e[r] > t && (i[r] -= n);
	}
	return i;
}
function Pa(e, t, n) {
	let r = e.length, i = new Float64Array(r), a = new Float64Array(r), o = new Float64Array(r), s = 6378137, c = s * s, l = .0066943799901413165, u = l * l, d = 180 / Math.PI;
	for (let s = 0; s < r; s++) {
		let r = e[s], f = t[s], p = n[s];
		if (r === 0 && f === 0 && p === 0) {
			i[s] = NaN, a[s] = NaN, o[s] = NaN;
			continue;
		}
		let m = r * .01, h = f * .01, g = p * .01, _ = m * m + h * h, v = _ / c, y = .9933056200098587 / c * (g * g), b = (v + y - u) / 6, x = b === 0 ? 1e-30 : b, S = u * v * y / (4 * x * x * x), C = Math.cbrt(1 + S + Math.sqrt(Math.max(0, S * (2 + S)))), w = C === 0 ? 1 : C, T = b * (1 + w + 1 / w), E = Math.sqrt(T * T + u * y), D = E === 0 ? 1e-30 : E, O = l * (T + E - y) / (2 * D), k = Math.max(1e-12, Math.sqrt(Math.max(0, T + E + O * O)) - O), A = k * Math.sqrt(_) / (k + l), j = Math.sqrt(A * A + g * g);
		a[s] = Math.atan2(h, m) * d, i[s] = 2 * Math.atan2(g, A + j) * d, o[s] = (k + l - 1) / k * j;
	}
	return {
		lat: i,
		lon: a,
		alt: o
	};
}
function Fa(e, t, n, r, i, a, o) {
	let s = a.length, c = new Float64Array(s);
	if (s < 2) return c;
	let l = Math.PI / 180, u = 180 / Math.PI, d = new Float64Array(s);
	for (let a = 0; a < s; a++) {
		let o = e[a] * l, s = t[a] * l, c = Math.sin(o), f = Math.cos(o), p = Math.sin(s), m = Math.cos(s), h = n[a], g = r[a], _ = i[a], v = -p * h + m * g, y = -c * m * h - c * p * g + f * _;
		d[a] = Math.atan2(v, y) * u;
	}
	c[0] = 0;
	for (let e = 1; e < s; e++) {
		let t = (o[e] - o[e - 1]) / 1e3;
		if (!(t > 0)) {
			c[e] = 0;
			continue;
		}
		let n = d[e] - d[e - 1];
		n > 180 ? n -= 360 : n < -180 && (n += 360);
		let r = n / t, i = a[e] * r * l / 9.81;
		c[e] = Number.isFinite(i) ? i : 0;
	}
	return c;
}
function Ia(e) {
	let t = [], n = [], r = [];
	for (let { seg: i, lapNum: a, durMs: o, endMs: s } of e) if (i === 0) {
		if (t.length > 0) {
			let e = t[t.length - 1];
			if (e === a) continue;
			if (e + 2 === a) {
				let e = r[r.length - 1], i = s - o;
				i > e && (t.push(a - 1), n.push(i - e), r.push(i));
			} else if (e + 1 !== a) return [];
		}
		t.push(a), n.push(o), r.push(s);
	}
	return t.map((e, t) => [
		e,
		n[t],
		r[t]
	]);
}
function La(e, t = "") {
	let { data: n, wasCompressed: r } = wa(e, t);
	if (!Sa(n)) throw Error(`File '${t || "telemetry.xrk"}' is not a valid AiM .XRK/.XRZ binary telemetry log.`);
	let i = r || t.toLowerCase().endsWith(".xrz") ? "AiM RaceStudio 3 (.XRZ)" : "AiM RaceStudio 3 (.XRK)", a = new DataView(n.buffer, n.byteOffset, n.byteLength), o = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), c = [], l = [], u = [], d = {}, f = null, p = /* @__PURE__ */ new Map(), m = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), g = 0, _ = (e, t, r) => {
		let i = e;
		for (; i + 3 <= t;) {
			let e = n[i], v = n[i + 1];
			if (e === 40 && !r) {
				if (v === 71 && i + 9 <= t) {
					let e = a.getInt32(i + 2, !0), r = a.getUint16(i + 6, !0), o = s.get(r);
					if (o !== void 0) {
						let r = o.frameLen;
						if (i + r <= t && n[i + r - 1] === 41) {
							e > o.lastTc && (o.lastTc = e, o.tcs.push(e), o.offsets.push(i + 8)), i += r;
							continue;
						}
					}
				} else if (v === 83 && i + 9 <= t) {
					let e = a.getInt32(i + 2, !0), r = a.getUint16(i + 6, !0), s = o.get(r);
					if (s !== void 0) {
						let r = 9 + s.dataSize;
						if (i + r <= t && n[i + r - 1] === 41) {
							e > s.lastSTc && (s.lastSTc = e, s.sTcs.push(e), s.sOffsets.push(i + 8)), i += r;
							continue;
						}
					}
				} else if (v === 77 && i + 11 <= t) {
					let e = a.getInt32(i + 2, !0), r = a.getUint16(i + 6, !0), s = a.getUint16(i + 8, !0), c = o.get(r);
					if (c !== void 0 && c.mms > 0) {
						let r = c.dataSize, a = 11 + s * r;
						if (i + a <= t && n[i + a - 1] === 41) {
							let t = c.mms, n = e <= c.lastMTc ? Math.floor((c.lastMTc - e) / t) + 1 : 0;
							if (n < s) {
								c.lastMTc = e + (s - 1) * t;
								for (let a = n; a < s; a++) c.mTcs.push(e + a * t), c.mOffsets.push(i + 10 + a * r);
							}
							i += a;
							continue;
						}
					}
				} else if (v === 99 && i + 7 <= t) {
					let e = n[i + 2], r = a.getUint16(i + 3, !0), s = n[i + 5], c = n[i + 6];
					if (s === 132) {
						if (e === 0 && c === 6 && i + 12 <= t && (r & 7) == 4) {
							let e = a.getInt32(i + 7, !0), s = r >>> 3, c = o.get(s);
							if (c !== void 0) {
								let r = 12 + c.dataSize;
								if (i + r <= t && n[i + r - 1] === 41) {
									e > c.lastCTc && (c.lastCTc = e, c.cTcs.push(e), c.cOffsets.push(i + 11), c.cSizes.push(c.dataSize)), i += r;
									continue;
								}
							}
						} else if (e === 0 && c === 8 && i + 16 <= t && n[i + 15] === 41) {
							let e = a.getInt32(i + 7, !0), t = r & 15, n = p.get(r);
							n || (n = [], p.set(r, n));
							let o = g++;
							t === 0 || t === 8 ? (n.push([
								e,
								i + 11,
								3,
								o
							]), n.push([
								e - 4,
								i + 13,
								3,
								o
							]), m.set(r, [e, o])) : (n.push([
								e - 2,
								i + 11,
								1,
								o
							]), n.push([
								e - 4,
								i + 13,
								1,
								o
							]), h.set(r, [e, o])), i += 16;
							continue;
						} else if (e === 1 && c === 2 && i + 10 <= t && n[i + 9] === 41) {
							let e = r ^ 4, t = m.get(e), n = h.get(r), a = null;
							if (t !== void 0 && n !== void 0 ? a = t[1] >= n[1] ? t[0] - 2 : n[0] + 2 : t === void 0 ? n !== void 0 && (a = n[0] + 2) : a = t[0] - 2, a !== null) {
								let e = p.get(r);
								e || (e = [], p.set(r, e)), e.push([
									a,
									i + 7,
									2,
									g
								]);
							}
							g++, i += 10;
							continue;
						}
					}
				}
			} else if (e === 60 && v === 104 && i + 20 <= t && n[i + 11] === 62) {
				let e = a.getUint32(i + 2, !0), p = a.getInt32(i + 6, !0);
				if (p >= 0 && p <= t - i - 20) {
					let t = i + 12, m = t + p;
					if (n[m] === 60 && n[m + 7] === 62) {
						let h = a.getUint32(m + 1, !0), g = a.getUint16(m + 5, !0);
						if (h === e) {
							let e = 0;
							for (let r = t; r < m; r++) e += n[r];
							if ((e & 65535) === g) {
								let e = ba(n, i + 2, i + 6).replace(/[\0 ]+$/g, "");
								if (e === "CNF") {
									if (!r) {
										for (let e of s.values()) e.lastTc = -1;
										for (let e of o.values()) e.lastSTc = -1, e.lastCTc = -1, e.lastMTc = -1;
									}
									_(t, m, !0);
								} else if (e === "ENF") _(t, m, !0);
								else if (e === "CHS" && p >= 112) {
									let e = a.getUint16(t, !0), r = a.getUint16(t + 4, !0), i = a.getUint16(t + 6, !0), s = a.getUint32(t + 8, !0), c = n[t + 12], l = n[t + 16], u = n[t + 20], d = xa(n, t + 24, t + 32), f = xa(n, t + 32, t + 56), p = a.getUint32(t + 64, !0), m = n[t + 72], h = c === 149, g = !!(c & 128), _ = h ? "V" : fa[c & 127] ?? "", v = o.get(e);
									v ? (f || d) && (v.name = f || d, v.shortName = d) : o.set(e, {
										idx: e,
										name: f || d || `CH_${e}`,
										shortName: d,
										hwId: r,
										srcChId: i,
										hwRef: s,
										srcType: l,
										unit: _,
										isVolts: h,
										calibrated: g,
										decoder: u,
										dataSize: m,
										mms: Math.floor(p / 1e3),
										groupIdx: null,
										groupOffset: 0,
										lastSTc: -1,
										lastCTc: -1,
										lastMTc: -1,
										sTcs: [],
										sOffsets: [],
										cTcs: [],
										cOffsets: [],
										cSizes: [],
										mTcs: [],
										mOffsets: []
									});
								} else if (e === "GRP" && p >= 4) {
									let e = a.getUint16(t, !0), n = a.getUint16(t + 2, !0);
									if (p >= 4 + n * 2 && !s.has(e)) {
										let r = [], i = 0;
										for (let s = 0; s < n; s++) {
											let n = a.getUint16(t + 4 + s * 2, !0);
											r.push(n);
											let c = o.get(n);
											c && (c.groupIdx = e, c.groupOffset = i, i += c.dataSize);
										}
										s.set(e, {
											idx: e,
											channels: r,
											stride: i,
											frameLen: 9 + i,
											lastTc: -1,
											tcs: [],
											offsets: []
										});
									}
								} else if (!r) {
									if ((e === "GPS" || e === "GPS1") && p === 56) c.push(t);
									else if (e === "GNFI" && p === 32) l.push(a.getInt32(t, !0));
									else if (e === "LAP" && p >= 20) {
										let e = n[t + 1], r = a.getUint16(t + 2, !0), i = a.getUint32(t + 4, !0), o = p >= 32 ? a.getUint32(t + 28, !0) : a.getUint32(t + 16, !0);
										u.push({
											seg: e,
											lapNum: r,
											durMs: i,
											endMs: o
										});
									} else if (e === "VEH" || e === "RCR" || e === "VTY" || e === "TMD" || e === "TMT" || e === "CMP" || e === "NDV") d[e] = xa(n, t, m);
									else if (e === "TRK" && p >= 44) {
										d.TRK = xa(n, t, t + 32);
										let e = a.getInt32(t + 36, !0), r = a.getInt32(t + 40, !0);
										(e !== 0 || r !== 0) && (f = [e / 1e7, r / 1e7]);
									}
								}
								i = m + 8;
								continue;
							}
						}
					}
				}
			}
			i += 1;
		}
	};
	if (_(0, n.length, !1), p.size > 0) {
		let e = [...p.keys()].sort((e, t) => e - t), t = new Set(e), n = [], r = [], i = /* @__PURE__ */ new Set();
		for (let a of e) {
			if (i.has(a)) continue;
			let e = a & 15;
			if ((e === 0 || e === 8) && t.has(a | 4)) {
				let e = a | 4;
				n.push([a, e]), i.add(a), i.add(e);
			} else if ((e === 4 || e === 12) && t.has(a & -5)) continue;
			else r.push(a), i.add(a);
		}
		let a = [], s = [];
		for (let [e, t] of o.entries()) t.decoder === 20 && t.srcType === 1 && t.hwId !== 0 && (t.mms <= 5 ? a.push({
			hwRef: t.hwRef,
			srcChId: t.srcChId,
			chIdx: e
		}) : t.mms > 5 && t.mms <= 15 && s.push({
			hwRef: t.hwRef,
			srcChId: t.srcChId,
			chIdx: e
		}));
		let c = (e, t) => e.hwRef - t.hwRef || e.srcChId - t.srcChId || e.chIdx - t.chIdx;
		a.sort(c), s.sort(c);
		let l = /* @__PURE__ */ new Map(), u = Math.min(n.length, a.length);
		for (let e = 0; e < u; e++) l.set(n[e][0], a[e].chIdx), l.set(n[e][1], a[e].chIdx);
		let d = Math.min(r.length, s.length);
		for (let e = 0; e < d; e++) l.set(r[e], s[e].chIdx);
		let f = /* @__PURE__ */ new Map();
		for (let [e, t] of p.entries()) {
			let n = l.get(e);
			if (n === void 0) continue;
			let r = f.get(n);
			r || (r = /* @__PURE__ */ new Map(), f.set(n, r));
			for (let [e, n, i] of t) {
				let t = r.get(e);
				(t === void 0 || i > t[1]) && r.set(e, [n, i]);
			}
		}
		for (let [e, t] of f.entries()) {
			let n = o.get(e);
			if (!n) continue;
			let r = [...t.keys()].sort((e, t) => e - t);
			for (let e of r) e > n.lastCTc && (n.lastCTc = e, n.cTcs.push(e), n.cOffsets.push(t.get(e)[0]), n.cSizes.push(2));
		}
	}
	if (o.size === 0 && c.length === 0) throw Error(`File '${t || "telemetry.xrk"}' contains no decodable AiM channels or GPS records.`);
	let v = [...o.keys()].sort((e, t) => e - t), y = /* @__PURE__ */ new Map(), b = null;
	for (let e of v) {
		let t = o.get(e);
		if (t.name === "StrtRec" || t.name === "StartRec" || t.name === "Master Clk") continue;
		let n = t.name === "Calculated_Gear" || t.name === "PreCalcGear", r = pa[t.decoder];
		if (!n && !r) continue;
		let i = n ? 8 : r[0], c = t.groupIdx === null ? void 0 : s.get(t.groupIdx), l, u;
		if (c !== void 0 && c.tcs.length > 0 && c.stride > 0) {
			let e = c.tcs.length;
			l = new Float64Array(e), u = new Float64Array(e);
			let r = t.groupOffset, o = c.stride - r;
			if (o < i) continue;
			for (let i = 0; i < e; i++) {
				l[i] = c.tcs[i];
				let e = ka(a, c.offsets[i] + r, o, t.decoder, n);
				u[i] = Number.isFinite(e) ? t.isVolts ? e / 1e3 : e : NaN;
			}
		} else {
			let e, r, o = null, s = t.dataSize;
			if (t.sTcs.length > 0) e = t.sTcs, r = t.sOffsets;
			else if (t.cTcs.length > 0) e = t.cTcs, r = t.cOffsets, o = t.cSizes;
			else if (t.mTcs.length > 0) e = t.mTcs, r = t.mOffsets;
			else continue;
			let c = e.length;
			if (c === 0 || !o && s < i) continue;
			l = new Float64Array(c), u = new Float64Array(c);
			for (let i = 0; i < c; i++) {
				l[i] = e[i];
				let c = o ? o[i] : s, d = ka(a, r[i], c, t.decoder, n);
				u[i] = Number.isFinite(d) ? t.isVolts ? d / 1e3 : d : NaN;
			}
		}
		y.set(e, {
			tcs: l,
			vals: u
		});
		let d = l[l.length - 1];
		(b === null || d > b) && (b = d);
	}
	let x = [
		"Time",
		"GPS Speed",
		"GPS Latitude",
		"GPS Longitude",
		"GPS Altitude",
		"GPS Satellites",
		"GPS_LateralAcc"
	], S = /* @__PURE__ */ new Map();
	if (c.length > 0) for (let e of x) S.set(e, 1);
	let C = /* @__PURE__ */ new Map();
	for (let e of v) {
		let t = o.get(e).name, n = (S.get(t) ?? 0) + 1;
		S.set(t, n), C.set(e, n > 1 ? `${t} dup ${n}` : t);
	}
	let w = [], T = [], E = [], D = /* @__PURE__ */ new Map(), O = (e, t, n) => {
		D.set(e, w.length), w.push(e), T.push(t), E.push(n);
	}, k, A, j = null;
	if (c.length > 0) {
		let e = c.length, t = new Float64Array(e);
		for (let n = 0; n < e; n++) t[n] = a.getInt32(c[n], !0);
		Ma(t);
		let r = [];
		for (let n = 1; n < e; n++) {
			let e = t[n] - t[n - 1];
			e > 0 && e < 1e3 && r.push(e);
		}
		r.sort((e, t) => e - t);
		let i = r.length > 0 ? Aa(Float64Array.from(r)) : 40, o = Na(t, l, b, i), s = [0], u = o[0];
		for (let t = 1; t < e; t++) o[t] > u && (u = o[t], s.push(t));
		let d = s.length;
		k = new Float64Array(d);
		let f = new Int32Array(d), p = new Int32Array(d), m = new Int32Array(d), h = new Int32Array(d), g = new Int32Array(d), _ = new Int32Array(d), v = new Float64Array(d), y = new Float64Array(d), x = new Float64Array(d), S = [];
		for (let e = 0; e < d; e++) {
			let t = s[e], r = c[t];
			k[e] = o[t];
			let i = a.getUint32(r + 4, !0), l = a.getUint16(r + 12, !0), u = n[r + 14];
			f[e] = a.getInt32(r + 16, !0), p[e] = a.getInt32(r + 20, !0), m[e] = a.getInt32(r + 24, !0), h[e] = a.getInt32(r + 32, !0), g[e] = a.getInt32(r + 36, !0), _[e] = a.getInt32(r + 40, !0), v[e] = n[r + 51];
			let d = h[e], b = g[e], C = _[e], w = Math.sqrt(d * d + b * b + C * C) / 100;
			y[e] = w, x[e] = w * 3.6, u >= 2 && l > 1e3 && S.push(ha + l * 604800 + i / 1e3 - ga);
		}
		if (S.length > 0) {
			let e = S[Math.floor(S.length / 2)], t = new Date(Math.round(e * 1e3));
			Number.isNaN(t.getTime()) || (j = t.toISOString().replace(/\.\d{3}Z$/, "Z"));
		}
		let { lat: C, lon: w, alt: T } = Pa(f, p, m), E = Fa(C, w, h, g, _, y, k);
		A = k[0];
		for (let e = 0; e < d; e++) if (Number.isFinite(C[e]) && Math.abs(C[e]) > .001) {
			A = k[e];
			break;
		}
		let D = new Float64Array(d);
		for (let e = 0; e < d; e++) D[e] = (k[e] - A) / 1e3;
		O("Time", "s", D), O("GPS Speed", "km/h", x), O("GPS Latitude", "deg", C), O("GPS Longitude", "deg", w), O("GPS Altitude", "m", T), O("GPS Satellites", "", v), O("GPS_LateralAcc", "g", E);
	} else {
		if (y.size === 0) throw Error(`File '${t || "telemetry.xrk"}' contains no recorded telemetry samples.`);
		let e = -1, n = -1;
		for (let [t, r] of y.entries()) r.tcs.length > n && (n = r.tcs.length, e = t);
		k = y.get(e).tcs, A = k[0];
		let r = new Float64Array(k.length);
		for (let e = 0; e < k.length; e++) r[e] = (k[e] - A) / 1e3;
		O("Time", "s", r);
	}
	if (j === null && d.TMD) {
		let e = d.TMD.trim(), t = (d.TMT || "12:00:00").trim().split(":").map(Number), n = Number.isFinite(t[0]) ? t[0] : 12, r = Number.isFinite(t[1]) ? t[1] : 0, i = Number.isFinite(t[2]) ? Math.floor(t[2]) : 0, a = NaN, o = NaN, s = NaN, c = e.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), l = e.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
		if (c) a = Number(c[1]), o = Number(c[2]), s = Number(c[3]);
		else if (l) {
			let e = Number(l[1]), t = Number(l[2]);
			a = Number(l[3]), e > 12 ? (s = e, o = t) : (o = e, s = t);
		}
		if (Number.isFinite(a) && o >= 1 && o <= 12 && s >= 1 && s <= 31) {
			let e = new Date(Date.UTC(a, o - 1, s, n, r, i));
			Number.isNaN(e.getTime()) || (j = e.toISOString().replace(/\.\d{3}Z$/, "Z"));
		}
	}
	let M = k.length, N = !1, P = [];
	for (let e of v) {
		let t = y.get(e);
		if (!t) continue;
		let n = o.get(e), r = C.get(e), { tcs: i, vals: a } = t, s = i.length, c = pa[n.decoder], l = c ? c[1] : !1;
		(n.name === "Calculated_Gear" || n.name === "PreCalcGear") && (l = !1);
		let u = new Float64Array(M);
		if (s === 1) u.fill(a[0]);
		else if (l) {
			let e = 0, t = i[0], n = i[s - 1], r = a[0], o = a[s - 1];
			for (let c = 0; c < M; c++) {
				let l = k[c];
				if (l <= t) u[c] = r;
				else if (l >= n) u[c] = o;
				else {
					for (; e + 1 < s - 1 && i[e + 1] < l;) e++;
					let t = i[e], n = i[e + 1] - t;
					u[c] = n > 0 ? a[e] + (l - t) / n * (a[e + 1] - a[e]) : a[e];
				}
			}
		} else {
			let e = 0;
			for (let t = 0; t < M; t++) {
				let n = k[t];
				for (; e + 1 < s && i[e + 1] <= n;) e++;
				u[t] = a[e];
			}
		}
		O(r, n.unit, u);
		let d = r.toLowerCase().replace(/ /g, "_");
		d === "throttle" || d.includes("tps") || d.includes("throttle_blade") || d.includes("throttle_plate") || d.includes("throttle_pos") || d.includes("dbw_throttle") ? N = !0 : (d.includes("pedal_pos") || d.includes("pedalpos") || d.includes("pps") || d.includes("aps") || d.includes("accel_pedal")) && P.push({
			colName: r,
			chIdx: e
		});
	}
	let F = D.get("GPS Speed"), I = D.get("Time");
	if (F !== void 0 && I !== void 0 && M >= 200) {
		let e;
		for (let t = 0; t < w.length; t++) {
			let n = w[t].toLowerCase().trim();
			if (!n.startsWith("gps") && (n === "speed" || n === "vehicle speed" || n === "vehicle_speed" || n === "veh_speed" || n === "wheel speed" || n === "wheel_speed" || n === "can speed" || n === "can_speed")) {
				e = t;
				break;
			}
		}
		if (e !== void 0) {
			let t = T[e].toLowerCase().trim(), n = t === "mph" ? 1.609344 : t === "m/s" || t === "mps" ? 3.6 : 1, r = E[F], i = E[e], a = [];
			for (let e = 0; e < M; e++) {
				let t = r[e], o = i[e] * n;
				Number.isFinite(t) && Number.isFinite(o) && t > 50 && o > 50 && a.push(t / o);
			}
			if (a.length >= 200) {
				a.sort((e, t) => e - t);
				let e = Aa(Float64Array.from(a));
				if (e >= .95 && e <= 1.05) {
					let t = new Float64Array(M);
					for (let r = 0; r < M; r++) t[r] = i[r] * n * e;
					let a = E[I], o = [];
					for (let e = 1; e < M; e++) {
						let t = a[e] - a[e - 1];
						t > .004 && o.push(t);
					}
					o.sort((e, t) => e - t);
					let s = o.length > 0 ? Aa(Float64Array.from(o)) : .04, c = Math.min(12, Math.max(1, Math.round(.32 / s))), l = /* @__PURE__ */ new Map();
					for (let e = 0; e <= c; e++) {
						let n = M - e, i = 0, a = 0;
						for (let o = 0; o < n; o++) {
							let n = r[o + e], s = t[o];
							if (Number.isFinite(n) && Number.isFinite(s) && n > 50 && s > 50 && Math.abs(n - s) < 12) {
								let e = n - s;
								i += e * e, a++;
							}
						}
						a >= 150 && l.set(e, i / a);
					}
					if (l.has(0) && l.size >= 2) {
						let e = 0, t = l.get(0);
						for (let [n, r] of l.entries()) r < t && (t = r, e = n);
						if (e > 0 && t <= .92 * l.get(0)) for (let t of [
							"GPS Speed",
							"GPS Latitude",
							"GPS Longitude",
							"GPS Altitude",
							"GPS Satellites",
							"GPS_LateralAcc"
						]) {
							let n = D.get(t);
							if (n !== void 0) {
								let t = E[n], r = new Float64Array(M);
								r.set(t.subarray(e), 0);
								let i = t[M - 1];
								for (let t = M - e; t < M; t++) r[t] = i;
								E[n] = r;
							}
						}
					}
				}
			}
		}
	}
	if (!N && P.length > 0) for (let { colName: e, chIdx: t } of P) {
		let n = o.get(t);
		if (n.calibrated || n.unit !== "%") continue;
		let r = y.get(t).vals, i = [];
		for (let e = 0; e < r.length; e++) Number.isFinite(r[e]) && i.push(r[e]);
		if (i.length < 50) continue;
		i.sort((e, t) => e - t);
		let a = Float64Array.from(i), s = a[0], c = ja(a, 99.5), l = [];
		for (let e = 0; e < a.length; e++) a[e] > 70 && l.push(a[e]);
		if (s <= 5 && c >= 84 && c <= 90 && l.length >= 25 && c - Aa(Float64Array.from(l)) <= 1.5) {
			let t = D.get(e);
			if (t !== void 0) {
				let e = E[t], n = 100 / c;
				for (let t = 0; t < e.length; t++) e[t] = Math.min(100, Math.max(0, e[t] * n));
			}
		}
	}
	let L = Ia(u), R = [];
	if (L.length > 0) {
		for (let [, , e] of L) R.push((e - A) / 1e3);
		if (L.length === 1 && M > 1) {
			let e = R[0], t = E[D.get("Time")];
			if (e > 5 && e < t[M - 1] - 5) {
				let n = new Float64Array(M);
				for (let r = 0; r < M; r++) n[r] = t[r] < e ? 1 : 2;
				O("Lap", "#", n);
			}
		}
	}
	let z = null, B = null;
	for (let e = 0; e < w.length; e++) {
		let t = w[e].toLowerCase();
		if (z === null && (t.includes("water_temp") || t.includes("coolant") || t.includes("ect") || t.includes("engine_temp") || t.includes("water temp"))) {
			let t = E[e], n = [];
			for (let e = 0; e < t.length; e++) Number.isFinite(t[e]) && t[e] > 20 && t[e] < 150 && n.push(t[e]);
			if (n.length >= 10) {
				n.sort((e, t) => e - t);
				let t = Aa(Float64Array.from(n));
				z = T[e].toLowerCase() === "f" ? (t - 32) * (5 / 9) : t;
			}
		}
		if (B === null && (t.includes("temp_outside") || t.includes("outside_temp") || t.includes("ambient_temp") || t.includes("ext_temp") || t.includes("air_temp_ext"))) {
			let t = E[e], n = [];
			for (let e = 0; e < t.length; e++) Number.isFinite(t[e]) && t[e] > -15 && t[e] < 130 && n.push(t[e]);
			if (n.length >= 10) {
				n.sort((e, t) => e - t);
				let t = Aa(Float64Array.from(n)), r = T[e].toLowerCase(), i = r === "f" || r !== "c" && t > 55 ? (t - 32) * (5 / 9) : t;
				i >= -15 && i <= 55 && (B = i);
			}
		}
	}
	return {
		platform: i,
		headers: w,
		units: T,
		columns: E,
		rowCount: M,
		beaconMarkers: R,
		metadata: {
			vehicle: d.VEH || "",
			track: d.TRK || "",
			trackSf: f,
			racer: d.RCR || "",
			sessionType: d.VTY || "",
			championship: d.CMP || "",
			utcIso: j,
			coolantC: z,
			outsideTempC: B
		}
	};
}
// src/weatherCircuitEngine.ts
var Ra = [
	{
		id: "sonoma",
		name: "Sonoma Raceway",
		region: "Sonoma, CA",
		lat: 38.1615,
		lon: -122.4547,
		radiusKm: 4.5,
		icao: "KDVO / KAPC",
		stationName: "Gnoss Field / Napa County ASOS",
		elevationM: 14,
		defaultConfig: "Full Course (2.52 mi / 4.05 km)",
		configs: [{
			minM: 3800,
			maxM: 4300,
			label: "Full Course (2.52 mi / 3.96 km)"
		}, {
			minM: 2900,
			maxM: 3799,
			label: "NASCAR Chute (1.99 mi / 3.20 km)"
		}],
		typicalTempF: 78,
		typicalHumidityPct: 36,
		typicalWindMph: 10,
		typicalWindDirDeg: 290
	},
	{
		id: "thunderhill",
		name: "Thunderhill Raceway Park",
		region: "Willows, CA",
		lat: 39.5385,
		lon: -122.3312,
		radiusKm: 5,
		icao: "KWLW",
		stationName: "Willows-Glenn County AWOS",
		elevationM: 76,
		defaultConfig: "East 3-Mile (3.00 mi)",
		configs: [
			{
				minM: 6800,
				maxM: 9e3,
				label: "5-Mile Combined (5.00 mi)"
			},
			{
				minM: 4200,
				maxM: 5400,
				label: "East Bypass / Cyclone (3.00 mi)"
			},
			{
				minM: 2700,
				maxM: 3600,
				label: "West Track (2.00 mi)"
			}
		],
		typicalTempF: 76,
		typicalHumidityPct: 32,
		typicalWindMph: 7,
		typicalWindDirDeg: 330
	},
	{
		id: "laguna_seca",
		name: "WeatherTech Raceway Laguna Seca",
		region: "Monterey, CA",
		lat: 36.5844,
		lon: -121.7535,
		radiusKm: 4,
		icao: "KMRY",
		stationName: "Monterey Regional ASOS",
		elevationM: 250,
		defaultConfig: "Grand Prix Course (2.238 mi)",
		typicalTempF: 64,
		typicalHumidityPct: 62,
		typicalWindMph: 9,
		typicalWindDirDeg: 295
	},
	{
		id: "buttonwillow",
		name: "Buttonwillow Raceway Park",
		region: "Buttonwillow, CA",
		lat: 35.4906,
		lon: -119.5453,
		radiusKm: 5,
		icao: "KBFL",
		stationName: "Bakersfield Meadows Field ASOS",
		elevationM: 82,
		defaultConfig: "Config #13CW (2.68 mi)",
		configs: [{
			minM: 4e3,
			maxM: 4700,
			label: "Config #13CW (2.68 mi)"
		}, {
			minM: 3500,
			maxM: 3999,
			label: "The Circuit (2.56 mi)"
		}],
		typicalTempF: 79,
		typicalHumidityPct: 28,
		typicalWindMph: 7,
		typicalWindDirDeg: 315
	},
	{
		id: "willow_springs",
		name: "Willow Springs International Raceway",
		region: "Rosamond, CA",
		lat: 34.8722,
		lon: -118.2641,
		radiusKm: 4.5,
		icao: "KWJF",
		stationName: "General Wm. J. Fox Airfield ASOS",
		elevationM: 755,
		defaultConfig: "Big Willow (2.50 mi)",
		configs: [{
			minM: 3700,
			maxM: 4400,
			label: "Big Willow (2.50 mi)"
		}, {
			minM: 2200,
			maxM: 3100,
			label: "Streets of Willow (1.60 mi)"
		}],
		typicalTempF: 78,
		typicalHumidityPct: 22,
		typicalWindMph: 12,
		typicalWindDirDeg: 250
	},
	{
		id: "chuckwalla",
		name: "Chuckwalla Valley Raceway",
		region: "Desert Center, CA",
		lat: 33.7495,
		lon: -115.3256,
		radiusKm: 4.5,
		icao: "KBLH",
		stationName: "Blythe Airport ASOS",
		elevationM: 445,
		defaultConfig: "Full Course (2.68 mi)",
		typicalTempF: 82,
		typicalHumidityPct: 20,
		typicalWindMph: 8,
		typicalWindDirDeg: 270
	},
	{
		id: "ridge_mp",
		name: "Ridge Motorsports Park",
		region: "Shelton, WA",
		lat: 47.2546,
		lon: -123.1904,
		radiusKm: 4,
		icao: "KSHN",
		stationName: "Sanderson Field AWOS",
		elevationM: 108,
		defaultConfig: "Road Course (2.47 mi)",
		typicalTempF: 63,
		typicalHumidityPct: 58
	},
	{
		id: "portland_ir",
		name: "Portland International Raceway",
		region: "Portland, OR",
		lat: 45.5952,
		lon: -122.6946,
		radiusKm: 3.5,
		icao: "KPDX",
		stationName: "Portland Intl ASOS",
		elevationM: 9,
		defaultConfig: "Chicane Course (1.967 mi)",
		typicalTempF: 66,
		typicalHumidityPct: 55
	},
	{
		id: "pacific_raceways",
		name: "Pacific Raceways",
		region: "Kent, WA",
		lat: 47.3228,
		lon: -122.1422,
		radiusKm: 4,
		icao: "KRNT",
		stationName: "Renton Municipal ASOS",
		elevationM: 95,
		defaultConfig: "Road Course (2.25 mi)",
		typicalTempF: 64,
		typicalHumidityPct: 56
	},
	{
		id: "utah_mc",
		name: "Utah Motorsports Campus",
		region: "Grantsville, UT",
		lat: 40.5796,
		lon: -112.3806,
		radiusKm: 5,
		icao: "KTVY",
		stationName: "Bolinder Field-Tooele Valley AWOS",
		elevationM: 1320,
		defaultConfig: "Outer Loop (4.486 mi)",
		configs: [
			{
				minM: 6500,
				maxM: 7600,
				label: "Outer Loop (4.486 mi)"
			},
			{
				minM: 4500,
				maxM: 5400,
				label: "Perimeter Course (3.048 mi)"
			},
			{
				minM: 3100,
				maxM: 3800,
				label: "East / West Course (2.20 mi)"
			}
		],
		typicalTempF: 73,
		typicalHumidityPct: 26
	},
	{
		id: "podium_club",
		name: "Podium Club at Attesa",
		region: "Casa Grande, AZ",
		lat: 32.8639,
		lon: -111.8358,
		radiusKm: 4.5,
		icao: "KCGZ",
		stationName: "Casa Grande Municipal AWOS",
		elevationM: 425,
		defaultConfig: "Full Circuit (2.32 mi)",
		typicalTempF: 84,
		typicalHumidityPct: 21
	},
	{
		id: "inde_ranch",
		name: "Inde Motorsports Ranch",
		region: "Willcox, AZ",
		lat: 32.3372,
		lon: -109.9419,
		radiusKm: 4.5,
		icao: "KALK",
		stationName: "Sierra Vista / Cochise AWOS",
		elevationM: 1275,
		defaultConfig: "Full Course (2.75 mi)",
		typicalTempF: 79,
		typicalHumidityPct: 24
	},
	{
		id: "high_plains",
		name: "High Plains Raceway",
		region: "Deer Trail, CO",
		lat: 39.7405,
		lon: -103.8903,
		radiusKm: 4.5,
		icao: "KLIC",
		stationName: "Limon Municipal ASOS",
		elevationM: 1512,
		defaultConfig: "Full Course (2.55 mi)",
		typicalTempF: 72,
		typicalHumidityPct: 27
	},
	{
		id: "pueblo_mp",
		name: "Pueblo Motorsports Park",
		region: "Pueblo, CO",
		lat: 38.2856,
		lon: -104.7003,
		radiusKm: 4,
		icao: "KPUB",
		stationName: "Pueblo Memorial ASOS",
		elevationM: 1470,
		defaultConfig: "Road Course (2.20 mi)",
		typicalTempF: 75,
		typicalHumidityPct: 25
	},
	{
		id: "cota",
		name: "Circuit of the Americas (COTA)",
		region: "Austin, TX",
		lat: 30.1328,
		lon: -97.6411,
		radiusKm: 5,
		icao: "KAUS",
		stationName: "Austin-Bergstrom Intl ASOS",
		elevationM: 162,
		defaultConfig: "Grand Prix Circuit (3.426 mi)",
		typicalTempF: 81,
		typicalHumidityPct: 52
	},
	{
		id: "msr_cresson",
		name: "Motorsport Ranch Cresson",
		region: "Cresson, TX",
		lat: 32.5332,
		lon: -97.6493,
		radiusKm: 4.5,
		icao: "KGDJ",
		stationName: "Granbury Regional AWOS",
		elevationM: 255,
		defaultConfig: "3.1-Mile Combined / 1.7-Mile",
		typicalTempF: 80,
		typicalHumidityPct: 48
	},
	{
		id: "eagles_canyon",
		name: "Eagles Canyon Raceway",
		region: "Decatur, TX",
		lat: 33.4383,
		lon: -97.4328,
		radiusKm: 4.5,
		icao: "KLUD",
		stationName: "Decatur Municipal AWOS",
		elevationM: 295,
		defaultConfig: "Full Course (2.70 mi)",
		typicalTempF: 79,
		typicalHumidityPct: 46
	},
	{
		id: "hallett",
		name: "Hallett Motor Racing Circuit",
		region: "Jennings, OK",
		lat: 36.2217,
		lon: -96.4589,
		radiusKm: 4,
		icao: "KBVO",
		stationName: "Bartlesville / Tulsa ASOS",
		elevationM: 252,
		defaultConfig: "Road Course (1.80 mi)",
		typicalTempF: 77,
		typicalHumidityPct: 52
	},
	{
		id: "ozarks_ir",
		name: "Ozarks International Raceway",
		region: "Gravois Mills, MO",
		lat: 38.1872,
		lon: -92.8364,
		radiusKm: 5,
		icao: "KAIZ",
		stationName: "Lee C. Fine Memorial AWOS",
		elevationM: 265,
		defaultConfig: "Outer Circuit (3.97 mi)",
		typicalTempF: 74,
		typicalHumidityPct: 55
	},
	{
		id: "road_america",
		name: "Road America",
		region: "Elkhart Lake, WI",
		lat: 43.7979,
		lon: -87.9897,
		radiusKm: 5.5,
		icao: "KSBM",
		stationName: "Sheboygan County Memorial ASOS",
		elevationM: 288,
		defaultConfig: "Full Circuit (4.048 mi)",
		typicalTempF: 68,
		typicalHumidityPct: 58
	},
	{
		id: "autobahn_cc",
		name: "Autobahn Country Club",
		region: "Joliet, IL",
		lat: 41.4547,
		lon: -88.1281,
		radiusKm: 4.5,
		icao: "KLOT",
		stationName: "Lewis University AWOS",
		elevationM: 185,
		defaultConfig: "Full / South Circuit",
		typicalTempF: 71,
		typicalHumidityPct: 56
	},
	{
		id: "gingerman",
		name: "GingerMan Raceway",
		region: "South Haven, MI",
		lat: 42.4086,
		lon: -86.1381,
		radiusKm: 4,
		icao: "KLWA",
		stationName: "South Haven Area Regional AWOS",
		elevationM: 204,
		defaultConfig: "Full Course (2.14 mi)",
		typicalTempF: 69,
		typicalHumidityPct: 60
	},
	{
		id: "mid_ohio",
		name: "Mid-Ohio Sports Car Course",
		region: "Lexington, OH",
		lat: 40.6894,
		lon: -82.6365,
		radiusKm: 4.5,
		icao: "KMFD",
		stationName: "Mansfield Lahm Regional ASOS",
		elevationM: 380,
		defaultConfig: "Club / Pro Course (2.258 mi)",
		typicalTempF: 71,
		typicalHumidityPct: 58
	},
	{
		id: "ims_indy",
		name: "Indianapolis Motor Speedway",
		region: "Speedway, IN",
		lat: 39.795,
		lon: -86.2347,
		radiusKm: 4.5,
		icao: "KEYE",
		stationName: "Eagle Creek Airpark ASOS",
		elevationM: 223,
		defaultConfig: "Grand Prix Road Course (2.439 mi)",
		typicalTempF: 73,
		typicalHumidityPct: 56
	},
	{
		id: "ncm_mp",
		name: "NCM Motorsports Park",
		region: "Bowling Green, KY",
		lat: 37.0031,
		lon: -86.3686,
		radiusKm: 4.5,
		icao: "KBWG",
		stationName: "Bowling Green-Warren County ASOS",
		elevationM: 165,
		defaultConfig: "Grand Full Course (3.15 mi)",
		typicalTempF: 76,
		typicalHumidityPct: 58
	},
	{
		id: "barber_mp",
		name: "Barber Motorsports Park",
		region: "Leeds, AL",
		lat: 33.5326,
		lon: -86.6196,
		radiusKm: 4,
		icao: "KBHM",
		stationName: "Birmingham-Shuttlesworth ASOS",
		elevationM: 196,
		defaultConfig: "Road Course (2.38 mi)",
		typicalTempF: 78,
		typicalHumidityPct: 60
	},
	{
		id: "road_atlanta",
		name: "Michelin Raceway Road Atlanta",
		region: "Braselton, GA",
		lat: 34.1458,
		lon: -83.8172,
		radiusKm: 4.5,
		icao: "KGVL",
		stationName: "Lee Gilmer Memorial ASOS",
		elevationM: 325,
		defaultConfig: "Grand Prix Course (2.54 mi)",
		typicalTempF: 76,
		typicalHumidityPct: 58
	},
	{
		id: "roebling_road",
		name: "Roebling Road Raceway",
		region: "Bloomingdale, GA",
		lat: 32.1678,
		lon: -81.3208,
		radiusKm: 4,
		icao: "KSAV",
		stationName: "Savannah/Hilton Head ASOS",
		elevationM: 18,
		defaultConfig: "Road Course (2.02 mi)",
		typicalTempF: 80,
		typicalHumidityPct: 64
	},
	{
		id: "cmp_kershaw",
		name: "Carolina Motorsports Park",
		region: "Kershaw, SC",
		lat: 34.4878,
		lon: -80.5653,
		radiusKm: 4,
		icao: "KCDN",
		stationName: "Woodward Field AWOS",
		elevationM: 138,
		defaultConfig: "Full Course (2.279 mi)",
		typicalTempF: 78,
		typicalHumidityPct: 58
	},
	{
		id: "vir",
		name: "VIRginia International Raceway",
		region: "Alton, VA",
		lat: 36.5673,
		lon: -79.2064,
		radiusKm: 5.5,
		icao: "KDAN",
		stationName: "Danville Regional ASOS",
		elevationM: 145,
		defaultConfig: "Full Course (3.27 mi)",
		configs: [
			{
				minM: 6200,
				maxM: 7100,
				label: "Grand Course (4.10 mi)"
			},
			{
				minM: 4800,
				maxM: 5800,
				label: "Full Course (3.27 mi)"
			},
			{
				minM: 3300,
				maxM: 4100,
				label: "North Course (2.25 mi)"
			}
		],
		typicalTempF: 75,
		typicalHumidityPct: 58
	},
	{
		id: "summit_point",
		name: "Summit Point Motorsports Park",
		region: "Summit Point, WV",
		lat: 39.2439,
		lon: -77.9736,
		radiusKm: 4.5,
		icao: "KMRB",
		stationName: "Eastern WV Regional ASOS",
		elevationM: 182,
		defaultConfig: "Summit Point Main (2.00 mi)",
		typicalTempF: 72,
		typicalHumidityPct: 57
	},
	{
		id: "pitt_race",
		name: "Pittsburgh International Race Complex",
		region: "Wampum, PA",
		lat: 40.8406,
		lon: -80.3458,
		radiusKm: 4.5,
		icao: "KBVI",
		stationName: "Beaver County AWOS",
		elevationM: 335,
		defaultConfig: "Full Track (2.78 mi)",
		typicalTempF: 70,
		typicalHumidityPct: 58
	},
	{
		id: "watkins_glen",
		name: "Watkins Glen International",
		region: "Watkins Glen, NY",
		lat: 42.3369,
		lon: -76.9272,
		radiusKm: 5,
		icao: "KELM",
		stationName: "Elmira Corning Regional ASOS",
		elevationM: 465,
		defaultConfig: "Grand Prix Boot (3.40 mi)",
		configs: [{
			minM: 5100,
			maxM: 5900,
			label: "Grand Prix Boot (3.40 mi)"
		}, {
			minM: 3700,
			maxM: 4300,
			label: "Short / NASCAR Course (2.45 mi)"
		}],
		typicalTempF: 68,
		typicalHumidityPct: 58
	},
	{
		id: "lime_rock",
		name: "Lime Rock Park",
		region: "Lakeville, CT",
		lat: 41.9281,
		lon: -73.3839,
		radiusKm: 4,
		icao: "KPOU",
		stationName: "Hudson Valley Regional ASOS",
		elevationM: 175,
		defaultConfig: "Classic Course (1.53 mi)",
		typicalTempF: 69,
		typicalHumidityPct: 58
	},
	{
		id: "njmp",
		name: "New Jersey Motorsports Park",
		region: "Millville, NJ",
		lat: 39.3606,
		lon: -75.0706,
		radiusKm: 4.5,
		icao: "KMIV",
		stationName: "Millville Municipal ASOS",
		elevationM: 23,
		defaultConfig: "Thunderbolt (2.25 mi)",
		configs: [{
			minM: 3350,
			maxM: 3950,
			label: "Thunderbolt (2.25 mi)"
		}, {
			minM: 2800,
			maxM: 3349,
			label: "Lightning (1.90 mi)"
		}],
		typicalTempF: 73,
		typicalHumidityPct: 59
	},
	{
		id: "sebring",
		name: "Sebring International Raceway",
		region: "Sebring, FL",
		lat: 27.4547,
		lon: -81.3483,
		radiusKm: 5.5,
		icao: "KSEF",
		stationName: "Sebring Regional AWOS",
		elevationM: 19,
		defaultConfig: "Full Course (3.74 mi)",
		typicalTempF: 83,
		typicalHumidityPct: 64
	},
	{
		id: "daytona",
		name: "Daytona International Speedway",
		region: "Daytona Beach, FL",
		lat: 29.1856,
		lon: -81.0694,
		radiusKm: 5,
		icao: "KDAB",
		stationName: "Daytona Beach Intl ASOS",
		elevationM: 10,
		defaultConfig: "Road Course (3.56 mi)",
		typicalTempF: 81,
		typicalHumidityPct: 66
	},
	{
		id: "homestead",
		name: "Homestead-Miami Speedway",
		region: "Homestead, FL",
		lat: 25.4519,
		lon: -80.4086,
		radiusKm: 4.5,
		icao: "KHST",
		stationName: "Homestead ARB ASOS",
		elevationM: 2,
		defaultConfig: "Road Course (2.21 mi)",
		typicalTempF: 84,
		typicalHumidityPct: 68
	}
], za = Math.PI / 180;
function Ba(e, t, n, r) {
	let i = (n - e) * za, a = (r - t) * za, o = Math.sin(i / 2) * Math.sin(i / 2) + Math.cos(e * za) * Math.cos(n * za) * Math.sin(a / 2) * Math.sin(a / 2);
	return 12742 * Math.atan2(Math.sqrt(o), Math.sqrt(1 - o));
}
function Va(e, t, n) {
	let r = null, i = Infinity;
	for (let n of Ra) {
		let a = Ba(e, t, n.lat, n.lon);
		a < i && (i = a, r = n);
	}
	if (r && i <= r.radiusKm) {
		let e = r.defaultConfig;
		if (n && r.configs) {
			let t = r.configs.find((e) => n >= e.minM && n <= e.maxM);
			t && (e = t.label);
		}
		return {
			spec: r,
			distanceKm: i,
			resolvedConfig: e,
			formattedTrackName: `${r.name} (${e})`
		};
	}
	let a = n ? ` (${n.toFixed(0)} m)` : "";
	return {
		spec: null,
		distanceKm: i,
		resolvedConfig: n ? `${(n / 1609.344).toFixed(2)} mi GPS Loop` : "GPS Surveyed Circuit",
		formattedTrackName: `GPS Surveyed Circuit${a}`
	};
}
var Ha = [
	"N",
	"NNE",
	"NE",
	"ENE",
	"E",
	"ESE",
	"SE",
	"SSE",
	"S",
	"SSW",
	"SW",
	"WSW",
	"W",
	"WNW",
	"NW",
	"NNW"
];
function Ua(e) {
	if (e == null || !Number.isFinite(e)) return null;
	let t = (e % 360 + 360) % 360;
	return Ha[Math.round(t / 22.5) % 16];
}
// private_offline/offlineEngine.ts
var Wa = U, Ga = 9.80665, Ka = .45359237, qa = 745.699872, Ja = 6371e3, Q = Math.PI / 180, Ya = " · weak GPS: satellite check relaxed", Xa = "GPS signal too weak to measure power: every full-throttle straightaway sample in this file was logged with fewer than 10 GPS satellites, and TrackDyno needs at least 10 for accurate speed and road grade. Check that the GPS antenna has a clear view of the sky and upload a session with a stronger GPS lock.", Za = {
	street: .015,
	hoosier_rces: .0185,
	r_comp_200tw: .0195,
	slick: .022
}, Qa = {
	street: .0016,
	hoosier_rces: .0025,
	r_comp_200tw: .0028,
	slick: .0032
}, $a = 27.7778, eo = .6, to = 15;
function no(e) {
	return Math.max(75, Math.round(15 * Math.max(e, 1)));
}
function ro(e) {
	let t = .37699112 * Math.max(e, 10);
	return Number((.0485 + 185e-6 * t * t).toFixed(4));
}
var io = null, ao = null;
function oo() {
	io = null, ao = null;
}
function so() {
	return Wa.catalog;
}
function co(e, t, n) {
	return W(e, t, n);
}
function lo(e) {
	return Wa.catalog.classes.find((t) => t.id === e) || Wa.catalog.classes.find((e) => e.id === "ST4");
}
function uo(e) {
	return Wa.catalog.chassis_list.find((t) => t.id === e) || Wa.catalog.chassis_list[0];
}
function fo(e) {
	let t = Wa.presets[e] || Wa.presets.sonoma_vbox_34laps, n = typeof t.track_map == "string" ? Wa.shared_sonoma_track_map : t.track_map;
	return JSON.parse(JSON.stringify({
		...t,
		track_map: n
	}));
}
function po(e) {
	try {
		let t = fo(e);
		if (!t.track_map || t.track_map.length === 0) return null;
		let n = t.track_map[Math.floor(t.track_map.length / 2)];
		return {
			latDeg: n.lat_deg,
			lonDeg: n.lon_deg,
			altitudeM: n.altitude_m,
			trackLengthM: t.track_length_m,
			sessionTimestampUtc: "2026-07-19T22:00:00Z"
		};
	} catch {
		return null;
	}
}
function mo(e, t, n, r) {
	let i = [...e].sort((e, t) => e - t);
	if (i.length === 0) return {
		mode: "all",
		selectedLapNums: [],
		label: "All Flying Laps"
	};
	let a = t || "all";
	if (a === "last_5_scale") {
		let e = i.slice(-Math.min(5, i.length)), t = e.length > 1 ? `L${e[0]}–L${e[e.length - 1]}` : `L${e[0]}`;
		return {
			mode: a,
			selectedLapNums: e,
			label: `Last ${e.length} Scale Laps (${t})`
		};
	}
	if (a === "first_5") {
		let e = i.slice(0, Math.min(5, i.length)), t = e.length > 1 ? `L${e[0]}–L${e[e.length - 1]}` : `L${e[0]}`;
		return {
			mode: a,
			selectedLapNums: e,
			label: `First ${e.length} Cool Laps (${t})`
		};
	}
	if (a === "custom") {
		let e = typeof n == "number" && Number.isFinite(n) ? n : i[0], t = typeof r == "number" && Number.isFinite(r) ? r : i[i.length - 1], o = Math.min(e, t), s = Math.max(e, t), c = i.filter((e) => e >= o && e <= s);
		c.length === 0 && (c = [i.reduce((e, t) => Math.abs(t - o) < Math.abs(e - o) ? t : e)]);
		let l = c.length > 1 ? `L${c[0]}–L${c[c.length - 1]}` : `L${c[0]}`;
		return {
			mode: a,
			selectedLapNums: c,
			label: `Custom Laps (${l})`
		};
	}
	let o = i.length > 1 ? `L${i[0]}–L${i[i.length - 1]}` : `L${i[0]}`;
	return {
		mode: "all",
		selectedLapNums: i,
		label: `All ${i.length} Flying Laps (${o})`
	};
}
function ho(e, t, n) {
	let r = [], i = n.length > 0 ? n : [
		2,
		5,
		8,
		12,
		16
	], a = 1337, o = () => (a = a * 1664525 + 1013904223 >>> 0, a / 4294967296);
	for (let n of e) {
		let e = [];
		n.gear3_whp !== null && n.gear3_count > 0 && e.push({
			gear: 3,
			whp: n.gear3_whp,
			cnt: n.gear3_count
		}), n.gear4_whp !== null && n.gear4_count > 0 && e.push({
			gear: 4,
			whp: n.gear4_whp,
			cnt: n.gear4_count
		}), n.gear5_whp !== null && n.gear5_count > 0 && e.push({
			gear: 5,
			whp: n.gear5_whp,
			cnt: n.gear5_count
		}), e.length === 0 && e.push({
			gear: 4,
			whp: n.whp,
			cnt: n.sample_count
		});
		let a = Math.min(8.5, Math.max(2.2, n.p_spec_se_w_kg * Math.sqrt(Math.max(4, Math.min(25, n.sample_count)))));
		for (let s of e) {
			let e = Math.min(7, Math.max(2, Math.round(s.cnt / 35))), c = t > 0 ? s.whp / t : n.p_spec_w_kg;
			for (let l = 0; l < e; l++) {
				let e = Math.max(1e-4, o()), l = o(), u = Math.max(-2.1, Math.min(2.1, Math.sqrt(-2 * Math.log(e)) * Math.cos(2 * Math.PI * l))), d = Math.round((o() - .5) * 210), f = Math.max(3500, n.rpm + d), p = c + u * a * .55, m = p * t, h = m * 5252.1131 / f, g = i[Math.floor(o() * i.length)];
				r.push({
					rpm: f,
					p_spec_w_kg: Number(p.toFixed(2)),
					whp: Number(m.toFixed(1)),
					wtq_lbft: Number(h.toFixed(1)),
					gear: s.gear,
					lap: g
				});
			}
		}
	}
	return r;
}
function go(e, t, n, r, i) {
	let a = e.filter((e) => e.is_flying), o = a.length > 0 ? a : e, s = o.length > 0 ? o.reduce((e, t) => t.lap_time_s < e.lap_time_s ? t : e) : {
		lap_number: 1,
		lap_time_s: 110,
		lap_time_formatted: "1:50.00",
		distance_error_pct: .05,
		top_speed_mph: 120
	}, c = o.length > 0 ? o.reduce((e, t) => e + t.lap_time_s, 0) / o.length : s.lap_time_s, l = Math.floor(c / 60), u = c - l * 60, d = `${l}:${u < 10 ? "0" : ""}${u.toFixed(2)}`, f = o.length > 0 ? o.map((e) => Math.abs(e.distance_error_pct)).sort((e, t) => e - t)[Math.floor(o.length / 2)] : .08, p = o.length > 0 ? Math.max(...o.map((e) => Math.abs(e.distance_error_pct))) : .12, m = i ?? f, h = r ?? Math.max(p, Math.abs(m)), g = n.find((e) => e.gate_id === "GATE-05"), _ = g?.status === "FAIL" ? "FLAGGED" : g?.status === "WARN" ? "WARN" : "VERIFIED", v = [];
	if (o.length <= 5) for (let e = 0; e < o.length; e++) v.push(e);
	else for (let e = 0; e < 5; e++) v.push(Math.round(e * (o.length - 1) / 4));
	return {
		fastest_flying_lap_num: s.lap_number,
		fastest_flying_lap_s: Number(s.lap_time_s.toFixed(2)),
		fastest_flying_lap_formatted: s.lap_time_formatted,
		mean_flying_lap_s: Number(c.toFixed(2)),
		mean_flying_lap_formatted: d,
		gps_circuit_length_m: Number(t.toFixed(1)),
		gps_circuit_length_mi: Number((t / 1609.344).toFixed(2)),
		wot_gps_speed_max_dev_pct: Number(h.toFixed(2)),
		wot_gps_speed_median_dev_pct: Number(m.toFixed(2)),
		forensic_status: _,
		sample_flying_laps: v.map((e) => ({
			lap_number: o[e].lap_number,
			lap_time_formatted: o[e].lap_time_formatted,
			top_speed_mph: o[e].top_speed_mph,
			distance_error_pct: o[e].distance_error_pct
		}))
	};
}
function _o(e, t) {
	let n = performance.now(), r = JSON.parse(JSON.stringify(e)), i = uo(t.chassis_id), a = lo(t.target_class), { saeCf: o, stdCf: s, dinCf: c, rhoAir: l } = co(t.ambient_temp_f, t.baro_inhg, t.humidity_pct), u = t.scale_weight_lbs * Ka, d = u / qa * o, f = 1 / (1 - i.drivetrain_loss_pct / 100), p = e.compliance.scale_weight_lbs * Ka, m = e.compliance.air_density_kg_m3 || l, h = p / qa * e.compliance.sae_j1349_factor, g = e.tire_compound || "r_comp_200tw", _ = typeof e.crr_used == "number" && e.crr_used > 0 ? e.crr_used : .0195, v = Qa[g] ?? .0028, y = typeof e.wind_applied_mph == "number" ? e.wind_applied_mph : 0, b = typeof e.wind_applied_dir_deg == "number" ? e.wind_applied_dir_deg : null, x = t.tire_compound || e.tire_compound || i.default_tire_compound || "r_comp_200tw", S = Za[x] ?? .0195, C = Qa[x] ?? .0028, w = typeof t.cda_override_m2 == "number" && t.cda_override_m2 > .2, T = w ? t.cda_override_m2 : i.cda_ref_m2, E = typeof t.cda_bound_pct == "number" ? t.cda_bound_pct : i.default_cda_bound_pct ?? .14, D = Math.max(0, Math.min(.5, E)), O = typeof t.wind_speed_mph == "number" && Number.isFinite(t.wind_speed_mph) && t.wind_speed_mph > 0 ? t.wind_speed_mph : 0, k = typeof t.wind_dir_deg == "number" && Number.isFinite(t.wind_dir_deg) ? (t.wind_dir_deg % 360 + 360) % 360 : null, A = 0, j = 0;
	if (r.track_map && r.track_map.length >= 4) {
		let e = 0, t = 0, n = 0;
		for (let i = 1; i < r.track_map.length - 1; i++) {
			let a = r.track_map[i], o = a.wot_count > 0 ? a.wot_count : +!!a.is_wot_zone;
			if (o <= 0) continue;
			let s = r.track_map[i + 1].x_m - r.track_map[i - 1].x_m, c = r.track_map[i + 1].y_m - r.track_map[i - 1].y_m, l = Math.hypot(s, c);
			l < .5 || (e += s / l * o, t += c / l * o, n += o);
		}
		n > 0 && (A = e / n, j = t / n);
	}
	let M = (e, t, n, r, i, a) => {
		if (i <= 0 || a === null) return t;
		let o = i * .44704 * eo, s = a * Q, c = o * (r * Math.cos(s) + n * Math.sin(s)), l = Math.max(e, .5), u = Math.max(.5, l + c) / l;
		return t * u * u;
	}, N = r.gear_clusters.find((e) => e.gear === 4), P = r.gear_clusters.find((e) => e.gear === 3), F = r.gear_clusters.find((e) => e.gear === 5), I = N?.rpm_per_kmh || 43.06, L = P?.rpm_per_kmh || 58.6, R = F?.rpm_per_kmh || 34.59, z = 0, B = 0, V = 0, H = 0, U = 0;
	for (let t of e.dyno_bins) {
		if (t.rpm < 5250 || t.rpm >= 7750 || t.sample_count <= 0) continue;
		let e = typeof t.v_mean_ms == "number" && t.v_mean_ms > 1 ? t.v_mean_ms : t.rpm / I / 3.6, n = typeof t.v_cube_mean == "number" && t.v_cube_mean > 1 ? t.v_cube_mean : e ** 3, r = typeof t.hdg_sin == "number" ? t.hdg_sin : A, i = typeof t.hdg_cos == "number" ? t.hdg_cos : j;
		if (H += t.sample_count * M(e, n, r, i, y, b), U += t.sample_count * M(e, n, r, i, O, k), t.gear3_count >= 5 && t.gear4_count >= 5) {
			let e = t.rpm / L / 3.6, n = t.rpm / I / 3.6, a = typeof t.gear3_hdg_sin == "number" ? t.gear3_hdg_sin : r, o = typeof t.gear3_hdg_cos == "number" ? t.gear3_hdg_cos : i, s = typeof t.gear4_hdg_sin == "number" ? t.gear4_hdg_sin : r, c = typeof t.gear4_hdg_cos == "number" ? t.gear4_hdg_cos : i, l = t.gear3_count * t.gear4_count / (t.gear3_count + t.gear4_count), u = M(n, n ** 3, s, c, y, b) - M(e, e ** 3, a, o, y, b), d = M(n, n ** 3, s, c, O, k) - M(e, e ** 3, a, o, O, k);
			u > 10 && d > 10 && (z += l * u, B += l * d, V++);
		}
	}
	let W = V >= 2 && z > .001 && B > .001 ? z / B : H > .001 && U > .001 ? H / U : 1, G = e.k_aero_unconstrained_m_inv * p / Math.max(.5 * m, 1e-6) * W, ee = .5 * l * G / Math.max(u, 1), te = .5 * l * T / Math.max(u, 1), ne = Math.max((1 - D) * te, Math.min((1 + D) * te, ee)), K = t.bound_cda_prior ? w ? .65 * te + .35 * ne : .35 * te + .65 * ne : Math.max(0, ee), q = K * u / Math.max(.5 * l, 1e-6), J = t.scale_weight_lbs - e.compliance.scale_weight_lbs;
	r.laps = r.laps.map((e) => ({
		...e,
		estimated_mass_lbs: Number((e.estimated_mass_lbs + J).toFixed(1))
	}));
	let Y = r.laps.filter((e) => e.is_flying), re = mo(Y.map((e) => e.lap_number), t.lap_window_mode, t.lap_range_start, t.lap_range_end), ie = new Set(re.selectedLapNums), ae = Y.filter((e) => ie.has(e.lap_number)), X = 1;
	if (re.mode !== "all" && !t.use_dynamic_fuel_mass && Y.length >= 4 && ae.length > 0) {
		let e = Y.reduce((e, t) => e + t.estimated_mass_lbs, 0) / Y.length, t = ae.reduce((e, t) => e + t.estimated_mass_lbs, 0) / ae.length;
		t > 500 && (X = Math.max(.96, Math.min(1.04, e / t)));
	}
	let oe = r.compliance.peak_rpm, se = -Infinity;
	r.dyno_bins = r.dyno_bins.map((t) => {
		let n = typeof t.v_mean_ms == "number" && t.v_mean_ms > 1 ? t.v_mean_ms : t.rpm / I / 3.6, r = typeof t.v_cube_mean == "number" && t.v_cube_mean > 1 ? t.v_cube_mean : n ** 3, i = typeof t.hdg_sin == "number" ? t.hdg_sin : A, a = typeof t.hdg_cos == "number" ? t.hdg_cos : j, o = e.k_aero_m_inv * M(n, r, i, a, y, b), s = K * M(n, r, i, a, O, k), c = (S - _) * Ga * n + (C - v) * Ga * (r / ($a * $a)), l = (t.p_spec_w_kg - o + s + c) * X;
		t.sample_count >= 10 && l > se && (se = l, oe = t.rpm);
		let u = l * d, p = 1.96 * t.p_spec_se_w_kg * d, m = (n, r, o, s) => {
			if (n === null || h <= 0) return null;
			let c = n / h, l = t.rpm / r / 3.6, u = l ** 3, f = typeof o == "number" ? o : i, p = typeof s == "number" ? s : a, m = e.k_aero_m_inv * M(l, u, f, p, y, b), g = K * M(l, u, f, p, O, k), x = (S - _) * Ga * l + (C - v) * Ga * (u / ($a * $a));
			return Number(((c - m + g + x) * X * d).toFixed(1));
		}, g = m(t.gear3_whp, L, t.gear3_hdg_sin, t.gear3_hdg_cos), x = m(t.gear4_whp, I, t.gear4_hdg_sin, t.gear4_hdg_cos), w = m(t.gear5_whp, R, t.gear5_hdg_sin, t.gear5_hdg_cos), T = 5252.1131 / Math.max(t.rpm, 1), E = u * f;
		return {
			...t,
			p_spec_w_kg: Number(l.toFixed(2)),
			whp: Number(u.toFixed(1)),
			whp_ci_low: Number((u - p).toFixed(1)),
			whp_ci_high: Number((u + p).toFixed(1)),
			bhp: Number(E.toFixed(1)),
			wtq_lbft: Number((u * T).toFixed(1)),
			wtq_ci_low: Number(((u - p) * T).toFixed(1)),
			wtq_ci_high: Number(((u + p) * T).toFixed(1)),
			ctq_lbft: Number((E * T).toFixed(1)),
			gear3_whp: g,
			gear3_wtq: g === null ? null : Number((g * T).toFixed(1)),
			gear4_whp: x,
			gear4_wtq: x === null ? null : Number((x * T).toFixed(1)),
			gear5_whp: w,
			gear5_wtq: w === null ? null : Number((w * T).toFixed(1))
		};
	});
	let ce = [
		-2e3,
		-1500,
		-1e3,
		-500,
		0,
		500
	].map((e) => oe + e);
	if (r.dyno_bins = r.dyno_bins.map((e) => ({
		...e,
		is_nasa_6pt: ce.includes(e.rpm)
	})), r.dyno_bins.length >= 3) {
		let e = r.dyno_bins.map((e) => e.rpm), t = r.dyno_bins.map((e) => e.p_spec_w_kg), n = r.dyno_bins.map((e) => e.p_spec_se_w_kg), i = Po(e, t), a = Po(e, n), o = e[0], s = e[e.length - 1], c = Math.floor(o / 50) * 50, l = [];
		for (let e = c; e <= s; e += 50) {
			if (e < o) continue;
			let t = i(e), n = Math.max(.2, a(e)), r = t * d, s = 1.96 * n * d, c = r * f, u = 5252.1131 / Math.max(e, 1);
			l.push({
				rpm: e,
				p_spec_w_kg: Number(t.toFixed(2)),
				whp: Number(r.toFixed(1)),
				whp_ci_low: Number((r - s).toFixed(1)),
				whp_ci_high: Number((r + s).toFixed(1)),
				bhp: Number(c.toFixed(1)),
				wtq_lbft: Number((r * u).toFixed(1)),
				wtq_ci_low: Number(((r - s) * u).toFixed(1)),
				wtq_ci_high: Number(((r + s) * u).toFixed(1)),
				ctq_lbft: Number((c * u).toFixed(1)),
				is_nasa_6pt: ce.includes(e)
			});
		}
		r.dyno_smooth_50rpm = l;
	}
	let le = r.dyno_bins.find((e) => e.rpm === oe) || r.dyno_bins[r.dyno_bins.length - 1], ue = le ? le.p_spec_w_kg : r.compliance.peak_spec_w_kg, de = le ? le.p_spec_se_w_kg : r.compliance.peak_spec_se_w_kg, fe = [];
	for (let e of ce) {
		let t = r.dyno_bins.find((t) => t.rpm === e);
		if (t) fe.push(t.p_spec_w_kg);
		else if (r.dyno_smooth_50rpm.length > 0) {
			let t = r.dyno_smooth_50rpm[0];
			for (let n of r.dyno_smooth_50rpm) Math.abs(n.rpm - e) < Math.abs(t.rpm - e) && (t = n);
			fe.push(t.p_spec_w_kg);
		}
	}
	let pe = fe.length > 0 ? fe.reduce((e, t) => e + t, 0) / fe.length : ue, me = ue * d, he = pe * d, ge = Math.round(me), _e = Math.round(he), ve = t.filing_mode === "nasa_6pt" ? he : me, ye = t.filing_mode === "nasa_6pt" ? _e : ge, be = t.scale_weight_lbs / Math.max(ye, 1), xe = be + t.mod_factor, Se = xe - a.min_wt_hp, Ce = Math.max(a.pass_with_rounding - t.mod_factor, 1), we = t.scale_weight_lbs / Ce;
	r.anticheat_gates = r.anticheat_gates.map((e) => e.gate_id === "GATE-01" ? {
		...e,
		threshold_label: `Sub-95% <= ${we.toFixed(0)} WHP`
	} : e);
	let Te = r.anticheat_gates.some((e) => e.status === "FAIL"), Ee = "PASS", De = "", Oe = "";
	if (Te) {
		Ee = "FLAGGED";
		let e = r.anticheat_gates.filter((e) => e.status === "FAIL").map((e) => e.gate_id).join(", ");
		De = `TAMPER FLAG — TECH AUDIT REQUIRED (${e})`, Oe = `Telemetry integrity check failed (${e}). Vehicle held for Series Director ECU/CAN inspection.`;
	} else xe < a.pass_with_rounding ? (Ee = "FLAGGED", De = `FLAGGED — EXCEEDS ${a.label} CLASS LIMIT`, Oe = `Adjusted Wt/HP ${xe.toFixed(2)} : 1 is below ${a.label} minimum ${a.min_wt_hp.toFixed(2)} : 1 (${ye} WHP @ ${t.scale_weight_lbs.toFixed(0)} lbs).`) : xe < a.min_wt_hp + .015 ? (Ee = "BORDERLINE", De = `BORDERLINE PASS — ${a.label} (.995 ROUNDING TOLERANCE)`, Oe = `Adjusted Wt/HP ${xe.toFixed(3)} : 1 qualifies within NASA .995 rounding margin (>= ${a.pass_with_rounding.toFixed(3)} : 1).`) : (Ee = "PASS", De = `PASS — QUALIFIES FOR ${a.label}`, Oe = `Adjusted Wt/HP ${xe.toFixed(2)} : 1 clears ${a.label} minimum ${a.min_wt_hp.toFixed(2)} : 1 (+${Se.toFixed(2)} margin) with all 6 Anti-Cheat Gates clear.`);
	r.all_flying_laps_total = Y.length, r.flying_laps_count = ae.length > 0 ? ae.length : r.flying_laps_count, r.wot_samples = ae.length > 0 ? ae.reduce((e, t) => e + t.wot_sample_count, 0) : r.wot_samples, r.lap_window_mode = re.mode, r.lap_window_label = e.lap_window_label?.endsWith(Ya) ? `${re.label}${Ya}` : re.label, r.tire_compound = x, r.crr_used = Number(S.toFixed(4)), r.wind_applied_mph = O, r.wind_applied_dir_deg = k, r.wind_applied_cardinal = Ua(k), r.chassis = i, r.effective_cda_ref_m2 = Number(T.toFixed(3)), r.cda_bound_pct = D, r.vision_override_active = w, r.vision_override_label = w ? t.vision_override_label || "Photo Vision Aero Override" : null, r.bound_cda_prior = t.bound_cda_prior, r.use_dynamic_fuel_mass = t.use_dynamic_fuel_mass, r.k_aero_m_inv = Number(K.toFixed(6)), r.k_aero_unconstrained_m_inv = Number(ee.toFixed(6)), r.k_aero_prior_m_inv = Number(te.toFixed(6)), r.fitted_cda_m2 = Number(q.toFixed(3)), r.wot_scatter_samples = ho(r.dyno_bins, d, re.selectedLapNums), r.transponder_audit = go(r.laps, r.track_length_m, r.anticheat_gates), r.solve_time_ms = Number(Math.max(1.2, performance.now() - n).toFixed(1));
	let ke = r.dyno_bins.filter((e) => e.sample_count >= 5), Ae = ke.length > 0 ? ke : r.dyno_bins, je = Ae.length > 0 ? Ae.reduce((e, t) => (t.wtq_lbft || 0) > (e.wtq_lbft || 0) ? t : e) : null, Me = Ae.filter((e) => e.rpm >= 5250 && e.rpm <= 7e3), Ne = Me.length > 0 ? Me : Ae, Pe = Ne.length > 0 ? Ne.reduce((e, t) => e + (t.wtq_lbft || 0), 0) / Ne.length : 0;
	return r.compliance = {
		selected_class: a.id,
		min_class_ratio: a.min_wt_hp,
		pass_floor_ratio: a.pass_with_rounding,
		filing_mode: t.filing_mode,
		scale_weight_lbs: t.scale_weight_lbs,
		scale_weight_kg: Number(u.toFixed(1)),
		mod_factor: t.mod_factor,
		ambient_temp_f: t.ambient_temp_f,
		baro_inhg: t.baro_inhg,
		humidity_pct: t.humidity_pct,
		sae_j1349_factor: Number(o.toFixed(4)),
		std_factor: Number(s.toFixed(4)),
		din_70020_factor: Number(c.toFixed(4)),
		air_density_kg_m3: Number(l.toFixed(4)),
		peak_rpm: oe,
		peak_spec_w_kg: Number(ue.toFixed(2)),
		peak_spec_se_w_kg: Number(de.toFixed(2)),
		peak_whp: Number(me.toFixed(1)),
		peak_whp_rounded: ge,
		peak_bhp_rounded: Math.round(me * f),
		peak_wtq_lbft: je ? Number((je.wtq_lbft || 0).toFixed(1)) : void 0,
		peak_wtq_rpm: je ? je.rpm : void 0,
		avg_wtq_lbft: Number(Pe.toFixed(1)),
		nasa_6pt_rpms: ce,
		nasa_6pt_spec_w_kg: Number(pe.toFixed(2)),
		nasa_6pt_whp: Number(he.toFixed(1)),
		nasa_6pt_whp_rounded: _e,
		nasa_6pt_bhp_rounded: Math.round(he * f),
		certified_whp: Number(ve.toFixed(1)),
		certified_whp_rounded: ye,
		base_wt_hp: Number(be.toFixed(2)),
		adjusted_wt_hp: Number(xe.toFixed(2)),
		margin_wt_hp: Number(Se.toFixed(2)),
		verdict: Ee,
		verdict_title: De,
		verdict_subtitle: Oe,
		tamper_flagged: Te
	}, r;
}
function vo(e) {
	if (e.use_last_upload && io) return Jo(io, e);
	if (e.use_last_upload && ao) return _o(ao, e);
	let t = e.preset_id || "sonoma_vbox_34laps", n = t;
	return t === "sonoma_vbox_34laps" && (!e.bound_cda_prior && e.use_dynamic_fuel_mass ? n = "sonoma_vbox_34laps__unbounded_dynfuel" : e.bound_cda_prior ? e.use_dynamic_fuel_mass && (n = "sonoma_vbox_34laps__dynfuel") : n = "sonoma_vbox_34laps__unbounded"), _o(fo(n), e);
}
var yo = /\.(csv|vbo|tsv|msl|txt)$/i, bo = /\.(csv|vbo|tsv|msl|txt|xrk|xrz)$/i, xo = {
	".drk": "AiM RaceStudio 2/3 (open the .DRK file and choose Export -> CSV)",
	".ld": "MoTeC i2 Pro (open the .LD log and choose File -> Export Data -> CSV)",
	".ldx": "MoTeC i2 Pro (export the corresponding .LD telemetry log to CSV; .LDX only stores metadata)",
	".rcz": "RaceChrono Pro (open the session and export as CSV v3 or VBO)",
	".dbn": "RaceBox app (export the session as CSV or VBO)",
	".ibt": "iRacing / MoTeC (export the session to CSV)",
	".hmp": "SoloStorm / Harry's LapTimer (export the session as CSV)"
};
function So(e) {
	let t = e.length;
	if (t === 0) return e;
	let n = t - 1, r = 0;
	for (; n >= 0 && r < 3 && (e[n] & 192) == 128;) r++, n--;
	if (n >= 0) {
		let t = e[n];
		if (t >= 194 && t <= 223 && r < 1 || t >= 224 && t <= 239 && r < 2 || t >= 240 && t <= 244 && r < 3) return e.subarray(0, n);
	}
	return e;
}
function Co(e, t = "", n = !1) {
	if (e.length === 0) throw Error(`Selected file "${t}" is empty (0 bytes).`);
	let r = t.lastIndexOf("."), i = r >= 0 ? t.slice(r).toLowerCase() : "";
	if (i && xo[i]) throw Error(`"${t}" is a binary ${i.toUpperCase()} telemetry file. Please export it to CSV or VBO in ${xo[i]} and upload again.`);
	if (e.length >= 2 && e[0] === 255 && e[1] === 254) {
		let t = n && e.length % 2 != 0 ? e.subarray(0, e.length - 1) : e;
		return new TextDecoder("utf-16le").decode(t).replace(/^\uFEFF/, "");
	}
	if (e.length >= 2 && e[0] === 254 && e[1] === 255) {
		let t = n && e.length % 2 != 0 ? e.subarray(0, e.length - 1) : e;
		return new TextDecoder("utf-16be").decode(t).replace(/^\uFEFF/, "");
	}
	let a = Math.min(e.length, 512), o = !1, s = 0, c = 0;
	for (let t = 0; t < a; t++) e[t] === 0 && (o = !0, t % 2 == 0 ? s++ : c++);
	if (a >= 16 && o) {
		let r = Math.max(1, Math.floor(a / 2));
		if (c / r > .35 && s / r < .05) {
			let t = n && e.length % 2 != 0 ? e.subarray(0, e.length - 1) : e;
			return new TextDecoder("utf-16le").decode(t).replace(/^\uFEFF/, "");
		}
		if (s / r > .35 && c / r < .05) {
			let t = n && e.length % 2 != 0 ? e.subarray(0, e.length - 1) : e;
			return new TextDecoder("utf-16be").decode(t).replace(/^\uFEFF/, "");
		}
		if ((s + c) / a > .05) throw Error(`"${t}" appears to be a binary file rather than a text CSV/VBO/TSV telemetry log. Please export your session as a .CSV or .VBO text file from your logger software.`);
	}
	let l = n ? So(e) : e;
	try {
		return new TextDecoder("utf-8", { fatal: !0 }).decode(l).replace(/^\uFEFF/, "");
	} catch {
		return new TextDecoder("iso-8859-1").decode(e).replace(/^\uFEFF/, "");
	}
}
var wo = {
	velocity_kmh: /* @__PURE__ */ "velocity.gps_speed.ground speed.ground_speed.corr speed.speed.speed (mph).speed (km/h).speed_kmh.speed_kph.speed_mph.gps speed.indicated_vehicle_speed.vehspeed.v_gps.veh_gnd_vel.veh_gnd_vel_imperial.vehicle speed.vehicle_speed.ground_velocity.gps vel.gps_vel.vspd.wheel_speed.can_speed.obd_speed.speed_mps.speed_kts.v_kmh.v_mph.vel_kmh.vel_mph.gps_speed_kmh.gps_speed_mph.gps_speed_mps.ground_speed_kph.ground_speed_mph.vss.vss1.vss_mph.vss_kph.vss_kmh.vehspd.veh_spd.kph.kmh.mph".split("."),
	lat_deg: [
		"latitude",
		"gps_lat",
		"gps latitude",
		"lat",
		"latitude (deg)",
		"lat (deg)",
		"poslat",
		"gps_latitude",
		"lat_wgs84",
		"latitude_wgs84",
		"pos_lat",
		"position_lat",
		"gnss_lat",
		"latitude_deg",
		"gps_lat_deg",
		"gps_y"
	],
	lon_deg: [
		"longitude",
		"gps_lon",
		"gps_long",
		"gps longitude",
		"long",
		"lon",
		"longitude (deg)",
		"lon (deg)",
		"poslong",
		"gps_longitude",
		"lon_wgs84",
		"longitude_wgs84",
		"lng",
		"gps_lng",
		"pos_lon",
		"pos_long",
		"position_lon",
		"position_long",
		"gnss_lon",
		"longitude_deg",
		"gps_lon_deg",
		"gps_x"
	],
	alt_m: /* @__PURE__ */ "height.altitude.gps_altitude.gps altitude.elevation.elevation (m).elevation (ft).alt.altitude (m).gps_alt.gnss_alt.gnss_alt_ft.gnss_altitude.gps height.gps_height.alt_ft.alt_m.altitude_ft.altitude_m.altitude_msl.gps_alt_m.gps_alt_ft.height_m.height_ft.elev.elev_ft.elev_m.pos_alt".split("."),
	satellites: [
		"satellites",
		"sats",
		"gps_satellites",
		"gps satellites",
		"gps_sats",
		"num_sats",
		"satellites_used",
		"sv_lock_cnt",
		"gnss_sv",
		"gps_sats_used",
		"sat_count",
		"sats_used",
		"num_satellites",
		"nsat",
		"gps_fix_sats"
	],
	rpm: /* @__PURE__ */ "engine_speed.engine speed.engine speed (rpm).rpm.engine rpm.engine_rpm.eng_rpm.nmot.revs.rpm (obd).crankshaft_spd.crank_rpm.engspd.eng_spd.engine_spd.enginespeed.motec_rpm.ecu_rpm.can_rpm.obd_rpm.obd_engine_rpm.can_engine_rpm.rpm_ecu.rpm_value.engine_revs.tach".split("."),
	tps_pct: /* @__PURE__ */ "dbw_throttle_blade.throttle_blade.throttle blade.throttle_plate.throttle plate.throttle_position.throttle position.throttle position (%).tps.tps (%).tps_pct.tps_main.tps1.tps_sensor.throttle_pos_pct.throttle pos.throttle_pos.throttle.throttle (%).throttle_angle.tp.ect_tps.ethrottle.e_throttle.obd_throttle.pedalpos.pedal_pos.pedal_position.aps.pps.accel_pedal.accel_pedal_pos.accelerator_pedal.pedal_demand.pedal_demand_raw.driver_demand.throttle_pedal".split("."),
	brake_bar: /* @__PURE__ */ "brake_pressure.brake pressure.brake_press.brake pres front.brake_pres_front.hyd_line_press.brake_line_pressure.brake_press_front.brake_pressure_front.brake (psi).brake_pressure_psi.pbrake_f.p_brake.p_brake_f.brake_press_(calc).brk_press.brk_psi.brk_bar.brake_kpa.brake_psi.brake_bar.brake.brake (%).brake_position.brake position.brake_pedal.brake_sw.brake_switch.braketrigger".split("."),
	lat_g: /* @__PURE__ */ "indicated_lateral_acceleration.indicated lateral acceleration.lateralacceleration.lateral acceleration.lateral_acceleration.lateralacc.lateral_acc.gps_latacc.gps_lateralacc.g force lat.g_force_lat.lateral g.lat_g.ay.gforcey.acc_lat.lat_g_sensor.lat_accel.accel_lat.lateral_g.latacc.imu_lat_g.ay_g.g_lat.lateral accel.gps_lat_acc.accely.accel_y.lateral".split("."),
	steer_deg: [
		"steering_angle",
		"steer_angle",
		"steer_deg",
		"steering angle",
		"steering angle (degrees)",
		"steer",
		"steering (deg)",
		"steering (degrees)",
		"steered angle",
		"swa",
		"steer_ang",
		"steering_wheel_angle",
		"handwheel_angle",
		"str_ang",
		"can_steer"
	],
	time_s: [
		"elapsedtimeseconds",
		"elapsed_time",
		"elapsed time",
		"elapsed time (s)",
		"time",
		"time (s)",
		"session_time",
		"session time",
		"session_clock_sec",
		"timestamp",
		"utc time",
		"utc_time",
		"utc_timestamp",
		"log_time",
		"run_time",
		"time_sec",
		"timesec",
		"datetime",
		"date_time",
		"iso_time",
		"gps_time",
		"gpstime",
		"sample_time"
	],
	dist_m: [
		"distance",
		"lap distance",
		"lap distance (m)",
		"lapdistance",
		"dist",
		"distance (m)",
		"odom",
		"distance_traveled",
		"cumulative_distance",
		"total_distance",
		"track_distance",
		"dist_km",
		"dist_ft",
		"dist_mi",
		"gps_distance",
		"run_distance"
	],
	fuel_pct: [
		"fuel_level",
		"fuel level",
		"fuel",
		"fuel (%)",
		"fuel_pct",
		"fuellevel",
		"fuel_lvl",
		"fuel_remaining",
		"fuel_tank_pct",
		"can_fuel"
	],
	lap_col: [
		"lap",
		"lap_number",
		"lapnum",
		"lap #",
		"lap number",
		"lap_count",
		"lap_idx",
		"lap_index",
		"current_lap",
		"lapno"
	]
}, To = /* @__PURE__ */ new Set([
	"null",
	"none",
	"obd",
	"can",
	"calc",
	"calculated",
	"raw",
	"wgs84",
	"sensor",
	"filtered",
	"gps",
	"ecu",
	"std",
	"true"
]);
function Eo(e, t = !1) {
	let n = (e || "").trim().replace(/^["']|["']$/g, "");
	return n ? ((t || /^[+-]?\d+,\d+$/.test(n)) && (n = n.replace(",", ".")), Number(n)) : NaN;
}
function Do(e, t = !1, n = !1) {
	let r = (e || "").trim();
	if (r.length >= 2 && (r.startsWith("\"") && r.endsWith("\"") || r.startsWith("'") && r.endsWith("'")) && (r = r.slice(1, -1).trim()), !r) return NaN;
	if (n && /^[NSEWnsew]?\s*[+-]?\d+,\d+\s*°?\s*[NSEWnsew]?$/.test(r) && (r = r.replace(",", ".")), t) {
		let e = Eo(r, n);
		return Number.isFinite(e) ? e / 60 : NaN;
	}
	let i = r.match(/^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD:\s]\s*(\d+)\s*['′mM:\s]\s*(\d+(?:[.,]\d+)?)\s*(?:["″]|[sS](?=\s*[NSEWnsew]))?\s*([NSEWnsew])?$/);
	if (i) {
		let e = (i[1] || i[5] || "").toUpperCase(), t = Number(i[2]), n = Number(i[3]), r = Number(i[4].replace(",", ".")), a = Math.abs(t) + n / 60 + r / 3600;
		return (t < 0 || e === "S" || e === "W") && (a = -a), a;
	}
	let a = r.match(/^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD\s]+\s*(\d+(?:[.,]\d+)?)\s*['′mM]?\s*([NSEWnsew])?$/);
	if (a) {
		let e = (a[1] || a[4] || "").toUpperCase(), t = Number(a[2]), n = Number(a[3].replace(",", ".")), r = Math.abs(t) + n / 60;
		return (t < 0 || e === "S" || e === "W") && (r = -r), r;
	}
	let o = r.match(/^([NSEWnsew])?\s*([+-]?\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?)\s*°?\s*([NSEWnsew])?$/);
	if (o) {
		let e = (o[1] || o[3] || "").toUpperCase(), t = Number(o[2].replace(",", "."));
		if (!Number.isFinite(t)) return NaN;
		let n = Math.abs(t) > 360 ? t / 60 : t;
		return t < 0 || e === "S" || e === "W" ? -Math.abs(n) : e ? Math.abs(n) : n;
	}
	let s = Number(r.replace(/[^\d.+-eE]/g, ""));
	return Number.isFinite(s) ? Math.abs(s) > 360 ? s / 60 : s : NaN;
}
function Oo(e, t = "") {
	let n = t.toLowerCase();
	if ((n.endsWith(".tsv") || n.endsWith(".msl")) && e.slice(0, 40).some((e) => (e.match(/\t/g) || []).length >= 4)) return "	";
	let r = e.slice(0, 85).filter((e) => {
		let t = e.trim();
		return t.length > 0 && !t.startsWith("#") && !t.startsWith("//") && !t.startsWith("[");
	});
	if (r.length === 0) return ",";
	let i = (e, t) => {
		let n = 0, r = !1;
		for (let i = 0; i < e.length; i++) e[i] === "\"" ? r = !r : e[i] === t && !r && n++;
		return n;
	}, a = r.slice(-Math.min(12, r.length)), o = $(a.map((e) => i(e, "	"))), s = $(a.map((e) => i(e, ";"))), c = $(a.map((e) => i(e, ",")));
	return o >= 4 && o >= c && o >= s ? "	" : s >= 4 && (s >= c || r.slice(0, 15).some((e) => i(e, ";") >= 4 && i(e, ",") === 0)) ? ";" : ",";
}
function ko(e, t = ",") {
	let n = [], r = "", i = !1;
	for (let a = 0; a < e.length; a++) {
		let o = e[a];
		o === "\"" ? i && a + 1 < e.length && e[a + 1] === "\"" ? (r += "\"", a++) : i = !i : o === t && !i ? (n.push(r.trim()), r = "") : r += o;
	}
	return n.push(r.trim()), n;
}
function Ao(e) {
	let t = [...e], n = 0, r = NaN;
	for (let e = 0; e < t.length; e++) {
		let i = t[e];
		Number.isFinite(i) && (Number.isFinite(r) && i + n < r - 43200 && (n += 86400), t[e] = i + n, r = t[e]);
	}
	return t;
}
function jo(e, t = !1, n = "", r = !1, i = "") {
	if (e.length === 0) return [];
	let a = n.trim().toLowerCase(), o = a === "ms" || a === "msec" || a === "milliseconds" ? .001 : a === "min" || a === "mins" || a === "minutes" ? 60 : 1, s = e.map((e) => {
		let n = (e || "").trim().replace(/^["']|["']$/g, "");
		return t ? n.replace(",", ".") : n;
	}), c = s.find((e) => e.length > 0 && e.toLowerCase() !== "nan") || "";
	if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(c)) {
		let e = s.map((e) => {
			if (!e) return NaN;
			let t = e.replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+/, "$1-$2-$3T").replace(" ", "T"), n = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(t) ? t : `${t}Z`, r = Date.parse(n);
			return Number.isFinite(r) ? r / 1e3 : NaN;
		}), t = e.find((e) => Number.isFinite(e)) ?? 0;
		return e.map((e) => Number.isFinite(e) ? e - t : NaN);
	}
	if (c.includes(":")) return Ao(s.map((e) => {
		let t = e.split(":").map(Number);
		return t.length === 3 ? t[0] * 3600 + t[1] * 60 + t[2] : t.length === 2 ? t[0] * 60 + t[1] : NaN;
	}));
	let l = s.map((e) => e ? Number(e) : NaN), u = l.filter((e) => Number.isFinite(e)), d = !1;
	if (o === 1 && u.length >= 2) {
		for (let e = 1; e < u.length; e++) {
			let t = u[e] - u[e - 1];
			if (t > 39.5 && t < 40.5) {
				d = !0;
				break;
			}
		}
		if (!d && (r || i.toLowerCase().includes("utc"))) {
			let e = Math.min(...u), t = Math.max(...u), n = u.slice(1).map((e, t) => e - u[t]), r = n.length > 0 ? $(n) : 0, i = u.every((e) => e % 100 < 60 && Math.floor(e % 1e4 / 100) < 60);
			e >= 100 && t >= 1e3 && t <= 24e4 && r >= .004 && r <= 1 && i && (d = !0);
		}
	}
	if (d) {
		let e = Ao(l.map((e) => {
			if (!Number.isFinite(e)) return NaN;
			let t = Math.floor(e / 1e4), n = e - t * 1e4, r = Math.floor(n / 100), i = n - r * 100;
			return t * 3600 + r * 60 + i;
		})), t = e.find((e) => Number.isFinite(e)) ?? 0;
		return e.map((e) => Number.isFinite(e) ? e - t : NaN);
	}
	let f = l.map((e) => e * o), p = f.find((e) => Number.isFinite(e)) ?? 0;
	return p > 1e8 ? f.map((e) => Number.isFinite(e) ? e - p : NaN) : f;
}
function $(e) {
	if (e.length === 0) return 0;
	let t = [...e].sort((e, t) => e - t), n = Math.floor(t.length / 2);
	return t.length % 2 == 0 ? .5 * (t[n - 1] + t[n]) : t[n];
}
function Mo(e, t = 1) {
	let n = e.length;
	if (n === 0) return [];
	if (n === 1) return [0];
	let r = Array(n);
	r[0] = (e[1] - e[0]) / t;
	for (let i = 1; i < n - 1; i++) r[i] = (e[i + 1] - e[i - 1]) / (2 * t);
	return r[n - 1] = (e[n - 1] - e[n - 2]) / t, r;
}
function No(e, t, n) {
	let r = e.length;
	if (r === 0) return [];
	let i = Math.max(1, Math.round(4 * t)), a = [], o = 0;
	for (let e = -i; e <= i; e++) {
		let n = Math.exp(-(e * e) / (2 * t * t));
		a.push(n), o += n;
	}
	for (let e = 0; e < a.length; e++) a[e] /= o;
	let s = Array(r);
	for (let t = 0; t < r; t++) {
		let o = 0;
		for (let s = -i; s <= i; s++) {
			let c = t + s;
			n ? c = (c % r + r) % r : c < 0 ? c = 0 : c >= r && (c = r - 1), o += e[c] * a[s + i];
		}
		s[t] = o;
	}
	return s;
}
function Po(e, t) {
	let n = e.length;
	if (n === 0) return () => 0;
	if (n === 1) return () => t[0];
	if (n === 2) return (n) => {
		let r = (n - e[0]) / Math.max(1e-9, e[1] - e[0]);
		return t[0] + r * (t[1] - t[0]);
	};
	let r = [], i = [];
	for (let a = 0; a < n - 1; a++) {
		let n = e[a + 1] - e[a];
		r.push(n), i.push((t[a + 1] - t[a]) / n);
	}
	let a = Array(n).fill(0);
	for (let e = 1; e < n - 1; e++) if (i[e - 1] * i[e] > 0) {
		let t = 2 * r[e] + r[e - 1], n = r[e] + 2 * r[e - 1];
		a[e] = (t + n) / (t / i[e - 1] + n / i[e]);
	} else a[e] = 0;
	let o = (e, t, n, r) => {
		let i = ((2 * e + t) * n - e * r) / (e + t);
		return i * n <= 0 ? i = 0 : n * r <= 0 && Math.abs(i) > Math.abs(3 * n) && (i = 3 * n), i;
	};
	return a[0] = o(r[0], r[1], i[0], i[1]), a[n - 1] = o(r[n - 2], r[n - 3], i[n - 2], i[n - 3]), (i) => {
		let o = Math.max(e[0], Math.min(e[n - 1], i)), s = 0;
		for (; s < n - 2 && e[s + 1] < o;) s++;
		let c = r[s], l = (o - e[s]) / c, u = (1 + 2 * l) * (1 - l) * (1 - l), d = l * (1 - l) * (1 - l), f = l * l * (3 - 2 * l), p = l * l * (l - 1);
		return u * t[s] + d * c * a[s] + f * t[s + 1] + p * c * a[s + 1];
	};
}
function Fo(e, t) {
	let n = e.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""), r = new Set(n.split("_"));
	if (t === "velocity_kmh") {
		if (r.has("mph") || r.has("imperial")) return "mph";
		if (r.has("mps") || r.has("ms") || n.endsWith("_m_s")) return "m/s";
		if (r.has("kts") || r.has("knots") || r.has("kn")) return "knots";
		if (r.has("kmh") || r.has("kph")) return "km/h";
	} else if (t === "alt_m") {
		if (r.has("ft") || r.has("feet")) return "ft";
		if (r.has("m") || r.has("meters") || r.has("metres")) return "m";
	} else if (t === "brake_bar") {
		if (r.has("psi")) return "psi";
		if (r.has("kpa")) return "kpa";
		if (r.has("mpa")) return "mpa";
		if (r.has("bar")) return "bar";
	} else if (t === "dist_m") {
		if (r.has("mi") || r.has("miles")) return "mi";
		if (r.has("km")) return "km";
		if (r.has("ft") || r.has("feet")) return "ft";
	} else if (t === "time_s" && (r.has("ms") || r.has("msec") || r.has("millis"))) return "ms";
	return "";
}
function Io(e, t) {
	let n = (e || "").trim().replace(/^["']|["']$/g, "");
	return n ? (t && (n = n.replace(",", ".")), !!(Number.isFinite(Number(n)) || /^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(n) || /^\d{1,2}:\d{2}(:\d{2})?/.test(n) || /^[NSEWnsew]?\s*[+-]?\d+\s*[°dD]/.test(n))) : !1;
}
function Lo(e, t, n, r) {
	let i = [];
	for (let a = 0; a < e.length; a++) Number.isFinite(e[a]) && Number.isFinite(t[a]) && Number.isFinite(n[a]) && Number.isFinite(r[a]) && i.push(a);
	if (i.length < 25) return null;
	let a = $(i.map((e) => t[e])) * Q, o = Math.cos(a), s = 0, c = 0, l = 0;
	for (let a = 1; a < i.length; a++) {
		let u = i[a], d = i[a - 1], f = r[u] - r[d];
		if (f <= .002 || f >= 2) continue;
		let p = (n[u] - n[d]) * Q * Ja * o, m = (t[u] - t[d]) * Q * Ja, h = Math.hypot(p, m);
		h >= 60 || (s += h, c += .5 * (e[u] + e[d]) * f, l++);
	}
	if (l < 20 || s < 80 || c <= 5) return null;
	let u = c / s;
	return u >= .8 && u <= 1.22 ? "m/s" : u >= 1.72 && u <= 2.04 ? "knots" : u >= 2.05 && u <= 2.48 ? "mph" : null;
}
function Ro(e, t, n) {
	let r = e.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n"), i = t.toLowerCase(), a = "Generic CSV Telemetry", o = [], s = [], c = 0, l = !1, u = ",", d = !1, f = [], p = (e) => e.replace(/\s*\*[a-z0-9_-]+\s*$/i, "").replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, "").trim(), m = (e) => p(e).replace(/[\s_-]+/g, "_").replace(/^_+|_+$/g, ""), h = (e) => {
		let t = e.replace(/^\uFEFF/, "").trim();
		return t.length >= 2 && (t.startsWith("\"") && t.endsWith("\"") || t.startsWith("'") && t.endsWith("'")) && (t = t.slice(1, -1).trim()), t.toLowerCase();
	};
	if (i.endsWith(".vbo") || r.slice(0, 80).some((e) => e.trim().toLowerCase() === "[column names]")) {
		a = "Racelogic VBOX (.VBO)", l = !0;
		let e = "";
		for (let t = 0; t < r.length; t++) {
			let n = r[t].trim();
			if (n) {
				if (n.startsWith("[") && n.endsWith("]")) {
					if (e = n.toLowerCase(), e === "[data]") {
						c = t + 1;
						break;
					}
				} else e === "[column names]" ? o.push(...n.split(/\s+/)) : (e === "[channel units]" || e === "[units]") && s.push(...n.split(/\s+/));
			}
		}
	} else if (r.slice(0, 80).some((e) => e.trim().toLowerCase() === "[column name]" || e.trim().toLowerCase() === "[column names]")) {
		a = "Racelogic VBOX (CSV)";
		let e = -1, n = -1;
		for (let t = 0; t < Math.min(r.length, 80); t++) {
			let i = r[t].trim().toLowerCase();
			if (i === "[unit]" || i === "[units]" || i === "[channel units]") n = t + 1;
			else if (i === "[column name]" || i === "[column names]") {
				e = t + 1;
				break;
			}
		}
		e >= 0 && (u = Oo(r.slice(e, e + 25), t), d = u === ";", o = ko(r[e].trim().replace(RegExp(`${u}+$`), ""), u), n >= 0 && n < r.length && (s = ko(r[n].trim().replace(RegExp(`${u}+$`), ""), u)), c = e + 1);
	} else {
		u = Oo(r, t), d = u === ";";
		let e = r.slice(0, 45).join("\n").toLowerCase();
		e.includes("motec") || e.includes("i2 pro") ? a = "MoTeC i2 Pro (CSV)" : e.includes("aim csv") || e.includes("racestudio") || e.includes("beacon markers") ? a = "AiM RaceStudio 3 (CSV)" : e.includes("garmin") || e.includes("catalyst") || i.includes("garmin") ? a = "Garmin Catalyst (OBD/CSV)" : e.includes("racebox") || i.includes("racebox") ? a = "RaceBox Pro (CSV)" : e.includes("racechrono") || i.includes("racechrono") ? a = "RaceChrono Pro (CSV)" : e.includes("racerender") || e.includes("trackaddict") || i.includes("trackaddict") ? a = "TrackAddict (CSV)" : e.includes("harry") || e.includes("laptimer") ? a = "Harry's LapTimer (CSV)" : e.includes("solostorm") || i.includes("solostorm") ? a = "SoloStorm (CSV)" : e.includes("apex pro") || i.includes("apexpro") ? a = "Apex Pro (CSV)" : e.includes("megasquirt") || e.includes("tunerstudio") || i.endsWith(".msl") ? a = "MegaSquirt / TunerStudio (MSL)" : e.includes("haltech") ? a = "Haltech NSP (CSV)" : (e.includes("link ecu") || e.includes("g4x")) && (a = "Link ECU (CSV)");
		let l = /* @__PURE__ */ new Set();
		for (let e of Object.values(wo)) for (let t of e) l.add(t), l.add(m(t));
		let g = [];
		for (let e = 0; e < Math.min(r.length, 85); e++) {
			let t = r[e].trim();
			if (!t) continue;
			if (t.startsWith("#") || t.startsWith("//") || u !== ";" && t.startsWith(";")) {
				let e = t.toLowerCase();
				e.includes("garmin") || e.includes("catalyst") ? a = "Garmin Catalyst (OBD/CSV)" : (e.includes("trackaddict") || e.includes("racerender")) && (a = "TrackAddict (CSV)");
				continue;
			}
			let n = ko(r[e], u).map((e) => {
				let t = e.trim();
				return t.length >= 2 && (t.startsWith("\"") && t.endsWith("\"") || t.startsWith("'") && t.endsWith("'")) ? t.slice(1, -1).trim() : t;
			});
			if (n.length >= 2 && n[0].toLowerCase() === "beacon markers") {
				let e = d || u === ";" && n.slice(1).some((e) => /^\d+,\d+$/.test(e));
				for (let t of n.slice(1)) {
					if (!t) continue;
					let n = e ? t.split(/[;\t\s]+/) : t.split(/[,;\t\s]+/);
					for (let t of n) {
						let n = Eo(t, e || d);
						Number.isFinite(n) && n > 0 && f.push(n);
					}
				}
			}
			g.push({
				lineIdx: e,
				cols: n
			});
		}
		for (let e = 0; e < g.length; e++) {
			let { lineIdx: t, cols: n } = g[e], r = n.filter((e) => e !== "");
			if (r.length >= 4 && n.length >= 4) {
				if (r.slice(0, 8).filter((e) => Io(e, d)).length >= r.slice(0, 8).length * .5) continue;
				if (r.filter((e) => {
					let t = h(e);
					return l.has(t) || l.has(p(t)) || l.has(m(t));
				}).length >= 2) {
					if (o = n, c = t + 1, e + 1 < g.length) {
						let t = g[e + 1], n = t.cols.filter((e) => e !== ""), r = n.slice(0, 8).filter((e) => Io(e, d)).length;
						n.length > 0 && r === 0 && (s = t.cols, c = t.lineIdx + 1);
					}
					break;
				}
			}
		}
		if (o.length === 0) for (let e = 0; e < g.length; e++) {
			let { lineIdx: t, cols: n } = g[e], r = n.filter((e) => e !== "");
			if (r.length >= 4 && r.slice(0, 6).every((e) => !Io(e, d)) && e + 1 < g.length) {
				let r = g[e + 1], i = r.cols.filter((e) => e !== ""), a = i.slice(0, 6).filter((e) => Io(e, d)).length;
				if (i.length >= 4 && a >= Math.min(3, i.length)) {
					o = n, c = t + 1;
					break;
				}
				if (e + 2 < g.length && i.length >= 3 && a === 0) {
					let t = g[e + 2].cols.filter((e) => e !== ""), i = t.slice(0, 6).filter((e) => Io(e, d)).length;
					if (t.length >= 4 && i >= 3) {
						o = n, s = r.cols, c = r.lineIdx + 1;
						break;
					}
				}
			}
		}
		for (; c < Math.min(r.length, c + 6);) {
			let e = r[c]?.trim() || "";
			if (!e || e.startsWith("#") || e.startsWith("//")) {
				c++;
				continue;
			}
			let t = ko(e, u).map((e) => e.replace(/^["']|["']$/g, "").trim()).filter((e) => e !== "");
			if (t.length > 0 && t.slice(0, 8).filter((e) => Io(e, d)).length === 0) c++;
			else break;
		}
		let _ = o.join(" ").toLowerCase();
		_.includes("braketrigger") || _.includes("avi sync time") || _.includes("dual antenna status") ? a = "Racelogic VBOX (Circuit Tools CSV)" : a === "Generic CSV Telemetry" && (_.includes("fragment_id") || _.includes("combined_acc") && _.includes("device_update_rate") ? a = "RaceChrono Pro (CSV)" : _.includes("predicted lap time") ? a = "TrackAddict (CSV)" : _.includes("garmin") || i.includes("garmin") ? a = "Garmin Catalyst (OBD/CSV)" : _.includes("gforcey") || i.includes("racebox") ? a = "RaceBox Pro (CSV)" : u === "	" ? a = "Tab-Delimited Telemetry (TSV)" : u === ";" && (a = "European Semicolon Telemetry (CSV)")), n && Object.keys(n).length > 0 && (a = `${a} (Custom Mapped)`);
	}
	let g = /* @__PURE__ */ new Map(), _ = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map();
	o.forEach((e, t) => {
		if (!e) return;
		let n = h(e);
		g.has(n) || g.set(n, t);
		let r = p(n);
		_.has(r) || _.set(r, t);
		let i = m(n);
		i && !v.has(i) && v.set(i, t);
	});
	let y = (e) => {
		let t = n?.[e];
		if (t?.column) {
			let e = h(t.column);
			if (g.has(e)) return g.get(e);
			let n = p(e);
			if (_.has(n)) return _.get(n);
			let r = m(e);
			if (r && v.has(r)) return v.get(r);
		}
		for (let t of wo[e] || []) {
			if (g.has(t)) return g.get(t);
			if (_.has(t)) return _.get(t);
			let e = m(t);
			if (e && v.has(e)) return v.get(e);
		}
		return -1;
	}, b = y("velocity_kmh"), x = y("lat_deg"), S = y("lon_deg"), C = y("alt_m"), w = y("satellites"), T = y("rpm"), E = y("tps_pct"), D = y("brake_bar"), O = y("lat_g"), k = y("steer_deg"), A = y("time_s"), j = y("dist_m"), M = y("fuel_pct"), N = y("lap_col");
	if (b < 0) throw Error("Telemetry file is missing a recognizable Ground/GPS Speed column. Click \"Car Photo & Columns\" -> \"Custom Column Mapper\" to map custom ECU column names.");
	if (x < 0 || S < 0) throw Error("Telemetry file is missing GPS Latitude / Longitude columns. TrackDyno requires 2D GPS coordinates to map track grade and verify speed. If your log uses custom headers, click \"Car Photo & Columns\" -> \"Custom Column Mapper\".");
	if (T < 0) throw Error("Telemetry file is missing an Engine Speed (RPM) column. Per 2026 NASA ST/TT rules, OBD-II/CAN RPM logging is required, or click \"Car Photo & Columns\" -> \"Custom Column Mapper\" for custom RPM headers.");
	let P = (e) => {
		let t = e.trim().replace(/\s*\*[a-z0-9_-]+\s*$/i, "").trim();
		for (let e of [
			/\(([^()]*)\)\s*$/,
			/\[([^\][]*)\]\s*$/,
			/\(([^)]+)\)/,
			/\[([^\]]+)\]/
		]) {
			let n = t.match(e);
			if (n) {
				let e = n[1].trim();
				if (e && !To.has(e.toLowerCase())) return e;
			}
		}
		return "";
	}, F = (e, t) => {
		if (t && n?.[t]?.unit) return n[t].unit.trim().toLowerCase();
		if (e < 0) return "";
		let r = (s[e] || "").trim().replace(/^[[(]|[\])]$/g, "");
		return (!r || To.has(r.toLowerCase())) && (r = P(o[e] || "")), !r && t && (r = Fo(o[e] || "", t)), r.toLowerCase();
	}, I = F(b, "velocity_kmh"), L = F(C, "alt_m"), R = F(T, "rpm"), z = F(D, "brake_bar"), B = F(O, "lat_g"), V = F(j, "dist_m"), H = F(A, "time_s"), U = F(M, "fuel_pct"), W = (e) => !!n?.[e]?.column, G = [];
	for (let e = c; e < r.length; e++) {
		let t = r[e].trim();
		if (!t || t.startsWith("#") || t.startsWith("//") || t.startsWith("MARK ") || !l && t.startsWith("[") || u !== ";" && t.startsWith(";")) continue;
		let n = l ? t.split(/\s+/) : ko(t, u);
		n.length >= 4 && G.push(n);
	}
	let ee = A >= 0 ? jo(G.map((e) => e[A] || ""), d, H, l, o[A] || "") : G.map((e, t) => t * .1), te = G.slice(0, 40).map((e) => Do(e[x] || "", !1, d)).filter(Number.isFinite), ne = l && te.length > 0 && $(te.map(Math.abs)) > 90, K = G.map((e) => Eo(e[b] || "", d)), q = G.map((e) => Do(e[x] || "", ne, d)), J = G.map((e) => Do(e[S] || "", ne, d));
	if (!I && !l) {
		let e = Lo(K, q, J, ee);
		e && (I = e);
	}
	if (D >= 0) {
		let e = [], t = 0;
		for (let n = 0; n < G.length; n++) {
			let r = Eo(G[n][D] || "", d), i = Number.isFinite(r) ? r : 0;
			e.push(i), i > t && (t = i);
		}
		if (!W("brake_bar") && e.length > 5) {
			let n = [...e].sort((e, t) => e - t);
			n[Math.floor(n.length * .05)] < -.25 && t <= 3 && (D = -1, z = "");
		}
		D >= 0 && !z && t > 220 && (z = t > 2200 ? "kpa" : "psi");
	}
	if (O >= 0 && !B) {
		let e = G.map((e) => Math.abs(Eo(e[O] || "", d))).filter(Number.isFinite).sort((e, t) => e - t);
		if (e.length > 5) {
			let t = e[Math.min(e.length - 1, Math.floor(e.length * .95))];
			t > 3.8 && t <= 35 && (B = "m/s²");
		}
	}
	let Y = [], re = 0, ie = 0, ae = a.toLowerCase().includes("vbox");
	for (let e = 0; e < G.length; e++) {
		let t = G[e], n = ee[e];
		if (!Number.isFinite(n)) continue;
		let r = K[e];
		if (!Number.isFinite(r)) continue;
		I === "mph" || I === "mi/h" || I === "miles/h" ? r *= 1.609344 : I === "m/s" || I === "ms" || I === "mps" || I === "m/sec" ? r *= 3.6 : (I === "knots" || I === "kts" || I === "kn" || I === "kt") && (r *= 1.852);
		let i = q[e], a = J[e];
		if (!Number.isFinite(i) || !Number.isFinite(a) || Math.abs(i) < .001) continue;
		ae && i >= 24 && i <= 52 && a >= 65 && a <= 125.5 && (a = -a);
		let s = C >= 0 ? Eo(t[C] || "", d) : 0;
		Number.isFinite(s) || (s = 0), (L === "ft" || L === "feet" || L === "foot") && (s *= .3048);
		let c = w >= 0 ? Eo(t[w] || "", d) : 12, l = Number.isFinite(c) ? c : 12, u = Eo(t[T] || "", d);
		if (!Number.isFinite(u)) continue;
		R === "krpm" && (u *= 1e3);
		let f = E >= 0 ? Eo(t[E] || "", d) : 100, p = Number.isFinite(f) ? f : E >= 0 ? 0 : 100;
		p > re && (re = p);
		let m = D >= 0 ? Eo(t[D] || "", d) : 0, h = Number.isFinite(m) ? m : 0;
		z === "psi" || z === "lb/in2" || z === "psig" ? h /= 14.50377 : z === "kpa" ? h /= 100 : z === "mpa" ? h *= 10 : z === "%" && D >= 0 && !o[D].toLowerCase().includes("press") && (h *= .4);
		let g = O >= 0 ? Eo(t[O] || "", d) : 0, _ = Number.isFinite(g) ? g : 0;
		(B === "m/s2" || B === "m/s^2" || B === "m/s²" || B === "mps2") && (_ /= Ga);
		let v = k >= 0 ? Eo(t[k] || "", d) : NaN, y = Number.isFinite(v) ? v : _ * 18, b = j >= 0 ? Eo(t[j] || "", d) : NaN, x = Number.isFinite(b) ? b : NaN;
		Number.isFinite(x) && (V === "km" ? x *= 1e3 : V === "mi" || V === "miles" ? x *= 1609.344 : (V === "ft" || V === "feet") && (x *= .3048));
		let S = M >= 0 ? Eo(t[M] || "", d) : NaN;
		Number.isFinite(S) && S > ie && (ie = S);
		let A = N >= 0 ? Eo(t[N] || "", d) : NaN;
		Y.push({
			time_s: n,
			lat: i,
			lon: a,
			alt_m: s,
			velocity_kmh: r,
			sats: l,
			rpm: u,
			tps_pct: p,
			brake_bar: h,
			lat_g: _,
			steer_deg: y,
			dist_m: x,
			fuel_pct: S,
			lap_col: A
		});
	}
	if (M >= 0 && (U === "l" || U === "liter" || U === "liters" || U === "litre" || U === "litres") && ie <= 100) {
		let e = Math.max(63, ie);
		for (let t of Y) Number.isFinite(t.fuel_pct) && (t.fuel_pct = Math.max(0, Math.min(100, t.fuel_pct * (100 / e))));
	} else if (M >= 0 && (U === "gal" || U === "gallon" || U === "gallons") && ie <= 28) {
		let e = Math.max(16.6, ie);
		for (let t of Y) Number.isFinite(t.fuel_pct) && (t.fuel_pct = Math.max(0, Math.min(100, t.fuel_pct * (100 / e))));
	}
	let X = B;
	if (O >= 0 && !X && Y.length > 5) {
		let e = Y.map((e) => Math.abs(e.lat_g)).sort((e, t) => e - t), t = e[Math.min(e.length - 1, Math.floor(e.length * .95))];
		if (t > 3.8 && t <= 35) {
			X = "m/s²";
			for (let e of Y) e.lat_g /= Ga, k < 0 && (e.steer_deg = e.lat_g * 18);
		}
	} else if (O < 0 && Y.length > 3) {
		let e = Y.length, t = Y.reduce((e, t) => e + t.lat, 0) / e * Q, n = Math.cos(t), r = [];
		for (let t = 1; t < e; t++) r.push(Y[t].time_s - Y[t - 1].time_s);
		let i = Math.max(.02, e > 2 && r.length > 0 ? $(r) : .1), a = Y.map((e) => e.lon * Q), o = Y.map((e) => e.lat * Q), s = Mo(a, 1).map((e) => e * Ja * n), c = Mo(o, 1).map((e) => e * Ja), l = Array(e);
		for (let t = 0; t < e; t++) {
			let e = Math.atan2(c[t], s[t]);
			if (t > 0) {
				for (; e - l[t - 1] > Math.PI;) e -= 2 * Math.PI;
				for (; e - l[t - 1] < -Math.PI;) e += 2 * Math.PI;
			}
			l[t] = e;
		}
		let u = Mo(l, i);
		for (let t = 0; t < e; t++) {
			let e = Y[t].velocity_kmh / 3.6, n = Math.max(-2.5, Math.min(2.5, e * u[t] / Ga));
			Y[t].lat_g = n, k < 0 && (Y[t].steer_deg = n * 18);
		}
	}
	let oe = F(E, "tps_pct");
	if (oe === "ratio" || oe === "frac" || oe === "fraction" || re <= 1.05 && re > .5) for (let e of Y) e.tps_pct *= 100;
	if (Y.length > 0 && !Number.isFinite(Y[0].dist_m)) {
		let e = 0;
		Y[0].dist_m = 0;
		for (let t = 1; t < Y.length; t++) {
			let n = Y[t].time_s - Y[t - 1].time_s, r = n > 0 && n < 2 ? n : .1;
			e += Y[t].velocity_kmh / 3.6 * r, Y[t].dist_m = e;
		}
	}
	let se = [
		{
			canonical_name: "Velocity",
			source_column: o[b],
			source_unit: I || "km/h",
			target_unit: "km/h",
			status: W("velocity_kmh") ? "derived" : "mapped"
		},
		{
			canonical_name: "GPS 2D Position",
			source_column: `${o[x]}, ${o[S]}`,
			source_unit: "deg",
			target_unit: "deg",
			status: W("lat_deg") ? "derived" : "mapped"
		},
		{
			canonical_name: "Altitude H(s)",
			source_column: C >= 0 ? o[C] : "Flat Track Fallback",
			source_unit: L || "m",
			target_unit: "m",
			status: C >= 0 ? W("alt_m") ? "derived" : "mapped" : "fallback"
		},
		{
			canonical_name: "Engine Speed",
			source_column: o[T],
			source_unit: R || "rpm",
			target_unit: "rpm",
			status: W("rpm") ? "derived" : "mapped"
		},
		{
			canonical_name: "Throttle Position",
			source_column: E >= 0 ? o[E] : "Derived Kinematic WOT",
			source_unit: "%",
			target_unit: "%",
			status: E >= 0 ? W("tps_pct") ? "derived" : "mapped" : "fallback"
		},
		{
			canonical_name: "Brake Pressure",
			source_column: D >= 0 ? o[D] : "Zero-Decel Gate",
			source_unit: z || "bar",
			target_unit: "bar",
			status: D >= 0 ? W("brake_bar") ? "derived" : "mapped" : "fallback"
		},
		{
			canonical_name: "Lateral Accel",
			source_column: O >= 0 ? o[O] : "GPS Curvature v*omega",
			source_unit: X || "g",
			target_unit: "g",
			status: O >= 0 ? W("lat_g") ? "derived" : "mapped" : "derived"
		},
		{
			canonical_name: "Steering Angle",
			source_column: k >= 0 ? o[k] : "Ackermann Proxy (lat_g)",
			source_unit: "deg",
			target_unit: "deg",
			status: k >= 0 ? W("steer_deg") ? "derived" : "mapped" : "derived"
		}
	];
	return {
		platform: a,
		samples: Y,
		beacons: f,
		mappings: se
	};
}
function zo(e, t) {
	let n = e.platform;
	t && Object.keys(t).length > 0 && (n = `${n} (Custom Mapped)`);
	let { headers: r, units: i, columns: a, rowCount: o } = e, s = (e) => e.replace(/\s*\*[a-z0-9_-]+\s*$/i, "").replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, "").trim(), c = (e) => s(e).replace(/[\s_-]+/g, "_").replace(/^_+|_+$/g, ""), l = (e) => {
		let t = e.replace(/^\uFEFF/, "").trim();
		return t.length >= 2 && (t.startsWith("\"") && t.endsWith("\"") || t.startsWith("'") && t.endsWith("'")) && (t = t.slice(1, -1).trim()), t.toLowerCase();
	}, u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map();
	r.forEach((e, t) => {
		if (!e) return;
		let n = l(e);
		u.has(n) || u.set(n, t);
		let r = s(n);
		d.has(r) || d.set(r, t);
		let i = c(n);
		i && !f.has(i) && f.set(i, t);
	});
	let p = (e) => {
		let n = t?.[e];
		if (n?.column) {
			let e = l(n.column);
			if (u.has(e)) return u.get(e);
			let t = s(e);
			if (d.has(t)) return d.get(t);
			let r = c(e);
			if (r && f.has(r)) return f.get(r);
		}
		for (let t of wo[e] || []) {
			if (u.has(t)) return u.get(t);
			if (d.has(t)) return d.get(t);
			let e = c(t);
			if (e && f.has(e)) return f.get(e);
		}
		return -1;
	}, m = p("velocity_kmh"), h = p("lat_deg"), g = p("lon_deg"), _ = p("alt_m"), v = p("satellites"), y = p("rpm"), b = p("tps_pct"), x = p("brake_bar"), S = p("lat_g"), C = p("steer_deg"), w = p("time_s"), T = p("dist_m"), E = p("fuel_pct"), D = p("lap_col");
	if (m < 0) throw Error("Telemetry file is missing a recognizable Ground/GPS Speed column. Click \"Car Photo & Columns\" -> \"Custom Column Mapper\" to map custom ECU column names.");
	if (h < 0 || g < 0) throw Error("Telemetry file is missing GPS Latitude / Longitude columns. TrackDyno requires 2D GPS coordinates to map track grade and verify speed. If your log uses custom headers, click \"Car Photo & Columns\" -> \"Custom Column Mapper\".");
	if (y < 0) throw Error("Telemetry file is missing an Engine Speed (RPM) column. Per 2026 NASA ST/TT rules, OBD-II/CAN RPM logging is required, or click \"Car Photo & Columns\" -> \"Custom Column Mapper\" for custom RPM headers.");
	let O = (e) => {
		let t = e.trim().replace(/\s*\*[a-z0-9_-]+\s*$/i, "").trim();
		for (let e of [
			/\(([^()]*)\)\s*$/,
			/\[([^\][]*)\]\s*$/,
			/\(([^)]+)\)/,
			/\[([^\]]+)\]/
		]) {
			let n = t.match(e);
			if (n) {
				let e = n[1].trim();
				if (e && !To.has(e.toLowerCase())) return e;
			}
		}
		return "";
	}, k = (e, n) => {
		if (n && t?.[n]?.unit) return t[n].unit.trim().toLowerCase();
		if (e < 0) return "";
		let a = (i[e] || "").trim().replace(/^[[(]|[\])]$/g, "");
		return (!a || To.has(a.toLowerCase())) && (a = O(r[e] || "")), !a && n && (a = Fo(r[e] || "", n)), a.toLowerCase();
	}, A = k(m, "velocity_kmh"), j = k(_, "alt_m"), M = k(y, "rpm"), N = k(x, "brake_bar"), P = k(S, "lat_g"), F = k(T, "dist_m"), I = k(w, "time_s"), L = k(E, "fuel_pct"), R = (e) => !!t?.[e]?.column, z = Array(o);
	if (w >= 0) {
		let e = I === "ms" || I === "msec" || I === "milliseconds" ? .001 : I === "min" || I === "mins" || I === "minutes" ? 60 : 1, t = a[w], n = null;
		for (let r = 0; r < o; r++) {
			let i = t[r] * e;
			z[r] = i, n === null && Number.isFinite(i) && (n = i);
		}
		if (n !== null && n > 1e8) for (let e = 0; e < o; e++) z[e] -= n;
	} else for (let e = 0; e < o; e++) z[e] = e * .1;
	let B = a[m], V = a[h], H = a[g];
	if (!A) {
		let e = Lo(Array.from(B), Array.from(V), Array.from(H), z);
		e && (A = e);
	}
	if (x >= 0) {
		let e = a[x], t = [], n = 0;
		for (let r = 0; r < o; r++) {
			let i = e[r], a = Number.isFinite(i) ? i : 0;
			t.push(a), a > n && (n = a);
		}
		if (!R("brake_bar") && t.length > 5) {
			let e = [...t].sort((e, t) => e - t);
			e[Math.floor(e.length * .05)] < -.25 && n <= 3 && (x = -1, N = "");
		}
		x >= 0 && !N && n > 220 && (N = n > 2200 ? "kpa" : "psi");
	}
	let U = [], W = 0, G = 0, ee = _ >= 0 ? a[_] : null, te = v >= 0 ? a[v] : null, ne = a[y], K = b >= 0 ? a[b] : null, q = x >= 0 ? a[x] : null, J = S >= 0 ? a[S] : null, Y = C >= 0 ? a[C] : null, re = T >= 0 ? a[T] : null, ie = E >= 0 ? a[E] : null, ae = D >= 0 ? a[D] : null;
	for (let e = 0; e < o; e++) {
		let t = z[e];
		if (!Number.isFinite(t)) continue;
		let n = B[e];
		if (!Number.isFinite(n)) continue;
		A === "mph" || A === "mi/h" || A === "miles/h" ? n *= 1.609344 : A === "m/s" || A === "ms" || A === "mps" || A === "m/sec" ? n *= 3.6 : (A === "knots" || A === "kts" || A === "kn" || A === "kt") && (n *= 1.852);
		let i = V[e], a = H[e];
		if (!Number.isFinite(i) || !Number.isFinite(a) || Math.abs(i) < .001) continue;
		let o = ee ? ee[e] : 0;
		Number.isFinite(o) || (o = 0), (j === "ft" || j === "feet" || j === "foot") && (o *= .3048);
		let s = te ? te[e] : 12, c = Number.isFinite(s) ? s : 12, l = ne[e];
		if (!Number.isFinite(l)) continue;
		M === "krpm" && (l *= 1e3);
		let u = K ? K[e] : 100, d = Number.isFinite(u) ? u : K ? 0 : 100;
		d > W && (W = d);
		let f = q ? q[e] : 0, p = Number.isFinite(f) ? f : 0;
		N === "psi" || N === "lb/in2" || N === "psig" ? p /= 14.50377 : N === "kpa" ? p /= 100 : N === "mpa" ? p *= 10 : N === "%" && x >= 0 && !r[x].toLowerCase().includes("press") && (p *= .4);
		let m = J ? J[e] : 0, h = Number.isFinite(m) ? m : 0;
		(P === "m/s2" || P === "m/s^2" || P === "m/s²" || P === "mps2") && (h /= Ga);
		let g = Y ? Y[e] : NaN, _ = Y ? Number.isFinite(g) ? g : 0 : h * 18, v = re ? re[e] : NaN, y = Number.isFinite(v) ? v : NaN;
		Number.isFinite(y) && (F === "km" ? y *= 1e3 : F === "mi" || F === "miles" ? y *= 1609.344 : (F === "ft" || F === "feet") && (y *= .3048));
		let b = ie ? ie[e] : NaN;
		Number.isFinite(b) && b > G && (G = b);
		let S = ae ? ae[e] : NaN;
		U.push({
			time_s: t,
			lat: i,
			lon: a,
			alt_m: o,
			velocity_kmh: n,
			sats: c,
			rpm: l,
			tps_pct: d,
			brake_bar: p,
			lat_g: h,
			steer_deg: _,
			dist_m: y,
			fuel_pct: b,
			lap_col: S
		});
	}
	if (E >= 0 && (L === "l" || L === "liter" || L === "liters" || L === "litre" || L === "litres") && G <= 100) {
		let e = Math.max(63, G);
		for (let t of U) Number.isFinite(t.fuel_pct) && (t.fuel_pct = Math.max(0, Math.min(100, t.fuel_pct * (100 / e))));
	} else if (E >= 0 && (L === "gal" || L === "gallon" || L === "gallons") && G <= 28) {
		let e = Math.max(16.6, G);
		for (let t of U) Number.isFinite(t.fuel_pct) && (t.fuel_pct = Math.max(0, Math.min(100, t.fuel_pct * (100 / e))));
	}
	let X = P;
	if (S >= 0 && !X && U.length > 5) {
		let e = U.map((e) => Math.abs(e.lat_g)).sort((e, t) => e - t), t = e[Math.min(e.length - 1, Math.floor(e.length * .95))];
		if (t > 3.8 && t <= 35) {
			X = "m/s²";
			for (let e of U) e.lat_g /= Ga, C < 0 && (e.steer_deg = e.lat_g * 18);
		}
	} else if (S < 0 && U.length > 3) {
		let e = U.length, t = U.reduce((e, t) => e + t.lat, 0) / e * Q, n = Math.cos(t), r = [];
		for (let t = 1; t < e; t++) r.push(U[t].time_s - U[t - 1].time_s);
		let i = Math.max(.02, e > 2 && r.length > 0 ? $(r) : .1), a = U.map((e) => e.lon * Q), o = U.map((e) => e.lat * Q), s = Mo(a, 1).map((e) => e * Ja * n), c = Mo(o, 1).map((e) => e * Ja), l = Array(e);
		for (let t = 0; t < e; t++) {
			let e = Math.atan2(c[t], s[t]);
			if (t > 0) {
				for (; e - l[t - 1] > Math.PI;) e -= 2 * Math.PI;
				for (; e - l[t - 1] < -Math.PI;) e += 2 * Math.PI;
			}
			l[t] = e;
		}
		let u = Mo(l, i);
		for (let t = 0; t < e; t++) {
			let e = U[t].velocity_kmh / 3.6, n = Math.max(-2.5, Math.min(2.5, e * u[t] / Ga));
			U[t].lat_g = n, C < 0 && (U[t].steer_deg = n * 18);
		}
	}
	let oe = k(b, "tps_pct");
	if (oe === "ratio" || oe === "frac" || oe === "fraction" || W <= 1.05 && W > .5) for (let e of U) e.tps_pct *= 100;
	if (U.length > 0) {
		if (U.some((e) => Number.isFinite(e.dist_m))) {
			let e = 0;
			for (let t = 0; t < U.length; t++) Number.isFinite(U[t].dist_m) ? e = U[t].dist_m : U[t].dist_m = e;
		} else {
			let e = 0;
			U[0].dist_m = 0;
			for (let t = 1; t < U.length; t++) {
				let n = U[t].time_s - U[t - 1].time_s, r = n > 0 && n < 2 ? n : .1;
				e += U[t].velocity_kmh / 3.6 * r, U[t].dist_m = e;
			}
		}
	}
	let se = [
		{
			canonical_name: "Velocity",
			source_column: r[m],
			source_unit: A || "km/h",
			target_unit: "km/h",
			status: R("velocity_kmh") ? "derived" : "mapped"
		},
		{
			canonical_name: "GPS 2D Position",
			source_column: `${r[h]}, ${r[g]}`,
			source_unit: "deg",
			target_unit: "deg",
			status: R("lat_deg") ? "derived" : "mapped"
		},
		{
			canonical_name: "Altitude H(s)",
			source_column: _ >= 0 ? r[_] : "Flat Track Fallback",
			source_unit: j || "m",
			target_unit: "m",
			status: _ >= 0 ? R("alt_m") ? "derived" : "mapped" : "fallback"
		},
		{
			canonical_name: "Engine Speed",
			source_column: r[y],
			source_unit: M || "rpm",
			target_unit: "rpm",
			status: R("rpm") ? "derived" : "mapped"
		},
		{
			canonical_name: "Throttle Position",
			source_column: b >= 0 ? r[b] : "Derived Kinematic WOT",
			source_unit: "%",
			target_unit: "%",
			status: b >= 0 ? R("tps_pct") ? "derived" : "mapped" : "fallback"
		},
		{
			canonical_name: "Brake Pressure",
			source_column: x >= 0 ? r[x] : "Zero-Decel Gate",
			source_unit: N || "bar",
			target_unit: "bar",
			status: x >= 0 ? R("brake_bar") ? "derived" : "mapped" : "fallback"
		},
		{
			canonical_name: "Lateral Accel",
			source_column: S >= 0 ? r[S] : "GPS Curvature v*omega",
			source_unit: X || "g",
			target_unit: "g",
			status: S >= 0 ? R("lat_g") ? "derived" : "mapped" : "derived"
		},
		{
			canonical_name: "Steering Angle",
			source_column: C >= 0 ? r[C] : "Ackermann Proxy (lat_g)",
			source_unit: "deg",
			target_unit: "deg",
			status: C >= 0 ? R("steer_deg") ? "derived" : "mapped" : "derived"
		}
	];
	return {
		platform: n,
		samples: U,
		beacons: e.beaconMarkers,
		mappings: se
	};
}
function Bo(e, t, n) {
	let r = t.toLowerCase(), i = r.lastIndexOf("."), a = i >= 0 ? r.slice(i) : "";
	if (a && xo[a]) throw Error(`File "${t}" is a binary ${a.toUpperCase()} telemetry log. Please export it to CSV or VBO in ${xo[a]} and upload again.`);
	if (Ta(e, t)) return zo(La(e, t), n);
	if (a === ".xrk" || a === ".xrz") throw Error(`File "${t}" does not have a valid AiM RaceStudio .XRK or zlib-compressed .XRZ binary header.`);
	return Ro(Co(e, t), t, n);
}
function Vo(e, t) {
	let n = /* @__PURE__ */ new Map();
	if (e.length === 0) return n;
	let r = e[0].time_s, i = e.length > 1 ? e[e.length - 1].time_s - r : 0;
	if (e.reduce((e, t) => e + +!!Number.isFinite(t.lap_col), 0) > e.length * .8) {
		let t = NaN, r = e.map((e) => Number.isFinite(e.lap_col) ? (t = e.lap_col, e.lap_col) : t), a = r.find((e) => Number.isFinite(e)) ?? 1;
		for (let e = 0; e < r.length; e++) Number.isFinite(r[e]) || (r[e] = a);
		let o = /* @__PURE__ */ new Map();
		for (let t = 0; t < e.length; t++) {
			let n = Math.round(r[t]), i = o.get(n);
			i || (i = [], o.set(n, i)), i.push(e[t]);
		}
		if (o.size >= 2 || i < 160) {
			for (let e of [...o.keys()].sort((e, t) => e - t)) {
				let t = o.get(e);
				t.length >= 50 && n.set(e, t);
			}
			if (n.size >= 1) return n;
		}
	}
	if (t.length >= 2) {
		let a = [
			0,
			...t.filter((e) => e > 5 && e < i - 5).sort((e, t) => e - t),
			i + 1
		], o = 1;
		for (let t = 0; t < a.length - 1; t++) {
			let i = e.filter((e) => e.time_s - r >= a[t] && e.time_s - r < a[t + 1]);
			i.length >= 50 && n.set(o++, i);
		}
		if (n.size >= 1) return n;
	}
	if (i < 160) return n.set(1, e), n;
	let a = 0, o = 0;
	for (let t = 0; t < e.length; t++) a += e[t].lat, o += e[t].lon;
	a /= e.length, o /= e.length;
	let s = Math.cos(a * Q), c = e.length, l = Array(c), u = Array(c);
	for (let t = 0; t < c; t++) l[t] = (e[t].lon - o) * Q * Ja * s, u[t] = (e[t].lat - a) * Q * Ja;
	let d = Math.min(Math.floor(c / 4), Math.max(0, c - 20));
	for (; d < c - 20 && e[d].velocity_kmh < 80;) d++;
	let f = l[d], p = u[d], m = Math.min(d + 5, c - 1), h = Math.max(d - 5, 0), g = l[m] - l[h], _ = u[m] - u[h], v = Math.max(Math.hypot(g, _), 1e-6), y = g / v, b = _ / v, x = [0], S = -999, C = (l[0] - f) * y + (u[0] - p) * b;
	for (let t = 1; t < c; t++) {
		let n = l[t] - f, i = u[t] - p, a = Math.hypot(n, i), o = n * y + i * b, s = e[t].time_s - r;
		a < 35 && C <= 0 && o > 0 && s - S >= 55 && (t > 30 && x.push(t), S = s), C = o;
	}
	x.push(c);
	let w = 1;
	for (let t = 0; t < x.length - 1; t++) {
		let r = e.slice(x[t], x[t + 1]);
		r.length >= 60 && n.set(w++, r);
	}
	return n.size === 0 && n.set(1, e), n;
}
function Ho(e, t) {
	let n = e.map((e) => e.rpm / Math.max(e.velocity_kmh, 1)), r = Mo(n, 1).map(Math.abs), i = [], a = [];
	for (let t = 0; t < e.length; t++) {
		let o = e[t], s = n[t];
		o.velocity_kmh > 7 && o.rpm > 1200 && r[t] < 1.8 && s > 20 && s < 210 && (i.push(s), o.brake_bar < .5 && a.push(s));
	}
	let o = Array(730).fill(0);
	for (let e of i) if (e >= 22 && e < 95) {
		let t = Math.min(729, Math.floor((e - 22) / .1));
		o[t]++;
	}
	let s = No(o, 6, !1), c = Math.max(...s, 0), l = Math.max(2, c * .015), u = [];
	for (let e = 1; e < s.length - 1; e++) s[e] >= l && s[e] >= s[e - 1] && s[e] >= s[e + 1] && u.push({
		idx: e,
		val: s[e]
	});
	u.sort((e, t) => t.val - e.val);
	let d = [];
	for (let e of u) d.every((t) => Math.abs(t - e.idx) >= 35) && d.push(e.idx);
	let f = d.map((e) => 22.05 + e * .1).sort((e, t) => t - e), p = f.map((e) => ({
		r: e,
		cnt: i.filter((t) => t >= e * .94 && t <= e * 1.06).length
	})).sort((e, t) => t.cnt - e.cnt).slice(0, 5).map((e) => e.r), m = p.some((e) => e >= 55 && e <= 61.5), h = p.some((e) => e >= 40.5 && e <= 45.5), g = p.some((e) => e >= 33 && e <= 36.2), _ = [], v = {};
	if (m && h && g) {
		let e = [
			[
				1,
				132,
				162,
				147.5
			],
			[
				2,
				77,
				95,
				86
			],
			[
				3,
				54,
				63,
				58.41
			],
			[
				4,
				40,
				46,
				43.05
			],
			[
				5,
				33,
				36.5,
				34.57
			]
		], t = {};
		for (let [n, r, o, s] of e) {
			let e = a.filter((e) => e >= r && e <= o);
			e.length < 10 && (e = i.filter((e) => e >= r && e <= o)), t[n] = [e.length >= 5 ? $(e) : s, e.length], (n === 3 || n === 4 || n === 5) && (v[n] = [r, o]);
		}
		let n = t[5][0];
		for (let [r] of e) {
			let [e, i] = t[r];
			_.push({
				gear: r,
				rpm_per_kmh: Number(e.toFixed(2)),
				relative_ratio: Number((e / Math.max(n, 1)).toFixed(2)),
				sample_count: i,
				inertia_gamma: ro(e)
			});
		}
	} else {
		let e = f.filter((e) => e >= 22 && e <= 92), n, r;
		if (e.length >= 3) {
			let t = e.map((e) => ({
				r: e,
				cnt: i.filter((t) => t >= e * .94 && t <= e * 1.06).length
			})).sort((e, t) => t.cnt - e.cnt), a = [];
			for (let e of t) if (a.every((t) => Math.max(e.r, t.r) / Math.max(Math.min(e.r, t.r), 1e-6) >= 1.12) && a.push(e), a.length === 4) break;
			if (a.length === 4) {
				let e = a.map((e) => e.r).sort((e, t) => t - e);
				e[0] / e[e.length - 1] > 2.2 ? (n = e, r = [
					2,
					3,
					4,
					5
				]) : (n = a.slice(0, 3).map((e) => e.r).sort((e, t) => t - e), r = [
					3,
					4,
					5
				]);
			} else a.length >= 3 ? (n = a.slice(0, 3).map((e) => e.r).sort((e, t) => t - e), r = [
				3,
				4,
				5
			]) : (n = t.slice(0, 3).map((e) => e.r).sort((e, t) => t - e), r = [
				3,
				4,
				5
			]);
		} else n = [
			58.41,
			43.05,
			34.57
		], r = [
			3,
			4,
			5
		];
		let o = n.map((e, t) => {
			let n = r[t], o = e * .935, s = e * 1.065, c = a.filter((e) => e >= o && e <= s);
			return c.length < 10 && (c = i.filter((e) => e >= o && e <= s)), {
				g: n,
				medRc: c.length >= 5 ? $(c) : e,
				cnt: c.length,
				lo: o,
				hi: s
			};
		}).sort((e, t) => t.medRc - e.medRc), s = null;
		if (t && t.declared_gear_ratios && Object.keys(t.declared_gear_ratios).length >= 3 && o.length >= 2) {
			let e = o.map((e) => e.medRc), n = [];
			for (let t = 0; t < e.length - 1; t++) n.push(e[t] / Math.max(e[t + 1], 1e-6));
			let r = e[0] > 110 ? 1 : 2, i = Object.keys(t.declared_gear_ratios).filter((e) => /^\d+$/.test(e) && Number(e) >= r).map((e) => Number(e)).sort((e, t) => e - t), a = 999;
			for (let r = 0; r + e.length <= i.length; r++) {
				let o = i.slice(r, r + e.length), c = o.map((e) => Number(t.declared_gear_ratios[String(e)])), l = 0;
				for (let e = 0; e < c.length - 1; e++) {
					let t = c[e] / Math.max(c[e + 1], 1e-6), r = Math.abs(n[e] - t) / Math.max(t, 1e-6);
					r > l && (l = r);
				}
				l < a && (a = l, s = o);
			}
			a > .08 && (s = null);
		}
		if (s !== null && t) {
			let e = $(o.map((e) => e.medRc).map((e, n) => e / Math.max(Number(t.declared_gear_ratios[String(s[n])]), 1e-6))), n = t.declared_gear_ratios[5] === void 0 ? o[o.length - 1].medRc : e * Number(t.declared_gear_ratios[5]), r = /* @__PURE__ */ new Set();
			for (let e = 0; e < s.length; e++) {
				let t = s[e], i = o[e];
				r.add(t), (t === 3 || t === 4 || t === 5) && (v[t] = [i.medRc * .935, i.medRc * 1.065]), _.push({
					gear: t,
					rpm_per_kmh: Number(i.medRc.toFixed(2)),
					relative_ratio: Number((i.medRc / Math.max(n, 1)).toFixed(2)),
					sample_count: i.cnt,
					inertia_gamma: ro(i.medRc)
				});
			}
			for (let i of [
				3,
				4,
				5
			]) if (!r.has(i) && t.declared_gear_ratios[String(i)] !== void 0) {
				let r = Number((e * Number(t.declared_gear_ratios[String(i)])).toFixed(2)), o = r * .935, s = r * 1.065, c = a.filter((e) => e >= o && e <= s).length;
				v[i] = [o, s], _.push({
					gear: i,
					rpm_per_kmh: r,
					relative_ratio: Number((r / Math.max(n, 1)).toFixed(2)),
					sample_count: c,
					inertia_gamma: ro(r)
				});
			}
			_.sort((e, t) => e.gear - t.gear);
		} else {
			let e = o[o.length - 1].medRc;
			for (let t of o) (t.g === 3 || t.g === 4 || t.g === 5) && (v[t.g] = [t.lo, t.hi]), _.push({
				gear: t.g,
				rpm_per_kmh: Number(t.medRc.toFixed(2)),
				relative_ratio: Number((t.medRc / Math.max(e, 1)).toFixed(2)),
				sample_count: t.cnt,
				inertia_gamma: ro(t.medRc)
			});
		}
	}
	return {
		clusters: _,
		gearBands: v
	};
}
function Uo(e, t) {
	let n = e.length, r = e[0].length, i = Array.from({ length: r }, () => Array(r).fill(0)), a = Array(r).fill(0);
	for (let o = 0; o < n; o++) {
		let n = e[o], s = t[o];
		for (let e = 0; e < r; e++) {
			a[e] += n[e] * s;
			for (let t = e; t < r; t++) i[e][t] += n[e] * n[t];
		}
	}
	for (let e = 0; e < r; e++) {
		i[e][e] += 1e-12;
		for (let t = 0; t < e; t++) i[e][t] = i[t][e];
	}
	let o = i.map((e, t) => [
		...e,
		a[t],
		...Array.from({ length: r }, (e, n) => +(n === t))
	]);
	for (let e = 0; e < r; e++) {
		let t = e;
		for (let n = e + 1; n < r; n++) Math.abs(o[n][e]) > Math.abs(o[t][e]) && (t = n);
		[o[e], o[t]] = [o[t], o[e]];
		let n = o[e][e] || 1e-12;
		for (let t = e; t < 2 * r + 1; t++) o[e][t] /= n;
		for (let t = 0; t < r; t++) {
			if (t === e) continue;
			let n = o[t][e];
			for (let i = e; i < 2 * r + 1; i++) o[t][i] -= n * o[e][i];
		}
	}
	let s = o.map((e) => e[r]), c = 0;
	for (let i = 0; i < n; i++) {
		let n = 0;
		for (let t = 0; t < r; t++) n += e[i][t] * s[t];
		let a = t[i] - n;
		c += a * a;
	}
	let l = n > r ? c / (n - r) : 0, u = Math.max(0, o[r - 1][r + 1 + (r - 1)]);
	return {
		beta: s,
		lastSe: n > r ? Math.sqrt(l * u) : 1e-5
	};
}
function Wo(e, t, n) {
	let r = e.length, i = e[0].length;
	if (r === 0 || i < 2) return null;
	let a = Array.from({ length: i }, () => Array(i).fill(0)), o = Array(i).fill(0);
	for (let n = 0; n < r; n++) {
		let r = e[n], s = t[n];
		for (let e = 0; e < i; e++) {
			o[e] += r[e] * s;
			for (let t = e; t < i; t++) a[e][t] += r[e] * r[t];
		}
	}
	for (let e = 0; e < i; e++) {
		for (let t = 0; t < e; t++) a[e][t] = a[t][e];
		e >= i - 2 && (a[e][e] += n);
	}
	let s = a.map((e, t) => [...e, o[t]]);
	for (let e = 0; e < i; e++) {
		let t = e;
		for (let n = e + 1; n < i; n++) Math.abs(s[n][e]) > Math.abs(s[t][e]) && (t = n);
		[s[e], s[t]] = [s[t], s[e]];
		let n = s[e][e];
		if (!Number.isFinite(n) || Math.abs(n) < 1e-12) return null;
		for (let t = e; t <= i; t++) s[e][t] /= n;
		for (let t = 0; t < i; t++) {
			if (t === e) continue;
			let n = s[t][e];
			for (let r = e; r <= i; r++) s[t][r] -= n * s[e][r];
		}
	}
	return s.map((e) => e[i]);
}
function Go(e) {
	let t = Math.floor(e / 60), n = e - t * 60;
	return `${t}:${n < 10 ? "0" : ""}${n.toFixed(2)}`;
}
function Ko(e, t, n) {
	let r = Array(e.length), i = 0, a = t.length;
	for (let o = 0; o < e.length; o++) {
		let s = e[o];
		for (; i < a - 2 && t[i + 1] < s;) i++;
		let c = t[i + 1] - t[i], l = c > 1e-9 ? Math.max(0, Math.min(1, (s - t[i]) / c)) : 0;
		r[o] = n[i] + l * (n[i + 1] - n[i]);
	}
	return r;
}
async function qo(e, t) {
	let n = new Uint8Array(await e.arrayBuffer()), r = /* @__PURE__ */ new Map(), i = "Racelogic VBOX (CSV)", a = 1, o = [];
	if (e.name.toLowerCase().endsWith(".zip")) {
		let s;
		try {
			s = H(n);
		} catch {
			throw Error(`File "${e.name}" is not a valid ZIP archive.`);
		}
		let c = Object.entries(s).filter(([e]) => {
			let t = e.split("/").pop() || e;
			return !e.endsWith("/") && !e.includes("__MACOSX") && !t.startsWith(".") && !t.startsWith("__");
		}), l = c.filter(([e]) => {
			let t = e.split("/").pop() || e;
			return bo.test(t);
		}).sort(([e], [t]) => e.localeCompare(t, void 0, { numeric: !0 }));
		if (l.length === 0) {
			let e = c.find(([e]) => {
				let t = e.lastIndexOf("."), n = t >= 0 ? e.slice(t).toLowerCase() : "";
				return !!(n && xo[n]);
			});
			if (e) {
				let t = e[0].lastIndexOf("."), n = e[0].slice(t).toLowerCase();
				throw Error(`ZIP archive contains binary ${n.toUpperCase()} files (${e[0].split("/").pop()}). Please export to CSV or VBO in ${xo[n]} and upload again.`);
			}
			throw Error("ZIP archive contains no supported telemetry logs (.xrk, .xrz, .csv, .vbo, .tsv, .msl, .txt).");
		}
		if (a = l.length, l.length === 1) {
			let [e, n] = l[0], a = Bo(n, e, t.channel_overrides);
			i = a.platform, o = a.mappings;
			let s = Vo(a.samples, a.beacons);
			for (let [e, t] of s.entries()) r.set(e, t);
		} else {
			let e = 1;
			for (let [n, a] of l) {
				let s = Bo(a, n, t.channel_overrides);
				o.length === 0 && (i = `${s.platform} Archive`, o = s.mappings);
				let c = n.match(/lap\s*(\d+)/i), l = s.samples.length > 1 ? s.samples[s.samples.length - 1].time_s - s.samples[0].time_s : 0;
				if (!c && l >= 160) {
					let t = Vo(s.samples, s.beacons);
					for (let [, n] of t.entries()) n.length >= 40 && r.set(e++, n);
				} else {
					let t = c ? Number(c[1]) : e++;
					e = Math.max(e, t + 1), s.samples.length >= 40 && r.set(t, s.samples);
				}
			}
		}
	} else {
		let a = Bo(n, e.name, t.channel_overrides);
		i = a.platform, o = a.mappings;
		let s = Vo(a.samples, a.beacons);
		for (let [e, t] of s.entries()) r.set(e, t);
	}
	if (r.size === 0) throw Error("Could not parse valid GPS + Engine RPM telemetry rows from uploaded file.");
	let s = {
		filename: e.name,
		detectedPlatform: i,
		fileCount: a,
		mappings: o,
		lapsMap: r
	};
	io = s;
	let c = Jo(s, t);
	return ao = c, c;
}
function Jo(e, t) {
	let n = performance.now(), { filename: r, detectedPlatform: i, fileCount: a, mappings: o, lapsMap: s } = e, c = [...s.keys()].sort((e, t) => e - t), l = s.get(c[0]), u = [];
	for (let e = 1; e < Math.min(l.length, 200); e++) {
		let t = l[e].time_s - l[e - 1].time_s;
		t > .004 && t < 1 && u.push(t);
	}
	let d = u.length > 0 ? $(u) : .1, f = Number((1 / d).toFixed(1)), p = uo(t.chassis_id), m = lo(t.target_class), { saeCf: h, stdCf: g, dinCf: _, rhoAir: v } = co(t.ambient_temp_f, t.baro_inhg, t.humidity_pct), y = t.scale_weight_lbs * Ka, b = t.tire_compound || p.default_tire_compound || "r_comp_200tw", x = Za[b] ?? .0195, S = Qa[b] ?? .0028, C = typeof t.wind_speed_mph == "number" && Number.isFinite(t.wind_speed_mph) && t.wind_speed_mph > 0 ? t.wind_speed_mph : 0, w = typeof t.wind_dir_deg == "number" && Number.isFinite(t.wind_dir_deg) ? (t.wind_dir_deg % 360 + 360) % 360 : null, T = w === null ? 0 : C * .44704 * eo, E = w === null ? 0 : w * Q, D = [];
	for (let e of c) {
		let t = s.get(e), n = t.length > 1 ? t[t.length - 1].time_s - t[0].time_s + d : 0, r = t.reduce((e, t) => e + t.lat, 0) / t.length, i = Math.cos(r * Q), a = 0, o = 0, c = 0;
		for (let e = 0; e < t.length; e++) if (t[e].sats >= 10 && c++, e > 0) {
			let n = (t[e].lon - t[e - 1].lon) * Q * Ja * i, r = (t[e].lat - t[e - 1].lat) * Q * Ja, s = Math.hypot(n, r);
			s < 50 && (a += s);
			let c = t[e].time_s - t[e - 1].time_s;
			o += .5 * (t[e].velocity_kmh / 3.6 + t[e - 1].velocity_kmh / 3.6) * c;
		}
		D.push({
			lap: e,
			dur: n,
			gpsM: a,
			intVM: o,
			satsOk: c / t.length
		});
	}
	let O = /* @__PURE__ */ new Set(), k = !1;
	if (D.length >= 5) {
		let e = $(D.map((e) => e.dur)), t = $(D.map((e) => e.gpsM)), n = (n) => n.dur >= .88 * e && n.dur <= 1.045 * e && n.gpsM >= .94 * t && n.gpsM <= 1.06 * t;
		D.forEach((e, t) => {
			t !== 0 && t !== D.length - 1 && e.satsOk >= .85 && n(e) && O.add(e.lap);
		}), O.size === 0 && D.filter((e) => e.satsOk >= .8).forEach((e) => O.add(e.lap)), O.size === 0 && (k = !0, D.forEach((e, t) => {
			t !== 0 && t !== D.length - 1 && n(e) && O.add(e.lap);
		})), O.size === 0 && D.forEach((e) => O.add(e.lap));
	} else D.filter((e) => e.satsOk >= .8 && e.dur > 30).forEach((e) => O.add(e.lap)), O.size === 0 && (k = !D.some((e) => e.satsOk >= .8), D.forEach((e) => O.add(e.lap)));
	let A = mo(D.filter((e) => O.has(e.lap)).map((e) => e.lap), t.lap_window_mode, t.lap_range_start, t.lap_range_end), j = new Set(A.selectedLapNums), M = D.filter((e) => O.has(e.lap)).reduce((e, t) => t.dur < e.dur ? t : e), N = M.lap, P = s.get(N), F = P.reduce((e, t) => e + t.lat, 0) / P.length, I = F * Q, L = P.reduce((e, t) => e + t.lon, 0) / P.length, R = Math.cos(I), z = (e, t) => [(t - L) * Q * Ja * R, (e - F) * Q * Ja], B = Array(P.length), V = Array(P.length), H = Array(P.length).fill(0), U = Array(P.length).fill(0);
	for (let e = 0; e < P.length; e++) {
		let [t, n] = z(P[e].lat, P[e].lon);
		B[e] = t, V[e] = n, U[e] = P[e].dist_m - P[0].dist_m, e > 0 && (H[e] = H[e - 1] + Math.hypot(t - B[e - 1], n - V[e - 1]));
	}
	let W = H[H.length - 1], G = U[U.length - 1], ee = !U.every((e, t) => t === 0 || e >= U[t - 1]) || Math.abs(G - W) / Math.max(W, 1) > .015 ? H : U, te = ee[ee.length - 1];
	if (!Number.isFinite(te) || te < 10) throw Error("Telemetry file is too short to analyze: it covers less than 10 m of driving. Please upload an on-track session containing at least one full-throttle straightaway pull.");
	let ne = [];
	for (let e = 0; e < te; e += 5) ne.push(e);
	let K = ne.length, q = Ko(ne, ee, B), J = Ko(ne, ee, V), Y = Ko(ne, ee, P.map((e) => e.lat)), re = Ko(ne, ee, P.map((e) => e.lon)), ie = (e, t) => {
		let [n, r] = z(e, t), i = 0, a = Infinity;
		for (let e = 0; e < K; e++) {
			let t = n - q[e], o = r - J[e], s = t * t + o * o;
			s < a && (a = s, i = e);
		}
		return i;
	}, ae = Array.from({ length: K }, () => []);
	for (let e of O) for (let t of s.get(e)) ae[ie(t.lat, t.lon)].push(t.alt_m);
	let X = ae.map((e) => e.length > 0 ? $(e) : NaN), oe = X.findIndex((e) => Number.isFinite(e));
	oe === -1 && (X.fill(0), oe = 0);
	for (let e = 0; e < oe; e++) X[e] = X[oe];
	for (let e = oe + 1; e < K; e++) if (!Number.isFinite(X[e])) {
		let t = e + 1;
		for (; t < K && !Number.isFinite(X[t]);) t++;
		if (t < K) {
			let n = (e - (e - 1)) / (t - (e - 1));
			X[e] = X[e - 1] + n * (X[t] - X[e - 1]);
		} else X[e] = X[e - 1];
	}
	let se = Math.hypot(q[K - 1] - q[0], J[K - 1] - J[0]) < 80, ce = No(X, 2.5, se), le = Mo(ce, 5), ue = Math.max(...ce) - Math.min(...ce), de = [];
	for (let e of c) de.push(...s.get(e));
	let { clusters: fe, gearBands: pe } = Ho(de, p), me = {}, he = {};
	for (let e of fe) me[e.gear] = e.inertia_gamma, he[e.gear] = e.rpm_per_kmh;
	let ge = s.get(c[c.length - 1]).map((e) => e.fuel_pct).filter(Number.isFinite), _e = ge.length > 0 ? ge[ge.length - 1] : NaN, ve = Math.max(3, Math.round(.5 * f));
	ve % 2 == 0 && (ve += 1);
	let ye = Math.floor(ve / 2), be = Math.max(5, Math.round(.8 * f));
	be % 2 == 0 && (be += 1);
	let xe = Math.floor(be / 2), Se = Math.max(2, Math.round(.5 * f)), Ce = o.some((e) => (e.canonical_name === "Steering Angle" || e.canonical_name === "steer_deg") && e.status === "derived" && e.source_column.includes("Proxy")), we = o.some((e) => (e.canonical_name === "Throttle Position" || e.canonical_name === "tps_pct") && e.status === "fallback"), Te = [], Ee = [], De = [], Oe = [], ke = Array(K).fill(0), Ae = Array.from({ length: K }, () => []), je = 0, Me = 0;
	if (D.forEach((e, n) => {
		let r = e.lap, i = s.get(r);
		je += i.length;
		let a = O.has(r), o = j.has(r), c = i.map((e) => e.fuel_pct).filter(Number.isFinite), l = c.length > 0 ? $(c) : null, u = 0;
		u = l !== null && Number.isFinite(_e) ? Math.max(0, (l - _e) / 100 * p.fuel_tank_lbs) : Math.max(0, D.length - 1 - n) * .9;
		let m = t.scale_weight_lbs + u, h = m / Math.max(t.scale_weight_lbs, 1), g = l !== null && Number.isFinite(_e), _ = t.use_dynamic_fuel_mass && g ? h : 1, v = i.map((e) => e.velocity_kmh / 3.6), y = v.map((e, t) => {
			let n = 0, r = 0;
			for (let e = Math.max(0, t - ye); e <= Math.min(i.length - 1, t + ye); e++) n += v[e], r++;
			return n / r;
		}), b = Mo(y, d), C = null;
		if (f >= 8) {
			let e = f >= 15 ? ye : xe;
			C = Mo(i.map((t, n) => {
				let r = 0, a = 0;
				for (let t = Math.max(0, n - e); t <= Math.min(i.length - 1, n + e); t++) r += i[t].rpm, a++;
				return r / a;
			}), d);
		}
		let w = Array(i.length), k = Array(i.length);
		for (let e = 0; e < i.length; e++) {
			let [t, n] = z(i[e].lat, i[e].lon);
			w[e] = t, k[e] = n;
		}
		let A = i.map((e) => ie(e.lat, e.lon)), M = i.map((e) => {
			let t = e.rpm / Math.max(e.velocity_kmh, 1);
			for (let [e, [n, r]] of Object.entries(pe)) if (t >= n && t <= r) return Number(e);
			return 0;
		}), P = Array(i.length), F = Array(i.length), I = Array(i.length), L = Array(i.length), R = Array(i.length);
		for (let e = 0; e < i.length; e++) {
			let t = Math.max(0, e - Se), n = Math.min(i.length - 1, e + Se), r = w[n] - w[t], a = k[n] - k[t];
			P[e] = r, F[e] = a, I[e] = i[n].time_s - i[t].time_s, L[e] = Math.hypot(r, a), R[e] = Math.atan2(r, a);
		}
		let B = i.some((e) => !Number.isFinite(e.steer_deg) || Math.abs(e.steer_deg) >= 720), V = null, H = null;
		if (Ce || B) {
			let e = Array(i.length);
			for (let t = 0; t < i.length; t++) {
				let n = R[t];
				if (t > 0) {
					for (; n - e[t - 1] > Math.PI;) n -= 2 * Math.PI;
					for (; n - e[t - 1] < -Math.PI;) n += 2 * Math.PI;
				}
				e[t] = n;
			}
			let t = Mo(e, d);
			V = Array(i.length), H = Array(i.length);
			for (let e = 0; e < i.length; e++) {
				let n = y[e] * t[e] / Ga;
				V[e] = n, H[e] = 2100 * (t[e] / Math.max(y[e], 3)) + 27.5 * n;
			}
		}
		let U = 0;
		for (let e = 0; e < i.length; e++) {
			let t = e >= xe && e < i.length - xe, n = t, s = t && (M[e] === 3 || M[e] === 4 || M[e] === 5);
			if (t) for (let t = e - xe; t <= e + xe; t++) (i[t].tps_pct < 95 || i[t].brake_bar >= .4 || we && b[t] <= .15) && (n = !1), M[t] !== M[e] && (s = !1);
			let c = I[e], l = L[e], u = c > .05 ? l / c : y[e], d = u > 8 ? (y[e] - u) / u * 100 : 0, p = l > .4 ? R[e] : 0, m = l > .4 ? Math.sin(p) : 0, g = l > .4 ? Math.cos(p) : 0, v = y[e];
			if (T > 0 && l > .4) {
				let t = T * (g * Math.cos(E) + m * Math.sin(E));
				v = Math.max(.5, y[e] + t);
			}
			let w = y[e] * v * v, D = me[M[e]] ?? .08, O = .08 * i[e].lat_g * i[e].lat_g * Ga, k = (x + S * (y[e] / $a) ** 2) * Ga, j = (1 + D) * b[e] + Ga * le[A[e]] + O + k, N = y[e] * j * _, P = y[e] * j * h, F = i[e].steer_deg, z = Ce && H || (!Number.isFinite(F) || Math.abs(F) >= 720) && H ? H[e] : F, B = {
				lap: r,
				rpm: i[e].rpm,
				tps_pct: i[e].tps_pct,
				brake_bar: i[e].brake_bar,
				sats: i[e].sats,
				lat_g: i[e].lat_g,
				steer_deg: z,
				v_ms: y[e],
				aero_q: w,
				hdg_sin: m,
				hdg_cos: g,
				gps_v_dev_pct: d,
				dv_dt: b[e],
				gear: M[e],
				gear_const: s,
				p_net_roll: N,
				p_net_roll_dyn: P,
				grid_idx: A[e]
			}, W = Ce && V ? Math.abs(i[e].lat_g) <= .22 && Math.abs(V[e]) <= .18 && Math.abs(z) <= 12 : Math.abs(i[e].lat_g) <= .22 && Math.abs(z) <= 12;
			if (W && f >= 15 && C !== null) {
				let t = 0;
				for (let n = Math.max(0, e - xe); n <= Math.min(i.length - 1, e + xe); n++) {
					let e = Math.abs(i[n].lat_g);
					e > t && (t = e);
				}
				let n = he[M[e]] ?? 0, r = n > 1 ? C[e] / Math.max(n * 3.6, 1) : b[e];
				(t > .35 || Math.abs(b[e] - r) > .55) && (W = !1);
			} else if (W && f >= 8 && C !== null) {
				let t = he[M[e]] ?? 0, n = t > 1 ? C[e] / Math.max(t * 3.6, 1) : b[e];
				Math.abs(b[e] - n) > 2 && (W = !1);
			}
			let G = n && s && i[e].sats >= 10 && W && (!we || b[e] > .25);
			o && !G && i[e].sats < 10 && n && s && W && (!we || b[e] > .25) && Me++, a && G && (U++, De.push(B)), o && (Te.push(B), G && (ke[A[e]]++, Ae[A[e]].push(M[e]), Ee.push(B)));
		}
		let W = (e.intVM - e.gpsM) / Math.max(e.gpsM, 1) * 100, G = Math.max(...i.map((e) => e.velocity_kmh));
		Oe.push({
			lap_number: r,
			is_flying: a,
			is_golden: r === N,
			lap_time_s: Number(e.dur.toFixed(2)),
			lap_time_formatted: Go(e.dur),
			gps_distance_m: Number(e.gpsM.toFixed(1)),
			integrated_v_distance_m: Number(e.intVM.toFixed(1)),
			distance_error_pct: Number(W.toFixed(3)),
			avg_satellites: Number((i.reduce((e, t) => e + t.sats, 0) / i.length).toFixed(1)),
			fuel_level_pct: l === null ? null : Number(l.toFixed(1)),
			estimated_mass_lbs: Number(m.toFixed(1)),
			wot_sample_count: U,
			top_speed_kmh: Number(G.toFixed(1)),
			top_speed_mph: Number((G / 1.609344).toFixed(1))
		});
	}), Ee.length === 0) for (let e of Te) e.gear_const && e.sats >= 10 && Math.abs(e.lat_g) <= .22 && Math.abs(e.steer_deg) <= 12 && e.dv_dt > .2 && Ee.push(e);
	if (Ee.length === 0 && Me > 0) throw Error(Xa);
	let Ne = no(f), Pe = De.length > 0 ? De.length : Ee.length;
	if (Pe < Ne) {
		let e = Pe / Math.max(f, 1);
		throw Error(`Insufficient full-throttle (WOT) data for statistical relevance: found ${Pe} clean straightaway WOT samples (${e.toFixed(1)}s at ${f} Hz), minimum ${Ne} required (~${15 .toFixed(0)}s of full-throttle pulls). Please upload a multi-lap session with more full-throttle straightaway pulls.`);
	}
	if (Ee.length === 0) throw Error("No clean straightaway full-throttle (WOT) samples found in the selected lap window.");
	let Fe = (e) => e.length > 0 ? e[Math.min(e.length - 1, Math.floor(e.length * .99))] : 0, Ie = Fe(Ee.map((e) => e.rpm).sort((e, t) => e - t));
	for (let e of [3, 4]) {
		let t = Ee.filter((t) => t.gear === e).map((e) => e.rpm).sort((e, t) => e - t);
		t.length >= 25 && (Ie = Math.max(Ie, Fe(t)));
	}
	let Le = Ie < 6100 ? Math.max(3500, Math.ceil(Ie / 250) * 250) : Ie < 6800 ? 6750 : 7750, Re = Ie < 6100 ? Math.max(1500, Le - 3e3) : Ie < 6800 ? 3500 : 4750, ze = Ie < 6100 ? Math.max(1750, Le - 2500) : 5250, Be = ze + 500, Ve = Math.max(Be + 500, Le - 250), He = typeof t.cda_override_m2 == "number" && t.cda_override_m2 > .2, Ue = He ? t.cda_override_m2 : p.cda_ref_m2, We = typeof t.cda_bound_pct == "number" ? t.cda_bound_pct : p.default_cda_bound_pct ?? .14, Ge = Math.max(0, Math.min(.5, We)), Ke = .5 * v * Ue / Math.max(y, 1), qe = Ee.filter((e) => e.rpm >= ze && e.rpm < Le), Je = [];
	for (let e = ze; e < Le; e += 250) Je.push(e + 125);
	let Ye = qe.filter((e) => e.gear === 3 || e.gear === 4), Xe = Ye.filter((e) => e.gear === 3).length, Ze = Ye.filter((e) => e.gear === 4).length, Qe = !1;
	Ye.length >= 30 && Xe >= 15 && Ze >= 15 && Je.filter((e) => {
		let t = Ye.filter((t) => t.gear === 3 && t.rpm >= e - 125 && t.rpm < e + 125).length, n = Ye.filter((t) => t.gear === 4 && t.rpm >= e - 125 && t.rpm < e + 125).length;
		return t >= 5 && n >= 5;
	}).length >= 2 && (Qe = !0);
	let $e = Qe ? Ye : qe, et = new Set($e.map((e) => e.gear)), tt = Je.filter((e) => $e.some((t) => t.rpm >= e - 125 && t.rpm < e + 125)), nt = Ke, rt = 1e-5;
	if ($e.length >= 20 && et.size >= 2 && tt.length >= 2) {
		let { beta: e, lastSe: t } = Uo($e.map((e) => [...tt.map((t) => +(e.rpm >= t - 125 && e.rpm < t + 125)), -e.aero_q]), $e.map((e) => e.p_net_roll));
		nt = e[e.length - 1], rt = t;
	}
	let it = Math.max((1 - Ge) * Ke, Math.min((1 + Ge) * Ke, nt)), at = t.bound_cda_prior ? He ? .65 * Ke + .35 * it : .35 * Ke + .65 * it : Math.max(0, nt), ot = at * y / Math.max(.5 * v, 1e-6), st = Ee.map((e) => ({
		...e,
		p_wheel_fitted: e.p_net_roll + at * e.aero_q,
		p_wheel_prior: e.p_net_roll + Ke * e.aero_q
	})), ct = st.filter((e) => e.gear === 5).length;
	if (se && C < 6 && ct >= 15 && st.length >= 60 && ze >= 5e3) {
		let e = st.filter((e) => e.rpm >= ze && e.rpm < Le), t = e.filter((e) => e.gear === 5), n = e.filter((e) => e.gear === 4 && e.rpm >= Le - 750), r = t.length > 0 ? t.reduce((e, t) => e + t.p_wheel_fitted / t.rpm, 0) / t.length : 0, i = n.length > 0 ? n.reduce((e, t) => e + t.p_wheel_fitted / t.rpm, 0) / n.length : 0, a = t.length >= 15 && n.length >= 20 && r < 1.1 * i;
		if (e.length >= 40 && a) {
			let t = Je.filter((t) => e.some((e) => e.rpm >= t - 125 && e.rpm < t + 125)), n = [];
			for (let r of t) {
				let t = e.filter((e) => e.rpm >= r - 125 && e.rpm < r + 125);
				t.length >= 10 && n.push([t.reduce((e, t) => e + t.hdg_cos, 0) / t.length, t.reduce((e, t) => e + t.hdg_sin, 0) / t.length]);
			}
			let r = 1;
			for (let e = 0; e < n.length; e++) for (let t = e + 1; t < n.length; t++) {
				let i = n[e][0] * n[t][0] + n[e][1] * n[t][1];
				i < r && (r = i);
			}
			if (t.length >= 3 && r < -.15) {
				let n = Math.max(at, 25e-5), r = Array(e.length), i = Array(e.length), a = Array(e.length), o = Array(e.length);
				for (let s = 0; s < e.length; s++) {
					let c = e[s], l = c.v_ms * c.v_ms, u = -2 * n * l * c.hdg_cos, d = -2 * n * l * c.hdg_sin;
					r[s] = u, i[s] = d, a[s] = [
						...t.map((e) => +(c.rpm >= e - 125 && c.rpm < e + 125)),
						u,
						d
					], o[s] = c.p_wheel_fitted;
				}
				let s = Wo(a, o, 60);
				if (s && s.length >= 2) {
					let t = s[s.length - 2], n = s[s.length - 1], a = Math.hypot(t, n);
					a > 3.5 && (t *= 3.5 / a, n *= 3.5 / a);
					for (let a = 0; a < e.length; a++) {
						let o = t * r[a] + n * i[a];
						e[a].p_wheel_fitted -= o, e[a].p_wheel_prior -= o;
					}
				}
			}
		}
	}
	let lt = [];
	for (let e = Re; e < Le; e += 250) lt.push(e + 125);
	let ut = lt.filter((e) => st.filter((t) => t.rpm >= e - 125 && t.rpm < e + 125).length >= 10);
	if (ut.length >= 3) {
		let e = ut[ut.length - 1], t = ut[ut.length - 2], n = ut[ut.length - 3], r = st.filter((t) => t.rpm >= e - 125 && t.rpm < e + 125), i = st.filter((e) => e.rpm >= t - 125 && e.rpm < t + 125), a = st.filter((e) => e.rpm >= n - 125 && e.rpm < n + 125), o = Math.hypot(r.reduce((e, t) => e + t.hdg_sin, 0) / r.length, r.reduce((e, t) => e + t.hdg_cos, 0) / r.length), s = r.reduce((e, t) => e + t.p_wheel_fitted, 0) / r.length, c = (i.reduce((e, t) => e + t.p_wheel_fitted, 0) + a.reduce((e, t) => e + t.p_wheel_fitted, 0)) / Math.max(i.length + a.length, 1);
		if (o >= .9 && r.length < .8 * i.length && s > c) {
			let e = Math.max(0, Math.min(1, (1 - o) / .1)), t = (s - c) * (1 - e);
			for (let e of r) e.p_wheel_fitted -= t;
		}
	}
	let dt = y / qa * h, ft = 1 / (1 - p.drivetrain_loss_pct / 100), pt = [];
	for (let e of lt) {
		let t = st.filter((t) => t.rpm >= e - 125 && t.rpm < e + 125);
		if (t.length === 0) continue;
		let n = t.length, r = t.reduce((e, t) => e + t.p_wheel_fitted, 0) / n, i = (n > 1 ? Math.sqrt(t.reduce((e, t) => e + (t.p_wheel_fitted - r) ** 2, 0) / (n - 1)) : 4) / Math.sqrt(n), a = t.reduce((e, t) => e + t.v_ms, 0) / n, o = t.reduce((e, t) => e + t.v_ms ** 3, 0) / n, s = t.reduce((e, t) => e + t.hdg_sin, 0) / n, c = t.reduce((e, t) => e + t.hdg_cos, 0) / n, l = (e) => {
			let n = t.filter((t) => t.gear === e);
			if (n.length >= 3) {
				let e = n.reduce((e, t) => e + t.p_wheel_fitted, 0) / n.length, t = Number((n.reduce((e, t) => e + t.hdg_sin, 0) / n.length).toFixed(4)), r = Number((n.reduce((e, t) => e + t.hdg_cos, 0) / n.length).toFixed(4));
				return [
					Number((e * dt).toFixed(1)),
					n.length,
					t,
					r
				];
			}
			return [
				null,
				0,
				null,
				null
			];
		}, [u, d, f, p] = l(3), [m, h, g, _] = l(4), [v, y, b, x] = l(5);
		pt.push({
			rpm: e,
			cnt: n,
			meanSpec: r,
			seSpec: i,
			vMeanMs: a,
			vCubeMean: o,
			hSin: s,
			hCos: c,
			g3w: u,
			g3c: d,
			g3hs: f,
			g3hc: p,
			g4w: m,
			g4c: h,
			g4hs: g,
			g4hc: _,
			g5w: v,
			g5c: y,
			g5hs: b,
			g5hc: x
		});
	}
	let mt = pt.filter((e) => e.cnt >= 10);
	if (mt.length === 0 && (mt = pt), mt.length === 0) throw Error("Insufficient full-throttle RPM coverage found to reconstruct a wheel horsepower curve.");
	let ht = mt.reduce((e, t) => t.meanSpec > e.meanSpec ? t : e), gt = ht.rpm, _t = ht.meanSpec, vt = ht.seSpec, yt = [
		-2e3,
		-1500,
		-1e3,
		-500,
		0,
		500
	].map((e) => gt + e), bt = pt.map((e) => {
		let t = e.meanSpec * dt, n = 1.96 * e.seSpec * dt, r = t * ft, i = 5252.1131 / Math.max(e.rpm, 1);
		return {
			rpm: e.rpm,
			p_spec_w_kg: Number(e.meanSpec.toFixed(2)),
			p_spec_se_w_kg: Number(e.seSpec.toFixed(2)),
			whp: Number(t.toFixed(1)),
			whp_ci_low: Number((t - n).toFixed(1)),
			whp_ci_high: Number((t + n).toFixed(1)),
			bhp: Number(r.toFixed(1)),
			wtq_lbft: Number((t * i).toFixed(1)),
			wtq_ci_low: Number(((t - n) * i).toFixed(1)),
			wtq_ci_high: Number(((t + n) * i).toFixed(1)),
			ctq_lbft: Number((r * i).toFixed(1)),
			sample_count: e.cnt,
			is_nasa_6pt: yt.includes(e.rpm),
			v_mean_ms: Number(e.vMeanMs.toFixed(3)),
			v_cube_mean: Number(e.vCubeMean.toFixed(2)),
			hdg_sin: Number(e.hSin.toFixed(4)),
			hdg_cos: Number(e.hCos.toFixed(4)),
			gear3_whp: e.g3w,
			gear3_wtq: e.g3w === null ? null : Number((e.g3w * i).toFixed(1)),
			gear3_count: e.g3c,
			gear3_hdg_sin: e.g3hs,
			gear3_hdg_cos: e.g3hc,
			gear4_whp: e.g4w,
			gear4_wtq: e.g4w === null ? null : Number((e.g4w * i).toFixed(1)),
			gear4_count: e.g4c,
			gear4_hdg_sin: e.g4hs,
			gear4_hdg_cos: e.g4hc,
			gear5_whp: e.g5w,
			gear5_wtq: e.g5w === null ? null : Number((e.g5w * i).toFixed(1)),
			gear5_count: e.g5c,
			gear5_hdg_sin: e.g5hs,
			gear5_hdg_cos: e.g5hc
		};
	}), xt = pt.map((e) => e.rpm), St = pt.map((e) => e.meanSpec), Ct = pt.map((e) => e.seSpec), wt = [], Tt = null;
	if (xt.length >= 3) {
		Tt = Po(xt, St);
		let e = Po(xt, Ct), t = xt[0], n = xt[xt.length - 1], r = Math.floor(t / 50) * 50;
		for (let i = r; i <= n; i += 50) {
			if (i < t) continue;
			let n = Tt(i), r = Math.max(.2, e(i)), a = n * dt, o = 1.96 * r * dt, s = a * ft, c = 5252.1131 / Math.max(i, 1);
			wt.push({
				rpm: i,
				p_spec_w_kg: Number(n.toFixed(2)),
				whp: Number(a.toFixed(1)),
				whp_ci_low: Number((a - o).toFixed(1)),
				whp_ci_high: Number((a + o).toFixed(1)),
				bhp: Number(s.toFixed(1)),
				wtq_lbft: Number((a * c).toFixed(1)),
				wtq_ci_low: Number(((a - o) * c).toFixed(1)),
				wtq_ci_high: Number(((a + o) * c).toFixed(1)),
				ctq_lbft: Number((s * c).toFixed(1)),
				is_nasa_6pt: yt.includes(i)
			});
		}
	}
	let Et = st.filter((e) => e.rpm >= Re && e.rpm <= Le && e.p_wheel_fitted > 40 && e.p_wheel_fitted < 320), Dt = Math.max(1, Math.floor(Et.length / 220)), Ot = [];
	for (let e = 0; e < Et.length; e += Dt) {
		let t = Et[e], n = t.p_wheel_fitted * dt, r = n * 5252.1131 / Math.max(t.rpm, 1);
		Ot.push({
			rpm: Math.round(t.rpm),
			p_spec_w_kg: Number(t.p_wheel_fitted.toFixed(2)),
			whp: Number(n.toFixed(1)),
			wtq_lbft: Number(r.toFixed(1)),
			gear: t.gear,
			lap: t.lap
		});
	}
	let kt = [];
	for (let e of yt) {
		let t = pt.find((t) => t.rpm === e && t.cnt >= 1);
		t ? kt.push(t.meanSpec) : Tt !== null && kt.push(Tt(e));
	}
	let At = kt.length > 0 ? kt.reduce((e, t) => e + t, 0) / kt.length : _t, jt = _t * dt, Mt = At * dt, Nt = Math.round(jt), Pt = Math.round(Mt), Ft = t.filing_mode === "nasa_6pt" ? Mt : jt, It = t.filing_mode === "nasa_6pt" ? Pt : Nt, Lt = t.scale_weight_lbs / Math.max(It, 1), Rt = Lt + t.mod_factor, zt = Rt - m.min_wt_hp, Bt = Math.max(m.pass_with_rounding - t.mod_factor, 1), Vt = t.scale_weight_lbs / Bt, Ht = [], Ut = y / 745.7 * h;
	if (Te.length > 0) {
		let e = Te.filter((e) => e.gear_const && e.sats >= 10 && Math.abs(e.lat_g) <= .22 && Math.abs(e.steer_deg) <= 12 && e.rpm >= ze && e.rpm <= Le && e.dv_dt > .15 && (e.tps_pct < 95 || e.brake_bar >= .4)), t = Math.max(...Te.map((e) => e.tps_pct)), n = Te.filter((e) => e.tps_pct > 60).map((e) => e.brake_bar), r = n.length > 0 ? $(n) : 0, i = 0;
		e.length >= 12 && (i = e.reduce((e, t) => e + t.p_net_roll + at * t.aero_q, 0) / e.length * Ut);
		let a = st.length < 25 && i > .8 * Vt || t < 94.8 && i > .8 * Vt || r >= .4 && i > .8 * Vt || e.length >= 40 && i > Vt * 1.02;
		Ht.push({
			gate_id: "GATE-01",
			name: "TPS / Brake Spoofing",
			exploit_vector: "Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter",
			countermeasure: "Unconditional Kinematic Scan across all straightaway accelerations",
			status: a ? "FAIL" : "PASS",
			metric_label: "Unconditional Scan",
			metric_value: `Max TPS ${t.toFixed(1)}% | Sub-95% Mean: ${i.toFixed(0)} WHP`,
			threshold_label: `Sub-95% <= ${Vt.toFixed(0)} WHP`,
			detail: a ? `TAMPER DETECTED: Straightaway bursts average ${i.toFixed(1)} WHP while reporting <95% TPS (max ${t.toFixed(1)}%) or brake offset (${r.toFixed(2)} bar).` : `Verified ${st.length.toLocaleString()} clean WOT samples (max TPS ${t.toFixed(1)}%, baseline brake ${r.toFixed(2)} bar). Unconditional scan clean.`
		});
	}
	let Wt = "PASS", Gt = "0.0% Delta (Low N)", Kt = "Corner-exit acceleration envelope within straight-line power limit.";
	if (Te.length > 0 && st.length > 10) {
		let e = [];
		for (let t = 2; t < Te.length - 2; t++) {
			let n = Te[t], r = !0;
			for (let e = t - 2; e <= t + 2; e++) if (Te[e].lap !== n.lap || Te[e].tps_pct < 95) {
				r = !1;
				break;
			}
			r && n.gear_const && n.sats >= 10 && n.brake_bar < .4 && Math.abs(n.lat_g) >= .28 && Math.abs(n.lat_g) <= .78 && n.dv_dt > .15 && n.rpm >= Be && n.rpm <= Ve && e.push(n);
		}
		let t = st.filter((e) => e.rpm >= Be && e.rpm <= Ve), n = t.length >= 10 ? t.reduce((e, t) => e + t.p_wheel_fitted, 0) / t.length : _t;
		if (e.length >= 20 && n > 0) {
			let t = e.reduce((e, t) => e + t.p_net_roll + at * t.aero_q, 0) / e.length, r = (t - n) / n * 100, i = t * Ut, a = r > 5;
			Wt = a ? "FAIL" : r > 3.5 ? "WARN" : "PASS", Gt = `${i.toFixed(0)} WHP (${r >= 0 ? "+" : ""}${r.toFixed(1)}% vs Straight)`, Kt = a ? `TAMPER DETECTED: Corner-exit WOT power (0.28–0.78g) averages ${i.toFixed(1)} WHP (${r >= 0 ? "+" : ""}${r.toFixed(1)}% above matched straight-line WOT).` : `Evaluated ${e.length.toLocaleString()} corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (${r >= 0 ? "+" : ""}${r.toFixed(1)}%).`;
		}
	}
	Ht.push({
		gate_id: "GATE-02",
		name: "Corner-Exit Overboost",
		exploit_vector: "Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit",
		countermeasure: "Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)",
		status: Wt,
		metric_label: "Exit vs Straight",
		metric_value: Gt,
		threshold_label: "<= +5.0% vs WOT",
		detail: Kt
	});
	let qt = 0;
	if (st.length > 0) {
		let e = .35 * Ke + .65 * Math.min(1.14 * Ke, Math.max(.86 * Ke, nt)), t = [];
		for (let e = ze; e < Le; e += 250) t.push(e + 125);
		let n = 0, r = 0, i = 0;
		for (let a of t) {
			let t = st.filter((e) => e.gear === 3 && e.rpm >= a - 125 && e.rpm < a + 125), o = st.filter((e) => e.gear === 4 && e.rpm >= a - 125 && e.rpm < a + 125), s = t.length, c = o.length;
			if (s >= 5 && c >= 5) {
				let a = t.reduce((t, n) => t + (n.p_net_roll + e * n.aero_q), 0) / s, l = o.reduce((t, n) => t + (n.p_net_roll + e * n.aero_q), 0) / c, u = 2 * s * c / (s + c);
				r += u * a, i += u * l, n += u;
			}
		}
		if (n > 0) {
			let e = r / n;
			qt = (i / n - e) / Math.max(e, 1) * 100;
		}
	}
	let Jt = nt / Math.max(Ke, 1e-6), Yt = qt > 3 || nt < .45 * Ke, Xt = Yt ? "FAIL" : qt > 2.2 ? "WARN" : "PASS";
	Ht.push({
		gate_id: "GATE-03",
		name: "Gear-Dependent Map Skew",
		exploit_vector: "Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression",
		countermeasure: "Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity",
		status: Xt,
		metric_label: "G4/G3 Parity",
		metric_value: `G4 vs G3: ${qt >= 0 ? "+" : ""}${qt.toFixed(2)}% | k_raw: ${nt.toFixed(5)}`,
		threshold_label: "G4 - G3 <= +3.0%",
		detail: Yt ? `TAMPER DETECTED: 4th-gear WHP exceeds 3rd-gear WHP by ${qt >= 0 ? "+" : ""}${qt.toFixed(2)}% (> +3.0% limit) / unconstrained drag skewed (${Jt.toFixed(2)}x prior).` : `Cross-gear convergence verified: 4th vs 3rd gear delta ${qt >= 0 ? "+" : ""}${qt.toFixed(2)}% (limit <= +3.0%); unconstrained k_aero within ${(Math.abs(Jt - 1) * 100).toFixed(1)}% of reference prior.`
	});
	let Zt = "PASS", Qt = "Single/Short Run", $t = "Sector trap speed consistent with reconstructed wheel power.", en = De.map((e) => ({
		lap: e.lap,
		rpm: e.rpm,
		gear: e.gear,
		p_wheel_fitted: e.p_net_roll + at * e.aero_q,
		p_wheel_g6: e.p_net_roll_dyn + at * e.aero_q
	}));
	if (en.length > 30 && At > 0) {
		let e = /* @__PURE__ */ new Map();
		for (let t of en) if (t.rpm >= Be) {
			let n = e.get(t.lap) || [];
			n.push(t.p_wheel_fitted), e.set(t.lap, n);
		}
		let t = [];
		for (let n of e.values()) n.length >= 25 && t.push(n.reduce((e, t) => e + t, 0) / n.length);
		let n = 1.8;
		if (t.length >= 4) {
			let e = [...t].sort((e, t) => t - e), r = (e[0] + e[1] + e[2]) / 3, i = $(t);
			n = (r - i) / Math.max(i, 1) * 100;
		}
		let r = n > 7.5;
		Zt = r ? "FAIL" : n > 5.5 && n <= 7.5 ? "WARN" : "PASS", Qt = `Top-3 Lap Spread: ${n >= 0 ? "+" : ""}${n.toFixed(2)}%`, $t = r ? `SANDBAGGING DETECTED: Top-3 burst laps exceed median stint WOT power by ${n >= 0 ? "+" : ""}${n.toFixed(2)}%.` : `Consistent WOT deployment across ${t.length} flying laps (top-3 lap envelope ${n >= 0 ? "+" : ""}${n.toFixed(2)}% vs session median; repeatability +/-1.5%).`;
	}
	Ht.push({
		gate_id: "GATE-04",
		name: "On-Track Sandbagging",
		exploit_vector: "Lifts early or drags brake on straights once ahead to depress mean WOT power",
		countermeasure: "98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit",
		status: Zt,
		metric_label: "Burst Envelope",
		metric_value: Qt,
		threshold_label: "Spread <= +6.0%",
		detail: $t
	});
	let tn = Oe.filter((e) => e.is_flying), nn = tn.length > 0 ? $(tn.map((e) => e.distance_error_pct)) : 0, rn = Math.abs(nn), an = De.filter((e) => e.sats >= 10 && e.v_ms >= 18 && Math.abs(e.lat_g) <= .18).map((e) => e.gps_v_dev_pct), on = De.filter((e) => e.sats >= 10 && e.v_ms >= 22 && e.rpm >= Be && Math.abs(e.lat_g) <= .18).map((e) => e.gps_v_dev_pct), sn = an.length >= 15 ? $(an) : nn, cn = on.length >= 12 ? $(on) : sn, ln = Math.max(Math.abs(sn), Math.abs(cn)), un = 0, dn = new Map(fe.map((e) => [e.gear, e.relative_ratio]));
	if (dn.has(3) && dn.has(4) && p.declared_gear_ratios[3] && p.declared_gear_ratios[4]) {
		let e = Math.max(dn.get(5) ?? 1, 1e-6), t = dn.get(3) / e, n = dn.get(4) / e, r = [];
		for (let [e, i, a] of [[
			"3",
			"4",
			"5"
		], [
			"2",
			"3",
			"4"
		]]) if (p.declared_gear_ratios[e] && p.declared_gear_ratios[i] && p.declared_gear_ratios[a]) {
			let o = Math.max(p.declared_gear_ratios[a], 1e-6), s = p.declared_gear_ratios[e] / o, c = p.declared_gear_ratios[i] / o, l = Math.abs(t - s) / Math.max(s, 1e-6) * 100, u = Math.abs(n - c) / Math.max(c, 1e-6) * 100;
			r.push(Math.max(l, u));
		}
		r.length > 0 && (un = Math.min(...r));
	}
	let fn = rn > .55 || ln > 1.25 || un > 5.5, pn = fn ? "FAIL" : rn > .4 || ln > .85 ? "WARN" : "PASS";
	Ht.push({
		gate_id: "GATE-05",
		name: "Speed / Time / RPM File Integrity",
		exploit_vector: "Edits CSV Speed (globally or on full-throttle straights), stretches Time, or shifts RPM",
		countermeasure: "Straightaway GPS Speed Lock + 2D Track Loop Length + Lap-Time Cross-Check",
		status: pn,
		metric_label: "GPS Speed Lock",
		metric_value: `Loop: ${nn >= 0 ? "+" : ""}${nn.toFixed(2)}% | WOT dGPS/dt: ${cn >= 0 ? "+" : ""}${cn.toFixed(2)}%`,
		threshold_label: "Loop <=0.55% | WOT <=1.25%",
		detail: fn ? `TAMPER DETECTED: Reported Speed deviates from WGS84 GPS geometry (Loop ${nn >= 0 ? "+" : ""}${nn.toFixed(2)}%, High-RPM WOT d(Lat,Lon)/dt ${cn >= 0 ? "+" : ""}${cn.toFixed(2)}%) or gear ratio shift (${un.toFixed(1)}%).` : `Loop integral matches 2D GPS within ${nn >= 0 ? "+" : ""}${nn.toFixed(2)}%, straightaway WOT d(Lat,Lon)/dt matches reported Speed within ${cn >= 0 ? "+" : ""}${cn.toFixed(2)}%, and gear ratios match within ${un.toFixed(2)}%.`
	});
	let mn = "PASS", hn = "Short Stint (<4 Laps)", gn = "Short stint; impound scale weight directly represents competition mass.";
	if (en.length > 30 && tn.length >= 4) {
		let e = Oe.map((e) => e.fuel_level_pct).filter((e) => e !== null && Number.isFinite(e)), t = e.length >= 2 ? Math.max(0, (e[0] - e[e.length - 1]) / 100 * p.fuel_tank_lbs) : tn.length * .95, n = [...new Set(en.map((e) => e.lap))].sort((e, t) => e - t), r = Math.max(1, Math.floor(n.length / 4)), i = new Set(n.slice(0, r)), a = new Set(n.slice(-r)), o = en.filter((e) => i.has(e.lap) && e.rpm >= ze), s = en.filter((e) => a.has(e.lap) && e.rpm >= ze), c = en.filter((e) => i.has(e.lap) && e.rpm >= Be), l = en.filter((e) => a.has(e.lap) && e.rpm >= Be), u = 0;
		if (c.length >= 15 && l.length < 5) u = 8.5;
		else if (o.length >= 15 && s.length >= 15) {
			let e = /* @__PURE__ */ new Map();
			for (let t of o) {
				let n = Math.floor((t.rpm - ze) / 250), r = `${t.gear}:${n}`, i = e.get(r);
				i ? i.push(t.p_wheel_g6) : e.set(r, [t.p_wheel_g6]);
			}
			let t = /* @__PURE__ */ new Map();
			for (let e of s) {
				let n = Math.floor((e.rpm - ze) / 250), r = `${e.gear}:${n}`, i = t.get(r);
				i ? i.push(e.p_wheel_g6) : t.set(r, [e.p_wheel_g6]);
			}
			let n = 0, r = 0, i = 0, a = 0;
			for (let [o, s] of e.entries()) {
				let e = t.get(o);
				if (e && s.length >= 3 && e.length >= 3) {
					let t = Math.min(s.length, e.length), o = s.reduce((e, t) => e + t, 0) / s.length, c = e.reduce((e, t) => e + t, 0) / e.length;
					n += t * o, r += t * c, i += t, a++;
				}
			}
			if (a >= 2 && i >= 10) {
				let e = n / i, t = r / i;
				u = (e - t) / Math.max(t, 1) * 100;
			} else if (c.length >= 15 && l.length >= 15) {
				let e = c.reduce((e, t) => e + t.p_wheel_g6, 0) / c.length, t = l.reduce((e, t) => e + t.p_wheel_g6, 0) / l.length;
				u = (e - t) / Math.max(t, 1) * 100;
			}
		}
		let d = u > 5.5;
		mn = d ? "FAIL" : "PASS", hn = `Burn: ${t.toFixed(1)} lbs | Early/Late: ${u >= 0 ? "+" : ""}${u.toFixed(1)}%`, gn = d ? `TAMPER DETECTED: Early heavy-fuel WOT exceeds late-stint output by ${u >= 0 ? "+" : ""}${u.toFixed(1)}% (late-stint coasting detected).` : `Tracked ${t.toFixed(1)} lbs fuel burn across stint; ${A.mode === "last_5_scale" ? "Impound Scale Lap Window active" : "dynamic lap mass m(L) verified"}. Early vs late WOT parity ${u >= 0 ? "+" : ""}${u.toFixed(1)}%.`;
	}
	Ht.push({
		gate_id: "GATE-06",
		name: "Heavy-Fuel Early Pushing",
		exploit_vector: "Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP",
		countermeasure: "Dynamic Lap Fuel-Mass Back-Calculation m(L) & Impound Scale Lap Window",
		status: mn,
		metric_label: "Fuel Mass Audit",
		metric_value: hn,
		threshold_label: "Early-Late <= +5.5%",
		detail: gn
	});
	let _n = Ht.some((e) => e.status === "FAIL"), vn = "PASS", yn = "", bn = "";
	if (_n) {
		vn = "FLAGGED";
		let e = Ht.filter((e) => e.status === "FAIL").map((e) => e.gate_id).join(", ");
		yn = `TAMPER FLAG — TECH AUDIT REQUIRED (${e})`, bn = `Telemetry integrity check failed (${e}). Vehicle held for Series Director ECU/CAN inspection.`;
	} else Rt < m.pass_with_rounding ? (vn = "FLAGGED", yn = `FLAGGED — EXCEEDS ${m.label} CLASS LIMIT`, bn = `Adjusted Wt/HP ${Rt.toFixed(2)} : 1 is below ${m.label} minimum ${m.min_wt_hp.toFixed(2)} : 1 (${It} WHP @ ${t.scale_weight_lbs.toFixed(0)} lbs).`) : Rt < m.min_wt_hp + .015 ? (vn = "BORDERLINE", yn = `BORDERLINE PASS — ${m.label} (.995 ROUNDING TOLERANCE)`, bn = `Adjusted Wt/HP ${Rt.toFixed(3)} : 1 qualifies within NASA .995 rounding margin (>= ${m.pass_with_rounding.toFixed(3)} : 1).`) : (vn = "PASS", yn = `PASS — QUALIFIES FOR ${m.label}`, bn = `Adjusted Wt/HP ${Rt.toFixed(2)} : 1 clears ${m.label} minimum ${m.min_wt_hp.toFixed(2)} : 1 (+${zt.toFixed(2)} margin) with all 6 Anti-Cheat Gates clear.`);
	let xn = [], Sn = Math.max(1, Math.floor(j.size / 5));
	for (let e = 0; e < K; e += 2) {
		let t = ke[e] + (ke[e + 1] || 0), n = [...Ae[e], ...Ae[e + 1] || []], r = null;
		if (n.length > 0) {
			let e = /* @__PURE__ */ new Map();
			for (let t of n) e.set(t, (e.get(t) || 0) + 1);
			r = [...e.entries()].reduce((e, t) => t[1] > e[1] ? t : e)[0];
		}
		xn.push({
			s_m: Number(ne[e].toFixed(1)),
			x_m: Number(q[e].toFixed(2)),
			y_m: Number(J[e].toFixed(2)),
			lat_deg: Number(Y[e].toFixed(6)),
			lon_deg: Number(re[e].toFixed(6)),
			altitude_m: Number(ce[e].toFixed(2)),
			grade_pct: Number((le[e] * 100).toFixed(2)),
			wot_count: t,
			is_wot_zone: t >= Sn,
			dominant_gear: r
		});
	}
	let Cn = Va($(Y), $(re), te).formattedTrackName, Z = go(Oe, te, Ht, ln, cn), wn = performance.now() - n, Tn = bt.filter((e) => e.sample_count >= 5), En = Tn.length > 0 ? Tn : bt, Dn = En.length > 0 ? En.reduce((e, t) => (t.wtq_lbft || 0) > (e.wtq_lbft || 0) ? t : e) : null, On = En.filter((e) => e.rpm >= 5250 && e.rpm <= 7e3), kn = On.length > 0 ? On : En, An = kn.length > 0 ? kn.reduce((e, t) => e + (t.wtq_lbft || 0), 0) / kn.length : 0;
	return {
		session_id: Math.random().toString(36).slice(2, 10),
		session_label: r,
		detected_platform: i,
		file_count: a,
		total_laps: c.length,
		flying_laps_count: j.size,
		all_flying_laps_total: O.size,
		lap_window_mode: A.mode,
		lap_window_label: k ? `${A.label}${Ya}` : A.label,
		golden_lap_number: N,
		golden_lap_time_s: Number(M.dur.toFixed(2)),
		golden_lap_time_formatted: Go(M.dur),
		track_name: Cn,
		track_length_m: Number(te.toFixed(1)),
		elevation_delta_m: Number(ue.toFixed(1)),
		max_climb_pct: Number((Math.max(...le) * 100).toFixed(1)),
		max_drop_pct: Number((Math.min(...le) * 100).toFixed(1)),
		sample_rate_hz: f,
		total_samples: je,
		wot_samples: st.length,
		solve_time_ms: Number(wn.toFixed(1)),
		chassis: p,
		effective_cda_ref_m2: Number(Ue.toFixed(3)),
		cda_bound_pct: Ge,
		vision_override_active: He,
		vision_override_label: He ? t.vision_override_label || "Photo Aero Override" : null,
		bound_cda_prior: t.bound_cda_prior,
		use_dynamic_fuel_mass: t.use_dynamic_fuel_mass,
		tire_compound: b,
		crr_used: Number(x.toFixed(4)),
		wind_applied_mph: C,
		wind_applied_dir_deg: w,
		wind_applied_cardinal: Ua(w),
		k_aero_m_inv: Number(at.toFixed(6)),
		k_aero_se_m_inv: Number(rt.toFixed(6)),
		k_aero_unconstrained_m_inv: Number(nt.toFixed(6)),
		k_aero_prior_m_inv: Number(Ke.toFixed(6)),
		fitted_cda_m2: Number(ot.toFixed(3)),
		compliance: {
			selected_class: m.id,
			min_class_ratio: m.min_wt_hp,
			pass_floor_ratio: m.pass_with_rounding,
			filing_mode: t.filing_mode,
			scale_weight_lbs: t.scale_weight_lbs,
			scale_weight_kg: Number(y.toFixed(1)),
			mod_factor: t.mod_factor,
			ambient_temp_f: t.ambient_temp_f,
			baro_inhg: t.baro_inhg,
			humidity_pct: t.humidity_pct,
			sae_j1349_factor: Number(h.toFixed(4)),
			std_factor: Number(g.toFixed(4)),
			din_70020_factor: Number(_.toFixed(4)),
			air_density_kg_m3: Number(v.toFixed(4)),
			peak_rpm: gt,
			peak_spec_w_kg: Number(_t.toFixed(2)),
			peak_spec_se_w_kg: Number(vt.toFixed(2)),
			peak_whp: Number(jt.toFixed(1)),
			peak_whp_rounded: Nt,
			peak_bhp_rounded: Math.round(jt * ft),
			peak_wtq_lbft: Dn ? Number((Dn.wtq_lbft || 0).toFixed(1)) : void 0,
			peak_wtq_rpm: Dn ? Dn.rpm : void 0,
			avg_wtq_lbft: Number(An.toFixed(1)),
			nasa_6pt_rpms: yt,
			nasa_6pt_spec_w_kg: Number(At.toFixed(2)),
			nasa_6pt_whp: Number(Mt.toFixed(1)),
			nasa_6pt_whp_rounded: Pt,
			nasa_6pt_bhp_rounded: Math.round(Mt * ft),
			certified_whp: Number(Ft.toFixed(1)),
			certified_whp_rounded: It,
			base_wt_hp: Number(Lt.toFixed(2)),
			adjusted_wt_hp: Number(Rt.toFixed(2)),
			margin_wt_hp: Number(zt.toFixed(2)),
			verdict: vn,
			verdict_title: yn,
			verdict_subtitle: bn,
			tamper_flagged: _n
		},
		channel_mappings: o,
		gear_clusters: fe,
		dyno_bins: bt,
		dyno_smooth_50rpm: wt,
		wot_scatter_samples: Ot,
		transponder_audit: Z,
		track_map: xn,
		laps: Oe,
		anticheat_gates: Ht
	};
}
async function Yo(e) {
	let t = new Uint8Array(await e.arrayBuffer()), n = "", r = e.name, i = t, a = e.name;
	if (e.name.toLowerCase().endsWith(".zip")) {
		let n = H(t), o = Object.entries(n).filter(([e]) => {
			let t = e.split("/").pop() || e;
			return !e.endsWith("/") && !e.includes("__MACOSX") && !t.startsWith(".") && !t.startsWith("__") && bo.test(t);
		}).sort(([e], [t]) => e.localeCompare(t, void 0, { numeric: !0 }));
		if (o.length === 0) throw Error("ZIP archive contains no supported telemetry files (.xrk, .xrz, .csv, .vbo, .tsv, .msl, .txt).");
		let s = o[Math.min(2, o.length - 1)];
		r = `${e.name} -> ${s[0]}`, a = s[0], i = s[1];
	}
	if (Ta(i, a)) {
		let e = La(i, a), t = [], n = Math.min(80, e.rowCount);
		for (let e = 0; e < n; e++) t.push(e);
		let o = e.rowCount - n;
		if (o > 0) {
			let e = Math.min(240, o);
			for (let r = 0; r < e; r++) {
				let i = e === 1 ? o - 1 : Math.round(r * (o - 1) / (e - 1));
				t.push(n + i);
			}
		}
		let s = t.map((t) => e.columns.map((e) => e[t]));
		return {
			filename: r,
			headers: e.headers,
			units: e.units,
			sampleRows: s,
			contiguousRows: n
		};
	}
	let o = a.toLowerCase();
	if (o.endsWith(".xrk") || o.endsWith(".xrz")) throw Error(`File "${a}" does not have a valid AiM RaceStudio .XRK or zlib-compressed .XRZ binary header.`);
	if (e.name.toLowerCase().endsWith(".zip")) n = Co(i, a, !1);
	else {
		let e = i.length > 1048576;
		n = Co(i.subarray(0, Math.min(i.length, 1048576)), a, e);
	}
	let s = n.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n"), c = [], l = [], u = 0, d = !1, f = ",", p = !1;
	if (r.toLowerCase().endsWith(".vbo") || s.slice(0, 80).some((e) => e.trim().toLowerCase() === "[column names]")) {
		d = !0;
		let e = "";
		for (let t = 0; t < s.length; t++) {
			let n = s[t].trim();
			if (n) {
				if (n.startsWith("[") && n.endsWith("]")) {
					if (e = n.toLowerCase(), e === "[data]") {
						u = t + 1;
						break;
					}
				} else e === "[column names]" ? c.push(...n.split(/\s+/)) : (e === "[channel units]" || e === "[units]") && l.push(...n.split(/\s+/));
			}
		}
	} else if (s.slice(0, 80).some((e) => e.trim().toLowerCase() === "[column name]" || e.trim().toLowerCase() === "[column names]")) for (let e = 0; e < Math.min(s.length, 80); e++) {
		let t = s[e].trim().toLowerCase();
		if (t === "[unit]" || t === "[units]" || t === "[channel units]") f = Oo(s.slice(e + 1, e + 25), r), l = ko(s[e + 1] || "", f);
		else if (t === "[column name]" || t === "[column names]") {
			f = Oo(s.slice(e + 1, e + 25), r), p = f === ";", c = ko(s[e + 1] || "", f), u = e + 2;
			break;
		}
	}
	else {
		f = Oo(s, r), p = f === ";";
		let e = (e) => e.replace(/\s*\*[a-z0-9_-]+\s*$/i, "").replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, "").trim(), t = (t) => e(t).replace(/[\s_-]+/g, "_").replace(/^_+|_+$/g, ""), n = (e) => {
			let t = e.replace(/^\uFEFF/, "").trim();
			return t.length >= 2 && (t.startsWith("\"") && t.endsWith("\"") || t.startsWith("'") && t.endsWith("'")) && (t = t.slice(1, -1).trim()), t.toLowerCase();
		}, i = /* @__PURE__ */ new Set();
		for (let e of Object.values(wo)) for (let n of e) i.add(n), i.add(t(n));
		let a = [];
		for (let e = 0; e < Math.min(s.length, 85); e++) {
			let t = s[e].trim();
			if (!t || t.startsWith("#") || t.startsWith("//") || f !== ";" && t.startsWith(";")) continue;
			let n = ko(s[e], f).map((e) => e.replace(/^["']|["']$/g, "").trim());
			n.length >= 2 && (n[0].toLowerCase() === "beacon markers" || n[0].toLowerCase() === "segment times") || a.push({
				lineIdx: e,
				cols: n
			});
		}
		for (let r = 0; r < a.length; r++) {
			let { lineIdx: o, cols: s } = a[r], d = s.filter((e) => e !== "");
			if (d.length >= 4 && s.length >= 4) {
				if (d.slice(0, 8).filter((e) => Io(e, p)).length >= d.slice(0, 8).length * .5) continue;
				if (d.filter((r) => {
					let a = n(r);
					return i.has(a) || i.has(e(a)) || i.has(t(a));
				}).length >= 2) {
					if (c = s, u = o + 1, r + 1 < a.length) {
						let e = a[r + 1], t = e.cols.filter((e) => e !== ""), n = t.slice(0, 8).filter((e) => Io(e, p)).length;
						t.length > 0 && n === 0 && (l = e.cols, u = e.lineIdx + 1);
					}
					break;
				}
			}
		}
		if (c.length === 0) for (let e = 0; e < a.length; e++) {
			let { lineIdx: t, cols: n } = a[e], r = n.filter((e) => e !== "");
			if (r.length >= 4 && r.slice(0, 6).every((e) => !Io(e, p))) {
				if (e + 1 < a.length) {
					let r = a[e + 1], i = r.cols.filter((e) => e !== ""), o = i.slice(0, 6).filter((e) => Io(e, p)).length;
					if (i.length >= 4 && o >= Math.min(3, i.length)) {
						c = n, u = t + 1;
						break;
					}
					if (e + 2 < a.length && i.length >= 3 && o === 0) {
						let t = a[e + 2].cols.filter((e) => e !== ""), i = t.slice(0, 6).filter((e) => Io(e, p)).length;
						if (t.length >= 4 && i >= 3) {
							c = n, l = r.cols, u = r.lineIdx + 1;
							break;
						}
					}
				} else {
					c = n, u = t + 1;
					break;
				}
			}
		}
		if (c.length > 0) for (; u < s.length;) {
			let e = s[u].trim();
			if (!e || e.startsWith("#") || e.startsWith("//")) {
				u++;
				continue;
			}
			let t = ko(e, f).map((e) => e.replace(/^["']|["']$/g, "").trim()).filter((e) => e !== "");
			if (t.length > 0 && t.slice(0, 8).filter((e) => Io(e, p)).length === 0) u++;
			else break;
		}
	}
	let m = [];
	for (let e = u; e < s.length; e++) {
		let t = s[e].trim();
		!t || t.startsWith("#") || t.startsWith("//") || t.startsWith("MARK ") || f !== ";" && t.startsWith(";") || m.push(e);
	}
	let h = [], g = Math.min(80, m.length);
	for (let e = 0; e < g; e++) h.push(m[e]);
	let _ = m.length - g;
	if (_ > 0) {
		let e = Math.min(240, _);
		for (let t = 0; t < e; t++) {
			let n = e === 1 ? _ - 1 : Math.round(t * (_ - 1) / (e - 1));
			h.push(m[g + n]);
		}
	}
	let v = [], y = 0, b = !0;
	for (let e = 0; e < h.length; e++) {
		let t = s[h[e]].trim(), n = d ? t.split(/\s+/) : ko(t, f), r = n.length >= Math.max(4, Math.min(4, c.length)) && c.length > 0;
		e < g && (r && b ? y++ : b = !1), r && v.push(Array.from({ length: c.length }, (e, t) => {
			let r = (n[t] || "").trim();
			r.length >= 2 && (r.startsWith("\"") && r.endsWith("\"") || r.startsWith("'") && r.endsWith("'")) && (r = r.slice(1, -1).trim());
			let i = Eo(r, p);
			if (Number.isFinite(i)) return i;
			if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(r)) {
				let e = r.replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+/, "$1-$2-$3T").replace(" ", "T"), t = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(e) ? e : `${e}Z`, n = Date.parse(t);
				if (Number.isFinite(n)) return n / 1e3;
			}
			if (r.includes(":")) {
				let e = (p ? r.replace(",", ".") : r).split(":").map(Number);
				if (e.length === 3 && e.every(Number.isFinite)) return e[0] * 3600 + e[1] * 60 + e[2];
				if (e.length === 2 && e.every(Number.isFinite)) return e[0] * 60 + e[1];
			}
			return Do(r, !1, p);
		}));
	}
	return {
		filename: r,
		headers: c,
		units: l,
		sampleRows: v,
		contiguousRows: y
	};
}
function Xo(e) {
	try {
		let t = Co(e.subarray(0, Math.min(e.length, 8192))).replace(/^\uFEFF/, "").split(/\r?\n/).slice(0, 35);
		for (let e of t) {
			let t = e.trim();
			if (!t) continue;
			let n = t.includes("	") ? "	" : t.includes(";") && !t.includes(",") ? ";" : ",", r = ko(t.replace(/^[#/;]+\s*/, ""), n).map((e) => e.replace(/^["']|["']$/g, "").trim());
			if (r.length >= 2) {
				let e = r[0].toLowerCase(), t = r[1];
				if (t && t.length >= 2 && t.length <= 64 && (e === "vehicle" || e === "car" || e === "chassis" || e === "vehicle model")) return t;
			}
		}
	} catch {}
	return null;
}
function Zo(e, t, n, r, i) {
	let a = `${n || ""} ${e} ${t}`.toLowerCase(), o = n ? `telemetry header "${n}"` : "telemetry filename";
	if (/spec[\s_-]*e46|\bse46\b|\b330ci\b|\b330i\b|\bm54b30\b/.test(a)) return {
		chassisId: "bmw_spec_e46",
		tireCompound: "hoosier_rces",
		reason: `Auto-detected from ${o}`
	};
	if (/\be36\b|\be46[\s_-]*m3\b|\bst[34][\s_-]*m3\b|\bm3\b|\bs54\b|\bs52\b|\bvbox0036\b/.test(a)) return {
		chassisId: "bmw_e36_e46_m3",
		tireCompound: "r_comp_200tw",
		reason: `Auto-detected from ${o}`
	};
	if (/\bc5\b|\bz06\b|\bcorvette\b|\bls6\b/.test(a)) return {
		chassisId: "chevy_c5_z06",
		tireCompound: "r_comp_200tw",
		reason: `Auto-detected from ${o}`
	};
	if (/\b981\b|\b987\b|\bcayman\b/.test(a)) return {
		chassisId: "porsche_981_cayman",
		tireCompound: "r_comp_200tw",
		reason: `Auto-detected from ${o}`
	};
	if (/\bs2000\b|\bf22c\b|\bap2\b/.test(a)) return {
		chassisId: "honda_s2000_cr",
		tireCompound: "r_comp_200tw",
		reason: `Auto-detected from ${o}`
	};
	if (/\bmx-?5[\s_-]*cup\b|\bglobal[\s_-]*cup\b|\bnd2\b/.test(a)) return {
		chassisId: "mazda_nd_mx5_cup",
		tireCompound: "slick",
		reason: `Auto-detected from ${o}`
	};
	if (/\bgr86\b|\bbrz\b|\bfa24\b/.test(a)) return {
		chassisId: "toyota_gr86",
		tireCompound: "r_comp_200tw",
		reason: `Auto-detected from ${o}`
	};
	if (/\bnb2?\b|\bmiata\b/.test(a)) return {
		chassisId: "mazda_nb_miata",
		tireCompound: "r_comp_200tw",
		reason: `Auto-detected from ${o}`
	};
	let s = r.find((e) => e >= 56 && e <= 60.5), c = r.find((e) => e >= 41.4 && e <= 44.6);
	if (s !== void 0 && c !== void 0) {
		let e = s / c;
		if (e >= 1.31 && e <= 1.39 && i >= 7100) return {
			chassisId: "bmw_e36_e46_m3",
			tireCompound: "r_comp_200tw",
			reason: `Auto-detected from ${s.toFixed(1)}/${c.toFixed(1)} RPM/(km/h) gears & ${Math.round(i).toLocaleString()} RPM`
		};
	}
	let l = r.find((e) => e >= 48.8 && e <= 52.2), u = r.find((e) => e >= 36.3 && e <= 39);
	if (l !== void 0 && u !== void 0) {
		let e = l / u;
		if (e >= 1.3 && e <= 1.38 && i >= 6100 && i <= 6980) return {
			chassisId: "bmw_spec_e46",
			tireCompound: "hoosier_rces",
			reason: `Auto-detected from ${l.toFixed(1)}/${u.toFixed(1)} RPM/(km/h) gears & ${Math.round(i).toLocaleString()} RPM`
		};
	}
	return {
		chassisId: null,
		tireCompound: null,
		reason: null
	};
}
function Qo(e) {
	try {
		let t = fo(e), n = no(t.sample_rate_hz), r = t.gear_clusters.filter((e) => e.gear >= 2 && e.gear <= 5).map((e) => `G${e.gear} ${e.rpm_per_kmh.toFixed(1)}`).join(" • "), i = t.tire_compound || t.chassis.default_tire_compound || "r_comp_200tw";
		return {
			ready: !0,
			missingChannels: [],
			extractedHeaders: [],
			detectedPlatform: t.detected_platform,
			sampleRateHz: t.sample_rate_hz,
			totalLaps: t.total_laps,
			flyingLapsCount: t.flying_laps_count,
			wotSamplesCount: t.wot_samples,
			minWotSamplesRequired: n,
			wotSufficient: t.wot_samples >= n,
			weakGpsNoWot: !1,
			maxWotRpm: t.compliance.peak_rpm,
			detectedGearSummary: r || null,
			hasFuelChannel: t.laps.some((e) => e.fuel_level_pct !== null),
			vehicleHeaderHint: t.chassis.make_model,
			outsideTempF: null,
			autoDetectedChassisId: t.chassis.id,
			autoDetectedTireCompound: i,
			autoDetectReason: `Auto-detected from sample session (${t.chassis.make_model})`
		};
	} catch {
		return null;
	}
}
async function $o(e, t) {
	try {
		let n = (await Yo(e)).headers;
		if (n.length === 0) return {
			ready: !1,
			missingChannels: [
				"Ground Speed",
				"Engine Speed (RPM)",
				"GPS Latitude",
				"GPS Longitude"
			],
			extractedHeaders: []
		};
		let r = (e) => e.replace(/\s*\*[a-z0-9_-]+\s*$/i, "").replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, "").trim(), i = (e) => r(e).replace(/[\s_-]+/g, "_").replace(/^_+|_+$/g, ""), a = (e) => {
			let t = e.replace(/^\uFEFF/, "").trim();
			return t.length >= 2 && (t.startsWith("\"") && t.endsWith("\"") || t.startsWith("'") && t.endsWith("'")) && (t = t.slice(1, -1).trim()), t.toLowerCase();
		}, o = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
		n.forEach((e, t) => {
			if (!e) return;
			let n = a(e);
			o.has(n) || o.set(n, t);
			let l = r(n);
			s.has(l) || s.set(l, t);
			let u = i(n);
			u && !c.has(u) && c.set(u, t);
		});
		let l = (e) => {
			let n = t?.[e];
			if (n?.column) {
				let e = a(n.column);
				if (o.has(e)) return !0;
				let t = r(e);
				if (s.has(t)) return !0;
				let l = i(e);
				if (l && c.has(l)) return !0;
			}
			for (let t of wo[e] || []) {
				if (o.has(t) || s.has(t)) return !0;
				let e = i(t);
				if (e && c.has(e)) return !0;
			}
			return !1;
		}, u = [
			["velocity_kmh", "Ground Speed"],
			["rpm", "Engine Speed (RPM)"],
			["lat_deg", "GPS Latitude"],
			["lon_deg", "GPS Longitude"]
		], d = [];
		for (let [e, t] of u) l(e) || d.push(t);
		if (d.length > 0) return {
			ready: !1,
			missingChannels: d,
			extractedHeaders: n
		};
		let f = new Uint8Array(await e.arrayBuffer()), p = /* @__PURE__ */ new Map(), m = "Racelogic VBOX (CSV)", h = [], g = e.name, _ = null, v = null, y = (e, t) => {
			if (Ta(e, t)) try {
				let n = La(e, t);
				n.metadata.vehicle && n.metadata.vehicle.trim() && (_ = n.metadata.vehicle.trim()), n.metadata.outsideTempC !== null && Number.isFinite(n.metadata.outsideTempC) && (v = Number((n.metadata.outsideTempC * 9 / 5 + 32).toFixed(1)));
			} catch {}
			else _ = Xo(e);
		};
		if (e.name.toLowerCase().endsWith(".zip")) {
			let e = H(f), n = Object.entries(e).filter(([e]) => {
				let t = e.split("/").pop() || e;
				return !e.endsWith("/") && !e.includes("__MACOSX") && !t.startsWith(".") && !t.startsWith("__") && bo.test(t);
			}).sort(([e], [t]) => e.localeCompare(t, void 0, { numeric: !0 }));
			if (n.length === 1) {
				let [e, r] = n[0];
				g = e, y(r, e);
				let i = Bo(r, e, t);
				m = i.platform, h = i.mappings;
				let a = Vo(i.samples, i.beacons);
				for (let [e, t] of a.entries()) p.set(e, t);
			} else if (n.length > 1) {
				g = n[0][0], y(n[0][1], n[0][0]);
				let e = 1;
				for (let [r, i] of n) {
					let n = Bo(i, r, t);
					h.length === 0 && (m = `${n.platform} Archive`, h = n.mappings);
					let a = r.match(/lap\s*(\d+)/i), o = n.samples.length > 1 ? n.samples[n.samples.length - 1].time_s - n.samples[0].time_s : 0;
					if (!a && o >= 160) {
						let t = Vo(n.samples, n.beacons);
						for (let [, n] of t.entries()) n.length >= 40 && p.set(e++, n);
					} else {
						let t = a ? Number(a[1]) : e++;
						e = Math.max(e, t + 1), n.samples.length >= 40 && p.set(t, n.samples);
					}
				}
			}
		} else {
			y(f, e.name);
			let n = Bo(f, e.name, t);
			m = n.platform, h = n.mappings;
			let r = Vo(n.samples, n.beacons);
			for (let [e, t] of r.entries()) p.set(e, t);
		}
		if (p.size === 0) return {
			ready: !0,
			missingChannels: [],
			extractedHeaders: n,
			detectedPlatform: m,
			totalLaps: 0,
			flyingLapsCount: 0,
			wotSamplesCount: 0,
			minWotSamplesRequired: 150,
			wotSufficient: !1
		};
		let b = [...p.keys()].sort((e, t) => e - t), x = p.get(b[0]), S = [];
		for (let e = 1; e < Math.min(x.length, 200); e++) {
			let t = x[e].time_s - x[e - 1].time_s;
			t > .004 && t < 1 && S.push(t);
		}
		let C = S.length > 0 ? $(S) : .1, w = Number((1 / C).toFixed(1)), T = no(w), E = b.map((e) => {
			let t = p.get(e), n = t.length > 1 ? t[t.length - 1].time_s - t[0].time_s + C : 0, r = t.reduce((e, t) => e + t.lat, 0) / t.length, i = Math.cos(r * Q), a = 0, o = 0;
			for (let e = 0; e < t.length; e++) if (t[e].sats >= 10 && o++, e > 0) {
				let n = (t[e].lon - t[e - 1].lon) * Q * Ja * i, r = (t[e].lat - t[e - 1].lat) * Q * Ja, o = Math.hypot(n, r);
				o < 50 && (a += o);
			}
			return {
				lap: e,
				dur: n,
				gpsM: a,
				satsOk: o / t.length
			};
		}), D = /* @__PURE__ */ new Set();
		if (E.length >= 5) {
			let e = $(E.map((e) => e.dur)), t = $(E.map((e) => e.gpsM)), n = (n) => n.dur >= .88 * e && n.dur <= 1.045 * e && n.gpsM >= .94 * t && n.gpsM <= 1.06 * t;
			E.forEach((e, t) => {
				t !== 0 && t !== E.length - 1 && e.satsOk >= .85 && n(e) && D.add(e.lap);
			}), D.size === 0 && E.filter((e) => e.satsOk >= .8).forEach((e) => D.add(e.lap)), D.size === 0 && E.forEach((e, t) => {
				t !== 0 && t !== E.length - 1 && n(e) && D.add(e.lap);
			}), D.size === 0 && E.forEach((e) => D.add(e.lap));
		} else E.filter((e) => e.satsOk >= .8 && e.dur > 30).forEach((e) => D.add(e.lap)), D.size === 0 && E.forEach((e) => D.add(e.lap));
		let O = [];
		for (let e of b) O.push(...p.get(e));
		let k = O.some((e) => Number.isFinite(e.fuel_pct)), A = O.filter((e) => e.velocity_kmh >= 55 && e.tps_pct >= 75 && Number.isFinite(e.rpm)).map((e) => e.rpm).sort((e, t) => e - t), j = A.length >= 20 ? A : O.filter((e) => e.velocity_kmh >= 40 && Number.isFinite(e.rpm)).map((e) => e.rpm).sort((e, t) => e - t), M = j.length > 0 ? j[Math.min(j.length - 1, Math.floor(j.length * .99))] : 0, N = Ho(O).clusters.map((e) => e.rpm_per_kmh), P = Zo(e.name, g, _, N, M), { clusters: F, gearBands: I } = Ho(O, uo(P.chassisId || "bmw_e36_e46_m3")), L = {};
		for (let e of F) L[e.gear] = e.rpm_per_kmh;
		let R = Math.max(3, Math.round(.5 * w));
		R % 2 == 0 && (R += 1);
		let z = Math.floor(R / 2), B = Math.max(5, Math.round(.8 * w));
		B % 2 == 0 && (B += 1);
		let V = Math.floor(B / 2), U = Math.max(2, Math.round(.5 * w)), W = h.some((e) => (e.canonical_name === "Steering Angle" || e.canonical_name === "steer_deg") && e.status === "derived" && e.source_column.includes("Proxy")), G = h.some((e) => (e.canonical_name === "Throttle Position" || e.canonical_name === "tps_pct") && e.status === "fallback"), ee = 0, te = 0, ne = 0;
		for (let e of D) {
			let t = p.get(e);
			if (t.length < 5) continue;
			let n = t.map((e) => e.velocity_kmh / 3.6), r = n.map((e, r) => {
				let i = 0, a = 0;
				for (let e = Math.max(0, r - z); e <= Math.min(t.length - 1, r + z); e++) i += n[e], a++;
				return i / a;
			}), i = Mo(r, C), a = null;
			if (w >= 8) {
				let e = w >= 15 ? z : V, n = t.map((e) => e.rpm);
				a = Mo(n.map((r, i) => {
					let a = 0, o = 0;
					for (let r = Math.max(0, i - e); r <= Math.min(t.length - 1, i + e); r++) a += n[r], o++;
					return a / o;
				}), C);
			}
			let o = t.map((e) => {
				if (e.velocity_kmh <= 25) return 0;
				let t = e.rpm / Math.max(e.velocity_kmh, 1);
				for (let e of [
					3,
					4,
					5
				]) {
					let n = I[e];
					if (n && t >= n[0] && t <= n[1]) return e;
				}
				return 0;
			}), s = t.some((e) => !Number.isFinite(e.steer_deg) || Math.abs(e.steer_deg) >= 720), c = null, l = null;
			if ((W || s) && t.length > 3) {
				let e = Array(t.length).fill(0), n = t.reduce((e, t) => e + t.lat, 0) / t.length, i = Math.cos(n * Q);
				for (let n = 0; n < t.length; n++) {
					let r = Math.max(0, n - U), a = Math.min(t.length - 1, n + U), o = (t[a].lat - t[r].lat) * Q * Ja, s = (t[a].lon - t[r].lon) * Q * Ja * i;
					e[n] = Math.atan2(s, o);
				}
				let a = Array(t.length);
				a[0] = e[0];
				for (let n = 1; n < t.length; n++) {
					let t = e[n] - e[n - 1];
					for (; t > Math.PI;) t -= 2 * Math.PI;
					for (; t < -Math.PI;) t += 2 * Math.PI;
					a[n] = a[n - 1] + t;
				}
				let o = Mo(a, C);
				c = Array(t.length), l = Array(t.length);
				for (let e = 0; e < t.length; e++) {
					let t = r[e] * o[e] / Ga;
					c[e] = t, l[e] = 2100 * (o[e] / Math.max(r[e], 3)) + 27.5 * t;
				}
			}
			for (let e = 0; e < t.length; e++) {
				let n = e >= V && e < t.length - V, r = n, s = n && (o[e] === 3 || o[e] === 4 || o[e] === 5);
				if (n) for (let n = e - V; n <= e + V; n++) (t[n].tps_pct < 95 || t[n].brake_bar >= .4 || G && i[n] <= .15) && (r = !1), o[n] !== o[e] && (s = !1);
				let u = t[e].steer_deg, d = W && l || (!Number.isFinite(u) || Math.abs(u) >= 720) && l ? l[e] : u, f = W && c ? Math.abs(t[e].lat_g) <= .22 && Math.abs(c[e]) <= .18 && Math.abs(d) <= 12 : Math.abs(t[e].lat_g) <= .22 && Math.abs(d) <= 12;
				if (f && w >= 15 && a !== null) {
					let n = 0;
					for (let r = Math.max(0, e - V); r <= Math.min(t.length - 1, e + V); r++) {
						let e = Math.abs(t[r].lat_g);
						e > n && (n = e);
					}
					let r = L[o[e]] ?? 0, s = r > 1 ? a[e] / Math.max(r * 3.6, 1) : i[e];
					(n > .35 || Math.abs(i[e] - s) > .55) && (f = !1);
				} else if (f && w >= 8 && a !== null) {
					let t = L[o[e]] ?? 0, n = t > 1 ? a[e] / Math.max(t * 3.6, 1) : i[e];
					Math.abs(i[e] - n) > 2 && (f = !1);
				}
				r && s && t[e].sats >= 10 && f && (!G || i[e] > .25) ? ee++ : t[e].sats < 10 && r && s && f && (!G || i[e] > .25) && ne++, s && t[e].sats >= 10 && Math.abs(t[e].lat_g) <= .22 && Math.abs(d) <= 12 && i[e] > .2 && te++;
			}
		}
		let K = ee > 0 ? ee : te, q = F.filter((e) => e.sample_count >= 15 && e.gear >= 2 && e.gear <= 5).map((e) => `G${e.gear} ${e.rpm_per_kmh.toFixed(1)}`).join(" • ");
		return {
			ready: !0,
			missingChannels: [],
			extractedHeaders: n,
			detectedPlatform: m,
			sampleRateHz: w,
			totalLaps: b.length,
			flyingLapsCount: D.size,
			wotSamplesCount: K,
			minWotSamplesRequired: T,
			wotSufficient: K >= T,
			weakGpsNoWot: K === 0 && ne > 0,
			maxWotRpm: M > 0 ? Math.round(M) : null,
			detectedGearSummary: q || null,
			hasFuelChannel: k,
			vehicleHeaderHint: _,
			outsideTempF: v,
			autoDetectedChassisId: P.chassisId,
			autoDetectedTireCompound: P.tireCompound,
			autoDetectReason: P.reason
		};
	} catch {
		return {
			ready: !1,
			missingChannels: [
				"Ground Speed",
				"Engine Speed (RPM)",
				"GPS Latitude",
				"GPS Longitude"
			],
			extractedHeaders: []
		};
	}
}
function es() {
	let e = Wa.shared_sonoma_track_map, t = Wa.presets.sonoma_vbox_34laps?.dyno_bins || [], n = (e) => {
		if (t.length === 0) return 132;
		let n = t[0];
		for (let r of t) Math.abs(r.rpm - e) < Math.abs(n.rpm - e) && (n = r);
		return n.p_spec_w_kg;
	}, r = [
		"\"Custom ECU Export\",\"M150 Clubsport Package\"",
		"\"Track\",\"Sonoma Raceway Full\"",
		"Session_Clock_Sec,Lat_WGS84,Lon_WGS84,GNSS_Alt_Ft,Veh_Gnd_Vel_Imperial,Crankshaft_Spd,Pedal_Demand_Raw,DBW_Throttle_Blade,Hyd_Line_Press,Lat_G_Sensor,SV_Lock_Cnt"
	], i = .1, a = 0, o = e.length;
	for (let t = 1; t <= 6; t++) {
		let s = 0, c = t === 1 ? 26 : 42, l = 3963.2;
		for (; s < l;) {
			let u = Math.min(o - 1, Math.max(0, Math.floor(s / l * o))), d = (u + 1) % o, f = e[u], p = e[d], m = s / l * o - u, h = f.lat_deg + m * (p.lat_deg - f.lat_deg), g = f.lon_deg + m * (p.lon_deg - f.lon_deg), _ = f.altitude_m + m * (p.altitude_m - f.altitude_m), v = f.grade_pct / 100, y = f.is_wot_zone && t >= 2 && t <= 5, b = y ? .04 * Math.sin(s * .02) : .85 * Math.sin(s * .015), x = c * 3.6, S = 43.05;
			x < 126 ? S = 58.41 : x > 168 && (S = 34.57);
			let C = ro(S), w = Math.min(7620, Math.max(3600, x * S)), T = 38, E = 42, D = 0;
			if (y) {
				T = 99.2, E = 88.5;
				let e = n(w), t = .08 * b * b * Ga, r = (.0195 + .0028 * (c / $a) ** 2) * Ga, a = ((e - 39e-5 * c ** 3) / Math.max(c, 8) - Ga * v - t - r) / (1 + C);
				c = Math.min(51.5, Math.max(22, c + a * i));
			} else {
				let e = f.is_wot_zone ? 37 : 28.5 + 6 * Math.cos(s * .008);
				c > e + 1.2 ? (T = 2, E = 0, D = 420, c = Math.max(20, c - 6.8 * i)) : (T = 62, E = 68, c += (e - c) * .25);
			}
			let O = c * 3.6 / 1.609344, k = _ / .3048;
			r.push([
				a.toFixed(2),
				h.toFixed(6),
				g.toFixed(6),
				k.toFixed(1),
				O.toFixed(2),
				w.toFixed(0),
				E.toFixed(1),
				T.toFixed(1),
				D.toFixed(1),
				b.toFixed(3),
				"14"
			].join(",")), s += c * i, a += i;
		}
	}
	return new File([r.join("\n")], "Custom_M150_Obfuscated_Sonoma.csv", { type: "text/csv" });
}
export { xo as BINARY_LOGGER_HINTS, wo as CHANNEL_ALIASES, to as MIN_WOT_DURATION_S, bo as SUPPORTED_TELEMETRY_EXT_RE, yo as SUPPORTED_TEXT_EXT_RE, vo as analyzeOfflinePreset, $o as checkStagedTelemetryReadiness, oo as clearLastUploadedSession, no as computeMinWotSamples, co as computeSaeJ1349, es as createObfuscatedCustomEcuDemoFile, Co as decodeTelemetryBytes, Oo as detectTelemetryDelimiter, Yo as extractTelemetryHeaderPreview, so as getOfflineCatalog, po as getPresetGeoSeed, Qo as getPresetInspectionSummary, qo as parseAndSolveUploadedFile, _o as recomputeSessionWithParams, ko as splitDelimitedLine, So as trimIncompleteUtf8Tail };

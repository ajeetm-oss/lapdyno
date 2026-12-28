import io
from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .models import AnalysisResponse


def generate_compliance_pdf(result: AnalysisResponse) -> bytes:
    """Generate a formal NASA ST/TT Impound Technical Inspection & Virtual Dyno Certificate PDF."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
        topMargin=0.5 * inch,
        bottomMargin=0.5 * inch,
        title=f"LapDyno Beta Report - {result.chassis.car_number}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "NasaTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=18,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=2,
    )
    sub_style = ParagraphStyle(
        "NasaSub",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#475569"),
    )
    sec_style = ParagraphStyle(
        "NasaSection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=10.5,
        leading=13,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=8,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "NasaBody",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#1E293B"),
    )

    c = result.compliance
    verdict_bg = (
        colors.HexColor("#059669")
        if c.verdict == "PASS"
        else (colors.HexColor("#D97706") if c.verdict == "BORDERLINE" else colors.HexColor("#DC2626"))
    )

    story = []
    story.append(Paragraph("LAPDYNO BETA — UNOFFICIAL TELEMETRY DYNAMOMETER ESTIMATE", sub_style))
    story.append(Paragraph("LapDyno Beta — Virtual Dyno & Telemetry Audit Report", title_style))
    story.append(Paragraph(
        f"Reference Class Rules: 2026 ST & TT Wt/HP | Report ID: LD-{result.session_id.upper()} | Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        sub_style,
    ))
    story.append(Spacer(1, 8))

    # Verdict Banner Table
    verdict_tbl = Table(
        [
            [
                Paragraph(f"<font color='white'><b>{c.verdict_title}</b></font>", body_style),
                Paragraph(
                    f"<font color='white'><b>Adj. Wt/HP: {c.adjusted_wt_hp:.2f} : 1</b> (Min {c.min_class_ratio:.2f} : 1)</font>",
                    body_style,
                ),
            ],
            [
                Paragraph(f"<font color='white'>{c.verdict_subtitle}</font>", sub_style),
                Paragraph(
                    f"<font color='white'>Filing: {'NASA 6-Pt Avg WHP' if c.filing_mode == 'nasa_6pt' else 'Peak WHP'} ({c.certified_whp_rounded} WHP)</font>",
                    sub_style,
                ),
            ],
        ],
        colWidths=[4.7 * inch, 2.7 * inch],
    )
    verdict_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), verdict_bg),
        ("BOX", (0, 0), (-1, -1), 1, verdict_bg),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.append(verdict_tbl)
    story.append(Spacer(1, 6))

    # Vehicle, Session & Atmospheric Summary
    story.append(Paragraph("1. Vehicle, Impound Scales & Telemetry Session Summary", sec_style))
    meta_rows = [
        ["Vehicle / Car #", result.chassis.name, "Logger Platform", result.detected_platform],
        ["Session / Track", f"{result.session_label} — {result.track_name}", "Flying Laps / WOT N", f"{result.flying_laps_count} of {result.total_laps} laps ({result.wot_samples:,} samples)"],
        ["Impound Scale Wt", f"{c.scale_weight_lbs:.0f} lbs ({c.scale_weight_kg:.1f} kg)", "Golden Lap", f"Lap {result.golden_lap_number} ({result.golden_lap_time_formatted}, {result.track_length_m:.1f} m)"],
        ["Class & Mod Factor", f"{c.selected_class} (Mod Factor: {c.mod_factor:+.2f})", "Fitted Drag k_aero", f"{result.k_aero_m_inv:.6f} m^-1 (Cd*A = {result.fitted_cda_m2:.3f} m^2)"],
        ["SAE J1349 Weather", f"{c.ambient_temp_f:.1f}°F, {c.baro_inhg:.2f} inHg, {c.humidity_pct:.0f}% RH (CF {c.sae_j1349_factor:.4f})", "Peak / 6-Pt WHP", f"{c.peak_whp_rounded} WHP Peak | {c.nasa_6pt_whp_rounded} WHP NASA 6-Pt Avg"],
        ["Base Wt/HP Ratio", f"{c.base_wt_hp:.2f} : 1", "Adjusted Wt/HP", f"{c.adjusted_wt_hp:.2f} : 1 (Margin {c.margin_wt_hp:+.2f})"],
    ]
    meta_tbl = Table(meta_rows, colWidths=[1.35 * inch, 2.35 * inch, 1.35 * inch, 2.35 * inch])
    meta_tbl.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
        ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F1F5F9")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(meta_tbl)

    # NASA 6-Point & Reconstructed Dyno Table
    story.append(Paragraph("2. Reconstructed Wheel Horsepower & NASA 6-Point Average Table", sec_style))
    dyno_rows = [["RPM Bin", "NASA 6-Pt", "Spec Power (W/kg)", "Wheel HP (WHP)", "95% CI Band", "Est. Crank BHP", "G3 / G4 / G5 WHP", "Samples"]]
    for b in result.dyno_bins:
        g_str = f"{b.gear3_whp or '-'} / {b.gear4_whp or '-'} / {b.gear5_whp or '-'}"
        dyno_rows.append([
            f"{b.rpm:,} RPM",
            "YES (*)" if b.is_nasa_6pt else "-",
            f"{b.p_spec_w_kg:.1f} +/- {b.p_spec_se_w_kg:.1f}",
            f"{b.whp:.1f} WHP",
            f"[{b.whp_ci_low:.1f}, {b.whp_ci_high:.1f}]",
            f"{b.bhp:.1f} BHP",
            g_str,
            str(b.sample_count),
        ])
    dyno_tbl = Table(
        dyno_rows,
        colWidths=[0.85 * inch, 0.65 * inch, 1.15 * inch, 0.95 * inch, 1.05 * inch, 0.9 * inch, 1.25 * inch, 0.6 * inch],
    )
    dyno_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7.5),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("ALIGN", (1, 0), (-1, -1), "CENTER"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("PADDING", (0, 0), (-1, -1), 3.2),
    ]))
    story.append(dyno_tbl)

    # 6-Gate Anti-Cheat Scorecard
    story.append(Paragraph("3. Six-Gate Anti-Cheat & Telemetry Tamper Audit", sec_style))
    gate_rows = [["Gate", "Exploit Vector", "Status", "Measured Metric", "Audit Finding"]]
    for g in result.anticheat_gates:
        gate_rows.append([
            g.gate_id,
            g.name,
            g.status,
            g.metric_value,
            Paragraph(g.detail, ParagraphStyle("GateD", parent=body_style, fontSize=7.2, leading=9)),
        ])
    gate_tbl = Table(gate_rows, colWidths=[0.65 * inch, 1.35 * inch, 0.55 * inch, 1.75 * inch, 3.1 * inch])
    gate_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7.5),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("PADDING", (0, 0), (-1, -1), 3.5),
    ]))
    story.append(gate_tbl)
    story.append(Spacer(1, 14))

    # Signature Line
    sig_tbl = Table(
        [[
            "Impound Tech Official Signature: _______________________________",
            "Competitor / Driver Acknowledgment: _______________________________",
        ]],
        colWidths=[3.7 * inch, 3.7 * inch],
    )
    sig_tbl.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#334155")),
    ]))
    story.append(sig_tbl)
    story.append(Spacer(1, 8))
    story.append(
        Paragraph(
            "<b>Beta Disclaimer:</b> Generated by LapDyno Beta, experimental software provided 'AS IS' without warranty "
            "for off-track informational use only. All WHP, torque, drag, and class figures are mathematical estimates "
            "derived from user-supplied logs and inputs—not physical dynamometer measurements, ECU calibration advice, "
            "or official sanctioning-body certifications. Not affiliated with or endorsed by NASA or any motorsport "
            "organization. Creator(s) assume no liability for mechanical damage, competition rulings, or on-track risk.",
            ParagraphStyle("BetaDisc", parent=sub_style, fontSize=7, leading=9.2),
        )
    )

    doc.build(story)
    return buf.getvalue()

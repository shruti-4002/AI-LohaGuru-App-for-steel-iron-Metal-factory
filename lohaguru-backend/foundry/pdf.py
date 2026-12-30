"""
ReportLab executive Summary Report PDF generator for LohaGuru.
"""

from __future__ import annotations

from io import BytesIO

from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

NAVY = colors.HexColor("#0F172A")
SLATE = colors.HexColor("#334155")
LIGHT_BG = colors.HexColor("#F8FAFC")
BORDER = colors.HexColor("#CBD5E1")
PASS_GREEN = colors.HexColor("#047857")
PASS_BG = colors.HexColor("#ECFDF5")
WARN_RED = colors.HexColor("#B45309")
WARN_BG = colors.HexColor("#FFFBEB")


def generate_summary_pdf(factory, summary_data: dict) -> bytes:
    """
    Generate a crisp, executive LohaGuru Summary Report PDF from `build_summary_data()`.
    """
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title=f"{factory.name} - {summary_data['label']}",
        author="LohaGuru Foundry SaaS",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "LGTitle",
        parent=styles["Heading1"],
        fontSize=16,
        leading=20,
        textColor=colors.white,
        fontName="Helvetica-Bold",
    )
    subtitle_style = ParagraphStyle(
        "LGSubtitle",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#CBD5E1"),
    )
    section_style = ParagraphStyle(
        "LGSection",
        parent=styles["Heading2"],
        fontSize=11,
        leading=14,
        textColor=NAVY,
        fontName="Helvetica-Bold",
        spaceBefore=6,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "LGBody",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=SLATE,
    )
    kpi_label_style = ParagraphStyle(
        "LGKpiLabel",
        parent=styles["Normal"],
        fontSize=8,
        leading=10,
        textColor=SLATE,
        alignment=1,
    )
    kpi_val_style = ParagraphStyle(
        "LGKpiVal",
        parent=styles["Normal"],
        fontSize=14,
        leading=17,
        textColor=NAVY,
        fontName="Helvetica-Bold",
        alignment=1,
    )

    elements = []
    generated_at = timezone.localtime(timezone.now()).strftime("%d %b %Y, %I:%M %p IST")

    # 1. Navy Header Banner
    header_table = Table(
        [
            [
                Paragraph("LOHAGURU | Executive Foundry Summary", title_style),
                Paragraph(
                    f"<b>{factory.name}</b><br/>{summary_data['label']} ({summary_data['date_range']})<br/>Generated: {generated_at}",
                    ParagraphStyle(
                        "LGHeaderRight",
                        parent=subtitle_style,
                        alignment=2,
                    ),
                ),
            ]
        ],
        colWidths=[95 * mm, 83 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    elements.append(header_table)
    elements.append(Spacer(1, 8))

    # 2. 4-Box KPI Strip
    kpi_cells = [
        [
            Paragraph("TOTAL HEATS", kpi_label_style),
            Paragraph("PASS", kpi_label_style),
            Paragraph("NEEDS ADDITION", kpi_label_style),
            Paragraph("AVG ENERGY", kpi_label_style),
        ],
        [
            Paragraph(str(summary_data["total_heats"]), kpi_val_style),
            Paragraph(
                f"{summary_data['pass_count']} ({summary_data['pass_rate_pct']}%)",
                ParagraphStyle("KpiPass", parent=kpi_val_style, textColor=PASS_GREEN),
            ),
            Paragraph(
                str(summary_data["needs_addition_count"]),
                ParagraphStyle("KpiWarn", parent=kpi_val_style, textColor=WARN_RED),
            ),
            Paragraph(f"{summary_data['avg_energy_kwh_per_ton']} kWh/T", kpi_val_style),
        ],
    ]
    kpi_table = Table(kpi_cells, colWidths=[44.5 * mm] * 4)
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), LIGHT_BG),
                ("BOX", (0, 0), (0, -1), 0.75, BORDER),
                ("BOX", (1, 0), (1, -1), 0.75, BORDER),
                ("BOX", (2, 0), (2, -1), 0.75, BORDER),
                ("BOX", (3, 0), (3, -1), 0.75, BORDER),
                ("TOPPADDING", (0, 0), (-1, 0), 6),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 8),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    elements.append(kpi_table)
    elements.append(Spacer(1, 8))

    # 3. Flagged Heats & Action Notes Box
    elements.append(Paragraph("Flagged Heats & ChargeMix Action Notes", section_style))
    flagged = summary_data.get("flagged_heats") or []
    if flagged:
        flag_rows = [
            [
                Paragraph("<b>Heat ID</b>", body_style),
                Paragraph("<b>Grade & Furnace</b>", body_style),
                Paragraph("<b>Chemistry Issue & Suggested Fix</b>", body_style),
            ]
        ]
        for item in flagged:
            flag_rows.append(
                [
                    Paragraph(f"<b>{item['heat_id']}</b>", body_style),
                    Paragraph(f"{item['target_grade']}<br/>{item['furnace_name']}", body_style),
                    Paragraph(
                        f"{item['issue_summary']}<br/><b>Action:</b> {item['suggested_fix']}",
                        body_style,
                    ),
                ]
            )
        flag_table = Table(flag_rows, colWidths=[24 * mm, 44 * mm, 110 * mm], repeatRows=1)
        flag_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), WARN_BG),
                    ("BOX", (0, 0), (-1, -1), 0.75, BORDER),
                    ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(flag_table)
    else:
        no_flag_box = Table(
            [[Paragraph("All heats in this period passed metallurgical specification.", body_style)]],
            colWidths=[178 * mm],
        )
        no_flag_box.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), PASS_BG),
                    ("BOX", (0, 0), (-1, -1), 0.75, PASS_GREEN),
                    ("LEFTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(no_flag_box)

    elements.append(Spacer(1, 10))

    # 4. Paginated Heats Table
    elements.append(Paragraph("Heat Batch Log", section_style))
    heats = summary_data.get("heats") or []
    if heats:
        table_data = [
            [
                Paragraph("<b>Heat ID</b>", body_style),
                Paragraph("<b>Furnace</b>", body_style),
                Paragraph("<b>Target Grade</b>", body_style),
                Paragraph("<b>Tons</b>", body_style),
                Paragraph("<b>kWh/T</b>", body_style),
                Paragraph("<b>Status</b>", body_style),
                Paragraph("<b>Logged (IST)</b>", body_style),
            ]
        ]
        row_styles = [
            ("BACKGROUND", (0, 0), (-1, 0), NAVY),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("BOX", (0, 0), (-1, -1), 0.75, BORDER),
            ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]
        header_white = ParagraphStyle("HeaderWhite", parent=body_style, textColor=colors.white)
        table_data[0] = [
            Paragraph("<b>Heat ID</b>", header_white),
            Paragraph("<b>Furnace</b>", header_white),
            Paragraph("<b>Target Grade</b>", header_white),
            Paragraph("<b>Tons</b>", header_white),
            Paragraph("<b>kWh/T</b>", header_white),
            Paragraph("<b>Status</b>", header_white),
            Paragraph("<b>Logged (IST)</b>", header_white),
        ]

        for idx, h in enumerate(heats, start=1):
            is_pass = h["status"] == "PASS"
            status_color = PASS_GREEN if is_pass else WARN_RED
            status_bg = PASS_BG if is_pass else WARN_BG
            status_label = "PASS" if is_pass else "NEEDS ADDITION"

            table_data.append(
                [
                    Paragraph(f"<b>{h['heat_id']}</b>", body_style),
                    Paragraph(h["furnace_name"], body_style),
                    Paragraph(h["target_grade"], body_style),
                    Paragraph(f"{h['tonnage']:.2f}", body_style),
                    Paragraph(f"{h['energy_per_ton']:.1f}", body_style),
                    Paragraph(
                        f"<b>{status_label}</b>",
                        ParagraphStyle("St", parent=body_style, textColor=status_color, fontSize=7.5),
                    ),
                    Paragraph(h["created_label"], body_style),
                ]
            )
            row_styles.append(("BACKGROUND", (5, idx), (5, idx), status_bg))
            if idx % 2 == 0:
                row_styles.append(("BACKGROUND", (0, idx), (4, idx), LIGHT_BG))
                row_styles.append(("BACKGROUND", (6, idx), (6, idx), LIGHT_BG))

        heats_table = Table(
            table_data,
            colWidths=[20 * mm, 32 * mm, 34 * mm, 14 * mm, 18 * mm, 29 * mm, 31 * mm],
            repeatRows=1,
        )
        heats_table.setStyle(TableStyle(row_styles))
        elements.append(heats_table)
    else:
        elements.append(Paragraph("No heats recorded in this period.", body_style))

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes

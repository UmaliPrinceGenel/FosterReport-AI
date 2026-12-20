"""Generate backend/templates/enviros_template.docx with Jinja2 placeholders.

Run from the backend/ directory:
    python scripts/create_template.py
"""

from pathlib import Path

from docx import Document
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Inches, Pt, RGBColor

# Color palette — calm, institutional slate/teal tones
PRIMARY_HEX = "1E4E5F"      # Deep teal-slate
PRIMARY_RGB = RGBColor(0x1E, 0x4E, 0x5F)
ACCENT_HEX = "EBF3F5"       # Soft mist tint for section headers & metadata
SUBTLE_BORDER_HEX = "CBD5E1"
TEXT_RGB = RGBColor(0x1F, 0x29, 0x37)
MUTED_RGB = RGBColor(0x4B, 0x55, 0x63)
TABLE_HEADER_HEX = "2C6477"


def set_cell_shading(cell, fill_hex: str) -> None:
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=80, bottom=80, left=120, right=120) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for side, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, color=SUBTLE_BORDER_HEX, sz="4") -> None:
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'  <w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:insideV w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f"</w:tblBorders>"
    )
    tblPr.append(borders)


def add_section_heading(doc: Document, title: str) -> None:
    """Add a styled section banner using a single-cell shaded table."""
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tbl.columns[0].width = Inches(7.0)
    cell = tbl.cell(0, 0)
    cell.width = Inches(7.0)
    set_cell_shading(cell, ACCENT_HEX)
    set_cell_margins(cell, top=70, bottom=70, left=140, right=140)
    tcPr = cell._tc.get_or_add_tcPr()
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'  <w:top w:val="none"/>'
        f'  <w:left w:val="single" w:sz="18" w:space="0" w:color="{PRIMARY_HEX}"/>'
        f'  <w:bottom w:val="single" w:sz="4" w:space="0" w:color="{SUBTLE_BORDER_HEX}"/>'
        f'  <w:right w:val="none"/>'
        f"</w:tcBorders>"
    )
    tcPr.append(borders)
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.keep_with_next = True
    run = p.add_run(title.upper())
    run.bold = True
    run.font.name = "Calibri"
    run.font.size = Pt(10.5)
    run.font.color.rgb = PRIMARY_RGB

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(4)


def add_labeled_narrative(doc: Document, label: str, jinja_var: str) -> None:
    p_label = doc.add_paragraph()
    p_label.paragraph_format.space_before = Pt(6)
    p_label.paragraph_format.space_after = Pt(2)
    p_label.paragraph_format.keep_with_next = True
    r_label = p_label.add_run(label)
    r_label.bold = True
    r_label.font.name = "Calibri"
    r_label.font.size = Pt(10)
    r_label.font.color.rgb = PRIMARY_RGB

    p_body = doc.add_paragraph()
    p_body.paragraph_format.space_before = Pt(0)
    p_body.paragraph_format.space_after = Pt(6)
    p_body.paragraph_format.line_spacing = 1.15
    r_body = p_body.add_run(f"{{{{ {jinja_var} }}}}")
    r_body.font.name = "Calibri"
    r_body.font.size = Pt(10)
    r_body.font.color.rgb = TEXT_RGB


def add_narrative_block(doc: Document, jinja_var: str) -> None:
    p_body = doc.add_paragraph()
    p_body.paragraph_format.space_before = Pt(2)
    p_body.paragraph_format.space_after = Pt(8)
    p_body.paragraph_format.line_spacing = 1.15
    r_body = p_body.add_run(f"{{{{ {jinja_var} }}}}")
    r_body.font.name = "Calibri"
    r_body.font.size = Pt(10)
    r_body.font.color.rgb = TEXT_RGB


def add_spacer(doc: Document, pts: float = 6) -> None:
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(pts)


def build_template(output_path: Path) -> None:
    doc = Document()

    # Configure page setup (Letter, 0.75 in margins)
    for section in doc.sections:
        section.page_width = Inches(8.5)
        section.page_height = Inches(11.0)
        section.top_margin = Inches(0.65)
        section.bottom_margin = Inches(0.65)
        section.left_margin = Inches(0.75)
        section.right_margin = Inches(0.75)
        section.different_first_page_header_footer = False

        # Running header
        header = section.header
        hp = header.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hrun = hp.add_run("ENVIROS  |  Foster Parent Monthly Report")
        hrun.font.name = "Calibri"
        hrun.font.size = Pt(8.5)
        hrun.font.color.rgb = MUTED_RGB

        # Running footer
        footer = section.footer
        fp = footer.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        frun = fp.add_run("CONFIDENTIAL — Prepared for ENVIROS Foster Care Services  |  {{ month_year }}")
        frun.font.name = "Calibri"
        frun.font.size = Pt(8.5)
        frun.font.color.rgb = MUTED_RGB

    # Base Normal style
    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10)
    normal.font.color.rgb = TEXT_RGB

    # Title banner
    title_tbl = doc.add_table(rows=1, cols=1)
    title_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    title_tbl.autofit = False
    tcell = title_tbl.cell(0, 0)
    tcell.width = Inches(7.0)
    set_cell_shading(tcell, PRIMARY_HEX)
    set_cell_margins(tcell, top=140, bottom=140, left=200, right=200)

    tp1 = tcell.paragraphs[0]
    tp1.paragraph_format.space_before = Pt(0)
    tp1.paragraph_format.space_after = Pt(2)
    tr1 = tp1.add_run("ENVIROS")
    tr1.bold = True
    tr1.font.name = "Calibri"
    tr1.font.size = Pt(18)
    tr1.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    tp2 = tcell.add_paragraph()
    tp2.paragraph_format.space_before = Pt(0)
    tp2.paragraph_format.space_after = Pt(0)
    tr2 = tp2.add_run("Foster Parent Monthly Report  —  {{ month_year }}")
    tr2.font.name = "Calibri"
    tr2.font.size = Pt(11.5)
    tr2.font.color.rgb = RGBColor(0xE0, 0xEE, 0xF2)

    add_spacer(doc, 8)

    # Metadata Grid
    meta_rows = [
        ("Month / Year", "{{ month_year }}", "Child's Name", "{{ child_name }}"),
        ("Age / Stage", "{{ child_age_stage }}", "Foster Home / Parents", "{{ foster_home_parents }}"),
        ("Support Worker", "{{ support_worker }}", "Case Worker", "{{ case_worker }}"),
    ]
    meta_tbl = doc.add_table(rows=len(meta_rows), cols=4)
    meta_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    meta_tbl.autofit = False
    set_table_borders(meta_tbl, color=SUBTLE_BORDER_HEX, sz="4")
    col_widths = [Inches(1.35), Inches(2.15), Inches(1.45), Inches(2.05)]

    for r_idx, (l1, v1, l2, v2) in enumerate(meta_rows):
        row = meta_tbl.rows[r_idx]
        for c_idx, text in enumerate((l1, v1, l2, v2)):
            cell = row.cells[c_idx]
            cell.width = col_widths[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell, top=65, bottom=65, left=100, right=100)
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            run = p.add_run(text)
            run.font.name = "Calibri"
            run.font.size = Pt(9.5)
            if c_idx in (0, 2):
                set_cell_shading(cell, ACCENT_HEX)
                run.bold = True
                run.font.color.rgb = PRIMARY_RGB
            else:
                run.font.color.rgb = TEXT_RGB

    add_spacer(doc, 8)

    # 1. Routines
    add_section_heading(doc, "1. Daily Routines")
    add_labeled_narrative(doc, "Hygiene (Bathing, Brushing Teeth, Washing, Dressing)", "hygiene")
    add_labeled_narrative(doc, "Toileting (Diapers, Pull-Ups, Bed Wetting, Rashes, Accidents)", "toileting")
    add_labeled_narrative(doc, "Eating & Nutrition (Formula Feeding, Meals, Nutritional Routines)", "eating_nutrition")
    add_labeled_narrative(doc, "Sleeping (Bedtime, Sleep Duration, Napping)", "sleeping")

    add_spacer(doc, 6)

    # 2. Developmental
    add_section_heading(doc, "2. Developmental Progress")
    add_labeled_narrative(doc, "Fine & Gross Motor Skills", "fine_gross_motor")
    add_labeled_narrative(doc, "Movement (Rolling, Crawling, Sitting, Walking)", "movement")
    add_labeled_narrative(doc, "Communication (Verbal & Non-Verbal Expression)", "communication")
    add_labeled_narrative(doc, "Problem Solving (Regulation & Dysregulation)", "problem_solving")
    add_labeled_narrative(doc, "Personal-Social (Interactions & Relationship Building)", "personal_social")

    add_spacer(doc, 6)

    # 3. Behaviors
    add_section_heading(doc, "3. Behaviors (Home & Community)")
    add_narrative_block(doc, "behaviors")

    # 4. Strengths & Achievements
    add_section_heading(doc, "4. Strengths & Achievements")
    add_narrative_block(doc, "strengths_achievements")

    # 5. Concerns
    add_section_heading(doc, "5. Concerns")
    add_narrative_block(doc, "concerns")

    # 6. School / Daycare
    add_section_heading(doc, "6. School / Daycare")
    add_narrative_block(doc, "school_daycare")

    # 7. Community Involvement
    add_section_heading(doc, "7. Community Involvement")
    add_narrative_block(doc, "community_involvement")

    # 8. Indigenous & Cultural Connections
    add_section_heading(doc, "8. Indigenous & Cultural Connections")
    add_narrative_block(doc, "indigenous_cultural")

    # 9. Medical & Appointments
    add_section_heading(doc, "9. Annual Health Dates & Appointments")

    annual_tbl = doc.add_table(rows=2, cols=3)
    annual_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    annual_tbl.autofit = False
    set_table_borders(annual_tbl, color=SUBTLE_BORDER_HEX, sz="4")
    annual_headers = ["Annual Medical Date", "Annual Dental Date", "Annual Optical Date"]
    annual_vars = ["{{ annual_medical_date }}", "{{ annual_dental_date }}", "{{ annual_optical_date }}"]
    for idx in range(3):
        hc = annual_tbl.cell(0, idx)
        hc.width = Inches(2.33)
        set_cell_shading(hc, ACCENT_HEX)
        set_cell_margins(hc, top=60, bottom=60, left=100, right=100)
        hp = hc.paragraphs[0]
        hp.paragraph_format.space_after = Pt(0)
        hr = hp.add_run(annual_headers[idx])
        hr.bold = True
        hr.font.name = "Calibri"
        hr.font.size = Pt(9)
        hr.font.color.rgb = PRIMARY_RGB

        vc = annual_tbl.cell(1, idx)
        vc.width = Inches(2.33)
        set_cell_margins(vc, top=60, bottom=60, left=100, right=100)
        vp = vc.paragraphs[0]
        vp.paragraph_format.space_after = Pt(0)
        vr = vp.add_run(annual_vars[idx])
        vr.font.name = "Calibri"
        vr.font.size = Pt(9.5)

    add_spacer(doc, 6)

    # Appointments Table (docxtpl row loop)
    appt_p = doc.add_paragraph()
    appt_p.paragraph_format.space_before = Pt(2)
    appt_p.paragraph_format.space_after = Pt(4)
    appt_p.paragraph_format.keep_with_next = True
    ar = appt_p.add_run("Appointments Log")
    ar.bold = True
    ar.font.name = "Calibri"
    ar.font.size = Pt(10)
    ar.font.color.rgb = PRIMARY_RGB

    appt_tbl = doc.add_table(rows=4, cols=5)
    appt_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    appt_tbl.autofit = False
    set_table_borders(appt_tbl, color=SUBTLE_BORDER_HEX, sz="4")
    appt_widths = [Inches(0.95), Inches(1.4), Inches(1.55), Inches(1.1), Inches(2.0)]
    appt_headers = ["Date", "Provider / Name", "Phone & Address", "Type", "Results / Comments"]
    for idx, htext in enumerate(appt_headers):
        cell = appt_tbl.cell(0, idx)
        cell.width = appt_widths[idx]
        set_cell_shading(cell, TABLE_HEADER_HEX)
        set_cell_margins(cell, top=65, bottom=65, left=80, right=80)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(htext)
        run.bold = True
        run.font.name = "Calibri"
        run.font.size = Pt(8.5)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    # docxtpl requires {%tr for %} and {%tr endfor %} on their own rows
    appt_tbl.cell(1, 0).paragraphs[0].add_run("{%tr for appt in appointments %}")
    appt_values = [
        "{{ appt.date }}",
        "{{ appt.name }}",
        "{{ appt.phone_address }}",
        "{{ appt.appointment_type }}",
        "{{ appt.results_comments }}",
    ]
    for idx, val in enumerate(appt_values):
        cell = appt_tbl.cell(2, idx)
        cell.width = appt_widths[idx]
        set_cell_margins(cell, top=55, bottom=55, left=80, right=80)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(val)
        run.font.name = "Calibri"
        run.font.size = Pt(8.5)
    appt_tbl.cell(3, 0).paragraphs[0].add_run("{%tr endfor %}")

    add_spacer(doc, 8)

    # 10. Family Visits
    add_section_heading(doc, "10. Family Visits")
    add_narrative_block(doc, "family_visits")

    # 11. Respite / Relief Care
    add_section_heading(doc, "11. Respite / Relief Care")
    resp_tbl = doc.add_table(rows=4, cols=5)
    resp_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    resp_tbl.autofit = False
    set_table_borders(resp_tbl, color=SUBTLE_BORDER_HEX, sz="4")
    resp_widths = [Inches(0.95), Inches(1.4), Inches(1.35), Inches(1.55), Inches(1.75)]
    resp_headers = ["Date", "Schedule Details", "Provider Name", "Phone & Address", "Behaviors Noted"]
    for idx, htext in enumerate(resp_headers):
        cell = resp_tbl.cell(0, idx)
        cell.width = resp_widths[idx]
        set_cell_shading(cell, TABLE_HEADER_HEX)
        set_cell_margins(cell, top=65, bottom=65, left=80, right=80)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(htext)
        run.bold = True
        run.font.name = "Calibri"
        run.font.size = Pt(8.5)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    # docxtpl requires {%tr for %} and {%tr endfor %} on their own rows
    resp_tbl.cell(1, 0).paragraphs[0].add_run("{%tr for r in respite_relief %}")
    resp_values = [
        "{{ r.date }}",
        "{{ r.schedule_details }}",
        "{{ r.provider_name }}",
        "{{ r.phone_address }}",
        "{{ r.behaviors_noted }}",
    ]
    for idx, val in enumerate(resp_values):
        cell = resp_tbl.cell(2, idx)
        cell.width = resp_widths[idx]
        set_cell_margins(cell, top=55, bottom=55, left=80, right=80)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(val)
        run.font.name = "Calibri"
        run.font.size = Pt(8.5)
    resp_tbl.cell(3, 0).paragraphs[0].add_run("{%tr endfor %}")

    add_spacer(doc, 14)

    # Signature Block
    add_section_heading(doc, "Verification & Signatures")
    sig_tbl = doc.add_table(rows=2, cols=2)
    sig_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    sig_tbl.autofit = False
    set_table_borders(sig_tbl, color=SUBTLE_BORDER_HEX, sz="4")

    sig_cells = [
        (0, 0, "Foster Parent(s) Name(s) / Signature", "{{ foster_parents_signature_names }}"),
        (0, 1, "Report Date", "{{ report_date }}"),
    ]
    for _, col, label, var in sig_cells:
        c = sig_tbl.cell(0, col)
        c.width = Inches(4.5 if col == 0 else 2.5)
        set_cell_shading(c, ACCENT_HEX)
        set_cell_margins(c, top=60, bottom=60, left=100, right=100)
        p = c.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(label)
        r.bold = True
        r.font.name = "Calibri"
        r.font.size = Pt(9)
        r.font.color.rgb = PRIMARY_RGB

        vc = sig_tbl.cell(1, col)
        vc.width = Inches(4.5 if col == 0 else 2.5)
        set_cell_margins(vc, top=160, bottom=100, left=100, right=100)
        vp = vc.paragraphs[0]
        vp.paragraph_format.space_after = Pt(0)
        vr = vp.add_run(var)
        vr.font.name = "Calibri"
        vr.font.size = Pt(10)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(output_path))
    print(f"Generated template at: {output_path}")


if __name__ == "__main__":
    script_dir = Path(__file__).resolve().parent
    template_path = script_dir.parent / "templates" / "enviros_template.docx"
    build_template(template_path)

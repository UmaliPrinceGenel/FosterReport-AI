"""Direct python-docx injection into the exact ENVIROS Word template.

Loads `backend/templates/enviros_clean_template.docx` (falling back to local
`backend/templates/template enviros.docx` if present) and preserves all original
layout, ENVIROS header logo, fonts, borders, and merged cells. Returns an
in-memory BytesIO stream.
"""

from __future__ import annotations

from copy import deepcopy
from io import BytesIO
from pathlib import Path
import re

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt
from docx.text.paragraph import Paragraph

from app.llm_service import extract_month_upper
from app.schemas import AppointmentEntry, ExportDocxRequest, FamilyVisitEntry, RespiteEntry

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
CLEAN_TEMPLATE_PATH = TEMPLATES_DIR / "enviros_clean_template.docx"
FALLBACK_TEMPLATE_PATH = TEMPLATES_DIR / "template enviros.docx"


def _is_readable(path: Path) -> bool:
    if not path.exists():
        return False
    try:
        with open(path, "rb") as f:
            return len(f.read(1)) == 1
    except OSError:
        return False


def resolve_template_path() -> Path | None:
    """Return a readable clean sanitized template path, falling back to local source."""
    if _is_readable(CLEAN_TEMPLATE_PATH):
        return CLEAN_TEMPLATE_PATH
    if _is_readable(FALLBACK_TEMPLATE_PATH):
        return FALLBACK_TEMPLATE_PATH
    return None


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip()).lower()


def _split_paragraphs(text: str) -> list[str]:
    cleaned = (text or "").strip()
    if not cleaned:
        return []
    blocks = re.split(r"\r?\n\s*\r?\n", cleaned)
    return [b.strip() for b in blocks if b.strip()]


def _new_paragraph_el(
    text: str,
    *,
    bold: bool = False,
    italic: bool = False,
    underline: bool = False,
    font_name: str | None = None,
    font_size_pt: float | None = None,
    space_before_pt: float = 2,
    space_after_pt: float = 4,
    left_indent_twips: int | None = None,
) -> OxmlElement:
    p_el = OxmlElement("w:p")
    pPr = OxmlElement("w:pPr")
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:before"), str(int(space_before_pt * 20)))
    spacing.set(qn("w:after"), str(int(space_after_pt * 20)))
    pPr.append(spacing)

    if left_indent_twips is not None:
        ind = OxmlElement("w:ind")
        ind.set(qn("w:left"), str(left_indent_twips))
        pPr.append(ind)

    p_el.append(pPr)

    if text:
        # Handle single line breaks inside a paragraph cleanly via <w:br/>
        lines = text.splitlines()
        r = OxmlElement("w:r")
        rPr = OxmlElement("w:rPr")
        if font_name:
            rFonts = OxmlElement("w:rFonts")
            rFonts.set(qn("w:ascii"), font_name)
            rFonts.set(qn("w:hAnsi"), font_name)
            rFonts.set(qn("w:cs"), font_name)
            rPr.append(rFonts)
        if font_size_pt is not None:
            sz = OxmlElement("w:sz")
            sz.set(qn("w:val"), str(int(font_size_pt * 2)))
            rPr.append(sz)
        if not bold:
            b = OxmlElement("w:b")
            b.set(qn("w:val"), "0")
            rPr.append(b)
        else:
            rPr.append(OxmlElement("w:b"))
        if italic:
            rPr.append(OxmlElement("w:i"))
        if underline:
            u = OxmlElement("w:u")
            u.set(qn("w:val"), "single")
            rPr.append(u)
        r.append(rPr)

        for idx, line in enumerate(lines):
            if idx > 0:
                r.append(OxmlElement("w:br"))
            t = OxmlElement("w:t")
            t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
            t.text = line
            r.append(t)

        p_el.append(r)

    return p_el


def _append_value_to_label_paragraph(p: Paragraph, value: str, *, leading_space: str = " ") -> None:
    cleaned = (value or "").strip()
    if not cleaned:
        return
    run = p.add_run(f"{leading_space}{cleaned}")
    run.bold = False
    run.italic = False
    run.underline = False


def _remove_following_empty_paragraphs(anchor_p_el, *, keep_one_spacer: bool = False) -> None:
    """Remove empty <w:p> siblings immediately following anchor_p_el."""
    empties = []
    nxt = anchor_p_el.getnext()
    while nxt is not None and nxt.tag == qn("w:p"):
        txt = "".join(t.text or "" for t in nxt.iter(qn("w:t"))).strip()
        if txt == "":
            empties.append(nxt)
            nxt = nxt.getnext()
        else:
            break

    to_remove = empties[:-1] if (keep_one_spacer and empties) else empties
    parent = anchor_p_el.getparent()
    for el in to_remove:
        parent.remove(el)


def _insert_narrative_after(
    anchor_p: Paragraph,
    text: str,
    *,
    indent_twips: int | None = None,
    keep_trailing_spacer: bool = False,
) -> None:
    """Insert one or more normal non-bold paragraphs right after anchor_p."""
    anchor_el = anchor_p._p
    _remove_following_empty_paragraphs(anchor_el, keep_one_spacer=keep_trailing_spacer)

    paras = _split_paragraphs(text)
    if not paras:
        return

    cursor = anchor_el
    for idx, block in enumerate(paras):
        space_after = 6 if idx == len(paras) - 1 else 4
        new_el = _new_paragraph_el(
            block,
            bold=False,
            italic=False,
            underline=False,
            space_before_pt=2,
            space_after_pt=space_after,
            left_indent_twips=indent_twips,
        )
        cursor.addnext(new_el)
        cursor = new_el


def _populate_header_table(doc: Document, report: ExportDocxRequest) -> None:
    """Populate Table 0 (Month/Year, Child Name, Foster Home, Support/Case Worker)."""
    if not doc.tables:
        return
    header_tbl = doc.tables[0]

    for row in header_tbl.rows:
        p = row.cells[0].paragraphs[0]
        low = _norm(p.text)

        if low.startswith("month and year:"):
            _append_value_to_label_paragraph(p, report.month_year)
        elif low.startswith("child/youth name:"):
            _append_value_to_label_paragraph(p, report.child_name)
        elif low.startswith("foster home & parent(s):"):
            _append_value_to_label_paragraph(p, report.foster_home_parents)
        elif "foster care support worker:" in low and "case worker:" in low:
            # Rebuild with a clean tab stop so Case worker stays horizontally aligned
            p.clear()
            pPr = p._p.get_or_add_pPr()
            old_tabs = pPr.find(qn("w:tabs"))
            if old_tabs is not None:
                pPr.remove(old_tabs)
            tabs = OxmlElement("w:tabs")
            tab = OxmlElement("w:tab")
            tab.set(qn("w:val"), "left")
            tab.set(qn("w:pos"), "5400")  # ~3.75 in across the 7.0 in table
            tabs.append(tab)
            pPr.append(tabs)

            r_sw_label = p.add_run("Foster Care Support Worker: ")
            r_sw_label.bold = True
            if report.support_worker.strip():
                r_sw_val = p.add_run(report.support_worker.strip())
                r_sw_val.bold = False

            p.add_run("\t")

            r_cw_label = p.add_run("Case worker: ")
            r_cw_label.bold = True
            if report.case_worker.strip():
                r_cw_val = p.add_run(report.case_worker.strip())
                r_cw_val.bold = False


def _set_cell_text(cell, text: str, *, font_name: str = "Garamond", font_size_pt: float | None = None) -> None:
    """Write plain text into a table cell cleanly preserving cell formatting."""
    # Remove any extra paragraphs in the cell
    for extra_p in list(cell.paragraphs[1:]):
        extra_p._p.getparent().remove(extra_p._p)
    p = cell.paragraphs[0]
    p.clear()
    cleaned = (text or "").strip()
    if not cleaned:
        return

    lines = cleaned.splitlines()
    for idx, line in enumerate(lines):
        if idx > 0:
            p.add_run().add_break()
        r = p.add_run(line)
        r.bold = False
        r.italic = False
        if font_name:
            r.font.name = font_name
        if font_size_pt is not None:
            r.font.size = Pt(font_size_pt)


def _unique_row_cells(row) -> list:
    """Return unique XML cells in visual left-to-right order (respecting gridSpan)."""
    result = []
    seen = set()
    for cell in row.cells:
        tc_id = id(cell._tc)
        if tc_id not in seen:
            seen.add(tc_id)
            result.append(cell)
    return result


def _has_appointment_data(appt: AppointmentEntry) -> bool:
    return any(
        (
            appt.date.strip(),
            appt.name.strip(),
            appt.phone.strip(),
            appt.address.strip(),
            appt.appointment_type.strip(),
            appt.results_comments.strip(),
        )
    )


def _populate_appointments_nested_table(nested_tbl, appointments: list[AppointmentEntry]) -> None:
    """Populate the 5 pre-built slots in the nested Health Appointments table.

    If more than 5 appointments are supplied, deepcopy the last slot's 5 XML rows
    (separator + Date/Name + Phone/Address + Type + Results) and append them.
    """
    active_appointments = [a for a in appointments if _has_appointment_data(a)]

    # Detect existing slot start rows by locating every row whose first cell starts with "date:"
    slot_date_rows: list[int] = []
    for ri, row in enumerate(nested_tbl.rows):
        first_txt = _norm(row.cells[0].text)
        if first_txt.startswith("date:"):
            slot_date_rows.append(ri)

    if not slot_date_rows:
        return

    # Append extra cloned slot blocks if more than existing slots (typically 5)
    needed_extra = len(active_appointments) - len(slot_date_rows)
    if needed_extra > 0:
        last_date_ri = slot_date_rows[-1]
        sep_ri = last_date_ri - 1  # separator row immediately above each slot
        template_trs = [nested_tbl.rows[sep_ri + offset]._tr for offset in range(5)]

        for _ in range(needed_extra):
            new_date_ri = len(nested_tbl.rows) + 1
            for offset, src_tr in enumerate(template_trs):
                cloned_tr = deepcopy(src_tr)
                nested_tbl._tbl.append(cloned_tr)
                # Clear cloned value cells (leave label cells intact)
                if offset in (1, 2):  # Date/Name or Phone/Address
                    row_obj = nested_tbl.rows[-1]
                    cells = _unique_row_cells(row_obj)
                    if len(cells) >= 4:
                        _set_cell_text(cells[1], "")
                        _set_cell_text(cells[3], "")
                elif offset in (3, 4):  # Type or Results (span=3)
                    row_obj = nested_tbl.rows[-1]
                    cells = _unique_row_cells(row_obj)
                    if len(cells) >= 2:
                        _set_cell_text(cells[1], "")
            slot_date_rows.append(new_date_ri)

    # Fill slots with data (unused slots remain blank)
    for idx, date_ri in enumerate(slot_date_rows):
        if idx >= len(active_appointments):
            break
        appt = active_appointments[idx]

        # Row +0: Date | <val> | Name | <val>
        c_date = _unique_row_cells(nested_tbl.rows[date_ri])
        if len(c_date) >= 4:
            _set_cell_text(c_date[1], appt.date, font_name="Garamond")
            _set_cell_text(c_date[3], appt.name, font_name="Garamond")

        # Row +1: Phone | <val> | Address | <val>
        c_phone = _unique_row_cells(nested_tbl.rows[date_ri + 1])
        if len(c_phone) >= 4:
            _set_cell_text(c_phone[1], appt.phone, font_name="Garamond")
            _set_cell_text(c_phone[3], appt.address, font_name="Garamond")

        # Row +2: Type of Appointment | <val span=3>
        c_type = _unique_row_cells(nested_tbl.rows[date_ri + 2])
        if len(c_type) >= 2:
            _set_cell_text(c_type[1], appt.appointment_type, font_name="Garamond")

        # Row +3: Results/Comments | <val span=3>
        c_results = _unique_row_cells(nested_tbl.rows[date_ri + 3])
        if len(c_results) >= 2:
            _set_cell_text(c_results[1], appt.results_comments, font_name="Garamond")


def _has_respite_data(entry: RespiteEntry) -> bool:
    return any(
        (
            entry.date.strip(),
            entry.schedule_details.strip(),
            entry.provider_name.strip(),
            entry.phone.strip(),
            entry.address.strip(),
            entry.behaviors_noted.strip(),
        )
    )


def _populate_respite_cell(cell, entries: list[RespiteEntry]) -> None:
    """Replace everything after the Respite/Relief heading paragraph cleanly."""
    heading_p = cell.paragraphs[0]
    for p in list(cell.paragraphs[1:]):
        p._p.getparent().remove(p._p)

    active = [e for e in entries if _has_respite_data(e)]
    cursor = heading_p._p

    if not active:
        cursor.addnext(_new_paragraph_el("", space_before_pt=2, space_after_pt=2))
        cursor = cursor.getnext()
        cursor.addnext(_new_paragraph_el("NONE", bold=False, space_before_pt=2, space_after_pt=4))
        return

    cursor.addnext(_new_paragraph_el("", space_before_pt=0, space_after_pt=2))
    cursor = cursor.getnext()

    for idx, entry in enumerate(active):
        lines = []
        if entry.date.strip():
            lines.append((entry.date.strip().upper(), True))
        if entry.schedule_details.strip():
            lines.append((entry.schedule_details.strip(), False))

        contact_parts = [
            p.strip()
            for p in (entry.provider_name, entry.phone, entry.address)
            if p and p.strip()
        ]
        if contact_parts:
            lines.append((f"({', '.join(contact_parts)})", False))

        if entry.behaviors_noted.strip():
            lines.append((f"Behaviors noted: {entry.behaviors_noted.strip()}", False))

        for line_idx, (line_text, is_bold) in enumerate(lines):
            after = 4 if (line_idx == len(lines) - 1 and idx < len(active) - 1) else 0
            el = _new_paragraph_el(
                line_text,
                bold=is_bold,
                space_before_pt=0,
                space_after_pt=after,
            )
            cursor.addnext(el)
            cursor = el

        if idx < len(active) - 1:
            spacer = _new_paragraph_el("", space_before_pt=0, space_after_pt=2)
            cursor.addnext(spacer)
            cursor = spacer


def _has_family_visit_data(entry: FamilyVisitEntry) -> bool:
    return any(
        (
            entry.date.strip(),
            entry.visit_with.strip(),
            entry.location.strip(),
            entry.behaviors_upon_return.strip(),
        )
    )


def _new_label_value_paragraph_el(
    label: str,
    value: str,
    *,
    label_bold: bool = True,
    label_italic: bool = True,
    space_before_pt: float = 0,
    space_after_pt: float = 0,
) -> OxmlElement:
    """Create a paragraph with a styled label run followed by a normal value run."""
    p_el = OxmlElement("w:p")
    pPr = OxmlElement("w:pPr")
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:before"), str(int(space_before_pt * 20)))
    spacing.set(qn("w:after"), str(int(space_after_pt * 20)))
    pPr.append(spacing)
    p_el.append(pPr)

    # Label run (bold + italic)
    r_lbl = OxmlElement("w:r")
    rPr_lbl = OxmlElement("w:rPr")
    if label_bold:
        rPr_lbl.append(OxmlElement("w:b"))
    if label_italic:
        rPr_lbl.append(OxmlElement("w:i"))
    r_lbl.append(rPr_lbl)
    t_lbl = OxmlElement("w:t")
    t_lbl.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    cleaned_val = (value or "").strip()
    t_lbl.text = f"{label} "
    r_lbl.append(t_lbl)
    p_el.append(r_lbl)

    # Value run (normal, non-bold, non-italic)
    if cleaned_val:
        lines = cleaned_val.splitlines()
        r_val = OxmlElement("w:r")
        rPr_val = OxmlElement("w:rPr")
        b0 = OxmlElement("w:b")
        b0.set(qn("w:val"), "0")
        rPr_val.append(b0)
        i0 = OxmlElement("w:i")
        i0.set(qn("w:val"), "0")
        rPr_val.append(i0)
        r_val.append(rPr_val)
        for idx, line in enumerate(lines):
            if idx > 0:
                r_val.append(OxmlElement("w:br"))
            t_val = OxmlElement("w:t")
            t_val.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
            t_val.text = line
            r_val.append(t_val)
        p_el.append(r_val)

    return p_el


def _populate_family_visits_cell(
    cell,
    visit_entries: list[FamilyVisitEntry] | None,
    month_year: str,
) -> None:
    """Populate Family visits matching the exact ENVIROS format.

    - 0 non-empty entries:
        `Date: NO VISITS FOR THE MONTH OF <MONTH>`
    - 1+ non-empty entries:
        `<N> VISIT(S) FOR THE MONTH OF <MONTH>` (underlined + italic)
        followed by bold-italic labels with normal readable values:
            Date: <date and optional time>
            Visit with who: <value>
            Location: <value>
            Behaviors upon return: <value>
        separated by a blank line between each visit entry.
    """
    active_entries = [e for e in (visit_entries or []) if _has_family_visit_data(e)]
    heading_p = cell.paragraphs[0]

    # Clear existing placeholder/blank paragraphs after the heading
    for p in list(cell.paragraphs[1:]):
        p._p.getparent().remove(p._p)

    month_upper = extract_month_upper(month_year)
    cursor = heading_p._p

    spacer = _new_paragraph_el("", space_before_pt=0, space_after_pt=2)
    cursor.addnext(spacer)
    cursor = spacer

    if not active_entries:
        no_visits_el = _new_paragraph_el(
            f"Date: NO VISITS FOR THE MONTH OF {month_upper}",
            bold=True,
            italic=True,
            underline=False,
            space_before_pt=2,
            space_after_pt=4,
        )
        cursor.addnext(no_visits_el)
        return

    count = len(active_entries)
    noun = "VISIT" if count == 1 else "VISITS"
    summary_line = f"{count} {noun} FOR THE MONTH OF {month_upper}"

    summary_el = _new_paragraph_el(
        summary_line,
        bold=False,
        italic=True,
        underline=True,
        space_before_pt=2,
        space_after_pt=4,
    )
    cursor.addnext(summary_el)
    cursor = summary_el

    for idx, entry in enumerate(active_entries):
        fields = [
            ("Date:", entry.date),
            ("Visit with who:", entry.visit_with),
            ("Location:", entry.location),
            ("Behaviors upon return:", entry.behaviors_upon_return),
        ]
        for label, val in fields:
            el = _new_label_value_paragraph_el(
                label,
                val,
                label_bold=True,
                label_italic=True,
                space_before_pt=0,
                space_after_pt=0,
            )
            cursor.addnext(el)
            cursor = el

        if idx < count - 1:
            blank_el = _new_paragraph_el("", space_before_pt=0, space_after_pt=2)
            cursor.addnext(blank_el)
            cursor = blank_el


def _populate_main_table(doc: Document, report: ExportDocxRequest) -> None:
    if len(doc.tables) < 2:
        return

    main_tbl = doc.tables[1]

    for row in main_tbl.rows:
        cell = row.cells[0]
        if not cell.paragraphs:
            continue

        heading_low = _norm(cell.paragraphs[0].text)

        # R[0]: Routines
        if heading_low.startswith("routines:"):
            for p in list(cell.paragraphs):
                low = _norm(p.text)
                if low.startswith("hygiene"):
                    _insert_narrative_after(p, report.hygiene, indent_twips=360, keep_trailing_spacer=True)
                elif low.startswith("toileting"):
                    _insert_narrative_after(p, report.toileting, indent_twips=360, keep_trailing_spacer=True)
                elif low.startswith("formula feeding"):
                    _insert_narrative_after(p, report.eating_nutrition, indent_twips=360, keep_trailing_spacer=True)
                elif low.startswith("sleeping"):
                    _insert_narrative_after(p, report.sleeping, indent_twips=360, keep_trailing_spacer=False)

        # R[1]: Developmental
        elif heading_low.startswith("developmental"):
            for p in list(cell.paragraphs):
                low = _norm(p.text)
                if low.startswith("fine / gross motor"):
                    _insert_narrative_after(p, report.fine_gross_motor, indent_twips=360, keep_trailing_spacer=True)
                elif low.startswith("movement"):
                    _insert_narrative_after(p, report.movement, indent_twips=360, keep_trailing_spacer=True)
                elif low.startswith("communication"):
                    _insert_narrative_after(p, report.communication, indent_twips=360, keep_trailing_spacer=True)
                elif low.startswith("problem solving"):
                    _insert_narrative_after(p, report.problem_solving, indent_twips=360, keep_trailing_spacer=True)
                elif low.startswith("personal- social") or low.startswith("personal-social"):
                    _insert_narrative_after(p, report.personal_social, indent_twips=360, keep_trailing_spacer=False)

        # R[2]: Behavior(s) — insert AFTER `(General observations...)` subtitle
        elif heading_low.startswith("behavior(s):"):
            subtitle_p = None
            for p in cell.paragraphs:
                if _norm(p.text).startswith("(general observations"):
                    subtitle_p = p
                    break
            anchor = subtitle_p or cell.paragraphs[0]
            _insert_narrative_after(anchor, report.behaviors)

        # R[3]: Strengths and Achievements
        elif heading_low.startswith("strengths and achievements:"):
            _insert_narrative_after(cell.paragraphs[0], report.strengths_achievements)

        # R[4]: Concerns
        elif heading_low.startswith("concerns:"):
            concerns_val = (report.concerns or "").strip() or "NONE"
            _insert_narrative_after(cell.paragraphs[0], concerns_val)

        # R[5]: Appointments (annual lines + nested Health Appointments table)
        elif heading_low.startswith("appointments"):
            for p in cell.paragraphs:
                low = _norm(p.text)
                # Match template's typo ("APPIONTMENT") as well as standard spelling
                if "annual medical appiontment date:" in low or "annual medical appointment date:" in low:
                    _append_value_to_label_paragraph(p, report.annual_medical_date)
                elif "annual dental appointment date:" in low:
                    _append_value_to_label_paragraph(p, report.annual_dental_date)
                elif "annual optical appointment date:" in low:
                    _append_value_to_label_paragraph(p, report.annual_optical_date)

            if cell.tables:
                _populate_appointments_nested_table(cell.tables[0], report.appointments)

        # R[6]: School/ Day Program / Daycare (prefix match handles missing closing ')')
        elif heading_low.startswith("school/ day program"):
            _insert_narrative_after(cell.paragraphs[0], report.school_daycare)

        # R[7]: Community Involvement
        elif heading_low.startswith("community involvement:"):
            _insert_narrative_after(cell.paragraphs[0], report.community_involvement)

        # R[8]: Indigenous events and educational resources
        elif heading_low.startswith("indigenous events and educational resources"):
            _insert_narrative_after(cell.paragraphs[0], report.indigenous_cultural)

        # R[9]: Family visits
        elif heading_low.startswith("family visits:"):
            _populate_family_visits_cell(
                cell,
                report.family_visits,
                report.month_year,
            )

        # R[10]: Respite/Relief
        elif heading_low.startswith("respite/relief"):
            _populate_respite_cell(cell, report.respite_relief)

        # R[11]: Footer (Date, Foster Parent(s), Signature kept blank)
        elif heading_low.startswith("date:") and any(
            _norm(p.text).startswith("foster parent(s):") for p in cell.paragraphs
        ):
            report_date_val = (report.report_date or "").strip() or (report.month_year or "").strip()
            for p in cell.paragraphs:
                low = _norm(p.text)
                if low.startswith("date:"):
                    p.clear()
                    rl = p.add_run("Date:  ")
                    rl.bold = True
                    rl.italic = True
                    rl.underline = True
                    if report_date_val:
                        rv = p.add_run(report_date_val)
                        rv.bold = False
                        rv.italic = False
                        rv.underline = False
                elif low.startswith("foster parent(s):"):
                    _append_value_to_label_paragraph(p, report.foster_parents_signature_names)
                # `Signature:` intentionally untouched


def render_report_docx(report: ExportDocxRequest) -> BytesIO:
    """Populate the exact ENVIROS Word template and return an in-memory BytesIO stream."""
    template_path = resolve_template_path()
    if template_path is None:
        raise FileNotFoundError(
            "No ENVIROS template found. Place 'template enviros.docx' in backend/templates/ "
            "and run 'python backend/scripts/sanitize_template.py'."
        )

    doc = Document(str(template_path))
    _populate_header_table(doc, report)
    _populate_main_table(doc, report)

    buffer = BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer

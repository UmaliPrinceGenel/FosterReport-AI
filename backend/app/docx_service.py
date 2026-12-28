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
from docx.enum.text import WD_ALIGN_PARAGRAPH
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


_MONTH_NAMES_UPPER = (
    "JANUARY",
    "FEBRUARY",
    "MARCH",
    "APRIL",
    "MAY",
    "JUNE",
    "JULY",
    "AUGUST",
    "SEPTEMBER",
    "OCTOBER",
    "NOVEMBER",
    "DECEMBER",
)

_MONTH_ABBR_TO_FULL = {
    "jan": "JANUARY",
    "january": "JANUARY",
    "feb": "FEBRUARY",
    "february": "FEBRUARY",
    "mar": "MARCH",
    "march": "MARCH",
    "apr": "APRIL",
    "april": "APRIL",
    "may": "MAY",
    "jun": "JUNE",
    "june": "JUNE",
    "jul": "JULY",
    "july": "JULY",
    "aug": "AUGUST",
    "august": "AUGUST",
    "sep": "SEPTEMBER",
    "sept": "SEPTEMBER",
    "september": "SEPTEMBER",
    "oct": "OCTOBER",
    "october": "OCTOBER",
    "nov": "NOVEMBER",
    "november": "NOVEMBER",
    "dec": "DECEMBER",
    "december": "DECEMBER",
}


def format_month_upper_date(raw: str) -> str:
    """Uppercase month name while preserving exact date granularity.

    Examples:
        'December 2026' -> 'DECEMBER 2026'
        '2026-12-31' -> 'DECEMBER 31, 2026'
        'Oct 15, 2026' -> 'OCTOBER 15, 2026'
    """
    cleaned = (raw or "").strip()
    if not cleaned:
        return ""

    iso_full = re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})$", cleaned)
    if iso_full:
        year, month_s, day_s = iso_full.groups()
        month_idx = int(month_s) - 1
        day = int(day_s)
        if 0 <= month_idx < 12 and 1 <= day <= 31:
            return f"{_MONTH_NAMES_UPPER[month_idx]} {day}, {year}"

    iso_month = re.match(r"^(\d{4})-(\d{1,2})$", cleaned)
    if iso_month:
        year, month_s = iso_month.groups()
        month_idx = int(month_s) - 1
        if 0 <= month_idx < 12:
            return f"{_MONTH_NAMES_UPPER[month_idx]} {year}"

    def _replace_month(match: re.Match[str]) -> str:
        word = match.group(1)
        return _MONTH_ABBR_TO_FULL.get(word.lower(), word.upper())

    return re.sub(
        r"\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?",
        _replace_month,
        cleaned,
        flags=re.IGNORECASE,
    )


def _parse_inline_recursive(
    src: str,
    bold: bool,
    italic: bool,
    underline: bool,
    out: list[tuple[str, bool, bool, bool]],
) -> None:
    i = 0
    n = len(src)
    buf: list[str] = []

    def flush() -> None:
        if buf:
            out.append(("".join(buf), bold, italic, underline))
            buf.clear()

    while i < n:
        # 1) __underline__ (never matches single _)
        if src.startswith("__", i):
            end = src.find("__", i + 2)
            if end > i + 2:
                inner = src[i + 2 : end]
                if not inner.startswith(" ") and not inner.endswith(" "):
                    flush()
                    _parse_inline_recursive(inner, bold, italic, True, out)
                    i = end + 2
                    continue
        # 2) ***bold italic***
        if src.startswith("***", i):
            end = src.find("***", i + 3)
            if end > i + 3:
                inner = src[i + 3 : end]
                if not inner.startswith(" ") and not inner.endswith(" "):
                    flush()
                    _parse_inline_recursive(inner, True, True, underline, out)
                    i = end + 3
                    continue
        # 3) **bold**
        if src.startswith("**", i):
            end = src.find("**", i + 2)
            if end > i + 2:
                inner = src[i + 2 : end]
                if not inner.startswith(" ") and not inner.endswith(" "):
                    flush()
                    _parse_inline_recursive(inner, True, italic, underline, out)
                    i = end + 2
                    continue
        # 4) *italic*
        if src[i] == "*":
            end = src.find("*", i + 1)
            if end > i + 1:
                inner = src[i + 1 : end]
                if not inner.startswith(" ") and not inner.endswith(" "):
                    flush()
                    _parse_inline_recursive(inner, bold, True, underline, out)
                    i = end + 1
                    continue

        buf.append(src[i])
        i += 1

    flush()


def parse_inline_markdown(
    text: str,
    *,
    base_bold: bool = False,
    base_italic: bool = False,
    base_underline: bool = False,
) -> list[tuple[str, bool, bool, bool]]:
    """Recursively parse **bold**, *italic*, and __underline__ tokens in any order.

    Returns list of (text, bold, italic, underline).
    Preserves single underscores (e.g., snake_case_ok) and unmatched delimiters literally.
    """
    src = text or ""
    if not src:
        return []
    tokens: list[tuple[str, bool, bool, bool]] = []
    _parse_inline_recursive(src, base_bold, base_italic, base_underline, tokens)
    return tokens


def _append_run_el(
    p_el: OxmlElement,
    text: str,
    *,
    bold: bool = False,
    italic: bool = False,
    underline: bool = False,
    font_name: str | None = None,
    font_size_pt: float | None = None,
) -> None:
    lines = text.splitlines() if text else [""]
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
    if not italic:
        it = OxmlElement("w:i")
        it.set(qn("w:val"), "0")
        rPr.append(it)
    else:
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


def add_formatted_runs(
    paragraph: Paragraph,
    text: str,
    *,
    base_bold: bool = False,
    base_italic: bool = False,
    base_underline: bool = False,
    font_name: str | None = None,
    font_size_pt: float | None = None,
) -> None:
    """Append real Word runs parsing **bold**, *italic*, and __underline__ in any order."""
    tokens = parse_inline_markdown(
        text,
        base_bold=base_bold,
        base_italic=base_italic,
        base_underline=base_underline,
    )
    for tok_text, tok_bold, tok_italic, tok_underline in tokens:
        lines = tok_text.split("\n")
        for idx, line in enumerate(lines):
            if idx > 0:
                paragraph.add_run().add_break()
            if not line:
                continue
            r = paragraph.add_run(line)
            r.bold = tok_bold
            r.italic = tok_italic
            r.underline = True if tok_underline else False
            if font_name:
                r.font.name = font_name
            if font_size_pt is not None:
                r.font.size = Pt(font_size_pt)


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
    parse_markdown: bool = True,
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
        tokens = (
            parse_inline_markdown(
                text,
                base_bold=bold,
                base_italic=italic,
                base_underline=underline,
            )
            if parse_markdown
            else [(text, bold, italic, underline)]
        )
        for tok_text, tok_bold, tok_italic, tok_underline in tokens:
            _append_run_el(
                p_el,
                tok_text,
                bold=tok_bold,
                italic=tok_italic,
                underline=tok_underline,
                font_name=font_name,
                font_size_pt=font_size_pt,
            )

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


def _set_cell_border_edge(tc: OxmlElement, edge: str, val: str, sz: str = "6", color: str = "000000") -> None:
    tcPr = tc.find(qn("w:tcPr"))
    if tcPr is None:
        tcPr = OxmlElement("w:tcPr")
        tc.insert(0, tcPr)
    tcBorders = tcPr.find(qn("w:tcBorders"))
    if tcBorders is None:
        tcBorders = OxmlElement("w:tcBorders")
        tcPr.append(tcBorders)
    existing = tcBorders.find(qn(f"w:{edge}"))
    if existing is not None:
        tcBorders.remove(existing)
    edge_el = OxmlElement(f"w:{edge}")
    edge_el.set(qn("w:val"), val)
    if val in ("none", "nil"):
        edge_el.set(qn("w:sz"), "0")
        edge_el.set(qn("w:space"), "0")
        edge_el.set(qn("w:color"), "auto")
    else:
        edge_el.set(qn("w:sz"), sz)
        edge_el.set(qn("w:space"), "0")
        edge_el.set(qn("w:color"), color)
    tcBorders.append(edge_el)


def _remove_duplicate_report_titles(doc: Document, header_tbl) -> None:
    """Remove any 'Foster Parent Monthly Report' paragraph outside the slot above Table 0.

    Keeps clean spacing between Table 0 and the main Routines table.
    """
    tbl_el = header_tbl._tbl
    for p_el in list(doc.element.body.findall(qn("w:p"))):
        txt = "".join(t.text or "" for t in p_el.iter(qn("w:t"))).strip()
        if _norm(txt) == "foster parent monthly report":
            # Only preserve if it is immediately before Table 0 (ignoring nothing)
            if p_el.getnext() is not tbl_el:
                p_el.getparent().remove(p_el)

    # Also ensure no duplicate exists in headers/footers
    for section in doc.sections:
        for container in (section.header, section.footer):
            if container is None:
                continue
            for p_el in list(container._element.findall(qn("w:p"))):
                txt = "".join(t.text or "" for t in p_el.iter(qn("w:t"))).strip()
                if _norm(txt) == "foster parent monthly report":
                    p_el.getparent().remove(p_el)


def _ensure_report_title_above_table(doc: Document, header_tbl) -> None:
    """Ensure exactly ONE centered bold 'Foster Parent Monthly Report' sits above Table 0."""
    tbl_el = header_tbl._tbl
    # Remove any duplicate title paragraphs placed after Table 0 (e.g. from the template)
    _remove_duplicate_report_titles(doc, header_tbl)

    prev = tbl_el.getprevious()
    while prev is not None and prev.tag == qn("w:p"):
        txt = "".join(t.text or "" for t in prev.iter(qn("w:t"))).strip()
        if _norm(txt) == "foster parent monthly report":
            p_obj = Paragraph(prev, header_tbl._parent)
            p_obj.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_obj.clear()
            r = p_obj.add_run("Foster Parent Monthly Report")
            r.bold = True
            r.font.size = Pt(14)
            return
        if txt != "":
            break
        prev = prev.getprevious()

    title_el = OxmlElement("w:p")
    pPr = OxmlElement("w:pPr")
    jc = OxmlElement("w:jc")
    jc.set(qn("w:val"), "center")
    pPr.append(jc)
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:before"), "120")
    spacing.set(qn("w:after"), "120")
    pPr.append(spacing)
    title_el.append(pPr)
    _append_run_el(
        title_el,
        "Foster Parent Monthly Report",
        bold=True,
        font_size_pt=14,
    )
    tbl_el.addprevious(title_el)


def _populate_header_table(doc: Document, report: ExportDocxRequest) -> None:
    """Populate Table 0 matching the reference ENVIROS layout:

    - Centered bold 'Foster Parent Monthly Report' above the table
    - Row 1 (full width): Month and Year: <MONTH YYYY> (all bold, uppercase month)
    - Row 2 (full width): Child/Youth Name: <name> (all bold)
    - Row 3 (full width): Foster Home & Parent(s): <parents> (all bold)
    - Row 4 (2-column split, no vertical inner divider):
        left:  Foster Care Support Worker: <name> (all bold)
        right: Case worker: <name> (all bold)
    """
    if not doc.tables:
        return
    header_tbl = doc.tables[0]
    _ensure_report_title_above_table(doc, header_tbl)

    # Ensure crisp black outer/horizontal borders with NO vertical inner divider (insideV=none)
    tblPr = header_tbl._tbl.find(qn("w:tblPr"))
    if tblPr is None:
        tblPr = OxmlElement("w:tblPr")
        header_tbl._tbl.insert(0, tblPr)
    old_borders = tblPr.find(qn("w:tblBorders"))
    if old_borders is not None:
        tblPr.remove(old_borders)
    tblBorders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH"):
        b = OxmlElement(f"w:{edge}")
        b.set(qn("w:val"), "single")
        b.set(qn("w:sz"), "6")
        b.set(qn("w:space"), "0")
        b.set(qn("w:color"), "000000")
        tblBorders.append(b)
    inside_v = OxmlElement("w:insideV")
    inside_v.set(qn("w:val"), "none")
    inside_v.set(qn("w:sz"), "0")
    inside_v.set(qn("w:space"), "0")
    inside_v.set(qn("w:color"), "auto")
    tblBorders.append(inside_v)
    tblPr.append(tblBorders)

    month_year_upper = format_month_upper_date(report.month_year)

    for row in header_tbl.rows:
        p = row.cells[0].paragraphs[0]
        low = _norm(p.text)

        if low.startswith("month and year:"):
            p.clear()
            r_lbl = p.add_run("Month and Year:")
            r_lbl.bold = True
            if month_year_upper:
                add_formatted_runs(p, f" {month_year_upper}", base_bold=True)
        elif low.startswith("child/youth name:"):
            p.clear()
            child_val = report.child_name.strip()
            r_lbl = p.add_run("Child/Youth Name:")
            r_lbl.bold = True
            if child_val:
                add_formatted_runs(p, f" {child_val}", base_bold=True)
        elif low.startswith("foster home & parent(s):"):
            p.clear()
            home_val = report.foster_home_parents.strip()
            r_lbl = p.add_run("Foster Home & Parent(s):")
            r_lbl.bold = True
            if home_val:
                add_formatted_runs(p, f" {home_val}", base_bold=True)
        elif "foster care support worker:" in low and "case worker:" in low:
            tr = row._tr
            tcs = tr.findall(qn("w:tc"))
            if len(tcs) >= 2:
                left_tc, right_tc = tcs[0], tcs[1]
            else:
                # Split single cell into 2 equal-width cells inside the same row
                single_tc = tcs[0]
                old_tcPr = single_tc.find(qn("w:tcPr"))
                total_w = 10080  # ~7.0 in fallback
                if old_tcPr is not None:
                    tcW = old_tcPr.find(qn("w:tcW"))
                    if tcW is not None and tcW.get(qn("w:w")):
                        try:
                            total_w = int(tcW.get(qn("w:w")))
                        except ValueError:
                            total_w = 10080
                left_w = total_w // 2
                right_w = total_w - left_w

                left_tc = OxmlElement("w:tc")
                left_tcPr = OxmlElement("w:tcPr")
                l_tcW = OxmlElement("w:tcW")
                l_tcW.set(qn("w:w"), str(left_w))
                l_tcW.set(qn("w:type"), "dxa")
                left_tcPr.append(l_tcW)
                left_tc.append(left_tcPr)
                left_tc.append(OxmlElement("w:p"))

                right_tc = OxmlElement("w:tc")
                right_tcPr = OxmlElement("w:tcPr")
                r_tcW = OxmlElement("w:tcW")
                r_tcW.set(qn("w:w"), str(right_w))
                r_tcW.set(qn("w:type"), "dxa")
                right_tcPr.append(r_tcW)
                right_tc.append(right_tcPr)
                right_tc.append(OxmlElement("w:p"))

                # Update tblGrid so Word/LibreOffice honor the 2-column split
                tblGrid = header_tbl._tbl.find(qn("w:tblGrid"))
                if tblGrid is not None:
                    existing_cols = tblGrid.findall(qn("w:gridCol"))
                    if len(existing_cols) == 1:
                        tblGrid.remove(existing_cols[0])
                        gc1 = OxmlElement("w:gridCol")
                        gc1.set(qn("w:w"), str(left_w))
                        gc2 = OxmlElement("w:gridCol")
                        gc2.set(qn("w:w"), str(right_w))
                        tblGrid.append(gc1)
                        tblGrid.append(gc2)
                        # Make rows 1–3 span both grid columns cleanly
                        for other_row in header_tbl.rows:
                            if other_row._tr is tr:
                                continue
                            other_tcs = other_row._tr.findall(qn("w:tc"))
                            if len(other_tcs) == 1:
                                otcPr = other_tcs[0].find(qn("w:tcPr"))
                                if otcPr is None:
                                    otcPr = OxmlElement("w:tcPr")
                                    other_tcs[0].insert(0, otcPr)
                                gs = otcPr.find(qn("w:gridSpan"))
                                if gs is None:
                                    gs = OxmlElement("w:gridSpan")
                                    otcPr.append(gs)
                                gs.set(qn("w:val"), "2")

                single_tc.addprevious(left_tc)
                single_tc.addprevious(right_tc)
                tr.remove(single_tc)

            # Remove vertical inner divider border between left & right cells
            _set_cell_border_edge(left_tc, "right", "none")
            _set_cell_border_edge(right_tc, "left", "none")

            sw_val = report.support_worker.strip()
            cw_val = report.case_worker.strip()

            p_left = Paragraph(left_tc.find(qn("w:p")), header_tbl._parent)
            p_left.clear()
            r_left_lbl = p_left.add_run("Foster Care Support Worker:")
            r_left_lbl.bold = True
            if sw_val:
                add_formatted_runs(p_left, f" {sw_val}", base_bold=True)

            p_right = Paragraph(right_tc.find(qn("w:p")), header_tbl._parent)
            p_right.clear()
            r_right_lbl = p_right.add_run("Case worker:")
            r_right_lbl.bold = True
            if cw_val:
                add_formatted_runs(p_right, f" {cw_val}", base_bold=True)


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

    add_formatted_runs(
        p,
        cleaned,
        base_bold=False,
        base_italic=False,
        font_name=font_name,
        font_size_pt=font_size_pt,
    )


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

    # Value run (supports inline ** / * / __ markdown)
    if cleaned_val:
        for tok_text, tok_bold, tok_italic, tok_underline in parse_inline_markdown(cleaned_val):
            _append_run_el(
                p_el,
                tok_text,
                bold=tok_bold,
                italic=tok_italic,
                underline=tok_underline,
            )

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

        # R[11]: Footer (Date, Foster Parent(s), Signature — all bold + italic + underlined)
        elif heading_low.startswith("date:") and any(
            _norm(p.text).startswith("foster parent(s):") for p in cell.paragraphs
        ):
            raw_date = (report.report_date or "").strip() or (report.month_year or "").strip()
            report_date_upper = format_month_upper_date(raw_date)
            parents_val = (report.foster_parents_signature_names or "").strip()
            for p in cell.paragraphs:
                low = _norm(p.text)
                if low.startswith("date:"):
                    p.clear()
                    rl = p.add_run("Date:")
                    rl.bold = True
                    rl.italic = True
                    rl.underline = True
                    if report_date_upper:
                        add_formatted_runs(
                            p,
                            f" {report_date_upper}",
                            base_bold=True,
                            base_italic=True,
                            base_underline=True,
                        )
                elif low.startswith("foster parent(s):"):
                    p.clear()
                    rl = p.add_run("Foster Parent(s):")
                    rl.bold = True
                    rl.italic = True
                    rl.underline = True
                    if parents_val:
                        add_formatted_runs(
                            p,
                            f" {parents_val}",
                            base_bold=True,
                            base_italic=True,
                            base_underline=True,
                        )
                elif low.startswith("signature:"):
                    p.clear()
                    r = p.add_run("Signature:")
                    r.bold = True
                    r.italic = True
                    r.underline = True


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

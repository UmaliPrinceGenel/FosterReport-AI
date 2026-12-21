"""Sanitize `backend/templates/template enviros.docx` into `enviros_clean_template.docx`.

Preserves ALL layout, fonts, borders, headers, ENVIROS logo, and merged cells while:
- Removing hardcoded Respite/Relief provider entries
- Clearing any hardcoded date text on the footer `Date:` line
- Clearing all identifying `core_properties` metadata

Run from repo root or backend/:
    python backend/scripts/sanitize_template.py
"""

from __future__ import annotations

from datetime import datetime
from pathlib import Path

from docx import Document
from docx.oxml import OxmlElement


def _clear_paragraph_element(p_el) -> None:
    parent = p_el.getparent()
    if parent is not None:
        parent.remove(p_el)


def _ensure_blank_paragraph_after(p_el) -> None:
    new_p = OxmlElement("w:p")
    p_el.addnext(new_p)


def sanitize_template(src: Path, dst: Path) -> None:
    if not src.exists():
        raise FileNotFoundError(f"Source template not found: {src}")

    doc = Document(str(src))

    # 1. Clear all identifying core properties metadata
    cp = doc.core_properties
    cp.author = ""
    cp.last_modified_by = ""
    cp.title = ""
    cp.subject = ""
    cp.keywords = ""
    cp.comments = ""
    cp.category = ""
    cp.content_status = ""
    cp.identifier = ""
    cp.language = ""
    cp.version = ""
    # Remove cp:lastPrinted element if present
    last_printed_el = cp._element.find("{http://schemas.openxmlformats.org/package/2006/metadata/core-properties}lastPrinted")
    if last_printed_el is not None:
        cp._element.remove(last_printed_el)
    cp.created = datetime(2026, 1, 1)
    cp.modified = datetime(2026, 1, 1)

    # 2. Sanitize Respite/Relief cell and Footer Date line across all tables
    for tbl in doc.tables:
        for row in tbl.rows:
            for cell in row.cells:
                # Clear hardcoded Respite/Relief entries (keep heading paragraph p0)
                if cell.paragraphs and cell.paragraphs[0].text.strip().lower().startswith("respite/relief"):
                    heading_p = cell.paragraphs[0]
                    for p in list(cell.paragraphs[1:]):
                        _clear_paragraph_element(p._p)
                    _ensure_blank_paragraph_after(heading_p._p)

                # Clear any hardcoded date on the footer `Date:` line
                cell_texts = [p.text.strip().lower() for p in cell.paragraphs]
                is_footer_cell = (
                    any(t.startswith("foster parent(s):") for t in cell_texts)
                    and any(t.startswith("signature:") for t in cell_texts)
                )
                if is_footer_cell:
                    for p in cell.paragraphs:
                        if p.text.strip().lower().startswith("date:"):
                            if p.runs:
                                p.runs[0].text = "Date: "
                                for r in p.runs[1:]:
                                    r.text = ""
                            else:
                                p.add_run("Date: ")

                # Also clear any hardcoded date on a standalone footer row right above Foster Parent(s)
                if len(cell.paragraphs) == 3 and cell_texts[0].startswith("date:") and "no visits" not in cell_texts[0]:
                    p = cell.paragraphs[0]
                    if p.runs:
                        p.runs[0].text = "Date: "
                        for r in p.runs[1:]:
                            r.text = ""

    # Double-check standalone footer Date row (in ENVIROS template, R[11] is Date / Foster Parent(s) / Signature)
    # Also ensure R[9] Family visits keeps clean placeholder `[Month]`
    for tbl in doc.tables:
        for row in tbl.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    low = p.text.strip().lower()
                    if low.startswith("date:") and "no visits" not in low:
                        # Only clear if this is the footer Date line (bold/italic/underlined or inside footer cell)
                        has_november = "november" in low or "202" in low
                        if has_november:
                            if p.runs:
                                p.runs[0].text = "Date: "
                                for r in p.runs[1:]:
                                    r.text = ""

    dst.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(dst))
    print(f"Sanitized template saved to: {dst}")


if __name__ == "__main__":
    scripts_dir = Path(__file__).resolve().parent
    templates_dir = scripts_dir.parent / "templates"
    sanitize_template(
        src=templates_dir / "template enviros.docx",
        dst=templates_dir / "enviros_clean_template.docx",
    )

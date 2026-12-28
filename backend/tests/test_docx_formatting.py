"""Offline unit tests for ENVIROS .docx header, footer, and rich markdown runs.

Uses strictly synthetic placeholder names — zero real PII and zero Gemini API calls.
"""

from __future__ import annotations

import unittest

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph
from docx.table import Table

from app.docx_service import (
    format_month_upper_date,
    parse_inline_markdown,
    render_report_docx,
)
from app.schemas import ExportDocxRequest, FamilyVisitEntry, RespiteEntry


class TestDocxFormatting(unittest.TestCase):
    def test_format_month_upper_date_preserves_granularity(self) -> None:
        self.assertEqual(format_month_upper_date("December 2026"), "DECEMBER 2026")
        self.assertEqual(format_month_upper_date("2026-12-31"), "DECEMBER 31, 2026")
        self.assertEqual(format_month_upper_date("Oct 15, 2026"), "OCTOBER 15, 2026")
        self.assertEqual(format_month_upper_date("2026-10"), "OCTOBER 2026")

    def test_parse_inline_markdown_leaves_unmatched_asterisk_literal(self) -> None:
        tokens = parse_inline_markdown(
            "Keep **bold phrase**, *italic phrase*, ***both***, __under__, and 2 * 3 snake_case_ok __unmatched."
        )
        self.assertIn(("bold phrase", True, False, False), tokens)
        self.assertIn(("italic phrase", False, True, False), tokens)
        self.assertIn(("both", True, True, False), tokens)
        self.assertIn(("under", False, False, True), tokens)
        joined = "".join(t[0] for t in tokens)
        self.assertIn("2 * 3", joined)
        self.assertIn("snake_case_ok", joined)
        self.assertIn("__unmatched", joined)
        self.assertNotIn("**", joined)

    def test_nested_underline_across_narrative_visit_respite_header_footer(self) -> None:
        report = ExportDocxRequest(
            month_year="December 2026",
            child_name="Sam __Jr__",
            child_age_stage="3 years / preschooler",
            foster_home_parents="Jordan Sample",
            support_worker="Taylor Example",
            case_worker="Casey Placeholder",
            hygiene="Test __underlined__, **__bold underline__**, *__italic underline__*, ***__all three__***, snake_case_ok, and __open.",
            family_visits=[
                FamilyVisitEntry(
                    date="December 10, 2026",
                    visit_with="Family (Demo)",
                    location="Centre (Demo)",
                    behaviors_upon_return="Note __u__ and **__bu__** and snake_case_ok.",
                )
            ],
            respite_relief=[
                RespiteEntry(
                    date="DECEMBER 19, 2026",
                    schedule_details="Day and night respite care with __u__.",
                    provider_name="Riverview Respite Home (Demo)",
                    phone="555-0199",
                    address="420 Example Avenue, Sampletown, AB",
                    behaviors_noted="Calm ***__all three__*** and __unmatched.",
                )
            ],
            report_date="December 31, 2026",
            foster_parents_signature_names="Jordan Sample *Demo*",
        )

        doc = Document(render_report_docx(report))

        # Header keeps base bold=True even with inline __Jr__
        header_tbl = doc.tables[0]
        child_p = header_tbl.rows[1].cells[0].paragraphs[0]
        self.assertTrue(all(r.bold for r in child_p.runs if r.text.strip()))
        self.assertTrue(any(r.text == "Jr" and r.bold and r.underline for r in child_p.runs))
        self.assertNotIn("__", child_p.text)

        # Hygiene narrative rich runs
        main_tbl = doc.tables[1]
        hyg_runs = [
            r for p in main_tbl.rows[0].cells[0].paragraphs if "snake_case_ok" in p.text for r in p.runs
        ]
        self.assertTrue(any(r.text == "underlined" and r.underline and not r.bold and not r.italic for r in hyg_runs))
        self.assertTrue(any(r.text == "bold underline" and r.bold and r.underline and not r.italic for r in hyg_runs))
        self.assertTrue(any(r.text == "italic underline" and r.italic and r.underline and not r.bold for r in hyg_runs))
        self.assertTrue(any(r.text == "all three" and r.bold and r.italic and r.underline for r in hyg_runs))
        hyg_full = "".join(r.text for r in hyg_runs)
        self.assertIn("snake_case_ok", hyg_full)
        self.assertIn("__open", hyg_full)
        self.assertNotIn("**", hyg_full)

        # Family visit rich runs
        visit_runs = [r for p in main_tbl.rows[9].cells[0].paragraphs for r in p.runs]
        self.assertTrue(any(r.text == "u" and r.underline for r in visit_runs))
        self.assertTrue(any(r.text == "bu" and r.bold and r.underline for r in visit_runs))
        self.assertIn("snake_case_ok", "".join(r.text for r in visit_runs))

        # Respite rich runs
        respite_runs = [r for p in main_tbl.rows[10].cells[0].paragraphs for r in p.runs]
        self.assertTrue(any(r.text == "u" and r.underline for r in respite_runs))
        self.assertTrue(any(r.text == "all three" and r.bold and r.italic and r.underline for r in respite_runs))
        self.assertIn("__unmatched", "".join(r.text for r in respite_runs))

        # Footer keeps base bold=True, italic=True, underline=True even with inline *Demo*
        footer_cell = main_tbl.rows[-1].cells[0]
        fp = next(p for p in footer_cell.paragraphs if p.text.strip().startswith("Foster Parent(s):"))
        self.assertNotIn("*", fp.text)
        for r in fp.runs:
            if r.text.strip():
                self.assertTrue(r.bold)
                self.assertTrue(r.italic)
                self.assertTrue(r.underline)

    def test_exported_docx_header_footer_and_rich_runs(self) -> None:
        report = ExportDocxRequest(
            month_year="December 2026",
            child_name="Sam",
            child_age_stage="3 years / preschooler",
            foster_home_parents="Jordan Sample",
            support_worker="Taylor Example",
            case_worker="Casey Placeholder",
            hygiene="Sam used **bold phrase** and *italic phrase* and ***both*** with a 2 * 3 note.",
            report_date="2026-12-31",
            foster_parents_signature_names="Jordan Sample",
        )

        buf = render_report_docx(report)
        doc = Document(buf)

        # 1) 'Foster Parent Monthly Report' appears EXACTLY ONCE across entire doc (body + tables + headers/footers)
        needle = "foster parent monthly report"
        all_hits = 0
        for p in doc.paragraphs:
            all_hits += p.text.lower().count(needle)
        for tbl in doc.tables:
            for row in tbl.rows:
                seen_tcs = set()
                for cell in row.cells:
                    if id(cell._tc) in seen_tcs:
                        continue
                    seen_tcs.add(id(cell._tc))
                    all_hits += cell.text.lower().count(needle)
        for section in doc.sections:
            for container in (section.header, section.footer):
                if container is None:
                    continue
                for p in container.paragraphs:
                    all_hits += p.text.lower().count(needle)
        self.assertEqual(
            all_hits,
            1,
            f"Expected 'Foster Parent Monthly Report' exactly once, found {all_hits}",
        )

        # Single occurrence appears centered, bold, BEFORE header table
        inner = list(doc.iter_inner_content())
        table_idx = next(i for i, item in enumerate(inner) if isinstance(item, Table))
        title_p = None
        for item in inner[:table_idx]:
            if isinstance(item, Paragraph) and item.text.strip() == "Foster Parent Monthly Report":
                title_p = item
                break
        self.assertIsNotNone(title_p, "Expected 'Foster Parent Monthly Report' before header table")
        self.assertEqual(title_p.alignment, WD_ALIGN_PARAGRAPH.CENTER)
        self.assertTrue(all(r.bold for r in title_p.runs if r.text.strip()))

        # 2) Header table: 4 rows, all bold, Month/Year UPPERCASE, insideV=none, Row 4 split with no inner vertical border
        header_tbl = doc.tables[0]
        self.assertEqual(len(header_tbl.rows), 4)

        tbl_borders = header_tbl._tbl.find(qn("w:tblPr")).find(qn("w:tblBorders"))
        self.assertIn(tbl_borders.find(qn("w:insideV")).get(qn("w:val")), ("none", "nil"))
        for edge in ("top", "bottom", "left", "right", "insideH"):
            self.assertEqual(tbl_borders.find(qn(f"w:{edge}")).get(qn("w:val")), "single")

        r0_text = header_tbl.rows[0].cells[0].text.strip()
        r1_text = header_tbl.rows[1].cells[0].text.strip()
        r2_text = header_tbl.rows[2].cells[0].text.strip()
        self.assertEqual(r0_text, "Month and Year: DECEMBER 2026")
        self.assertEqual(r1_text, "Child/Youth Name: Sam")
        self.assertEqual(r2_text, "Foster Home & Parent(s): Jordan Sample")

        for ri in (0, 1, 2):
            p = header_tbl.rows[ri].cells[0].paragraphs[0]
            self.assertNotIn(":  ", p.text)
            self.assertTrue(all(r.bold for r in p.runs if r.text.strip()))

        row4_tcs = header_tbl.rows[3]._tr.findall(qn("w:tc"))
        self.assertEqual(len(row4_tcs), 2)
        left_p = Paragraph(row4_tcs[0].find(qn("w:p")), header_tbl._parent)
        right_p = Paragraph(row4_tcs[1].find(qn("w:p")), header_tbl._parent)
        self.assertEqual(left_p.text.strip(), "Foster Care Support Worker: Taylor Example")
        self.assertEqual(right_p.text.strip(), "Case worker: Casey Placeholder")
        self.assertNotIn(":  ", left_p.text)
        self.assertNotIn(":  ", right_p.text)
        self.assertTrue(all(r.bold for r in left_p.runs if r.text.strip()))
        self.assertTrue(all(r.bold for r in right_p.runs if r.text.strip()))

        left_right_border = row4_tcs[0].find(qn("w:tcPr")).find(qn("w:tcBorders")).find(qn("w:right"))
        right_left_border = row4_tcs[1].find(qn("w:tcPr")).find(qn("w:tcBorders")).find(qn("w:left"))
        self.assertEqual(left_right_border.get(qn("w:val")), "none")
        self.assertEqual(right_left_border.get(qn("w:val")), "none")

        # 3) Rich runs in hygiene section (real bold/italic runs, zero stray ** wrappers, literal *)
        main_tbl = doc.tables[1]
        hygiene_runs = []
        for p in main_tbl.rows[0].cells[0].paragraphs:
            if "bold phrase" in p.text:
                hygiene_runs = p.runs
                break
        self.assertTrue(hygiene_runs, "Expected hygiene narrative paragraph with rich runs")
        full_hygiene_text = "".join(r.text for r in hygiene_runs)
        self.assertNotIn("**", full_hygiene_text)
        self.assertIn("2 * 3", full_hygiene_text)

        self.assertTrue(any(r.text == "bold phrase" and r.bold and not r.italic for r in hygiene_runs))
        self.assertTrue(any(r.text == "italic phrase" and r.italic and not r.bold for r in hygiene_runs))
        self.assertTrue(any(r.text == "both" and r.bold and r.italic for r in hygiene_runs))

        # 4) Footer box: Date, Foster Parent(s), Signature all bold + italic + underlined, zero double spaces
        footer_cell = main_tbl.rows[-1].cells[0]
        footer_texts = [p.text.strip() for p in footer_cell.paragraphs if p.text.strip()]
        self.assertIn("Date: DECEMBER 31, 2026", footer_texts)
        self.assertIn("Foster Parent(s): Jordan Sample", footer_texts)
        self.assertIn("Signature:", footer_texts)

        for p in footer_cell.paragraphs:
            if p.text.strip() in (
                "Date: DECEMBER 31, 2026",
                "Foster Parent(s): Jordan Sample",
                "Signature:",
            ):
                self.assertNotIn(":  ", p.text)
                for r in p.runs:
                    if r.text.strip():
                        self.assertTrue(r.bold, f"Expected bold on {r.text!r}")
                        self.assertTrue(r.italic, f"Expected italic on {r.text!r}")
                        self.assertTrue(r.underline, f"Expected underline on {r.text!r}")

    def test_exported_docx_reflects_edited_visits_respite_and_blank_signature(self) -> None:
        report = ExportDocxRequest(
            month_year="December 2026",
            child_name="Sam",
            child_age_stage="3 years / preschooler",
            foster_home_parents="Jordan Sample",
            support_worker="Taylor Example",
            case_worker="Casey Placeholder",
            family_visits=[
                FamilyVisitEntry(
                    date="December 12, 2026",
                    visit_with="Biological sibling",
                    location="Community centre",
                    behaviors_upon_return="Returned **calm** and *tired* after snack.",
                )
            ],
            respite_relief=[
                RespiteEntry(
                    date="December 18–19, 2026",
                    schedule_details="Overnight stay with **respite care**.",
                    provider_name="Morgan Demo",
                    phone="555-0100",
                    address="123 Example St",
                    behaviors_noted="Slept *well* through the night.",
                )
            ],
            report_date="2026-12-31",
            foster_parents_signature_names="Jordan Sample",
        )

        doc = Document(render_report_docx(report))
        main_tbl = doc.tables[1]

        # Family visits rich runs
        visit_cell = main_tbl.rows[9].cells[0]
        visit_runs = [r for p in visit_cell.paragraphs for r in p.runs]
        self.assertTrue(any(r.text == "calm" and r.bold for r in visit_runs))
        self.assertTrue(any(r.text == "tired" and r.italic for r in visit_runs))
        self.assertNotIn("**", visit_cell.text)

        # Respite rich runs
        respite_cell = main_tbl.rows[10].cells[0]
        respite_runs = [r for p in respite_cell.paragraphs for r in p.runs]
        self.assertTrue(any(r.text == "respite care" and r.bold for r in respite_runs))
        self.assertTrue(any(r.text == "well" and r.italic for r in respite_runs))
        self.assertNotIn("**", respite_cell.text)

        # Signature line stays blank for signing
        footer_cell = main_tbl.rows[-1].cells[0]
        sig_lines = [p.text.strip() for p in footer_cell.paragraphs if p.text.strip().startswith("Signature:")]
        self.assertEqual(sig_lines, ["Signature:"])


if __name__ == "__main__":
    unittest.main()

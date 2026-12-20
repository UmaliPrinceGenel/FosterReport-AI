"""Populate backend/templates/enviros_template.docx using docxtpl."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path

from docxtpl import DocxTemplate

from app.llm_service import format_family_visits
from app.schemas import GeneratedReportOutput

TEMPLATE_PATH = Path(__file__).resolve().parent.parent / "templates" / "enviros_template.docx"


def _combine_phone_address(phone: str, address: str) -> str:
    parts = [p.strip() for p in (phone, address) if p and p.strip()]
    return "\n".join(parts) if parts else "—"


def _build_context(report: GeneratedReportOutput) -> dict:
    appointments_ctx = []
    for appt in report.appointments:
        if any(
            (
                appt.date.strip(),
                appt.name.strip(),
                appt.phone.strip(),
                appt.address.strip(),
                appt.appointment_type.strip(),
                appt.results_comments.strip(),
            )
        ):
            appointments_ctx.append(
                {
                    "date": appt.date.strip() or "—",
                    "name": appt.name.strip() or "—",
                    "phone_address": _combine_phone_address(appt.phone, appt.address),
                    "appointment_type": appt.appointment_type.strip() or "—",
                    "results_comments": appt.results_comments.strip() or "—",
                }
            )

    if not appointments_ctx:
        appointments_ctx.append(
            {
                "date": "—",
                "name": "No appointments recorded this month",
                "phone_address": "—",
                "appointment_type": "—",
                "results_comments": "—",
            }
        )

    respite_ctx = []
    for entry in report.respite_relief:
        if any(
            (
                entry.date.strip(),
                entry.schedule_details.strip(),
                entry.provider_name.strip(),
                entry.phone.strip(),
                entry.address.strip(),
                entry.behaviors_noted.strip(),
            )
        ):
            respite_ctx.append(
                {
                    "date": entry.date.strip() or "—",
                    "schedule_details": entry.schedule_details.strip() or "—",
                    "provider_name": entry.provider_name.strip() or "—",
                    "phone_address": _combine_phone_address(entry.phone, entry.address),
                    "behaviors_noted": entry.behaviors_noted.strip() or "—",
                }
            )

    if not respite_ctx:
        respite_ctx.append(
            {
                "date": "—",
                "schedule_details": "No respite / relief care used this month",
                "provider_name": "—",
                "phone_address": "—",
                "behaviors_noted": "—",
            }
        )

    return {
        "month_year": report.month_year.strip() or "—",
        "child_name": report.child_name.strip() or "—",
        "child_age_stage": report.child_age_stage.strip() or "—",
        "foster_home_parents": report.foster_home_parents.strip() or "—",
        "support_worker": report.support_worker.strip() or "—",
        "case_worker": report.case_worker.strip() or "—",
        "hygiene": report.hygiene.strip() or "—",
        "toileting": report.toileting.strip() or "—",
        "eating_nutrition": report.eating_nutrition.strip() or "—",
        "sleeping": report.sleeping.strip() or "—",
        "fine_gross_motor": report.fine_gross_motor.strip() or "—",
        "movement": report.movement.strip() or "—",
        "communication": report.communication.strip() or "—",
        "problem_solving": report.problem_solving.strip() or "—",
        "personal_social": report.personal_social.strip() or "—",
        "behaviors": report.behaviors.strip() or "—",
        "strengths_achievements": report.strengths_achievements.strip() or "—",
        "concerns": report.concerns.strip() or "NONE",
        "school_daycare": report.school_daycare.strip() or "—",
        "community_involvement": report.community_involvement.strip() or "—",
        "indigenous_cultural": report.indigenous_cultural.strip() or "—",
        "annual_medical_date": report.annual_medical_date.strip() or "N/A",
        "annual_dental_date": report.annual_dental_date.strip() or "N/A",
        "annual_optical_date": report.annual_optical_date.strip() or "N/A",
        "appointments": appointments_ctx,
        "family_visits": format_family_visits(report.family_visits, report.month_year),
        "respite_relief": respite_ctx,
        "report_date": report.report_date.strip() or report.month_year.strip() or "—",
        "foster_parents_signature_names": report.foster_parents_signature_names.strip() or "—",
    }


def render_report_docx(report: GeneratedReportOutput) -> BytesIO:
    """Render the populated ENVIROS monthly report into an in-memory BytesIO stream."""
    if not TEMPLATE_PATH.exists():
        raise FileNotFoundError(
            f"Template not found at {TEMPLATE_PATH}. Run 'python scripts/create_template.py' first."
        )

    doc = DocxTemplate(str(TEMPLATE_PATH))
    context = _build_context(report)
    doc.render(context)

    buffer = BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer

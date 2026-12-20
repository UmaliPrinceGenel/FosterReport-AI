"""Gemini structured output service using the official google-genai SDK."""

from __future__ import annotations

import os
import re

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types

from app.prompts import SYSTEM_PROMPT, build_user_prompt
from app.schemas import (
    GeneratedReportOutput,
    NarrativeSectionsOutput,
    ReportInput,
)

load_dotenv()


class LLMServiceError(Exception):
    """Structured error raised when report generation fails."""

    def __init__(self, message: str, status_code: int = 500) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def extract_month_upper(month_year: str) -> str:
    """Extract the month token from strings like 'October 2026' -> 'OCTOBER'."""
    cleaned = (month_year or "").strip()
    if not cleaned:
        return "THIS MONTH"
    match = re.match(r"([A-Za-z]+)", cleaned)
    if match:
        return match.group(1).upper()
    return cleaned.upper()


def format_family_visits(raw_visits: str, month_year: str) -> str:
    """Preserve exact visit notes or return the required empty-month wording."""
    cleaned = (raw_visits or "").strip()
    if cleaned.lower() in ("", "none", "n/a", "no visits"):
        return f"NO VISITS FOR THE MONTH OF {extract_month_upper(month_year)}"
    return cleaned


def _normalize_concerns(raw_input: str, generated: str) -> str:
    cleaned_input = (raw_input or "").strip().lower()
    if cleaned_input in ("", "none", "n/a", "nil"):
        return "NONE"
    return (generated or "").strip() or "NONE"


def generate_monthly_report(payload: ReportInput) -> GeneratedReportOutput:
    """Call Gemini via google-genai with Pydantic structured JSON output."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    if not api_key or api_key == "your_key_here":
        raise LLMServiceError(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env and add your Gemini API key.",
            status_code=503,
        )

    client = genai.Client(api_key=api_key)
    user_prompt = build_user_prompt(payload)

    try:
        response = client.models.generate_content(
            model=model,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=NarrativeSectionsOutput,
                temperature=0.4,
            ),
        )
    except errors.APIError as exc:
        code = getattr(exc, "code", None)
        if code == 429:
            raise LLMServiceError(
                "Gemini API rate limit reached. Please wait a moment and try again.",
                status_code=429,
            ) from exc
        if code in (401, 403):
            raise LLMServiceError(
                "Gemini API key was rejected. Please verify GEMINI_API_KEY in backend/.env.",
                status_code=401,
            ) from exc
        raise LLMServiceError(
            f"Gemini API error ({code or 'unknown'}): {exc.message or str(exc)}",
            status_code=502,
        ) from exc
    except Exception as exc:
        raise LLMServiceError(
            f"Unexpected error while generating report: {exc}",
            status_code=500,
        ) from exc

    parsed = getattr(response, "parsed", None)
    if parsed is None:
        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            raise LLMServiceError(
                "Gemini returned an empty response. Please try again.",
                status_code=502,
            )
        try:
            narratives = NarrativeSectionsOutput.model_validate_json(raw_text)
        except Exception as exc:
            raise LLMServiceError(
                "Could not parse structured JSON output from Gemini.",
                status_code=502,
            ) from exc
    elif isinstance(parsed, NarrativeSectionsOutput):
        narratives = parsed
    else:
        narratives = NarrativeSectionsOutput.model_validate(parsed)

    report_date = (payload.report_date or "").strip() or payload.month_year.strip()

    return GeneratedReportOutput(
        month_year=payload.month_year.strip(),
        child_name=payload.child_name.strip(),
        child_age_stage=payload.child_age_stage.strip(),
        foster_home_parents=payload.foster_home_parents.strip(),
        support_worker=payload.support_worker.strip(),
        case_worker=payload.case_worker.strip(),
        hygiene=narratives.hygiene.strip(),
        toileting=narratives.toileting.strip(),
        eating_nutrition=narratives.eating_nutrition.strip(),
        sleeping=narratives.sleeping.strip(),
        fine_gross_motor=narratives.fine_gross_motor.strip(),
        movement=narratives.movement.strip(),
        communication=narratives.communication.strip(),
        problem_solving=narratives.problem_solving.strip(),
        personal_social=narratives.personal_social.strip(),
        behaviors=narratives.behaviors.strip(),
        strengths_achievements=narratives.strengths_achievements.strip(),
        concerns=_normalize_concerns(payload.concerns, narratives.concerns),
        school_daycare=narratives.school_daycare.strip(),
        community_involvement=narratives.community_involvement.strip(),
        indigenous_cultural=narratives.indigenous_cultural.strip(),
        annual_medical_date=payload.annual_medical_date.strip(),
        annual_dental_date=payload.annual_dental_date.strip(),
        annual_optical_date=payload.annual_optical_date.strip(),
        appointments=payload.appointments,
        family_visits=format_family_visits(payload.family_visits, payload.month_year),
        respite_relief=payload.respite_relief,
        report_date=report_date,
        foster_parents_signature_names=payload.foster_parents_signature_names.strip(),
    )

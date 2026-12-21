"""Gemini structured output service using the official google-genai SDK.

Strictly accepts anonymized GenerateRequest payloads and returns the
15 NarrativeSectionsOutput fields plus chosen `style_id` and `style_label`.
"""

from __future__ import annotations

import logging
import os
import re

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types

from app.prompts import SYSTEM_PROMPT, build_user_prompt
from app.schemas import GenerateRequest, GenerateResponse, NarrativeSectionsOutput

load_dotenv()

logger = logging.getLogger("fosterreport")


class LLMServiceError(Exception):
    """Structured error raised when report generation fails."""

    def __init__(self, message: str, status_code: int = 500) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _get_temperature() -> float:
    raw = os.getenv("GEMINI_TEMPERATURE", "0.9").strip()
    try:
        temp = float(raw)
    except ValueError:
        temp = 0.9
    return max(0.0, min(1.2, temp))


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


def _normalize_optional(raw_input: str, generated: str) -> str:
    if not (raw_input or "").strip():
        return ""
    return (generated or "").strip()


def generate_monthly_narratives(payload: GenerateRequest) -> GenerateResponse:
    """Call Gemini via google-genai with strictly anonymized, style-varied notes."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    temperature = _get_temperature()

    if not api_key or api_key == "your_key_here":
        raise LLMServiceError(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env and add your Gemini API key.",
            status_code=503,
        )

    client = genai.Client(api_key=api_key)
    user_prompt, selected_style = build_user_prompt(payload)

    def _call_model(include_temp: bool):
        cfg_kwargs = dict(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=NarrativeSectionsOutput,
        )
        if include_temp:
            cfg_kwargs["temperature"] = temperature
        return client.models.generate_content(
            model=model,
            contents=user_prompt,
            config=types.GenerateContentConfig(**cfg_kwargs),
        )

    try:
        response = _call_model(include_temp=True)
    except errors.APIError as exc:
        msg_low = (exc.message or str(exc)).lower()
        code = getattr(exc, "code", None)
        # Gracefully retry without temperature if a model rejects the parameter
        if code == 400 and "temperature" in msg_low:
            logger.warning("Model %s rejected temperature=%.2f; retrying without it.", model, temperature)
            try:
                response = _call_model(include_temp=False)
            except errors.APIError as retry_exc:
                raise LLMServiceError(
                    f"Gemini API error ({getattr(retry_exc, 'code', 'unknown')}): {retry_exc.message or str(retry_exc)}",
                    status_code=502,
                ) from retry_exc
        elif code == 429:
            raise LLMServiceError(
                "Gemini API rate limit reached. Please wait a moment and try again.",
                status_code=429,
            ) from exc
        elif code in (401, 403):
            raise LLMServiceError(
                "Gemini API key was rejected. Please verify GEMINI_API_KEY in backend/.env.",
                status_code=401,
            ) from exc
        else:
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

    return GenerateResponse(
        hygiene=_normalize_optional(payload.hygiene, narratives.hygiene),
        toileting=_normalize_optional(payload.toileting, narratives.toileting),
        eating_nutrition=_normalize_optional(payload.eating_nutrition, narratives.eating_nutrition),
        sleeping=_normalize_optional(payload.sleeping, narratives.sleeping),
        fine_gross_motor=_normalize_optional(payload.fine_gross_motor, narratives.fine_gross_motor),
        movement=_normalize_optional(payload.movement, narratives.movement),
        communication=_normalize_optional(payload.communication, narratives.communication),
        problem_solving=_normalize_optional(payload.problem_solving, narratives.problem_solving),
        personal_social=_normalize_optional(payload.personal_social, narratives.personal_social),
        behaviors=_normalize_optional(payload.behaviors, narratives.behaviors),
        strengths_achievements=_normalize_optional(
            payload.strengths_achievements, narratives.strengths_achievements
        ),
        concerns=_normalize_concerns(payload.concerns, narratives.concerns),
        school_daycare=_normalize_optional(payload.school_daycare, narratives.school_daycare),
        community_involvement=_normalize_optional(
            payload.community_involvement, narratives.community_involvement
        ),
        indigenous_cultural=_normalize_optional(
            payload.indigenous_cultural, narratives.indigenous_cultural
        ),
        style_id=selected_style["id"],
        style_label=selected_style["label"],
    )

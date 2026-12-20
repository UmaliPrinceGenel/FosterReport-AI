"""Pydantic schemas for FosterReport AI API requests and responses.

Privacy-by-Design:
- GenerateRequest strictly accepts ONLY anonymized developmental/care notes,
  child_age_stage, and pronouns. Extra fields (names, dates, contacts, etc.)
  are forbidden so PII can never enter the AI endpoint.
- ExportDocxRequest holds the full report including personal metadata and
  structured logs, and is processed strictly locally without calling Gemini.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class AppointmentEntry(BaseModel):
    date: str = ""
    name: str = ""
    phone: str = ""
    address: str = ""
    appointment_type: str = ""
    results_comments: str = ""


class RespiteEntry(BaseModel):
    date: str = ""
    schedule_details: str = ""
    provider_name: str = ""
    phone: str = ""
    address: str = ""
    behaviors_noted: str = ""


class GenerateRequest(BaseModel):
    """Strict zero-PII payload accepted by POST /api/generate."""

    model_config = ConfigDict(extra="forbid")

    child_age_stage: str = Field(
        ..., min_length=1, description="e.g., '17 months / toddler' or '4 years / preschooler'"
    )
    pronouns: Literal["he/him", "she/her", "they/them"] = "they/them"

    # Anonymized vague note fields (1. Routines)
    hygiene: str = ""
    toileting: str = ""
    eating_nutrition: str = ""
    sleeping: str = ""

    # Anonymized vague note fields (2. Developmental)
    fine_gross_motor: str = ""
    movement: str = ""
    communication: str = ""
    problem_solving: str = ""
    personal_social: str = ""

    # Anonymized vague note fields (3–8)
    behaviors: str = ""
    strengths_achievements: str = ""
    concerns: str = ""
    school_daycare: str = ""
    community_involvement: str = ""
    indigenous_cultural: str = ""


class NarrativeSectionsOutput(BaseModel):
    """Structured JSON schema returned by Gemini and POST /api/generate."""

    hygiene: str
    toileting: str
    eating_nutrition: str
    sleeping: str
    fine_gross_motor: str
    movement: str
    communication: str
    problem_solving: str
    personal_social: str
    behaviors: str
    strengths_achievements: str
    concerns: str
    school_daycare: str
    community_involvement: str
    indigenous_cultural: str


class ExportDocxRequest(BaseModel):
    """Full report payload for POST /api/export-docx (never sent to Gemini)."""

    # Header Metadata
    month_year: str
    child_name: str
    child_age_stage: str
    foster_home_parents: str = ""
    support_worker: str = ""
    case_worker: str = ""

    # Narrative Sections
    hygiene: str = ""
    toileting: str = ""
    eating_nutrition: str = ""
    sleeping: str = ""
    fine_gross_motor: str = ""
    movement: str = ""
    communication: str = ""
    problem_solving: str = ""
    personal_social: str = ""
    behaviors: str = ""
    strengths_achievements: str = ""
    concerns: str = ""
    school_daycare: str = ""
    community_involvement: str = ""
    indigenous_cultural: str = ""

    # Structured / Exact-Copy Sections
    annual_medical_date: str = ""
    annual_dental_date: str = ""
    annual_optical_date: str = ""
    appointments: list[AppointmentEntry] = Field(default_factory=list)
    family_visits: str = ""
    respite_relief: list[RespiteEntry] = Field(default_factory=list)

    # Footer
    report_date: str = ""
    foster_parents_signature_names: str = ""

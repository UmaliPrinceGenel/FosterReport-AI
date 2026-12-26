"""Pydantic schemas for FosterReport AI API requests and responses.

Privacy-by-Design:
- GenerateRequest strictly accepts ONLY anonymized developmental/care notes,
  child_age_stage, and pronouns. Extra fields (names, dates, contacts, etc.)
  are forbidden so PII can never enter the AI endpoint.
- ExportDocxRequest holds the full report including personal metadata and
  structured logs, and is processed strictly locally without calling Gemini.
"""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

OutputLength = Literal["auto", "short", "medium", "long"]
ModelRole = Literal["primary", "fallback"]
ThinkingLevelOption = Literal["low", "medium", "high"]

KNOWN_NARRATIVE_KEYS: frozenset[str] = frozenset(
    {
        "hygiene",
        "toileting",
        "eating_nutrition",
        "sleeping",
        "fine_gross_motor",
        "movement",
        "communication",
        "problem_solving",
        "personal_social",
        "behaviors",
        "strengths_achievements",
        "concerns",
        "school_daycare",
        "community_involvement",
        "indigenous_cultural",
    }
)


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


class FamilyVisitEntry(BaseModel):
    date: str = ""
    visit_with: str = ""
    location: str = ""
    behaviors_upon_return: str = ""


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

    # Optional zero-PII variation controls (backward-compatible defaults)
    variation_seed: str | None = Field(default=None, max_length=64)
    recent_style_ids: list[str] = Field(default_factory=list, max_length=5)
    avoid_phrases: list[str] = Field(default_factory=list, max_length=30)

    # Optional zero-PII output length controls (backward-compatible defaults)
    default_length: OutputLength = "auto"
    section_lengths: dict[str, OutputLength] = Field(default_factory=dict)

    # Optional zero-PII model role & thinking controls (never accept arbitrary raw model IDs)
    model_choice: ModelRole = "primary"
    auto_fallback: bool = True
    thinking_level: Optional[ThinkingLevelOption] = None

    @field_validator("section_lengths")
    @classmethod
    def _validate_section_lengths(cls, value: dict[str, OutputLength]) -> dict[str, OutputLength]:
        cleaned: dict[str, OutputLength] = {}
        for key, mode in (value or {}).items():
            if key not in KNOWN_NARRATIVE_KEYS:
                raise ValueError(f"Unknown section_lengths key: '{key}'.")
            cleaned[key] = mode
        return cleaned

    @field_validator("recent_style_ids")
    @classmethod
    def _validate_style_ids(cls, values: list[str]) -> list[str]:
        cleaned: list[str] = []
        for item in values:
            val = (item or "").strip()
            if not val:
                continue
            if len(val) > 48:
                raise ValueError("style_id entries must be short identifiers (<= 48 chars).")
            cleaned.append(val)
        return cleaned[:5]

    @field_validator("avoid_phrases")
    @classmethod
    def _validate_avoid_phrases(cls, values: list[str]) -> list[str]:
        cleaned: list[str] = []
        for item in values:
            val = (item or "").strip()
            if not val:
                continue
            if len(val) > 80:
                raise ValueError(
                    "avoid_phrases entries must be short generic stock phrases (<= 80 chars)."
                )
            cleaned.append(val)
        return cleaned[:30]


class NarrativeSectionsOutput(BaseModel):
    """Structured JSON schema returned by Gemini (15 narrative fields only)."""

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


class GenerateResponse(NarrativeSectionsOutput):
    """Response returned by POST /api/generate (includes chosen style metadata)."""

    style_id: str
    style_label: str
    capped_fields: list[str] = Field(default_factory=list)
    model_used_role: ModelRole = "primary"
    model_used_label: str = ""
    used_fallback_switch: bool = False
    thinking_level_used: ThinkingLevelOption = "low"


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
    family_visits: list[FamilyVisitEntry] = Field(default_factory=list)
    respite_relief: list[RespiteEntry] = Field(default_factory=list)

    # Footer
    report_date: str = ""
    foster_parents_signature_names: str = ""

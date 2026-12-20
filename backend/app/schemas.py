"""Pydantic schemas for FosterReport AI API requests and responses."""

from __future__ import annotations

from pydantic import BaseModel, Field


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


class ReportInput(BaseModel):
    # Header Metadata
    month_year: str = Field(..., min_length=1, description="e.g., 'October 2026'")
    child_name: str = Field(..., min_length=1, description="Child's first name or alias")
    child_age_stage: str = Field(
        ..., min_length=1, description="e.g., '17 months / toddler' or '4 years / preschooler'"
    )
    foster_home_parents: str = ""
    support_worker: str = ""
    case_worker: str = ""

    # Narrative Notes (1. Routines)
    hygiene: str = ""
    toileting: str = ""
    eating_nutrition: str = ""
    sleeping: str = ""

    # Narrative Notes (2. Developmental)
    fine_gross_motor: str = ""
    movement: str = ""
    communication: str = ""
    problem_solving: str = ""
    personal_social: str = ""

    # Narrative Notes (3–8)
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


class NarrativeSectionsOutput(BaseModel):
    """Structured JSON schema returned by Gemini (narrative sections only)."""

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


class GeneratedReportOutput(BaseModel):
    """Complete generated report payload used for preview editing and .docx export."""

    # Header Metadata
    month_year: str
    child_name: str
    child_age_stage: str
    foster_home_parents: str = ""
    support_worker: str = ""
    case_worker: str = ""

    # Narrative Sections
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

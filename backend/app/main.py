"""FastAPI entrypoint for FosterReport AI."""

from __future__ import annotations

import os
import re

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.docx_service import TEMPLATE_PATH, render_report_docx
from app.llm_service import LLMServiceError, generate_monthly_report
from app.schemas import GeneratedReportOutput, ReportInput

load_dotenv()

app = FastAPI(
    title="FosterReport AI API",
    description="Transforms brief caregiver notes into formatted ENVIROS Foster Parent Monthly Reports.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _safe_filename(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", value.strip())
    return cleaned.strip("_") or "Report"


@app.get("/api/health")
def health_check() -> dict:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    return {
        "status": "ok",
        "gemini_configured": bool(api_key and api_key != "your_key_here"),
        "gemini_model": model,
        "template_exists": TEMPLATE_PATH.exists(),
    }


@app.post("/api/generate", response_model=GeneratedReportOutput)
def generate_report(payload: ReportInput) -> GeneratedReportOutput:
    try:
        return generate_monthly_report(payload)
    except LLMServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@app.post("/api/export-docx")
def export_docx(report: GeneratedReportOutput) -> StreamingResponse:
    try:
        docx_stream = render_report_docx(report)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to build .docx file: {exc}") from exc

    child = _safe_filename(report.child_name)
    month = _safe_filename(report.month_year)
    filename = f"ENVIROS_Monthly_Report_{child}_{month}.docx"

    return StreamingResponse(
        docx_stream,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

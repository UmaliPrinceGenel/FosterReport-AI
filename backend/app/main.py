"""FastAPI entrypoint for FosterReport AI.

/api/generate enforces a strict zero-PII GenerateRequest (extra="forbid").
/api/export-docx merges local personal metadata into the Word template with no AI calls.
"""

from __future__ import annotations

import logging
import os
import re

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.docx_service import render_report_docx, resolve_template_path
from app.llm_service import LLMServiceError, generate_monthly_narratives, get_configured_models
from app.schemas import ExportDocxRequest, GenerateRequest, GenerateResponse

load_dotenv()

logger = logging.getLogger("fosterreport")

app = FastAPI(
    title="FosterReport AI API",
    description="Zero-PII narrative expansion + local ENVIROS .docx report generation.",
    version="0.2.0",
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
    expose_headers=["X-Gemini-Calls"],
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
        "template_exists": resolve_template_path() is not None,
        "zero_pii_generate": True,
    }


@app.get("/api/models")
def list_models() -> dict:
    """Return safe non-secret primary/fallback model metadata from .env."""
    return get_configured_models()


@app.post("/api/generate", response_model=GenerateResponse)
def generate_report(payload: GenerateRequest, response: Response) -> GenerateResponse:
    """Expand strictly anonymized notes into prose using `[CHILD_NAME]` tokens."""
    logger.info("POST /api/generate accepted zero-PII payload (stage=%s)", payload.child_age_stage)
    try:
        result, total_calls = generate_monthly_narratives(payload, return_call_count=True)
        response.headers["X-Gemini-Calls"] = str(total_calls)
        return result
    except LLMServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
            headers={"X-Gemini-Calls": str(exc.total_calls)},
        ) from exc


@app.post("/api/export-docx")
def export_docx(report: ExportDocxRequest) -> StreamingResponse:
    """Populate the ENVIROS Word template locally (never calls Gemini)."""
    try:
        docx_stream = render_report_docx(report)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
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

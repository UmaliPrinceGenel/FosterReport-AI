# FosterReport AI

**FosterReport AI** is a lightweight full-stack MVP web application that transforms brief, informal caregiver notes into a complete, formatted **ENVIROS Foster Parent Monthly Report** exported as a `.docx` Word document.

> **Privacy Disclaimer:** This repository is intended as a public portfolio project. All default profiles, sample notes, placeholder names, addresses, phone numbers, and automated test fixtures use **synthetic placeholder data only**. No real personal information, client records, or PDFs are included or should be committed.

## Overview & Features

- **Saved Home Profiles (`localStorage`)**: Store and switch between recurring foster home metadata (foster parents, support worker, case worker, signature names, and default respite providers) locally in the browser with no database required.
- **Structured Multi-Section Input Form**: Clean collapsible groups covering Header Metadata, Daily Routines, Developmental Progress, Behaviors, Strengths & Achievements, Concerns, School/Daycare, Community Involvement, Indigenous & Cultural Connections, plus dynamic row builders for **Appointments** and **Respite / Relief Care**.
- **Strengths-Based AI Drafting (`google-genai`)**: Uses the official `google-genai` SDK with Pydantic structured JSON outputs (`response_mime_type="application/json"` + `response_schema`) calibrated to the child's age/stage, with strict anti-hallucination guardrails.
- **Editable Preview & Copy Tools**: Review and tweak every generated paragraph in-place, copy individual sections with one click, and confirm exact-copy fields before exporting.
- **Cross-Report Style Rotation & Uniqueness Check**: Rotates 6 writing style presets, shuffles per-section opener strategies, and passes only allowlisted generic stock phrases to avoid (`fosterreport_diversity_history`), plus displays a local 4-gram wording overlap badge and **Regenerate Different Wording** button without ever storing or sending prior report text or PII.
- **Formatted `.docx` Export**: Populates `backend/templates/enviros_template.docx` via `docxtpl` in memory (`BytesIO`) and streams the finished Word document directly to the browser.

## Architecture Summary

```text
├── frontend/                     # React + Vite + Tailwind CSS + lucide-react
│   ├── src/components/
│   │   ├── ProfileBar.jsx        # Saved/switchable localStorage home profiles
│   │   ├── ReportForm.jsx        # Collapsible notes form + dynamic row builders
│   │   └── ReportPreview.jsx     # Editable side-by-side preview + Copy / Download
│   ├── src/data/sampleNotes.js   # Synthetic placeholder notes ("Load Sample Data")
│   ├── src/App.jsx
│   └── vite.config.js            # Proxies /api requests to http://localhost:8000
└── backend/                      # Python + FastAPI + Pydantic + Uvicorn
    ├── app/
    │   ├── main.py               # /api/health, /api/generate, /api/export-docx
    │   ├── schemas.py            # Pydantic request/response & structured AI schemas
    │   ├── prompts.py            # Master system prompt & dynamic user prompt builder
    │   ├── llm_service.py        # Official google-genai client & error handling
    │   └── docx_service.py       # docxtpl renderer returning BytesIO stream
    ├── scripts/
    │   └── create_template.py    # Programmatically builds enviros_template.docx
    ├── templates/
    │   └── enviros_template.docx # Generated Jinja2 Word template
    ├── .env.example
    └── requirements.txt
```

### Privacy-by-Design (Zero-PII AI Calls)
No personal information (names, addresses, phone numbers, dates, appointments, family visits, or respite contacts) is ever sent to the Gemini API:
1. **Client-Side Masking (`frontend/src/utils/privacyMask.js`)**: Before calling `POST /api/generate`, `maskPersonalInfo()` replaces the child's name/first name with `[CHILD_NAME]` and any typed caregiver/worker names with `[CAREGIVER]` / `[WORKER]`, while `maskDates()` replaces explicit dates (e.g., `November 14, 2026`, `11-14-2026`, `Nov 14`) with `[DATE_1]`, `[DATE_2]`, etc.
2. **Strict Zero-PII Backend Schema (`GenerateRequest`)**: `POST /api/generate` uses `ConfigDict(extra="forbid")` and accepts **only** `child_age_stage`, `pronouns` (`he/him`, `she/her`, `they/them`), and the 15 anonymized note fields. Passing `child_name`, `month_year`, `appointments`, etc. is rejected with HTTP 422.
3. **Token-Only Prompting**: Gemini is instructed to refer to the child exclusively using `[CHILD_NAME]` (never Jinja2 `{{ }}` braces) and to never invent names, dates, clinics, addresses, or phone numbers.
4. **Local Merge & `.docx` Export (`ExportDocxRequest`)**: Right after `/api/generate` returns, the browser locally restores `[CHILD_NAME]` via `restoreChildName()`, formats empty `family_visits` as `NO VISITS FOR THE MONTH OF <MONTH>`, and merges all header metadata, annual dates, appointments, respite entries, and signature fields directly into `POST /api/export-docx` (which never calls Gemini).

### Exact-Copy & Anti-Hallucination Safeguards
- AI only generates the 15 narrative sections (`NarrativeSectionsOutput`).
- Structured fields (`annual_medical_date`, `annual_dental_date`, `annual_optical_date`, `appointments`, `family_visits`, `respite_relief`) pass through deterministically in Python so dates, phone numbers, addresses, and outcomes are never altered.
- Empty or `"none"` `concerns` return `NONE`.
- Empty or `"none"` `family_visits` return `NO VISITS FOR THE MONTH OF [MONTH]`.

## Local Setup

### Prerequisites
- Python 3.11+ (3.12 recommended)
- Node.js 20+ and npm
- A Google Gemini API key

### 1. Backend Setup (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Copy .env.example to .env and add your GEMINI_API_KEY
Copy-Item .env.example .env

# (Optional) Regenerate the sanitized template from local `backend/templates/template enviros.docx`
python scripts/sanitize_template.py

# Start the API server on http://localhost:8000
uvicorn app.main:app --reload --port 8000
```

On macOS/Linux, activate the virtual environment with `source .venv/bin/activate` and copy the env file with `cp .env.example .env`.

### 2. Frontend Setup (Vite + React)

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173`. Vite automatically proxies `/api/*` requests to `http://localhost:8000`.

### 3. Quick Demo Flow
1. Click **Load Sample Data** to populate a synthetic toddler monthly report.
2. Click **Generate Monthly Report** (requires a valid `GEMINI_API_KEY` in `backend/.env`).
3. Review or edit any section in the right-hand preview pane.
4. Click **Download .docx** to export the formatted Word document.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns API status, Gemini config state, and template presence |
| `POST` | `/api/generate` | Zero-PII endpoint (`GenerateRequest`, `extra="forbid"`) returning `NarrativeSectionsOutput` with `[CHILD_NAME]` tokens |
| `POST` | `/api/export-docx` | Local-only Word export (`ExportDocxRequest`) — never calls Gemini |

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ClipboardCheck,
  Columns2,
  Download,
  Eye,
  FileEdit,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import ProfileBar from "./components/ProfileBar";
import FormSidebar from "./components/FormSidebar";
import ReportForm from "./components/ReportForm";
import ReportPreview from "./components/ReportPreview";
import {
  INITIAL_FORM_DATA,
  SAMPLE_PROFILES,
  SAMPLE_TODDLER_REPORT,
} from "./data/sampleNotes";
import { NARRATIVE_FIELD_KEYS } from "./data/reportQuestions";
import { SECTION_ID_TO_TAB } from "./data/formTabs";
import {
  maskDates,
  maskPersonalInfo,
  restoreChildName,
} from "./utils/privacyMask";
import {
  computeOverlapScore,
  extractGenericFingerprint,
  getDiversityPayload,
} from "./utils/styleDiversity";

const PROFILES_STORAGE_KEY = "fosterreport_ai_profiles_v1";

function loadSavedProfiles() {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return SAMPLE_PROFILES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SAMPLE_PROFILES;
  } catch {
    return SAMPLE_PROFILES;
  }
}

export default function App() {
  const [profiles, setProfiles] = useState(loadSavedProfiles);
  const [activeProfileId, setActiveProfileId] = useState("");
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [generatedReport, setGeneratedReport] = useState(null);
  const [lastReportSnapshot, setLastReportSnapshot] = useState(null);
  const [overlapInfo, setOverlapInfo] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorBanner, setErrorBanner] = useState("");
  const [validationErrors, setValidationErrors] = useState({});
  const [viewMode, setViewMode] = useState("edit"); // "edit" | "split" | "preview"
  const [activeTab, setActiveTab] = useState("setup");
  const [backendStatus, setBackendStatus] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore storage quota errors
    }
  }, [profiles]);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setBackendStatus(data);
      })
      .catch(() => {
        if (active) setBackendStatus(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleFieldChange = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (validationErrors[key]) {
      setValidationErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSelectProfile = (profileId) => {
    setActiveProfileId(profileId);
    const chosen = profiles.find((p) => p.id === profileId);
    if (!chosen) return;
    setFormData((prev) => ({
      ...prev,
      foster_home_parents: chosen.foster_home_parents || "",
      support_worker: chosen.support_worker || "",
      case_worker: chosen.case_worker || "",
      foster_parents_signature_names: chosen.foster_parents_signature_names || "",
      respite_relief:
        Array.isArray(chosen.default_respite) && chosen.default_respite.length > 0
          ? chosen.default_respite.map((r) => ({ ...r }))
          : prev.respite_relief,
    }));
  };

  const handleSaveProfile = (label) => {
    const newProfile = {
      id: `profile-${Date.now()}`,
      label,
      foster_home_parents: formData.foster_home_parents,
      support_worker: formData.support_worker,
      case_worker: formData.case_worker,
      foster_parents_signature_names: formData.foster_parents_signature_names,
      default_respite: formData.respite_relief.map((r) => ({ ...r })),
    };
    setProfiles((prev) => [...prev, newProfile]);
    setActiveProfileId(newProfile.id);
  };

  const handleDeleteProfile = (profileId) => {
    setProfiles((prev) => prev.filter((p) => p.id !== profileId));
    if (activeProfileId === profileId) setActiveProfileId("");
  };

  const handleLoadSample = () => {
    setFormData({
      ...INITIAL_FORM_DATA,
      ...SAMPLE_TODDLER_REPORT,
      preferred_name: SAMPLE_TODDLER_REPORT.preferred_name || "",
      appointments: SAMPLE_TODDLER_REPORT.appointments.map((a) => ({ ...a })),
      family_visits: Array.isArray(SAMPLE_TODDLER_REPORT.family_visits)
        ? SAMPLE_TODDLER_REPORT.family_visits.map((v) => ({ ...v }))
        : [],
      respite_relief: SAMPLE_TODDLER_REPORT.respite_relief.map((r) => ({ ...r })),
    });
    setValidationErrors({});
    setErrorBanner("");
  };

  const handleReset = () => {
    setFormData(INITIAL_FORM_DATA);
    setGeneratedReport(null);
    setValidationErrors({});
    setErrorBanner("");
    setActiveProfileId("");
    setActiveTab("setup");
  };

  const validate = () => {
    const errors = {};
    if (!formData.month_year.trim()) errors.month_year = "Month / Year is required.";
    if (!formData.child_name.trim()) errors.child_name = "Child's name is required.";
    if (!formData.child_age_stage.trim()) {
      errors.child_age_stage = "Age / developmental stage is required.";
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleGenerate = async (options = {}) => {
    const excludeStyleId =
      typeof options.excludeStyleId === "string" ? options.excludeStyleId : "";
    setErrorBanner("");
    if (!validate()) {
      setErrorBanner("Please fill in the required Setup & Header fields highlighted below.");
      setActiveTab("setup");
      if (viewMode === "preview") setViewMode("edit");
      return;
    }

    setIsGenerating(true);
    if (viewMode === "edit") {
      setViewMode(window.innerWidth >= 1024 ? "split" : "preview");
    }

    try {
      // Strictly strip all PII before calling /api/generate
      const maskConfig = {
        childName: formData.child_name,
        preferredName: formData.preferred_name,
        caregiverNames: [formData.foster_home_parents, formData.foster_parents_signature_names],
        workerNames: [formData.support_worker, formData.case_worker],
      };

      const diversityControls = getDiversityPayload(excludeStyleId);
      const zeroPiiPayload = {
        child_age_stage: formData.child_age_stage.trim(),
        pronouns: formData.pronouns || "they/them",
        ...diversityControls,
      };
      const dateMap = {};
      for (const key of NARRATIVE_FIELD_KEYS) {
        const nameMasked = maskPersonalInfo(formData[key] || "", maskConfig);
        const { maskedText } = maskDates(nameMasked, dateMap);
        zeroPiiPayload[key] = maskedText;
      }

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(zeroPiiPayload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || `Server error (${response.status}).`);
      }

      // Record strictly allowlisted generic stock phrase fingerprint locally
      const rawNarratives = {};
      for (const key of NARRATIVE_FIELD_KEYS) {
        rawNarratives[key] = data[key] || "";
      }
      extractGenericFingerprint(rawNarratives, data.style_id || "");

      // Compute local 4-gram wording overlap vs. previous generated report in this session
      if (lastReportSnapshot) {
        const overlap = computeOverlapScore(rawNarratives, lastReportSnapshot, [
          formData.child_name,
          formData.preferred_name,
        ]);
        setOverlapInfo(overlap);
      } else {
        setOverlapInfo(null);
      }
      setLastReportSnapshot(rawNarratives);

      // Restore narrative first/preferred name, generic caregiver/worker refs, and [DATE_n] tokens locally
      const restoredNarratives = {};
      const extraReplacements = {
        preferredName: formData.preferred_name,
        caregiver: formData.foster_home_parents.trim() || "foster caregiver",
        worker: formData.support_worker.trim() || "support worker",
        dateMap,
      };
      for (const key of NARRATIVE_FIELD_KEYS) {
        restoredNarratives[key] = restoreChildName(
          rawNarratives[key],
          formData.child_name,
          extraReplacements
        );
      }

      // Merge locally with personal metadata & exact-copy structured fields
      setGeneratedReport({
        month_year: formData.month_year.trim(),
        child_name: formData.child_name.trim(),
        child_age_stage: formData.child_age_stage.trim(),
        foster_home_parents: formData.foster_home_parents.trim(),
        support_worker: formData.support_worker.trim(),
        case_worker: formData.case_worker.trim(),
        ...restoredNarratives,
        style_id: data.style_id || "",
        style_label: data.style_label || "",
        annual_medical_date: formData.annual_medical_date.trim(),
        annual_dental_date: formData.annual_dental_date.trim(),
        annual_optical_date: formData.annual_optical_date.trim(),
        appointments: formData.appointments,
        family_visits: Array.isArray(formData.family_visits) ? formData.family_visits : [],
        respite_relief: formData.respite_relief,
        report_date: formData.report_date.trim() || formData.month_year.trim(),
        foster_parents_signature_names: formData.foster_parents_signature_names.trim(),
      });
    } catch (err) {
      setErrorBanner(
        err.message ||
          "Could not reach the backend API. Make sure FastAPI is running on http://localhost:8000."
      );
      if (window.innerWidth < 1024) setViewMode("edit");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdatePreviewField = (key, value) => {
    setGeneratedReport((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleJumpToSection = (sectionId) => {
    const targetTab = SECTION_ID_TO_TAB[sectionId] || "setup";
    setActiveTab(targetTab);
    if (viewMode === "preview") {
      setViewMode(window.innerWidth >= 1024 ? "split" : "edit");
    }
  };

  const handleDownloadDocx = async () => {
    if (!generatedReport) return;
    setErrorBanner("");
    setIsExporting(true);
    try {
      const response = await fetch("/api/export-docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(generatedReport),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || `Export failed (${response.status}).`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeChild = (generatedReport.child_name || "Child").replace(/[^A-Za-z0-9_-]+/g, "_");
      const safeMonth = (generatedReport.month_year || "Month").replace(/[^A-Za-z0-9_-]+/g, "_");
      a.href = url;
      a.download = `ENVIROS_Monthly_Report_${safeChild}_${safeMonth}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setErrorBanner(err.message || "Failed to export .docx file.");
    } finally {
      setIsExporting(false);
    }
  };

  const showFormArea = viewMode === "edit" || viewMode === "split";
  const showPreviewArea = viewMode === "split" || viewMode === "preview";

  const statusDotTitle = backendStatus
    ? backendStatus.gemini_configured
      ? `API Ready (${backendStatus.gemini_model})`
      : "Set GEMINI_API_KEY in backend/.env"
    : "Local synthetic-data mode";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800 lg:h-screen lg:overflow-hidden">
      {/* Slim Top Header Bar (~56px) */}
      <header className="z-30 shrink-0 border-b border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 lg:h-14 lg:flex-nowrap lg:px-4 lg:py-0">
          {/* Left: Title + Compact Profiles Popover */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="whitespace-nowrap text-sm font-bold leading-none text-slate-900">
                FosterReport AI
              </h1>
              <span
                title={statusDotTitle}
                className={`h-2 w-2 shrink-0 rounded-full ${
                  backendStatus?.gemini_configured
                    ? "bg-emerald-500"
                    : backendStatus
                      ? "bg-amber-400"
                      : "bg-slate-300"
                }`}
              />
            </div>

            <div className="pl-1">
              <ProfileBar
                profiles={profiles}
                activeProfileId={activeProfileId}
                onSelectProfile={handleSelectProfile}
                onSaveProfile={handleSaveProfile}
                onDeleteProfile={handleDeleteProfile}
              />
            </div>
          </div>

          {/* Center: Segmented Mode Toggle */}
          <div
            role="tablist"
            aria-label="Workspace layout mode"
            className="order-3 flex w-full items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 sm:w-auto lg:order-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "edit"}
              onClick={() => setViewMode("edit")}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 sm:flex-initial ${
                viewMode === "edit"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileEdit className="h-3.5 w-3.5" />
              Edit Form
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "split"}
              onClick={() => setViewMode("split")}
              className={`hidden items-center justify-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 lg:inline-flex ${
                viewMode === "split"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Split View
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "preview"}
              onClick={() => setViewMode("preview")}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 sm:flex-initial ${
                viewMode === "preview"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview Report
            </button>
          </div>

          {/* Right: Action Buttons */}
          <div className="order-2 flex items-center gap-1.5 lg:order-3">
            <button
              type="button"
              onClick={handleLoadSample}
              title="Load synthetic sample report"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" />
              <span className="hidden xl:inline">Load Sample</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Clear form"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Clear</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={isGenerating}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span className="hidden sm:inline">Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate Report</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={!generatedReport || isExporting}
              title={
                generatedReport
                  ? "Download ENVIROS .docx report"
                  : "Generate a report first to download .docx"
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Download .docx</span>
            </button>
          </div>
        </div>
      </header>

      {/* Compact Dismissible Error Banner */}
      {errorBanner && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <p>{errorBanner}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner("")}
            aria-label="Dismiss error"
            className="rounded-md p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Full-Viewport Body */}
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {showFormArea && (
          <>
            <FormSidebar
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              formData={formData}
              validationErrors={validationErrors}
            />

            <section
              aria-label="Report form workspace"
              className={`flex min-h-0 min-w-0 flex-1 flex-col lg:overflow-hidden ${
                viewMode === "split" ? "lg:flex-[1.08]" : ""
              }`}
            >
              <ReportForm
                formData={formData}
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                viewMode={viewMode}
                onChangeField={handleFieldChange}
                onChangeAppointments={(rows) => handleFieldChange("appointments", rows)}
                onChangeFamilyVisits={(rows) => handleFieldChange("family_visits", rows)}
                onChangeRespite={(rows) => handleFieldChange("respite_relief", rows)}
                onGenerate={() => handleGenerate()}
                validationErrors={validationErrors}
              />
            </section>
          </>
        )}

        {showPreviewArea && (
          <section
            aria-label="Report preview workspace"
            className={`min-h-0 min-w-0 flex-1 lg:overflow-hidden ${
              viewMode === "split"
                ? "hidden border-t border-slate-200 lg:block lg:flex-[0.92] lg:border-l lg:border-t-0"
                : "block"
            }`}
          >
            <ReportPreview
              report={generatedReport}
              onUpdateField={handleUpdatePreviewField}
              onDownloadDocx={handleDownloadDocx}
              onRegenerateDifferent={() =>
                handleGenerate({ excludeStyleId: generatedReport?.style_id || "" })
              }
              onJumpToSection={handleJumpToSection}
              onLoadSample={handleLoadSample}
              overlapInfo={overlapInfo}
              isExporting={isExporting}
              isGenerating={isGenerating}
            />
          </section>
        )}
      </main>
    </div>
  );
}

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ClipboardCheck, ShieldCheck } from "lucide-react";
import ProfileBar from "./components/ProfileBar";
import ReportForm from "./components/ReportForm";
import ReportPreview from "./components/ReportPreview";
import {
  INITIAL_FORM_DATA,
  SAMPLE_PROFILES,
  SAMPLE_TODDLER_REPORT,
} from "./data/sampleNotes";
import { NARRATIVE_FIELD_KEYS } from "./data/reportQuestions";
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
  const [mobileView, setMobileView] = useState("form");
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
      ...SAMPLE_TODDLER_REPORT,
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
      setErrorBanner("Please fill in the required header fields highlighted below.");
      return;
    }

    setIsGenerating(true);
    setMobileView("preview");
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
      setMobileView("form");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdatePreviewField = (key, value) => {
    setGeneratedReport((prev) => (prev ? { ...prev, [key]: value } : prev));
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900">
                FosterReport AI
              </h1>
              <p className="text-[11px] text-slate-500">
                ENVIROS Foster Parent Monthly Report Generator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {backendStatus ? (
              <span
                className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
                  backendStatus.gemini_configured
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {backendStatus.gemini_configured
                  ? `API Ready (${backendStatus.gemini_model})`
                  : "Set GEMINI_API_KEY in backend/.env"}
              </span>
            ) : (
              <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5" />
                Synthetic Data Only
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 space-y-4">
        {/* Saved Profiles */}
        <ProfileBar
          profiles={profiles}
          activeProfileId={activeProfileId}
          onSelectProfile={handleSelectProfile}
          onSaveProfile={handleSaveProfile}
          onDeleteProfile={handleDeleteProfile}
        />

        {/* Error Banner */}
        {errorBanner && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p>{errorBanner}</p>
          </div>
        )}

        {/* Mobile View Toggle */}
        <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm lg:hidden">
          <button
            type="button"
            onClick={() => setMobileView("form")}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
              mobileView === "form"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Input Notes
          </button>
          <button
            type="button"
            onClick={() => setMobileView("preview")}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
              mobileView === "preview"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Preview &amp; Export
          </button>
        </div>

        {/* Two-column Workspace */}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <div className={mobileView === "form" ? "block" : "hidden lg:block"}>
            <ReportForm
              formData={formData}
              onChangeField={handleFieldChange}
              onChangeAppointments={(rows) => handleFieldChange("appointments", rows)}
              onChangeFamilyVisits={(rows) => handleFieldChange("family_visits", rows)}
              onChangeRespite={(rows) => handleFieldChange("respite_relief", rows)}
              onGenerate={handleGenerate}
              onLoadSample={handleLoadSample}
              onReset={handleReset}
              isGenerating={isGenerating}
              validationErrors={validationErrors}
            />
          </div>

          <div className={mobileView === "preview" ? "block" : "hidden lg:block"}>
            <ReportPreview
              report={generatedReport}
              onUpdateField={handleUpdatePreviewField}
              onDownloadDocx={handleDownloadDocx}
              onRegenerateDifferent={() =>
                handleGenerate({ excludeStyleId: generatedReport?.style_id || "" })
              }
              overlapInfo={overlapInfo}
              isExporting={isExporting}
              isGenerating={isGenerating}
            />
          </div>
        </div>
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-4">
        <div className="mx-auto max-w-7xl px-4 text-center text-xs text-slate-500 sm:px-6">
          Privacy Notice: Demo profiles and sample notes use{" "}
          <span className="font-medium text-slate-700">synthetic placeholder data only</span>.
          Profiles are stored locally in your browser via <code>localStorage</code>.
        </div>
      </footer>
    </div>
  );
}

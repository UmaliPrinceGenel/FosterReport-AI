import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";
import { ALL_PREVIEW_NARRATIVE_FIELDS } from "../data/sampleNotes";

export default function ReportPreview({
  report,
  onUpdateField,
  onDownloadDocx,
  isExporting,
  isGenerating,
}) {
  const [copiedKey, setCopiedKey] = useState(null);

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text || "");
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Fallback ignored silently if clipboard is blocked
    }
  };

  if (isGenerating) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <h2 className="mt-4 text-sm font-semibold text-slate-800">
          Drafting Your Monthly Report
        </h2>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
          Expanding your caregiver notes into warm, strengths-based paragraphs calibrated to the
          child&apos;s age and developmental stage...
        </p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <FileText className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-sm font-semibold text-slate-700">
          Generated Report Preview
        </h2>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
          Fill in your brief notes on the left (or click{" "}
          <span className="font-semibold text-teal-700">Load Sample Data</span>), then click{" "}
          <span className="font-semibold text-teal-700">Generate Monthly Report</span> to review,
          edit, and export as a formatted <code>.docx</code> file.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sticky Preview Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-800">
              {report.child_name} — {report.month_year}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Edit any section below before downloading your formatted Word document.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadDocx}
          disabled={isExporting}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Exporting...
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              Download .docx
            </>
          )}
        </button>
      </div>

      {/* Metadata Summary */}
      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm sm:grid-cols-2">
        <div>
          <span className="font-semibold text-slate-500">Age / Stage:</span>{" "}
          <span className="text-slate-800">{report.child_age_stage || "—"}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-500">Foster Home:</span>{" "}
          <span className="text-slate-800">{report.foster_home_parents || "—"}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-500">Support Worker:</span>{" "}
          <span className="text-slate-800">{report.support_worker || "—"}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-500">Case Worker:</span>{" "}
          <span className="text-slate-800">{report.case_worker || "—"}</span>
        </div>
      </div>

      {/* Editable Narrative Sections */}
      <div className="space-y-3">
        {ALL_PREVIEW_NARRATIVE_FIELDS.map((field) => {
          const isCopied = copiedKey === field.key;
          return (
            <div
              key={field.key}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {field.groupTitle}
                  </p>
                  <label
                    htmlFor={`preview-${field.key}`}
                    className="text-xs font-semibold text-teal-900"
                  >
                    {field.label}
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(field.key, report[field.key])}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Section
                    </>
                  )}
                </button>
              </div>

              <textarea
                id={`preview-${field.key}`}
                rows={field.key === "concerns" ? 2 : 5}
                value={report[field.key] || ""}
                onChange={(e) => onUpdateField(field.key, e.target.value)}
                className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm leading-relaxed text-slate-800 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          );
        })}
      </div>

      {/* Exact-Copy Structured Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Structured &amp; Exact-Copy Sections
          </h3>
          <button
            type="button"
            onClick={() => handleCopy("family_visits", report.family_visits)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            {copiedKey === "family_visits" ? (
              <>
                <Check className="h-3 w-3 text-emerald-600" />
                Copied Visits
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy Family Visits
              </>
            )}
          </button>
        </div>

        <div className="grid gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-2.5">
            <span className="block font-semibold text-slate-500">Annual Medical</span>
            <span className="text-slate-800">{report.annual_medical_date || "N/A"}</span>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5">
            <span className="block font-semibold text-slate-500">Annual Dental</span>
            <span className="text-slate-800">{report.annual_dental_date || "N/A"}</span>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5">
            <span className="block font-semibold text-slate-500">Annual Optical</span>
            <span className="text-slate-800">{report.annual_optical_date || "N/A"}</span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Family Visits
          </label>
          <textarea
            rows={2}
            value={report.family_visits || ""}
            onChange={(e) => onUpdateField("family_visits", e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
        </div>

        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-700">Appointments included in .docx:</span>{" "}
          {report.appointments?.length || 0} &nbsp;•&nbsp;{" "}
          <span className="font-semibold text-slate-700">Respite entries:</span>{" "}
          {report.respite_relief?.length || 0}
        </div>
      </div>
    </div>
  );
}

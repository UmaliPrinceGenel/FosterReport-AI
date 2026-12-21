import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  HEADER_METADATA_FIELDS,
  REPORT_SECTIONS,
  REPORT_TITLE_DIVIDER,
} from "../data/reportQuestions";

export default function ReportPreview({
  report,
  onUpdateField,
  onDownloadDocx,
  onRegenerateDifferent,
  overlapInfo,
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
      // Ignore clipboard permission errors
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
          Expanding your masked notes with zero PII sent to AI, then restoring names and dates
          locally...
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
          edit, and export directly into the exact ENVIROS <code>.docx</code> template.
        </p>
      </div>
    );
  }

  const CopyBtn = ({ itemKey, value, label = "Copy Section" }) => {
    const isCopied = copiedKey === itemKey;
    return (
      <button
        type="button"
        onClick={() => handleCopy(itemKey, value)}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
      >
        {isCopied ? (
          <>
            <Check className="h-3 w-3 text-emerald-600" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" />
            {label}
          </>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Sticky Preview Header */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-800">
                {report.child_name} — {report.month_year}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Matches exact ENVIROS template order. Edit any section before downloading.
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

        {/* Style & Cross-Report Uniqueness Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {report.style_label && (
              <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200/70">
                Style: {report.style_label}
              </span>
            )}

            {overlapInfo && (
              <span
                title={
                  overlapInfo.overlappingPhrases?.length > 0
                    ? `Repeated stock phrases: ${overlapInfo.overlappingPhrases.join(", ")}`
                    : "4-gram wording overlap vs. previous generated report in this session"
                }
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                  overlapInfo.percentage <= 15
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200/70"
                    : overlapInfo.percentage <= 29
                      ? "bg-amber-50 text-amber-800 ring-amber-200/70"
                      : "bg-rose-50 text-rose-700 ring-rose-200/70"
                }`}
              >
                Wording overlap vs. last report: {overlapInfo.percentage}%
              </span>
            )}
          </div>

          {onRegenerateDifferent && (
            <button
              type="button"
              onClick={onRegenerateDifferent}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className="h-3 w-3" />
              Regenerate Different Wording
            </button>
          )}
        </div>
      </div>

      {/* Header Metadata Summary */}
      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm sm:grid-cols-2">
        {HEADER_METADATA_FIELDS.map((field) => (
          <div key={field.key} className={field.span === 2 ? "sm:col-span-2" : ""}>
            <span className="font-semibold text-slate-500">{field.label}</span>{" "}
            <span className="text-slate-800">{report[field.key] || "—"}</span>
          </div>
        ))}
      </div>

      {/* Document Divider */}
      <div className="flex items-center gap-3 py-0.5" aria-hidden="true">
        <div className="h-px flex-1 bg-slate-300" />
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
          {REPORT_TITLE_DIVIDER}
        </span>
        <div className="h-px flex-1 bg-slate-300" />
      </div>

      {/* Sections 1–12 rendered verbatim from reportQuestions.js */}
      <div className="space-y-3">
        {REPORT_SECTIONS.map((section) => {
          if (section.kind === "narrative-group") {
            return (
              <div
                key={section.id}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <h3 className="text-xs font-bold text-slate-800">{section.heading}</h3>
                {section.fields.map((field) => (
                  <div key={field.key} className="space-y-1.5 border-t border-slate-100 pt-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <label
                        htmlFor={`preview-${field.key}`}
                        className="text-xs font-semibold text-teal-900"
                      >
                        {field.label}
                      </label>
                      <CopyBtn itemKey={field.key} value={report[field.key]} />
                    </div>
                    <textarea
                      id={`preview-${field.key}`}
                      rows={4}
                      value={report[field.key] || ""}
                      onChange={(e) => onUpdateField(field.key, e.target.value)}
                      className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm leading-relaxed text-slate-800 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                ))}
              </div>
            );
          }

          if (section.kind === "narrative-single") {
            const field = section.fields[0];
            return (
              <div
                key={section.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <label
                      htmlFor={`preview-${field.key}`}
                      className="block text-xs font-bold text-teal-900"
                    >
                      {field.label}
                    </label>
                    {field.helperText && (
                      <p className="mt-0.5 text-[11px] italic text-slate-500">
                        {field.helperText}
                      </p>
                    )}
                  </div>
                  <CopyBtn itemKey={field.key} value={report[field.key]} />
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
          }

          if (section.kind === "appointments") {
            return (
              <div
                key={section.id}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <h3 className="text-xs font-bold text-slate-800">{section.heading}</h3>
                <div className="grid gap-2 text-xs sm:grid-cols-3">
                  {section.annualFields.map((af) => (
                    <div key={af.key} className="rounded-lg bg-slate-50 p-2.5">
                      <span className="block text-[10px] font-semibold text-slate-500">
                        {af.label}
                      </span>
                      <span className="text-slate-800">{report[af.key] || "—"}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  <p className="text-xs font-semibold text-slate-700">{section.subheading}</p>
                  <p className="text-[11px] text-slate-500">{section.subheadingHelper}</p>
                  <p className="text-xs text-slate-700">
                    Entries to populate:{" "}
                    <span className="font-semibold">{report.appointments?.length || 0}</span>{" "}
                    <span className="text-slate-400">
                      (5 pre-built slots; extras append automatically)
                    </span>
                  </p>
                </div>
              </div>
            );
          }

          if (section.kind === "family-visits") {
            const rawEntries = Array.isArray(report.family_visits) ? report.family_visits : [];
            const entries = rawEntries.filter(
              (v) =>
                v &&
                (v.date?.trim() ||
                  v.visit_with?.trim() ||
                  v.location?.trim() ||
                  v.behaviors_upon_return?.trim())
            );
            const monthUpper =
              (report.month_year || "").trim().match(/^([A-Za-z]+)/)?.[1]?.toUpperCase() ||
              "THIS MONTH";
            const summaryLine =
              entries.length > 0
                ? `${entries.length} ${entries.length === 1 ? "VISIT" : "VISITS"} FOR THE MONTH OF ${monthUpper}`
                : `NO VISITS FOR THE MONTH OF ${monthUpper}`;
            return (
              <div
                key={section.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <h3 className="text-xs font-bold text-slate-800">{section.heading}</h3>
                {entries.length === 0 ? (
                  <p className="text-xs font-semibold italic text-slate-700">
                    Date: {summaryLine}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs italic underline text-slate-800">{summaryLine}</p>
                    {entries.map((v, idx) => (
                      <div
                        key={idx}
                        className="space-y-0.5 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700"
                      >
                        <p>
                          <span className="font-bold italic text-slate-800">Date:</span>{" "}
                          {v.date || ""}
                        </p>
                        <p>
                          <span className="font-bold italic text-slate-800">Visit with who:</span>{" "}
                          {v.visit_with || ""}
                        </p>
                        <p>
                          <span className="font-bold italic text-slate-800">Location:</span>{" "}
                          {v.location || ""}
                        </p>
                        <p>
                          <span className="font-bold italic text-slate-800">
                            Behaviors upon return:
                          </span>{" "}
                          {v.behaviors_upon_return || ""}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          if (section.kind === "respite") {
            const count = report.respite_relief?.length || 0;
            return (
              <div
                key={section.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <h3 className="text-xs font-bold text-slate-800">{section.heading}</h3>
                {count === 0 ? (
                  <p className="text-xs text-slate-500">Outputs: NONE</p>
                ) : (
                  <div className="space-y-2">
                    {report.respite_relief.map((r, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700"
                      >
                        <p className="font-semibold text-slate-800">
                          {(r.date || "").toUpperCase() || `Entry #${idx + 1}`}
                        </p>
                        {r.schedule_details && <p>{r.schedule_details}</p>}
                        <p className="text-slate-600">
                          ({[r.provider_name, r.phone, r.address].filter(Boolean).join(", ")})
                        </p>
                        {r.behaviors_noted && (
                          <p className="mt-0.5 italic">Behaviors noted: {r.behaviors_noted}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          if (section.kind === "footer") {
            return (
              <div
                key={section.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-slate-500">Date:</span>{" "}
                    <span className="text-slate-800">{report.report_date || report.month_year || "—"}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Foster Parent(s):</span>{" "}
                    <span className="text-slate-800">
                      {report.foster_parents_signature_names || "—"}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">{section.signatureNote}</p>
              </div>
            );
          }

          return null;
        })}
      </div>
    </div>
  );
}

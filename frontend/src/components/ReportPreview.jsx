import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  HEADER_METADATA_FIELDS,
  REPORT_SECTIONS,
  REPORT_TITLE_DIVIDER,
} from "../data/reportQuestions";
import { splitVerbatimLabel } from "../data/formTabs";

function SectionJumpHeading({ title, subtitle, sectionId, onJumpToSection }) {
  return (
    <button
      type="button"
      onClick={() => onJumpToSection && onJumpToSection(sectionId)}
      title="Jump to this section in the form"
      className="group flex min-w-0 items-start gap-2 rounded-lg text-left transition hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
    >
      <div className="min-w-0">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 group-hover:text-teal-800">
          {title}
          {onJumpToSection && (
            <PencilLine className="h-3 w-3 shrink-0 text-slate-300 opacity-0 transition group-hover:text-teal-600 group-hover:opacity-100" />
          )}
        </span>
        {subtitle && (
          <p className="mt-0.5 text-[11px] font-normal italic leading-snug text-slate-500">
            {subtitle}
          </p>
        )}
      </div>
    </button>
  );
}

export default function ReportPreview({
  report,
  onUpdateField,
  onDownloadDocx,
  onRegenerateDifferent,
  onJumpToSection,
  onLoadSample,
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
      <div className="flex h-full min-h-[360px] flex-col items-center justify-center bg-slate-50 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 text-teal-700 shadow-xs">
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
      <div className="slim-scroll flex h-full min-h-[360px] flex-col items-center justify-center overflow-y-auto bg-slate-50 p-6 text-center">
        <div className="w-full max-w-md rounded-2xl border border-dashed border-slate-300 bg-white p-6 shadow-xs">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <FileText className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-sm font-semibold text-slate-800">
            Live Report Preview
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Your generated ENVIROS report will appear here for final editing and{" "}
            <code>.docx</code> export.
          </p>

          <ol className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-left text-xs text-slate-600">
            <li className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[10px] font-bold text-white">
                1
              </span>
              <span>
                Fill in <strong>Setup &amp; Header</strong> and brief notes across the section
                tabs (or load synthetic sample data).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[10px] font-bold text-white">
                2
              </span>
              <span>
                Click <strong>Generate Report</strong> (or press{" "}
                <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[10px] font-semibold">
                  Ctrl+Enter
                </kbd>
                ) — names &amp; dates stay local.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[10px] font-bold text-white">
                3
              </span>
              <span>
                Fine-tune any paragraph here, then click <strong>Download .docx</strong> to
                populate the exact template.
              </span>
            </li>
          </ol>

          <div className="mt-4 flex items-center justify-center gap-2">
            {onLoadSample && (
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Load Sample Data
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero-PII masking active
            </span>
          </div>
        </div>
      </div>
    );
  }

  const CopyBtn = ({ itemKey, value, label = "Copy Section" }) => {
    const isCopied = copiedKey === itemKey;
    return (
      <button
        type="button"
        onClick={() => handleCopy(itemKey, value)}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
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
    <div className="flex h-full min-h-0 flex-col bg-slate-50">
      {/* Pinned Top Preview Header & Diversity Status Strip */}
      <div className="shrink-0 space-y-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-teal-700" />
            <h2 className="truncate text-sm font-semibold text-slate-800">
              {report.child_name} — {report.month_year}
            </h2>
          </div>

          <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={onDownloadDocx}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="h-3 w-3" />
                  Download .docx
                </>
              )}
            </button>
          </div>
        </div>

        {/* Diversity badges */}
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

          <span className="ml-auto hidden text-[10px] text-slate-400 sm:inline">
            Click any section heading to jump to edit it
          </span>
        </div>
      </div>

      {/* Independent Scrollable Preview Body */}
      <div className="slim-scroll flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-4xl space-y-3">
          {/* Header Metadata Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="mb-2 flex items-center justify-between">
              <SectionJumpHeading
                title="Header Metadata"
                sectionId="metadata"
                onJumpToSection={onJumpToSection}
              />
            </div>
            <div className="grid gap-1.5 text-xs sm:grid-cols-2">
              {HEADER_METADATA_FIELDS.map((field) => (
                <div key={field.key} className={field.span === 2 ? "sm:col-span-2" : ""}>
                  <span className="font-semibold text-slate-500">{field.label}</span>{" "}
                  <span className="text-slate-800">{report[field.key] || "—"}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Document Title Pill */}
          <div className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {REPORT_TITLE_DIVIDER}
          </div>

          {/* Sections 1–12 rendered verbatim from reportQuestions.js */}
          {REPORT_SECTIONS.map((section) => {
            if (section.kind === "narrative-group") {
              const parts = splitVerbatimLabel(section.heading);
              return (
                <div
                  key={section.id}
                  className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <SectionJumpHeading
                    title={parts.title}
                    subtitle={parts.detail}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
                  {section.fields.map((field) => (
                    <div
                      key={field.key}
                      className="space-y-1.5 border-t border-slate-100 pt-2.5"
                    >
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
                        className="slim-scroll w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-[13px] leading-relaxed text-slate-800 transition focus:border-teal-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
                      />
                    </div>
                  ))}
                </div>
              );
            }

            if (section.kind === "narrative-single") {
              const field = section.fields[0];
              const parts = splitVerbatimLabel(field.label);
              return (
                <div
                  key={section.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <SectionJumpHeading
                      title={parts.title}
                      subtitle={[parts.detail, field.helperText].filter(Boolean).join(" ")}
                      sectionId={section.id}
                      onJumpToSection={onJumpToSection}
                    />
                    <CopyBtn itemKey={field.key} value={report[field.key]} />
                  </div>
                  <textarea
                    id={`preview-${field.key}`}
                    rows={field.key === "concerns" ? 2 : 4}
                    value={report[field.key] || ""}
                    onChange={(e) => onUpdateField(field.key, e.target.value)}
                    className="slim-scroll w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-[13px] leading-relaxed text-slate-800 transition focus:border-teal-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
                  />
                </div>
              );
            }

            if (section.kind === "appointments") {
              return (
                <div
                  key={section.id}
                  className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <SectionJumpHeading
                    title={section.heading}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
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
                  <div className="space-y-1 border-t border-slate-100 pt-2">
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
              const parts = splitVerbatimLabel(section.heading);
              return (
                <div
                  key={section.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <SectionJumpHeading
                    title={parts.title}
                    subtitle={parts.detail}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
                  {entries.length === 0 ? (
                    <p className="text-xs font-semibold italic text-slate-700">
                      Date: {summaryLine}
                    </p>
                  ) : (
                    <div className="space-y-2">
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
                            <span className="font-bold italic text-slate-800">
                              Visit with who:
                            </span>{" "}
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
              const parts = splitVerbatimLabel(section.heading);
              return (
                <div
                  key={section.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <SectionJumpHeading
                    title={parts.title}
                    subtitle={parts.detail}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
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
                            <p className="mt-0.5 italic">
                              Behaviors noted: {r.behaviors_noted}
                            </p>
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
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs"
                >
                  <SectionJumpHeading
                    title={section.heading}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <span className="font-semibold text-slate-500">Date:</span>{" "}
                      <span className="text-slate-800">
                        {report.report_date || report.month_year || "—"}
                      </span>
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
    </div>
  );
}

import { useState } from "react";
import {
  Check,
  Copy,
  FileDown,
  FilePlus2,
  FileText,
  Loader2,
  PencilLine,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  HEADER_METADATA_FIELDS,
  REPORT_SECTIONS,
  REPORT_TITLE_DIVIDER,
} from "../data/reportQuestions";
import { splitVerbatimLabel } from "../data/formTabs";
import AutoGrowTextarea from "./AutoGrowTextarea";

function SectionJumpHeading({ title, subtitle, sectionId, onJumpToSection }) {
  return (
    <button
      type="button"
      onClick={() => onJumpToSection && onJumpToSection(sectionId)}
      title="Jump to this section in the form"
      className="group flex min-w-0 items-start gap-2 rounded-lg text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
    >
      <div className="min-w-0">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">
          {title}
          {onJumpToSection && (
            <PencilLine className="h-3 w-3 shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:text-[var(--accent-text)] group-hover:opacity-100" />
          )}
        </span>
        {subtitle && (
          <p className="mt-0.5 text-[11px] font-normal italic leading-snug text-[var(--text-muted)]">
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
  generationProgress,
  onCancelGenerate,
  downloadSuccess = false,
}) {
  const [copiedKey, setCopiedKey] = useState(null);

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text || "");
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (isGenerating) {
    const pct = generationProgress?.percent ?? 0;
    const stageIdx = generationProgress?.stageIndex ?? 0;
    const stageLabel = generationProgress?.label || "Drafting ENVIROS narrative sections...";
    const elapsedSec = generationProgress?.elapsedSec ?? 0;
    const completing = Boolean(generationProgress?.completing);
    const stageSteps = [
      "Mask",
      "Send",
      "Draft",
      "Check",
      "Finalize",
    ];

    return (
      <div className="flex h-full min-h-[360px] flex-col bg-[var(--bg-app)]">
        <div className="fr-shimmer-line shrink-0" />
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="animate-fade-slide-up w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
            <div className="flex items-start justify-between gap-3 text-left">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {completing ? (
                    <span className="animate-pop-in inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--semantic-emerald-bg)] text-[var(--semantic-emerald)] ring-1 ring-[var(--semantic-emerald-border)]">
                      <Check className="h-3 w-3" strokeWidth={2.75} />
                    </span>
                  ) : (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent-text)]" />
                  )}
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {completing ? "Report Ready" : "Drafting Your Monthly Report"}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {stageLabel}
                </p>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <span
                  className={`block text-2xl font-semibold leading-none tracking-tight ${
                    completing
                      ? "text-[var(--semantic-emerald)]"
                      : "text-[var(--accent-text)]"
                  }`}
                >
                  {pct}%
                </span>
                <span className="mt-1 block text-[10px] text-[var(--text-muted)]">
                  {elapsedSec.toFixed(1)}s
                </span>
              </div>
            </div>

            {/* Cobalt staged progress bar */}
            <div
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Report generation progress"
              className="mt-4 h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)]"
            >
              <div
                className={`h-full rounded-full transition-[width] ease-out ${
                  completing
                    ? "bg-[var(--semantic-emerald)] duration-300"
                    : "progress-sheen bg-gradient-to-r from-[#2563EB] to-[#3B82F6] duration-150"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            {/* 5-step mini dot/label trail */}
            <div className="mt-3.5 grid grid-cols-5 gap-1">
              {stageSteps.map((stepName, idx) => {
                const done = completing || stageIdx > idx;
                const active = !completing && stageIdx === idx;
                return (
                  <div key={stepName} className="flex flex-col items-center gap-1">
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-all duration-200 ${
                        done
                          ? "bg-[var(--semantic-emerald)]"
                          : active
                            ? "scale-125 bg-[var(--accent-text)]"
                            : "bg-[var(--border-hover)]"
                      }`}
                    />
                    <span
                      className={`text-[10px] font-medium transition-colors ${
                        done
                          ? "text-[var(--text-primary)]"
                          : active
                            ? "text-[var(--accent-text)]"
                            : "text-[var(--text-muted)]"
                      }`}
                    >
                      {stepName}
                    </span>
                  </div>
                );
              })}
            </div>

            {!completing && elapsedSec >= 14 && (
              <p className="animate-fade-slide-up mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                Servers look busy right now — still working (auto-retrying temporary spikes)...
              </p>
            )}

            <div className="mt-4 flex items-center justify-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]" />
                <span>Zero PII sent to AI — names &amp; dates restored locally</span>
              </span>
              {!completing && onCancelGenerate && (
                <button
                  type="button"
                  onClick={onCancelGenerate}
                  className="btn-ghost fr-btn-press inline-flex h-7 shrink-0 items-center rounded-md border border-[var(--border-subtle)] bg-transparent px-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--semantic-rose-border)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="slim-scroll flex h-full min-h-[360px] flex-col items-center justify-center overflow-y-auto bg-[var(--bg-app)] p-6 text-center">
        <div className="animate-fade-slide-up w-full max-w-md rounded-2xl border border-dashed border-[var(--border-hover)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--accent-text)]">
            <FileText className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            Live Report Preview
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            Your generated ENVIROS report will appear here for final editing and{" "}
            <code>.docx</code> export.
          </p>

          <ol className="mt-4 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5 text-left text-xs text-[var(--text-secondary)]">
            <li className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[10px] font-semibold tabular-nums text-[var(--accent-text)]">
                1
              </span>
              <span>
                Fill in <strong className="text-[var(--text-primary)]">Setup &amp; Header</strong>{" "}
                and brief notes across the section tabs (or load synthetic sample data).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[10px] font-semibold tabular-nums text-[var(--accent-text)]">
                2
              </span>
              <span>
                Click <strong className="text-[var(--text-primary)]">Generate Report</strong>{" "}
                (or press{" "}
                <kbd className="rounded border px-1 py-0.5 text-[10px] font-medium">
                  Ctrl+Enter
                </kbd>
                ) — names &amp; dates stay local.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[10px] font-semibold tabular-nums text-[var(--accent-text)]">
                3
              </span>
              <span>
                Fine-tune any paragraph here, then click{" "}
                <strong className="text-[var(--text-primary)]">Download .docx</strong> to
                populate the exact template.
              </span>
            </li>
          </ol>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {onLoadSample && (
              <button
                type="button"
                onClick={onLoadSample}
                className="fr-btn-press inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary-btn)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-secondary-btn-hover)]"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Load Sample Data
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--semantic-emerald)]" />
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
        className={`btn-ghost fr-btn-press inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
          isCopied
            ? "border-[var(--semantic-emerald-border)] bg-[var(--semantic-emerald-bg)] text-[var(--semantic-emerald)]"
            : "border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)]"
        }`}
      >
        {isCopied ? (
          <>
            <Check className="animate-pop-in h-3 w-3" strokeWidth={2.5} />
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
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-app)]">
      {/* Pinned Top Preview Header & Diversity Status Strip */}
      <div className="shrink-0 space-y-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
            <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {report.child_name} — {report.month_year}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {onRegenerateDifferent && (
              <button
                type="button"
                onClick={onRegenerateDifferent}
                disabled={isGenerating}
                className="fr-btn-press inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-transparent px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw className="h-3 w-3" />
                Regenerate Different Wording
              </button>
            )}
            <button
              type="button"
              onClick={onDownloadDocx}
              disabled={isExporting}
              className="btn-dir-download fr-btn-press inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-contrast-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--btn-contrast-text)] hover:bg-[var(--btn-contrast-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Exporting...
                </>
              ) : downloadSuccess ? (
                <>
                  <Check className="animate-pop-in h-3 w-3 text-[var(--semantic-emerald)]" />
                  Downloaded
                </>
              ) : (
                <>
                  <FileDown className="icon-download h-3 w-3" />
                  Download .docx
                </>
              )}
            </button>
          </div>
        </div>

        {/* Quiet diversity indicators */}
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {report.style_label && (
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              Style: <strong className="font-medium text-[var(--text-primary)]">{report.style_label}</strong>
            </span>
          )}

          {overlapInfo && (
            <span
              title={
                overlapInfo.overlappingPhrases?.length > 0
                  ? `Repeated stock phrases: ${overlapInfo.overlappingPhrases.join(", ")}`
                  : "4-gram wording overlap vs. previous generated report in this session"
              }
              className={`inline-flex items-center gap-1.5 tabular-nums ${
                overlapInfo.percentage <= 15
                  ? "text-[var(--semantic-emerald)]"
                  : overlapInfo.percentage <= 29
                    ? "text-[var(--semantic-amber)]"
                    : "text-[var(--semantic-rose)]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  overlapInfo.percentage <= 15
                    ? "bg-[var(--semantic-emerald)]"
                    : overlapInfo.percentage <= 29
                      ? "bg-[var(--semantic-amber)]"
                      : "bg-[var(--semantic-rose)]"
                }`}
              />
              Wording overlap: {overlapInfo.percentage}%
            </span>
          )}

          {report.model_used_label && (
            <button
              type="button"
              onClick={() => onJumpToSection && onJumpToSection("metadata")}
              title="Click to switch AI model or thinking level in Setup & Header"
              className="btn-ghost fr-btn-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
            >
              <span>Model:</span>
              <strong className="font-semibold text-[var(--text-primary)]">
                {report.model_used_label}
                {report.thinking_level_used
                  ? ` · ${report.thinking_level_used.charAt(0).toUpperCase()}${report.thinking_level_used.slice(1)}`
                  : ""}
              </strong>
              {report.used_fallback_switch && (
                <span className="rounded bg-[var(--semantic-amber-bg)] px-1 py-0 text-[9px] font-semibold text-[var(--semantic-amber)]">
                  Auto-switched
                </span>
              )}
            </button>
          )}

          {Array.isArray(report.capped_fields) && report.capped_fields.length > 0 && (
            <span
              title={`Length auto-capped to prevent invented details on: ${report.capped_fields
                .map((k) => k.replace(/_/g, " "))
                .join(", ")}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[var(--text-secondary)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--semantic-amber)]" />
              Auto-capped: {report.capped_fields.length} brief{" "}
              {report.capped_fields.length === 1 ? "note" : "notes"}
            </span>
          )}

          <span className="ml-auto hidden text-[10px] text-[var(--text-muted)] sm:inline">
            Click any section heading to edit
          </span>
        </div>
      </div>

      {/* Independent Scrollable Preview Body */}
      <div className="slim-scroll flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-4xl space-y-3">
          {/* Header Metadata Summary */}
          <div className="animate-stagger-in rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-card)]">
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
                  <span className="font-medium text-[var(--text-muted)]">{field.label}</span>{" "}
                  <span className="text-[var(--text-primary)]">{report[field.key] || "—"}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Document Title Divider */}
          <div className="py-1 text-center text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            {REPORT_TITLE_DIVIDER}
          </div>

          {/* Sections 1–12 rendered verbatim from reportQuestions.js */}
          {REPORT_SECTIONS.map((section, sectionIdx) => {
            const staggerStyle = { animationDelay: `${Math.min(sectionIdx * 28, 220)}ms` };

            if (section.kind === "narrative-group") {
              const parts = splitVerbatimLabel(section.heading);
              return (
                <div
                  key={section.id}
                  style={staggerStyle}
                  className="animate-stagger-in space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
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
                      className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label
                          htmlFor={`preview-${field.key}`}
                          className="text-xs font-medium text-[var(--text-secondary)]"
                        >
                          {field.label}
                        </label>
                        <CopyBtn itemKey={field.key} value={report[field.key]} />
                      </div>
                      <AutoGrowTextarea
                        id={`preview-${field.key}`}
                        value={report[field.key] || ""}
                        onChange={(e) => onUpdateField(field.key, e.target.value)}
                        emptyMinHeight={68}
                        minHeight={88}
                        className="fr-input text-sm leading-relaxed"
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
                  style={staggerStyle}
                  className="animate-stagger-in space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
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
                  <AutoGrowTextarea
                    id={`preview-${field.key}`}
                    value={report[field.key] || ""}
                    onChange={(e) => onUpdateField(field.key, e.target.value)}
                    emptyMinHeight={field.key === "concerns" ? 48 : 68}
                    minHeight={field.key === "concerns" ? 56 : 88}
                    className="fr-input text-sm leading-relaxed"
                  />
                </div>
              );
            }

            if (section.kind === "appointments") {
              return (
                <div
                  key={section.id}
                  style={staggerStyle}
                  className="animate-stagger-in space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
                >
                  <SectionJumpHeading
                    title={section.heading}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
                  <div className="grid gap-2 text-xs sm:grid-cols-3">
                    {section.annualFields.map((af) => (
                      <div
                        key={af.key}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5"
                      >
                        <span className="block text-[10px] font-medium text-[var(--text-muted)]">
                          {af.label}
                        </span>
                        <span className="tabular-nums text-[var(--text-primary)]">
                          {report[af.key] || "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1 border-t border-[var(--border-subtle)] pt-2">
                    <p className="text-xs font-medium text-[var(--text-primary)]">
                      {section.subheading}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {section.subheadingHelper}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Entries to populate:{" "}
                      <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                        {report.appointments?.length || 0}
                      </span>{" "}
                      <span className="text-[var(--text-muted)]">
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
                  style={staggerStyle}
                  className="animate-stagger-in space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
                >
                  <SectionJumpHeading
                    title={parts.title}
                    subtitle={parts.detail}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
                  {entries.length === 0 ? (
                    <p className="text-xs font-medium italic text-[var(--text-secondary)]">
                      Date: {summaryLine}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs italic underline text-[var(--text-primary)]">
                        {summaryLine}
                      </p>
                      {entries.map((v, idx) => (
                        <div
                          key={idx}
                          className="space-y-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 text-xs text-[var(--text-secondary)]"
                        >
                          <p>
                            <span className="font-semibold italic text-[var(--text-primary)]">
                              Date:
                            </span>{" "}
                            {v.date || ""}
                          </p>
                          <p>
                            <span className="font-semibold italic text-[var(--text-primary)]">
                              Visit with who:
                            </span>{" "}
                            {v.visit_with || ""}
                          </p>
                          <p>
                            <span className="font-semibold italic text-[var(--text-primary)]">
                              Location:
                            </span>{" "}
                            {v.location || ""}
                          </p>
                          <p>
                            <span className="font-semibold italic text-[var(--text-primary)]">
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
                  style={staggerStyle}
                  className="animate-stagger-in space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
                >
                  <SectionJumpHeading
                    title={parts.title}
                    subtitle={parts.detail}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
                  {count === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">Outputs: NONE</p>
                  ) : (
                    <div className="space-y-2">
                      {report.respite_relief.map((r, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 text-xs text-[var(--text-secondary)]"
                        >
                          <p className="font-semibold text-[var(--text-primary)]">
                            {(r.date || "").toUpperCase() || `Entry #${idx + 1}`}
                          </p>
                          {r.schedule_details && <p>{r.schedule_details}</p>}
                          <p className="text-[var(--text-muted)]">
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
                  style={staggerStyle}
                  className="animate-stagger-in space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-xs shadow-[var(--shadow-card)]"
                >
                  <SectionJumpHeading
                    title={section.heading}
                    sectionId={section.id}
                    onJumpToSection={onJumpToSection}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <span className="font-medium text-[var(--text-muted)]">Date:</span>{" "}
                      <span className="tabular-nums text-[var(--text-primary)]">
                        {report.report_date || report.month_year || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-[var(--text-muted)]">
                        Foster Parent(s):
                      </span>{" "}
                      <span className="text-[var(--text-primary)]">
                        {report.foster_parents_signature_names || "—"}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">{section.signatureNote}</p>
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

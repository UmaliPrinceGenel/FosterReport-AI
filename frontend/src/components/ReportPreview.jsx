import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileDown,
  FilePlus2,
  FileText,
  Loader2,
  PencilLine,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import {
  HEADER_METADATA_FIELDS,
  REPORT_SECTIONS,
  REPORT_TITLE_DIVIDER,
} from "../data/reportQuestions";
import { EMPTY_FAMILY_VISIT, EMPTY_RESPITE } from "../data/sampleNotes";
import { splitVerbatimLabel } from "../data/formTabs";
import { getLengthLabel } from "../data/lengthOptions";
import { getNarrativeName } from "../utils/privacyMask";
import {
  formatMonthUpperDate,
  formatWordCount,
  parseInlineMarkdown,
  stripMarkdown,
} from "../utils/textFormat";
import AutoGrowTextarea from "./AutoGrowTextarea";
import FormattingToolbar, { handleFormattingKeyDown } from "./FormattingToolbar";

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

/**
 * Safely render inline **bold**, *italic*, and __underline__ as React JSX nodes.
 * Preserves inherited baseBold / baseItalic / baseUnderline styles.
 * Never uses dangerouslySetInnerHTML.
 */
function RichInline({
  text,
  baseBold = false,
  baseItalic = false,
  baseUnderline = false,
}) {
  const tokens = parseInlineMarkdown(text, {
    baseBold,
    baseItalic,
    baseUnderline,
  });
  if (tokens.length === 0) return null;
  return tokens.map((tok, tIdx) => {
    const cls = [
      tok.bold ? "font-bold" : "",
      tok.italic ? "italic" : "",
      tok.underline ? "underline" : "",
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <span key={tIdx} className={cls || undefined}>
        {tok.text}
      </span>
    );
  });
}

function RichTextNodes({
  text,
  baseBold = false,
  baseItalic = false,
  baseUnderline = false,
}) {
  const paragraphs = (text || "").trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
  if (paragraphs.length === 0) return null;

  return paragraphs.map((block, pIdx) => {
    const lines = block.split(/\r?\n/);
    return (
      <p key={pIdx} className={pIdx > 0 ? "mt-2" : ""}>
        {lines.map((line, lIdx) => (
          <span key={lIdx}>
            {lIdx > 0 && <br />}
            <RichInline
              text={line}
              baseBold={baseBold}
              baseItalic={baseItalic}
              baseUnderline={baseUnderline}
            />
          </span>
        ))}
      </p>
    );
  });
}

function StyleChip({ label }) {
  return (
    <span className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-1.5 py-0 text-[9px] font-medium text-[var(--text-muted)]">
      {label}
    </span>
  );
}

function DraftSectionEditor({ id, value, onChange, emptyMinHeight, minHeight }) {
  const textareaRef = useRef(null);
  return (
    <div className="space-y-1.5">
      <FormattingToolbar
        textareaRef={textareaRef}
        value={value}
        onChangeValue={onChange}
      />
      <AutoGrowTextarea
        ref={textareaRef}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) =>
          handleFormattingKeyDown(e, textareaRef, value, onChange)
        }
        emptyMinHeight={emptyMinHeight}
        minHeight={minHeight}
        className="fr-input text-sm leading-relaxed"
      />
    </div>
  );
}

function FocusToolbarInput({
  id,
  value,
  onChange,
  placeholder,
  className = "fr-input h-8 text-xs",
}) {
  const inputRef = useRef(null);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="space-y-1">
      {isFocused && (
        <FormattingToolbar
          textareaRef={inputRef}
          value={value}
          onChangeValue={onChange}
        />
      )}
      <input
        ref={inputRef}
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={(e) =>
          handleFormattingKeyDown(e, inputRef, value, onChange)
        }
        placeholder={placeholder}
        className={className}
      />
    </div>
  );
}

function FocusToolbarTextarea({
  id,
  value,
  onChange,
  placeholder,
  emptyMinHeight = 52,
  minHeight = 68,
}) {
  const textareaRef = useRef(null);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="space-y-1.5">
      {isFocused && (
        <FormattingToolbar
          textareaRef={textareaRef}
          value={value}
          onChangeValue={onChange}
        />
      )}
      <AutoGrowTextarea
        ref={textareaRef}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={(e) =>
          handleFormattingKeyDown(e, textareaRef, value, onChange)
        }
        placeholder={placeholder}
        emptyMinHeight={emptyMinHeight}
        minHeight={minHeight}
        maxHeight={220}
        className="fr-input slim-scroll text-xs leading-relaxed"
      />
    </div>
  );
}

function DocxPaperPreview({ report }) {
  const monthYearUpper = formatMonthUpperDate(report.month_year);
  const footerDateUpper = formatMonthUpperDate(
    (report.report_date || "").trim() || (report.month_year || "").trim()
  );
  const monthWordUpper =
    (report.month_year || "").trim().match(/^([A-Za-z]+)/)?.[1]?.toUpperCase() ||
    "THIS MONTH";

  const activeAppointments = (report.appointments || []).filter(
    (a) =>
      a &&
      (a.date?.trim() ||
        a.name?.trim() ||
        a.phone?.trim() ||
        a.address?.trim() ||
        a.appointment_type?.trim() ||
        a.results_comments?.trim())
  );

  const activeVisits = (report.family_visits || []).filter(
    (v) =>
      v &&
      (v.date?.trim() ||
        v.visit_with?.trim() ||
        v.location?.trim() ||
        v.behaviors_upon_return?.trim())
  );

  const activeRespite = (report.respite_relief || []).filter(
    (r) =>
      r &&
      (r.date?.trim() ||
        r.schedule_details?.trim() ||
        r.provider_name?.trim() ||
        r.phone?.trim() ||
        r.address?.trim() ||
        r.behaviors_noted?.trim())
  );

  const routines = REPORT_SECTIONS.find((s) => s.id === "routines");
  const dev = REPORT_SECTIONS.find((s) => s.id === "developmental");

  return (
    <div className="mx-auto max-w-[780px] space-y-3">
      <div
        className="rounded-sm border border-neutral-300 bg-white px-8 py-9 text-[12px] leading-[1.45] text-black shadow-xl sm:px-12 sm:py-10"
        style={{ fontFamily: 'Garamond, "Times New Roman", Georgia, serif' }}
      >
        {/* Centered Bold Title above 4-row Header Table */}
        <h3 className="mb-3 text-center text-[17px] font-bold tracking-tight text-black">
          Foster Parent Monthly Report
        </h3>

        {/* 4-Row Crisp Black-Bordered Header Table */}
        <table className="mb-3 w-full border-collapse border border-black text-[12px] text-black">
          <tbody>
            <tr className="border-b border-black">
              <td colSpan={2} className="px-2 py-1 font-bold">
                Month and Year:
                {monthYearUpper ? (
                  <RichInline text={` ${monthYearUpper}`} baseBold />
                ) : null}
              </td>
            </tr>
            <tr className="border-b border-black">
              <td colSpan={2} className="px-2 py-1 font-bold">
                Child/Youth Name:
                {report.child_name?.trim() ? (
                  <RichInline text={` ${report.child_name.trim()}`} baseBold />
                ) : null}
              </td>
            </tr>
            <tr className="border-b border-black">
              <td colSpan={2} className="px-2 py-1 font-bold">
                Foster Home &amp; Parent(s):
                {report.foster_home_parents?.trim() ? (
                  <RichInline
                    text={` ${report.foster_home_parents.trim()}`}
                    baseBold
                  />
                ) : null}
              </td>
            </tr>
            <tr>
              <td className="w-1/2 px-2 py-1 font-bold">
                Foster Care Support Worker:
                {report.support_worker?.trim() ? (
                  <RichInline
                    text={` ${report.support_worker.trim()}`}
                    baseBold
                  />
                ) : null}
              </td>
              <td className="w-1/2 px-2 py-1 font-bold">
                Case worker:
                {report.case_worker?.trim() ? (
                  <RichInline text={` ${report.case_worker.trim()}`} baseBold />
                ) : null}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Main Body Table */}
        <table className="w-full border-collapse border border-black text-[12px] text-black">
          <tbody>
            {/* Routines */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">{routines?.heading}</p>
                <div className="mt-1.5 space-y-2.5">
                  {routines?.fields.map((f) => (
                    <div key={f.key}>
                      <p className="font-bold">{f.label}</p>
                      <div className="pl-5">
                        <RichTextNodes text={report[f.key] || ""} />
                      </div>
                    </div>
                  ))}
                </div>
              </td>
            </tr>

            {/* Developmental */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">{dev?.heading}</p>
                <div className="mt-1.5 space-y-2.5">
                  {dev?.fields.map((f) => (
                    <div key={f.key}>
                      <p className="font-bold">{f.label}</p>
                      <div className="pl-5">
                        <RichTextNodes text={report[f.key] || ""} />
                      </div>
                    </div>
                  ))}
                </div>
              </td>
            </tr>

            {/* Behavior(s) */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">Behavior(s):</p>
                <p className="italic text-neutral-800">
                  (General observations, any notable behavior shifts, emotional regulation, or triggers)
                </p>
                <div className="mt-1">
                  <RichTextNodes text={report.behaviors || ""} />
                </div>
              </td>
            </tr>

            {/* Strengths and Achievements */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">Strengths and Achievements:</p>
                <div className="mt-1">
                  <RichTextNodes text={report.strengths_achievements || ""} />
                </div>
              </td>
            </tr>

            {/* Concerns */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">Concerns:</p>
                <div className="mt-1">
                  <RichTextNodes text={(report.concerns || "").trim() || "NONE"} />
                </div>
              </td>
            </tr>

            {/* Appointments */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">Appointments:</p>
                <p>
                  <span className="font-bold">Annual Medical Appointment Date:</span>{" "}
                  {report.annual_medical_date || ""}
                </p>
                <p>
                  <span className="font-bold">Annual Dental Appointment Date:</span>{" "}
                  {report.annual_dental_date || ""}
                </p>
                <p>
                  <span className="font-bold">Annual Optical Appointment Date:</span>{" "}
                  {report.annual_optical_date || ""}
                </p>
                {activeAppointments.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {activeAppointments.map((a, idx) => (
                      <table
                        key={idx}
                        className="w-full border-collapse border border-black text-[11px]"
                      >
                        <tbody>
                          <tr className="border-b border-black">
                            <td className="w-[16%] border-r border-black px-1.5 py-0.5 font-bold">
                              Date:
                            </td>
                            <td className="w-[34%] border-r border-black px-1.5 py-0.5">
                              {a.date || ""}
                            </td>
                            <td className="w-[14%] border-r border-black px-1.5 py-0.5 font-bold">
                              Name:
                            </td>
                            <td className="w-[36%] px-1.5 py-0.5">{a.name || ""}</td>
                          </tr>
                          <tr className="border-b border-black">
                            <td className="border-r border-black px-1.5 py-0.5 font-bold">
                              Phone:
                            </td>
                            <td className="border-r border-black px-1.5 py-0.5">
                              {a.phone || ""}
                            </td>
                            <td className="border-r border-black px-1.5 py-0.5 font-bold">
                              Address:
                            </td>
                            <td className="px-1.5 py-0.5">{a.address || ""}</td>
                          </tr>
                          <tr className="border-b border-black">
                            <td className="border-r border-black px-1.5 py-0.5 font-bold">
                              Type of Appointment:
                            </td>
                            <td colSpan={3} className="px-1.5 py-0.5">
                              {a.appointment_type || ""}
                            </td>
                          </tr>
                          <tr>
                            <td className="border-r border-black px-1.5 py-0.5 font-bold">
                              Results/Comments:
                            </td>
                            <td colSpan={3} className="px-1.5 py-0.5">
                              <RichTextNodes text={a.results_comments || ""} />
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    ))}
                  </div>
                )}
              </td>
            </tr>

            {/* School / Day Program / Daycare */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">School/ Day Program / Daycare:</p>
                <div className="mt-1">
                  <RichTextNodes text={report.school_daycare || ""} />
                </div>
              </td>
            </tr>

            {/* Community Involvement */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">Community Involvement:</p>
                <div className="mt-1">
                  <RichTextNodes text={report.community_involvement || ""} />
                </div>
              </td>
            </tr>

            {/* Indigenous / Cultural */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">
                  Indigenous events and educational resources:
                </p>
                <div className="mt-1">
                  <RichTextNodes text={report.indigenous_cultural || ""} />
                </div>
              </td>
            </tr>

            {/* Family Visits */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">Family visits:</p>
                {activeVisits.length === 0 ? (
                  <p className="mt-1 font-bold italic">
                    Date: NO VISITS FOR THE MONTH OF {monthWordUpper}
                  </p>
                ) : (
                  <div className="mt-1 space-y-2.5">
                    <p className="italic underline">
                      {activeVisits.length}{" "}
                      {activeVisits.length === 1 ? "VISIT" : "VISITS"} FOR THE MONTH OF{" "}
                      {monthWordUpper}
                    </p>
                    {activeVisits.map((v, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <p>
                          <strong className="italic">Date:</strong>{" "}
                          <RichInline text={v.date || ""} />
                        </p>
                        <p>
                          <strong className="italic">Visit with who:</strong>{" "}
                          <RichInline text={v.visit_with || ""} />
                        </p>
                        <p>
                          <strong className="italic">Location:</strong>{" "}
                          <RichInline text={v.location || ""} />
                        </p>
                        <div>
                          <strong className="italic">Behaviors upon return:</strong>{" "}
                          <RichTextNodes text={v.behaviors_upon_return || ""} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </td>
            </tr>

            {/* Respite / Relief */}
            <tr className="border-b border-black">
              <td className="p-2.5 align-top">
                <p className="font-bold">Respite/Relief:</p>
                {activeRespite.length === 0 ? (
                  <p className="mt-1">NONE</p>
                ) : (
                  <div className="mt-1 space-y-2.5">
                    {activeRespite.map((r, idx) => {
                      const contacts = [r.provider_name, r.phone, r.address]
                        .filter((x) => x && x.trim())
                        .join(", ");
                      return (
                        <div key={idx} className="space-y-0.5">
                          {r.date?.trim() && (
                            <p className="font-bold">
                              <RichInline
                                text={r.date.trim().toUpperCase()}
                                baseBold
                              />
                            </p>
                          )}
                          {r.schedule_details?.trim() && (
                            <RichTextNodes text={r.schedule_details} />
                          )}
                          {contacts && (
                            <p>
                              (<RichInline text={contacts} />)
                            </p>
                          )}
                          {r.behaviors_noted?.trim() && (
                            <div>
                              <span>Behaviors noted: </span>
                              <RichTextNodes text={r.behaviors_noted} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </td>
            </tr>

            {/* Footer Signature Box — all Bold + Italic + Underlined */}
            <tr>
              <td className="p-2.5 align-top">
                <p className="font-bold italic underline">
                  Date:
                  {footerDateUpper ? (
                    <RichInline
                      text={` ${footerDateUpper}`}
                      baseBold
                      baseItalic
                      baseUnderline
                    />
                  ) : null}
                </p>
                <p className="mt-1 font-bold italic underline">
                  Foster Parent(s):
                  {report.foster_parents_signature_names?.trim() ? (
                    <RichInline
                      text={` ${report.foster_parents_signature_names.trim()}`}
                      baseBold
                      baseItalic
                      baseUnderline
                    />
                  ) : null}
                </p>
                <p className="mt-2 font-bold italic underline">Signature:</p>
                <div className="h-10" aria-hidden="true" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-center text-[11px] italic text-[var(--text-muted)]">
        Simulated Word layout — exact page breaks may shift slightly in Microsoft Word or LibreOffice.
      </p>
    </div>
  );
}

export default function ReportPreview({
  report,
  formData,
  modelCatalog,
  modelChoice = "primary",
  autoFallback = true,
  thinkingLevel = "low",
  onUpdateField,
  onSyncField,
  onSyncArray,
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
  const [previewMode, setPreviewMode] = useState("draft"); // "draft" | "docx"
  const [settingsOpen, setSettingsOpen] = useState(true);

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(stripMarkdown(text || ""));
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
    const stageSteps = ["Mask", "Send", "Draft", "Check", "Finalize"];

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
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{stageLabel}</p>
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
        title="Copies plain text (markdown markers stripped)"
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

  // Resolve live AI Writing Settings summary values
  const effectiveDefaultLength = formData?.defaultLength || "auto";
  const overrideCount = Object.keys(formData?.sectionLengths || {}).length;
  const preferredRaw = (formData?.preferred_name || "").trim();
  const resolvedNarrativeName = getNarrativeName(
    formData?.child_name || report.child_name || "",
    preferredRaw
  );
  const preferredDisplay = preferredRaw
    ? preferredRaw
    : resolvedNarrativeName
      ? `${resolvedNarrativeName} (auto)`
      : "—";

  const selectedModelMeta = modelCatalog?.models?.find((m) => m.role === modelChoice);
  const selectedModelLabel = selectedModelMeta
    ? `${modelChoice === "fallback" ? "Fallback" : "Primary"} · ${selectedModelMeta.label}`
    : modelChoice === "fallback"
      ? "Fallback"
      : "Primary";

  const formatThinking = (level) =>
    level ? level.charAt(0).toUpperCase() + level.slice(1) : "Low";
  const thinkingBumped =
    report.used_fallback_switch &&
    report.thinking_level_used &&
    report.thinking_level_used !== thinkingLevel;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-app)]">
      {/* Pinned Top Preview Header & View Toggle */}
      <div className="shrink-0 space-y-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
            <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {report.child_name} — {report.month_year}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Draft Edit | .docx View segmented toggle */}
            <div
              role="group"
              aria-label="Preview display mode"
              className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-segmented)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={previewMode === "draft"}
                onClick={() => setPreviewMode("draft")}
                className={`fr-btn-press rounded-md px-2.5 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                  previewMode === "draft"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Draft Edit
              </button>
              <button
                type="button"
                aria-pressed={previewMode === "docx"}
                onClick={() => setPreviewMode("docx")}
                className={`fr-btn-press rounded-md px-2.5 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                  previewMode === "docx"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                .docx View
              </button>
            </div>

            {previewMode === "draft" && onRegenerateDifferent && (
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

        {/* Quiet diversity indicators — hidden in .docx View */}
        {previewMode === "draft" && (
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            {report.style_label && (
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                Style:{" "}
                <strong className="font-medium text-[var(--text-primary)]">
                  {report.style_label}
                </strong>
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
                    ? ` · ${formatThinking(report.thinking_level_used)}`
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
        )}
      </div>

      {/* Independent Scrollable Preview Body */}
      <div className="slim-scroll flex-1 overflow-y-auto p-4">
        {previewMode === "docx" ? (
          <DocxPaperPreview report={report} />
        ) : (
          <div className="mx-auto max-w-4xl space-y-3">
            {/* Collapsible AI Writing Settings — Not printed on report */}
            <div className="rounded-xl border border-[var(--border-subtle)] border-l-2 border-l-[var(--accent)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
              <button
                type="button"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    AI Writing Settings — Not printed on report
                  </span>
                  <span className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                    Not printed
                  </span>
                </div>
                {settingsOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                )}
              </button>

              {settingsOpen && (
                <div className="grid gap-x-4 gap-y-1.5 border-t border-[var(--border-subtle)] px-3.5 py-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <span className="font-medium text-[var(--text-muted)]">
                      Child Age / Developmental Stage:
                    </span>{" "}
                    <span className="text-[var(--text-primary)]">
                      {formData?.child_age_stage || report.child_age_stage || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-[var(--text-muted)]">Pronouns:</span>{" "}
                    <span className="text-[var(--text-primary)]">
                      {formData?.pronouns || "they/them"}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-[var(--text-muted)]">
                      Preferred / First Name:
                    </span>{" "}
                    <span className="text-[var(--text-primary)]">{preferredDisplay}</span>
                  </div>
                  <div>
                    <span className="font-medium text-[var(--text-muted)]">
                      Default Output Length:
                    </span>{" "}
                    <span className="text-[var(--text-primary)]">
                      {getLengthLabel(effectiveDefaultLength)}
                      {overrideCount > 0 ? ` (${overrideCount} custom override${overrideCount === 1 ? "" : "s"})` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-[var(--text-muted)]">AI Model:</span>{" "}
                    <span className="text-[var(--text-primary)]">
                      {selectedModelLabel}
                      {report.used_fallback_switch && report.model_used_label
                        ? ` (ran on ${report.model_used_label})`
                        : ""}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-[var(--text-muted)]">
                      Auto-switch if busy:
                    </span>{" "}
                    <span className="text-[var(--text-primary)]">
                      {autoFallback ? "On" : "Off"}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-medium text-[var(--text-muted)]">
                      Thinking Level:
                    </span>{" "}
                    <span className="text-[var(--text-primary)]">
                      {formatThinking(thinkingLevel)}
                      {thinkingBumped
                        ? ` (auto-bumped to ${formatThinking(report.thinking_level_used)} on fallback)`
                        : ""}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Single centered bold report title above Header Metadata (matches .docx) */}
            <div className="pt-1 text-center text-sm font-bold tracking-tight text-[var(--text-primary)]">
              FOSTER PARENT MONTHLY REPORT
            </div>

            {/* Header Metadata Summary (directly editable, two-way synced, live Prints as:) */}
            <div className="animate-stagger-in rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-card)]">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SectionJumpHeading
                    title="Header Metadata"
                    sectionId="metadata"
                    onJumpToSection={onJumpToSection}
                  />
                  <StyleChip label="Bold" />
                </div>
                <span className="text-[10px] italic text-[var(--text-muted)]">
                  Header changes update Preview &amp; .docx immediately (local only).
                </span>
              </div>
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                {HEADER_METADATA_FIELDS.map((field) => {
                  const rawVal =
                    formData && field.key in formData
                      ? formData[field.key] || ""
                      : report[field.key] || "";
                  const isMonthYear = field.key === "month_year";
                  const printedVal = isMonthYear
                    ? formatMonthUpperDate(rawVal)
                    : rawVal.trim();
                  return (
                    <div key={field.key} className={field.span === 2 ? "sm:col-span-2" : ""}>
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <label
                          htmlFor={`preview-header-${field.key}`}
                          className="block text-[11px] font-medium text-[var(--text-muted)]"
                        >
                          {field.label}
                        </label>
                        <StyleChip label={isMonthYear ? "Bold · UPPERCASE" : "Bold"} />
                      </div>
                      <FocusToolbarInput
                        id={`preview-header-${field.key}`}
                        value={rawVal}
                        onChange={(nextVal) =>
                          (onSyncField || onUpdateField)(field.key, nextVal)
                        }
                        placeholder={field.placeholder}
                      />
                      <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                        Prints as:{" "}
                        <span className="text-[var(--text-primary)]">
                          <strong className="font-bold">{field.label}</strong>
                          {printedVal ? (
                            <RichInline text={` ${printedVal}`} baseBold />
                          ) : (
                            <span className="italic opacity-60"> (blank)</span>
                          )}
                        </span>
                      </p>
                    </div>
                  );
                })}
              </div>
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
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                              {formatWordCount(report[field.key] || "")}
                            </span>
                            <CopyBtn itemKey={field.key} value={report[field.key]} />
                          </div>
                        </div>
                        <DraftSectionEditor
                          id={`preview-${field.key}`}
                          value={report[field.key] || ""}
                          onChange={(nextVal) => onUpdateField(field.key, nextVal)}
                          emptyMinHeight={68}
                          minHeight={88}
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
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                          {formatWordCount(report[field.key] || "")}
                        </span>
                        <CopyBtn itemKey={field.key} value={report[field.key]} />
                      </div>
                    </div>
                    <DraftSectionEditor
                      id={`preview-${field.key}`}
                      value={report[field.key] || ""}
                      onChange={(nextVal) => onUpdateField(field.key, nextVal)}
                      emptyMinHeight={field.key === "concerns" ? 48 : 68}
                      minHeight={field.key === "concerns" ? 56 : 88}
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
                const visitRows = Array.isArray(formData?.family_visits)
                  ? formData.family_visits
                  : Array.isArray(report.family_visits)
                    ? report.family_visits
                    : [];
                const activeCount = visitRows.filter(
                  (v) =>
                    v &&
                    (v.date?.trim() ||
                      v.visit_with?.trim() ||
                      v.location?.trim() ||
                      v.behaviors_upon_return?.trim())
                ).length;
                const monthUpper =
                  (report.month_year || "").trim().match(/^([A-Za-z]+)/)?.[1]?.toUpperCase() ||
                  "THIS MONTH";
                const summaryLine =
                  activeCount > 0
                    ? `${activeCount} ${activeCount === 1 ? "VISIT" : "VISITS"} FOR THE MONTH OF ${monthUpper}`
                    : `NO VISITS FOR THE MONTH OF ${monthUpper}`;
                const parts = splitVerbatimLabel(section.heading);
                const updateVisits = (nextRows, meta) => {
                  if (onSyncArray) {
                    onSyncArray("family_visits", nextRows, meta);
                  } else {
                    onUpdateField("family_visits", nextRows);
                  }
                };
                return (
                  <div
                    key={section.id}
                    style={staggerStyle}
                    className="animate-stagger-in space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <SectionJumpHeading
                        title={parts.title}
                        subtitle={parts.detail}
                        sectionId={section.id}
                        onJumpToSection={onJumpToSection}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateVisits([...visitRows, { ...EMPTY_FAMILY_VISIT }], {
                            discrete: true,
                            label: "Added family visit",
                          })
                        }
                        className="fr-btn-press inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--border-hover)] bg-transparent px-2.5 py-1 text-[11px] font-medium text-[var(--accent-text)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <Plus className="h-3 w-3" />
                        Add Visit
                      </button>
                    </div>

                    <p className="text-[11px] italic text-[var(--text-muted)]">
                      {activeCount === 0 ? `Date: ${summaryLine}` : summaryLine}
                    </p>

                    {visitRows.length > 0 && (
                      <div className="space-y-2.5">
                        {visitRows.map((v, idx) => (
                          <div
                            key={idx}
                            className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs"
                          >
                            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
                              <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                                Family Visit #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = visitRows.filter((_, i) => i !== idx);
                                  updateVisits(next, {
                                    discrete: true,
                                    label: `Removed Visit ${idx + 1}`,
                                    toast: `Removed family visit #${idx + 1}`,
                                    undoable: true,
                                  });
                                }}
                                className="fr-btn-press inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)]"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {section.cardFields.map((cf) => {
                                const val = v?.[cf.key] || "";
                                const updateCell = (nextVal) => {
                                  const next = visitRows.map((row, i) =>
                                    i === idx ? { ...row, [cf.key]: nextVal } : row
                                  );
                                  updateVisits(next);
                                };
                                return (
                                  <div
                                    key={cf.key}
                                    className={cf.span === 2 ? "sm:col-span-2" : ""}
                                  >
                                    <div className="mb-1 flex items-center justify-between gap-2">
                                      <label
                                        htmlFor={`preview-visit-${idx}-${cf.key}`}
                                        className="text-[11px] font-medium text-[var(--text-secondary)]"
                                      >
                                        {cf.label}
                                      </label>
                                      {cf.type === "textarea" && (
                                        <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                                          {formatWordCount(val)}
                                        </span>
                                      )}
                                    </div>
                                    {cf.type === "textarea" ? (
                                      <FocusToolbarTextarea
                                        id={`preview-visit-${idx}-${cf.key}`}
                                        value={val}
                                        onChange={updateCell}
                                        placeholder={cf.placeholder}
                                      />
                                    ) : (
                                      <FocusToolbarInput
                                        id={`preview-visit-${idx}-${cf.key}`}
                                        value={val}
                                        onChange={updateCell}
                                        placeholder={cf.placeholder}
                                      />
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Live Prints as: preview matching .docx 1:1 */}
                            <div className="mt-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-[11px] text-[var(--text-secondary)]">
                              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                                  Prints as:
                                </span>
                                <StyleChip label="Labels: Bold · Italic" />
                                <StyleChip label="Values: Normal + inline B/I/U" />
                              </div>
                              <div className="space-y-0.5 text-[var(--text-primary)]">
                                <p>
                                  <strong className="italic">Date:</strong>{" "}
                                  <RichInline text={v?.date || ""} />
                                </p>
                                <p>
                                  <strong className="italic">Visit with who:</strong>{" "}
                                  <RichInline text={v?.visit_with || ""} />
                                </p>
                                <p>
                                  <strong className="italic">Location:</strong>{" "}
                                  <RichInline text={v?.location || ""} />
                                </p>
                                <div>
                                  <strong className="italic">Behaviors upon return:</strong>{" "}
                                  <RichInline text={v?.behaviors_upon_return || ""} />
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              if (section.kind === "respite") {
                const respiteRows = Array.isArray(formData?.respite_relief)
                  ? formData.respite_relief
                  : Array.isArray(report.respite_relief)
                    ? report.respite_relief
                    : [];
                const parts = splitVerbatimLabel(section.heading);
                const updateRespite = (nextRows, meta) => {
                  if (onSyncArray) {
                    onSyncArray("respite_relief", nextRows, meta);
                  } else {
                    onUpdateField("respite_relief", nextRows);
                  }
                };
                return (
                  <div
                    key={section.id}
                    style={staggerStyle}
                    className="animate-stagger-in space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <SectionJumpHeading
                        title={parts.title}
                        subtitle={parts.detail}
                        sectionId={section.id}
                        onJumpToSection={onJumpToSection}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateRespite([...respiteRows, { ...EMPTY_RESPITE }], {
                            discrete: true,
                            label: "Added respite entry",
                          })
                        }
                        className="fr-btn-press inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--border-hover)] bg-transparent px-2.5 py-1 text-[11px] font-medium text-[var(--accent-text)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <Plus className="h-3 w-3" />
                        Add Respite
                      </button>
                    </div>

                    {respiteRows.length === 0 ? (
                      <p className="text-[11px] italic text-[var(--text-muted)]">
                        Outputs: NONE
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {respiteRows.map((r, idx) => (
                          <div
                            key={idx}
                            className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs"
                          >
                            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
                              <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                                Respite/Relief #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = respiteRows.filter((_, i) => i !== idx);
                                  updateRespite(next, {
                                    discrete: true,
                                    label: `Removed Respite ${idx + 1}`,
                                    toast: `Removed respite entry #${idx + 1}`,
                                    undoable: true,
                                  });
                                }}
                                className="fr-btn-press inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)]"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {section.cardFields.map((cf) => {
                                const val = r?.[cf.key] || "";
                                const updateCell = (nextVal) => {
                                  const next = respiteRows.map((row, i) =>
                                    i === idx ? { ...row, [cf.key]: nextVal } : row
                                  );
                                  updateRespite(next);
                                };
                                return (
                                  <div
                                    key={cf.key}
                                    className={cf.span === 2 ? "sm:col-span-2" : ""}
                                  >
                                    <div className="mb-1 flex items-center justify-between gap-2">
                                      <label
                                        htmlFor={`preview-respite-${idx}-${cf.key}`}
                                        className="text-[11px] font-medium text-[var(--text-secondary)]"
                                      >
                                        {cf.label}
                                      </label>
                                      {cf.type === "textarea" && (
                                        <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                                          {formatWordCount(val)}
                                        </span>
                                      )}
                                    </div>
                                    {cf.type === "textarea" ? (
                                      <FocusToolbarTextarea
                                        id={`preview-respite-${idx}-${cf.key}`}
                                        value={val}
                                        onChange={updateCell}
                                        placeholder={cf.placeholder}
                                      />
                                    ) : (
                                      <FocusToolbarInput
                                        id={`preview-respite-${idx}-${cf.key}`}
                                        value={val}
                                        onChange={updateCell}
                                        placeholder={cf.placeholder}
                                      />
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Live Prints as: preview matching .docx 1:1 */}
                            <div className="mt-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-[11px] text-[var(--text-secondary)]">
                              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                                  Prints as:
                                </span>
                                <StyleChip label="Date: Bold · UPPERCASE" />
                                <StyleChip label="Details: Normal + inline B/I/U" />
                              </div>
                              <div className="space-y-0.5 text-[var(--text-primary)]">
                                {r?.date?.trim() && (
                                  <p className="font-bold">
                                    <RichInline
                                      text={r.date.trim().toUpperCase()}
                                      baseBold
                                    />
                                  </p>
                                )}
                                {r?.schedule_details?.trim() && (
                                  <RichTextNodes text={r.schedule_details} />
                                )}
                                {[r?.provider_name, r?.phone, r?.address]
                                  .filter((x) => x && x.trim())
                                  .join(", ") && (
                                  <p>
                                    (
                                    <RichInline
                                      text={[r?.provider_name, r?.phone, r?.address]
                                        .filter((x) => x && x.trim())
                                        .join(", ")}
                                    />
                                    )
                                  </p>
                                )}
                                {r?.behaviors_noted?.trim() && (
                                  <div>
                                    <span>Behaviors noted: </span>
                                    <RichTextNodes text={r.behaviors_noted} />
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              if (section.kind === "footer") {
                const dateVal =
                  formData && "report_date" in formData
                    ? formData.report_date || ""
                    : report.report_date || "";
                const parentVal =
                  formData && "foster_parents_signature_names" in formData
                    ? formData.foster_parents_signature_names || ""
                    : report.foster_parents_signature_names || "";
                const previewDateUpper = formatMonthUpperDate(
                  dateVal.trim() || (report.month_year || "").trim()
                );
                return (
                  <div
                    key={section.id}
                    style={staggerStyle}
                    className="animate-stagger-in space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-xs shadow-[var(--shadow-card)]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <SectionJumpHeading
                        title={section.heading}
                        sectionId={section.id}
                        onJumpToSection={onJumpToSection}
                      />
                      <StyleChip label="Bold · Italic · Underline" />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <label
                            htmlFor="preview-footer-date"
                            className="block text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Date
                          </label>
                          <StyleChip label="Bold · Italic · Underline · UPPERCASE month" />
                        </div>
                        <FocusToolbarInput
                          id="preview-footer-date"
                          value={dateVal}
                          onChange={(nextVal) =>
                            (onSyncField || onUpdateField)("report_date", nextVal)
                          }
                          placeholder={report.month_year || "e.g., December 31, 2026"}
                          className="fr-input h-8 text-xs tabular-nums"
                        />
                        <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                          Prints as:{" "}
                          <span className="font-bold italic underline text-[var(--text-primary)]">
                            Date:
                            {previewDateUpper ? (
                              <RichInline
                                text={` ${previewDateUpper}`}
                                baseBold
                                baseItalic
                                baseUnderline
                              />
                            ) : null}
                          </span>
                        </p>
                      </div>
                      <div>
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <label
                            htmlFor="preview-footer-parents"
                            className="block text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Foster Parent(s)
                          </label>
                          <StyleChip label="Bold · Italic · Underline" />
                        </div>
                        <FocusToolbarInput
                          id="preview-footer-parents"
                          value={parentVal}
                          onChange={(nextVal) =>
                            (onSyncField || onUpdateField)(
                              "foster_parents_signature_names",
                              nextVal
                            )
                          }
                          placeholder="Foster parent name(s)"
                        />
                        <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                          Prints as:{" "}
                          <span className="font-bold italic underline text-[var(--text-primary)]">
                            Foster Parent(s):
                            {parentVal.trim() ? (
                              <RichInline
                                text={` ${parentVal.trim()}`}
                                baseBold
                                baseItalic
                                baseUnderline
                              />
                            ) : null}
                          </span>
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      <span className="font-bold italic underline text-[var(--text-primary)]">
                        Signature:
                      </span>{" "}
                      <span className="italic">
                        stays blank in the exported .docx for signing.
                      </span>
                    </p>
                  </div>
                );
              }

              return null;
            })}
          </div>
        )}
      </div>
    </div>
  );
}

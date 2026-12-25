import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  AI_HELPER_SETTINGS,
  HEADER_METADATA_FIELDS,
  REPORT_SECTIONS,
} from "../data/reportQuestions";
import {
  EMPTY_APPOINTMENT,
  EMPTY_FAMILY_VISIT,
  EMPTY_RESPITE,
} from "../data/sampleNotes";
import { FORM_TABS, getTabStatus, splitVerbatimLabel } from "../data/formTabs";
import { getNarrativeName } from "../utils/privacyMask";

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40";

function ModeBadge({ type }) {
  if (type === "local") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
        <Lock className="h-2.5 w-2.5" />
        Local only
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-200/70">
      <Sparkles className="h-2.5 w-2.5" />
      AI-expanded
    </span>
  );
}

function NarrativeCard({
  field,
  value,
  onChange,
  textareaClass = "h-28",
  extraHint,
  className = "",
}) {
  const { title, detail } = splitVerbatimLabel(field.label);
  const fullDetail = [detail, field.helperText].filter(Boolean).join(" ");

  return (
    <div
      className={`flex flex-col rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs ${className}`}
    >
      <div className="mb-1.5">
        <label
          htmlFor={`field-${field.key}`}
          className="block text-sm font-semibold leading-snug text-slate-800"
        >
          {title}
        </label>
        {fullDetail && (
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{fullDetail}</p>
        )}
        {extraHint && (
          <p className="mt-0.5 text-[11px] italic text-teal-700">{extraHint}</p>
        )}
      </div>
      <textarea
        id={`field-${field.key}`}
        value={value}
        onChange={(e) => onChange(field.key, e.target.value)}
        placeholder={field.placeholder}
        className={`${inputClass} slim-scroll flex-1 resize-none text-[13px] leading-relaxed ${textareaClass}`}
      />
    </div>
  );
}

function getSection(id) {
  return REPORT_SECTIONS.find((s) => s.id === id);
}

export default function ReportForm({
  formData,
  activeTab,
  onChangeTab,
  viewMode,
  onChangeField,
  onChangeAppointments,
  onChangeFamilyVisits,
  onChangeRespite,
  onGenerate,
  validationErrors,
}) {
  const [activeApptIdx, setActiveApptIdx] = useState(0);
  const [activeVisitIdx, setActiveVisitIdx] = useState(0);
  const [activeRespiteIdx, setActiveRespiteIdx] = useState(0);
  const [visitsSubTab, setVisitsSubTab] = useState("family"); // used when in Split View

  const currentTabIndex = Math.max(
    0,
    FORM_TABS.findIndex((t) => t.id === activeTab)
  );
  const isFirstTab = currentTabIndex === 0;
  const isLastTab = currentTabIndex === FORM_TABS.length - 1;

  // Keep selected slot indices valid when data is loaded/cleared/removed
  useEffect(() => {
    const len = formData.appointments?.length || 0;
    if (len === 0 && activeApptIdx !== 0) setActiveApptIdx(0);
    else if (len > 0 && activeApptIdx >= len) setActiveApptIdx(len - 1);
  }, [formData.appointments?.length, activeApptIdx]);

  useEffect(() => {
    const len = Array.isArray(formData.family_visits) ? formData.family_visits.length : 0;
    if (len === 0 && activeVisitIdx !== 0) setActiveVisitIdx(0);
    else if (len > 0 && activeVisitIdx >= len) setActiveVisitIdx(len - 1);
  }, [formData.family_visits?.length, activeVisitIdx]);

  useEffect(() => {
    const len = formData.respite_relief?.length || 0;
    if (len === 0 && activeRespiteIdx !== 0) setActiveRespiteIdx(0);
    else if (len > 0 && activeRespiteIdx >= len) setActiveRespiteIdx(len - 1);
  }, [formData.respite_relief?.length, activeRespiteIdx]);

  // Keyboard shortcuts: Ctrl/Cmd+Enter to generate, Left/Right arrows outside inputs
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        onGenerate();
        return;
      }

      const tag = e.target?.tagName?.toLowerCase();
      const isEditable =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        e.target?.isContentEditable;
      if (isEditable || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "ArrowLeft" && currentTabIndex > 0) {
        e.preventDefault();
        onChangeTab(FORM_TABS[currentTabIndex - 1].id);
      } else if (e.key === "ArrowRight" && currentTabIndex < FORM_TABS.length - 1) {
        e.preventDefault();
        onChangeTab(FORM_TABS[currentTabIndex + 1].id);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentTabIndex, onChangeTab, onGenerate]);

  // Appointment handlers
  const handleAppointmentField = (idx, key, value) => {
    const next = formData.appointments.map((row, i) =>
      i === idx ? { ...row, [key]: value } : row
    );
    onChangeAppointments(next);
  };
  const handleAddAppointment = () => {
    const nextIdx = formData.appointments.length;
    onChangeAppointments([...formData.appointments, { ...EMPTY_APPOINTMENT }]);
    setActiveApptIdx(nextIdx);
  };
  const handleRemoveAppointment = (idx) => {
    const next = formData.appointments.filter((_, i) => i !== idx);
    onChangeAppointments(next);
    setActiveApptIdx(Math.max(0, Math.min(idx, next.length - 1)));
  };

  // Family visits handlers
  const visitEntries = Array.isArray(formData.family_visits) ? formData.family_visits : [];
  const handleFamilyVisitField = (idx, key, value) => {
    const next = visitEntries.map((row, i) => (i === idx ? { ...row, [key]: value } : row));
    onChangeFamilyVisits(next);
  };
  const handleAddFamilyVisit = () => {
    const nextIdx = visitEntries.length;
    onChangeFamilyVisits([...visitEntries, { ...EMPTY_FAMILY_VISIT }]);
    setActiveVisitIdx(nextIdx);
  };
  const handleRemoveFamilyVisit = (idx) => {
    const next = visitEntries.filter((_, i) => i !== idx);
    onChangeFamilyVisits(next);
    setActiveVisitIdx(Math.max(0, Math.min(idx, next.length - 1)));
  };

  // Respite handlers
  const respiteEntries = Array.isArray(formData.respite_relief) ? formData.respite_relief : [];
  const handleRespiteField = (idx, key, value) => {
    const next = respiteEntries.map((row, i) => (i === idx ? { ...row, [key]: value } : row));
    onChangeRespite(next);
  };
  const handleAddRespite = () => {
    const nextIdx = respiteEntries.length;
    onChangeRespite([...respiteEntries, { ...EMPTY_RESPITE }]);
    setActiveRespiteIdx(nextIdx);
  };
  const handleRemoveRespite = (idx) => {
    const next = respiteEntries.filter((_, i) => i !== idx);
    onChangeRespite(next);
    setActiveRespiteIdx(Math.max(0, Math.min(idx, next.length - 1)));
  };

  const monthUpper =
    (formData.month_year || "").trim().match(/^([A-Za-z]+)/)?.[1]?.toUpperCase() ||
    "[MONTH]";
  const visitCountSummary =
    visitEntries.length === 0
      ? `0 visits -> Date: NO VISITS FOR THE MONTH OF ${monthUpper}`
      : `${visitEntries.length} ${
          visitEntries.length === 1 ? "visit" : "visits"
        } -> ${visitEntries.length} ${
          visitEntries.length === 1 ? "VISIT" : "VISITS"
        } FOR THE MONTH OF ${monthUpper}`;

  const narrativeNamePreview = getNarrativeName(formData.child_name, formData.preferred_name);
  const routinesSection = getSection("routines");
  const devSection = getSection("developmental");
  const behaviorsSection = getSection("behaviors");
  const strengthsSection = getSection("strengths_achievements");
  const concernsSection = getSection("concerns");
  const schoolSection = getSection("school_daycare");
  const communitySection = getSection("community_involvement");
  const indigenousSection = getSection("indigenous_cultural");
  const apptSection = getSection("appointments");
  const visitsSection = getSection("family_visits");
  const respiteSection = getSection("respite_relief");
  const footerSection = getSection("footer");

  const isSplitView = viewMode === "split";

  const renderFamilyVisitsPanel = () => {
    const activeVisit = visitEntries[activeVisitIdx];
    return (
      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-800">
              {splitVerbatimLabel(visitsSection.heading).title}
            </h3>
            <p className="text-[11px] leading-snug text-slate-500">
              {splitVerbatimLabel(visitsSection.heading).detail}
            </p>
          </div>
          <ModeBadge type="local" />
        </div>

        <p className="mb-2.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          {visitCountSummary}
        </p>

        {/* Pill tabs */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          {visitEntries.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveVisitIdx(idx)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
                idx === activeVisitIdx
                  ? "bg-teal-700 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Visit {idx + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddFamilyVisit}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-teal-300 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>

        {!activeVisit ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
            <p className="text-xs text-slate-500">{visitsSection.emptyHint}</p>
            <button
              type="button"
              onClick={handleAddFamilyVisit}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Family Visit
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Family Visit #{activeVisitIdx + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveFamilyVisit(activeVisitIdx)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {visitsSection.cardFields.map((cf) => (
                <div key={cf.key} className={cf.span === 2 ? "sm:col-span-2" : ""}>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    {cf.label}
                  </label>
                  {cf.type === "textarea" ? (
                    <textarea
                      rows={2}
                      value={activeVisit[cf.key] || ""}
                      onChange={(e) =>
                        handleFamilyVisitField(activeVisitIdx, cf.key, e.target.value)
                      }
                      placeholder={cf.placeholder}
                      className={`${inputClass} resize-none`}
                    />
                  ) : (
                    <input
                      type="text"
                      value={activeVisit[cf.key] || ""}
                      onChange={(e) =>
                        handleFamilyVisitField(activeVisitIdx, cf.key, e.target.value)
                      }
                      placeholder={cf.placeholder}
                      className={inputClass}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderRespitePanel = () => {
    const activeRespite = respiteEntries[activeRespiteIdx];
    const headingParts = splitVerbatimLabel(respiteSection.heading);
    return (
      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-800">{headingParts.title}</h3>
            <p className="text-[11px] leading-snug text-slate-500">{headingParts.detail}</p>
          </div>
          <ModeBadge type="local" />
        </div>

        {/* Pill tabs */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          {respiteEntries.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveRespiteIdx(idx)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
                idx === activeRespiteIdx
                  ? "bg-teal-700 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Respite {idx + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddRespite}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-teal-300 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>

        {!activeRespite ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
            <p className="text-xs text-slate-500">
              No respite/relief entries added (outputs NONE in the .docx).
            </p>
            <button
              type="button"
              onClick={handleAddRespite}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Respite Entry
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Respite/Relief #{activeRespiteIdx + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveRespite(activeRespiteIdx)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {respiteSection.cardFields.map((cf) => (
                <div key={cf.key} className={cf.span === 2 ? "sm:col-span-2" : ""}>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    {cf.label}
                  </label>
                  {cf.type === "textarea" ? (
                    <textarea
                      rows={2}
                      value={activeRespite[cf.key] || ""}
                      onChange={(e) =>
                        handleRespiteField(activeRespiteIdx, cf.key, e.target.value)
                      }
                      placeholder={cf.placeholder}
                      className={`${inputClass} resize-none`}
                    />
                  ) : (
                    <input
                      type="text"
                      value={activeRespite[cf.key] || ""}
                      onChange={(e) =>
                        handleRespiteField(activeRespiteIdx, cf.key, e.target.value)
                      }
                      placeholder={cf.placeholder}
                      className={inputClass}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onGenerate();
      }}
      className="flex min-h-0 flex-1 flex-col bg-slate-50"
    >
      {/* Scrollable-if-needed Canvas (fits zero-scroll on 1366x768 & 1440x900) */}
      <div className="slim-scroll flex-1 overflow-y-auto p-4 lg:p-5">
        {/* TAB 1: Setup & Header */}
        {activeTab === "setup" && (
          <div className="mx-auto max-w-4xl space-y-4">
            {/* AI Writing Settings horizontal pill-card strip */}
            <div className="rounded-xl border border-teal-200/80 bg-teal-50/60 p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-teal-700" />
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-teal-900">
                    {AI_HELPER_SETTINGS.title}
                  </h2>
                </div>
                <ModeBadge type="ai" />
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {AI_HELPER_SETTINGS.fields.map((field) => (
                  <div key={field.key}>
                    <label
                      htmlFor={`field-${field.key}`}
                      className="mb-1 block text-xs font-medium text-teal-950"
                    >
                      {field.label}{" "}
                      {field.required && <span className="text-rose-500">*</span>}
                    </label>
                    {field.type === "select" ? (
                      <select
                        id={`field-${field.key}`}
                        value={formData[field.key] || "they/them"}
                        onChange={(e) => onChangeField(field.key, e.target.value)}
                        className={`${inputClass} bg-white`}
                      >
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <>
                        <input
                          id={`field-${field.key}`}
                          type="text"
                          value={formData[field.key] || ""}
                          onChange={(e) => onChangeField(field.key, e.target.value)}
                          placeholder={field.placeholder}
                          className={`${inputClass} bg-white ${
                            validationErrors[field.key]
                              ? "border-rose-400 focus:border-rose-500 focus-visible:ring-rose-500/40"
                              : ""
                          }`}
                        />
                        {validationErrors[field.key] && (
                          <p className="mt-1 text-[11px] font-medium text-rose-600">
                            {validationErrors[field.key]}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Header Metadata (Local only) */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800">
                    Report Header Metadata
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Local only — never sent to AI. Printed at the top of the ENVIROS report.
                  </p>
                </div>
                <ModeBadge type="local" />
              </div>

              <div className="grid gap-3.5 md:grid-cols-2">
                {HEADER_METADATA_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className={field.span === 2 ? "md:col-span-2" : ""}
                  >
                    <label
                      htmlFor={`field-${field.key}`}
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      {field.label}{" "}
                      {field.required && <span className="text-rose-500">*</span>}
                    </label>
                    <input
                      id={`field-${field.key}`}
                      type="text"
                      value={formData[field.key] || ""}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className={`${inputClass} ${
                        validationErrors[field.key]
                          ? "border-rose-400 focus:border-rose-500 focus-visible:ring-rose-500/40"
                          : ""
                      }`}
                    />
                    {validationErrors[field.key] && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        {validationErrors[field.key]}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Subtle Narrative Name Preview Strip */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Narrative name preview:{" "}
                  <strong className="font-semibold">
                    &ldquo;{narrativeNamePreview || "—"}&rdquo;
                  </strong>
                </span>
                <span className="text-emerald-300">|</span>
                <span>
                  Header name:{" "}
                  <strong className="font-semibold">
                    &ldquo;{formData.child_name.trim() || "—"}&rdquo;
                  </strong>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Routines (2x2 grid) */}
        {activeTab === "routines" && (
          <div className="mx-auto flex h-full max-w-5xl flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-800">
                  {splitVerbatimLabel(routinesSection.heading).title}
                </h2>
                <p className="text-xs text-slate-500">
                  {splitVerbatimLabel(routinesSection.heading).detail}
                </p>
              </div>
              <ModeBadge type="ai" />
            </div>

            <div className="grid gap-3.5 md:grid-cols-2">
              {routinesSection.fields.map((field) => (
                <NarrativeCard
                  key={field.key}
                  field={field}
                  value={formData[field.key] || ""}
                  onChange={onChangeField}
                  textareaClass={isSplitView ? "h-28" : "h-36"}
                />
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Developmental (2-col + full-width bottom) */}
        {activeTab === "developmental" && (
          <div className="mx-auto flex h-full max-w-5xl flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-800">
                  {splitVerbatimLabel(devSection.heading).title}
                </h2>
                <p className="text-xs text-slate-500">
                  {splitVerbatimLabel(devSection.heading).detail}
                </p>
              </div>
              <ModeBadge type="ai" />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {devSection.fields.map((field, idx) => (
                <NarrativeCard
                  key={field.key}
                  field={field}
                  value={formData[field.key] || ""}
                  onChange={onChangeField}
                  textareaClass={isSplitView ? "h-20" : "h-24"}
                  className={idx === 4 ? "md:col-span-2" : ""}
                />
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: Behavior & Notes */}
        {activeTab === "behavior" && (
          <div className="mx-auto flex h-full max-w-5xl flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">Behavior &amp; Notes</h2>
                <p className="text-xs text-slate-500">
                  All names and explicit dates are masked locally before AI expansion.
                </p>
              </div>
              <ModeBadge type="ai" />
            </div>

            <div className="grid gap-3.5 md:grid-cols-2">
              <NarrativeCard
                field={behaviorsSection.fields[0]}
                value={formData.behaviors || ""}
                onChange={onChangeField}
                textareaClass={isSplitView ? "h-28" : "h-36"}
                className="md:col-span-2"
              />
              <NarrativeCard
                field={strengthsSection.fields[0]}
                value={formData.strengths_achievements || ""}
                onChange={onChangeField}
                textareaClass={isSplitView ? "h-28" : "h-36"}
              />
              <NarrativeCard
                field={concernsSection.fields[0]}
                value={formData.concerns || ""}
                onChange={onChangeField}
                textareaClass={isSplitView ? "h-28" : "h-36"}
                extraHint="Leave blank to output NONE"
              />
            </div>
          </div>
        )}

        {/* TAB 5: School & Community */}
        {activeTab === "school" && (
          <div className="mx-auto flex h-full max-w-5xl flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  School &amp; Community
                </h2>
                <p className="text-xs text-slate-500">
                  Dates you include are automatically masked as <code>[DATE_n]</code> and restored
                  after generation.
                </p>
              </div>
              <ModeBadge type="ai" />
            </div>

            <div className="grid gap-3.5 md:grid-cols-2">
              <NarrativeCard
                field={schoolSection.fields[0]}
                value={formData.school_daycare || ""}
                onChange={onChangeField}
                textareaClass={isSplitView ? "h-24" : "h-32"}
                className="md:col-span-2"
              />
              <NarrativeCard
                field={communitySection.fields[0]}
                value={formData.community_involvement || ""}
                onChange={onChangeField}
                textareaClass={isSplitView ? "h-24" : "h-32"}
                extraHint={communitySection.helperText}
              />
              <NarrativeCard
                field={indigenousSection.fields[0]}
                value={formData.indigenous_cultural || ""}
                onChange={onChangeField}
                textareaClass={isSplitView ? "h-24" : "h-32"}
              />
            </div>
          </div>
        )}

        {/* TAB 6: Appointments */}
        {activeTab === "appointments" && (
          <div className="mx-auto max-w-5xl space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  {apptSection.heading}
                </h2>
                <p className="text-xs text-slate-500">
                  {apptSection.subheading} — {apptSection.subheadingHelper}
                </p>
              </div>
              <ModeBadge type="local" />
            </div>

            {/* Annual Dates 3-column single row */}
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:grid-cols-3">
              {apptSection.annualFields.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`field-${field.key}`}
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    {field.label}
                  </label>
                  <input
                    id={`field-${field.key}`}
                    type="text"
                    value={formData[field.key] || ""}
                    onChange={(e) => onChangeField(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>

            {/* Tabbed Appointment Slot Pills */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {formData.appointments.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveApptIdx(idx)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
                        idx === activeApptIdx
                          ? "bg-teal-700 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      Slot {idx + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddAppointment}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-teal-300 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Appointment
                  </button>
                </div>

                <span className="text-[11px] italic text-slate-400">
                  {apptSection.slotHint}
                </span>
              </div>

              {formData.appointments.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center">
                  <p className="text-xs text-slate-500">
                    No appointments added. All 5 standard slots will remain blank in the .docx.
                  </p>
                  <button
                    type="button"
                    onClick={handleAddAppointment}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Slot 1
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Appointment Slot #{activeApptIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAppointment(activeApptIdx)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Slot
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {apptSection.slotFields.map((sf) => (
                      <div key={sf.key} className={sf.span === 2 ? "sm:col-span-2" : ""}>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          {sf.label}
                        </label>
                        {sf.type === "textarea" ? (
                          <textarea
                            rows={2}
                            value={formData.appointments[activeApptIdx]?.[sf.key] || ""}
                            onChange={(e) =>
                              handleAppointmentField(activeApptIdx, sf.key, e.target.value)
                            }
                            placeholder={sf.placeholder}
                            className={`${inputClass} resize-none`}
                          />
                        ) : (
                          <input
                            type="text"
                            value={formData.appointments[activeApptIdx]?.[sf.key] || ""}
                            onChange={(e) =>
                              handleAppointmentField(activeApptIdx, sf.key, e.target.value)
                            }
                            placeholder={sf.placeholder}
                            className={inputClass}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: Visits & Respite */}
        {activeTab === "visits" && (
          <div className="mx-auto max-w-6xl space-y-3">
            {/* Sub-tab toggle when in Split View so neither column gets squished */}
            {isSplitView ? (
              <>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setVisitsSubTab("family")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                      visitsSubTab === "family"
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Family visits ({visitEntries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisitsSubTab("respite")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                      visitsSubTab === "respite"
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Respite/Relief ({respiteEntries.length})
                  </button>
                </div>
                {visitsSubTab === "family"
                  ? renderFamilyVisitsPanel()
                  : renderRespitePanel()}
              </>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {renderFamilyVisitsPanel()}
                {renderRespitePanel()}
              </div>
            )}
          </div>
        )}

        {/* TAB 8: Footer & Review */}
        {activeTab === "footer" && (
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  Footer &amp; Review
                </h2>
                <p className="text-xs text-slate-500">
                  Verify all sections before generating your report or downloading the .docx.
                </p>
              </div>
              <ModeBadge type="local" />
            </div>

            <div className="grid gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2">
              {footerSection.fields.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`field-${field.key}`}
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    {field.label}
                  </label>
                  <input
                    id={`field-${field.key}`}
                    type="text"
                    value={formData[field.key] || ""}
                    onChange={(e) => onChangeField(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className={inputClass}
                  />
                </div>
              ))}
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:col-span-2">
                <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{footerSection.signatureNote}</span>
              </div>
            </div>

            {/* Ready-to-Generate Summary Grid */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Ready-to-Generate Summary
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {FORM_TABS.slice(0, 7).map((tab, idx) => {
                  const status = getTabStatus(tab.id, formData, validationErrors);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onChangeTab(tab.id)}
                      className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition hover:border-teal-300 hover:bg-teal-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
                        status.hasError
                          ? "border-rose-200 bg-rose-50/60"
                          : status.complete
                            ? "border-emerald-200/80 bg-emerald-50/40"
                            : "border-slate-200 bg-slate-50/60"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {status.complete ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                          )}
                          <span className="truncate text-xs font-semibold text-slate-800">
                            {idx + 1}. {tab.label}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                              tab.mode === "local" ? "text-emerald-700" : "text-teal-700"
                            }`}
                          >
                            {tab.mode === "local" ? (
                              <>
                                <Lock className="h-2.5 w-2.5" /> Local only
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-2.5 w-2.5" /> AI-expanded
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200/80">
                        {status.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pinned Bottom Step Navigation Bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5">
        <button
          type="button"
          onClick={() => !isFirstTab && onChangeTab(FORM_TABS[currentTabIndex - 1].id)}
          disabled={isFirstTab}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Previous
        </button>

        <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
          <span className="font-semibold text-slate-700">
            Step {currentTabIndex + 1} of {FORM_TABS.length}
          </span>
          <span className="text-slate-300">•</span>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
            <Lock className="h-3 w-3" />
            Names &amp; structured details stay local
          </span>
        </div>

        <button
          type="button"
          onClick={() => !isLastTab && onChangeTab(FORM_TABS[currentTabIndex + 1].id)}
          disabled={isLastTab}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </form>
  );
}

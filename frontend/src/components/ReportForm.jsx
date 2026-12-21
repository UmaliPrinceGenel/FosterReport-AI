import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  AI_HELPER_SETTINGS,
  HEADER_METADATA_FIELDS,
  REPORT_SECTIONS,
  REPORT_TITLE_DIVIDER,
} from "../data/reportQuestions";
import { EMPTY_APPOINTMENT, EMPTY_FAMILY_VISIT, EMPTY_RESPITE } from "../data/sampleNotes";

function Badge({ label }) {
  const isLocal = label.toLowerCase().includes("local");
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        isLocal
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
          : "bg-teal-50 text-teal-800 ring-1 ring-teal-200/70"
      }`}
    >
      {label}
    </span>
  );
}

function CollapsibleSection({
  id,
  title,
  helperText,
  badge,
  count,
  defaultOpen = false,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={`section-${id}`}
        className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-semibold leading-snug text-slate-800 sm:text-sm">
              {title}
            </h2>
            {badge && <Badge label={badge} />}
            {count !== undefined && count > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                {count}
              </span>
            )}
          </div>
          {helperText && (
            <p className="text-[11px] leading-snug text-slate-500 italic">{helperText}</p>
          )}
        </div>
        {open ? (
          <ChevronUp className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        )}
      </button>

      {open && (
        <div
          id={`section-${id}`}
          className="space-y-4 border-t border-slate-100 px-4 py-4"
        >
          {children}
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20";

export default function ReportForm({
  formData,
  onChangeField,
  onChangeAppointments,
  onChangeFamilyVisits,
  onChangeRespite,
  onGenerate,
  onLoadSample,
  onReset,
  isGenerating,
  validationErrors,
}) {
  const handleAppointmentField = (idx, key, value) => {
    const next = formData.appointments.map((row, i) =>
      i === idx ? { ...row, [key]: value } : row
    );
    onChangeAppointments(next);
  };

  const handleAddAppointment = () => {
    onChangeAppointments([...formData.appointments, { ...EMPTY_APPOINTMENT }]);
  };

  const handleRemoveAppointment = (idx) => {
    onChangeAppointments(formData.appointments.filter((_, i) => i !== idx));
  };

  const handleFamilyVisitField = (idx, key, value) => {
    const current = Array.isArray(formData.family_visits) ? formData.family_visits : [];
    const next = current.map((row, i) => (i === idx ? { ...row, [key]: value } : row));
    onChangeFamilyVisits(next);
  };

  const handleAddFamilyVisit = () => {
    const current = Array.isArray(formData.family_visits) ? formData.family_visits : [];
    onChangeFamilyVisits([...current, { ...EMPTY_FAMILY_VISIT }]);
  };

  const handleRemoveFamilyVisit = (idx) => {
    const current = Array.isArray(formData.family_visits) ? formData.family_visits : [];
    onChangeFamilyVisits(current.filter((_, i) => i !== idx));
  };

  const handleRespiteField = (idx, key, value) => {
    const next = formData.respite_relief.map((row, i) =>
      i === idx ? { ...row, [key]: value } : row
    );
    onChangeRespite(next);
  };

  const handleAddRespite = () => {
    onChangeRespite([...formData.respite_relief, { ...EMPTY_RESPITE }]);
  };

  const handleRemoveRespite = (idx) => {
    onChangeRespite(formData.respite_relief.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onGenerate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-800">Caregiver Notes Input</h1>
          <p className="text-xs text-slate-500">
            Exact ENVIROS template order &amp; questions. Short notes expand into polished prose.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 shadow-sm transition hover:bg-teal-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Sample Data
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* App-Only AI Helper Bar (clearly separated from printed report fields) */}
      <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-teal-700" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-teal-900">
            {AI_HELPER_SETTINGS.title}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {AI_HELPER_SETTINGS.fields.map((field) => (
            <div key={field.key} className={field.span === 2 ? "sm:col-span-2" : ""}>
              <label
                htmlFor={`field-${field.key}`}
                className="mb-1 block text-xs font-medium text-teal-950"
              >
                {field.label} {field.required && <span className="text-rose-500">*</span>}
              </label>
              {field.type === "select" ? (
                <select
                  id={`field-${field.key}`}
                  value={formData[field.key] || "they/them"}
                  onChange={(e) => onChangeField(field.key, e.target.value)}
                  className={inputClass}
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
                    value={formData[field.key]}
                    onChange={(e) => onChangeField(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className={`${inputClass} ${
                      validationErrors[field.key]
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                        : ""
                    }`}
                  />
                  {validationErrors[field.key] && (
                    <p className="mt-1 text-xs text-rose-600">{validationErrors[field.key]}</p>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Header Metadata (Local only — never sent to AI) */}
      <CollapsibleSection
        id="metadata"
        title="Report Header Metadata"
        badge="Local only"
        defaultOpen={true}
      >
        <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-medium text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>Local only — never sent to AI.</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {HEADER_METADATA_FIELDS.map((field) => (
            <div
              key={field.key}
              className={field.span === 2 ? "sm:col-span-2" : ""}
            >
              <label
                htmlFor={`field-${field.key}`}
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {field.label} {field.required && <span className="text-rose-500">*</span>}
              </label>
              <input
                id={`field-${field.key}`}
                type="text"
                value={formData[field.key]}
                onChange={(e) => onChangeField(field.key, e.target.value)}
                placeholder={field.placeholder}
                className={`${inputClass} ${
                  validationErrors[field.key]
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                    : ""
                }`}
              />
              {validationErrors[field.key] && (
                <p className="mt-1 text-xs text-rose-600">{validationErrors[field.key]}</p>
              )}
            </div>
          ))}
        </div>
      </CollapsibleSection>

      {/* Visual Document Title Divider (matches template layout) */}
      <div className="flex items-center gap-3 py-1" aria-hidden="true">
        <div className="h-px flex-1 bg-slate-300" />
        <span className="text-sm font-bold tracking-tight text-slate-800">
          {REPORT_TITLE_DIVIDER}
        </span>
        <div className="h-px flex-1 bg-slate-300" />
      </div>

      {/* Sections 1–12 in exact ENVIROS document order */}
      {REPORT_SECTIONS.map((section) => {
        if (section.kind === "narrative-group") {
          return (
            <CollapsibleSection
              key={section.id}
              id={section.id}
              title={section.heading}
              helperText={section.helperText}
              badge={section.badge}
              defaultOpen={section.id === "routines"}
            >
              {section.fields.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`field-${field.key}`}
                    className="mb-1 block text-xs font-medium text-slate-800"
                  >
                    {field.label}
                  </label>
                  <textarea
                    id={`field-${field.key}`}
                    rows={field.rows || 3}
                    value={formData[field.key]}
                    onChange={(e) => onChangeField(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className={`${inputClass} resize-y`}
                  />
                </div>
              ))}
            </CollapsibleSection>
          );
        }

        if (section.kind === "narrative-single") {
          const field = section.fields[0];
          return (
            <CollapsibleSection
              key={section.id}
              id={section.id}
              title={section.heading}
              helperText={section.helperText}
              badge={section.badge}
              defaultOpen={false}
            >
              <div>
                <label
                  htmlFor={`field-${field.key}`}
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  {field.label}
                </label>
                {field.helperText && (
                  <p className="mb-1.5 text-[11px] italic text-slate-500">
                    {field.helperText}
                  </p>
                )}
                <textarea
                  id={`field-${field.key}`}
                  rows={field.rows || 3}
                  value={formData[field.key]}
                  onChange={(e) => onChangeField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className={`${inputClass} resize-y`}
                />
              </div>
            </CollapsibleSection>
          );
        }

        if (section.kind === "appointments") {
          return (
            <CollapsibleSection
              key={section.id}
              id={section.id}
              title={section.heading}
              badge={section.badge}
              count={formData.appointments.length}
              defaultOpen={false}
            >
              <div className="grid gap-3 sm:grid-cols-3">
                {section.annualFields.map((field) => (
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
                      value={formData[field.key]}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800">{section.subheading}</p>
                    <p className="text-[11px] text-slate-500">{section.subheadingHelper}</p>
                    <p className="mt-0.5 text-[11px] italic text-slate-400">
                      {section.slotHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddAppointment}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Appointment
                  </button>
                </div>

                {formData.appointments.length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                    No appointments added. All 5 standard slots will remain blank in the .docx.
                  </p>
                )}

                {formData.appointments.map((appt, idx) => (
                  <div
                    key={idx}
                    className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Appointment Slot #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAppointment(idx)}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {section.slotFields.map((sf) => (
                        <div key={sf.key} className={sf.span === 2 ? "sm:col-span-2" : ""}>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">
                            {sf.label}
                          </label>
                          {sf.type === "textarea" ? (
                            <textarea
                              rows={2}
                              value={appt[sf.key] || ""}
                              onChange={(e) =>
                                handleAppointmentField(idx, sf.key, e.target.value)
                              }
                              placeholder={sf.placeholder}
                              className={inputClass}
                            />
                          ) : (
                            <input
                              type="text"
                              value={appt[sf.key] || ""}
                              onChange={(e) =>
                                handleAppointmentField(idx, sf.key, e.target.value)
                              }
                              placeholder={sf.placeholder}
                              className={inputClass}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          );
        }

        if (section.kind === "family-visits") {
          const visitEntries = Array.isArray(formData.family_visits)
            ? formData.family_visits
            : [];
          const monthUpper =
            (formData.month_year || "").trim().match(/^([A-Za-z]+)/)?.[1]?.toUpperCase() ||
            "[MONTH]";
          const countHint =
            visitEntries.length === 0
              ? `0 visits -> outputs "Date: NO VISITS FOR THE MONTH OF ${monthUpper}"`
              : `${visitEntries.length} ${
                  visitEntries.length === 1 ? "visit" : "visits"
                } -> outputs "${visitEntries.length} ${
                  visitEntries.length === 1 ? "VISIT" : "VISITS"
                } FOR THE MONTH OF ${monthUpper}"`;

          return (
            <CollapsibleSection
              key={section.id}
              id={section.id}
              title={section.heading}
              badge={section.badge}
              count={visitEntries.length}
              defaultOpen={false}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  {countHint}
                </p>
                <button
                  type="button"
                  onClick={handleAddFamilyVisit}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Family Visit
                </button>
              </div>

              {visitEntries.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                  {section.emptyHint}
                </p>
              )}

              {visitEntries.map((visit, idx) => (
                <div
                  key={idx}
                  className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Family Visit #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFamilyVisit(idx)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {section.cardFields.map((cf) => (
                      <div key={cf.key} className={cf.span === 2 ? "sm:col-span-2" : ""}>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          {cf.label}
                        </label>
                        {cf.type === "textarea" ? (
                          <textarea
                            rows={2}
                            value={visit[cf.key] || ""}
                            onChange={(e) =>
                              handleFamilyVisitField(idx, cf.key, e.target.value)
                            }
                            placeholder={cf.placeholder}
                            className={inputClass}
                          />
                        ) : (
                          <input
                            type="text"
                            value={visit[cf.key] || ""}
                            onChange={(e) =>
                              handleFamilyVisitField(idx, cf.key, e.target.value)
                            }
                            placeholder={cf.placeholder}
                            className={inputClass}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CollapsibleSection>
          );
        }

        if (section.kind === "respite") {
          return (
            <CollapsibleSection
              key={section.id}
              id={section.id}
              title={section.heading}
              badge={section.badge}
              count={formData.respite_relief.length}
              defaultOpen={false}
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddRespite}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Respite/Relief Entry
                </button>
              </div>

              {formData.respite_relief.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                  No respite/relief entries added (outputs NONE in the .docx).
                </p>
              )}

              {formData.respite_relief.map((entry, idx) => (
                <div
                  key={idx}
                  className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Respite/Relief Entry #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRespite(idx)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {section.cardFields.map((cf) => (
                      <div key={cf.key} className={cf.span === 2 ? "sm:col-span-2" : ""}>
                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                          {cf.label}
                        </label>
                        {cf.type === "textarea" ? (
                          <textarea
                            rows={2}
                            value={entry[cf.key] || ""}
                            onChange={(e) =>
                              handleRespiteField(idx, cf.key, e.target.value)
                            }
                            placeholder={cf.placeholder}
                            className={inputClass}
                          />
                        ) : (
                          <input
                            type="text"
                            value={entry[cf.key] || ""}
                            onChange={(e) =>
                              handleRespiteField(idx, cf.key, e.target.value)
                            }
                            placeholder={cf.placeholder}
                            className={inputClass}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CollapsibleSection>
          );
        }

        if (section.kind === "footer") {
          return (
            <CollapsibleSection
              key={section.id}
              id={section.id}
              title={section.heading}
              badge={section.badge}
              defaultOpen={false}
            >
              <div className="grid gap-3.5 sm:grid-cols-2">
                {section.fields.map((field) => (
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
                      value={formData[field.key]}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                {section.signatureNote}
              </p>
            </CollapsibleSection>
          );
        }

        return null;
      })}

      {/* Primary Submit */}
      <div className="sticky bottom-4 z-10 pt-1">
        <button
          type="submit"
          disabled={isGenerating}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating ENVIROS Monthly Report...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate Monthly Report
            </>
          )}
        </button>
      </div>
    </form>
  );
}

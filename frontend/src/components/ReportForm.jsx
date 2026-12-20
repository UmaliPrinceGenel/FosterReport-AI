import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  EMPTY_APPOINTMENT,
  EMPTY_RESPITE,
  REPORT_SECTIONS_META,
} from "../data/sampleNotes";

function CollapsibleSection({ id, title, description, defaultOpen = false, badge, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={`section-${id}`}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50"
      >
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
            {badge !== undefined && badge > 0 && (
              <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
          )}
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        )}
      </button>

      {open && (
        <div
          id={`section-${id}`}
          className="border-t border-slate-100 px-4 py-4 space-y-4"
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
            Enter short, casual notes — FosterReport AI expands them into polished monthly prose.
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

      {/* Header Metadata */}
      <CollapsibleSection
        id="metadata"
        title="Report Header & Child Information"
        description="Local only — never sent to AI. Only age/stage and pronouns are sent with masked notes."
        defaultOpen={true}
      >
        <div className="mb-1 flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-medium text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>Local only — never sent to AI.</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Month / Year <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.month_year}
              onChange={(e) => onChangeField("month_year", e.target.value)}
              placeholder="e.g., October 2026"
              className={`${inputClass} ${
                validationErrors.month_year ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""
              }`}
            />
            {validationErrors.month_year && (
              <p className="mt-1 text-xs text-rose-600">{validationErrors.month_year}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Child&apos;s Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.child_name}
              onChange={(e) => onChangeField("child_name", e.target.value)}
              placeholder="First name or placeholder alias"
              className={`${inputClass} ${
                validationErrors.child_name ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""
              }`}
            />
            {validationErrors.child_name && (
              <p className="mt-1 text-xs text-rose-600">{validationErrors.child_name}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Child&apos;s Age / Developmental Stage <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.child_age_stage}
              onChange={(e) => onChangeField("child_age_stage", e.target.value)}
              placeholder='e.g., "17 months / toddler" or "4 years / preschooler"'
              className={`${inputClass} ${
                validationErrors.child_age_stage ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""
              }`}
            />
            {validationErrors.child_age_stage && (
              <p className="mt-1 text-xs text-rose-600">{validationErrors.child_age_stage}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="field-pronouns"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Pronouns
            </label>
            <select
              id="field-pronouns"
              value={formData.pronouns || "they/them"}
              onChange={(e) => onChangeField("pronouns", e.target.value)}
              className={inputClass}
            >
              <option value="they/them">they / them</option>
              <option value="he/him">he / him</option>
              <option value="she/her">she / her</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Foster Home / Foster Parents
            </label>
            <input
              type="text"
              value={formData.foster_home_parents}
              onChange={(e) => onChangeField("foster_home_parents", e.target.value)}
              placeholder="e.g., Jordan Sample & Taylor Example"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Support Worker
            </label>
            <input
              type="text"
              value={formData.support_worker}
              onChange={(e) => onChangeField("support_worker", e.target.value)}
              placeholder="Support worker name"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Case Worker
            </label>
            <input
              type="text"
              value={formData.case_worker}
              onChange={(e) => onChangeField("case_worker", e.target.value)}
              placeholder="Case worker name"
              className={inputClass}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Narrative Groups (1–8) */}
      {REPORT_SECTIONS_META.map((group, groupIndex) => (
        <CollapsibleSection
          key={group.id}
          id={group.id}
          title={group.title}
          description={group.description}
          defaultOpen={groupIndex === 0}
        >
          {group.fields.map((field) => (
            <div key={field.key}>
              <label
                htmlFor={`field-${field.key}`}
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                {field.label}
              </label>
              <textarea
                id={`field-${field.key}`}
                rows={3}
                value={formData[field.key]}
                onChange={(e) => onChangeField(field.key, e.target.value)}
                placeholder={field.placeholder}
                className={`${inputClass} resize-y`}
              />
            </div>
          ))}
        </CollapsibleSection>
      ))}

      {/* Structured / Exact-Copy Sections */}
      <CollapsibleSection
        id="medical-appointments"
        title="9. Annual Health Dates & Appointments"
        description="Exact-copy fields — dates, contacts, and outcomes are never altered by AI."
        defaultOpen={false}
        badge={formData.appointments.length}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Annual Medical Date
            </label>
            <input
              type="text"
              value={formData.annual_medical_date}
              onChange={(e) => onChangeField("annual_medical_date", e.target.value)}
              placeholder="YYYY-MM-DD"
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Annual Dental Date
            </label>
            <input
              type="text"
              value={formData.annual_dental_date}
              onChange={(e) => onChangeField("annual_dental_date", e.target.value)}
              placeholder="YYYY-MM-DD"
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Annual Optical Date
            </label>
            <input
              type="text"
              value={formData.annual_optical_date}
              onChange={(e) => onChangeField("annual_optical_date", e.target.value)}
              placeholder="YYYY-MM-DD"
              className={inputClass}
            />
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">Appointments Log</p>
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
              No appointments added yet. Click &ldquo;Add Appointment&rdquo; if needed.
            </p>
          )}

          {formData.appointments.map((appt, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Appointment #{idx + 1}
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
                <input
                  type="text"
                  value={appt.date}
                  onChange={(e) => handleAppointmentField(idx, "date", e.target.value)}
                  placeholder="Date (e.g., 2026-10-12)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={appt.name}
                  onChange={(e) => handleAppointmentField(idx, "name", e.target.value)}
                  placeholder="Clinic / Provider Name"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={appt.phone}
                  onChange={(e) => handleAppointmentField(idx, "phone", e.target.value)}
                  placeholder="Phone (e.g., 555-0142)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={appt.address}
                  onChange={(e) => handleAppointmentField(idx, "address", e.target.value)}
                  placeholder="Address"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={appt.appointment_type}
                  onChange={(e) =>
                    handleAppointmentField(idx, "appointment_type", e.target.value)
                  }
                  placeholder="Type (e.g., Well-Child Checkup)"
                  className={`${inputClass} sm:col-span-2`}
                />
                <textarea
                  rows={2}
                  value={appt.results_comments}
                  onChange={(e) =>
                    handleAppointmentField(idx, "results_comments", e.target.value)
                  }
                  placeholder="Results / Comments"
                  className={`${inputClass} sm:col-span-2`}
                />
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSection>

      {/* Family Visits & Respite */}
      <CollapsibleSection
        id="visits-respite"
        title="10–11. Family Visits & Respite / Relief"
        description="Blank family visits automatically output: NO VISITS FOR THE MONTH OF [MONTH]."
        defaultOpen={false}
        badge={formData.respite_relief.length}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            10. Family Visits
          </label>
          <textarea
            rows={2}
            value={formData.family_visits}
            onChange={(e) => onChangeField("family_visits", e.target.value)}
            placeholder="Leave blank or enter 'none' if no visits occurred this month..."
            className={inputClass}
          />
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">11. Respite / Relief Care</p>
            <button
              type="button"
              onClick={handleAddRespite}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Respite Entry
            </button>
          </div>

          {formData.respite_relief.length === 0 && (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
              No respite / relief care entries added.
            </p>
          )}

          {formData.respite_relief.map((entry, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Respite Entry #{idx + 1}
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
                <input
                  type="text"
                  value={entry.date}
                  onChange={(e) => handleRespiteField(idx, "date", e.target.value)}
                  placeholder="Date (e.g., 2026-10-18)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={entry.schedule_details}
                  onChange={(e) =>
                    handleRespiteField(idx, "schedule_details", e.target.value)
                  }
                  placeholder="Schedule details (times / overnight)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={entry.provider_name}
                  onChange={(e) => handleRespiteField(idx, "provider_name", e.target.value)}
                  placeholder="Provider Name"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={entry.phone}
                  onChange={(e) => handleRespiteField(idx, "phone", e.target.value)}
                  placeholder="Phone (e.g., 555-0199)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={entry.address}
                  onChange={(e) => handleRespiteField(idx, "address", e.target.value)}
                  placeholder="Address"
                  className={`${inputClass} sm:col-span-2`}
                />
                <textarea
                  rows={2}
                  value={entry.behaviors_noted}
                  onChange={(e) =>
                    handleRespiteField(idx, "behaviors_noted", e.target.value)
                  }
                  placeholder="Behaviors noted during respite"
                  className={`${inputClass} sm:col-span-2`}
                />
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSection>

      {/* Footer / Signature */}
      <CollapsibleSection
        id="footer"
        title="Report Date & Signatures"
        description="Defaults report date to Month / Year if left blank."
        defaultOpen={false}
      >
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Report Date
            </label>
            <input
              type="text"
              value={formData.report_date}
              onChange={(e) => onChangeField("report_date", e.target.value)}
              placeholder="Defaults to Month / Year"
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Foster Parent(s) Signature Name(s)
            </label>
            <input
              type="text"
              value={formData.foster_parents_signature_names}
              onChange={(e) =>
                onChangeField("foster_parents_signature_names", e.target.value)
              }
              placeholder="e.g., Jordan Sample & Taylor Example"
              className={inputClass}
            />
          </div>
        </div>
      </CollapsibleSection>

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

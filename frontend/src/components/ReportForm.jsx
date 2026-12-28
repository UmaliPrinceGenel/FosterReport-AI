import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Circle,
  Cpu,
  Eraser,
  HelpCircle,
  Lock,
  PenLine,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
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
import {
  LENGTH_OPTIONS,
  getLengthLabel,
  getLengthRange,
} from "../data/lengthOptions";
import { getNarrativeName } from "../utils/privacyMask";
import { formatWordCount } from "../utils/textFormat";
import AutoGrowTextarea from "./AutoGrowTextarea";
import FormattingToolbar, { handleFormattingKeyDown } from "./FormattingToolbar";
import LengthExamplesModal from "./LengthExamplesModal";
import SettingsGuideModal from "./SettingsGuideModal";

const AI_PLACEHOLDER_OVERRIDES = {
  child_age_stage: "e.g., 17 months / toddler",
  preferred_name: "Auto: first word",
};

const THINKING_LEVEL_OPTIONS = [
  {
    id: "low",
    label: "Low",
    hint: "Fastest",
    title: "Fastest · fewest thinking tokens (recommended for routine notes)",
  },
  {
    id: "medium",
    label: "Medium",
    hint: "Balanced",
    title: "Balanced · tighter rule-following on dense or multi-date logs",
  },
  {
    id: "high",
    label: "High",
    hint: "Slower · deep check",
    title: "Slowest · deepest reasoning (uses more tokens; higher timeout risk)",
  },
];

function isFilledStr(val) {
  return typeof val === "string" && val.trim().length > 0;
}

function hasTabInput(tabId, formData) {
  switch (tabId) {
    case "setup":
      return (
        (formData.pronouns && formData.pronouns !== "they/them") ||
        [
          formData.child_age_stage,
          formData.preferred_name,
          formData.month_year,
          formData.child_name,
          formData.foster_home_parents,
          formData.support_worker,
          formData.case_worker,
        ].some(isFilledStr)
      );
    case "routines":
      return [
        formData.hygiene,
        formData.toileting,
        formData.eating_nutrition,
        formData.sleeping,
      ].some(isFilledStr);
    case "developmental":
      return [
        formData.fine_gross_motor,
        formData.movement,
        formData.communication,
        formData.problem_solving,
        formData.personal_social,
      ].some(isFilledStr);
    case "behavior":
      return [
        formData.behaviors,
        formData.strengths_achievements,
        formData.concerns,
      ].some(isFilledStr);
    case "school":
      return [
        formData.school_daycare,
        formData.community_involvement,
        formData.indigenous_cultural,
      ].some(isFilledStr);
    case "appointments": {
      const hasAnnual = [
        formData.annual_medical_date,
        formData.annual_dental_date,
        formData.annual_optical_date,
      ].some(isFilledStr);
      const hasSlotData =
        Array.isArray(formData.appointments) &&
        formData.appointments.some((row) => Object.values(row || {}).some(isFilledStr));
      return hasAnnual || hasSlotData;
    }
    case "visits":
      return (
        (Array.isArray(formData.family_visits) && formData.family_visits.length > 0) ||
        (Array.isArray(formData.respite_relief) && formData.respite_relief.length > 0)
      );
    case "footer":
      return [formData.report_date, formData.foster_parents_signature_names].some(isFilledStr);
    default:
      return false;
  }
}

function ClearSectionControl({
  hasContent,
  isConfirming,
  isPaused,
  onHoverChange,
  onStartConfirm,
  onConfirm,
  onCancel,
}) {
  if (!hasContent) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex h-7 shrink-0 cursor-not-allowed items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-transparent px-2 text-[11px] font-medium text-[var(--text-muted)] opacity-45"
      >
        <Eraser className="h-3 w-3 shrink-0" />
        Clear section
      </button>
    );
  }

  if (isConfirming) {
    return (
      <div
        onMouseEnter={() => onHoverChange?.(true)}
        onMouseLeave={() => onHoverChange?.(false)}
        className="animate-fade-slide-up relative inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-lg border border-[var(--semantic-rose-border)] bg-[var(--semantic-rose-bg)] py-1 pl-2.5 pr-1 text-[11px]"
      >
        <span className="font-medium text-[var(--semantic-rose)]">
          Clear this section?
        </span>
        <button
          type="button"
          onClick={onConfirm}
          className="btn-destructive fr-btn-press inline-flex h-[30px] items-center rounded-md border border-[var(--semantic-rose-border)] bg-rose-500/15 px-2.5 text-[11px] font-semibold text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--semantic-rose)]"
        >
          Confirm
        </button>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel clear section"
          title="Cancel (Esc)"
          className="clear-cancel-btn inline-flex min-h-[30px] min-w-[30px] items-center justify-center rounded-md text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
        >
          <X className="h-4 w-4" strokeWidth={2.25} />
        </button>
        <span
          aria-hidden="true"
          className="countdown-bar absolute bottom-0 left-0 h-[2px] w-full bg-[var(--semantic-rose)]/70"
          style={{
            animationDuration: "3500ms",
            animationPlayState: isPaused ? "paused" : "running",
          }}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onStartConfirm}
      className="btn-ghost fr-btn-press inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-transparent px-2 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--semantic-rose-border)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
    >
      <Eraser className="h-3 w-3 shrink-0" />
      Clear section
    </button>
  );
}

function FocusFormattedInput({
  id,
  value,
  onChangeValue,
  placeholder,
  type = "text",
  className = "fr-input h-9 text-[13px]",
}) {
  const inputRef = useRef(null);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="space-y-1">
      {isFocused && (
        <FormattingToolbar
          textareaRef={inputRef}
          value={value}
          onChangeValue={onChangeValue}
        />
      )}
      {type === "textarea" ? (
        <AutoGrowTextarea
          ref={inputRef}
          id={id}
          value={value}
          onChange={(e) => onChangeValue(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={(e) =>
            handleFormattingKeyDown(e, inputRef, value, onChangeValue)
          }
          placeholder={placeholder}
          emptyMinHeight={56}
          minHeight={72}
          maxHeight={240}
          className={className}
        />
      ) : (
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChangeValue(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={(e) =>
            handleFormattingKeyDown(e, inputRef, value, onChangeValue)
          }
          placeholder={placeholder}
          className={className}
        />
      )}
    </div>
  );
}

function ModeBadge({ type }) {
  if (type === "local") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--semantic-emerald-border)] bg-[var(--semantic-emerald-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--semantic-emerald)]">
        <Lock className="h-2.5 w-2.5" />
        Local only
      </span>
    );
  }
  if (type === "ai-only") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-text)]">
        AI-only
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
      <PenLine className="h-2.5 w-2.5 text-[var(--accent-text)]" />
      AI-expanded
    </span>
  );
}

function NarrativeCard({
  field,
  value,
  onChange,
  minHeight = 84,
  emptyMinHeight = 60,
  extraHint,
  inlineBadge,
  defaultLength = "auto",
  sectionOverride,
  onChangeSectionLength,
  className = "",
}) {
  const textareaRef = useRef(null);
  const [isFocused, setIsFocused] = useState(false);

  const { title, detail } = splitVerbatimLabel(field.label);
  const fullDetail = [detail, field.helperText].filter(Boolean).join(" ");
  const isOverridden = Boolean(sectionOverride && sectionOverride !== defaultLength);
  const selectValue = isOverridden ? sectionOverride : "default";
  const effectiveMode = isOverridden ? sectionOverride : defaultLength;
  const tooltipText = `Output length: ${getLengthLabel(effectiveMode)} — ${getLengthRange(effectiveMode)}`;
  const wordCount = (value || "").trim().split(/\s+/).filter(Boolean).length;
  const isAutoCapped =
    wordCount > 0 &&
    ((wordCount <= 6 && (effectiveMode === "medium" || effectiveMode === "long")) ||
      (wordCount >= 7 && wordCount <= 20 && effectiveMode === "long"));

  return (
    <div
      className={`flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-card)] transition-colors hover:border-[var(--border-hover)] ${className}`}
    >
      <div className="mb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <label
            htmlFor={`field-${field.key}`}
            className="min-w-0 flex-1 text-sm font-semibold leading-snug text-[var(--text-primary)]"
          >
            {title}
          </label>
          <div className="flex shrink-0 items-center gap-1.5">
            {inlineBadge && (
              <span className="inline-flex shrink-0 items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                {inlineBadge}
              </span>
            )}
            <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
              {formatWordCount(value)}
            </span>
            {onChangeSectionLength && (
              <select
                aria-label={`Output length for ${title}`}
                title={tooltipText}
                value={selectValue}
                onChange={(e) => onChangeSectionLength(field.key, e.target.value)}
                className={`h-6 shrink-0 cursor-pointer rounded-md border px-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                  isOverridden
                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:border-[var(--border-hover)] hover:text-[var(--text-secondary)]"
                }`}
              >
                <option value="default">Default ({getLengthLabel(defaultLength)})</option>
                {defaultLength !== "auto" && <option value="auto">Auto</option>}
                {defaultLength !== "short" && <option value="short">Short</option>}
                {defaultLength !== "medium" && <option value="medium">Medium</option>}
                {defaultLength !== "long" && <option value="long">Long</option>}
              </select>
            )}
          </div>
        </div>
        {fullDetail && (
          <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
            {fullDetail}
          </p>
        )}
        {extraHint && (
          <p className="mt-0.5 text-[11px] italic text-[var(--accent-text)]">{extraHint}</p>
        )}
      </div>
      {isFocused && (
        <div className="mb-1.5">
          <FormattingToolbar
            textareaRef={textareaRef}
            value={value}
            onChangeValue={(nextVal) => onChange(field.key, nextVal)}
          />
        </div>
      )}
      <AutoGrowTextarea
        ref={textareaRef}
        id={`field-${field.key}`}
        value={value}
        onChange={(e) => onChange(field.key, e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={(e) =>
          handleFormattingKeyDown(e, textareaRef, value, (nextVal) =>
            onChange(field.key, nextVal)
          )
        }
        placeholder={field.placeholder}
        emptyMinHeight={emptyMinHeight}
        minHeight={minHeight}
        maxHeight={240}
        className="fr-input slim-scroll text-sm leading-relaxed"
      />
      {isAutoCapped && (
        <p className="mt-1.5 text-[10px] leading-snug text-[var(--text-muted)]">
          Brief note — length auto-capped to avoid invented details
        </p>
      )}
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
  onChangeDefaultLength,
  onChangeSectionLength,
  onResetAllLengthOverrides,
  modelCatalog,
  modelChoice = "primary",
  autoFallback = true,
  thinkingLevel = "low",
  onChangeModelChoice,
  onChangeAutoFallback,
  onChangeThinkingLevel,
  onApplyCombo,
  onChangeAppointments,
  onChangeFamilyVisits,
  onChangeRespite,
  onClearSection,
  onGenerate,
  validationErrors,
}) {
  const [activeApptIdx, setActiveApptIdx] = useState(0);
  const [activeVisitIdx, setActiveVisitIdx] = useState(0);
  const [activeRespiteIdx, setActiveRespiteIdx] = useState(0);
  const [visitsSubTab, setVisitsSubTab] = useState("family"); // used when in Split View
  const [confirmClearTab, setConfirmClearTab] = useState(null);
  const [isConfirmHovered, setIsConfirmHovered] = useState(false);
  const [showLengthExamples, setShowLengthExamples] = useState(false);
  const [settingsGuideState, setSettingsGuideState] = useState({
    open: false,
    tab: "combos",
  });
  const confirmTimerRef = useRef(null);
  const confirmStartedAtRef = useRef(0);
  const confirmRemainingRef = useRef(3500);
  const formScrollRef = useRef(null);

  const defaultLength = formData.defaultLength || "auto";
  const sectionLengths = formData.sectionLengths || {};
  const overrideCount = Object.keys(sectionLengths).length;

  const clearConfirmTimer = () => {
    if (confirmTimerRef.current) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
  };

  const scheduleConfirmTimeout = (ms) => {
    clearConfirmTimer();
    confirmStartedAtRef.current = Date.now();
    confirmRemainingRef.current = ms;
    confirmTimerRef.current = window.setTimeout(() => {
      setConfirmClearTab(null);
      setIsConfirmHovered(false);
      confirmTimerRef.current = null;
    }, ms);
  };

  // Auto-cancel inline confirm and reset scroll position strictly on activeTab change
  useEffect(() => {
    clearConfirmTimer();
    setConfirmClearTab(null);
    setIsConfirmHovered(false);
    if (formScrollRef.current) {
      formScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Allow Escape key to cancel inline confirm immediately
  useEffect(() => {
    if (!confirmClearTab) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        clearConfirmTimer();
        setConfirmClearTab(null);
        setIsConfirmHovered(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmClearTab]);

  useEffect(() => {
    return () => clearConfirmTimer();
  }, []);

  const startClearConfirm = (tabId) => {
    setConfirmClearTab(tabId);
    setIsConfirmHovered(false);
    scheduleConfirmTimeout(3500);
  };

  const handleConfirmHoverChange = (hovering) => {
    if (!confirmClearTab) return;
    setIsConfirmHovered(hovering);
    if (hovering) {
      if (confirmTimerRef.current) {
        window.clearTimeout(confirmTimerRef.current);
        confirmTimerRef.current = null;
        const elapsed = Date.now() - confirmStartedAtRef.current;
        confirmRemainingRef.current = Math.max(250, confirmRemainingRef.current - elapsed);
      }
    } else {
      scheduleConfirmTimeout(confirmRemainingRef.current);
    }
  };

  const cancelClearConfirm = () => {
    clearConfirmTimer();
    setConfirmClearTab(null);
    setIsConfirmHovered(false);
  };

  const executeClearSection = (tabId) => {
    clearConfirmTimer();
    setConfirmClearTab(null);
    setIsConfirmHovered(false);
    if (tabId === "appointments") setActiveApptIdx(0);
    if (tabId === "visits") {
      setActiveVisitIdx(0);
      setActiveRespiteIdx(0);
    }
    onClearSection?.(tabId);
  };

  const renderClearSectionBtn = (tabId) => (
    <ClearSectionControl
      hasContent={hasTabInput(tabId, formData)}
      isConfirming={confirmClearTab === tabId}
      isPaused={isConfirmHovered}
      onHoverChange={handleConfirmHoverChange}
      onStartConfirm={() => startClearConfirm(tabId)}
      onConfirm={() => executeClearSection(tabId)}
      onCancel={cancelClearConfirm}
    />
  );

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
    onChangeAppointments([...formData.appointments, { ...EMPTY_APPOINTMENT }], {
      discrete: true,
      label: "Added appointment",
    });
    setActiveApptIdx(nextIdx);
  };
  const handleRemoveAppointment = (idx) => {
    const next = formData.appointments.filter((_, i) => i !== idx);
    onChangeAppointments(next, {
      discrete: true,
      label: `Removed Slot ${idx + 1}`,
      toast: `Removed appointment slot #${idx + 1}`,
      undoable: true,
    });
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
    onChangeFamilyVisits([...visitEntries, { ...EMPTY_FAMILY_VISIT }], {
      discrete: true,
      label: "Added family visit",
    });
    setActiveVisitIdx(nextIdx);
  };
  const handleRemoveFamilyVisit = (idx) => {
    const next = visitEntries.filter((_, i) => i !== idx);
    onChangeFamilyVisits(next, {
      discrete: true,
      label: `Removed Visit ${idx + 1}`,
      toast: `Removed family visit #${idx + 1}`,
      undoable: true,
    });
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
    onChangeRespite([...respiteEntries, { ...EMPTY_RESPITE }], {
      discrete: true,
      label: "Added respite entry",
    });
    setActiveRespiteIdx(nextIdx);
  };
  const handleRemoveRespite = (idx) => {
    const next = respiteEntries.filter((_, i) => i !== idx);
    onChangeRespite(next, {
      discrete: true,
      label: `Removed Respite ${idx + 1}`,
      toast: `Removed respite entry #${idx + 1}`,
      undoable: true,
    });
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

  const slotPillClass = (active) =>
    `fr-btn-press rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
      active
        ? "bg-[var(--accent)] text-white"
        : "border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
    }`;

  const addDashedBtnClass =
    "fr-btn-press inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--border-hover)] bg-transparent px-2.5 py-1 text-xs font-medium text-[var(--accent-text)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]";

  const renderFamilyVisitsPanel = () => {
    const activeVisit = visitEntries[activeVisitIdx];
    return (
      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-card)]">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {splitVerbatimLabel(visitsSection.heading).title}
            </h3>
            <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
              {splitVerbatimLabel(visitsSection.heading).detail}
            </p>
          </div>
          <ModeBadge type="local" />
        </div>

        <p className="mb-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-1.5 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
          {visitCountSummary}
        </p>

        {/* Pill tabs */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          {visitEntries.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveVisitIdx(idx)}
              className={slotPillClass(idx === activeVisitIdx)}
            >
              Visit {idx + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddFamilyVisit}
            className={addDashedBtnClass}
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>

        {!activeVisit ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-center">
            <p className="text-xs text-[var(--text-muted)]">{visitsSection.emptyHint}</p>
            <button
              type="button"
              onClick={handleAddFamilyVisit}
              className="fr-btn-press mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Family Visit
            </button>
          </div>
        ) : (
          <div
            key={`visit-slot-${activeVisitIdx}`}
            className="animate-fade-slide-up flex flex-1 flex-col space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Family Visit #{activeVisitIdx + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveFamilyVisit(activeVisitIdx)}
                className="fr-btn-press inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)]"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {visitsSection.cardFields.map((cf) => (
                <div key={cf.key} className={cf.span === 2 ? "sm:col-span-2" : ""}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                      {cf.label}
                    </label>
                    {cf.type === "textarea" && (
                      <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                        {formatWordCount(activeVisit[cf.key] || "")}
                      </span>
                    )}
                  </div>
                  {cf.type === "textarea" ? (
                    <FocusFormattedInput
                      type="textarea"
                      value={activeVisit[cf.key] || ""}
                      onChangeValue={(nextVal) =>
                        handleFamilyVisitField(activeVisitIdx, cf.key, nextVal)
                      }
                      placeholder={cf.placeholder}
                      className="fr-input slim-scroll text-sm leading-relaxed"
                    />
                  ) : (
                    <FocusFormattedInput
                      type="text"
                      value={activeVisit[cf.key] || ""}
                      onChangeValue={(nextVal) =>
                        handleFamilyVisitField(activeVisitIdx, cf.key, nextVal)
                      }
                      placeholder={cf.placeholder}
                      className="fr-input text-[13px]"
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
      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-card)]">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {headingParts.title}
            </h3>
            <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
              {headingParts.detail}
            </p>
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
              className={slotPillClass(idx === activeRespiteIdx)}
            >
              Respite {idx + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddRespite}
            className={addDashedBtnClass}
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>

        {!activeRespite ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-center">
            <p className="text-xs text-[var(--text-muted)]">
              No respite/relief entries added (outputs NONE in the .docx).
            </p>
            <button
              type="button"
              onClick={handleAddRespite}
              className="fr-btn-press mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Respite Entry
            </button>
          </div>
        ) : (
          <div
            key={`respite-slot-${activeRespiteIdx}`}
            className="animate-fade-slide-up flex flex-1 flex-col space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Respite/Relief #{activeRespiteIdx + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveRespite(activeRespiteIdx)}
                className="fr-btn-press inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)]"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {respiteSection.cardFields.map((cf) => (
                <div key={cf.key} className={cf.span === 2 ? "sm:col-span-2" : ""}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                      {cf.label}
                    </label>
                    {cf.type === "textarea" && (
                      <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                        {formatWordCount(activeRespite[cf.key] || "")}
                      </span>
                    )}
                  </div>
                  {cf.type === "textarea" ? (
                    <FocusFormattedInput
                      type="textarea"
                      value={activeRespite[cf.key] || ""}
                      onChangeValue={(nextVal) =>
                        handleRespiteField(activeRespiteIdx, cf.key, nextVal)
                      }
                      placeholder={cf.placeholder}
                      className="fr-input slim-scroll text-sm leading-relaxed"
                    />
                  ) : (
                    <FocusFormattedInput
                      type="text"
                      value={activeRespite[cf.key] || ""}
                      onChangeValue={(nextVal) =>
                        handleRespiteField(activeRespiteIdx, cf.key, nextVal)
                      }
                      placeholder={cf.placeholder}
                      className="fr-input text-[13px]"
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
      className="flex min-h-0 flex-1 flex-col bg-[var(--bg-app)]"
    >
      {/* Scrollable-if-needed Canvas with container queries so tight Split View panes stack cleanly */}
      <div ref={formScrollRef} className="slim-scroll @container flex-1 overflow-y-auto p-4 lg:p-5">
        <div key={activeTab} className="animate-fade-slide-up min-h-full">
          {/* TAB 1: Setup & Header */}
          {activeTab === "setup" && (
            <div className="mx-auto max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Setup &amp; Header
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Configure AI writing tone and local-only report header metadata.
                  </p>
                </div>
                {renderClearSectionBtn("setup")}
              </div>

              {/* AI Writing Settings elevated card with subtle cobalt left accent */}
              <div className="rounded-xl border border-[var(--border-subtle)] border-l-2 border-l-[var(--accent)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                      {AI_HELPER_SETTINGS.title}
                    </h2>
                  </div>
                  <ModeBadge type="ai-only" />
                </div>

                <div className="grid items-end gap-3.5 @xl:grid-cols-3">
                  {AI_HELPER_SETTINGS.fields.map((field) => {
                    const { title, detail } = splitVerbatimLabel(field.label);
                    const placeholder =
                      AI_PLACEHOLDER_OVERRIDES[field.key] || field.placeholder;
                    return (
                      <div key={field.key} className="flex flex-col">
                        <label
                          htmlFor={`field-${field.key}`}
                          className="mb-1.5 block"
                        >
                          <span className="block text-xs font-medium text-[var(--text-primary)]">
                            {title}{" "}
                            {field.required && (
                              <span className="text-[var(--semantic-rose)]">*</span>
                            )}
                          </span>
                          {detail && (
                            <span className="block text-[11px] leading-tight text-[var(--text-muted)]">
                              {detail}
                            </span>
                          )}
                        </label>
                        {field.type === "select" ? (
                          <select
                            id={`field-${field.key}`}
                            value={formData[field.key] || "they/them"}
                            onChange={(e) => onChangeField(field.key, e.target.value)}
                            className="fr-input h-9 text-[13px]"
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
                              placeholder={placeholder}
                              className={`fr-input h-9 text-[13px] ${
                                validationErrors[field.key] ? "fr-input-error" : ""
                              }`}
                            />
                            {validationErrors[field.key] && (
                              <p className="mt-1 text-[11px] font-medium text-[var(--semantic-rose)]">
                                {validationErrors[field.key]}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Global Default Output Length compact row */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Default Output Length
                      </span>
                      {overrideCount > 0 && (
                        <button
                          type="button"
                          onClick={onResetAllLengthOverrides}
                          className="btn-ghost fr-btn-press inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-text)]"
                        >
                          <span>{overrideCount} custom</span>
                          <span className="opacity-60">·</span>
                          <span className="underline">Reset</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Applies to all sections unless overridden
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Default output length"
                      className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-segmented)] p-0.5"
                    >
                      {LENGTH_OPTIONS.map((opt) => {
                        const active = defaultLength === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            title={`${opt.label}: ${opt.range}`}
                            onClick={() => onChangeDefaultLength?.(opt.id)}
                            className={`fr-btn-press rounded-md px-2.5 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                              active
                                ? "bg-[var(--accent)] text-white"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowLengthExamples(true)}
                      className="btn-ghost fr-btn-press inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-transparent px-2.5 text-[11px] font-medium text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      See examples
                    </button>
                  </div>
                </div>

                {/* Compact AI Model & Thinking Level Row */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                      <label
                        htmlFor="ai-model-select"
                        className="text-xs font-medium text-[var(--text-primary)]"
                      >
                        AI Model
                      </label>
                    </div>

                    <div className="relative inline-flex items-center">
                      <select
                        id="ai-model-select"
                        value={modelChoice}
                        onChange={(e) => onChangeModelChoice?.(e.target.value)}
                        style={{ colorScheme: "inherit" }}
                        className="fr-input box-border min-h-[40px] w-auto min-w-[220px] cursor-pointer appearance-none py-2.5 pl-3 pr-9 text-sm leading-normal"
                      >
                        <option value="primary">
                          Primary ·{" "}
                          {modelCatalog?.models?.find((m) => m.role === "primary")?.label ||
                            "Configured primary"}
                        </option>
                        <option value="fallback" disabled={!modelCatalog?.has_fallback}>
                          Fallback ·{" "}
                          {modelCatalog?.models?.find((m) => m.role === "fallback")?.label ||
                            "Not configured"}
                        </option>
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-2.5 h-4 w-4 text-[var(--text-muted)]"
                      />
                    </div>

                    <label
                      title="Automatically tries the other model if 503/429 spikes occur"
                      className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                        modelCatalog?.has_fallback
                          ? "cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          : "cursor-not-allowed text-[var(--text-muted)] opacity-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(autoFallback)}
                        disabled={!modelCatalog?.has_fallback}
                        onChange={(e) => onChangeAutoFallback?.(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-[var(--border-subtle)] accent-[var(--accent)]"
                      />
                      Auto-switch if busy
                    </label>
                  </div>

                  {/* Segmented Thinking Level Control + Guide button */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      title={`Controls reasoning depth vs. speed for ${modelCatalog?.models?.find((m) => m.role === "primary")?.label || "Primary"} and ${modelCatalog?.models?.find((m) => m.role === "fallback")?.label || "Fallback"}`}
                      className="flex items-center gap-1"
                    >
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Thinking Level
                      </span>
                      <button
                        type="button"
                        aria-label="Open Thinking Level & Settings Guide"
                        title="Open Thinking Level & Settings Guide"
                        onClick={() =>
                          setSettingsGuideState({ open: true, tab: "thinking" })
                        }
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                      <span className="hidden text-[10px] text-[var(--text-muted)] sm:inline">
                        ·{" "}
                        {THINKING_LEVEL_OPTIONS.find((o) => o.id === thinkingLevel)?.hint ||
                          "Fastest"}
                      </span>
                    </div>

                    <div
                      role="group"
                      aria-label="Thinking Level"
                      className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-segmented)] p-0.5"
                    >
                      {THINKING_LEVEL_OPTIONS.map((opt) => {
                        const active = thinkingLevel === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            title={opt.title}
                            onClick={() => onChangeThinkingLevel?.(opt.id)}
                            className={`fr-btn-press rounded-md px-2.5 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                              active
                                ? "bg-[var(--accent)] text-white"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setSettingsGuideState({ open: true, tab: "combos" })
                      }
                      className="btn-ghost fr-btn-press inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-transparent px-2.5 text-[11px] font-medium text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      Guide
                    </button>
                  </div>
                </div>
                {defaultLength === "long" && thinkingLevel === "high" && (
                  <p
                    role="status"
                    className="mt-1.5 text-[11px] font-medium text-[var(--semantic-amber)]"
                  >
                    Long + High can be slow or time out on Free Tier.
                  </p>
                )}
                {!modelCatalog?.has_fallback && (
                  <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                    Set GEMINI_FALLBACK_MODEL in backend/.env to enable switching
                  </p>
                )}
              </div>

              {/* Header Metadata (Local only) */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      Report Header Metadata
                    </h2>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Local only — never sent to AI. Printed at the top of the ENVIROS report.
                    </p>
                  </div>
                  <ModeBadge type="local" />
                </div>

                <div className="grid gap-3.5 @lg:grid-cols-2">
                  {HEADER_METADATA_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className={field.span === 2 ? "@lg:col-span-2" : ""}
                    >
                      <label
                        htmlFor={`field-${field.key}`}
                        className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        {field.label}{" "}
                        {field.required && (
                          <span className="text-[var(--semantic-rose)]">*</span>
                        )}
                      </label>
                      <FocusFormattedInput
                        id={`field-${field.key}`}
                        value={formData[field.key] || ""}
                        onChangeValue={(nextVal) => onChangeField(field.key, nextVal)}
                        placeholder={field.placeholder}
                        className={`fr-input h-9 text-[13px] ${
                          validationErrors[field.key] ? "fr-input-error" : ""
                        }`}
                      />
                      {validationErrors[field.key] && (
                        <p className="mt-1 text-[11px] font-medium text-[var(--semantic-rose)]">
                          {validationErrors[field.key]}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Sleek dark inset Narrative Name Preview strip */}
                <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>
                    Narrative name preview:{" "}
                    <strong className="font-medium text-[var(--text-primary)]">
                      &ldquo;{narrativeNamePreview || "—"}&rdquo;
                    </strong>
                  </span>
                  <span className="text-[var(--border-hover)]">|</span>
                  <span>
                    Header name:{" "}
                    <strong className="font-medium text-[var(--text-primary)]">
                      &ldquo;{formData.child_name.trim() || "—"}&rdquo;
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Routines (2x2 grid) */}
          {activeTab === "routines" && (
            <div className="mx-auto flex max-w-5xl flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {splitVerbatimLabel(routinesSection.heading).title}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {splitVerbatimLabel(routinesSection.heading).detail}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ModeBadge type="ai" />
                  {renderClearSectionBtn("routines")}
                </div>
              </div>

              <div className="grid items-start gap-3.5 @xl:grid-cols-2">
                {routinesSection.fields.map((field) => (
                  <NarrativeCard
                    key={field.key}
                    field={field}
                    value={formData[field.key] || ""}
                    onChange={onChangeField}
                    emptyMinHeight={60}
                    minHeight={84}
                    defaultLength={defaultLength}
                    sectionOverride={sectionLengths[field.key]}
                    onChangeSectionLength={onChangeSectionLength}
                  />
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Developmental (2-col + full-width bottom) */}
          {activeTab === "developmental" && (
            <div className="mx-auto flex max-w-5xl flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {splitVerbatimLabel(devSection.heading).title}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {splitVerbatimLabel(devSection.heading).detail}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ModeBadge type="ai" />
                  {renderClearSectionBtn("developmental")}
                </div>
              </div>

              <div className="grid items-start gap-3 @xl:grid-cols-2">
                {devSection.fields.map((field, idx) => (
                  <NarrativeCard
                    key={field.key}
                    field={field}
                    value={formData[field.key] || ""}
                    onChange={onChangeField}
                    emptyMinHeight={idx === 4 ? 68 : 60}
                    minHeight={idx === 4 ? 96 : 84}
                    defaultLength={defaultLength}
                    sectionOverride={sectionLengths[field.key]}
                    onChangeSectionLength={onChangeSectionLength}
                    className={idx === 4 ? "@xl:col-span-2" : ""}
                  />
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: Behavior & Notes */}
          {activeTab === "behavior" && (
            <div className="mx-auto flex max-w-5xl flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Behavior &amp; Notes
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    All names and explicit dates are masked locally before AI expansion.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ModeBadge type="ai" />
                  {renderClearSectionBtn("behavior")}
                </div>
              </div>

              <div className="grid items-start gap-3.5 @xl:grid-cols-2">
                <NarrativeCard
                  field={behaviorsSection.fields[0]}
                  value={formData.behaviors || ""}
                  onChange={onChangeField}
                  emptyMinHeight={68}
                  minHeight={96}
                  defaultLength={defaultLength}
                  sectionOverride={sectionLengths.behaviors}
                  onChangeSectionLength={onChangeSectionLength}
                  className="@xl:col-span-2"
                />
                <NarrativeCard
                  field={strengthsSection.fields[0]}
                  value={formData.strengths_achievements || ""}
                  onChange={onChangeField}
                  emptyMinHeight={60}
                  minHeight={84}
                  defaultLength={defaultLength}
                  sectionOverride={sectionLengths.strengths_achievements}
                  onChangeSectionLength={onChangeSectionLength}
                />
                <NarrativeCard
                  field={concernsSection.fields[0]}
                  value={formData.concerns || ""}
                  onChange={onChangeField}
                  emptyMinHeight={52}
                  minHeight={76}
                  inlineBadge="Blank → outputs NONE"
                  defaultLength={defaultLength}
                  sectionOverride={sectionLengths.concerns}
                  onChangeSectionLength={onChangeSectionLength}
                />
              </div>
            </div>
          )}

          {/* TAB 5: School & Community */}
          {activeTab === "school" && (
            <div className="mx-auto flex max-w-5xl flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    School &amp; Community
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Dates you include are automatically masked as <code>[DATE_n]</code> and
                    restored after generation.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ModeBadge type="ai" />
                  {renderClearSectionBtn("school")}
                </div>
              </div>

              <div className="grid items-start gap-3.5 @xl:grid-cols-2">
                <NarrativeCard
                  field={schoolSection.fields[0]}
                  value={formData.school_daycare || ""}
                  onChange={onChangeField}
                  emptyMinHeight={68}
                  minHeight={96}
                  defaultLength={defaultLength}
                  sectionOverride={sectionLengths.school_daycare}
                  onChangeSectionLength={onChangeSectionLength}
                  className="@xl:col-span-2"
                />
                <NarrativeCard
                  field={communitySection.fields[0]}
                  value={formData.community_involvement || ""}
                  onChange={onChangeField}
                  emptyMinHeight={60}
                  minHeight={84}
                  extraHint={communitySection.helperText}
                  defaultLength={defaultLength}
                  sectionOverride={sectionLengths.community_involvement}
                  onChangeSectionLength={onChangeSectionLength}
                />
                <NarrativeCard
                  field={indigenousSection.fields[0]}
                  value={formData.indigenous_cultural || ""}
                  onChange={onChangeField}
                  emptyMinHeight={60}
                  minHeight={84}
                  defaultLength={defaultLength}
                  sectionOverride={sectionLengths.indigenous_cultural}
                  onChangeSectionLength={onChangeSectionLength}
                />
              </div>
            </div>
          )}

          {/* TAB 6: Appointments */}
          {activeTab === "appointments" && (
            <div className="mx-auto max-w-5xl space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {apptSection.heading}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {apptSection.subheading} — {apptSection.subheadingHelper}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ModeBadge type="local" />
                  {renderClearSectionBtn("appointments")}
                </div>
              </div>

              {/* Annual Dates 3-column single row */}
              <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-card)] @lg:grid-cols-3">
                {apptSection.annualFields.map((field) => (
                  <div key={field.key}>
                    <label
                      htmlFor={`field-${field.key}`}
                      className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
                    >
                      {field.label}
                    </label>
                    <input
                      id={`field-${field.key}`}
                      type="text"
                      value={formData[field.key] || ""}
                      onChange={(e) => onChangeField(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className="fr-input text-[13px] tabular-nums"
                    />
                  </div>
                ))}
              </div>

              {/* Tabbed Appointment Slot Pills */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-card)]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {formData.appointments.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveApptIdx(idx)}
                        className={slotPillClass(idx === activeApptIdx)}
                      >
                        Slot {idx + 1}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleAddAppointment}
                      className={addDashedBtnClass}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Appointment
                    </button>
                  </div>

                  <span className="text-[11px] italic text-[var(--text-muted)]">
                    {apptSection.slotHint}
                  </span>
                </div>

                {formData.appointments.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-8 text-center">
                    <p className="text-xs text-[var(--text-muted)]">
                      No appointments added. All 5 standard slots will remain blank in the .docx.
                    </p>
                    <button
                      type="button"
                      onClick={handleAddAppointment}
                      className="fr-btn-press mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Slot 1
                    </button>
                  </div>
                ) : (
                  <div
                    key={`appt-slot-${activeApptIdx}`}
                    className="animate-fade-slide-up space-y-2.5"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Appointment Slot #{activeApptIdx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAppointment(activeApptIdx)}
                        className="fr-btn-press inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove Slot
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {apptSection.slotFields.map((sf) => (
                        <div key={sf.key} className={sf.span === 2 ? "sm:col-span-2" : ""}>
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                              {sf.label}
                            </label>
                            {sf.type === "textarea" && (
                              <span className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
                                {formatWordCount(formData.appointments[activeApptIdx]?.[sf.key] || "")}
                              </span>
                            )}
                          </div>
                          {sf.type === "textarea" ? (
                            <AutoGrowTextarea
                              value={formData.appointments[activeApptIdx]?.[sf.key] || ""}
                              onChange={(e) =>
                                handleAppointmentField(activeApptIdx, sf.key, e.target.value)
                              }
                              placeholder={sf.placeholder}
                              emptyMinHeight={56}
                              minHeight={72}
                              maxHeight={240}
                              className="fr-input slim-scroll text-sm leading-relaxed"
                            />
                          ) : (
                            <input
                              type="text"
                              value={formData.appointments[activeApptIdx]?.[sf.key] || ""}
                              onChange={(e) =>
                                handleAppointmentField(activeApptIdx, sf.key, e.target.value)
                              }
                              placeholder={sf.placeholder}
                              className="fr-input text-[13px]"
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Visits &amp; Respite
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    All family visit and respite provider details stay local only.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ModeBadge type="local" />
                  {renderClearSectionBtn("visits")}
                </div>
              </div>

              {/* Sub-tab toggle when in Split View so neither column gets squished */}
              {isSplitView ? (
                <>
                  <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setVisitsSubTab("family")}
                      className={`fr-btn-press rounded-md px-3 py-1.5 text-xs font-medium tabular-nums ${
                        visitsSubTab === "family"
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      Family visits ({visitEntries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisitsSubTab("respite")}
                      className={`fr-btn-press rounded-md px-3 py-1.5 text-xs font-medium tabular-nums ${
                        visitsSubTab === "respite"
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      Respite/Relief ({respiteEntries.length})
                    </button>
                  </div>
                  <div key={visitsSubTab} className="animate-fade-slide-up">
                    {visitsSubTab === "family"
                      ? renderFamilyVisitsPanel()
                      : renderRespitePanel()}
                  </div>
                </>
              ) : (
                <div className="grid gap-4 @3xl:grid-cols-2">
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
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Footer &amp; Review
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Verify all sections before generating your report or downloading the .docx.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ModeBadge type="local" />
                  {renderClearSectionBtn("footer")}
                </div>
              </div>

              <div className="grid gap-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)] sm:grid-cols-2">
                {footerSection.fields.map((field) => (
                  <div key={field.key}>
                    <label
                      htmlFor={`field-${field.key}`}
                      className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {field.label}
                    </label>
                    <FocusFormattedInput
                      id={`field-${field.key}`}
                      value={formData[field.key] || ""}
                      onChangeValue={(nextVal) => onChangeField(field.key, nextVal)}
                      placeholder={field.placeholder}
                      className="fr-input text-[13px]"
                    />
                  </div>
                ))}
                <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2 text-xs text-[var(--text-secondary)] sm:col-span-2">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]" />
                  <span>{footerSection.signatureNote}</span>
                </div>
              </div>

              {/* Ready-to-Generate Summary Grid */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Ready-to-Generate Summary
                </h3>
                <div className="grid gap-2.5 @lg:grid-cols-2 @3xl:grid-cols-3">
                  {FORM_TABS.slice(0, 7).map((tab, idx) => {
                    const status = getTabStatus(tab.id, formData, validationErrors);
                    const tabOverrideCount = Array.isArray(tab.fields)
                      ? tab.fields.filter(
                          (fk) =>
                            sectionLengths[fk] && sectionLengths[fk] !== defaultLength
                        ).length
                      : 0;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => onChangeTab(tab.id)}
                        className={`fr-btn-press flex items-start justify-between gap-2 rounded-xl border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                          status.hasError
                            ? "border-[var(--semantic-rose-border)] bg-[var(--semantic-rose-bg)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-inset)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {status.complete ? (
                              <Check
                                className="animate-pop-in h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]"
                                strokeWidth={2.5}
                              />
                            ) : (
                              <Circle className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                            )}
                            <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                              {idx + 1}. {tab.label}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                              {tab.mode === "local" ? (
                                <>
                                  <Lock className="h-2.5 w-2.5 text-[var(--semantic-emerald)]" />{" "}
                                  Local only
                                </>
                              ) : (
                                <>
                                  <PenLine className="h-2.5 w-2.5 text-[var(--accent-text)]" />{" "}
                                  AI-expanded
                                </>
                              )}
                            </span>
                            {tabOverrideCount > 0 && (
                              <span className="inline-flex items-center rounded border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-medium tabular-nums text-[var(--accent-text)]">
                                {tabOverrideCount} custom{" "}
                                {tabOverrideCount === 1 ? "length" : "lengths"}
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] font-medium tabular-nums ${
                            status.hasError
                              ? "text-[var(--semantic-rose)]"
                              : status.complete
                                ? "text-[var(--semantic-emerald)]"
                                : "text-[var(--text-muted)]"
                          }`}
                        >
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
      </div>

      {/* Pinned Bottom Step Navigation Bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <button
          type="button"
          onClick={() => !isFirstTab && onChangeTab(FORM_TABS[currentTabIndex - 1].id)}
          disabled={isFirstTab}
          className="btn-dir-prev fr-btn-press inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary-btn)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="icon-arrow-left h-3.5 w-3.5" />
          Previous
        </button>

        <div className="hidden items-center gap-2 text-xs text-[var(--text-muted)] sm:flex">
          <span className="font-medium tabular-nums text-[var(--text-secondary)]">
            Step {currentTabIndex + 1} of {FORM_TABS.length}
          </span>
          <span className="text-[var(--border-hover)]">•</span>
          <span className="inline-flex items-center gap-1 text-[11px]">
            <Lock className="h-3 w-3 text-[var(--semantic-emerald)]" />
            Names &amp; structured details stay local
          </span>
        </div>

        <button
          type="button"
          onClick={() => !isLastTab && onChangeTab(FORM_TABS[currentTabIndex + 1].id)}
          disabled={isLastTab}
          className="btn-dir-next fr-btn-press inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary-btn)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ArrowRight className="icon-arrow-right h-3.5 w-3.5" />
        </button>
      </div>

      <LengthExamplesModal
        open={showLengthExamples}
        currentDefault={defaultLength}
        onApplyDefault={(mode) => onChangeDefaultLength?.(mode)}
        onClose={() => setShowLengthExamples(false)}
      />

      <SettingsGuideModal
        open={settingsGuideState.open}
        initialTab={settingsGuideState.tab}
        modelCatalog={modelCatalog}
        modelChoice={modelChoice}
        autoFallback={autoFallback}
        defaultLength={defaultLength}
        thinkingLevel={thinkingLevel}
        onApplyCombo={(lengthMode, nextThinking) =>
          onApplyCombo?.(lengthMode, nextThinking)
        }
        onClose={() => setSettingsGuideState((prev) => ({ ...prev, open: false }))}
      />
    </form>
  );
}

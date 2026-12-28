import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BrainCircuit,
  Check,
  Columns2,
  Eye,
  FileDown,
  FileEdit,
  FilePlus2,
  Loader2,
  Moon,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Sun,
  Undo2,
  Wand2,
} from "lucide-react";
import ProfileBar from "./components/ProfileBar";
import FormSidebar from "./components/FormSidebar";
import ReportForm from "./components/ReportForm";
import ReportPreview from "./components/ReportPreview";
import ToastHost from "./components/ToastHost";
import ErrorBanner from "./components/ErrorBanner";
import useHistoryState from "./hooks/useHistoryState";
import {
  EMPTY_APPOINTMENT,
  INITIAL_FORM_DATA,
  SAMPLE_PROFILES,
  SAMPLE_TODDLER_REPORT,
} from "./data/sampleNotes";
import { NARRATIVE_FIELD_KEYS } from "./data/reportQuestions";
import { FORM_TABS, SECTION_ID_TO_TAB } from "./data/formTabs";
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
const THEME_STORAGE_KEY = "fosterreport_theme";
const SPLIT_RATIO_STORAGE_KEY = "fosterreport_split_ratio";
const MODEL_PREFS_STORAGE_KEY = "fosterreport_model_prefs";
const DEFAULT_SPLIT_RATIO = 56;
const MIN_SPLIT_RATIO = 38;
const MAX_SPLIT_RATIO = 72;

const VALID_THINKING_LEVELS = ["low", "medium", "high"];

function normalizeThinkingLevel(value) {
  const cleaned = typeof value === "string" ? value.trim().toLowerCase() : "";
  return VALID_THINKING_LEVELS.includes(cleaned) ? cleaned : null;
}

function loadInitialModelPrefs() {
  try {
    const raw = localStorage.getItem(MODEL_PREFS_STORAGE_KEY);
    if (!raw) {
      return { modelChoice: "primary", autoFallback: true, thinkingLevel: "low" };
    }
    const parsed = JSON.parse(raw);
    return {
      modelChoice: parsed?.modelChoice === "fallback" ? "fallback" : "primary",
      autoFallback: typeof parsed?.autoFallback === "boolean" ? parsed.autoFallback : true,
      thinkingLevel: normalizeThinkingLevel(parsed?.thinkingLevel) || "low",
    };
  } catch {
    return { modelChoice: "primary", autoFallback: true, thinkingLevel: "low" };
  }
}

function hasSavedThinkingLevel() {
  try {
    const raw = localStorage.getItem(MODEL_PREFS_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return normalizeThinkingLevel(parsed?.thinkingLevel) !== null;
  } catch {
    return false;
  }
}

function clampSplitRatio(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_SPLIT_RATIO;
  return Math.min(MAX_SPLIT_RATIO, Math.max(MIN_SPLIT_RATIO, num));
}

function loadInitialSplitRatio() {
  try {
    const raw = localStorage.getItem(SPLIT_RATIO_STORAGE_KEY);
    if (!raw) return DEFAULT_SPLIT_RATIO;
    return clampSplitRatio(parseFloat(raw));
  } catch {
    return DEFAULT_SPLIT_RATIO;
  }
}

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

function loadInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

const GENERATION_STAGES = [
  { maxPct: 15, label: "Masking personal details locally..." },
  { maxPct: 38, label: "Sending anonymized notes to AI..." },
  { maxPct: 68, label: "Drafting ENVIROS narrative sections..." },
  { maxPct: 86, label: "Checking tone variety & length caps..." },
  { maxPct: 94, label: "Finalizing output — waiting on AI..." },
];

const IDLE_PROGRESS = {
  active: false,
  percent: 0,
  stageIndex: 0,
  label: "",
  elapsedSec: 0,
  completing: false,
};

function computeAsymptoticProgress(elapsedSec) {
  let percent;
  let stageIndex;

  if (elapsedSec < 0.8) {
    percent = (elapsedSec / 0.8) * 15;
    stageIndex = 0;
  } else if (elapsedSec < 2.5) {
    percent = 15 + ((elapsedSec - 0.8) / 1.7) * 23;
    stageIndex = 1;
  } else if (elapsedSec < 6.5) {
    percent = 38 + ((elapsedSec - 2.5) / 4.0) * 30;
    stageIndex = 2;
  } else if (elapsedSec < 12.0) {
    percent = 68 + ((elapsedSec - 6.5) / 5.5) * 18;
    stageIndex = 3;
  } else {
    const extra = elapsedSec - 12.0;
    percent = 86 + 8 * (1 - Math.exp(-extra / 12));
    stageIndex = 4;
  }

  return {
    percent: Math.min(94, Math.max(0, Math.round(percent))),
    stageIndex,
    label: GENERATION_STAGES[stageIndex].label,
  };
}

export default function App() {
  const [theme, setTheme] = useState(loadInitialTheme);
  const [themeSpinning, setThemeSpinning] = useState(false);
  const [profiles, setProfiles] = useState(loadSavedProfiles);
  const [activeProfileId, setActiveProfileId] = useState("");
  const {
    present: docState,
    canUndo,
    canRedo,
    setDebounced: setDocDebounced,
    commitDiscrete: commitDocDiscrete,
    undo: undoHistory,
    redo: redoHistory,
  } = useHistoryState({
    formData: INITIAL_FORM_DATA,
    generatedReport: null,
  });
  const formData = docState.formData;
  const generatedReport = docState.generatedReport;

  const [lastReportSnapshot, setLastReportSnapshot] = useState(null);
  const [overlapInfo, setOverlapInfo] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(IDLE_PROGRESS);
  const [isExporting, setIsExporting] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [errorObj, setErrorObj] = useState(null); // { id, message } | null
  const [validationErrors, setValidationErrors] = useState({});
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [toast, setToast] = useState(null); // { id, message, durationMs, onUndo }
  const [viewMode, setViewMode] = useState("edit"); // "edit" | "split" | "preview"
  const [activeTab, setActiveTab] = useState("setup");
  const [backendStatus, setBackendStatus] = useState(null);
  const [modelCatalog, setModelCatalog] = useState({
    models: [],
    has_fallback: false,
    default_role: "primary",
    default_thinking_level: "low",
  });
  const [modelPrefs, setModelPrefs] = useState(loadInitialModelPrefs);
  const [splitRatio, setSplitRatio] = useState(loadInitialSplitRatio);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  // Refs for sliding segmented control pill, split divider, modal focus, toast/error ids, and progress timers
  const tablistRef = useRef(null);
  const modeBtnRefs = useRef({ edit: null, split: null, preview: null });
  const splitContainerRef = useRef(null);
  const clearCancelBtnRef = useRef(null);
  const toastIdRef = useRef(0);
  const errorIdRef = useRef(0);
  const progressIntervalRef = useRef(null);
  const progressFinishTimerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const abortTimeoutRef = useRef(null);
  const abortReasonRef = useRef(null); // "user" | "timeout" | null
  const requestIdRef = useRef(0);
  const isGeneratingRef = useRef(false);
  const lastGenOptionsRef = useRef({});
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0, ready: false });

  const setErrorBanner = useCallback((message) => {
    if (!message) {
      setErrorObj(null);
      return;
    }
    errorIdRef.current += 1;
    setErrorObj({ id: errorIdRef.current, message });
  }, []);

  const stopProgressTimers = useCallback(() => {
    if (progressIntervalRef.current) {
      window.clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    if (progressFinishTimerRef.current) {
      window.clearTimeout(progressFinishTimerRef.current);
      progressFinishTimerRef.current = null;
    }
  }, []);

  const clearAbortResources = useCallback(() => {
    if (abortTimeoutRef.current) {
      window.clearTimeout(abortTimeoutRef.current);
      abortTimeoutRef.current = null;
    }
    abortControllerRef.current = null;
  }, []);

  const showToast = useCallback((message, { durationMs, onUndo } = {}) => {
    toastIdRef.current += 1;
    setToast({
      id: toastIdRef.current,
      message,
      durationMs: durationMs || (onUndo ? 5500 : 3000),
      onUndo: onUndo || null,
    });
  }, []);

  const handleCancelGenerate = useCallback(() => {
    if (!abortControllerRef.current) return;
    requestIdRef.current += 1;
    isGeneratingRef.current = false;
    abortReasonRef.current = "user";
    abortControllerRef.current.abort();
    clearAbortResources();
    stopProgressTimers();
    setGenerationProgress(IDLE_PROGRESS);
    setIsGenerating(false);
    showToast("Generation canceled", { durationMs: 2400 });
  }, [clearAbortResources, stopProgressTimers, showToast]);

  useEffect(() => {
    return () => {
      stopProgressTimers();
      if (abortTimeoutRef.current) {
        window.clearTimeout(abortTimeoutRef.current);
        abortTimeoutRef.current = null;
      }
      if (abortControllerRef.current) {
        abortReasonRef.current = "user";
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [stopProgressTimers]);

  const handlePerformUndo = useCallback(() => {
    const res = undoHistory();
    if (res.undone) {
      showToast(`Undid: ${res.label || "last action"}`, { durationMs: 2600 });
    }
  }, [undoHistory, showToast]);

  const handlePerformRedo = useCallback(() => {
    const res = redoHistory();
    if (res.redone) {
      showToast(`Redid: ${res.label || "action"}`, { durationMs: 2600 });
    }
  }, [redoHistory, showToast]);

  // Input-safe global Undo/Redo shortcuts (never hijack native input/textarea undo)
  useEffect(() => {
    const handleUndoKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const target = e.target;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handlePerformUndo();
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        handlePerformRedo();
      }
    };
    window.addEventListener("keydown", handleUndoKey);
    return () => window.removeEventListener("keydown", handleUndoKey);
  }, [handlePerformUndo, handlePerformRedo]);

  useEffect(() => {
    if (!showClearAllModal) return;
    // Focus Cancel button safely for quick Escape/Enter handling
    const focusTimer = window.setTimeout(() => {
      clearCancelBtnRef.current?.focus();
    }, 0);
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowClearAllModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showClearAllModal]);

  const updatePillPosition = useCallback(() => {
    const activeBtn = modeBtnRefs.current[viewMode];
    if (!activeBtn || activeBtn.offsetParent === null) {
      return;
    }
    setPillStyle({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [viewMode]);

  useLayoutEffect(() => {
    updatePillPosition();
  }, [updatePillPosition]);

  useEffect(() => {
    window.addEventListener("resize", updatePillPosition);
    let ro;
    if (typeof ResizeObserver !== "undefined" && tablistRef.current) {
      ro = new ResizeObserver(updatePillPosition);
      ro.observe(tablistRef.current);
    }
    return () => {
      window.removeEventListener("resize", updatePillPosition);
      if (ro) ro.disconnect();
    };
  }, [updatePillPosition]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(SPLIT_RATIO_STORAGE_KEY, String(Math.round(splitRatio * 10) / 10));
    } catch {
      // Ignore storage errors
    }
  }, [splitRatio]);

  useEffect(() => {
    if (!isDraggingSplit) return;

    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const handlePointerMove = (e) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawPct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(clampSplitRatio(rawPct));
    };

    const handlePointerEnd = () => {
      setIsDraggingSplit(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);

    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
    };
  }, [isDraggingSplit]);

  const handleDividerPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setIsDraggingSplit(true);
  };

  const handleDividerDoubleClick = () => {
    setSplitRatio(DEFAULT_SPLIT_RATIO);
  };

  const handleDividerKeyDown = (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSplitRatio((prev) => clampSplitRatio(prev - 2));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSplitRatio((prev) => clampSplitRatio(prev + 2));
    } else if (e.key === "Home") {
      e.preventDefault();
      setSplitRatio(MIN_SPLIT_RATIO);
    } else if (e.key === "End") {
      e.preventDefault();
      setSplitRatio(MAX_SPLIT_RATIO);
    }
  };

  const handleToggleTheme = () => {
    setThemeSpinning(true);
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
    window.setTimeout(() => setThemeSpinning(false), 260);
  };

  useEffect(() => {
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore storage quota errors
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(MODEL_PREFS_STORAGE_KEY, JSON.stringify(modelPrefs));
    } catch {
      // Ignore storage errors
    }
  }, [modelPrefs]);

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

    fetch("/api/models")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.models)) {
          const defaultThinking =
            normalizeThinkingLevel(data.default_thinking_level) || "low";
          setModelCatalog({
            models: data.models,
            has_fallback: Boolean(data.has_fallback),
            default_role: data.default_role || "primary",
            default_thinking_level: defaultThinking,
          });
          if (!hasSavedThinkingLevel()) {
            setModelPrefs((prev) => ({
              ...prev,
              thinkingLevel: defaultThinking,
            }));
          }
        }
      })
      .catch(() => {
        // Soft fail — form stays usable
      });

    return () => {
      active = false;
    };
  }, []);

  const effectiveModelChoice =
    modelPrefs.modelChoice === "fallback" && modelCatalog.has_fallback
      ? "fallback"
      : "primary";

  const handleFieldChange = (key, value) => {
    setDocDebounced(
      (prev) => ({
        ...prev,
        formData: { ...prev.formData, [key]: value },
      }),
      { label: "Edited field" }
    );
    if (validationErrors[key]) {
      setValidationErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleArrayChange = (key, rows, meta = {}) => {
    const label = meta.label || `Updated ${key.replace(/_/g, " ")}`;
    if (meta.discrete) {
      const changed = commitDocDiscrete(
        (prev) => ({
          ...prev,
          formData: { ...prev.formData, [key]: rows },
        }),
        { label }
      );
      if (changed && meta.toast) {
        showToast(meta.toast, { onUndo: meta.undoable ? handlePerformUndo : null });
      }
    } else {
      setDocDebounced(
        (prev) => ({
          ...prev,
          formData: { ...prev.formData, [key]: rows },
        }),
        { label }
      );
    }
  };

  const handleDefaultLengthChange = (mode) => {
    const valid = ["auto", "short", "medium", "long"].includes(mode) ? mode : "auto";
    commitDocDiscrete(
      (prev) => ({
        ...prev,
        formData: {
          ...prev.formData,
          defaultLength: valid,
        },
      }),
      { label: `Set default length to ${valid}` }
    );
  };

  const handleApplyCombo = (lengthMode, nextThinkingLevel) => {
    const validLength = ["auto", "short", "medium", "long"].includes(lengthMode)
      ? lengthMode
      : "auto";
    const validThinking = normalizeThinkingLevel(nextThinkingLevel) || "low";
    commitDocDiscrete(
      (prev) => ({
        ...prev,
        formData: {
          ...prev.formData,
          defaultLength: validLength,
        },
      }),
      { label: `Applied ${validLength} / ${validThinking}` }
    );
    setModelPrefs((prev) => ({ ...prev, thinkingLevel: validThinking }));
    const lengthLabel =
      validLength.charAt(0).toUpperCase() + validLength.slice(1);
    const thinkingLabel =
      validThinking.charAt(0).toUpperCase() + validThinking.slice(1);
    showToast(`Applied: ${lengthLabel} · ${thinkingLabel}`, { durationMs: 2800 });
  };

  const handleSectionLengthChange = (fieldKey, mode) => {
    commitDocDiscrete(
      (prev) => {
        const nextOverrides = { ...(prev.formData.sectionLengths || {}) };
        if (!mode || mode === "default") {
          delete nextOverrides[fieldKey];
        } else {
          nextOverrides[fieldKey] = mode;
        }
        return {
          ...prev,
          formData: {
            ...prev.formData,
            sectionLengths: nextOverrides,
          },
        };
      },
      {
        label:
          !mode || mode === "default"
            ? `Reset ${fieldKey.replace(/_/g, " ")} length`
            : `Set ${fieldKey.replace(/_/g, " ")} length to ${mode}`,
      }
    );
  };

  const handleResetAllLengthOverrides = () => {
    const changed = commitDocDiscrete(
      (prev) => ({
        ...prev,
        formData: {
          ...prev.formData,
          sectionLengths: {},
        },
      }),
      { label: "Reset length overrides" }
    );
    if (changed) {
      showToast("Reset all custom section lengths", { onUndo: handlePerformUndo });
    }
  };

  const handleSelectProfile = (profileId) => {
    // Clicking the already-checked profile unchecks/deselects it
    if (profileId === activeProfileId) {
      setActiveProfileId("");
      commitDocDiscrete(
        (prev) => ({
          ...prev,
          formData: {
            ...prev.formData,
            foster_home_parents: "",
            support_worker: "",
            case_worker: "",
            foster_parents_signature_names: "",
            respite_relief: [],
          },
        }),
        { label: "Unchecked profile" }
      );
      return;
    }

    const chosen = profiles.find((p) => p.id === profileId);
    if (!chosen) return;
    setActiveProfileId(profileId);
    commitDocDiscrete(
      (prev) => ({
        ...prev,
        formData: {
          ...prev.formData,
          foster_home_parents: chosen.foster_home_parents || "",
          support_worker: chosen.support_worker || "",
          case_worker: chosen.case_worker || "",
          foster_parents_signature_names: chosen.foster_parents_signature_names || "",
          defaultLength: chosen.defaultLength || "auto",
          sectionLengths:
            chosen.sectionLengths && typeof chosen.sectionLengths === "object"
              ? { ...chosen.sectionLengths }
              : {},
          respite_relief:
            Array.isArray(chosen.default_respite) && chosen.default_respite.length > 0
              ? chosen.default_respite.map((r) => ({ ...r }))
              : prev.formData.respite_relief,
        },
      }),
      { label: `Applied ${chosen.label}` }
    );
  };

  const handleSaveProfile = (label) => {
    const newProfile = {
      id: `profile-${Date.now()}`,
      label,
      foster_home_parents: formData.foster_home_parents,
      support_worker: formData.support_worker,
      case_worker: formData.case_worker,
      foster_parents_signature_names: formData.foster_parents_signature_names,
      defaultLength: formData.defaultLength || "auto",
      sectionLengths: { ...(formData.sectionLengths || {}) },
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
    const changed = commitDocDiscrete(
      (prev) => ({
        ...prev,
        formData: {
          ...INITIAL_FORM_DATA,
          ...SAMPLE_TODDLER_REPORT,
          preferred_name: SAMPLE_TODDLER_REPORT.preferred_name || "",
          defaultLength: prev.formData.defaultLength || "auto",
          sectionLengths: { ...(prev.formData.sectionLengths || {}) },
          appointments: SAMPLE_TODDLER_REPORT.appointments.map((a) => ({ ...a })),
          family_visits: Array.isArray(SAMPLE_TODDLER_REPORT.family_visits)
            ? SAMPLE_TODDLER_REPORT.family_visits.map((v) => ({ ...v }))
            : [],
          respite_relief: SAMPLE_TODDLER_REPORT.respite_relief.map((r) => ({ ...r })),
        },
      }),
      { label: "Loaded sample" }
    );
    setValidationErrors({});
    setErrorBanner("");
    if (changed) {
      showToast("Sample data loaded", { onUndo: handlePerformUndo });
    }
  };

  const handleReset = () => {
    const changed = commitDocDiscrete(
      () => ({
        formData: INITIAL_FORM_DATA,
        generatedReport: null,
      }),
      { label: "Clear All" }
    );
    setOverlapInfo(null);
    setLastReportSnapshot(null);
    setValidationErrors({});
    setErrorBanner("");
    setActiveProfileId("");
    setActiveTab("setup");
    setShowClearAllModal(false);
    if (changed) {
      showToast("Report cleared", { onUndo: handlePerformUndo });
    }
  };

  const handleClearSection = (tabId) => {
    const tabMeta = FORM_TABS.find((t) => t.id === tabId);
    const tabLabel = tabMeta?.label || "section";

    let changed = false;

    if (tabId === "setup") {
      const keys = [
        "child_age_stage",
        "preferred_name",
        "month_year",
        "child_name",
        "foster_home_parents",
        "support_worker",
        "case_worker",
      ];
      changed = commitDocDiscrete(
        (prev) => ({
          formData: {
            ...prev.formData,
            child_age_stage: "",
            preferred_name: "",
            pronouns: "they/them",
            month_year: "",
            child_name: "",
            foster_home_parents: "",
            support_worker: "",
            case_worker: "",
          },
          generatedReport: prev.generatedReport
            ? {
                ...prev.generatedReport,
                child_age_stage: "",
                month_year: "",
                child_name: "",
                foster_home_parents: "",
                support_worker: "",
                case_worker: "",
              }
            : null,
        }),
        { label: `Cleared ${tabLabel}` }
      );
      setValidationErrors((prev) => {
        const next = { ...prev };
        for (const k of keys) delete next[k];
        return next;
      });
    } else if (
      tabId === "routines" ||
      tabId === "developmental" ||
      tabId === "behavior" ||
      tabId === "school"
    ) {
      const keyMap = {
        routines: ["hygiene", "toileting", "eating_nutrition", "sleeping"],
        developmental: [
          "fine_gross_motor",
          "movement",
          "communication",
          "problem_solving",
          "personal_social",
        ],
        behavior: ["behaviors", "strengths_achievements", "concerns"],
        school: ["school_daycare", "community_involvement", "indigenous_cultural"],
      };
      const keys = keyMap[tabId];
      changed = commitDocDiscrete(
        (prev) => {
          const nextForm = { ...prev.formData };
          const nextOverrides = { ...(prev.formData.sectionLengths || {}) };
          for (const k of keys) {
            nextForm[k] = "";
            delete nextOverrides[k];
          }
          nextForm.sectionLengths = nextOverrides;
          const nextReport = prev.generatedReport ? { ...prev.generatedReport } : null;
          if (nextReport) {
            for (const k of keys) nextReport[k] = "";
          }
          return { formData: nextForm, generatedReport: nextReport };
        },
        { label: `Cleared ${tabLabel}` }
      );
    } else if (tabId === "appointments") {
      changed = commitDocDiscrete(
        (prev) => ({
          formData: {
            ...prev.formData,
            annual_medical_date: "",
            annual_dental_date: "",
            annual_optical_date: "",
            appointments: [{ ...EMPTY_APPOINTMENT }],
          },
          generatedReport: prev.generatedReport
            ? {
                ...prev.generatedReport,
                annual_medical_date: "",
                annual_dental_date: "",
                annual_optical_date: "",
                appointments: [],
              }
            : null,
        }),
        { label: `Cleared ${tabLabel}` }
      );
    } else if (tabId === "visits") {
      changed = commitDocDiscrete(
        (prev) => ({
          formData: {
            ...prev.formData,
            family_visits: [],
            respite_relief: [],
          },
          generatedReport: prev.generatedReport
            ? {
                ...prev.generatedReport,
                family_visits: [],
                respite_relief: [],
              }
            : null,
        }),
        { label: `Cleared ${tabLabel}` }
      );
    } else if (tabId === "footer") {
      changed = commitDocDiscrete(
        (prev) => ({
          formData: {
            ...prev.formData,
            report_date: "",
            foster_parents_signature_names: "",
          },
          generatedReport: prev.generatedReport
            ? {
                ...prev.generatedReport,
                report_date: "",
                foster_parents_signature_names: "",
              }
            : null,
        }),
        { label: `Cleared ${tabLabel}` }
      );
    }

    if (changed) {
      showToast(`Cleared ${tabLabel}`, { onUndo: handlePerformUndo });
    }
  };

  const hasAnyReportContent = (() => {
    if (generatedReport) return true;
    if (formData.pronouns && formData.pronouns !== "they/them") return true;
    if (formData.defaultLength && formData.defaultLength !== "auto") return true;
    if (
      formData.sectionLengths &&
      Object.keys(formData.sectionLengths).length > 0
    ) {
      return true;
    }
    const hasStr = Object.entries(formData).some(([k, v]) => {
      if (k === "pronouns" || k === "defaultLength" || k === "sectionLengths") return false;
      return typeof v === "string" && v.trim().length > 0;
    });
    if (hasStr) return true;
    const hasAppt =
      Array.isArray(formData.appointments) &&
      formData.appointments.some((row) =>
        Object.values(row || {}).some((val) => typeof val === "string" && val.trim().length > 0)
      );
    if (hasAppt) return true;
    const hasVisits =
      Array.isArray(formData.family_visits) && formData.family_visits.length > 0;
    const hasRespite =
      Array.isArray(formData.respite_relief) && formData.respite_relief.length > 0;
    return hasVisits || hasRespite;
  })();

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
    if (isGeneratingRef.current) return;
    lastGenOptionsRef.current = options;
    const excludeStyleId =
      typeof options.excludeStyleId === "string" ? options.excludeStyleId : "";
    setErrorBanner("");
    if (!validate()) {
      setErrorBanner("Please fill in the required Setup & Header fields highlighted below.");
      setActiveTab("setup");
      if (viewMode === "preview") setViewMode("edit");
      return;
    }

    stopProgressTimers();
    if (abortControllerRef.current) {
      abortReasonRef.current = "user";
      abortControllerRef.current.abort();
    }
    clearAbortResources();

    const requestId = ++requestIdRef.current;
    const requestedThinkingLevel =
      normalizeThinkingLevel(modelPrefs.thinkingLevel) ||
      normalizeThinkingLevel(modelCatalog.default_thinking_level) ||
      "low";
    // Keep frontend deadline comfortably above backend wall-clock cap
    // (low/medium: 120s backend -> 140s frontend; high: 165s backend -> 185s frontend)
    const clientTimeoutMs = requestedThinkingLevel === "high" ? 185_000 : 140_000;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    abortReasonRef.current = null;
    const localTimeoutId = window.setTimeout(() => {
      if (requestId !== requestIdRef.current) return;
      abortReasonRef.current = "timeout";
      controller.abort();
    }, clientTimeoutMs);
    abortTimeoutRef.current = localTimeoutId;

    const startedAt = Date.now();
    isGeneratingRef.current = true;
    setIsGenerating(true);
    setGenerationProgress({
      active: true,
      percent: 0,
      stageIndex: 0,
      label: GENERATION_STAGES[0].label,
      elapsedSec: 0,
      completing: false,
    });
    progressIntervalRef.current = window.setInterval(() => {
      if (requestId !== requestIdRef.current) return;
      const elapsedSec = (Date.now() - startedAt) / 1000;
      const step = computeAsymptoticProgress(elapsedSec);
      setGenerationProgress({
        active: true,
        percent: step.percent,
        stageIndex: step.stageIndex,
        label: step.label,
        elapsedSec,
        completing: false,
      });
    }, 100);

    if (viewMode === "edit") {
      setViewMode(window.innerWidth >= 1024 ? "split" : "preview");
    }

    try {
      // Strictly strip all PII before calling /api/generate
      const maskConfig = {
        childName: formData.child_name,
        preferredName: formData.preferred_name,
        caregiverNames: [formData.foster_home_parents, formData.foster_parents_signature_names],
        workerNames: [formData.support_worker, formData.case_worker],
      };

      const diversityControls = getDiversityPayload(excludeStyleId);
      const effectiveDefaultLength = formData.defaultLength || "auto";
      const explicitOverrides = {};
      for (const [k, v] of Object.entries(formData.sectionLengths || {})) {
        if (v && v !== effectiveDefaultLength && NARRATIVE_FIELD_KEYS.includes(k)) {
          explicitOverrides[k] = v;
        }
      }
      const requestedRole =
        options.modelChoiceOverride === "primary" || options.modelChoiceOverride === "fallback"
          ? options.modelChoiceOverride
          : effectiveModelChoice;
      const zeroPiiPayload = {
        child_age_stage: formData.child_age_stage.trim(),
        pronouns: formData.pronouns || "they/them",
        default_length: effectiveDefaultLength,
        section_lengths: explicitOverrides,
        model_choice: requestedRole,
        auto_fallback: Boolean(modelPrefs.autoFallback),
        thinking_level: requestedThinkingLevel,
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
        signal: controller.signal,
      });

      if (requestId !== requestIdRef.current || controller.signal.aborted) {
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (requestId !== requestIdRef.current || controller.signal.aborted) {
        return;
      }
      if (!response.ok) {
        throw new Error(data.detail || `Server error (${response.status}).`);
      }

      // Response arrived cleanly — disarm deadline timer immediately before local completion animation
      window.clearTimeout(localTimeoutId);
      if (abortTimeoutRef.current === localTimeoutId) {
        abortTimeoutRef.current = null;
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
      const nextReport = {
        month_year: formData.month_year.trim(),
        child_name: formData.child_name.trim(),
        child_age_stage: formData.child_age_stage.trim(),
        foster_home_parents: formData.foster_home_parents.trim(),
        support_worker: formData.support_worker.trim(),
        case_worker: formData.case_worker.trim(),
        ...restoredNarratives,
        style_id: data.style_id || "",
        style_label: data.style_label || "",
        capped_fields: Array.isArray(data.capped_fields) ? data.capped_fields : [],
        model_used_role: data.model_used_role || requestedRole,
        model_used_label: data.model_used_label || "",
        used_fallback_switch: Boolean(data.used_fallback_switch),
        thinking_level_used:
          normalizeThinkingLevel(data.thinking_level_used) || requestedThinkingLevel,
        annual_medical_date: formData.annual_medical_date.trim(),
        annual_dental_date: formData.annual_dental_date.trim(),
        annual_optical_date: formData.annual_optical_date.trim(),
        appointments: formData.appointments,
        family_visits: Array.isArray(formData.family_visits) ? formData.family_visits : [],
        respite_relief: formData.respite_relief,
        report_date: formData.report_date.trim() || formData.month_year.trim(),
        foster_parents_signature_names: formData.foster_parents_signature_names.trim(),
      };
      const finalElapsedSec = (Date.now() - startedAt) / 1000;
      if (progressIntervalRef.current) {
        window.clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      setGenerationProgress({
        active: true,
        percent: 100,
        stageIndex: GENERATION_STAGES.length,
        label: "Complete! Restoring names locally...",
        elapsedSec: finalElapsedSec,
        completing: true,
      });

      await new Promise((resolve) => {
        progressFinishTimerRef.current = window.setTimeout(() => {
          progressFinishTimerRef.current = null;
          resolve();
        }, 420);
      });

      if (requestId !== requestIdRef.current || controller.signal.aborted) {
        return;
      }

      setErrorBanner("");
      commitDocDiscrete(
        (prev) => ({
          ...prev,
          generatedReport: nextReport,
        }),
        { label: excludeStyleId ? "Regenerated wording" : "Generated report" }
      );
      if (data.used_fallback_switch) {
        const busyName = requestedRole === "primary" ? "Primary" : "Fallback";
        const actualLabel = data.model_used_label || "backup model";
        const actualThinking =
          normalizeThinkingLevel(data.thinking_level_used) || requestedThinkingLevel;
        const thinkingSuffix =
          actualThinking !== requestedThinkingLevel
            ? ` (${actualThinking.charAt(0).toUpperCase()}${actualThinking.slice(1)} thinking)`
            : "";
        showToast(
          `${busyName} was busy — generated using ${actualLabel}${thinkingSuffix}`,
          { durationMs: 4200 }
        );
      }
      setGenerationProgress(IDLE_PROGRESS);
      setIsGenerating(false);
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      const reason = abortReasonRef.current;
      abortReasonRef.current = null;
      stopProgressTimers();
      setGenerationProgress(IDLE_PROGRESS);
      setIsGenerating(false);

      if (err?.name === "AbortError" && reason === "user") {
        return;
      }
      if (err?.name === "AbortError" || reason === "timeout") {
        setErrorBanner(
          generatedReport
            ? "Request timed out — AI servers are taking too long. Previous draft still shown. Try again or switch models."
            : "Request timed out — AI servers are taking too long. Try again or switch models."
        );
      } else {
        setErrorBanner(
          err.message ||
            "Could not reach the backend API. Make sure FastAPI is running on http://localhost:8000."
        );
      }
      if (window.innerWidth < 1024) setViewMode("edit");
    } finally {
      window.clearTimeout(localTimeoutId);
      if (requestId === requestIdRef.current) {
        isGeneratingRef.current = false;
        if (abortTimeoutRef.current === localTimeoutId) {
          abortTimeoutRef.current = null;
        }
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    }
  };

  const handleUpdatePreviewField = (key, value) => {
    setDocDebounced(
      (prev) => ({
        ...prev,
        generatedReport: prev.generatedReport
          ? { ...prev.generatedReport, [key]: value }
          : prev.generatedReport,
      }),
      { label: "Edited preview" }
    );
  };

  // Two-way sync for Header, Footer, Family Visits, and Respite edited directly in Draft Edit Preview
  const handleSyncPreviewField = (key, value) => {
    setDocDebounced(
      (prev) => ({
        formData: { ...prev.formData, [key]: value },
        generatedReport: prev.generatedReport
          ? { ...prev.generatedReport, [key]: value }
          : prev.generatedReport,
      }),
      { label: `Edited ${key.replace(/_/g, " ")}` }
    );
    if (validationErrors[key]) {
      setValidationErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSyncPreviewArray = (key, rows, meta = {}) => {
    const label = meta.label || `Updated ${key.replace(/_/g, " ")}`;
    if (meta.discrete) {
      const changed = commitDocDiscrete(
        (prev) => ({
          formData: { ...prev.formData, [key]: rows },
          generatedReport: prev.generatedReport
            ? { ...prev.generatedReport, [key]: rows }
            : prev.generatedReport,
        }),
        { label }
      );
      if (changed && meta.toast) {
        showToast(meta.toast, { onUndo: meta.undoable ? handlePerformUndo : null });
      }
    } else {
      setDocDebounced(
        (prev) => ({
          formData: { ...prev.formData, [key]: rows },
          generatedReport: prev.generatedReport
            ? { ...prev.generatedReport, [key]: rows }
            : prev.generatedReport,
        }),
        { label }
      );
    }
  };

  const handleJumpToSection = (sectionId) => {
    const targetTab = SECTION_ID_TO_TAB[sectionId] || "setup";
    setActiveTab(targetTab);
    if (viewMode === "preview") {
      setViewMode(window.innerWidth >= 1024 ? "split" : "edit");
    }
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

      setDownloadSuccess(true);
      window.setTimeout(() => setDownloadSuccess(false), 1600);
    } catch (err) {
      setErrorBanner(err.message || "Failed to export .docx file.");
    } finally {
      setIsExporting(false);
    }
  };

  const showFormArea = viewMode === "edit" || viewMode === "split";
  const showPreviewArea = viewMode === "split" || viewMode === "preview";

  const statusTitle = backendStatus
    ? backendStatus.gemini_configured
      ? `API Ready (${backendStatus.gemini_model})`
      : "Set GEMINI_API_KEY in backend/.env"
    : "FosterReport AI";

  const ghostBtnClass =
    "btn-ghost fr-btn-press inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-transparent px-2 text-xs font-medium text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] xl:px-2.5";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-app)] text-[var(--text-primary)] lg:h-screen lg:overflow-hidden">
      {/* Slim Top Header Bar (~56px) */}
      <header className="z-30 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 lg:h-14 lg:flex-nowrap lg:gap-2.5 lg:px-3.5 lg:py-0">
          {/* Left: Clean Logo + Profiles Popover */}
          <div className="flex shrink-0 items-center gap-2">
            <div
              title={statusTitle}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(0,0,0,0.3)]"
            >
              <BrainCircuit className="h-4 w-4" strokeWidth={1.9} />
            </div>
            <h1 className="shrink-0 whitespace-nowrap text-sm font-semibold tracking-tight leading-none text-[var(--text-primary)]">
              FosterReport AI
            </h1>

            <div className="shrink-0 pl-0.5">
              <ProfileBar
                profiles={profiles}
                activeProfileId={activeProfileId}
                onSelectProfile={handleSelectProfile}
                onSaveProfile={handleSaveProfile}
                onDeleteProfile={handleDeleteProfile}
              />
            </div>

            {/* Compact In-Memory Undo / Redo Pill */}
            <div
              role="group"
              aria-label="Undo and redo history"
              className="hidden shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5 sm:inline-flex"
            >
              <button
                type="button"
                onClick={handlePerformUndo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo (Ctrl+Z)"
                className="btn-ghost fr-btn-press inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5 shrink-0" />
              </button>
              <span aria-hidden="true" className="h-4 w-px bg-[var(--border-subtle)]" />
              <button
                type="button"
                onClick={handlePerformRedo}
                disabled={!canRedo}
                title="Redo (Ctrl+Y)"
                aria-label="Redo (Ctrl+Y)"
                className="btn-ghost fr-btn-press inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>

          {/* Center: Sliding Segmented Mode Toggle */}
          <div
            ref={tablistRef}
            role="tablist"
            aria-label="Workspace layout mode"
            className="relative order-3 flex w-full shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-segmented)] p-0.5 sm:w-auto lg:order-2"
          >
            {/* Sliding Background Pill */}
            {pillStyle.ready && (
              <span
                aria-hidden="true"
                className="segmented-pill pointer-events-none absolute bottom-0.5 left-0 top-0.5 rounded-md border border-[var(--border-subtle)]"
                style={{
                  transform: `translateX(${pillStyle.left}px)`,
                  width: `${pillStyle.width}px`,
                }}
              />
            )}

            <button
              ref={(el) => {
                modeBtnRefs.current.edit = el;
              }}
              type="button"
              role="tab"
              aria-selected={viewMode === "edit"}
              onClick={() => setViewMode("edit")}
              className={`fr-btn-press relative z-10 inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] sm:flex-initial ${
                viewMode === "edit"
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <FileEdit className="h-3.5 w-3.5 shrink-0" />
              Edit Form
            </button>
            <button
              ref={(el) => {
                modeBtnRefs.current.split = el;
              }}
              type="button"
              role="tab"
              aria-selected={viewMode === "split"}
              onClick={() => setViewMode("split")}
              className={`fr-btn-press relative z-10 hidden shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] lg:inline-flex ${
                viewMode === "split"
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5 shrink-0" />
              Split View
            </button>
            <button
              ref={(el) => {
                modeBtnRefs.current.preview = el;
              }}
              type="button"
              role="tab"
              aria-selected={viewMode === "preview"}
              onClick={() => setViewMode("preview")}
              className={`fr-btn-press relative z-10 inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] sm:flex-initial ${
                viewMode === "preview"
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              Preview Report
            </button>
          </div>

          {/* Right: Action Buttons */}
          <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
            <button
              type="button"
              onClick={handleToggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className={`${ghostBtnClass} w-8 shrink-0 justify-center px-0 xl:px-0`}
            >
              {theme === "dark" ? (
                <Sun
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out ${
                    themeSpinning ? "rotate-90" : "rotate-0"
                  }`}
                />
              ) : (
                <Moon
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out ${
                    themeSpinning ? "rotate-90" : "rotate-0"
                  }`}
                />
              )}
            </button>

            <button
              type="button"
              onClick={handleLoadSample}
              title="Load synthetic sample report"
              className={ghostBtnClass}
            >
              <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline xl:hidden">Sample</span>
              <span className="hidden xl:inline">Load Sample</span>
            </button>

            <button
              type="button"
              onClick={() => hasAnyReportContent && setShowClearAllModal(true)}
              disabled={!hasAnyReportContent}
              title="Clear All"
              aria-label="Clear All"
              className={`${ghostBtnClass} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--border-subtle)] disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]`}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">Clear All</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={isGenerating}
              className="btn-primary-sheen relative inline-flex h-8 shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-lg bg-[var(--accent)] px-2.5 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:cursor-not-allowed disabled:opacity-90 xl:px-3"
            >
              {isGenerating && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-white/75 transition-all duration-150 ease-out"
                  style={{ width: `${generationProgress.percent}%` }}
                />
              )}
              {isGenerating ? (
                <>
                  {generationProgress.completing ? (
                    <Check
                      className="animate-pop-in relative z-10 h-3.5 w-3.5 shrink-0 text-emerald-200"
                      strokeWidth={2.5}
                    />
                  ) : (
                    <Loader2 className="relative z-10 h-3.5 w-3.5 shrink-0 animate-spin" />
                  )}
                  <span className="relative z-10 tabular-nums">
                    {generationProgress.completing
                      ? "100%"
                      : `Generating ${generationProgress.percent}%`}
                  </span>
                </>
              ) : (
                <>
                  <Wand2 className="icon-wand relative z-10 h-3.5 w-3.5 shrink-0" />
                  <span className="relative z-10">Generate Report</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={!generatedReport || isExporting}
              title={
                generatedReport
                  ? "Download ENVIROS .docx report"
                  : "Generate a report first to download .docx"
              }
              className={`btn-dir-download fr-btn-press inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:cursor-not-allowed ${
                generatedReport
                  ? "bg-[var(--btn-contrast-bg)] text-[var(--btn-contrast-text)] hover:bg-[var(--btn-contrast-hover)]"
                  : "border border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)] opacity-60"
              }`}
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : downloadSuccess ? (
                <Check className="animate-pop-in h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]" />
              ) : (
                <FileDown className="icon-download h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {downloadSuccess ? "Downloaded" : "Download .docx"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Auto-Dismissing Error Banner with Countdown Bar & Retry */}
      <ErrorBanner
        error={errorObj}
        onRetry={() => handleGenerate(lastGenOptionsRef.current || {})}
        onSwitchAndRetry={
          modelCatalog.has_fallback
            ? () => {
                const nextRole = effectiveModelChoice === "primary" ? "fallback" : "primary";
                setModelPrefs((prev) => ({ ...prev, modelChoice: nextRole }));
                handleGenerate({
                  ...(lastGenOptionsRef.current || {}),
                  modelChoiceOverride: nextRole,
                });
              }
            : undefined
        }
        onDismissComplete={() => setErrorObj(null)}
      />

      {/* Main Full-Viewport Body */}
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {showFormArea && (
          <FormSidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            formData={formData}
            validationErrors={validationErrors}
          />
        )}

        <div
          ref={splitContainerRef}
          className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row lg:overflow-hidden"
        >
          {showFormArea && (
            <section
              aria-label="Report form workspace"
              style={
                viewMode === "split"
                  ? { flexBasis: `${splitRatio}%`, width: `${splitRatio}%` }
                  : undefined
              }
              className={`flex min-h-0 min-w-0 flex-col lg:overflow-hidden ${
                viewMode === "split" ? "max-lg:!w-full lg:shrink-0 lg:grow-0" : "flex-1"
              }`}
            >
              <ReportForm
                formData={formData}
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                viewMode={viewMode}
                onChangeField={handleFieldChange}
                onChangeDefaultLength={handleDefaultLengthChange}
                onChangeSectionLength={handleSectionLengthChange}
                onResetAllLengthOverrides={handleResetAllLengthOverrides}
                modelCatalog={modelCatalog}
                modelChoice={effectiveModelChoice}
                autoFallback={modelPrefs.autoFallback}
                thinkingLevel={modelPrefs.thinkingLevel}
                onChangeModelChoice={(role) =>
                  setModelPrefs((prev) => ({
                    ...prev,
                    modelChoice: role === "fallback" ? "fallback" : "primary",
                  }))
                }
                onChangeAutoFallback={(checked) =>
                  setModelPrefs((prev) => ({ ...prev, autoFallback: Boolean(checked) }))
                }
                onChangeThinkingLevel={(level) => {
                  const next = normalizeThinkingLevel(level) || "low";
                  setModelPrefs((prev) => ({ ...prev, thinkingLevel: next }));
                }}
                onApplyCombo={handleApplyCombo}
                onChangeAppointments={(rows, meta) =>
                  handleArrayChange("appointments", rows, meta)
                }
                onChangeFamilyVisits={(rows, meta) =>
                  handleArrayChange("family_visits", rows, meta)
                }
                onChangeRespite={(rows, meta) =>
                  handleArrayChange("respite_relief", rows, meta)
                }
                onClearSection={handleClearSection}
                onGenerate={() => handleGenerate()}
                validationErrors={validationErrors}
              />
            </section>
          )}

          {viewMode === "split" && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize form and preview panes"
              aria-valuemin={MIN_SPLIT_RATIO}
              aria-valuemax={MAX_SPLIT_RATIO}
              aria-valuenow={Math.round(splitRatio)}
              tabIndex={0}
              data-dragging={isDraggingSplit}
              title="Drag to resize panes • Double-click to reset (56% / 44%)"
              onPointerDown={handleDividerPointerDown}
              onDoubleClick={handleDividerDoubleClick}
              onKeyDown={handleDividerKeyDown}
              className="split-divider hidden shrink-0 items-center justify-center lg:flex"
            >
              <span aria-hidden="true" className="split-divider-line" />
              <span aria-hidden="true" className="split-divider-grip" />
            </div>
          )}

          {showPreviewArea && (
            <section
              aria-label="Report preview workspace"
              className={`min-h-0 min-w-0 flex-1 lg:overflow-hidden ${
                viewMode === "split" ? "hidden border-t border-[var(--border-subtle)] lg:block lg:border-t-0" : "block"
              }`}
            >
              <ReportPreview
                report={generatedReport}
                formData={formData}
                modelCatalog={modelCatalog}
                modelChoice={effectiveModelChoice}
                autoFallback={modelPrefs.autoFallback}
                thinkingLevel={modelPrefs.thinkingLevel}
                onUpdateField={handleUpdatePreviewField}
                onSyncField={handleSyncPreviewField}
                onSyncArray={handleSyncPreviewArray}
                onDownloadDocx={handleDownloadDocx}
                onRegenerateDifferent={() =>
                  handleGenerate({ excludeStyleId: generatedReport?.style_id || "" })
                }
                onJumpToSection={handleJumpToSection}
                onLoadSample={handleLoadSample}
                overlapInfo={overlapInfo}
                isExporting={isExporting}
                isGenerating={isGenerating}
                generationProgress={generationProgress}
                onCancelGenerate={handleCancelGenerate}
                downloadSuccess={downloadSuccess}
              />
            </section>
          )}
        </div>
      </main>

      {/* Clear All Confirmation Modal */}
      {showClearAllModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-all-modal-title"
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onClick={() => setShowClearAllModal(false)}
        >
          <div
            className="animate-modal-center w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="clear-all-modal-title"
              className="text-sm font-semibold text-[var(--text-primary)]"
            >
              Clear entire report?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              This will clear all form fields, narrative notes, appointments, family visits,
              respite entries, and the generated preview.
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]" />
              <span>Saved profiles, theme, and layout settings will NOT be deleted.</span>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                ref={clearCancelBtnRef}
                type="button"
                onClick={() => setShowClearAllModal(false)}
                className="fr-btn-press inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-transparent px-3 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="btn-destructive fr-btn-press inline-flex h-8 items-center rounded-lg border border-[var(--semantic-rose-border)] bg-[var(--semantic-rose-bg)] px-3 text-xs font-semibold text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--semantic-rose)]"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-Blocking Animated Toast Notification */}
      <ToastHost toast={toast} onDismissComplete={() => setToast(null)} />
    </div>
  );
}

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  ShieldCheck,
  X,
} from "lucide-react";
import { getLengthLabel } from "../data/lengthOptions";

const GUIDE_TABS = [
  { id: "combos", label: "Combos" },
  { id: "thinking", label: "Thinking & Length" },
  { id: "models", label: "Model & Fields" },
];

const THINKING_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

function formatThinkingLabel(level) {
  return THINKING_LABELS[level] || "Low";
}

export default function SettingsGuideModal({
  open,
  initialTab = "combos",
  modelCatalog,
  modelChoice = "primary",
  autoFallback = true,
  defaultLength = "auto",
  thinkingLevel = "low",
  onApplyCombo,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState(initialTab || "combos");

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab || "combos");
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const primaryLabel =
    modelCatalog?.models?.find((m) => m.role === "primary")?.label || "Primary model";
  const fallbackLabel =
    modelCatalog?.models?.find((m) => m.role === "fallback")?.label || "Not configured";
  const hasFallback = Boolean(modelCatalog?.has_fallback);
  const activeRoleLabel = modelChoice === "fallback" ? "Fallback" : "Primary";
  const activeModelLabel = modelChoice === "fallback" ? fallbackLabel : primaryLabel;

  const combos = [
    {
      id: "routine-short",
      title: "Routine Short Notes",
      length: "auto",
      thinking: "low",
      modelHint: `Primary (${primaryLabel})`,
      description:
        "Fastest everyday option. Brief notes stay brief automatically via backend hard caps.",
    },
    {
      id: "quick-draft",
      title: "Quick Draft / Wording Test",
      length: "short",
      thinking: "low",
      modelHint: "Primary or Fallback",
      description:
        "1–2 crisp sentences per section. Best for rapid trial runs or Regenerate clicks.",
    },
    {
      id: "standard-monthly",
      title: "Standard Monthly Report",
      badge: "Recommended",
      length: "auto",
      thinking: "medium",
      modelHint: `Primary (${primaryLabel}) + Auto-switch ON`,
      description:
        "Best default for real reports: keeps short logs tight while giving messy multi-date logs stronger rule checking.",
    },
    {
      id: "consistent-polish",
      title: "Consistent Narrative Polish",
      length: "medium",
      thinking: "medium",
      modelHint: `Primary (${primaryLabel}) + Auto-switch ON`,
      description:
        "Steady mid-length paragraphs with cleaner date placement and fewer slipped clichés.",
    },
    {
      id: "heavy-log",
      title: "Heavy / Multi-Date Care Log",
      length: "long",
      thinking: "medium",
      modelHint: `Primary (${primaryLabel}) + Auto-switch ON`,
      description:
        "Detailed narratives for dense logs without High's extra latency or timeout risk.",
    },
    {
      id: "complex-final",
      title: "Complex Final-Draft Check",
      length: "long",
      thinking: "high",
      modelHint: `Primary (${primaryLabel}) + Auto-switch ON`,
      description:
        "Slowest and uses the most thinking tokens. Reserve for tangled logs where Medium misses nuance.",
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-guide-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-modal-center flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="settings-guide-title"
                className="text-sm font-semibold text-[var(--text-primary)]"
              >
                AI Settings Guide
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Quick reference for Thinking Level, Output Length, model switching, and AI-only fields.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings guide"
              className="btn-ghost fr-btn-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Live Current Setup Strip */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">Active:</span>
            <span>
              {activeRoleLabel} · {activeModelLabel}
            </span>
            <span className="text-[var(--border-hover)]">·</span>
            <span>
              Length:{" "}
              <strong className="font-medium text-[var(--text-primary)]">
                {getLengthLabel(defaultLength)}
              </strong>
            </span>
            <span className="text-[var(--border-hover)]">·</span>
            <span>
              Thinking:{" "}
              <strong className="font-medium text-[var(--text-primary)]">
                {formatThinkingLabel(thinkingLevel)}
              </strong>
            </span>
            <span className="text-[var(--border-hover)]">·</span>
            <span>
              Auto-switch:{" "}
              <strong
                className={`font-medium ${
                  autoFallback && hasFallback
                    ? "text-[var(--semantic-emerald)]"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {autoFallback && hasFallback ? "ON" : "OFF"}
              </strong>
            </span>

            {hasFallback && !autoFallback && (
              <span className="ml-auto inline-flex items-center rounded-md border border-[var(--semantic-amber-border,var(--border-subtle))] bg-[var(--semantic-amber-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--semantic-amber)]">
                Tip: turn on Auto-switch for real reports
              </span>
            )}
            {modelChoice === "fallback" && (
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                Currently pinned to Fallback
              </span>
            )}
          </div>
        </div>

        {/* 3-Tab Switcher */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5">
          <div
            role="tablist"
            aria-label="Settings guide sections"
            className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-segmented)] p-1"
          >
            {GUIDE_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`fr-btn-press rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                    selected
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="slim-scroll flex-1 overflow-y-auto p-4">
          {activeTab === "combos" && (
            <div key="tab-combos" className="animate-fade-slide-up space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {combos.map((combo) => {
                  const isActive =
                    defaultLength === combo.length && thinkingLevel === combo.thinking;
                  return (
                    <div
                      key={combo.id}
                      className={`flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                        isActive
                          ? "border-[var(--accent)]/50 bg-[var(--accent-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-input)] hover:border-[var(--border-hover)]"
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                            {combo.title}
                          </h3>
                          <div className="flex items-center gap-1.5">
                            {combo.badge && (
                              <span className="rounded border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                                {combo.badge}
                              </span>
                            )}
                            {isActive && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-[var(--semantic-emerald-border)] bg-[var(--semantic-emerald-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--semantic-emerald)]">
                                <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                                Active
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[var(--text-primary)]">
                            {getLengthLabel(combo.length)}
                          </span>
                          <span className="text-[var(--text-muted)]">+</span>
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[var(--text-primary)]">
                            {formatThinkingLabel(combo.thinking)}
                          </span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="italic text-[var(--text-secondary)]">
                            {combo.modelHint}
                          </span>
                        </div>

                        <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                          {combo.description}
                        </p>
                      </div>

                      <div className="mt-2.5 flex justify-end">
                        <button
                          type="button"
                          disabled={isActive}
                          onClick={() => onApplyCombo?.(combo.length, combo.thinking)}
                          className={`fr-btn-press inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                            isActive
                              ? "cursor-default border border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)] opacity-70"
                              : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                          }`}
                        >
                          {isActive ? "Applied" : "Use combo"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Slim "Combos to skip" callout */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-amber)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Combos to skip</span>
                </div>
                <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  <li>
                    <strong className="font-medium text-[var(--text-primary)]">
                      Short + High
                    </strong>{" "}
                    — Wastes wait time and thinking tokens on a strict 1–2 sentence cap.
                  </li>
                  <li>
                    <strong className="font-medium text-[var(--text-primary)]">
                      Long + Low on Fallback
                    </strong>{" "}
                    — Higher chance of generic wording, repeated phrases, or clunky{" "}
                    <code>[DATE_n]</code> placement in long text.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === "thinking" && (
            <div key="tab-thinking" className="animate-fade-slide-up space-y-3.5">
              <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)]">
                Output Length controls <strong>how much</strong> is written. Thinking Level
                controls <strong>how carefully</strong> the AI plans and checks rules before
                writing.
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
                  Thinking Level
                </h3>
                <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]">
                  <div className="divide-y divide-[var(--border-subtle)] text-xs">
                    <div className="grid gap-1 px-3.5 py-2.5 sm:grid-cols-[90px_1fr]">
                      <span className="font-semibold text-[var(--text-primary)]">Low</span>
                      <span className="text-[var(--text-secondary)]">
                        Fastest · fewest thinking tokens · Best for clean bullet notes,
                        testing, and fast iteration.
                      </span>
                    </div>
                    <div className="grid gap-1 px-3.5 py-2.5 sm:grid-cols-[90px_1fr]">
                      <span className="font-semibold text-[var(--text-primary)]">Medium</span>
                      <span className="text-[var(--text-secondary)]">
                        Balanced · moderate tokens · Tighter adherence to JSON rules,{" "}
                        <code>[DATE_n]</code> placeholders, <code>avoid_phrases</code>, and
                        mixed/multi-date notes.
                      </span>
                    </div>
                    <div className="grid gap-1 px-3.5 py-2.5 sm:grid-cols-[90px_1fr]">
                      <span className="font-semibold text-[var(--text-primary)]">High</span>
                      <span className="text-[var(--text-secondary)]">
                        Slowest · highest tokens &amp; timeout risk · Deepest check for
                        dense, tangled logs; overkill for simple rewriting.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Default Output Length (Auto · Short · Medium · Long)
                </h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  <strong className="font-medium text-[var(--text-primary)]">Auto</strong>{" "}
                  adapts to note density. Per-section overrides always beat Default Output
                  Length, and backend hard caps (<code>capped_fields</code>) prevent
                  inventing filler on very brief notes even when Medium or Long is selected.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Low + Regenerate Different Wording
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  Clicking <strong>Regenerate Different Wording</strong> re-sends a fresh
                  request using your active Model, Thinking Level, and Length (style
                  rotation + <code>avoid_phrases</code> keep wording fresh; rapid
                  back-to-back clicks still count toward API rate limits).
                </p>
              </div>
            </div>
          )}

          {activeTab === "models" && (
            <div key="tab-models" className="animate-fade-slide-up space-y-3.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-text)]">
                    Primary
                  </span>
                  <h3 className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">
                    {primaryLabel}
                  </h3>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    Best default for narrative polish and following multiple prompt rules at
                    once.
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Fallback
                  </span>
                  <h3 className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">
                    {fallbackLabel}
                  </h3>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    Faster, lighter backup model built for high-volume text — great backup
                    during <code>503</code>/<code>429</code> spikes, though long prose can
                    sound slightly simpler.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Auto-switch if busy
                </h3>
                <ul className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  <li>
                    Keep <strong className="font-medium text-[var(--text-primary)]">ON</strong>{" "}
                    for real reports so temporary <code>503</code>/<code>429</code> spikes
                    retry seamlessly on the other model instead of failing.
                  </li>
                  <li>
                    <strong className="font-medium text-[var(--text-primary)]">
                      Auto-bump behavior:
                    </strong>{" "}
                    When an automatic switch moves from Primary to the lighter Fallback (
                    {fallbackLabel}) while Thinking Level is <strong>Low</strong>, the backend
                    automatically runs Fallback at <strong>Medium</strong> for safer
                    rule-following (shown in the toast and preview status pill). Manual
                    Fallback + Low stays on Low.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  AI-Only Tone &amp; Privacy Fields
                </h3>
                <ul className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  <li>
                    <strong className="font-medium text-[var(--text-primary)]">
                      Child Age / Developmental Stage:
                    </strong>{" "}
                    Guides age-appropriate tone only — never printed on the report.
                  </li>
                  <li>
                    <strong className="font-medium text-[var(--text-primary)]">
                      Pronouns:
                    </strong>{" "}
                    Guides grammar only — never sent with the child&apos;s real name.
                  </li>
                  <li>
                    <strong className="font-medium text-[var(--text-primary)]">
                      Preferred / First Name:
                    </strong>{" "}
                    Restored <strong>locally</strong> after generation in place of{" "}
                    <code>[CHILD_NAME]</code>; leave blank to auto-use the first word.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]" />
            <span>
              Zero PII leaves your browser — names and dates are masked locally before
              calling Gemini and restored afterward.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost fr-btn-press inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-transparent px-3 text-xs font-medium text-[var(--text-secondary)]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

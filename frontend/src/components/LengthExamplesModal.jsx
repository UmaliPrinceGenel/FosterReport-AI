import { useEffect, useState } from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import { EXAMPLE_SOURCE_NOTE, LENGTH_OPTIONS } from "../data/lengthOptions";

export default function LengthExamplesModal({
  open,
  currentDefault,
  onApplyDefault,
  onClose,
}) {
  const [previewId, setPreviewId] = useState(currentDefault || "auto");

  useEffect(() => {
    if (open) {
      setPreviewId(currentDefault || "auto");
    }
  }, [open, currentDefault]);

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

  const activeOpt =
    LENGTH_OPTIONS.find((opt) => opt.id === previewId) || LENGTH_OPTIONS[0];
  const isAlreadyDefault = currentDefault === activeOpt.id;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="length-examples-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-modal-center w-full max-w-2xl overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-3">
          <div>
            <h2
              id="length-examples-title"
              className="text-sm font-semibold text-[var(--text-primary)]"
            >
              Output Length Examples
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Compare how the same caregiver note reads across all four modes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close examples modal"
            className="btn-ghost fr-btn-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4">
          {/* Source note */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2.5">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Example Source Note (Hygiene)
            </span>
            <p className="mt-1 text-xs italic text-[var(--text-secondary)]">
              &ldquo;{EXAMPLE_SOURCE_NOTE}&rdquo;
            </p>
          </div>

          {/* 4-option segmented switcher */}
          <div
            role="tablist"
            aria-label="Preview output length"
            className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-segmented)] p-1"
          >
            {LENGTH_OPTIONS.map((opt) => {
              const selected = opt.id === activeOpt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setPreviewId(opt.id)}
                  className={`fr-btn-press rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
                    selected
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Sample Output Card */}
          <div
            key={activeOpt.id}
            className="animate-fade-slide-up space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {activeOpt.label} Mode
              </span>
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-text)]">
                {activeOpt.badge}
              </span>
            </div>

            <p className="text-xs text-[var(--text-secondary)]">
              {activeOpt.description}
            </p>

            {activeOpt.noteHint && (
              <p className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                {activeOpt.noteHint}
              </p>
            )}

            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3 text-[13px] leading-relaxed text-[var(--text-primary)]">
              {activeOpt.sampleParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </div>

          {/* Disclaimer */}
          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]" />
            <span>
              Target length adjusts structure and detail only — brief notes are automatically
              capped so AI never invents missing facts.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost fr-btn-press inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-transparent px-3 text-xs font-medium text-[var(--text-secondary)]"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isAlreadyDefault}
            onClick={() => {
              onApplyDefault(activeOpt.id);
              onClose();
            }}
            className={`fr-btn-press inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
              isAlreadyDefault
                ? "border border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)] opacity-60"
                : "btn-primary-sheen bg-[var(--accent)] text-white"
            }`}
          >
            {isAlreadyDefault ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--semantic-emerald)]" />
                Current Default
              </>
            ) : (
              <>Use this length</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

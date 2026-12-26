import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Undo2, X } from "lucide-react";

const EXIT_DURATION_MS = 260;

export default function ToastHost({ toast, onDismissComplete }) {
  const [phase, setPhase] = useState("idle"); // "idle" | "visible" | "exiting"
  const [isPaused, setIsPaused] = useState(false);

  const dismissTimerRef = useRef(null);
  const exitTimerRef = useRef(null);
  const startedAtRef = useRef(0);
  const remainingRef = useRef(0);
  const activeToastIdRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (exitTimerRef.current) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const beginExit = useCallback(() => {
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    setPhase((prev) => (prev === "idle" ? "idle" : "exiting"));
    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      setPhase("idle");
      activeToastIdRef.current = null;
      onDismissComplete?.();
    }, EXIT_DURATION_MS);
  }, [onDismissComplete]);

  const scheduleDismiss = useCallback(
    (ms) => {
      if (dismissTimerRef.current) window.clearTimeout(dismissTimerRef.current);
      startedAtRef.current = Date.now();
      remainingRef.current = ms;
      dismissTimerRef.current = window.setTimeout(() => {
        dismissTimerRef.current = null;
        beginExit();
      }, ms);
    },
    [beginExit]
  );

  useEffect(() => {
    if (!toast) {
      clearTimers();
      setPhase("idle");
      setIsPaused(false);
      activeToastIdRef.current = null;
      return;
    }

    if (toast.id !== activeToastIdRef.current) {
      clearTimers();
      activeToastIdRef.current = toast.id;
      setIsPaused(false);
      setPhase("visible");
      const duration = toast.durationMs || (toast.onUndo ? 5500 : 3000);
      scheduleDismiss(duration);
    }
  }, [toast, clearTimers, scheduleDismiss]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleMouseEnter = () => {
    if (phase !== "visible") return;
    setIsPaused(true);
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(250, remainingRef.current - elapsed);
    }
  };

  const handleMouseLeave = () => {
    if (phase !== "visible") return;
    setIsPaused(false);
    scheduleDismiss(remainingRef.current);
  };

  const handleUndoClick = () => {
    const fn = toast?.onUndo;
    if (fn) {
      fn();
    } else {
      beginExit();
    }
  };

  if (!toast || phase === "idle") return null;

  const duration = toast.durationMs || (toast.onUndo ? 5500 : 3000);

  return (
    <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-full max-w-[calc(100vw-2rem)] -translate-x-1/2 flex justify-center lg:bottom-[68px] lg:w-auto">
      <div
        key={toast.id}
        role="status"
        aria-live="polite"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`pointer-events-auto relative inline-flex max-w-full items-center gap-2.5 overflow-hidden rounded-xl border border-[var(--border-hover)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-popover)] ${
          phase === "exiting" ? "animate-toast-out" : "animate-toast-in"
        }`}
      >
        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-emerald)]" strokeWidth={2.5} />
        <span className="truncate">{toast.message}</span>

        {toast.onUndo && (
          <button
            type="button"
            onClick={handleUndoClick}
            className="btn-ghost fr-btn-press inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-secondary-btn)] px-2 text-[11px] font-semibold text-[var(--accent-text)] hover:border-[var(--accent)]"
          >
            <Undo2 className="h-3 w-3" />
            Undo
          </button>
        )}

        <button
          type="button"
          onClick={beginExit}
          aria-label="Dismiss notification"
          title="Dismiss"
          className="btn-ghost fr-btn-press inline-flex min-h-[26px] min-w-[26px] shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.25} />
        </button>

        {/* Bottom countdown bar (pauses on hover) */}
        <span
          aria-hidden="true"
          className="countdown-bar absolute bottom-0 left-0 h-[2px] w-full bg-[var(--accent)]/60"
          style={{
            animationDuration: `${duration}ms`,
            animationPlayState: isPaused || phase === "exiting" ? "paused" : "running",
          }}
        />
      </div>
    </div>
  );
}

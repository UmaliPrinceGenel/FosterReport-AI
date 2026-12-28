import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";

const EXIT_DURATION_MS = 260;
const RETRYABLE_RE = /503|504|429|high demand|temporarily|timeout|timed out|network|could not reach/i;
const SWITCHABLE_RE = /503|504|429|high demand|temporarily|rate limit|timeout|timed out/i;

export default function ErrorBanner({
  error,
  onRetry,
  onSwitchAndRetry,
  switchLabel = "Switch & Retry",
  onDismissComplete,
}) {
  const [phase, setPhase] = useState("idle"); // "idle" | "visible" | "exiting"
  const [isPaused, setIsPaused] = useState(false);

  const dismissTimerRef = useRef(null);
  const exitTimerRef = useRef(null);
  const startedAtRef = useRef(0);
  const remainingRef = useRef(8000);
  const activeIdRef = useRef(null);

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
      activeIdRef.current = null;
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
    if (!error) {
      clearTimers();
      setPhase("idle");
      setIsPaused(false);
      activeIdRef.current = null;
      return;
    }

    if (error.id !== activeIdRef.current) {
      clearTimers();
      activeIdRef.current = error.id;
      setIsPaused(false);
      setPhase("visible");
      const duration = error.message.length > 90 ? 10000 : 8000;
      scheduleDismiss(duration);
    }
  }, [error, clearTimers, scheduleDismiss]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const pauseTimer = () => {
    if (phase !== "visible") return;
    setIsPaused(true);
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(250, remainingRef.current - elapsed);
    }
  };

  const resumeTimer = () => {
    if (phase !== "visible") return;
    setIsPaused(false);
    scheduleDismiss(remainingRef.current);
  };

  if (!error || phase === "idle") return null;

  const duration = error.message.length > 90 ? 10000 : 8000;
  const showRetry = Boolean(onRetry && RETRYABLE_RE.test(error.message));
  const showSwitch = Boolean(onSwitchAndRetry && SWITCHABLE_RE.test(error.message));

  return (
    <div
      key={error.id}
      role="alert"
      onMouseEnter={pauseTimer}
      onMouseLeave={resumeTimer}
      onFocus={pauseTimer}
      onBlur={resumeTimer}
      className={`relative shrink-0 overflow-hidden border-b border-[var(--semantic-rose-border)] bg-[var(--semantic-rose-bg)] text-xs text-[var(--semantic-rose)] ${
        phase === "exiting" ? "animate-banner-out" : "animate-banner-in"
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <p className="leading-snug">{error.message}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {showSwitch && (
            <button
              type="button"
              onClick={() => {
                clearTimers();
                setPhase("idle");
                activeIdRef.current = null;
                onDismissComplete?.();
                onSwitchAndRetry();
              }}
              className="fr-btn-press inline-flex h-[30px] items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 text-[11px] font-semibold text-[var(--accent-text)] hover:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
            >
              <RefreshCw className="h-3 w-3" />
              {switchLabel}
            </button>
          )}
          {showRetry && (
            <button
              type="button"
              onClick={() => {
                clearTimers();
                setPhase("idle");
                activeIdRef.current = null;
                onDismissComplete?.();
                onRetry();
              }}
              className="btn-destructive fr-btn-press inline-flex h-[30px] items-center gap-1 rounded-md border border-[var(--semantic-rose-border)] bg-rose-500/15 px-2.5 text-[11px] font-semibold text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--semantic-rose)]"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
          <button
            type="button"
            onClick={beginExit}
            aria-label="Dismiss error"
            title="Dismiss error"
            className="clear-cancel-btn inline-flex min-h-[30px] min-w-[30px] items-center justify-center rounded-md text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
          >
            <X className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>
      </div>

      {/* Auto-dismiss countdown bar (pauses on hover/focus) */}
      <span
        aria-hidden="true"
        className="countdown-bar block h-[2px] w-full bg-[var(--semantic-rose)]/70"
        style={{
          animationDuration: `${duration}ms`,
          animationPlayState: isPaused || phase === "exiting" ? "paused" : "running",
        }}
      />
    </div>
  );
}

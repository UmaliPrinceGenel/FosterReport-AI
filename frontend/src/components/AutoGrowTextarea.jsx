import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";

function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const AutoGrowTextarea = forwardRef(function AutoGrowTextarea(
  {
    value = "",
    onChange,
    maxHeight,
    minHeight = 84,
    emptyMinHeight,
    animateDurationMs = 220,
    className = "",
    wrapperClassName = "",
    style,
    rows = 1,
    ...rest
  },
  forwardedRef
) {
  const innerRef = useRef(null);
  const lastWidthRef = useRef(0);
  const isMountedRef = useRef(false);
  const sizeTimerRef = useRef(null);
  const overflowTimerRef = useRef(null);
  const transitionEndHandlerRef = useRef(null);

  const [isOverflowing, setIsOverflowing] = useState(false);
  const [sizeChange, setSizeChange] = useState(null); // "grow" | "shrink" | null

  const effectiveEmptyMin =
    typeof emptyMinHeight === "number" && emptyMinHeight > 0 ? emptyMinHeight : minHeight;

  const setRefs = useCallback(
    (node) => {
      innerRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef]
  );

  const clearPendingOverflow = useCallback(() => {
    if (overflowTimerRef.current) {
      window.clearTimeout(overflowTimerRef.current);
      overflowTimerRef.current = null;
    }
    const el = innerRef.current;
    if (el && transitionEndHandlerRef.current) {
      el.removeEventListener("transitionend", transitionEndHandlerRef.current);
      transitionEndHandlerRef.current = null;
    }
  }, []);

  const triggerSizeFeedback = useCallback((direction) => {
    if (sizeTimerRef.current) {
      window.clearTimeout(sizeTimerRef.current);
    }
    setSizeChange(direction);
    sizeTimerRef.current = window.setTimeout(() => {
      setSizeChange(null);
      sizeTimerRef.current = null;
    }, 280);
  }, []);

  const adjustHeight = useCallback(
    ({ animate = false } = {}) => {
      const el = innerRef.current;
      if (!el) return;

      clearPendingOverflow();

      const shouldAnimate = animate && !prefersReducedMotion();
      const prevHeight = el.getBoundingClientRect().height;

      // Measure raw content height without transition interference
      el.style.transition = "none";
      el.style.height = "auto";
      const rawHeight = el.scrollHeight;

      const textValue = typeof value === "string" ? value : String(value ?? "");
      const floor = textValue.trim().length === 0 ? effectiveEmptyMin : minHeight;
      const hasCap = typeof maxHeight === "number" && maxHeight > 0;
      const willOverflow = hasCap && rawHeight > maxHeight;
      const nextHeight = hasCap
        ? Math.min(Math.max(rawHeight, floor), maxHeight)
        : Math.max(rawHeight, floor);

      setIsOverflowing(willOverflow);

      const delta = nextHeight - prevHeight;

      if (!shouldAnimate || Math.abs(delta) < 1) {
        el.style.height = `${nextHeight}px`;
        el.style.overflowY = willOverflow ? "auto" : "hidden";
        return;
      }

      // Restore previous height, keep overflow hidden mid-tween, force reflow, then animate
      el.style.height = `${prevHeight}px`;
      el.style.overflowY = "hidden";
      void el.offsetHeight;

      el.style.transition = `height ${animateDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      el.style.height = `${nextHeight}px`;

      if (Math.abs(delta) >= 6) {
        triggerSizeFeedback(delta > 0 ? "grow" : "shrink");
      }

      const finalizeOverflow = () => {
        clearPendingOverflow();
        const node = innerRef.current;
        if (node) {
          node.style.overflowY = willOverflow ? "auto" : "hidden";
        }
      };

      const onTransitionEnd = (e) => {
        if (e.target === el && e.propertyName === "height") {
          finalizeOverflow();
        }
      };

      transitionEndHandlerRef.current = onTransitionEnd;
      el.addEventListener("transitionend", onTransitionEnd);
      overflowTimerRef.current = window.setTimeout(finalizeOverflow, animateDurationMs + 50);
    },
    [
      animateDurationMs,
      clearPendingOverflow,
      effectiveEmptyMin,
      maxHeight,
      minHeight,
      triggerSizeFeedback,
      value,
    ]
  );

  // Instant on mount; smoothly animated on subsequent value changes
  useLayoutEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      adjustHeight({ animate: false });
      return;
    }
    adjustHeight({ animate: true });
  }, [value, adjustHeight]);

  // Instant recalculation when width changes (e.g., dragging Split View divider)
  useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    lastWidthRef.current = el.getBoundingClientRect().width;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextWidth = entry.contentRect.width;
        if (Math.abs(nextWidth - lastWidthRef.current) > 0.5) {
          lastWidthRef.current = nextWidth;
          adjustHeight({ animate: false });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [adjustHeight]);

  // Cleanup timers and listeners on unmount
  useEffect(() => {
    return () => {
      clearPendingOverflow();
      if (sizeTimerRef.current) {
        window.clearTimeout(sizeTimerRef.current);
        sizeTimerRef.current = null;
      }
    };
  }, [clearPendingOverflow]);

  return (
    <div
      className={`relative w-full ${wrapperClassName}`}
      data-size-change={sizeChange || undefined}
    >
      <textarea
        ref={setRefs}
        rows={rows}
        value={value}
        onChange={onChange}
        data-size-change={sizeChange || undefined}
        style={style}
        className={`autogrow-textarea block resize-none ${className}`}
        {...rest}
      />

      {maxHeight && isOverflowing && (
        <div
          aria-hidden="true"
          className="autogrow-overflow-fade pointer-events-none absolute inset-x-[1px] bottom-[1px] flex h-8 items-end justify-end rounded-b-[7px] px-2 pb-1"
        >
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] shadow-xs">
            <ArrowDown className="h-2.5 w-2.5" strokeWidth={2.25} />
          </span>
        </div>
      )}
    </div>
  );
});

export default AutoGrowTextarea;

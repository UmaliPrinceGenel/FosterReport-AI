import { useCallback, useEffect, useRef, useState } from "react";

const MAX_HISTORY = 40;
const DEFAULT_DEBOUNCE_MS = 500;

function cloneValue(val) {
  if (val === null || typeof val !== "object") return val;
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(val);
    } catch {
      // Fallback below
    }
  }
  return JSON.parse(JSON.stringify(val));
}

function isEqualSnapshot(a, b) {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return a === b;
  }
}

/**
 * Pure in-memory Undo/Redo hook (never persisted to localStorage).
 * Stores { snapshot, label } entries capped at MAX_HISTORY.
 */
export default function useHistoryState(initialValue) {
  const [present, setPresent] = useState(() => cloneValue(initialValue));
  const [past, setPast] = useState([]); // Array<{ snapshot, label }>
  const [future, setFuture] = useState([]); // Array<{ snapshot, label }>

  const presentRef = useRef(present);
  const pastRef = useRef(past);
  const futureRef = useRef(future);

  const pendingBaseRef = useRef(null); // { snapshot, label } | null
  const debounceTimerRef = useRef(null);

  presentRef.current = present;
  pastRef.current = past;
  futureRef.current = future;

  const pushPast = useCallback((entry) => {
    const nextPast = [...pastRef.current, entry];
    const trimmed =
      nextPast.length > MAX_HISTORY ? nextPast.slice(nextPast.length - MAX_HISTORY) : nextPast;
    pastRef.current = trimmed;
    setPast(trimmed);
  }, []);

  const flushPending = useCallback(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const base = pendingBaseRef.current;
    if (!base) return;
    pendingBaseRef.current = null;

    if (!isEqualSnapshot(base.snapshot, presentRef.current)) {
      pushPast(base);
      futureRef.current = [];
      setFuture([]);
    }
  }, [pushPast]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const setDebounced = useCallback(
    (updater, { delayMs = DEFAULT_DEBOUNCE_MS, label = "Edited text" } = {}) => {
      const current = presentRef.current;
      const next = typeof updater === "function" ? updater(current) : updater;
      if (isEqualSnapshot(current, next)) return;

      if (!pendingBaseRef.current) {
        pendingBaseRef.current = { snapshot: cloneValue(current), label };
      }

      presentRef.current = next;
      setPresent(next);

      // New typing invalidates redo stack immediately
      if (futureRef.current.length > 0) {
        futureRef.current = [];
        setFuture([]);
      }

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        const base = pendingBaseRef.current;
        pendingBaseRef.current = null;
        if (base && !isEqualSnapshot(base.snapshot, presentRef.current)) {
          pushPast(base);
        }
      }, delayMs);
    },
    [pushPast]
  );

  const commitDiscrete = useCallback(
    (updater, { label = "Updated report" } = {}) => {
      flushPending();
      const current = presentRef.current;
      const next = typeof updater === "function" ? updater(current) : updater;
      if (isEqualSnapshot(current, next)) return false;

      pushPast({ snapshot: cloneValue(current), label });
      presentRef.current = next;
      setPresent(next);
      futureRef.current = [];
      setFuture([]);
      return true;
    },
    [flushPending, pushPast]
  );

  const undo = useCallback(() => {
    flushPending();
    if (pastRef.current.length === 0) return { undone: false, label: "" };

    const previousEntry = pastRef.current[pastRef.current.length - 1];
    const nextPast = pastRef.current.slice(0, -1);
    const currentSnapshot = cloneValue(presentRef.current);

    pastRef.current = nextPast;
    setPast(nextPast);

    const nextFuture = [{ snapshot: currentSnapshot, label: previousEntry.label }, ...futureRef.current];
    futureRef.current = nextFuture;
    setFuture(nextFuture);

    const restored = cloneValue(previousEntry.snapshot);
    presentRef.current = restored;
    setPresent(restored);

    return { undone: true, label: previousEntry.label };
  }, [flushPending]);

  const redo = useCallback(() => {
    flushPending();
    if (futureRef.current.length === 0) return { redone: false, label: "" };

    const nextEntry = futureRef.current[0];
    const nextFuture = futureRef.current.slice(1);
    const currentSnapshot = cloneValue(presentRef.current);

    futureRef.current = nextFuture;
    setFuture(nextFuture);

    pushPast({ snapshot: currentSnapshot, label: nextEntry.label });

    const restored = cloneValue(nextEntry.snapshot);
    presentRef.current = restored;
    setPresent(restored);

    return { redone: true, label: nextEntry.label };
  }, [flushPending, pushPast]);

  return {
    present,
    canUndo: past.length > 0 || pendingBaseRef.current !== null,
    canRedo: future.length > 0,
    setDebounced,
    commitDiscrete,
    flushPending,
    undo,
    redo,
  };
}

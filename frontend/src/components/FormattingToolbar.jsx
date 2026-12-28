import {
  toLowerRange,
  toSentenceCaseRange,
  toUpperRange,
  toggleWrap,
} from "../utils/textFormat";

function applyEdit(inputRef, value, onChangeValue, transformFn) {
  const el = inputRef?.current;
  const start = el ? el.selectionStart : 0;
  const end = el ? el.selectionEnd : 0;
  const { nextValue, nextStart, nextEnd } = transformFn(value || "", start, end);

  if (nextValue !== value) {
    onChangeValue(nextValue);
  }

  window.requestAnimationFrame(() => {
    const target = inputRef?.current;
    if (!target) return;
    target.focus();
    try {
      target.setSelectionRange(nextStart, nextEnd);
    } catch {
      // Ignore if input type does not support selection range
    }
  });
}

export function handleFormattingKeyDown(e, inputRef, value, onChangeValue) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return false;
  const key = e.key.toLowerCase();
  if (key === "b") {
    e.preventDefault();
    applyEdit(inputRef, value, onChangeValue, (v, s, end) =>
      toggleWrap(v, s, end, "**")
    );
    return true;
  }
  if (key === "i") {
    e.preventDefault();
    applyEdit(inputRef, value, onChangeValue, (v, s, end) =>
      toggleWrap(v, s, end, "*")
    );
    return true;
  }
  if (key === "u") {
    e.preventDefault();
    applyEdit(inputRef, value, onChangeValue, (v, s, end) =>
      toggleWrap(v, s, end, "__")
    );
    return true;
  }
  return false;
}

const TOOLBAR_BUTTONS = [
  {
    id: "bold",
    label: "B",
    title: "Bold (Ctrl+B) — wraps selection in **bold**",
    className: "font-bold",
    action: (v, s, e) => toggleWrap(v, s, e, "**"),
  },
  {
    id: "italic",
    label: "I",
    title: "Italic (Ctrl+I) — wraps selection in *italic*",
    className: "italic font-serif font-semibold",
    action: (v, s, e) => toggleWrap(v, s, e, "*"),
  },
  {
    id: "underline",
    label: "U",
    title: "Underline (Ctrl+U) — wraps selection in __underline__",
    className: "underline font-semibold underline-offset-2",
    action: (v, s, e) => toggleWrap(v, s, e, "__"),
  },
  {
    id: "upper",
    label: "AA",
    title: "UPPERCASE (selected text, or whole field if nothing selected)",
    className: "font-medium tracking-tight",
    action: (v, s, e) => toUpperRange(v, s, e),
  },
  {
    id: "lower",
    label: "aa",
    title: "lowercase (selected text, or whole field if nothing selected)",
    className: "font-medium",
    action: (v, s, e) => toLowerRange(v, s, e),
  },
  {
    id: "sentence",
    label: "Aa",
    title: "Sentence case — first letter capital (selected text, or whole field)",
    className: "font-medium",
    action: (v, s, e) => toSentenceCaseRange(v, s, e),
  },
];

export default function FormattingToolbar({
  textareaRef,
  value,
  onChangeValue,
  className = "",
}) {
  return (
    <div
      role="toolbar"
      aria-label="Text formatting toolbar"
      className={`inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-0.5 ${className}`}
    >
      {TOOLBAR_BUTTONS.map((btn, idx) => (
        <span key={btn.id} className="inline-flex items-center">
          {idx === 3 && (
            <span
              aria-hidden="true"
              className="mx-0.5 h-3.5 w-px bg-[var(--border-subtle)]"
            />
          )}
          <button
            type="button"
            title={btn.title}
            aria-label={btn.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              applyEdit(textareaRef, value, onChangeValue, btn.action)
            }
            className={`fr-btn-press inline-flex h-6 min-w-[26px] items-center justify-center rounded px-1.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${btn.className}`}
          >
            {btn.label}
          </button>
        </span>
      ))}
    </div>
  );
}

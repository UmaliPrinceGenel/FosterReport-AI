// Pure text-formatting, recursive inline markdown parsing, word count, and date-format helpers.
// Supports **bold**, *italic*, __underline__ in any nested combination.
// Zero dependencies and zero HTML string injection.

const MONTH_NAMES = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

const MONTH_ABBR_TO_FULL = {
  jan: "JANUARY",
  january: "JANUARY",
  feb: "FEBRUARY",
  february: "FEBRUARY",
  mar: "MARCH",
  march: "MARCH",
  apr: "APRIL",
  april: "APRIL",
  may: "MAY",
  jun: "JUNE",
  june: "JUNE",
  jul: "JULY",
  july: "JULY",
  aug: "AUGUST",
  august: "AUGUST",
  sep: "SEPTEMBER",
  sept: "SEPTEMBER",
  september: "SEPTEMBER",
  oct: "OCTOBER",
  october: "OCTOBER",
  nov: "NOVEMBER",
  november: "NOVEMBER",
  dec: "DECEMBER",
  december: "DECEMBER",
};

/**
 * Format Header Month/Year and Footer Date with UPPERCASE month name
 * while preserving the user's exact date granularity:
 *  - "December 2026" -> "DECEMBER 2026"
 *  - "2026-12-31" -> "DECEMBER 31, 2026"
 *  - "Oct 15, 2026" -> "OCTOBER 15, 2026"
 */
export function formatMonthUpperDate(raw) {
  const cleaned = (raw || "").trim();
  if (!cleaned) return "";

  const isoFull = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoFull) {
    const year = isoFull[1];
    const monthIdx = Number(isoFull[2]) - 1;
    const day = Number(isoFull[3]);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${MONTH_NAMES[monthIdx]} ${day}, ${year}`;
    }
  }

  const isoMonth = cleaned.match(/^(\d{4})-(\d{1,2})$/);
  if (isoMonth) {
    const year = isoMonth[1];
    const monthIdx = Number(isoMonth[2]) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${MONTH_NAMES[monthIdx]} ${year}`;
    }
  }

  return cleaned.replace(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?/gi,
    (match, word) => MONTH_ABBR_TO_FULL[word.toLowerCase()] || match.toUpperCase()
  );
}

/**
 * Recursively parse inline **bold**, *italic*, and __underline__ tokens
 * into { text, bold, italic, underline } runs in any nested order.
 * - Single underscores (e.g. snake_case_name) are strictly preserved literally.
 * - Unmatched delimiters (__, **, *) are preserved literally.
 */
function parseRecursive(input, bold, italic, underline, out) {
  let i = 0;
  let buf = "";

  const flush = () => {
    if (buf) {
      out.push({ text: buf, bold, italic, underline });
      buf = "";
    }
  };

  while (i < input.length) {
    // 1) __underline__ (never matches single _)
    if (input.startsWith("__", i)) {
      const end = input.indexOf("__", i + 2);
      if (end > i + 2) {
        const inner = input.slice(i + 2, end);
        if (!inner.startsWith(" ") && !inner.endsWith(" ")) {
          flush();
          parseRecursive(inner, bold, italic, true, out);
          i = end + 2;
          continue;
        }
      }
    }

    // 2) ***bold italic***
    if (input.startsWith("***", i)) {
      const end = input.indexOf("***", i + 3);
      if (end > i + 3) {
        const inner = input.slice(i + 3, end);
        if (!inner.startsWith(" ") && !inner.endsWith(" ")) {
          flush();
          parseRecursive(inner, true, true, underline, out);
          i = end + 3;
          continue;
        }
      }
    }

    // 3) **bold**
    if (input.startsWith("**", i)) {
      const end = input.indexOf("**", i + 2);
      if (end > i + 2) {
        const inner = input.slice(i + 2, end);
        if (!inner.startsWith(" ") && !inner.endsWith(" ")) {
          flush();
          parseRecursive(inner, true, italic, underline, out);
          i = end + 2;
          continue;
        }
      }
    }

    // 4) *italic*
    if (input[i] === "*") {
      const end = input.indexOf("*", i + 1);
      if (end > i + 1) {
        const inner = input.slice(i + 1, end);
        if (!inner.startsWith(" ") && !inner.endsWith(" ")) {
          flush();
          parseRecursive(inner, bold, true, underline, out);
          i = end + 1;
          continue;
        }
      }
    }

    buf += input[i];
    i += 1;
  }

  flush();
}

export function parseInlineMarkdown(
  text,
  { baseBold = false, baseItalic = false, baseUnderline = false } = {}
) {
  const input = typeof text === "string" ? text : "";
  if (!input) return [];
  const tokens = [];
  parseRecursive(input, baseBold, baseItalic, baseUnderline, tokens);
  return tokens;
}

/**
 * Strip paired inline formatting markers (***, **, *, __) for plain-text copy & word count.
 * Preserves single underscores (snake_case) and unmatched delimiters intact.
 */
export function stripFormatting(text) {
  const tokens = parseInlineMarkdown(text);
  if (tokens.length === 0) return "";
  return tokens.map((t) => t.text).join("");
}

export function stripMarkdown(text) {
  return stripFormatting(text);
}

/**
 * Count words ignoring paired inline markdown markers (**, *, __).
 */
export function countWords(text) {
  const plain = stripFormatting(text).trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function formatWordCount(text) {
  const count = countWords(text);
  return `${count} ${count === 1 ? "word" : "words"}`;
}

/**
 * Toggle markdown wrapper (** for bold, * for italic, __ for underline) around [start, end].
 * Returns { nextValue, nextStart, nextEnd }.
 */
export function toggleWrap(text, start, end, marker) {
  const src = typeof text === "string" ? text : "";
  const mLen = marker.length;
  const s = Math.max(0, Math.min(start ?? 0, src.length));
  const e = Math.max(s, Math.min(end ?? s, src.length));

  if (s === e) {
    if (
      s >= mLen &&
      src.slice(s - mLen, s) === marker &&
      src.slice(s, s + mLen) === marker
    ) {
      return {
        nextValue: src.slice(0, s - mLen) + src.slice(s + mLen),
        nextStart: s - mLen,
        nextEnd: s - mLen,
      };
    }
    return {
      nextValue: src.slice(0, s) + marker + marker + src.slice(s),
      nextStart: s + mLen,
      nextEnd: s + mLen,
    };
  }

  const selected = src.slice(s, e);

  if (
    selected.length >= mLen * 2 &&
    selected.startsWith(marker) &&
    selected.endsWith(marker)
  ) {
    const inner = selected.slice(mLen, selected.length - mLen);
    return {
      nextValue: src.slice(0, s) + inner + src.slice(e),
      nextStart: s,
      nextEnd: s + inner.length,
    };
  }

  if (
    s >= mLen &&
    src.slice(s - mLen, s) === marker &&
    src.slice(e, e + mLen) === marker
  ) {
    return {
      nextValue: src.slice(0, s - mLen) + selected + src.slice(e + mLen),
      nextStart: s - mLen,
      nextEnd: e - mLen,
    };
  }

  return {
    nextValue: src.slice(0, s) + marker + selected + marker + src.slice(e),
    nextStart: s + mLen,
    nextEnd: e + mLen,
  };
}

function applyRangeTransform(text, start, end, transformer) {
  const src = typeof text === "string" ? text : "";
  const s = Math.max(0, Math.min(start ?? 0, src.length));
  const e = Math.max(s, Math.min(end ?? s, src.length));

  if (s === e) {
    const transformed = transformer(src);
    return {
      nextValue: transformed,
      nextStart: 0,
      nextEnd: transformed.length,
    };
  }

  const before = src.slice(0, s);
  const target = src.slice(s, e);
  const after = src.slice(e);
  const transformed = transformer(target);
  return {
    nextValue: before + transformed + after,
    nextStart: s,
    nextEnd: s + transformed.length,
  };
}

export function toUpperRange(text, start, end) {
  return applyRangeTransform(text, start, end, (s) => s.toUpperCase());
}

export function toLowerRange(text, start, end) {
  return applyRangeTransform(text, start, end, (s) => s.toLowerCase());
}

export function toSentenceCase(text) {
  const lower = (text || "").toLowerCase();
  let capitalizeNext = true;
  let out = "";
  for (let i = 0; i < lower.length; i += 1) {
    const ch = lower[i];
    if (capitalizeNext && /[a-z]/i.test(ch)) {
      out += ch.toUpperCase();
      capitalizeNext = false;
    } else {
      out += ch;
      if (ch === "\n" || ch === "." || ch === "!" || ch === "?") {
        capitalizeNext = true;
      }
    }
  }
  return out;
}

export function toSentenceCaseRange(text, start, end) {
  return applyRangeTransform(text, start, end, toSentenceCase);
}

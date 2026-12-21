/**
 * Client-side privacy masking helpers.
 * Ensures names AND explicit dates typed inside caregiver notes are replaced
 * with placeholder tokens ([CHILD_NAME], [CAREGIVER], [WORKER], [DATE_n])
 * before any text is sent to /api/generate, and restored locally right after
 * the AI responds.
 */

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Return the short name to use in narrative paragraphs.
 * Uses `preferredName` if provided; otherwise extracts the first word of `fullName`.
 */
export function getNarrativeName(fullName, preferredName = "") {
  const preferred = typeof preferredName === "string" ? preferredName.trim() : "";
  if (preferred) return preferred;
  const full = typeof fullName === "string" ? fullName.trim() : "";
  if (!full) return "";
  return full.split(/\s+/)[0] || "";
}

function splitNameVariants(raw, { includeAllWords = false } = {}) {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const segments = trimmed
    .split(/&|,|\/|\band\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const variants = new Set();
  for (const seg of segments) {
    variants.add(seg);
    const words = seg.split(/\s+/).filter(Boolean);
    if (includeAllWords) {
      for (const word of words) {
        // Avoid masking super short 1–2 letter words inside free-text notes
        if (word.length >= 3) {
          variants.add(word);
        }
      }
    } else {
      const firstWord = words[0];
      if (firstWord && firstWord.length >= 3) {
        variants.add(firstWord);
      }
    }
  }
  return Array.from(variants);
}

const MONTH_PATTERN =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";

// Matches:
// 1) ISO or numeric dates: 2026-11-14, 11-14-2026, 11/14/2026, 11/14
// 2) Month name + day (+ optional ordinal + optional year): November 14, 2026 | Nov 14th | Nov. 14
// 3) Day + month name (+ optional year): 14 November 2026 | 14 Nov
const DATE_REGEX = new RegExp(
  [
    `\\b\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}\\b`,
    `\\b\\d{1,2}[-/.]\\d{1,2}(?:[-/.]\\d{2,4})?\\b`,
    `\\b${MONTH_PATTERN}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b`,
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_PATTERN}\\.?(?:,?\\s+\\d{4})?\\b`,
  ].join("|"),
  "gi"
);

/**
 * Mask personal names in free-text caregiver notes before calling /api/generate.
 */
export function maskPersonalInfo(text, namesList) {
  if (!text || typeof text !== "string") return "";
  let masked = text;

  const rules = [];

  if (Array.isArray(namesList)) {
    for (const raw of namesList) {
      for (const variant of splitNameVariants(raw, { includeAllWords: true })) {
        rules.push({ value: variant, token: "[CHILD_NAME]" });
      }
    }
  } else if (namesList && typeof namesList === "object") {
    const {
      childName = "",
      preferredName = "",
      caregiverNames = [],
      workerNames = [],
    } = namesList;

    for (const variant of splitNameVariants(childName, { includeAllWords: true })) {
      rules.push({ value: variant, token: "[CHILD_NAME]" });
    }
    for (const variant of splitNameVariants(preferredName, { includeAllWords: true })) {
      rules.push({ value: variant, token: "[CHILD_NAME]" });
    }

    const cgList = Array.isArray(caregiverNames) ? caregiverNames : [caregiverNames];
    for (const raw of cgList) {
      for (const variant of splitNameVariants(raw)) {
        rules.push({ value: variant, token: "[CAREGIVER]" });
      }
    }

    const wkList = Array.isArray(workerNames) ? workerNames : [workerNames];
    for (const raw of wkList) {
      for (const variant of splitNameVariants(raw)) {
        rules.push({ value: variant, token: "[WORKER]" });
      }
    }
  }

  // Sort longest first so full names match before first-name tokens
  rules.sort((a, b) => b.value.length - a.value.length);

  for (const { value, token } of rules) {
    const regex = new RegExp(`\\b${escapeRegExp(value)}\\b`, "gi");
    masked = masked.replace(regex, token);
  }

  return masked;
}

/**
 * Mask explicit dates into [DATE_1], [DATE_2], ... while recording mappings in dateMap.
 * Reuses the same token if an identical date string appears more than once.
 */
export function maskDates(text, dateMap = {}) {
  if (!text || typeof text !== "string") return { maskedText: "", dateMap };

  const reverseLookup = new Map();
  for (const [token, original] of Object.entries(dateMap)) {
    reverseLookup.set(original.toLowerCase(), token);
  }

  let nextIdx = Object.keys(dateMap).length + 1;

  const maskedText = text.replace(DATE_REGEX, (match) => {
    const key = match.toLowerCase();
    if (reverseLookup.has(key)) {
      return reverseLookup.get(key);
    }
    const token = `[DATE_${nextIdx}]`;
    nextIdx += 1;
    dateMap[token] = match;
    reverseLookup.set(key, token);
    return token;
  });

  return { maskedText, dateMap };
}

/**
 * Restore [DATE_1], [DATE_2], ... tokens locally right after /api/generate responds.
 */
export function restoreDates(text, dateMap = {}) {
  if (!text || typeof text !== "string") return "";
  let restored = text;
  for (const [token, original] of Object.entries(dateMap)) {
    const tokenRegex = new RegExp(escapeRegExp(token), "gi");
    restored = restored.replace(tokenRegex, original);
  }
  return restored;
}

/**
 * Locally restore placeholder tokens back into the user's narrative name and dates
 * immediately after /api/generate responds.
 * Replaces `[CHILD_NAME]` (including possessives like `[CHILD_NAME]'s` and `[CHILD_NAME]’s`)
 * with `getNarrativeName(childName, extraReplacements.preferredName)`.
 */
export function restoreChildName(text, childName, extraReplacements = {}) {
  if (!text || typeof text !== "string") return "";
  let restored = text;

  const narrativeName = getNarrativeName(childName, extraReplacements.preferredName);
  if (narrativeName) {
    // Handle possessive forms first (both straight ' and curly ’ apostrophes)
    restored = restored.replace(/\[CHILD_NAME\](['’]s)\b/gi, `${narrativeName}$1`);
    restored = restored.replace(/\[CHILD_NAME\]/gi, narrativeName);
  }

  const caregiver = (extraReplacements.caregiver || "").trim();
  if (caregiver) {
    restored = restored.replace(/\[CAREGIVER\]/gi, caregiver);
  }

  const worker = (extraReplacements.worker || "").trim();
  if (worker) {
    restored = restored.replace(/\[WORKER\]/gi, worker);
  }

  if (extraReplacements.dateMap) {
    restored = restoreDates(restored, extraReplacements.dateMap);
  }

  return restored;
}

/**
 * Format blank or "none" family_visits strictly client-side.
 */
export function formatFamilyVisitsLocal(rawVisits, monthYear) {
  const cleaned = (rawVisits || "").trim();
  if (["", "none", "n/a", "no visits"].includes(cleaned.toLowerCase())) {
    const match = (monthYear || "").trim().match(/^([A-Za-z]+)/);
    const monthUpper = match ? match[1].toUpperCase() : "THIS MONTH";
    return `NO VISITS FOR THE MONTH OF ${monthUpper}`;
  }
  return cleaned;
}

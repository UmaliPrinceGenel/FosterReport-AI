/**
 * Client-side privacy masking helpers.
 * Ensures names typed inside caregiver notes are replaced with placeholder
 * tokens before any text is sent to /api/generate, and restored locally
 * right after the AI responds.
 */

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitNameVariants(raw) {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Split multi-person fields like "Jordan Sample & Taylor Example" or "A, B"
  const segments = trimmed
    .split(/&|,|\/|\band\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const variants = new Set();
  for (const seg of segments) {
    variants.add(seg);
    const firstWord = seg.split(/\s+/)[0];
    if (firstWord && firstWord.length >= 2) {
      variants.add(firstWord);
    }
  }
  return Array.from(variants);
}

/**
 * Mask personal names in free-text caregiver notes before calling /api/generate.
 *
 * Accepts either:
 * - An object: { childName, caregiverNames, workerNames }
 * - Or a plain array of names (each replaced with [CHILD_NAME])
 */
export function maskPersonalInfo(text, namesList) {
  if (!text || typeof text !== "string") return "";
  let masked = text;

  const rules = [];

  if (Array.isArray(namesList)) {
    for (const raw of namesList) {
      for (const variant of splitNameVariants(raw)) {
        rules.push({ value: variant, token: "[CHILD_NAME]" });
      }
    }
  } else if (namesList && typeof namesList === "object") {
    const { childName = "", caregiverNames = [], workerNames = [] } = namesList;

    for (const variant of splitNameVariants(childName)) {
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
 * Locally restore placeholder tokens back into the user's typed names
 * immediately after /api/generate responds.
 */
export function restoreChildName(text, childName, extraReplacements = {}) {
  if (!text || typeof text !== "string") return "";
  let restored = text;

  const safeChild = (childName || "").trim();
  if (safeChild) {
    restored = restored.replace(/\[CHILD_NAME\]/gi, safeChild);
  }

  const caregiver = (extraReplacements.caregiver || "").trim();
  if (caregiver) {
    restored = restored.replace(/\[CAREGIVER\]/gi, caregiver);
  }

  const worker = (extraReplacements.worker || "").trim();
  if (worker) {
    restored = restored.replace(/\[WORKER\]/gi, worker);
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

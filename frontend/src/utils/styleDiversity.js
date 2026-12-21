/**
 * Zero-PII cross-report style diversity & local uniqueness tracker.
 *
 * Privacy guarantees:
 * - Only stores `style_id` and EXACT matches from `GENERIC_STOCK_PHRASES`
 *   in localStorage (`fosterreport_diversity_history`).
 * - Never extracts or stores arbitrary words, child names, clinic names,
 *   dates, or raw sentences from user notes or generated reports.
 * - Overlap scoring runs strictly client-side in React memory.
 */

const STORAGE_KEY = "fosterreport_diversity_history";
const MAX_HISTORY = 3;
const MAX_AVOID_PHRASES = 25;

export const GENERIC_STOCK_PHRASES = [
  "continues to make steady progress",
  "is becoming more independent",
  "responds well to gentle reminders",
  "overall,",
  "growing confidence",
  "strong foundation",
  "positive progress",
  "consistent routines",
  "gentle supervision",
  "steady development",
  "warm and supportive",
  "everyday well-being",
  "builds a strong foundation",
  "takes growing pride",
  "it is wonderful to see",
  "shows growing awareness",
  "positive and supportive environment",
  "with continued consistency and care",
  "thrives in a structured routine",
  "making wonderful strides",
  "continues to grow",
  "gradual progress",
  "steady improvement",
  "smooth transitions",
  "daily routines continue",
  "calm reassurance",
  "gentle guidance",
  "supportive redirection",
  "safe and predictable",
  "increasingly comfortable",
  "continues to benefit from",
  "shows curiosity and enthusiasm",
  "developing healthy habits",
  "sense of security",
  "emotional safety",
  "encouraging signs",
  "noticeable progress",
  "ongoing encouragement",
  "fosters a sense of",
  "meaningful connection",
  "positive interactions",
  "responds positively to",
  "well-supported throughout",
  "with patient support",
  "continues to explore",
  "eager to participate",
  "growing sense of",
  "comfort and stability",
  "caregivers continue to provide",
  "remains an area of strength",
  "age-appropriate independence",
  "steady rhythm",
];

function safeGetStorage() {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeSaveStorage(history) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_HISTORY)));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function createVariationSeed() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function combineNarrativeText(sections) {
  if (!sections || typeof sections !== "object") return "";
  return Object.values(sections)
    .filter((v) => typeof v === "string" && v.trim() && v.trim().toUpperCase() !== "NONE")
    .join(" ")
    .toLowerCase();
}

/**
 * Scan generated narrative sections strictly against `GENERIC_STOCK_PHRASES`
 * and record `{ style_id, matched_phrases, timestamp }` in localStorage.
 * Arbitrary words/names/entities are NEVER extracted or saved.
 */
export function extractGenericFingerprint(generatedSections, styleId = "", options = {}) {
  const combined = combineNarrativeText(generatedSections);
  const matched = [];

  for (const phrase of GENERIC_STOCK_PHRASES) {
    if (combined.includes(phrase.toLowerCase())) {
      matched.push(phrase);
    }
  }

  const record = {
    style_id: typeof styleId === "string" ? styleId.trim().slice(0, 48) : "",
    matched_phrases: matched.slice(0, MAX_AVOID_PHRASES),
    ts: Date.now(),
  };

  if (options.persist !== false) {
    const history = safeGetStorage();
    history.push(record);
    safeSaveStorage(history.slice(-MAX_HISTORY));
  }

  return record;
}

/**
 * Return safe zero-PII variation controls to include in POST /api/generate.
 * Optionally pass `extraRecentStyleId` (e.g., current style when regenerating).
 */
export function getDiversityPayload(extraRecentStyleId = "") {
  const history = safeGetStorage().slice(-MAX_HISTORY);

  const styleIds = [];
  for (const entry of history) {
    const id = typeof entry?.style_id === "string" ? entry.style_id.trim() : "";
    if (id && !styleIds.includes(id)) {
      styleIds.push(id);
    }
  }
  if (extraRecentStyleId && !styleIds.includes(extraRecentStyleId)) {
    styleIds.push(extraRecentStyleId);
  }

  const avoidPhrases = [];
  for (const entry of history) {
    if (!Array.isArray(entry?.matched_phrases)) continue;
    for (const phrase of entry.matched_phrases) {
      if (
        typeof phrase === "string" &&
        GENERIC_STOCK_PHRASES.includes(phrase) &&
        !avoidPhrases.includes(phrase)
      ) {
        avoidPhrases.push(phrase);
      }
      if (avoidPhrases.length >= MAX_AVOID_PHRASES) break;
    }
    if (avoidPhrases.length >= MAX_AVOID_PHRASES) break;
  }

  return {
    variation_seed: createVariationSeed(),
    recent_style_ids: styleIds.slice(-3),
    avoid_phrases: avoidPhrases.slice(0, MAX_AVOID_PHRASES),
  };
}

function tokenizeForOverlap(text, namesToMask = []) {
  let clean = (text || "").toLowerCase();
  for (const name of namesToMask) {
    if (!name || typeof name !== "string") continue;
    for (const part of name.trim().split(/\s+/)) {
      if (part.length >= 2) {
        const escaped = part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        clean = clean.replace(new RegExp(`\\b${escaped}\\b`, "gi"), "child");
      }
    }
  }
  return clean
    .replace(/\[child_name\]/gi, "child")
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function buildFourGramSet(tokens) {
  const grams = new Set();
  if (tokens.length < 4) return grams;
  for (let i = 0; i <= tokens.length - 4; i += 1) {
    grams.add(`${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]} ${tokens[i + 3]}`);
  }
  return grams;
}

/**
 * Compute a local 4-gram Jaccard wording overlap percentage (0–100) between
 * two report narrative objects, plus up to 5 overlapping allowlisted generic phrases.
 */
export function computeOverlapScore(
  currentSections,
  previousSections,
  namesToMask = []
) {
  const currentText = combineNarrativeText(currentSections);
  const previousText = combineNarrativeText(previousSections);

  if (!currentText || !previousText) {
    return { percentage: 0, overlappingPhrases: [] };
  }

  const currentGrams = buildFourGramSet(tokenizeForOverlap(currentText, namesToMask));
  const previousGrams = buildFourGramSet(tokenizeForOverlap(previousText, namesToMask));

  if (currentGrams.size === 0 || previousGrams.size === 0) {
    return { percentage: 0, overlappingPhrases: [] };
  }

  let intersection = 0;
  for (const gram of currentGrams) {
    if (previousGrams.has(gram)) intersection += 1;
  }
  const union = currentGrams.size + previousGrams.size - intersection;
  const percentage = union > 0 ? Math.round((intersection / union) * 100) : 0;

  const overlappingPhrases = GENERIC_STOCK_PHRASES.filter((phrase) => {
    const p = phrase.toLowerCase();
    return currentText.includes(p) && previousText.includes(p);
  }).slice(0, 5);

  return { percentage, overlappingPhrases };
}

/**
 * Clear stored cross-report diversity history from localStorage.
 */
export function resetDiversityHistory() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

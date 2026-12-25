import { NARRATIVE_FIELD_KEYS } from "./reportQuestions";

export const FORM_TABS = [
  {
    id: "setup",
    label: "Setup & Header",
    mode: "mixed", // has AI settings + local-only header metadata
    description: "AI tone & local header",
  },
  {
    id: "routines",
    label: "Routines",
    mode: "ai",
    fields: ["hygiene", "toileting", "eating_nutrition", "sleeping"],
  },
  {
    id: "developmental",
    label: "Developmental",
    mode: "ai",
    fields: [
      "fine_gross_motor",
      "movement",
      "communication",
      "problem_solving",
      "personal_social",
    ],
  },
  {
    id: "behavior",
    label: "Behavior & Notes",
    mode: "ai",
    fields: ["behaviors", "strengths_achievements", "concerns"],
  },
  {
    id: "school",
    label: "School & Community",
    mode: "ai",
    fields: ["school_daycare", "community_involvement", "indigenous_cultural"],
  },
  {
    id: "appointments",
    label: "Appointments",
    mode: "local",
  },
  {
    id: "visits",
    label: "Visits & Respite",
    mode: "local",
  },
  {
    id: "footer",
    label: "Footer & Review",
    mode: "local",
  },
];

export const SECTION_ID_TO_TAB = {
  metadata: "setup",
  routines: "routines",
  developmental: "developmental",
  behaviors: "behavior",
  strengths_achievements: "behavior",
  concerns: "behavior",
  appointments: "appointments",
  school_daycare: "school",
  community_involvement: "school",
  indigenous_cultural: "school",
  family_visits: "visits",
  respite_relief: "visits",
  footer: "footer",
};

function isFilled(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function getNarrativeProgress(formData) {
  const filled = NARRATIVE_FIELD_KEYS.filter((k) => isFilled(formData[k])).length;
  return { filled, total: NARRATIVE_FIELD_KEYS.length };
}

export function getTabStatus(tabId, formData, validationErrors = {}) {
  switch (tabId) {
    case "setup": {
      const requiredKeys = ["child_age_stage", "month_year", "child_name"];
      const filledReq = requiredKeys.filter((k) => isFilled(formData[k])).length;
      const hasError = requiredKeys.some((k) => Boolean(validationErrors[k]));
      return {
        label: `${filledReq}/${requiredKeys.length} req`,
        complete: filledReq === requiredKeys.length,
        hasContent: filledReq > 0,
        hasError,
      };
    }
    case "routines": {
      const keys = ["hygiene", "toileting", "eating_nutrition", "sleeping"];
      const count = keys.filter((k) => isFilled(formData[k])).length;
      return {
        label: `${count}/${keys.length}`,
        complete: count === keys.length,
        hasContent: count > 0,
        hasError: false,
      };
    }
    case "developmental": {
      const keys = [
        "fine_gross_motor",
        "movement",
        "communication",
        "problem_solving",
        "personal_social",
      ];
      const count = keys.filter((k) => isFilled(formData[k])).length;
      return {
        label: `${count}/${keys.length}`,
        complete: count === keys.length,
        hasContent: count > 0,
        hasError: false,
      };
    }
    case "behavior": {
      const keys = ["behaviors", "strengths_achievements", "concerns"];
      const count = keys.filter((k) => isFilled(formData[k])).length;
      return {
        label: `${count}/${keys.length}`,
        complete: count === keys.length,
        hasContent: count > 0,
        hasError: false,
      };
    }
    case "school": {
      const keys = ["school_daycare", "community_involvement", "indigenous_cultural"];
      const count = keys.filter((k) => isFilled(formData[k])).length;
      return {
        label: `${count}/${keys.length}`,
        complete: count === keys.length,
        hasContent: count > 0,
        hasError: false,
      };
    }
    case "appointments": {
      const slots = Array.isArray(formData.appointments) ? formData.appointments.length : 0;
      const annuals = [
        formData.annual_medical_date,
        formData.annual_dental_date,
        formData.annual_optical_date,
      ].filter(isFilled).length;
      return {
        label: slots > 0 ? `${slots} appt${slots === 1 ? "" : "s"}` : `${annuals}/3 annual`,
        complete: slots > 0 || annuals === 3,
        hasContent: slots > 0 || annuals > 0,
        hasError: false,
      };
    }
    case "visits": {
      const visits = Array.isArray(formData.family_visits) ? formData.family_visits.length : 0;
      const respite = Array.isArray(formData.respite_relief) ? formData.respite_relief.length : 0;
      const parts = [];
      if (visits > 0) parts.push(`${visits}v`);
      if (respite > 0) parts.push(`${respite}r`);
      return {
        label: parts.length > 0 ? parts.join(" · ") : "0 visits",
        complete: visits > 0 || respite > 0,
        hasContent: visits > 0 || respite > 0,
        hasError: false,
      };
    }
    case "footer": {
      const hasSig = isFilled(formData.foster_parents_signature_names);
      const hasDate = isFilled(formData.report_date) || isFilled(formData.month_year);
      const count = (hasSig ? 1 : 0) + (hasDate ? 1 : 0);
      return {
        label: `${count}/2`,
        complete: count === 2,
        hasContent: count > 0,
        hasError: false,
      };
    }
    default:
      return { label: "", complete: false, hasContent: false, hasError: false };
  }
}

/**
 * Splits a verbatim ENVIROS label into { title, detail } at the first "("
 * so every single character of the original text is preserved without truncation.
 */
export function splitVerbatimLabel(label) {
  if (!label || typeof label !== "string") return { title: "", detail: "" };
  const idx = label.indexOf("(");
  if (idx === -1) return { title: label.trim(), detail: "" };
  return {
    title: label.slice(0, idx).trim(),
    detail: label.slice(idx).trim(),
  };
}

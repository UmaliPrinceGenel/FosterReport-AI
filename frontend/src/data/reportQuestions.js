/**
 * Single source of truth for ENVIROS Foster Parent Monthly Report labels,
 * guiding questions, helper text, and exact document order.
 *
 * BOTH ReportForm.jsx and ReportPreview.jsx render directly from this file so
 * every question matches `template enviros.docx` verbatim.
 */

export const AI_HELPER_SETTINGS = {
  title: "AI Writing Settings — not printed on report",
  fields: [
    {
      key: "child_age_stage",
      label: "Child Age / Developmental Stage (for AI tone only)",
      placeholder: 'e.g., "17 months / toddler" or "4 years / preschooler"',
      required: true,
    },
    {
      key: "pronouns",
      label: "Pronouns (for AI grammar only)",
      type: "select",
      options: [
        { value: "they/them", label: "they / them" },
        { value: "he/him", label: "he / him" },
        { value: "she/her", label: "she / her" },
      ],
    },
    {
      key: "preferred_name",
      label: "Preferred / First Name (for narrative text)",
      placeholder: "Auto-uses first word of Child/Youth Name if left blank",
      span: 2,
    },
  ],
};

export const HEADER_METADATA_FIELDS = [
  {
    key: "month_year",
    label: "Month and Year:",
    placeholder: "e.g., December 2026",
    required: true,
    span: 1,
  },
  {
    key: "child_name",
    label: "Child/Youth Name:",
    placeholder: "First name or placeholder alias",
    required: true,
    span: 1,
  },
  {
    key: "foster_home_parents",
    label: "Foster Home & Parent(s):",
    placeholder: "e.g., Jordan Sample & Taylor Example",
    span: 2,
  },
  {
    key: "support_worker",
    label: "Foster Care Support Worker:",
    placeholder: "Support worker name",
    span: 1,
  },
  {
    key: "case_worker",
    label: "Case worker:",
    placeholder: "Case worker name",
    span: 1,
  },
];

export const REPORT_TITLE_DIVIDER = "Foster Parent Monthly Report";

/**
 * Exact document order for sections 1–12.
 * Each narrative section lists its `fields` with verbatim ENVIROS labels.
 */
export const REPORT_SECTIONS = [
  {
    id: "routines",
    number: 1,
    kind: "narrative-group",
    heading:
      "Routines: (please comment in detail on each routine also indicate any areas of concern or strength)",
    badge: "AI-expanded",
    fields: [
      {
        key: "hygiene",
        label: "Hygiene (Bathing, brushing teeth, washing, dressing)",
        placeholder:
          "e.g., likes splashing in bath now, lets us brush teeth after dinner, cooperates with shirts...",
      },
      {
        key: "toileting",
        label: "Toileting: (diapers, pullups, bed wetting, rashes and accidental)",
        placeholder:
          "e.g., diapers day and night, changes every 2-3 hrs, mild redness cleared up with cream...",
      },
      {
        key: "eating_nutrition",
        label: "Formula Feeding, Eating and Nutritional Routines:",
        placeholder:
          "e.g., milk from straw cup at meals, good appetite for soft fruit, oatmeal, pasta, chicken...",
      },
      {
        key: "sleeping",
        label: "Sleeping (bedtime, sleep duration, napping)",
        placeholder:
          "e.g., bedtime 7:30pm with story, sleeps 10-11 hrs, one 1.5 hr afternoon nap...",
      },
    ],
  },
  {
    id: "developmental",
    number: 2,
    kind: "narrative-group",
    heading: "Developmental (please provide in detail)",
    badge: "AI-expanded",
    fields: [
      {
        key: "fine_gross_motor",
        label:
          "Fine / Gross motor (feeding themselves, holding a bottle, spoon fork), grasping (crayons, toys, bottles etc):",
        placeholder:
          "e.g., starting to scoop yogurt with toddler spoon, scribbles with chunky crayons, stacks 3-4 blocks...",
      },
      {
        key: "movement",
        label: "Movement (rolling, crawling, sitting, walking):",
        placeholder:
          "e.g., walks steadily indoors and on grass, climbs low couch with supervision...",
      },
      {
        key: "communication",
        label:
          "Communication (talking, verbal sounds, non-verbal and body language):",
        placeholder:
          "e.g., ~10 clear words, points at what they want, shakes head no, follows simple prompts...",
      },
      {
        key: "problem_solving",
        label: "Problem Solving (dysregulation and regulation):",
        placeholder:
          "e.g., brief tears when tower falls, calms quickly with co-regulation and trying again...",
      },
      {
        key: "personal_social",
        label:
          "Personal- social (interactions with others, relationship building and relating to others)",
        placeholder:
          "e.g., smiles and waves at familiar visitors, enjoys peek-a-boo, shy briefly then warms up...",
      },
    ],
  },
  {
    id: "behaviors",
    number: 3,
    kind: "narrative-single",
    heading: "Behavior(s): (please comment in detail) at home and in community:",
    helperText:
      "(General observations, positive + challenging concern areas of strength and concern)",
    badge: "AI-expanded",
    fields: [
      {
        key: "behaviors",
        label: "Behavior(s): (please comment in detail) at home and in community:",
        helperText:
          "(General observations, positive + challenging concern areas of strength and concern)",
        placeholder:
          "e.g., mostly happy and affectionate; brief fussy moments when tired; redirected with gentle reminders...",
      },
    ],
  },
  {
    id: "strengths_achievements",
    number: 4,
    kind: "narrative-single",
    heading: "Strengths and Achievements:",
    badge: "AI-expanded",
    fields: [
      {
        key: "strengths_achievements",
        label: "Strengths and Achievements:",
        placeholder:
          "e.g., walking confidently outdoors, practicing spoon feeding, smoother bedtime transitions...",
      },
    ],
  },
  {
    id: "concerns",
    number: 5,
    kind: "narrative-single",
    heading: "Concerns:",
    badge: "AI-expanded",
    fields: [
      {
        key: "concerns",
        label: "Concerns:",
        placeholder: 'Leave blank or type "none" to output: NONE',
        rows: 2,
      },
    ],
  },
  {
    id: "appointments",
    number: 6,
    kind: "appointments",
    heading: "Appointments Please provide appointments in detail:",
    badge: "Local only",
    annualFields: [
      {
        key: "annual_medical_date",
        label: "ANNUAL MEDICAL APPOINTMENT DATE:",
        placeholder: "e.g., 2026-06-15",
      },
      {
        key: "annual_dental_date",
        label: "ANNUAL DENTAL APPOINTMENT DATE:",
        placeholder: "e.g., 2026-09-10",
      },
      {
        key: "annual_optical_date",
        label: "ANNUAL OPTICAL APPOINTMENT DATE:",
        placeholder: "e.g., Not yet scheduled",
      },
    ],
    subheading: "Health Appointments or Consultations",
    subheadingHelper:
      "(eg. Annuals, Dr. appointments, Emergency, PKiC, therapist, Collaborative Mental Health, ACH Clinic, etc)",
    slotHint: "Template includes 5 standard slots; extra appointments append automatically.",
    slotFields: [
      { key: "date", label: "Date:", placeholder: "e.g., 2026-12-12" },
      { key: "name", label: "Name:", placeholder: "Clinic or provider name" },
      { key: "phone", label: "Phone:", placeholder: "e.g., 555-0142" },
      { key: "address", label: "Address:", placeholder: "Street address" },
      {
        key: "appointment_type",
        label: "Type of Appointment:",
        placeholder: "e.g., Well-Child Checkup",
        span: 2,
      },
      {
        key: "results_comments",
        label: "Results/Comments:",
        placeholder: "Outcome, follow-up instructions, comments...",
        type: "textarea",
        span: 2,
      },
    ],
  },
  {
    id: "school_daycare",
    number: 7,
    kind: "narrative-single",
    heading:
      "School/ Day Program / Daycare: (please comment in detail) (Academics, general observations, behaviors, positive + challenging concerns, Social Functioning, relationships at school, Strength and Achievements and any areas of concerns that need to be noted.)",
    badge: "AI-expanded",
    fields: [
      {
        key: "school_daycare",
        label:
          "School/ Day Program / Daycare: (please comment in detail) (Academics, general observations, behaviors, positive + challenging concerns, Social Functioning, relationships at school, Strength and Achievements and any areas of concerns that need to be noted.)",
        placeholder:
          "e.g., attends drop-in program twice a week; enjoys water table and music circle; settles in 5-10 min...",
      },
    ],
  },
  {
    id: "community_involvement",
    number: 8,
    kind: "narrative-single",
    heading: "Community Involvement: (Please comment in detail including dates)",
    helperText: "Dates you type here are masked locally as [DATE_n] before calling AI and restored afterward.",
    badge: "AI-expanded",
    fields: [
      {
        key: "community_involvement",
        label: "Community Involvement: (Please comment in detail including dates)",
        placeholder:
          "e.g., library toddler storytime on December 8, 2026 and December 22, 2026; park swings twice a week...",
      },
    ],
  },
  {
    id: "indigenous_cultural",
    number: 9,
    kind: "narrative-single",
    heading:
      "Indigenous events and educational resources (celebrations + special events, family culture, bio family traditions & practices):",
    badge: "AI-expanded",
    fields: [
      {
        key: "indigenous_cultural",
        label:
          "Indigenous events and educational resources (celebrations + special events, family culture, bio family traditions & practices):",
        placeholder:
          "e.g., read two Indigenous picture books about nature from the library; listened to gentle drumming music...",
      },
    ],
  },
  {
    id: "family_visits",
    number: 10,
    kind: "family-visits",
    heading:
      "Family visits: (please provide details of visits with time and date and who they are visiting)",
    badge: "Local only",
    emptyHint: 'No visits added — outputs: Date: NO VISITS FOR THE MONTH OF [MONTH]',
    cardFields: [
      { key: "date", label: "Date:", placeholder: "e.g., December 25, 2026 (2:00 PM – 4:00 PM)" },
      {
        key: "visit_with",
        label: "Visit with who:",
        placeholder: "e.g., Biological family / siblings",
      },
      {
        key: "location",
        label: "Location:",
        placeholder: "e.g., House of Family",
        span: 2,
      },
      {
        key: "behaviors_upon_return",
        label: "Behaviors upon return:",
        placeholder: "e.g., Happy and jolly",
        type: "textarea",
        span: 2,
      },
    ],
  },
  {
    id: "respite_relief",
    number: 11,
    kind: "respite",
    heading:
      "Respite/Relief: Please provide in detail (current plans, upcoming plans please provide all contact info of provider (Name, Phone Number, Address) is there any behavior of child during respite/relief):",
    badge: "Local only",
    cardFields: [
      { key: "date", label: "Date:", placeholder: "e.g., DECEMBER 19, 2026" },
      {
        key: "schedule_details",
        label: "Current / Upcoming Plan & Schedule Details:",
        placeholder: "e.g., Day and night in the house of foster parent.",
      },
      {
        key: "provider_name",
        label: "Provider Name:",
        placeholder: "e.g., Riverview Respite Home (Demo)",
      },
      { key: "phone", label: "Phone Number:", placeholder: "e.g., 555-0199" },
      {
        key: "address",
        label: "Address:",
        placeholder: "e.g., 420 Example Avenue, Sampletown, AB",
        span: 2,
      },
      {
        key: "behaviors_noted",
        label: "Behavior of child during respite/relief:",
        placeholder: "Optional — behaviors observed during respite/relief care...",
        type: "textarea",
        span: 2,
      },
    ],
  },
  {
    id: "footer",
    number: 12,
    kind: "footer",
    heading: "Date / Foster Parent(s) / Signature",
    badge: "Local only",
    fields: [
      {
        key: "report_date",
        label: "Date:",
        placeholder: "Defaults to Month and Year:",
      },
      {
        key: "foster_parents_signature_names",
        label: "Foster Parent(s):",
        placeholder: "e.g., Jordan Sample & Taylor Example",
      },
    ],
    signatureNote: "Signature: stays blank in the exported .docx for signing.",
  },
];

export const NARRATIVE_FIELD_KEYS = REPORT_SECTIONS.flatMap((section) =>
  section.kind === "narrative-group" || section.kind === "narrative-single"
    ? section.fields.map((f) => f.key)
    : []
);

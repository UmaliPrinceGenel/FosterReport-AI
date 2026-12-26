/**
 * Synthetic placeholder data ONLY — safe for public GitHub portfolio repos.
 * Contains no real names, addresses, phone numbers, or case details.
 * Keys align directly with `frontend/src/data/reportQuestions.js`.
 */

export const EMPTY_APPOINTMENT = {
  date: "",
  name: "",
  phone: "",
  address: "",
  appointment_type: "",
  results_comments: "",
};

export const EMPTY_FAMILY_VISIT = {
  date: "",
  visit_with: "",
  location: "",
  behaviors_upon_return: "",
};

export const EMPTY_RESPITE = {
  date: "",
  schedule_details: "",
  provider_name: "",
  phone: "",
  address: "",
  behaviors_noted: "",
};

export const INITIAL_FORM_DATA = {
  // App-only AI settings
  child_age_stage: "",
  pronouns: "they/them",
  preferred_name: "",
  defaultLength: "auto",
  sectionLengths: {},

  // Header metadata (Local only)
  month_year: "",
  child_name: "",
  foster_home_parents: "",
  support_worker: "",
  case_worker: "",

  // Section 1: Routines
  hygiene: "",
  toileting: "",
  eating_nutrition: "",
  sleeping: "",

  // Section 2: Developmental
  fine_gross_motor: "",
  movement: "",
  communication: "",
  problem_solving: "",
  personal_social: "",

  // Sections 3–5
  behaviors: "",
  strengths_achievements: "",
  concerns: "",

  // Section 6: Appointments (Local only)
  annual_medical_date: "",
  annual_dental_date: "",
  annual_optical_date: "",
  appointments: [],

  // Sections 7–9
  school_daycare: "",
  community_involvement: "",
  indigenous_cultural: "",

  // Sections 10–11 (Local only)
  family_visits: [],
  respite_relief: [],

  // Section 12: Footer (Local only)
  report_date: "",
  foster_parents_signature_names: "",
};

export const SAMPLE_PROFILES = [
  {
    id: "profile-maple-demo",
    label: "Maple Grove Home (Demo)",
    foster_home_parents: "Jordan Sample & Taylor Example",
    support_worker: "Casey Placeholder",
    case_worker: "Morgan Demo",
    foster_parents_signature_names: "Jordan Sample & Taylor Example",
    default_respite: [
      {
        date: "DECEMBER 19, 2026",
        schedule_details: "Day and night in the house of foster parent.",
        provider_name: "Riverview Respite Home (Demo)",
        phone: "555-0199",
        address: "420 Example Avenue, Sampletown, AB",
        behaviors_noted: "Settled smoothly, ate well, slept through the night with usual bedtime song.",
      },
    ],
  },
];

export const SAMPLE_TODDLER_REPORT = {
  child_age_stage: "17 months / toddler",
  pronouns: "they/them",

  month_year: "December 2026",
  child_name: "Sam",
  foster_home_parents: "Jordan Sample & Taylor Example",
  support_worker: "Casey Placeholder",
  case_worker: "Morgan Demo",

  hygiene:
    "likes splashing in the bath now, used to cry when washing hair but doing better with a cup rinse. lets us brush teeth for ~30 seconds after dinner. cooperates putting arms through shirts.",
  toileting:
    "wears diapers all day and night. regular changes every 2-3 hrs. minor redness early in month cleared up with barrier cream after 2 days. no major rashes since.",
  eating_nutrition:
    "drinks milk from straw cup during meals and water in between. good appetite for soft fruit, oatmeal, pasta, chicken. still testing new veggies by touching/smelling first before tasting.",
  sleeping:
    "bedtime routine around 7:30pm with story and quiet music. sleeps 10-11 hrs most nights. one afternoon nap around 1pm for about 1.5 hrs. woke up once when teething but settled fast with cuddles.",

  fine_gross_motor:
    "starting to scoop yogurt with a toddler spoon, messy but getting better. picks up cereal puffs with thumb and finger. scribbles with chunky crayons and stacks 3-4 soft blocks.",
  movement:
    "walks steadily everywhere indoors and started walking outside on grass. climbs onto the low couch safely with supervision. loves pushing the toy wagon across the living room.",
  communication:
    "says about 10 clear words like mama, ball, up, milk, more, bye. points a lot at what they want and shakes head no. understands simple prompts like bring your shoes or wave goodbye.",
  problem_solving:
    "gets frustrated when a block tower falls or a toy gets stuck and cries briefly. calms down quickly when we sit beside them, name the feeling, and show how to try again. likes shape sorter toys.",
  personal_social:
    "smiles and waves at familiar visitors. likes playing peek-a-boo with foster parents and brings picture books to sit on someone's lap. shy for first few mins in new places then warms up.",

  behaviors:
    "mostly happy, curious, and affectionate at home. short fussy moments before meals or naps when tired. threw toys a couple times when frustrated — redirected with gentle reminders to use soft hands and offered a sensory pillow.",
  strengths_achievements:
    "walking confidently on uneven outdoor grass, trying to use a spoon independently, and learning new gestures/words every week. transitions from bath to bedtime are much smoother now.",
  concerns: "none",

  annual_medical_date: "2026-06-15",
  annual_dental_date: "2026-09-10",
  annual_optical_date: "Not yet scheduled (routine check recommended at 24 months)",
  appointments: [
    {
      date: "2026-12-12",
      name: "Oakwood Community Clinic (Demo)",
      phone: "555-0142",
      address: "100 Placeholder Street, Sampletown, AB",
      appointment_type: "Well-Child Checkup",
      results_comments: "Growth and development tracking steadily; follow-up scheduled in 6 months.",
    },
  ],

  school_daycare:
    "attends early learning drop-in program twice a week for 2 hrs. staff say Sam enjoys the water table and music circle. initially clung at drop-off but settles within 5-10 minutes.",
  community_involvement:
    "went to the public library toddler storytime on December 8, 2026 and December 22, 2026. visited the neighborhood park twice a week for swings.",
  indigenous_cultural:
    "read two Indigenous picture books borrowed from the library focusing on animals and nature. listened to gentle drumming music during quiet play.",

  family_visits: [
    {
      date: "December 10, 2026 (2:00 PM – 4:00 PM)",
      visit_with: "Biological family (Demo)",
      location: "Community Family Centre (Demo)",
      behaviors_upon_return: "Happy and settled; transitioned smoothly back to evening routine.",
    },
    {
      date: "December 24, 2026 (10:00 AM – 12:00 PM)",
      visit_with: "Grandparents (Demo)",
      location: "House of Family (Demo)",
      behaviors_upon_return: "Cheerful and relaxed after returning home.",
    },
  ],
  respite_relief: [
    {
      date: "DECEMBER 19, 2026",
      schedule_details: "Day and night in the house of foster parent.",
      provider_name: "Riverview Respite Home (Demo)",
      phone: "555-0199",
      address: "420 Example Avenue, Sampletown, AB",
      behaviors_noted: "Settled smoothly, ate well, slept through the night with usual bedtime song.",
    },
  ],

  report_date: "December 31, 2026",
  foster_parents_signature_names: "Jordan Sample & Taylor Example",
};

/**
 * Synthetic placeholder data ONLY — safe for public GitHub portfolio repos.
 * Contains no real names, addresses, phone numbers, or case details.
 */

export const EMPTY_APPOINTMENT = {
  date: "",
  name: "",
  phone: "",
  address: "",
  appointment_type: "",
  results_comments: "",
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
  month_year: "",
  child_name: "",
  child_age_stage: "",
  pronouns: "they/them",
  foster_home_parents: "",
  support_worker: "",
  case_worker: "",

  hygiene: "",
  toileting: "",
  eating_nutrition: "",
  sleeping: "",

  fine_gross_motor: "",
  movement: "",
  communication: "",
  problem_solving: "",
  personal_social: "",

  behaviors: "",
  strengths_achievements: "",
  concerns: "",
  school_daycare: "",
  community_involvement: "",
  indigenous_cultural: "",

  annual_medical_date: "",
  annual_dental_date: "",
  annual_optical_date: "",
  appointments: [],
  family_visits: "",
  respite_relief: [],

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
        date: "2026-10-18",
        schedule_details: "Saturday 10:00 AM – Sunday 2:00 PM (Overnight)",
        provider_name: "Riverview Respite Home (Demo)",
        phone: "555-0199",
        address: "420 Example Avenue, Sampletown, AB",
        behaviors_noted: "Settled smoothly, ate well, slept through the night with usual bedtime song.",
      },
    ],
  },
];

export const SAMPLE_TODDLER_REPORT = {
  month_year: "October 2026",
  child_name: "Sam",
  child_age_stage: "17 months / toddler",
  pronouns: "they/them",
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
  school_daycare:
    "attends early learning drop-in program twice a week for 2 hrs. staff say Sam enjoys the water table and music circle. initially clung at drop-off but settles within 5-10 minutes.",
  community_involvement:
    "went to the public library toddler storytime on Oct 8 and Oct 22. visited the neighborhood park twice a week for swings and leaf collecting.",
  indigenous_cultural:
    "read two Indigenous picture books borrowed from the library focusing on animals and nature. listened to gentle drumming music during quiet play.",

  annual_medical_date: "2026-06-15",
  annual_dental_date: "2026-09-10",
  annual_optical_date: "Not yet scheduled (routine check recommended at 24 months)",
  appointments: [
    {
      date: "2026-10-12",
      name: "Oakwood Community Clinic (Demo)",
      phone: "555-0142",
      address: "100 Placeholder Street, Sampletown, AB",
      appointment_type: "Well-Child Checkup",
      results_comments: "Growth and development tracking steadily; follow-up scheduled in 6 months.",
    },
  ],
  family_visits: "",
  respite_relief: [
    {
      date: "2026-10-18",
      schedule_details: "Saturday 10:00 AM – Sunday 2:00 PM (Overnight)",
      provider_name: "Riverview Respite Home (Demo)",
      phone: "555-0199",
      address: "420 Example Avenue, Sampletown, AB",
      behaviors_noted: "Settled smoothly, ate well, slept through the night with usual bedtime song.",
    },
  ],

  report_date: "October 31, 2026",
  foster_parents_signature_names: "Jordan Sample & Taylor Example",
};

export const REPORT_SECTIONS_META = [
  {
    id: "routines",
    title: "1. Daily Routines",
    description: "Brief notes on hygiene, toileting, nutrition, and sleep.",
    fields: [
      { key: "hygiene", label: "Hygiene", placeholder: "Bathing, brushing teeth, washing, dressing..." },
      { key: "toileting", label: "Toileting", placeholder: "Diapers, pull-ups, bed wetting, rashes, accidents..." },
      { key: "eating_nutrition", label: "Eating & Nutrition", placeholder: "Formula feeding, meals, nutritional routines..." },
      { key: "sleeping", label: "Sleeping", placeholder: "Bedtime, sleep duration, napping..." },
    ],
  },
  {
    id: "developmental",
    title: "2. Developmental Progress",
    description: "Language will automatically calibrate to the child's age / stage.",
    fields: [
      { key: "fine_gross_motor", label: "Fine & Gross Motor", placeholder: "Feeding self, holding utensils/bottle, grasping crayons/toys..." },
      { key: "movement", label: "Movement", placeholder: "Rolling, crawling, sitting, walking..." },
      { key: "communication", label: "Communication", placeholder: "Talking, verbal sounds, non-verbal and body language..." },
      { key: "problem_solving", label: "Problem Solving & Regulation", placeholder: "Dysregulation, calming strategies, curiosity..." },
      { key: "personal_social", label: "Personal-Social", placeholder: "Interactions with others, relationship building..." },
    ],
  },
  {
    id: "narrative-core",
    title: "3–5. Behaviors, Strengths & Concerns",
    description: "Positive moments, challenges (framed constructively), and any concerns.",
    fields: [
      { key: "behaviors", label: "3. Behaviors (Home & Community)", placeholder: "Positive + challenging behaviors, areas of strength and concern..." },
      { key: "strengths_achievements", label: "4. Strengths & Achievements", placeholder: "Milestones, proud moments, progress this month..." },
      { key: "concerns", label: "5. Concerns", placeholder: "Leave blank or type 'none' to output NONE..." },
    ],
  },
  {
    id: "context",
    title: "6–8. School, Community & Culture",
    description: "Only activities, dates, and cultural connections entered here will appear.",
    fields: [
      { key: "school_daycare", label: "6. School / Daycare", placeholder: "Academics, observations, behaviors, social functioning, strengths, concerns..." },
      { key: "community_involvement", label: "7. Community Involvement", placeholder: "Outings, programs, library visits, dates provided..." },
      { key: "indigenous_cultural", label: "8. Indigenous & Cultural Connections", placeholder: "Events, educational resources, family culture, traditions & practices..." },
    ],
  },
];

export const ALL_PREVIEW_NARRATIVE_FIELDS = REPORT_SECTIONS_META.flatMap((group) =>
  group.fields.map((field) => ({
    ...field,
    groupTitle: group.title,
  }))
);

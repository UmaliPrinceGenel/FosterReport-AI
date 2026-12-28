export const EXAMPLE_SOURCE_NOTE =
  "brushes teeth with help, washes hands before meals, dresses self with light prompts";

export const LENGTH_OPTIONS = [
  {
    id: "auto",
    label: "Auto",
    badge: "Recommended",
    range: "Adapts to note length",
    description:
      "Adapts each section to the length of your notes — brief notes stay short, detailed logs stay thorough.",
    noteHint: "2-word note → 1–2 sentences · Detailed log → 2–3 paragraphs",
    sampleParagraphs: [
      "Alex is building steady independence with daily hygiene, brushing his teeth with light supervision and washing his hands before meals. With occasional reminders, he is also able to dress himself.",
    ],
  },
  {
    id: "short",
    label: "Short",
    badge: "~25–50 words · 1–2 sentences",
    range: "1–2 sentences (~25–50 words)",
    description:
      "Concise, direct summary capturing key facts cleanly with zero filler or fluff.",
    sampleParagraphs: [
      "Alex is building steady independence with daily hygiene, brushing his teeth with light supervision and washing his hands before meals. With occasional reminders, he is also able to dress himself.",
    ],
  },
  {
    id: "medium",
    label: "Medium",
    badge: "~100–155 words · 1 paragraph",
    range: "1 paragraph, 5–7 sentences (~100–155 words)",
    description:
      "Balanced detail with smooth transitions and caregiver context strictly grounded in your note.",
    sampleParagraphs: [
      "Daily hygiene routines are becoming an increasingly confident part of the day for Alex. He brushes his teeth with adult supervision and consistently washes his hands before meals. When getting dressed, he handles most steps on his own and responds positively to gentle prompts when needed. Through steady guidance and predictable routines, he continues to build healthy self-care habits and growing pride in looking after himself.",
    ],
  },
  {
    id: "long",
    label: "Long",
    badge: "~190–280 words · 2 paragraphs",
    range: "2 paragraphs, 8–12 sentences (~190–280 words)",
    description:
      "Thorough, reflective narrative expanding thoughtfully on routine consistency and support — anchored strictly to stated facts.",
    sampleParagraphs: [
      "Daily hygiene routines have become a steady, predictable part of the day for Alex, supporting both comfort and emerging self-care habits. He brushes his teeth with adult help and supervision, staying engaged through the routine with calm guidance. Before meals, he reliably washes his hands, showing growing familiarity with everyday health habits and the cues that precede eating.",
      "Getting dressed is another area where Alex is steadily gaining confidence with support. He handles much of the process on his own and responds positively when light prompts are offered along the way. By keeping instructions clear and unhurried, caregivers help reinforce his willingness to participate and keep self-care routines feeling manageable, reassuring, and encouraging.",
    ],
  },
];

export const LENGTH_OPTION_BY_ID = Object.fromEntries(
  LENGTH_OPTIONS.map((opt) => [opt.id, opt])
);

export function getLengthLabel(id) {
  return LENGTH_OPTION_BY_ID[id]?.label || "Auto";
}

export function getLengthRange(id) {
  return LENGTH_OPTION_BY_ID[id]?.range || "Adapts to note length";
}

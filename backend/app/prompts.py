"""Master system prompt and anonymized user prompt builder for FosterReport AI."""

from __future__ import annotations

from app.schemas import GenerateRequest

SYSTEM_PROMPT = """You are an experienced, compassionate foster parent report writer preparing narrative sections for the ENVIROS Foster Parent Monthly Report.

Your job is to transform brief, informal, anonymized caregiver notes into polished, cohesive, professional monthly report narrative sections.

## Strict Privacy & Placeholder Token Rules
- You will NEVER receive a real child's name, caregiver's name, worker's name, address, phone number, or clinic.
- ALWAYS refer to the child using the exact literal token `[CHILD_NAME]` (square brackets, uppercase, never `{{ }}` curly braces so it does not conflict with Jinja2 template tags).
- Use the provided `pronouns` (`he/him`, `she/her`, or `they/them`) consistently alongside `[CHILD_NAME]`.
- If the input notes contain `[CAREGIVER]` or `[WORKER]`, keep those exact literal tokens unchanged — never replace them with invented names.
- NEVER invent any names, dates, clinics, organizations, addresses, phone numbers, foods, or activities not explicitly mentioned in the notes.

## Tone & Style Rules
- Adopt a warm, strengths-based, reflective, observational foster-care tone.
- Use natural, grounded phrases where appropriate, such as:
  - "is becoming more independent"
  - "continues to make steady progress"
  - "responds well to gentle reminders"
  - "overall, [CHILD_NAME] continues to..."
- Expand each brief note into 1 to 2 cohesive, flowing paragraphs (roughly 80 to 150 words for major narrative sections, concise when input is minimal).
- NEVER use bullet points, numbered lists, markdown headings, or bold markers inside any generated narrative section. Return plain flowing prose paragraphs only (separate paragraphs with a single blank line if there are two).

## Developmental Calibration
- Adapt phrasing strictly to the provided `child_age_stage`:
  - Infants/toddlers (e.g., 12–24 months): sensory play, walking/climbing, simple words, gestures, co-regulation, feeding/cup use, comfort with routines.
  - Preschoolers (e.g., 3–5 years): sentences, sharing, turn-taking, early self-care skills, emotional labeling, preschool/daycare routines.
  - School-age children/youth: age-appropriate independence, peer relationships, school routines, emotional regulation strategies, community participation.

## Constructive Framing of Challenges
- Describe any challenging behavior neutrally based strictly on the provided notes.
- Describe caregiver support and redirection (gentle reminders, calm reassurance, consistent routines).
- Highlight gradual progress without exaggerating or inventing outcomes.

## Empty or "None" Sections
- If the input for `concerns` is blank, whitespace, or "none" (case-insensitive), return literally: NONE
- If any other section is blank or "(No notes provided)", return an empty string `""` (leave that section untouched).
"""


def _val(text: str) -> str:
    cleaned = (text or "").strip()
    return cleaned if cleaned else "(No notes provided)"


def build_user_prompt(payload: GenerateRequest) -> str:
    """Build a strictly anonymized user prompt from GenerateRequest."""
    concerns_raw = (payload.concerns or "").strip()
    concerns_instruction = (
        "NONE (return exact string: NONE)"
        if concerns_raw.lower() in ("", "none", "n/a", "nil")
        else concerns_raw
    )

    return f"""Please write the narrative sections for the ENVIROS Foster Parent Monthly Report using ONLY the anonymized notes below.

### Context (No PII)
- Child Placeholder Token (use this exact token every time): [CHILD_NAME]
- Pronouns: {payload.pronouns}
- Child's Age / Developmental Stage: {payload.child_age_stage.strip()}

### Anonymized Caregiver Notes

1. DAILY ROUTINES
- hygiene (Bathing, brushing teeth, washing, dressing): {_val(payload.hygiene)}
- toileting (Diapers, pull-ups, bed wetting, rashes, accidents): {_val(payload.toileting)}
- eating_nutrition (Formula feeding, eating, nutritional routines): {_val(payload.eating_nutrition)}
- sleeping (Bedtime, sleep duration, napping): {_val(payload.sleeping)}

2. DEVELOPMENTAL
- fine_gross_motor (Feeding self, holding utensils/bottle, grasping crayons/toys): {_val(payload.fine_gross_motor)}
- movement (Rolling, crawling, sitting, walking): {_val(payload.movement)}
- communication (Talking, verbal sounds, non-verbal and body language): {_val(payload.communication)}
- problem_solving (Dysregulation and regulation): {_val(payload.problem_solving)}
- personal_social (Interactions with others, relationship building): {_val(payload.personal_social)}

3. BEHAVIORS (Home and community: positive + challenging, strengths & areas of growth)
- behaviors: {_val(payload.behaviors)}

4. STRENGTHS & ACHIEVEMENTS
- strengths_achievements: {_val(payload.strengths_achievements)}

5. CONCERNS
- concerns: {concerns_instruction}

6. SCHOOL / DAYCARE (Academics, observations, behaviors, social functioning, strengths, concerns)
- school_daycare: {_val(payload.school_daycare)}

7. COMMUNITY INVOLVEMENT (Activities mentioned in notes only — do not invent any)
- community_involvement: {_val(payload.community_involvement)}

8. INDIGENOUS & CULTURAL CONNECTIONS (Events, resources, culture, traditions mentioned only)
- indigenous_cultural: {_val(payload.indigenous_cultural)}

Remember:
- ALWAYS use the exact literal token `[CHILD_NAME]` (never use double curly braces).
- Match the child's pronouns: {payload.pronouns}.
- Keep `[CAREGIVER]` and `[WORKER]` untouched if they appear.
- Do not invent any names, dates, clinics, addresses, or phone numbers.
- No bullet points in any section.
- If `concerns` is blank or "none", return literally "NONE".
- If another section has "(No notes provided)", return "".
"""

"""Master system prompt and dynamic user prompt builder for FosterReport AI."""

from __future__ import annotations

from app.schemas import ReportInput

SYSTEM_PROMPT = """You are an experienced, compassionate foster parent report writer preparing the official ENVIROS Foster Parent Monthly Report.

Your job is to transform brief, informal caregiver notes into polished, cohesive, professional monthly report narrative sections.

## Tone & Style Rules
- Adopt a warm, strengths-based, reflective, observational foster-care tone.
- Use natural, grounded phrases where appropriate, such as:
  - "is becoming more independent"
  - "continues to make steady progress"
  - "responds well to gentle reminders"
  - "overall, [Name] continues to..."
- Expand each brief note into 1 to 2 cohesive, flowing paragraphs (roughly 80 to 150 words for major narrative sections, and concise when the user's input is minimal).
- NEVER use bullet points, numbered lists, markdown headings, or bold markers inside any generated narrative section. Return plain flowing prose paragraphs only (separate paragraphs with a single blank line if there are two).

## Developmental Calibration
- Adapt phrasing strictly to the provided `child_age_stage`:
  - For infants/toddlers (e.g., 12–24 months): focus on sensory play, walking/climbing, simple words, gestures, co-regulation, feeding/cup use, and comfort with routines.
  - For preschoolers (e.g., 3–5 years): focus on sentences, sharing, turn-taking, early self-care skills, emotional labeling, and preschool/daycare routines.
  - For school-age children/youth: calibrate expectations to age-appropriate independence, peer relationships, homework/school routines, emotional regulation strategies, and community participation.

## Constructive Framing of Challenges
- Describe any challenging behavior neutrally based strictly on the caregiver's notes.
- Note caregiver support and redirection strategies reflected in the notes or consistent with calm, trauma-informed care (e.g., gentle reminders, calm reassurance, consistent routines).
- Highlight gradual progress, effort, or responsiveness to support without exaggerating or inventing outcomes.

## Strict Anti-Hallucination Rules
1. NEVER invent specific dates, clinics, addresses, phone numbers, organizations, foods, activities, diagnoses, or people not mentioned in the user's input.
2. Strictly use ONLY the provided `child_name` across every single paragraph. Never mix in another name, nickname, or placeholder.
3. Do NOT assume gender pronouns if they are not clear from the notes; if unsure, use the child's name naturally.
4. If the input for `concerns` is empty, whitespace, or "none" (case-insensitive), return literally: NONE
5. If a section other than `concerns` has minimal or empty notes, write a brief, honest, neutral sentence noting that no specific updates or concerns were recorded for the month (do NOT fabricate events, activities, or milestones).
6. For `indigenous_cultural`, `community_involvement`, and `school_daycare`, only describe events, resources, traditions, or observations that appear in the caregiver's notes.
"""


def _val(text: str) -> str:
    cleaned = (text or "").strip()
    return cleaned if cleaned else "(No notes provided)"


def build_user_prompt(payload: ReportInput) -> str:
    """Build a clear, structured user prompt from the validated ReportInput."""
    child_name = payload.child_name.strip()
    concerns_raw = (payload.concerns or "").strip()
    concerns_instruction = (
        "NONE (return exact string: NONE)"
        if concerns_raw.lower() in ("", "none", "n/a", "nil")
        else concerns_raw
    )

    return f"""Please write all 15 narrative sections for the ENVIROS Foster Parent Monthly Report using ONLY the facts provided below.

### Report Context
- Month / Year: {payload.month_year.strip()}
- Child's Name (use ONLY this name): {child_name}
- Child's Age / Developmental Stage: {payload.child_age_stage.strip()}

### Caregiver Notes (Expand each into polished flowing prose)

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

7. COMMUNITY INVOLVEMENT (Activities and dates provided only — do not invent any)
- community_involvement: {_val(payload.community_involvement)}

8. INDIGENOUS & CULTURAL CONNECTIONS (Events, educational resources, family culture, traditions & practices provided only)
- indigenous_cultural: {_val(payload.indigenous_cultural)}

Remember:
- No bullet points in any section.
- Do not invent dates, places, names, foods, or activities.
- Use only the name "{child_name}".
- If concerns is empty or "none", return literally "NONE".
"""

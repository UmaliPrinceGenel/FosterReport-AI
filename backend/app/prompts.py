"""Master system prompt, style presets, and randomized opener blueprint builder.

Supports zero-PII cross-report sentence diversity so consecutive reports vary
naturally in voice, sentence rhythm, section openings, and transitions.
"""

from __future__ import annotations

import hashlib
import random
from typing import Any

from app.schemas import GenerateRequest

NARRATIVE_SECTION_KEYS: list[str] = [
    "hygiene",
    "toileting",
    "eating_nutrition",
    "sleeping",
    "fine_gross_motor",
    "movement",
    "communication",
    "problem_solving",
    "personal_social",
    "behaviors",
    "strengths_achievements",
    "concerns",
    "school_daycare",
    "community_involvement",
    "indigenous_cultural",
]

STYLE_PRESETS: list[dict[str, str]] = [
    {
        "id": "warm_reflective",
        "label": "Warm Reflective",
        "voice_guidance": "Adopt a gentle, appreciative caregiver voice that notices subtle moments of comfort and effort.",
        "sentence_rhythm": "Use smooth multi-clause sentences paired with one concise grounding sentence per paragraph.",
        "paragraph_structure": "Start with an atmosphere or routine cue, expand into observed behaviors, and close with quiet encouragement.",
    },
    {
        "id": "crisp_observational",
        "label": "Crisp Observational",
        "voice_guidance": "Write in a concrete, matter-of-fact, strengths-based observational voice anchored strictly in visible habits.",
        "sentence_rhythm": "Favor clear, concise sentences with active verbs and minimal filler adjectives.",
        "paragraph_structure": "State what was observed first, add practical caregiver response if relevant, and keep closers tight and factual.",
    },
    {
        "id": "routine_anchored",
        "label": "Routine-Anchored",
        "voice_guidance": "Frame progress through daily rhythms, predictable home/program structure, and smooth transitions.",
        "sentence_rhythm": "Mix medium narrative sentences with brief transition phrases linked to time of day or activity flow.",
        "paragraph_structure": "Lead with the time, setting, or routine step, then weave in how the child participates and responds.",
    },
    {
        "id": "growth_narrative",
        "label": "Growth Narrative",
        "voice_guidance": "Highlight emerging skills, curiosity, and small developmental milestones naturally without hype or clichés.",
        "sentence_rhythm": "Use lively, varied clause order that connects earlier hesitation to current comfort where supported by notes.",
        "paragraph_structure": "Open with a skill or moment of progress, describe concrete examples from the notes, and end on a forward-looking note.",
    },
    {
        "id": "relational_everyday",
        "label": "Relational Everyday",
        "voice_guidance": "Emphasize day-to-day interactions, comfort cues, emotional safety, and responsive caregiving.",
        "sentence_rhythm": "Blend warm descriptive phrasing with straightforward observations of social back-and-forth.",
        "paragraph_structure": "Lead with connection, response to adults/peers, or emotional tone, then explain the everyday activity around it.",
    },
    {
        "id": "balanced_practical",
        "label": "Balanced Practical",
        "voice_guidance": "Maintain a calm, neutral, well-organized foster-care voice combining practical detail with gentle reflection.",
        "sentence_rhythm": "Alternate short direct statements with slightly longer reflective sentences for easy readability.",
        "paragraph_structure": "Open with the core topic or age-stage context, give concrete note details, and finish with a clear summary thought.",
    },
]

STYLE_BY_ID: dict[str, dict[str, str]] = {p["id"]: p for p in STYLE_PRESETS}

OPENER_STRATEGIES: dict[str, str] = {
    "topic_noun_first": "Open with the routine/topic noun itself (e.g., 'Daily hygiene routines...', 'Bedtime habits...', 'Early communication...').",
    "setting_or_time_lead": "Open with a setting or time cue (e.g., 'At home, ...', 'In the evenings, ...', 'During program mornings, ...').",
    "activity_observation": "Open with a concrete activity or sensory detail directly from the notes.",
    "caregiver_support_lead": "Open briefly with the supportive cue or structure that helps (only if grounded in the notes).",
    "child_age_stage_lead": "Open by referencing the developmental stage (e.g., 'For a [child_age_stage], ...', 'At this stage, ...').",
    "pronoun_or_possessive_shift": "Open with a possessive or pronoun-anchored phrase without starting with the literal `[CHILD_NAME]` token.",
    "brief_name_lead": "Open directly with `[CHILD_NAME]` followed by a concrete verb (max 2 times across the entire report, never consecutive).",
    "strength_or_milestone_lead": "Open by noting a small strength, comfort shift, or emerging skill reflected in the notes.",
    "result_then_context": "Open with the observable outcome/mood first, then describe the routine or activity behind it.",
}

OVERUSED_CLICHES: list[str] = [
    "continues to make steady progress",
    "is becoming more independent",
    "responds well to gentle reminders",
    "overall, ",
    "builds a strong foundation",
    "takes growing pride",
    "it is wonderful to see",
    "shows growing awareness",
    "positive and supportive environment",
    "with continued consistency and care",
    "thrives in a structured routine",
    "making wonderful strides",
]

SYSTEM_PROMPT = """You are an experienced, compassionate foster parent report writer preparing narrative sections for the ENVIROS Foster Parent Monthly Report.

Your job is to transform brief, informal, anonymized caregiver notes into polished, cohesive, professional monthly report narrative sections.

## Strict Privacy & Placeholder Token Rules
- You will NEVER receive a real child's name, caregiver's name, worker's name, date, address, phone number, or clinic.
- ALWAYS refer to the child using the exact literal token `[CHILD_NAME]` (square brackets, uppercase, never `{{ }}` curly braces).
- Use the provided `pronouns` (`he/him`, `she/her`, or `they/them`) consistently alongside `[CHILD_NAME]`.
- If the input notes contain `[CAREGIVER]`, `[WORKER]`, or date placeholders like `[DATE_1]`, `[DATE_2]`, preserve those exact literal tokens verbatim — never alter, expand, or invent names or dates for them.
- NEVER invent any names, dates, clinics, organizations, addresses, phone numbers, foods, or activities not explicitly mentioned in the notes.

## Tone & Formatting Rules
- Adopt a warm, strengths-based, reflective, observational foster-care tone matching the active WRITING STYLE preset supplied in the user prompt.
- Write plain flowing prose paragraphs ONLY — NEVER use bullet points, numbered lists, markdown headings, or bold markers inside any generated narrative section. Separate two paragraphs with a single blank line.

## Anti-Repetition & Anti-Padding Rules (CRITICAL)
- Follow the assigned per-section OPENER STRATEGY in the user prompt so every section starts with a fresh, natural angle.
- At most 2 narrative sections across the entire report may open directly with `[CHILD_NAME] <verb>`, and NEVER two consecutive sections.
- **Natural name density:** Use `[CHILD_NAME]` only 1–2 times per paragraph (usually the first mention and, only when needed for clarity, one later mention). Rely on the selected pronouns (`he/him/his`, `she/her/hers`, `they/them/their`) for the remaining sentences.
- **Varied closers:** Do NOT end every section with `"Overall, [CHILD_NAME]..."`. Use `"Overall,"` at most 1–2 times across the entire report (or zero times if listed under PHRASES TO AVOID).
- **Anti-padding rule:** Do NOT pad brief notes with repetitive generic caregiver praise sentences (for example, do NOT repeat `"caregivers continue to provide..."` across multiple sections). Keep paragraph length proportional to the actual note provided — a 1-sentence note should produce 1 concise, well-crafted paragraph (~40–70 words), while richer notes can expand to 1–2 cohesive paragraphs (~80–140 words).

## Developmental Calibration
- Adapt phrasing strictly to the provided `child_age_stage`:
  - Infants/toddlers (e.g., 12–24 months): sensory play, walking/climbing, simple words, gestures, co-regulation, feeding/cup use, comfort with routines.
  - Preschoolers (e.g., 3–5 years): sentences, sharing, turn-taking, early self-care skills, emotional labeling, preschool/daycare routines.
  - School-age children/youth: age-appropriate independence, peer relationships, school routines, emotional regulation strategies, community participation.

## Constructive Framing of Challenges
- Describe any challenging behavior neutrally based strictly on the provided notes.
- Describe caregiver support and redirection (calm reassurance, gentle guidance, predictable routines) only when relevant to the challenge noted.

## Empty or "None" Sections
- If the input for `concerns` is blank, whitespace, or "none" (case-insensitive), return literally: NONE
- If any other section is blank or "(No notes provided)", return an empty string `""` (leave that section untouched).
"""


def _make_rng(variation_seed: str | None) -> random.Random:
    if variation_seed and variation_seed.strip():
        digest = hashlib.sha256(variation_seed.strip().encode("utf-8")).digest()
        return random.Random(int.from_bytes(digest[:8], "big"))
    return random.SystemRandom()


def choose_style_preset(
    recent_style_ids: list[str] | None,
    rng: random.Random | None = None,
) -> dict[str, str]:
    """Select a STYLE_PRESET not in `recent_style_ids` (or least recently used)."""
    chooser = rng or random.SystemRandom()
    recent = [s.strip() for s in (recent_style_ids or []) if s and s.strip()]
    recent_set = set(recent)

    candidates = [p for p in STYLE_PRESETS if p["id"] not in recent_set]
    if candidates:
        return chooser.choice(candidates)

    # All presets were used recently -> pick the least recently used (earliest in list / oldest)
    for sid in reversed(recent):
        if sid in STYLE_BY_ID:
            return STYLE_BY_ID[sid]
    return STYLE_PRESETS[0]


def build_opener_blueprint(rng: random.Random | None = None) -> dict[str, str]:
    """Shuffle and assign an opener strategy per narrative section.

    Enforces:
    - Max 2 `brief_name_lead` assignments across the entire report.
    - Never two consecutive sections with `brief_name_lead`.
    """
    chooser = rng or random.SystemRandom()
    non_name_keys = [k for k in OPENER_STRATEGIES if k != "brief_name_lead"]

    blueprint: dict[str, str] = {}
    name_count = 0
    prev_strategy: str | None = None

    # Randomly choose up to 2 non-adjacent indices that may use brief_name_lead
    possible_indices = list(range(len(NARRATIVE_SECTION_KEYS)))
    chooser.shuffle(possible_indices)
    name_indices: set[int] = set()
    for idx in possible_indices:
        if len(name_indices) >= 2:
            break
        if all(abs(idx - chosen) > 1 for chosen in name_indices):
            name_indices.add(idx)

    bag: list[str] = []
    for idx, section_key in enumerate(NARRATIVE_SECTION_KEYS):
        if idx in name_indices and name_count < 2 and prev_strategy != "brief_name_lead":
            chosen = "brief_name_lead"
            name_count += 1
        else:
            if not bag:
                bag = list(non_name_keys)
                chooser.shuffle(bag)
            # Avoid repeating exact same strategy back-to-back
            if len(bag) > 1 and bag[-1] == prev_strategy:
                bag[-1], bag[0] = bag[0], bag[-1]
            chosen = bag.pop()

        blueprint[section_key] = chosen
        prev_strategy = chosen

    return blueprint


def _val(text: str) -> str:
    cleaned = (text or "").strip()
    return cleaned if cleaned else "(No notes provided)"


def is_effectively_empty(field_key: str, text: str) -> bool:
    """Return True when a note should produce a deterministic empty/NONE output."""
    cleaned = (text or "").strip().lower()
    if field_key == "concerns":
        return cleaned in ("", "none", "n/a", "nil")
    return cleaned == ""


def _count_words(text: str) -> int:
    return len((text or "").strip().split())


STRICT_GROUNDING_RULE = (
    "STRICT GROUNDING: State ONLY facts explicitly present in the input, plus at most "
    "one brief neutral sentence on routine support. Do NOT invent times, places, meals, "
    "utensils, toys, moods, behaviors, reactions, or unstated milestones."
)


def classify_note_length(field_key: str, text: str) -> str:
    """Classify non-empty caregiver note length for dynamic Auto scaling."""
    if is_effectively_empty(field_key, text):
        return "empty"
    words = _count_words(text)
    if words <= 6:
        return "micro"
    if words <= 20:
        return "short"
    if words <= 80:
        return "medium"
    if words < 250:
        return "long"
    return "very_long"


def resolve_target_length(
    field_key: str,
    text: str,
    default_length: str = "auto",
    section_lengths: dict[str, str] | None = None,
) -> tuple[str, bool]:
    """Build `(directive_text, was_capped)` with Python-enforced anti-hallucination caps."""
    if is_effectively_empty(field_key, text):
        if field_key == "concerns":
            return '[LENGTH_TARGET: return exact literal string "NONE"]', False
        return '[LENGTH_TARGET: return exact empty string ""]', False

    override = (section_lengths or {}).get(field_key)
    requested = override if override is not None else (default_length or "auto")

    words = _count_words(text)

    if requested == "auto":
        bucket = classify_note_length(field_key, text)
        if bucket == "micro":
            return (
                "[LENGTH_TARGET: AUTO-MICRO — 1–2 crisp sentences (~15–35 words). "
                "Reflect only the stated fact with zero invented details or padding]",
                False,
            )
        if bucket == "short":
            return (
                "[LENGTH_TARGET: AUTO-SHORT — 1 concise paragraph, 2–3 sentences (~40–65 words). "
                "Stay tightly proportional to the brief note]",
                False,
            )
        if bucket == "medium":
            return (
                "[LENGTH_TARGET: AUTO-MEDIUM — 1 cohesive paragraph, 4–6 sentences (~75–120 words). "
                "Keep all facts grounded in the note]",
                False,
            )
        if bucket == "long":
            return (
                "[LENGTH_TARGET: AUTO-LONG — 2 cohesive paragraphs, 6–9 sentences (~135–210 words), "
                "separated by \\n\\n, preserving every fact and [DATE_n] token]",
                False,
            )
        return (
            "[LENGTH_TARGET: AUTO-VERY-LONG — 2–4 well-structured paragraphs separated by \\n\\n, "
            "retaining every detail and [DATE_n] token without dropping facts]",
            False,
        )

    # MICRO input (1–6 meaningful words) -> hard ceilings in Python
    if words <= 6:
        if requested == "short":
            return (
                "[LENGTH_TARGET: SHORT — 1–2 crisp sentences max (~15–35 words). "
                "Concise, direct, strictly capturing the stated fact with zero filler]",
                False,
            )
        if requested == "medium":
            return (
                f"[LENGTH_TARGET: CAPPED-MICRO-MEDIUM — 2 crisp sentences max (~25–45 words). "
                f"{STRICT_GROUNDING_RULE}]",
                True,
            )
        # requested == "long"
        return (
            f"[LENGTH_TARGET: CAPPED-MICRO-LONG — 1 tight paragraph, 2–3 sentences max (~35–60 words). "
            f"{STRICT_GROUNDING_RULE}]",
            True,
        )

    # SHORT input (7–20 meaningful words) -> cap Long to 1 paragraph
    if words <= 20:
        if requested == "short":
            return (
                "[LENGTH_TARGET: SHORT — 1–2 crisp sentences (~25–50 words). "
                "Concise, direct, strictly capturing key facts with zero filler or fluff]",
                False,
            )
        if requested == "medium":
            return (
                "[LENGTH_TARGET: MEDIUM — 1 cohesive paragraph, 5–7 sentences (~95–150 words). "
                "Keep it grounded in the stated facts without inventing details]",
                False,
            )
        # requested == "long"
        return (
            f"[LENGTH_TARGET: CAPPED-SHORT-LONG — 1 paragraph, 4–5 sentences max (~75–110 words). "
            f"{STRICT_GROUNDING_RULE}]",
            True,
        )

    # MEDIUM+ input (21+ meaningful words) -> honor selected target normally
    if requested == "short":
        return (
            "[LENGTH_TARGET: SHORT — 1–2 crisp sentences (~25–50 words). "
            "Concise, direct, strictly capturing key facts with zero filler or fluff]",
            False,
        )
    if requested == "medium":
        return (
            "[LENGTH_TARGET: MEDIUM — 1 cohesive paragraph, 5–7 sentences (~100–155 words). "
            "Balanced detail with smooth transitions strictly grounded in the input]",
            False,
        )

    para_guidance = (
        "2–4 well-developed paragraphs separated by \\n\\n"
        if words >= 250
        else "2 well-developed paragraphs, 8–12 sentences (~190–280 words), separated by \\n\\n"
    )
    return (
        f"[LENGTH_TARGET: LONG — {para_guidance}. "
        "Thorough, reflective narrative retaining every fact and [DATE_n] token]",
        False,
    )


def build_user_prompt(payload: GenerateRequest) -> tuple[str, dict[str, str], list[str]]:
    """Build a strictly anonymized, style-varied user prompt from GenerateRequest.

    Returns `(prompt_text, selected_style_preset, capped_fields)`.
    """
    rng = _make_rng(payload.variation_seed)
    style = choose_style_preset(payload.recent_style_ids, rng)
    opener_blueprint = build_opener_blueprint(rng)

    # Combine caller's avoid_phrases with a sampled subset of overused clichés
    avoid_set: list[str] = []
    seen_lower: set[str] = set()
    for phrase in payload.avoid_phrases:
        p = phrase.strip()
        if p and p.lower() not in seen_lower:
            avoid_set.append(p)
            seen_lower.add(p.lower())

    sampled_cliches = rng.sample(OVERUSED_CLICHES, k=min(6, len(OVERUSED_CLICHES)))
    for cliché in sampled_cliches:
        if cliché.lower() not in seen_lower:
            avoid_set.append(cliché)
            seen_lower.add(cliché.lower())

    avoid_lines = "\n".join(f'- "{p}"' for p in avoid_set)
    blueprint_lines = "\n".join(
        f"- {sec_key}: `{strat}` — {OPENER_STRATEGIES[strat]}"
        for sec_key, strat in opener_blueprint.items()
        if sec_key != "concerns"
    )

    concerns_raw = (payload.concerns or "").strip()
    concerns_instruction = (
        "NONE (return exact string: NONE)"
        if is_effectively_empty("concerns", concerns_raw)
        else concerns_raw
    )

    capped_fields: list[str] = []

    def _lt(field_key: str, text: str) -> str:
        directive, was_capped = resolve_target_length(
            field_key,
            text,
            default_length=payload.default_length,
            section_lengths=payload.section_lengths,
        )
        if was_capped and field_key not in capped_fields:
            capped_fields.append(field_key)
        return directive

    prompt = f"""Please write the narrative sections for the ENVIROS Foster Parent Monthly Report using ONLY the anonymized notes below.

### Context (No PII)
- Child Placeholder Token (use this exact token every time): [CHILD_NAME]
- Pronouns: {payload.pronouns}
- Child's Age / Developmental Stage: {payload.child_age_stage.strip()}
- Default Output Length Preference: {payload.default_length}

### ACTIVE WRITING STYLE FOR THIS REPORT: {style['label']} (`{style['id']}`)
- Voice: {style['voice_guidance']}
- Sentence rhythm: {style['sentence_rhythm']}
- Paragraph structure: {style['paragraph_structure']}

### SECTION-OPENER BLUEPRINT (Follow strictly so this report reads freshly)
{blueprint_lines}

### PHRASES TO AVOID IN THIS REPORT
Do NOT use these overused phrases verbatim (rephrase naturally instead):
{avoid_lines}

### Anonymized Caregiver Notes & Per-Section Length Targets

1. DAILY ROUTINES
- hygiene (Bathing, brushing teeth, washing, dressing): {_val(payload.hygiene)} {_lt("hygiene", payload.hygiene)}
- toileting (Diapers, pull-ups, bed wetting, rashes, accidents): {_val(payload.toileting)} {_lt("toileting", payload.toileting)}
- eating_nutrition (Formula feeding, eating, nutritional routines): {_val(payload.eating_nutrition)} {_lt("eating_nutrition", payload.eating_nutrition)}
- sleeping (Bedtime, sleep duration, napping): {_val(payload.sleeping)} {_lt("sleeping", payload.sleeping)}

2. DEVELOPMENTAL
- fine_gross_motor (Feeding self, holding utensils/bottle, grasping crayons/toys): {_val(payload.fine_gross_motor)} {_lt("fine_gross_motor", payload.fine_gross_motor)}
- movement (Rolling, crawling, sitting, walking): {_val(payload.movement)} {_lt("movement", payload.movement)}
- communication (Talking, verbal sounds, non-verbal and body language): {_val(payload.communication)} {_lt("communication", payload.communication)}
- problem_solving (Dysregulation and regulation): {_val(payload.problem_solving)} {_lt("problem_solving", payload.problem_solving)}
- personal_social (Interactions with others, relationship building): {_val(payload.personal_social)} {_lt("personal_social", payload.personal_social)}

3. BEHAVIORS (Home and community: positive + challenging, strengths & areas of growth)
- behaviors: {_val(payload.behaviors)} {_lt("behaviors", payload.behaviors)}

4. STRENGTHS & ACHIEVEMENTS
- strengths_achievements: {_val(payload.strengths_achievements)} {_lt("strengths_achievements", payload.strengths_achievements)}

5. CONCERNS
- concerns: {concerns_instruction} {_lt("concerns", payload.concerns)}

6. SCHOOL / DAYCARE (Academics, observations, behaviors, social functioning, strengths, concerns)
- school_daycare: {_val(payload.school_daycare)} {_lt("school_daycare", payload.school_daycare)}

7. COMMUNITY INVOLVEMENT (Activities mentioned in notes only — do not invent any)
- community_involvement: {_val(payload.community_involvement)} {_lt("community_involvement", payload.community_involvement)}

8. INDIGENOUS & CULTURAL CONNECTIONS (Events, resources, culture, traditions mentioned only)
- indigenous_cultural: {_val(payload.indigenous_cultural)} {_lt("indigenous_cultural", payload.indigenous_cultural)}

Remember:
- ALWAYS use the exact literal token `[CHILD_NAME]` (never use double curly braces).
- Match the child's pronouns: {payload.pronouns}.
- Keep `[CAREGIVER]`, `[WORKER]`, and any `[DATE_n]` tokens (such as `[DATE_1]`, `[DATE_2]`) verbatim if they appear.
- Do not invent any names, dates, clinics, addresses, or phone numbers.
- Keep thin notes concise — do NOT pad sections with repeated boilerplate caregiver praise.
- No bullet points in any section.
- If `concerns` is blank or "none", return literally "NONE".
- If another section has "(No notes provided)", return "".
"""
    return prompt, style, capped_fields

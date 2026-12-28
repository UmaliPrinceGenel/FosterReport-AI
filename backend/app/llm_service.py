"""Gemini structured output service using the official google-genai SDK.

Strictly accepts anonymized GenerateRequest payloads and returns the
15 NarrativeSectionsOutput fields plus chosen `style_id` and `style_label`.
"""

from __future__ import annotations

import logging
import os
import random
import re
import time
import uuid

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types

from app.prompts import SYSTEM_PROMPT, build_user_prompt
from app.schemas import GenerateRequest, GenerateResponse, NarrativeSectionsOutput, ThinkingLevelOption

load_dotenv()

logger = logging.getLogger("fosterreport")


class LLMServiceError(Exception):
    """Structured error raised when report generation fails."""

    def __init__(self, message: str, status_code: int = 500, total_calls: int = 0) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.total_calls = total_calls


def extract_month_upper(month_year: str) -> str:
    """Extract the month token from strings like 'October 2026' -> 'OCTOBER'."""
    cleaned = (month_year or "").strip()
    if not cleaned:
        return "THIS MONTH"
    match = re.match(r"([A-Za-z]+)", cleaned)
    if match:
        return match.group(1).upper()
    return cleaned.upper()


def format_family_visits(raw_visits: str, month_year: str) -> str:
    """Preserve exact visit notes or return the required empty-month wording."""
    cleaned = (raw_visits or "").strip()
    if cleaned.lower() in ("", "none", "n/a", "no visits"):
        return f"NO VISITS FOR THE MONTH OF {extract_month_upper(month_year)}"
    return cleaned


def _normalize_concerns(raw_input: str, generated: str) -> str:
    cleaned_input = (raw_input or "").strip().lower()
    if cleaned_input in ("", "none", "n/a", "nil"):
        return "NONE"
    return (generated or "").strip() or "NONE"


def _normalize_optional(raw_input: str, generated: str) -> str:
    if not (raw_input or "").strip():
        return ""
    return (generated or "").strip()


TRANSIENT_STATUS_CODES = {429, 500, 503, 504}
REQUEST_TIMEOUT_MS_DEFAULT = 60_000  # 60 seconds per HTTP call for low/medium
REQUEST_TIMEOUT_MS_HIGH = 110_000  # 110 seconds per HTTP call for high thinking
TOTAL_WALL_CLOCK_BUDGET_DEFAULT_S = 120.0  # Safety cap for low/medium across retries & fallback
TOTAL_WALL_CLOCK_BUDGET_HIGH_S = 165.0  # Safety cap for high thinking across retries & fallback
TOTAL_WALL_CLOCK_BUDGET_S = TOTAL_WALL_CLOCK_BUDGET_DEFAULT_S
RETRY_BACKOFF_SECONDS = (0.75, 1.5)

VALID_THINKING_LEVELS: tuple[ThinkingLevelOption, ...] = ("low", "medium", "high")
THINKING_LEVEL_ENUM_MAP: dict[ThinkingLevelOption, types.ThinkingLevel] = {
    "low": types.ThinkingLevel.LOW,
    "medium": types.ThinkingLevel.MEDIUM,
    "high": types.ThinkingLevel.HIGH,
}


def resolve_thinking_level(requested: str | None) -> ThinkingLevelOption:
    """Resolve thinking level with priority: request -> GEMINI_THINKING_LEVEL env -> 'low'."""
    for candidate in (requested, os.getenv("GEMINI_THINKING_LEVEL")):
        if candidate is None:
            continue
        cleaned = str(candidate).strip().lower()
        if cleaned in VALID_THINKING_LEVELS:
            return cleaned  # type: ignore[return-value]
    return "low"


def format_model_label(model_id: str, explicit_label: str = "") -> str:
    """Return explicit friendly label or auto-format e.g. 'gemini-3.5-flash-lite' -> 'Gemini 3.5 Flash Lite'."""
    cleaned_label = (explicit_label or "").strip()
    if cleaned_label:
        return cleaned_label
    cleaned_id = (model_id or "").strip()
    if not cleaned_id:
        return "Gemini"
    parts = re.split(r"[-_\s]+", cleaned_id)
    return " ".join(p.upper() if p.lower() in ("ai", "pro") and len(p) <= 2 else p.capitalize() for p in parts if p)


def get_configured_models() -> dict:
    """Read ONLY safe non-secret model metadata from environment variables."""
    primary_id = os.getenv("GEMINI_MODEL", "gemini-helium").strip() or "gemini-helium"
    primary_label = format_model_label(primary_id, os.getenv("GEMINI_MODEL_LABEL", ""))

    fallback_id = os.getenv("GEMINI_FALLBACK_MODEL", "").strip()
    has_fallback = bool(fallback_id and fallback_id != primary_id)

    models = [{"role": "primary", "id": primary_id, "label": primary_label}]
    if has_fallback:
        fallback_label = format_model_label(fallback_id, os.getenv("GEMINI_FALLBACK_MODEL_LABEL", ""))
        models.append({"role": "fallback", "id": fallback_id, "label": fallback_label})

    return {
        "models": models,
        "has_fallback": has_fallback,
        "default_role": "primary",
        "default_thinking_level": resolve_thinking_level(None),
    }


def _is_timeout_exception(exc: Exception) -> bool:
    if isinstance(exc, TimeoutError):
        return True
    name_low = type(exc).__name__.lower()
    if "timeout" in name_low:
        return True
    msg_low = str(exc).lower()
    return "timed out" in msg_low or "timeout" in msg_low or "deadline_exceeded" in msg_low


def _is_transient_api_error(exc: Exception) -> tuple[bool, int | None]:
    if _is_timeout_exception(exc):
        return True, 504
    code = getattr(exc, "code", None)
    if code in TRANSIENT_STATUS_CODES:
        return True, code
    msg_low = (getattr(exc, "message", None) or str(exc)).lower()
    if any(
        token in msg_low
        for token in (
            "unavailable",
            "high demand",
            "overloaded",
            "resource_exhausted",
            "deadline_exceeded",
            "timed out",
        )
    ):
        return True, code
    return False, code


def _build_attempt_list(
    model_choice: str,
    auto_fallback: bool,
    model_config: dict,
) -> tuple[list[dict], str]:
    models_by_role = {m["role"]: m for m in model_config["models"]}
    has_fallback = bool(model_config["has_fallback"] and "fallback" in models_by_role)

    effective_choice = model_choice if (model_choice == "fallback" and has_fallback) else "primary"
    ordered = [models_by_role[effective_choice]]

    if auto_fallback and has_fallback:
        other_role = "fallback" if effective_choice == "primary" else "primary"
        ordered.append(models_by_role[other_role])

    return ordered, effective_choice


def generate_monthly_narratives(
    payload: GenerateRequest,
    *,
    return_call_count: bool = False,
) -> GenerateResponse | tuple[GenerateResponse, int]:
    """Call Gemini via google-genai with strictly anonymized, style-varied notes."""
    req_id = uuid.uuid4().hex[:8]
    call_count = 0
    summary_logged = False

    def _log_summary(outcome: str, model_used: str = "none") -> None:
        nonlocal summary_logged
        if summary_logged:
            return
        summary_logged = True
        logger.info(
            "[GEMINI_SUMMARY] req_id=%s total_calls=%d outcome=%s model_used=%s",
            req_id,
            call_count,
            outcome,
            model_used,
        )

    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    if not api_key or api_key == "your_key_here":
        _log_summary("error", "none")
        raise LLMServiceError(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env and add your Gemini API key.",
            status_code=503,
            total_calls=0,
        )

    model_config = get_configured_models()
    attempt_models, effective_choice = _build_attempt_list(
        payload.model_choice,
        payload.auto_fallback,
        model_config,
    )
    max_attempts_per_model = 2 if len(attempt_models) > 1 else 3

    thinking_level = resolve_thinking_level(payload.thinking_level)
    thinking_enum = THINKING_LEVEL_ENUM_MAP[thinking_level]
    output_length = payload.default_length or "auto"
    request_timeout_ms = (
        REQUEST_TIMEOUT_MS_HIGH if thinking_level == "high" else REQUEST_TIMEOUT_MS_DEFAULT
    )
    wall_clock_budget_s = (
        TOTAL_WALL_CLOCK_BUDGET_HIGH_S
        if thinking_level == "high"
        else TOTAL_WALL_CLOCK_BUDGET_DEFAULT_S
    )

    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            timeout=request_timeout_ms,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )
    user_prompt, selected_style, capped_fields = build_user_prompt(payload)
    overall_start = time.monotonic()

    def _log_attempt(
        level: int,
        message: str,
        *,
        role: str,
        model_id: str,
        attempt_thinking_level: str,
        attempt_num: int,
        batched: bool = False,
        status_code: int | str | None,
        elapsed_ms: int,
    ) -> None:
        logger.log(
            level,
            "%s (role=%s, model_id=%s, thinking_level=%s, output_length=%s, attempt=%d, batched=%s, status_code=%s, elapsed_ms=%d).",
            message,
            role,
            model_id,
            attempt_thinking_level,
            output_length,
            attempt_num,
            batched,
            status_code,
            elapsed_ms,
        )

    def _log_gemini_call(
        *,
        call_n: int,
        reason: str,
        role: str,
        model_id: str,
        attempt_thinking_level: str,
        status: int | str | None,
        elapsed_ms: int,
    ) -> None:
        logger.info(
            "[GEMINI_CALL] req_id=%s call_n=%d reason=%s role=%s model=%s thinking=%s length=%s status=%s elapsed_ms=%d",
            req_id,
            call_n,
            reason,
            role,
            model_id,
            attempt_thinking_level,
            output_length,
            status,
            elapsed_ms,
        )

    def _call_model(target_model_id: str, attempt_thinking_enum: types.ThinkingLevel):
        # Shared compatibility for gemini-helium & gemini-3.5-flash-lite:
        # omit thinking_budget, frequency_penalty, presence_penalty, cached_content,
        # temperature, top_p, top_k, and any trailing role="model" prefill.
        return client.models.generate_content(
            model=target_model_id,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=NarrativeSectionsOutput,
                thinking_config=types.ThinkingConfig(thinking_level=attempt_thinking_enum),
            ),
        )

    response = None
    used_model_entry = attempt_models[0]
    used_thinking_level: ThinkingLevelOption = thinking_level
    last_exc: Exception | None = None

    for model_idx, entry in enumerate(attempt_models):
        target_role = entry["role"]
        target_id = entry["id"]
        attempt_thinking_level: ThinkingLevelOption = thinking_level
        if (
            model_idx > 0
            and "gemini-3.5-flash-lite" in target_id.lower()
            and thinking_level == "low"
        ):
            attempt_thinking_level = "medium"
        attempt_thinking_enum = THINKING_LEVEL_ENUM_MAP[attempt_thinking_level]
        succeeded = False
        has_next_model = model_idx < len(attempt_models) - 1

        for attempt in range(max_attempts_per_model):
            elapsed_total_s = time.monotonic() - overall_start
            if model_idx > 0 or attempt > 0:
                if elapsed_total_s >= wall_clock_budget_s:
                    logger.warning(
                        "Wall-clock budget exceeded (role=%s, model_id=%s, thinking_level=%s, output_length=%s, elapsed_ms=%d, budget_ms=%d); stopping retries.",
                        target_role,
                        target_id,
                        attempt_thinking_level,
                        output_length,
                        int(elapsed_total_s * 1000),
                        int(wall_clock_budget_s * 1000),
                    )
                    break

            call_reason = (
                "fallback_switch"
                if model_idx > 0 and attempt == 0
                else ("retry" if attempt > 0 else "initial")
            )
            call_count += 1
            current_call_n = call_count
            attempt_start = time.monotonic()
            try:
                response = _call_model(target_id, attempt_thinking_enum)
                elapsed_ms = int((time.monotonic() - attempt_start) * 1000)
                _log_gemini_call(
                    call_n=current_call_n,
                    reason=call_reason,
                    role=target_role,
                    model_id=target_id,
                    attempt_thinking_level=attempt_thinking_level,
                    status=200,
                    elapsed_ms=elapsed_ms,
                )
                _log_attempt(
                    logging.INFO,
                    "Gemini call succeeded",
                    role=target_role,
                    model_id=target_id,
                    attempt_thinking_level=attempt_thinking_level,
                    attempt_num=attempt + 1,
                    batched=False,
                    status_code=200,
                    elapsed_ms=elapsed_ms,
                )
                used_model_entry = entry
                used_thinking_level = attempt_thinking_level
                succeeded = True
                break
            except errors.APIError as exc:
                elapsed_ms = int((time.monotonic() - attempt_start) * 1000)
                code = getattr(exc, "code", None)
                is_transient, detected_code = _is_transient_api_error(exc)
                _log_gemini_call(
                    call_n=current_call_n,
                    reason=call_reason,
                    role=target_role,
                    model_id=target_id,
                    attempt_thinking_level=attempt_thinking_level,
                    status=detected_code if detected_code is not None else code,
                    elapsed_ms=elapsed_ms,
                )

                # Clear error if fallback model ID isn't found during auto-switch
                if code == 404 and target_role == "fallback":
                    _log_summary("error", target_id)
                    raise LLMServiceError(
                        "Fallback model was not found (404). Please double-check GEMINI_FALLBACK_MODEL in backend/.env.",
                        status_code=404,
                        total_calls=call_count,
                    ) from exc

                last_exc = exc

                # Permanent client errors: fail immediately without retrying or switching
                if not is_transient:
                    _log_summary("error", target_id)
                    if code in (401, 403):
                        raise LLMServiceError(
                            "Gemini API key was rejected. Please verify GEMINI_API_KEY in backend/.env.",
                            status_code=401,
                            total_calls=call_count,
                        ) from exc
                    raise LLMServiceError(
                        f"Gemini API error ({code or 'unknown'}): {exc.message or str(exc)}",
                        status_code=502,
                        total_calls=call_count,
                    ) from exc

                _log_attempt(
                    logging.WARNING,
                    "Transient Gemini error",
                    role=target_role,
                    model_id=target_id,
                    attempt_thinking_level=attempt_thinking_level,
                    attempt_num=attempt + 1,
                    batched=False,
                    status_code=detected_code,
                    elapsed_ms=elapsed_ms,
                )

                # If high thinking timed out and a fallback model is available, switch immediately
                if (
                    attempt_thinking_level == "high"
                    and _is_timeout_exception(exc)
                    and has_next_model
                ):
                    next_entry = attempt_models[model_idx + 1]
                    logger.warning(
                        "High-thinking timeout; switching immediately to backup model (from_role=%s, from_model=%s, to_role=%s, to_model=%s, thinking_level=%s, output_length=%s, status_code=%s).",
                        target_role,
                        target_id,
                        next_entry["role"],
                        next_entry["id"],
                        attempt_thinking_level,
                        output_length,
                        detected_code,
                    )
                    break

                if attempt < max_attempts_per_model - 1:
                    remaining_s = wall_clock_budget_s - (time.monotonic() - overall_start)
                    base_delay = RETRY_BACKOFF_SECONDS[min(attempt, len(RETRY_BACKOFF_SECONDS) - 1)]
                    delay = base_delay + random.uniform(0.0, 0.25)
                    if remaining_s > delay + 1.0:
                        time.sleep(delay)
                    elif has_next_model:
                        break
                elif has_next_model:
                    next_entry = attempt_models[model_idx + 1]
                    next_role = next_entry["role"]
                    next_thinking = (
                        "medium"
                        if "gemini-3.5-flash-lite" in next_entry["id"].lower()
                        and thinking_level == "low"
                        else thinking_level
                    )
                    logger.warning(
                        "Switching to backup model (from_role=%s, to_role=%s, thinking_level=%s, output_length=%s, status_code=%s).",
                        target_role,
                        next_role,
                        next_thinking,
                        output_length,
                        detected_code,
                    )
            except LLMServiceError:
                raise
            except Exception as exc:
                elapsed_ms = int((time.monotonic() - attempt_start) * 1000)
                if _is_timeout_exception(exc):
                    last_exc = exc
                    _log_gemini_call(
                        call_n=current_call_n,
                        reason=call_reason,
                        role=target_role,
                        model_id=target_id,
                        attempt_thinking_level=attempt_thinking_level,
                        status=504,
                        elapsed_ms=elapsed_ms,
                    )
                    _log_attempt(
                        logging.WARNING,
                        "Gemini request timeout",
                        role=target_role,
                        model_id=target_id,
                        attempt_thinking_level=attempt_thinking_level,
                        attempt_num=attempt + 1,
                        batched=False,
                        status_code=504,
                        elapsed_ms=elapsed_ms,
                    )
                    # If high thinking timed out and a fallback model is available, switch immediately
                    if attempt_thinking_level == "high" and has_next_model:
                        next_entry = attempt_models[model_idx + 1]
                        logger.warning(
                            "High-thinking timeout; switching immediately to backup model (from_role=%s, from_model=%s, to_role=%s, to_model=%s, thinking_level=%s, output_length=%s, status_code=504).",
                            target_role,
                            target_id,
                            next_entry["role"],
                            next_entry["id"],
                            attempt_thinking_level,
                            output_length,
                        )
                        break
                    if attempt < max_attempts_per_model - 1:
                        remaining_s = wall_clock_budget_s - (time.monotonic() - overall_start)
                        if remaining_s > 2.0:
                            time.sleep(RETRY_BACKOFF_SECONDS[0])
                        elif has_next_model:
                            break
                    elif has_next_model:
                        next_entry = attempt_models[model_idx + 1]
                        next_thinking = (
                            "medium"
                            if "gemini-3.5-flash-lite" in next_entry["id"].lower()
                            and thinking_level == "low"
                            else thinking_level
                        )
                        logger.warning(
                            "Switching to backup model after timeout (from_role=%s, to_role=%s, thinking_level=%s, output_length=%s, status_code=504).",
                            target_role,
                            next_entry["role"],
                            next_thinking,
                            output_length,
                        )
                    continue
                _log_gemini_call(
                    call_n=current_call_n,
                    reason=call_reason,
                    role=target_role,
                    model_id=target_id,
                    attempt_thinking_level=attempt_thinking_level,
                    status=500,
                    elapsed_ms=elapsed_ms,
                )
                _log_summary("error", target_id)
                raise LLMServiceError(
                    f"Unexpected error while generating report: {exc}",
                    status_code=500,
                    total_calls=call_count,
                ) from exc

        if succeeded:
            break

    if response is None:
        if last_exc is not None and _is_timeout_exception(last_exc):
            _log_summary("timeout", "none")
            raise LLMServiceError(
                "Gemini request timed out (504). Please try again or switch models.",
                status_code=504,
                total_calls=call_count,
            ) from last_exc
        code = getattr(last_exc, "code", None) if last_exc is not None else None
        msg_low = (getattr(last_exc, "message", None) or str(last_exc or "")).lower()
        if code == 503 or "unavailable" in msg_low or "high demand" in msg_low:
            _log_summary("error", "none")
            raise LLMServiceError(
                "Gemini is experiencing temporary high demand (503). Please try again in a moment.",
                status_code=503,
                total_calls=call_count,
            ) from last_exc
        if code == 429:
            _log_summary("error", "none")
            raise LLMServiceError(
                "Gemini API rate limit reached (429). Please wait a moment and try again.",
                status_code=429,
                total_calls=call_count,
            ) from last_exc
        if code == 504:
            _log_summary("timeout", "none")
            raise LLMServiceError(
                "Gemini timed out temporarily (504). Please try again or switch models.",
                status_code=504,
                total_calls=call_count,
            ) from last_exc
        _log_summary("error", "none")
        raise LLMServiceError(
            f"Gemini API error ({code or 'unknown'}): {getattr(last_exc, 'message', None) or str(last_exc or 'Request failed')}",
            status_code=502,
            total_calls=call_count,
        ) from last_exc

    parsed = getattr(response, "parsed", None)
    if parsed is None:
        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            _log_summary("error", used_model_entry["id"])
            raise LLMServiceError(
                "Gemini returned an empty response. Please try again.",
                status_code=502,
                total_calls=call_count,
            )
        try:
            narratives = NarrativeSectionsOutput.model_validate_json(raw_text)
        except Exception as exc:
            _log_summary("error", used_model_entry["id"])
            raise LLMServiceError(
                "Could not parse structured JSON output from Gemini.",
                status_code=502,
                total_calls=call_count,
            ) from exc
    elif isinstance(parsed, NarrativeSectionsOutput):
        narratives = parsed
    else:
        narratives = NarrativeSectionsOutput.model_validate(parsed)

    used_role = used_model_entry["role"]
    used_fallback_switch = used_role != effective_choice
    _log_summary("ok", used_model_entry["id"])

    result = GenerateResponse(
        hygiene=_normalize_optional(payload.hygiene, narratives.hygiene),
        toileting=_normalize_optional(payload.toileting, narratives.toileting),
        eating_nutrition=_normalize_optional(payload.eating_nutrition, narratives.eating_nutrition),
        sleeping=_normalize_optional(payload.sleeping, narratives.sleeping),
        fine_gross_motor=_normalize_optional(payload.fine_gross_motor, narratives.fine_gross_motor),
        movement=_normalize_optional(payload.movement, narratives.movement),
        communication=_normalize_optional(payload.communication, narratives.communication),
        problem_solving=_normalize_optional(payload.problem_solving, narratives.problem_solving),
        personal_social=_normalize_optional(payload.personal_social, narratives.personal_social),
        behaviors=_normalize_optional(payload.behaviors, narratives.behaviors),
        strengths_achievements=_normalize_optional(
            payload.strengths_achievements, narratives.strengths_achievements
        ),
        concerns=_normalize_concerns(payload.concerns, narratives.concerns),
        school_daycare=_normalize_optional(payload.school_daycare, narratives.school_daycare),
        community_involvement=_normalize_optional(
            payload.community_involvement, narratives.community_involvement
        ),
        indigenous_cultural=_normalize_optional(
            payload.indigenous_cultural, narratives.indigenous_cultural
        ),
        style_id=selected_style["id"],
        style_label=selected_style["label"],
        capped_fields=capped_fields,
        model_used_role=used_role,
        model_used_label=used_model_entry["label"],
        used_fallback_switch=used_fallback_switch,
        thinking_level_used=used_thinking_level,
    )
    if return_call_count:
        return result, call_count
    return result

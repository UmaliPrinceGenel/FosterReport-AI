"""Offline unit tests for user-selectable OutputLength controls and hard anti-hallucination caps."""

from __future__ import annotations

import unittest
from unittest.mock import MagicMock, patch

from google.genai import errors
from pydantic import ValidationError

from app.llm_service import LLMServiceError, generate_monthly_narratives
from app.prompts import build_user_prompt, resolve_target_length
from app.schemas import GenerateRequest, NarrativeSectionsOutput

NOTE_30_WORDS = (
    "Brushes teeth after breakfast and dinner with light adult supervision, washes hands "
    "before every meal and snack, cooperates well when putting on shirts and pants, and "
    "enjoys splashing playfully in the evening bath."
)

NOTE_40_WORDS = (
    "Generally calm, affectionate, and curious throughout the day at home and in the "
    "neighborhood park. Occasionally shows brief frustration when a block tower falls or "
    "when transitioning away from water play, but settles steadily within two minutes when "
    "offered gentle verbal reassurance and a clear next choice."
)

NOTE_12_WORDS = (
    "Walks steadily indoors and outdoors on grass, climbs low couch safely with supervision."
)


class TestOutputLengthControls(unittest.TestCase):
    def test_global_short_medium_long_on_30_word_note_uncapped(self) -> None:
        for mode, expected_marker in (
            ("short", "[LENGTH_TARGET: SHORT — 1–2 crisp sentences"),
            ("medium", "[LENGTH_TARGET: MEDIUM — 1 cohesive paragraph, 5–7 sentences (~100–155 words)"),
            ("long", "[LENGTH_TARGET: LONG — 2 well-developed paragraphs, 8–12 sentences (~190–280 words)"),
        ):
            payload = GenerateRequest(
                child_age_stage="3 years / preschooler",
                pronouns="he/him",
                hygiene=NOTE_30_WORDS,
                default_length=mode,
            )
            prompt, _, capped = build_user_prompt(payload)
            self.assertIn(expected_marker, prompt)
            self.assertEqual(capped, [])

    def test_section_override_beats_global_default(self) -> None:
        payload = GenerateRequest(
            child_age_stage="4 years / preschooler",
            pronouns="they/them",
            hygiene=NOTE_30_WORDS,
            behaviors=NOTE_40_WORDS,
            default_length="short",
            section_lengths={"behaviors": "long"},
        )
        prompt, _, capped = build_user_prompt(payload)
        self.assertIn("[LENGTH_TARGET: SHORT", prompt)
        self.assertIn("[LENGTH_TARGET: LONG — 2 well-developed paragraphs", prompt)
        self.assertEqual(capped, [])

    def test_micro_note_with_long_hard_capped_and_strict_grounding(self) -> None:
        directive, was_capped = resolve_target_length(
            "eating_nutrition",
            "drinks milk",
            default_length="long",
            section_lengths={},
        )
        self.assertTrue(was_capped)
        self.assertIn("2–3 sentences max (~35–60 words)", directive)
        self.assertIn("STRICT GROUNDING", directive)
        self.assertNotIn("140–220", directive)
        self.assertNotIn("190–280", directive)
        self.assertNotIn("2 well-developed paragraphs", directive)
        self.assertNotIn("developmental framing", directive)

        payload = GenerateRequest(
            child_age_stage="17 months / toddler",
            pronouns="they/them",
            eating_nutrition="drinks milk",
            default_length="short",
            section_lengths={"eating_nutrition": "long"},
        )
        prompt, _, capped = build_user_prompt(payload)
        self.assertIn("STRICT GROUNDING", prompt)
        self.assertEqual(capped, ["eating_nutrition"])

    def test_short_note_12_words_with_long_capped_to_one_paragraph(self) -> None:
        payload = GenerateRequest(
            child_age_stage="17 months / toddler",
            pronouns="they/them",
            movement=NOTE_12_WORDS,
            default_length="long",
        )
        prompt, _, capped = build_user_prompt(payload)
        self.assertIn("1 paragraph, 4–5 sentences max (~75–110 words)", prompt)
        self.assertIn("STRICT GROUNDING", prompt)
        self.assertNotIn("2 well-developed paragraphs", prompt)
        self.assertEqual(capped, ["movement"])

    def test_empty_fields_and_blank_concerns_stay_deterministic_and_uncapped(self) -> None:
        empty_output = {
            k: "Should be stripped" if k != "concerns" else "Should be NONE"
            for k in NarrativeSectionsOutput.model_fields
        }
        mock_response = MagicMock()
        mock_response.parsed = NarrativeSectionsOutput(**empty_output)

        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response

        payload = GenerateRequest(
            child_age_stage="17 months / toddler",
            pronouns="they/them",
            hygiene="",
            concerns="   ",
            eating_nutrition="drinks milk",
            default_length="long",
        )

        with patch.dict("os.environ", {"GEMINI_API_KEY": "test-fake-key"}):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                result = generate_monthly_narratives(payload)

        self.assertEqual(result.hygiene, "")
        self.assertEqual(result.concerns, "NONE")
        self.assertEqual(result.capped_fields, ["eating_nutrition"])

    def test_invalid_default_length_fails_validation(self) -> None:
        with self.assertRaises(ValidationError):
            GenerateRequest(
                child_age_stage="4 years / preschooler",
                default_length="huge",  # type: ignore[arg-type]
            )

    def test_unknown_section_length_key_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            GenerateRequest(
                child_age_stage="4 years / preschooler",
                section_lengths={"unknown_pii_key": "long"},
            )

    def test_pii_extra_fields_remain_forbidden(self) -> None:
        with self.assertRaises(ValidationError):
            GenerateRequest(
                child_age_stage="4 years / preschooler",
                child_name="Real Child Name",  # type: ignore[call-arg]
            )


class TestGeminiRetryResilience(unittest.TestCase):
    def _make_api_error(self, code: int, message: str) -> errors.APIError:
        exc = errors.APIError.__new__(errors.APIError)
        Exception.__init__(exc, message)
        exc.code = code
        exc.message = message
        return exc

    def _make_success_response(self) -> MagicMock:
        output = {k: "Sample generated text." for k in NarrativeSectionsOutput.model_fields}
        output["concerns"] = "NONE"
        resp = MagicMock()
        resp.parsed = NarrativeSectionsOutput(**output)
        return resp

    def test_transient_503_then_success_retries_and_returns_report(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            self._make_api_error(503, "Service unavailable due to high demand"),
            self._make_success_response(),
        ]
        payload = GenerateRequest(child_age_stage="3 years / preschooler", hygiene="brushes teeth")

        with patch.dict("os.environ", {"GEMINI_API_KEY": "test-fake-key", "GEMINI_FALLBACK_MODEL": ""}):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep") as mock_sleep:
                    result = generate_monthly_narratives(payload)

        self.assertEqual(mock_client.models.generate_content.call_count, 2)
        mock_sleep.assert_called_once()
        self.assertEqual(result.hygiene, "Sample generated text.")

    def test_503_exhausts_all_three_attempts_with_clean_error(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            self._make_api_error(503, "Unavailable"),
            self._make_api_error(503, "Unavailable"),
            self._make_api_error(503, "Unavailable"),
        ]
        payload = GenerateRequest(child_age_stage="3 years / preschooler", hygiene="brushes teeth")

        with patch.dict("os.environ", {"GEMINI_API_KEY": "test-fake-key", "GEMINI_FALLBACK_MODEL": ""}):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep") as mock_sleep:
                    with self.assertRaises(LLMServiceError) as ctx:
                        generate_monthly_narratives(payload)

        self.assertEqual(mock_client.models.generate_content.call_count, 3)
        self.assertEqual(mock_sleep.call_count, 2)
        self.assertEqual(ctx.exception.status_code, 503)
        self.assertIn("high demand", ctx.exception.message.lower())

    def test_permanent_401_fails_immediately_without_retries(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            self._make_api_error(401, "API key invalid"),
        ]
        payload = GenerateRequest(child_age_stage="3 years / preschooler", hygiene="brushes teeth")

        with patch.dict("os.environ", {"GEMINI_API_KEY": "test-fake-key", "GEMINI_FALLBACK_MODEL": ""}):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep") as mock_sleep:
                    with self.assertRaises(LLMServiceError) as ctx:
                        generate_monthly_narratives(payload)

        self.assertEqual(mock_client.models.generate_content.call_count, 1)
        mock_sleep.assert_not_called()
        self.assertEqual(ctx.exception.status_code, 401)

    def test_fallback_model_triggers_only_after_primary_503_retries(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            self._make_api_error(503, "Unavailable"),
            self._make_api_error(503, "Unavailable"),
            self._make_api_error(503, "Unavailable"),
            self._make_success_response(),
        ]
        payload = GenerateRequest(child_age_stage="3 years / preschooler", hygiene="brushes teeth")

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-2.5-flash",
                "GEMINI_FALLBACK_MODEL": "gemini-2.0-flash",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep"):
                    result = generate_monthly_narratives(payload)

        self.assertEqual(mock_client.models.generate_content.call_count, 4)
        last_model_used = mock_client.models.generate_content.call_args_list[-1].kwargs["model"]
        self.assertEqual(last_model_used, "gemini-2.0-flash")
        self.assertEqual(result.hygiene, "Sample generated text.")


if __name__ == "__main__":
    unittest.main()

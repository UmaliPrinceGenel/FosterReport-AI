"""Offline unit tests for configurable primary/fallback Gemini model switching."""

from __future__ import annotations

import unittest
from unittest.mock import MagicMock, patch

from google.genai import errors, types
from pydantic import ValidationError

from app.llm_service import (
    LLMServiceError,
    format_model_label,
    generate_monthly_narratives,
    get_configured_models,
    resolve_thinking_level,
)
from app.main import list_models
from app.schemas import GenerateRequest, NarrativeSectionsOutput


def _make_api_error(code: int, message: str) -> errors.APIError:
    exc = errors.APIError.__new__(errors.APIError)
    Exception.__init__(exc, message)
    exc.code = code
    exc.message = message
    return exc


def _make_success_response() -> MagicMock:
    output = {k: "Sample generated text." for k in NarrativeSectionsOutput.model_fields}
    output["concerns"] = "NONE"
    resp = MagicMock()
    resp.parsed = NarrativeSectionsOutput(**output)
    return resp


class TestModelCatalogAndSwitching(unittest.TestCase):
    def test_format_model_label(self) -> None:
        self.assertEqual(format_model_label("gemini-3.5-flash-lite"), "Gemini 3.5 Flash Lite")
        self.assertEqual(format_model_label("gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite"), "Gemini 3.5 Flash-Lite")
        self.assertEqual(format_model_label("gemini-helium", "Custom Label"), "Custom Label")

    def test_get_models_with_and_without_fallback_never_leaks_api_key(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "super-secret-value-never-leak",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_MODEL_LABEL": "Gemini Helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
                "GEMINI_THINKING_LEVEL": "medium",
            },
            clear=False,
        ):
            data = list_models()

        self.assertTrue(data["has_fallback"])
        self.assertEqual(data["default_role"], "primary")
        self.assertEqual(data["default_thinking_level"], "medium")
        self.assertEqual(len(data["models"]), 2)
        self.assertEqual(data["models"][0]["id"], "gemini-helium")
        self.assertEqual(data["models"][1]["id"], "gemini-3.5-flash-lite")
        self.assertEqual(data["models"][1]["label"], "Gemini 3.5 Flash-Lite")
        self.assertNotIn("super-secret-value-never-leak", str(data))

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "super-secret-value-never-leak",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "",
                "GEMINI_THINKING_LEVEL": "invalid-value",
            },
            clear=False,
        ):
            solo = get_configured_models()

        self.assertFalse(solo["has_fallback"])
        self.assertEqual(len(solo["models"]), 1)
        self.assertEqual(solo["default_thinking_level"], "low")

    def test_primary_503_auto_switches_to_fallback_preserving_thinking_level(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
            _make_success_response(),
        ]
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=True,
            thinking_level="high",
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_MODEL_LABEL": "Gemini Helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client) as mock_ctor:
                with patch("app.llm_service.time.sleep"):
                    result = generate_monthly_narratives(payload)

        http_opts = mock_ctor.call_args.kwargs["http_options"]
        self.assertEqual(http_opts.timeout, 110_000)
        self.assertEqual(http_opts.retry_options.attempts, 1)

        self.assertEqual(mock_client.models.generate_content.call_count, 3)
        for call in mock_client.models.generate_content.call_args_list:
            cfg = call.kwargs["config"]
            self.assertEqual(cfg.thinking_config.thinking_level, types.ThinkingLevel.HIGH)
        self.assertEqual(mock_client.models.generate_content.call_args_list[-1].kwargs["model"], "gemini-3.5-flash-lite")
        self.assertEqual(result.model_used_role, "fallback")
        self.assertEqual(result.model_used_label, "Gemini 3.5 Flash-Lite")
        self.assertTrue(result.used_fallback_switch)
        self.assertEqual(result.thinking_level_used, "high")

    def test_model_choice_fallback_starts_directly_on_fallback(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = _make_success_response()
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="fallback",
            auto_fallback=True,
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                result = generate_monthly_narratives(payload)

        used_model_id = mock_client.models.generate_content.call_args.kwargs["model"]
        self.assertEqual(used_model_id, "gemini-3.5-flash-lite")
        self.assertEqual(result.model_used_role, "fallback")
        self.assertFalse(result.used_fallback_switch)
        self.assertEqual(result.thinking_level_used, "low")

    def test_auto_fallback_false_stays_on_primary_and_raises_503(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
        ]
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=False,
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep"):
                    with self.assertRaises(LLMServiceError) as ctx:
                        generate_monthly_narratives(payload)

        self.assertEqual(ctx.exception.status_code, 503)
        models_called = [
            c.kwargs["model"] for c in mock_client.models.generate_content.call_args_list
        ]
        self.assertEqual(models_called, ["gemini-helium", "gemini-helium", "gemini-helium"])

    def test_invalid_model_choice_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            GenerateRequest(
                child_age_stage="3 years / preschooler",
                model_choice="gemini-evil-custom",  # type: ignore[arg-type]
            )

    def test_invalid_thinking_levels_rejected_by_schema(self) -> None:
        for bad_level in ("minimal", "xhigh", "turbo"):
            with self.assertRaises(ValidationError):
                GenerateRequest(
                    child_age_stage="3 years / preschooler",
                    thinking_level=bad_level,  # type: ignore[arg-type]
                )

    def test_thinking_level_enum_mapping_and_omitted_disallowed_params(self) -> None:
        expected_map = {
            "low": (types.ThinkingLevel.LOW, 60_000),
            "medium": (types.ThinkingLevel.MEDIUM, 60_000),
            "high": (types.ThinkingLevel.HIGH, 110_000),
        }
        for level, (expected_enum, expected_timeout) in expected_map.items():
            mock_client = MagicMock()
            mock_client.models.generate_content.return_value = _make_success_response()
            payload = GenerateRequest(
                child_age_stage="3 years / preschooler",
                hygiene="brushes teeth",
                thinking_level=level,  # type: ignore[arg-type]
            )

            with patch.dict(
                "os.environ",
                {
                    "GEMINI_API_KEY": "test-fake-key",
                    "GEMINI_MODEL": "gemini-helium",
                    "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                },
            ):
                with patch("app.llm_service.genai.Client", return_value=mock_client) as mock_ctor:
                    result = generate_monthly_narratives(payload)

            http_opts = mock_ctor.call_args.kwargs["http_options"]
            self.assertEqual(http_opts.timeout, expected_timeout)
            self.assertEqual(http_opts.retry_options.attempts, 1)

            sent_cfg = mock_client.models.generate_content.call_args.kwargs["config"]
            self.assertEqual(sent_cfg.thinking_config.thinking_level, expected_enum)
            self.assertIsNone(sent_cfg.thinking_config.thinking_budget)
            self.assertIsNone(sent_cfg.frequency_penalty)
            self.assertIsNone(sent_cfg.presence_penalty)
            self.assertIsNone(sent_cfg.temperature)
            self.assertIsNone(sent_cfg.top_p)
            self.assertIsNone(sent_cfg.top_k)
            self.assertIsNone(sent_cfg.cached_content)
            self.assertEqual(result.thinking_level_used, level)

    def test_omitted_thinking_level_uses_env_and_defaults_to_low(self) -> None:
        with patch.dict("os.environ", {"GEMINI_THINKING_LEVEL": "medium"}, clear=False):
            self.assertEqual(resolve_thinking_level(None), "medium")
        with patch.dict("os.environ", {"GEMINI_THINKING_LEVEL": "minimal"}, clear=False):
            self.assertEqual(resolve_thinking_level(None), "low")
        with patch.dict("os.environ", {}, clear=False):
            os_env_clean = {k: v for k, v in __import__("os").environ.items() if k != "GEMINI_THINKING_LEVEL"}
            with patch.dict("os.environ", os_env_clean, clear=True):
                self.assertEqual(resolve_thinking_level(None), "low")

        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = _make_success_response()
        payload = GenerateRequest(child_age_stage="3 years / preschooler", hygiene="brushes teeth")

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL": "",
                "GEMINI_THINKING_LEVEL": "minimal",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client) as mock_ctor:
                result = generate_monthly_narratives(payload)

        http_opts = mock_ctor.call_args.kwargs["http_options"]
        self.assertEqual(http_opts.timeout, 60_000)
        self.assertEqual(http_opts.retry_options.attempts, 1)

        sent_cfg = mock_client.models.generate_content.call_args.kwargs["config"]
        self.assertEqual(sent_cfg.thinking_config.thinking_level, types.ThinkingLevel.LOW)
        self.assertEqual(result.thinking_level_used, "low")

    def test_timeout_triggers_auto_fallback_and_never_hangs(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            TimeoutError("Request timed out"),
            TimeoutError("Request timed out"),
            _make_success_response(),
        ]
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=True,
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep"):
                    result = generate_monthly_narratives(payload)

        self.assertEqual(result.model_used_role, "fallback")
        self.assertTrue(result.used_fallback_switch)
        self.assertEqual(result.thinking_level_used, "medium")

    def test_auto_fallback_low_bumps_to_medium_on_flash_lite_only(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
            _make_success_response(),
        ]
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=True,
            thinking_level="low",
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_MODEL_LABEL": "Gemini Helium",
                "GEMINI_FALLBACK_MODEL": "models/gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep"):
                    result = generate_monthly_narratives(payload)

        calls = mock_client.models.generate_content.call_args_list
        self.assertEqual(len(calls), 3)
        self.assertEqual(calls[0].kwargs["config"].thinking_config.thinking_level, types.ThinkingLevel.LOW)
        self.assertEqual(calls[1].kwargs["config"].thinking_config.thinking_level, types.ThinkingLevel.LOW)
        fallback_cfg = calls[2].kwargs["config"]
        self.assertEqual(fallback_cfg.thinking_config.thinking_level, types.ThinkingLevel.MEDIUM)
        self.assertIsNone(fallback_cfg.thinking_config.thinking_budget)
        self.assertIsNone(fallback_cfg.frequency_penalty)
        self.assertIsNone(fallback_cfg.presence_penalty)
        self.assertEqual(result.model_used_role, "fallback")
        self.assertTrue(result.used_fallback_switch)
        self.assertEqual(result.thinking_level_used, "medium")

    def test_auto_fallback_preserves_medium_and_high_on_flash_lite(self) -> None:
        for level, expected_enum in (
            ("medium", types.ThinkingLevel.MEDIUM),
            ("high", types.ThinkingLevel.HIGH),
        ):
            mock_client = MagicMock()
            mock_client.models.generate_content.side_effect = [
                _make_api_error(503, "Unavailable"),
                _make_api_error(503, "Unavailable"),
                _make_success_response(),
            ]
            payload = GenerateRequest(
                child_age_stage="3 years / preschooler",
                hygiene="brushes teeth",
                model_choice="primary",
                auto_fallback=True,
                thinking_level=level,  # type: ignore[arg-type]
            )

            with patch.dict(
                "os.environ",
                {
                    "GEMINI_API_KEY": "test-fake-key",
                    "GEMINI_MODEL": "gemini-helium",
                    "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                    "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
                },
            ):
                with patch("app.llm_service.genai.Client", return_value=mock_client):
                    with patch("app.llm_service.time.sleep"):
                        result = generate_monthly_narratives(payload)

            fallback_cfg = mock_client.models.generate_content.call_args_list[-1].kwargs["config"]
            self.assertEqual(fallback_cfg.thinking_config.thinking_level, expected_enum)
            self.assertEqual(result.thinking_level_used, level)

    def test_reverse_fallback_from_flash_lite_to_helium_keeps_low(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
            _make_success_response(),
        ]
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="fallback",
            auto_fallback=True,
            thinking_level="low",
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_MODEL_LABEL": "Gemini Helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep"):
                    result = generate_monthly_narratives(payload)

        calls = mock_client.models.generate_content.call_args_list
        self.assertEqual(calls[0].kwargs["model"], "gemini-3.5-flash-lite")
        self.assertEqual(calls[2].kwargs["model"], "gemini-helium")
        self.assertEqual(calls[2].kwargs["config"].thinking_config.thinking_level, types.ThinkingLevel.LOW)
        self.assertEqual(result.model_used_role, "primary")
        self.assertTrue(result.used_fallback_switch)
        self.assertEqual(result.thinking_level_used, "low")

    def test_all_timeouts_return_http_504(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            TimeoutError("timed out"),
            TimeoutError("timed out"),
            TimeoutError("timed out"),
        ]
        payload = GenerateRequest(child_age_stage="3 years / preschooler", hygiene="brushes teeth")

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with patch("app.llm_service.time.sleep"):
                    with self.assertRaises(LLMServiceError) as ctx:
                        generate_monthly_narratives(payload)

        self.assertEqual(ctx.exception.status_code, 504)
        self.assertIn("timed out", ctx.exception.message.lower())

    def test_high_timeout_switches_immediately_to_fallback_without_extra_primary_retry(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = [
            TimeoutError("Request timed out"),
            _make_success_response(),
        ]
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            default_length="long",
            model_choice="primary",
            auto_fallback=True,
            thinking_level="high",
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_MODEL_LABEL": "Gemini Helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
                "GEMINI_FALLBACK_MODEL_LABEL": "Gemini 3.5 Flash-Lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client) as mock_ctor:
                with patch("app.llm_service.time.sleep") as mock_sleep:
                    with self.assertLogs("fosterreport", level="INFO") as log_ctx:
                        result = generate_monthly_narratives(payload)

        http_opts = mock_ctor.call_args.kwargs["http_options"]
        self.assertEqual(http_opts.timeout, 110_000)
        self.assertEqual(http_opts.retry_options.attempts, 1)
        self.assertEqual(mock_client.models.generate_content.call_count, 2)
        mock_sleep.assert_not_called()
        models_called = [
            c.kwargs["model"] for c in mock_client.models.generate_content.call_args_list
        ]
        self.assertEqual(models_called, ["gemini-helium", "gemini-3.5-flash-lite"])
        self.assertEqual(result.model_used_role, "fallback")
        self.assertTrue(result.used_fallback_switch)
        self.assertEqual(result.thinking_level_used, "high")

        joined_logs = "\n".join(log_ctx.output)
        for token in (
            "role=",
            "model_id=",
            "thinking_level=high",
            "output_length=long",
            "attempt=1",
            "batched=False",
            "status_code=504",
            "status_code=200",
            "elapsed_ms=",
        ):
            self.assertIn(token, joined_logs)
        self.assertNotIn("brushes teeth", joined_logs)
        self.assertNotIn("test-fake-key", joined_logs)


if __name__ == "__main__":
    unittest.main()

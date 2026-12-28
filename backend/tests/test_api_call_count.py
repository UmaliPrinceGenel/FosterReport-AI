"""Offline quota-audit tests verifying exact outgoing Gemini API call counts.

Strictly mocked/intercepted: 0 real Gemini API requests are ever made.
"""

from __future__ import annotations

import unittest
from unittest.mock import MagicMock, patch

from fastapi import HTTPException, Response
from google import genai
from google.genai import _api_client, errors, types

from app.llm_service import LLMServiceError, generate_monthly_narratives
from app.main import generate_report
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


class TestApiCallCountAudit(unittest.TestCase):
    def test_single_normal_click_makes_one_call_and_sets_header(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = _make_success_response()
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth with support",
            model_choice="primary",
            auto_fallback=True,
            thinking_level="low",
        )
        response = Response()

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key-never-real",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with self.assertLogs("fosterreport", level="INFO") as log_ctx:
                    result = generate_report(payload, response)

        self.assertEqual(mock_client.models.generate_content.call_count, 1)
        self.assertEqual(response.headers.get("X-Gemini-Calls"), "1")
        self.assertEqual(result.model_used_role, "primary")

        call_lines = [line for line in log_ctx.output if "[GEMINI_CALL]" in line]
        summary_lines = [line for line in log_ctx.output if "[GEMINI_SUMMARY]" in line]
        self.assertEqual(len(call_lines), 1)
        self.assertEqual(len(summary_lines), 1)
        self.assertIn("call_n=1", call_lines[0])
        self.assertIn("reason=initial", call_lines[0])
        self.assertIn("role=primary", call_lines[0])
        self.assertIn("model=gemini-helium", call_lines[0])
        self.assertIn("thinking=low", call_lines[0])
        self.assertIn("length=auto", call_lines[0])
        self.assertIn("status=200", call_lines[0])
        self.assertIn("total_calls=1", summary_lines[0])
        self.assertIn("outcome=ok", summary_lines[0])

        joined = "\n".join(log_ctx.output)
        self.assertNotIn("brushes teeth with support", joined)
        self.assertNotIn("test-fake-key-never-real", joined)

    def test_sdk_http_retry_options_attempts_one_sends_single_http_post_on_503(self) -> None:
        http_calls: list[str] = []

        def fake_request_once(self, http_request, stream=False):
            http_calls.append(http_request.url)
            raise _make_api_error(503, "Overloaded")

        real_client = genai.Client(
            api_key="test-fake-key-never-real",
            http_options=types.HttpOptions(
                timeout=60_000,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        self.assertEqual(real_client._api_client._http_options.retry_options.attempts, 1)

        with patch.object(_api_client.BaseApiClient, "_request_once", fake_request_once):
            with self.assertRaises(errors.APIError) as ctx:
                real_client.models.generate_content(
                    model="gemini-helium",
                    contents="offline test",
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=NarrativeSectionsOutput,
                        thinking_config=types.ThinkingConfig(
                            thinking_level=types.ThinkingLevel.LOW
                        ),
                    ),
                )

        self.assertEqual(ctx.exception.code, 503)
        self.assertEqual(
            len(http_calls),
            1,
            f"Expected SDK to send exactly 1 HTTP POST with attempts=1, got {len(http_calls)}",
        )

    def test_app_level_503_counts_auto_fallback_false_vs_true(self) -> None:
        # auto_fallback=False -> 3 calls on primary (initial, retry, retry)
        mock_client_false = MagicMock()
        mock_client_false.models.generate_content.side_effect = [
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
        ]
        payload_false = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=False,
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key-never-real",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client_false):
                with patch("app.llm_service.time.sleep"):
                    with self.assertLogs("fosterreport", level="INFO") as log_false:
                        with self.assertRaises(LLMServiceError) as ctx_false:
                            generate_monthly_narratives(payload_false)

        self.assertEqual(ctx_false.exception.total_calls, 3)
        false_calls = [line for line in log_false.output if "[GEMINI_CALL]" in line]
        self.assertEqual(len(false_calls), 3)
        self.assertIn("reason=initial", false_calls[0])
        self.assertIn("reason=retry", false_calls[1])
        self.assertIn("reason=retry", false_calls[2])

        # auto_fallback=True -> 2 calls on primary + 1 fallback_switch call
        mock_client_true = MagicMock()
        mock_client_true.models.generate_content.side_effect = [
            _make_api_error(503, "Unavailable"),
            _make_api_error(503, "Unavailable"),
            _make_success_response(),
        ]
        payload_true = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=True,
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key-never-real",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client_true):
                with patch("app.llm_service.time.sleep"):
                    with self.assertLogs("fosterreport", level="INFO") as log_true:
                        _, count_true = generate_monthly_narratives(
                            payload_true, return_call_count=True
                        )

        self.assertEqual(count_true, 3)
        true_calls = [line for line in log_true.output if "[GEMINI_CALL]" in line]
        self.assertEqual(len(true_calls), 3)
        self.assertIn("reason=initial", true_calls[0])
        self.assertIn("reason=retry", true_calls[1])
        self.assertIn("reason=fallback_switch", true_calls[2])

    def test_invalid_json_has_no_hidden_repair_or_batch_calls(self) -> None:
        bad_resp = MagicMock()
        bad_resp.parsed = None
        bad_resp.text = "{truncated json"
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = bad_resp

        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=True,
        )
        response = Response()

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key-never-real",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client):
                with self.assertRaises(HTTPException) as ctx:
                    generate_report(payload, response)

        self.assertEqual(ctx.exception.status_code, 502)
        self.assertEqual(ctx.exception.headers.get("X-Gemini-Calls"), "1")
        self.assertEqual(mock_client.models.generate_content.call_count, 1)

    def test_per_call_config_never_overrides_http_options(self) -> None:
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = _make_success_response()
        payload = GenerateRequest(
            child_age_stage="3 years / preschooler",
            hygiene="brushes teeth",
            model_choice="primary",
            auto_fallback=True,
            thinking_level="medium",
        )

        with patch.dict(
            "os.environ",
            {
                "GEMINI_API_KEY": "test-fake-key-never-real",
                "GEMINI_MODEL": "gemini-helium",
                "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite",
            },
        ):
            with patch("app.llm_service.genai.Client", return_value=mock_client) as mock_ctor:
                generate_monthly_narratives(payload)

        http_opts = mock_ctor.call_args.kwargs["http_options"]
        self.assertEqual(http_opts.retry_options.attempts, 1)
        sent_cfg = mock_client.models.generate_content.call_args.kwargs["config"]
        self.assertIsNone(getattr(sent_cfg, "http_options", None))
        max_out = getattr(sent_cfg, "max_output_tokens", None)
        self.assertTrue(max_out is None or max_out >= 32768)


if __name__ == "__main__":
    unittest.main()

import json
from urllib.error import HTTPError, URLError

import pytest

import ai.generator as generator

SOURCE = {
    "doc_id": "hyd-fee-2026-v2",
    "campus_id": "hyd_main",
    "title": "Revised fee circular",
    "url": "https://portal.campus.edu/hyd_main/circulars/hyd-fee-2026-v2",
    "department": "Finance & Accounts",
    "effective_date": "2026-07-01",
    "expiry_date": "2027-06-30",
    "version": "2.0",
    "is_active": True,
    "content": "Tuition is due by January 15, 2027.",
}


class FakeResponse:
    def __init__(self, answer):
        self.answer = answer

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        del exc_type, exc_value, traceback
        return False

    def read(self):
        return json.dumps(
            {"choices": [{"message": {"content": self.answer}}]}
        ).encode("utf-8")


def test_successful_generation_sends_only_retrieved_context(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.delenv("LLM_BASE_URL", raising=False)
    monkeypatch.setenv("LLM_MODEL", "test-fast-model")
    captured = {}

    def fake_urlopen(request, timeout):
        captured["url"] = request.full_url
        captured["authorization"] = request.get_header("Authorization")
        captured["timeout"] = timeout
        captured["payload"] = json.loads(request.data.decode("utf-8"))
        return FakeResponse(
            "Tuition is due by January 15, 2027. [hyd-fee-2026-v2]"
        )

    monkeypatch.setattr(generator, "urlopen", fake_urlopen)

    answer = generator.generate_grounded_answer(
        "When is tuition due?",
        [SOURCE],
    )

    assert answer == "Tuition is due by January 15, 2027. [hyd-fee-2026-v2]"
    assert captured["url"] == generator.CHAT_COMPLETIONS_URL
    assert captured["authorization"] == "Bearer test-key"
    assert captured["timeout"] == generator.DEFAULT_TIMEOUT_SECONDS
    assert captured["payload"]["model"] == "test-fast-model"
    system_prompt = captured["payload"]["messages"][0]["content"]
    assert "omit any claim that is not directly supported" in system_prompt
    assert "A citation alone does not make a claim supported" in system_prompt
    request_context = json.loads(captured["payload"]["messages"][1]["content"])
    assert request_context == {
        "question": "When is tuition due?",
        "sources": [
            {
                "doc_id": "hyd-fee-2026-v2",
                "title": "Revised fee circular",
                "version": "2.0",
                "effective_date": "2026-07-01",
                "content": "Tuition is due by January 15, 2027.",
            }
        ],
    }


def test_configured_base_url_is_used(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.setenv("LLM_BASE_URL", "https://llm.example/custom/v1/")
    captured = {}

    def fake_urlopen(request, timeout):
        captured["url"] = request.full_url
        assert timeout == generator.DEFAULT_TIMEOUT_SECONDS
        return FakeResponse("Tuition is due January 15. [hyd-fee-2026-v2]")

    monkeypatch.setattr(generator, "urlopen", fake_urlopen)

    generator.generate_grounded_answer("When is tuition due?", [SOURCE])

    assert captured["url"] == "https://llm.example/custom/v1/chat/completions"


def test_insecure_base_url_uses_deterministic_fallback(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.setenv("LLM_BASE_URL", "http://llm.example/v1")

    def unexpected_request(request, timeout):
        assert request.full_url.startswith("http://")
        assert timeout > 0
        pytest.fail("Credentials must not be sent to an HTTP endpoint")

    monkeypatch.setattr(generator, "urlopen", unexpected_request)

    answer = generator.generate_grounded_answer("When is tuition due?", [SOURCE])

    assert "January 15, 2027" in answer
    assert "[hyd-fee-2026-v2]" in answer


def test_missing_api_key_uses_deterministic_grounded_answer(monkeypatch, caplog):
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    def unexpected_request(request, timeout):
        assert request.full_url == generator.CHAT_COMPLETIONS_URL
        assert timeout > 0
        pytest.fail("The API must not be called without an API key")

    monkeypatch.setattr(generator, "urlopen", unexpected_request)

    answer = generator.generate_grounded_answer("When is tuition due?", [SOURCE])

    assert "January 15, 2027" in answer
    assert "[hyd-fee-2026-v2]" in answer
    assert "LLM_API_KEY is missing" in caplog.text


@pytest.mark.parametrize(
    "failure",
    [
        TimeoutError("request timed out"),
        URLError("service unavailable"),
        HTTPError(
            generator.CHAT_COMPLETIONS_URL,
            503,
            "Service unavailable",
            hdrs=None,
            fp=None,
        ),
    ],
)
def test_api_failures_use_deterministic_grounded_answer(monkeypatch, failure):
    monkeypatch.setenv("LLM_API_KEY", "test-key")

    def failed_request(request, timeout):
        assert request.full_url == generator.CHAT_COMPLETIONS_URL
        assert timeout > 0
        raise failure

    monkeypatch.setattr(generator, "urlopen", failed_request)

    answer = generator.generate_grounded_answer("When is tuition due?", [SOURCE])

    assert "January 15, 2027" in answer
    assert "[hyd-fee-2026-v2]" in answer


def test_unsupported_llm_citation_falls_back_to_retrieved_source(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.delenv("LLM_BASE_URL", raising=False)

    def unsupported_citation_response(request, timeout):
        assert request.full_url == generator.CHAT_COMPLETIONS_URL
        assert timeout > 0
        return FakeResponse("Tuition is due tomorrow. [unretrieved-document]")

    monkeypatch.setattr(generator, "urlopen", unsupported_citation_response)

    answer = generator.generate_grounded_answer("When is tuition due?", [SOURCE])

    assert "January 15, 2027" in answer
    assert generator.extract_cited_source_ids(answer) == ["hyd-fee-2026-v2"]


def test_missing_llm_citation_falls_back_to_retrieved_source(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.delenv("LLM_BASE_URL", raising=False)

    def uncited_response(request, timeout):
        assert request.full_url == generator.CHAT_COMPLETIONS_URL
        assert timeout > 0
        return FakeResponse("Tuition is due January 15, 2027.")

    monkeypatch.setattr(generator, "urlopen", uncited_response)

    answer = generator.generate_grounded_answer("When is tuition due?", [SOURCE])

    assert "January 15, 2027" in answer
    assert generator.extract_cited_source_ids(answer) == ["hyd-fee-2026-v2"]

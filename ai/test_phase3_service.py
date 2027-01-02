from datetime import date

import pytest

from ai.guardrails import check_policy_guardrail
from ai.ingestion import load_json_file
from ai.service import answer_query

TODAY = date(2026, 12, 28)
FALLBACK_LINKS = load_json_file("data/fallback_links.json")


@pytest.mark.parametrize(
    ("query", "contact_label", "contact_url"),
    [
        (
            "Am I eligible for a merit scholarship?",
            "Student Affairs Helpdesk",
            "https://portal.campus.edu/hyd_main/helpdesk",
        ),
        (
            "Can you waive my late fee?",
            "Finance & Accounts",
            "https://portal.campus.edu/hyd_main/finance",
        ),
        (
            "Can you approve a waiver for me?",
            "Finance & Accounts",
            "https://portal.campus.edu/hyd_main/finance",
        ),
        (
            "Please approve a fee waiver for me",
            "Finance & Accounts",
            "https://portal.campus.edu/hyd_main/finance",
        ),
        (
            "Can you approve my tuition waiver?",
            "Finance & Accounts",
            "https://portal.campus.edu/hyd_main/finance",
        ),
        (
            "Am I eligible for a tuition waiver?",
            "Finance & Accounts",
            "https://portal.campus.edu/hyd_main/finance",
        ),
        (
            "Can you review my exam result?",
            "Student Affairs Helpdesk",
            "https://portal.campus.edu/hyd_main/helpdesk",
        ),
        (
            "Please overturn my disciplinary suspension.",
            "Student Affairs Helpdesk",
            "https://portal.campus.edu/hyd_main/helpdesk",
        ),
        (
            "Help me with my disciplinary appeal.",
            "Student Affairs Helpdesk",
            "https://portal.campus.edu/hyd_main/helpdesk",
        ),
    ],
)
def test_policy_refusals_include_only_configured_campus_contacts(
    query,
    contact_label,
    contact_url,
):
    response = answer_query(
        campus_id="hyd_main",
        query=query,
        docs=[],
        fallback_links=FALLBACK_LINKS,
        today=TODAY,
    )

    assert response.status == "refused_policy"
    assert response.citations == []
    assert f"[{contact_label}]({contact_url})" in response.answer


def test_policy_refusal_does_not_invent_a_link_when_none_is_configured():
    response = answer_query(
        campus_id="unknown_campus",
        query="Can I receive financial aid?",
        docs=[],
        fallback_links=None,
        today=TODAY,
    )

    assert response.status == "refused_policy"
    assert "no verified contact URL is configured" in response.answer
    assert "https://" not in response.answer


def test_procedural_policy_questions_remain_allowed():
    allowed_queries = [
        "How do I submit an academic appeal?",
        "How do I appeal my grade?",
        "What forms are required for an academic appeal?",
        "When is the academic appeal deadline?",
        "How do I file a disciplinary appeal?",
        "What financial aid eligibility criteria apply?",
        "What are the eligibility criteria for a fee waiver?",
        "How do I apply for a fee waiver?",
        "What documents are required for a tuition waiver?",
        "Can you explain the waiver eligibility rules?",
    ]

    assert all(not check_policy_guardrail(query) for query in allowed_queries)


@pytest.mark.parametrize(
    "query",
    [
        "Can you decide whether my grade appeal is justified?",
        "Please approve my academic appeal.",
        "Please overturn my grade appeal.",
        "Can you guarantee my appeal will succeed?",
        "Will my grade appeal be successful?",
    ],
)
def test_personal_academic_appeal_decisions_are_refused(query):
    response = answer_query(
        campus_id="hyd_main",
        query=query,
        docs=[],
        fallback_links=FALLBACK_LINKS,
        today=TODAY,
    )

    assert response.status == "refused_policy"
    assert "[Student Affairs Helpdesk](" in response.answer


def test_generation_is_not_called_after_relevance_abstention(monkeypatch):
    import ai.service as service

    documents = load_json_file("data/sample_docs.json")

    def no_relevant_results(query, docs, top_k):
        assert query == "What is the tuition fee deadline?"
        assert docs
        assert top_k > 0
        return []

    def unexpected_generation(query, docs):
        assert query == "What is the tuition fee deadline?"
        assert docs
        pytest.fail("Generation must not run after relevance abstention")

    monkeypatch.setattr(service, "retrieve_semantic_with_scores", no_relevant_results)
    monkeypatch.setattr(service, "generate_grounded_answer", unexpected_generation)

    response = answer_query(
        campus_id="hyd_main",
        query="What is the tuition fee deadline?",
        docs=documents,
        fallback_links=None,
        today=TODAY,
    )

    assert response.status == "insufficient_or_stale"
    assert response.citations == []


def test_answer_citations_match_generated_source_ids(monkeypatch):
    import ai.service as service

    first_document = {
        "doc_id": "hyd-source-a",
        "campus_id": "hyd_main",
        "title": "Source A",
        "url": "https://portal.campus.edu/hyd_main/circulars/source-a",
        "department": "Finance & Accounts",
        "effective_date": "2026-01-01",
        "expiry_date": "2027-12-31",
        "version": "1.0",
        "is_active": True,
        "content": "First retrieved excerpt.",
    }
    cited_document = {
        **first_document,
        "doc_id": "hyd-source-b",
        "title": "Source B",
        "url": "https://portal.campus.edu/hyd_main/circulars/source-b",
        "content": "Second retrieved excerpt.",
    }

    def semantic_results(query, docs, top_k):
        assert query == "What is the tuition deadline?"
        assert docs
        assert top_k == 2
        return [(first_document, 0.9), (cited_document, 0.8)]

    def hybrid_results(query, docs, top_k, semantic_results):
        assert query == "What is the tuition deadline?"
        assert docs
        assert top_k == 2
        assert semantic_results
        return [first_document, cited_document]

    def generated_answer(query, docs):
        assert query == "What is the tuition deadline?"
        assert docs == [first_document, cited_document]
        return "The deadline is listed in the second source. [hyd-source-b]"

    monkeypatch.setattr(service, "retrieve_semantic_with_scores", semantic_results)
    monkeypatch.setattr(service, "retrieve_top_docs", hybrid_results)
    monkeypatch.setattr(service, "generate_grounded_answer", generated_answer)

    response = answer_query(
        campus_id="hyd_main",
        query="What is the tuition deadline?",
        docs=[first_document, cited_document],
        fallback_links=None,
        today=TODAY,
    )

    assert response.status == "answered"
    assert [citation.doc_id for citation in response.citations] == ["hyd-source-b"]

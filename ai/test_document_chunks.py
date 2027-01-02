from datetime import date

import pytest

from ai.ingestion import chunk_documents, prepare_document_chunks
from ai.retriever import retrieve_top_docs


def test_chunk_documents_preserves_source_metadata_and_overlap():
    document = {
        "doc_id": "hyd-test-v1",
        "campus_id": "hyd_main",
        "title": "Test circular",
        "url": "https://portal.campus.edu/hyd_main/circulars/hyd-test-v1",
        "department": "Student Affairs",
        "effective_date": "2026-01-01",
        "expiry_date": "2027-12-31",
        "version": "1.0",
        "is_active": True,
        "content": "one two three four five six seven eight nine",
    }

    chunks = chunk_documents(
        [document],
        chunk_size=4,
        chunk_overlap=1,
    )

    assert [chunk["content"] for chunk in chunks] == [
        "one two three four",
        "four five six seven",
        "seven eight nine",
    ]
    assert [chunk["chunk_index"] for chunk in chunks] == [0, 1, 2]
    assert [chunk["chunk_id"] for chunk in chunks] == [
        "hyd-test-v1::chunk-0",
        "hyd-test-v1::chunk-1",
        "hyd-test-v1::chunk-2",
    ]
    for chunk in chunks:
        for key, value in document.items():
            if key != "content":
                assert chunk[key] == value


def test_prepare_document_chunks_filters_before_chunking():
    documents = [
        {
            "doc_id": "hyd-policy-v1",
            "campus_id": "hyd_main",
            "effective_date": "2026-01-01",
            "expiry_date": "2027-12-31",
            "version": "1.0",
            "is_active": True,
            "content": "Old version with enough words to create multiple chunks.",
        },
        {
            "doc_id": "hyd-policy-v2",
            "campus_id": "hyd_main",
            "effective_date": "2026-06-01",
            "expiry_date": "2027-12-31",
            "version": "2.0",
            "supersedes": ["hyd-policy-v1"],
            "is_active": True,
            "content": "Current version with enough words to create multiple chunks.",
        },
        {
            "doc_id": "hyd-expired-v1",
            "campus_id": "hyd_main",
            "effective_date": "2025-01-01",
            "expiry_date": "2026-06-30",
            "version": "1.0",
            "is_active": True,
            "content": "Expired content must not reach retrieval.",
        },
        {
            "doc_id": "hyd-disabled-v1",
            "campus_id": "hyd_main",
            "effective_date": "2026-01-01",
            "expiry_date": "2027-12-31",
            "version": "1.0",
            "is_active": False,
            "content": "Disabled content must not reach retrieval.",
        },
        {
            "doc_id": "vizag-policy-v1",
            "campus_id": "vizag_main",
            "effective_date": "2026-01-01",
            "expiry_date": "2027-12-31",
            "version": "1.0",
            "is_active": True,
            "content": "Other campus content must not reach retrieval.",
        },
    ]

    chunks = prepare_document_chunks(
        docs=documents,
        campus_id="hyd_main",
        today=date(2026, 12, 28),
        chunk_size=4,
        chunk_overlap=1,
    )

    assert chunks
    assert {chunk["doc_id"] for chunk in chunks} == {"hyd-policy-v2"}
    assert all(chunk["is_active"] for chunk in chunks)
    assert all(chunk["expiry_date"] == "2027-12-31" for chunk in chunks)


@pytest.mark.parametrize(
    ("chunk_size", "chunk_overlap"),
    [(0, 0), (4, -1), (4, 4)],
)
def test_chunk_documents_rejects_invalid_chunk_settings(
    chunk_size,
    chunk_overlap,
):
    with pytest.raises(ValueError):
        chunk_documents(
            [{"doc_id": "hyd-test-v1", "content": "some content"}],
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
        )


def test_hybrid_retrieval_does_not_reward_duplicate_chunks(monkeypatch):
    older_chunk = {
        "doc_id": "hyd-old-v1",
        "chunk_id": "hyd-old-v1::chunk-0",
        "effective_date": "2026-01-01",
        "version": "1.0",
        "content": "older result",
    }
    duplicate_older_chunk = {
        **older_chunk,
        "chunk_id": "hyd-old-v1::chunk-1",
        "content": "another older result",
    }
    newer_chunk = {
        "doc_id": "hyd-new-v1",
        "chunk_id": "hyd-new-v1::chunk-0",
        "effective_date": "2027-01-01",
        "version": "1.0",
        "content": "newer result",
    }

    def fake_bm25(query, docs, top_k):
        assert query == "result"
        assert len(docs) == 3
        assert top_k == 3
        return [
            older_chunk,
            duplicate_older_chunk,
            duplicate_older_chunk,
            newer_chunk,
        ]

    monkeypatch.setattr("ai.retriever.retrieve_bm25", fake_bm25)

    results = retrieve_top_docs(
        query="result",
        docs=[older_chunk, duplicate_older_chunk, newer_chunk],
        top_k=2,
        semantic_results=[
            (newer_chunk, 0.9),
            (older_chunk, 0.8),
        ],
    )

    assert [doc["doc_id"] for doc in results] == [
        "hyd-new-v1",
        "hyd-old-v1",
    ]

"""Hybrid document retrieval using BM25, Sentence Transformers and FAISS."""

import re
from datetime import date
from typing import Any

import faiss
import numpy as np
from rank_bm25 import BM25Okapi
from sentence_transformers import SentenceTransformer

# Load the model only once, when semantic retrieval is first used.
_model = None

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"


def tokenize(text: str) -> list[str]:
    """Convert text into lowercase searchable tokens."""
    return re.findall(r"\b[a-z0-9]+\b", text.lower())


def _effective_date_key(doc: dict[str, Any]) -> date:
    raw = doc.get("effective_date")

    if isinstance(raw, date):
        return raw

    if isinstance(raw, str) and raw.strip():
        return date.fromisoformat(raw.strip())

    return date.min


def _get_model() -> SentenceTransformer:
    """Load and reuse the embedding model."""
    global _model

    if _model is None:
        _model = SentenceTransformer(MODEL_NAME)

    return _model


def _document_text(doc: dict[str, Any]) -> str:
    """Combine searchable document fields."""
    return " ".join(
        [
            str(doc.get("title", "")),
            str(doc.get("department", "")),
            str(doc.get("content", "")),
        ]
    )


def retrieve_bm25(
    query: str,
    docs: list[dict[str, Any]],
    top_k: int = 2,
) -> list[dict[str, Any]]:
    """Retrieve documents using keyword matching."""

    if not docs or top_k <= 0:
        return []

    query_tokens = tokenize(query)

    if not query_tokens:
        return []

    corpus = [
        tokenize(_document_text(doc))
        for doc in docs
    ]

    if not any(corpus):
        return []

    bm25 = BM25Okapi(corpus)
    scores = bm25.get_scores(query_tokens)

    query_token_set = set(query_tokens)

    matching_indices = [
        i
        for i, tokens in enumerate(corpus)
        if not query_token_set.isdisjoint(tokens)
    ]

    if not matching_indices:
        return []

    # Preserve the ordering of matched documents even when BM25
    # returns zero or negative scores for a small corpus.
    score_offset = max(
        0.0,
        -min(float(scores[i]) for i in matching_indices),
    ) + 1.0

    ranked_docs = []

    for i in matching_indices:
        ranked_docs.append(
            (
                float(scores[i]) + score_offset,
                _effective_date_key(docs[i]),
                str(docs[i].get("version", "")),
                docs[i],
            )
        )

    ranked_docs.sort(
        key=lambda item: (item[0], item[1], item[2]),
        reverse=True,
    )

    return [item[3] for item in ranked_docs[:top_k]]


def retrieve_semantic_with_scores(
    query: str,
    docs: list[dict[str, Any]],
    top_k: int = 2,
) -> list[tuple[dict[str, Any], float]]:
    """Retrieve documents and preserve their cosine similarity scores."""

    if not docs or top_k <= 0 or not query.strip():
        return []

    model = _get_model()

    document_texts = [
        _document_text(doc)
        for doc in docs
    ]

    document_embeddings = model.encode(
        document_texts,
        convert_to_numpy=True,
        normalize_embeddings=True,
    )

    document_embeddings = np.asarray(
        document_embeddings,
        dtype="float32",
    )

    dimension = document_embeddings.shape[1]

    index = faiss.IndexFlatIP(dimension)
    index.add(document_embeddings)

    query_embedding = model.encode(
        [query],
        convert_to_numpy=True,
        normalize_embeddings=True,
    )

    query_embedding = np.asarray(
        query_embedding,
        dtype="float32",
    )

    scores, indices = index.search(
        query_embedding,
        min(top_k, len(docs)),
    )

    results = []

    for score, idx in zip(scores[0], indices[0]):
        if idx == -1:
            continue

        results.append(
            (docs[int(idx)], float(score))
        )

    return results


def retrieve_semantic(
    query: str,
    docs: list[dict[str, Any]],
    top_k: int = 2,
) -> list[dict[str, Any]]:
    """Retrieve documents using semantic similarity."""

    results = retrieve_semantic_with_scores(
        query=query,
        docs=docs,
        top_k=top_k,
    )

    return [doc for doc, score in results]


def retrieve_top_docs(
    query: str,
    docs: list[dict[str, Any]],
    top_k: int = 2,
    rrf_k: int = 60,
) -> list[dict[str, Any]]:
    """
    Combine BM25 and semantic rankings using
    Reciprocal Rank Fusion (RRF).
    """

    if not docs or top_k <= 0:
        return []

    bm25_results = retrieve_bm25(
        query=query,
        docs=docs,
        top_k=len(docs),
    )

    semantic_results = retrieve_semantic(
        query=query,
        docs=docs,
        top_k=len(docs),
    )

    # Each document receives a score based on its rank
    # in both retrieval result lists.
    combined_scores = {}

    for ranking in (bm25_results, semantic_results):
        for rank, doc in enumerate(ranking, start=1):
            doc_id = doc.get("doc_id")

            if doc_id is None:
                continue

            if doc_id not in combined_scores:
                combined_scores[doc_id] = {
                    "score": 0.0,
                    "doc": doc,
                }

            combined_scores[doc_id]["score"] += (
                1.0 / (rrf_k + rank)
            )

    ranked_docs = sorted(
        combined_scores.values(),
        key=lambda item: (
            item["score"],
            _effective_date_key(item["doc"]),
            str(item["doc"].get("version", "")),
        ),
        reverse=True,
    )

    return [
        item["doc"]
        for item in ranked_docs[:top_k]
    ]

"""Stub hybrid retriever (BM25 + dense embeddings placeholder for Member 2)."""

from datetime import date
from typing import Any


def _effective_date_key(doc: dict[str, Any]) -> date:
    raw = doc.get("effective_date")
    if isinstance(raw, date):
        return raw
    if isinstance(raw, str) and raw.strip():
        return date.fromisoformat(raw.strip())
    return date.min


STOPWORDS: frozenset[str] = frozenset(
    {
        "the",
        "and",
        "for",
        "are",
        "what",
        "how",
        "when",
        "where",
        "who",
        "why",
        "can",
        "will",
        "with",
        "from",
        "this",
        "that",
        "have",
        "has",
        "your",
        "you",
    }
)


def retrieve_top_docs(
    query: str,
    docs: list[dict[str, Any]],
    top_k: int = 2,
) -> list[dict[str, Any]]:
    """Rank active documents by simple keyword overlap, breaking ties by recency.

    Returns only documents with at least one non-stopword token overlap so stale
    or unrelated queries do not cite irrelevant circulars. Replace this stub with
    BM25 + embedding hybrid search and version conflict resolution on
    `feat/ai-retrieval`.
    """
    tokens = {
        tok.strip("?.!,;:")
        for tok in query.lower().split()
        if len(tok.strip("?.!,;:")) > 2 and tok.strip("?.!,;:") not in STOPWORDS
    }

    scored: list[tuple[tuple[int, date, str], dict[str, Any]]] = []
    for doc in docs:
        haystack = " ".join(
            [
                str(doc.get("title", "")),
                str(doc.get("department", "")),
                str(doc.get("content", "")),
            ]
        ).lower()
        overlap = sum(1 for tok in tokens if tok in haystack)
        if overlap > 0:
            scored.append(
                ((overlap, _effective_date_key(doc), str(doc.get("version", ""))), doc)
            )

    scored.sort(key=lambda item: item[0], reverse=True)
    return [doc for _, doc in scored[:top_k]]

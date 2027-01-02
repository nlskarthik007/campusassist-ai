
"""Document loading, validation, campus filtering and version resolution."""

import json
from datetime import date
from pathlib import Path
from typing import Any, Optional

DEFAULT_CHUNK_SIZE = 180
DEFAULT_CHUNK_OVERLAP = 30


def load_json_file(path: str | Path) -> Any:
    """Load JSON data from disk."""
    with Path(path).open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _parse_date(value: Any) -> Optional[date]:
    """Convert an ISO date string into a date object."""
    if value is None or value == "":
        return None
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        return date.fromisoformat(value.strip())
    raise ValueError(f"Invalid date value: {value!r}")


def filter_active_docs(
    docs: list[dict[str, Any]],
    campus_id: str,
    today: Optional[date] = None,
) -> list[dict[str, Any]]:
    """
    Keep documents belonging to the requested campus
    that are active and currently within their validity dates.
    """
    reference_date = today or date.today()
    valid_docs = []

    for doc in docs:
        if doc.get("campus_id") != campus_id:
            continue

        if not doc.get("is_active", False):
            continue

        effective = _parse_date(doc.get("effective_date"))
        expiry = _parse_date(doc.get("expiry_date"))

        # Reject documents without a valid effective date.
        if effective is None:
            continue

        # Document must have become effective.
        if effective > reference_date:
            continue

        # Document must not have expired.
        if expiry is not None and expiry < reference_date:
            continue

        valid_docs.append(doc)

    return valid_docs


def resolve_superseded_docs(
    docs: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Remove documents explicitly replaced by another document.

    The newer document must specify:
    "supersedes": ["older-document-id"]
    """
    superseded_ids = set()

    for doc in docs:
        replacements = doc.get("supersedes", [])

        if isinstance(replacements, str):
            replacements = [replacements]

        superseded_ids.update(replacements)

    return [
        doc for doc in docs
        if doc.get("doc_id") not in superseded_ids
    ]


def prepare_documents(
    docs: list[dict[str, Any]],
    campus_id: str,
    today: Optional[date] = None,
) -> list[dict[str, Any]]:
    """Apply validity filtering and superseded-version resolution."""
    valid_docs = filter_active_docs(
        docs=docs,
        campus_id=campus_id,
        today=today,
    )

    return resolve_superseded_docs(valid_docs)


def chunk_documents(
    docs: list[dict[str, Any]],
    chunk_size: int = DEFAULT_CHUNK_SIZE,
    chunk_overlap: int = DEFAULT_CHUNK_OVERLAP,
) -> list[dict[str, Any]]:
    """Split document content into searchable chunks with source metadata."""
    if chunk_size <= 0:
        raise ValueError("chunk_size must be greater than zero")
    if chunk_overlap < 0 or chunk_overlap >= chunk_size:
        raise ValueError("chunk_overlap must be between zero and chunk_size - 1")

    chunks = []
    step = chunk_size - chunk_overlap

    for doc in docs:
        raw_content = doc.get("content", "")
        if not isinstance(raw_content, str):
            raise ValueError(
                f"Document {doc.get('doc_id', '<unknown>')} content must be a string"
            )

        words = raw_content.split()
        chunk_starts = range(0, max(len(words), 1), step)

        for chunk_index, start in enumerate(chunk_starts):
            content = " ".join(words[start:start + chunk_size])
            chunk = {
                **doc,
                "content": content,
                "chunk_id": f"{doc['doc_id']}::chunk-{chunk_index}",
                "chunk_index": chunk_index,
            }
            chunks.append(chunk)

    return chunks


def prepare_document_chunks(
    docs: list[dict[str, Any]],
    campus_id: str,
    today: Optional[date] = None,
    chunk_size: int = DEFAULT_CHUNK_SIZE,
    chunk_overlap: int = DEFAULT_CHUNK_OVERLAP,
) -> list[dict[str, Any]]:
    """Filter documents for a campus before splitting them into chunks."""
    active_docs = prepare_documents(
        docs=docs,
        campus_id=campus_id,
        today=today,
    )
    return chunk_documents(
        docs=active_docs,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
    )

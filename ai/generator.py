"""Stub grounded LLM generator and Citation formatter."""

from typing import Any

from contracts.schemas import Citation


def to_citation(doc: dict[str, Any]) -> Citation:
    """Convert a circular or portal link dictionary into a validated Citation."""
    return Citation(
        doc_id=doc["doc_id"],
        title=doc["title"],
        url=doc["url"],
        department=doc["department"],
        effective_date=doc["effective_date"],
        expiry_date=doc.get("expiry_date"),
        version=str(doc.get("version", "1.0")),
        is_active=bool(doc.get("is_active", True)),
    )


def generate_grounded_answer(query: str, docs: list[dict[str, Any]]) -> str:
    """Build a deterministic stub answer grounded strictly in top matched circulars."""
    if not docs:
        return "No active circulars were found to answer this question."

    primary = docs[0]
    snippet = str(primary.get("content", "")).strip()
    if snippet:
        return (
            f"Based on the latest active circular ({primary['title']}, "
            f"v{primary.get('version', '1.0')}, effective {primary['effective_date']}): "
            f"{snippet}"
        )
    return (
        f"Relevant active circular found for '{query}': {primary['title']} "
        f"(effective {primary['effective_date']})."
    )

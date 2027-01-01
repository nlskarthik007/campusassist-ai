from datetime import date

from ai.ingestion import load_json_file
from ai.service import answer_query

docs = load_json_file("data/sample_docs.json")

test_cases = [
    ("When is the semester tuition fee deadline?", "answered"),
    ("What is the campus bus pass procedure?", "answered"),
    ("Tell me about cricket and football scores.", "insufficient_or_stale"),
]

for query, expected_status in test_cases:
    response = answer_query(
        campus_id="hyd_main",
        query=query,
        docs=docs,
        fallback_links=None,
        today=date(2026, 12, 28),
    )

    print(f"\nQuestion: {query}")
    print("Status:", response.status)
    assert response.status == expected_status, (
        f"Expected {expected_status} for {query!r}, got {response.status!r}"
    )

print("\nSERVICE RELEVANCE TEST PASSED!")

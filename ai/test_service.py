from datetime import date

from ai.ingestion import load_json_file
from ai.service import answer_query

docs = load_json_file("data/sample_docs.json")

test_cases = [
    ("When is the semester tuition fee deadline?", "answered"),
    ("What is the campus bus pass procedure?", "answered"),
    ("How do I renew my semester bus pass?", "answered"),
    ("How much does it cost to get a shuttle card for commuting?", "answered"),
    ("Tell me about cricket and football scores.", "insufficient_or_stale"),
]

# Test normal service relevance behaviour.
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
        f"Expected {expected_status} for {query!r}, "
        f"got {response.status!r}"
    )

# Regression test: a disabled transport document must not
# cause an unrelated tuition document to be cited.
docs_with_disabled_transport = [
    dict(doc) for doc in docs
]

for doc in docs_with_disabled_transport:
    if doc["doc_id"] == "hyd-transport-2026-v1":
        doc["is_active"] = False

response = answer_query(
    campus_id="hyd_main",
    query="How do I renew my semester bus pass?",
    docs=docs_with_disabled_transport,
    fallback_links=None,
    today=date(2026, 12, 28),
)

print("\nDisabled transport regression test:")
print("Status:", response.status)
print("Citations:", response.citations)

assert response.status == "insufficient_or_stale"
assert response.citations == []

print("\nALL SERVICE RELEVANCE TESTS PASSED!")

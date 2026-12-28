from datetime import date

from ai.ingestion import load_json_file, prepare_documents

docs = load_json_file("data/sample_docs.json")

result = prepare_documents(
    docs=docs,
    campus_id="hyd_main",
    today=date(2026, 12, 28),
)

print("\nDocuments available for Hyderabad:\n")

for doc in result:
    print(doc["doc_id"], "-", doc["title"])

print("\nTotal documents:", len(result))

assert len(result) == 2
assert {doc["doc_id"] for doc in result} == {
    "hyd-fee-2026-v2",
    "hyd-transport-2026-v1",
}

print("\nALL TESTS PASSED!")

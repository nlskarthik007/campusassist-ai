from datetime import date

from ai.ingestion import load_json_file, prepare_documents
from ai.retriever import retrieve_top_docs

docs = load_json_file("data/sample_docs.json")

clean_docs = prepare_documents(
    docs=docs,
    campus_id="hyd_main",
    today=date(2026, 12, 28),
)

query = "When is the semester tuition fee payment deadline?"

results = retrieve_top_docs(
    query=query,
    docs=clean_docs,
    top_k=2,
)

print("\nBM25 Search Results:\n")

for doc in results:
    print(doc["doc_id"])
    print(doc["title"])
    print()

assert results, "BM25 did not find any documents!"

assert results[0]["doc_id"] == "hyd-fee-2026-v2", (
    "Expected revised fee circular to rank first."
)

print("BM25 TEST PASSED!")

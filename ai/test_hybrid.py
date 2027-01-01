from datetime import date

from ai.ingestion import load_json_file, prepare_documents
from ai.retriever import (
    retrieve_bm25,
    retrieve_semantic,
    retrieve_top_docs,
)

docs = load_json_file("data/sample_docs.json")

clean_docs = prepare_documents(
    docs=docs,
    campus_id="hyd_main",
    today=date(2026, 12, 28),
)

query = "How much extra money do I need to pay if I miss my fee deadline?"

# Test BM25
bm25_results = retrieve_bm25(
    query=query,
    docs=clean_docs,
    top_k=2,
)

# Test semantic search
semantic_results = retrieve_semantic(
    query=query,
    docs=clean_docs,
    top_k=2,
)

# Test hybrid retrieval
hybrid_results = retrieve_top_docs(
    query=query,
    docs=clean_docs,
    top_k=2,
)

print("\nBM25 Results:")
for doc in bm25_results:
    print(doc["doc_id"])

print("\nSemantic Results:")
for doc in semantic_results:
    print(doc["doc_id"])

print("\nHybrid Results:")
for doc in hybrid_results:
    print(doc["doc_id"])

assert hybrid_results, "Hybrid retrieval returned no results!"

assert hybrid_results[0]["doc_id"] == "hyd-fee-2026-v2", (
    "Expected the revised fee circular to rank first!"
)

print("\nHYBRID RETRIEVAL TEST PASSED!")

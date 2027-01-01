from ai.ingestion import load_json_file, prepare_documents
from ai.retriever import retrieve_semantic_with_scores

docs = load_json_file("data/sample_docs.json")

active_docs = prepare_documents(
    docs=docs,
    campus_id="hyd_main",
)

queries = [
    "When is the semester tuition fee deadline?",
    "What is the campus bus pass procedure?",
    "Tell me about cricket and football scores.",
]

for query in queries:
    print("\nQuestion:", query)

    results = retrieve_semantic_with_scores(
        query=query,
        docs=active_docs,
        top_k=2,
    )

    for doc, score in results:
        print("Document:", doc["doc_id"])
        print("Similarity:", round(score, 3))

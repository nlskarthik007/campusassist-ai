from datetime import date

from ai.ingestion import load_json_file, prepare_documents
from sentence_transformers import SentenceTransformer
import faiss
import numpy as np

# 1. Load and filter university documents
docs = load_json_file("data/sample_docs.json")

clean_docs = prepare_documents(
    docs=docs,
    campus_id="hyd_main",
    today=date(2026, 12, 28)
)

# 2. Prepare text for semantic search
texts = []

for doc in clean_docs:
    text = (
        doc.get("title", "") + " " +
        doc.get("department", "") + " " +
        doc.get("content", "")
    )
    texts.append(text)

# 3. Load a small sentence transformer model
model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

# 4. Convert documents into embeddings
document_embeddings = model.encode(
    texts,
    convert_to_numpy=True,
    normalize_embeddings=True
)

# 5. Create FAISS index
dimension = document_embeddings.shape[1]

index = faiss.IndexFlatIP(dimension)
index.add(document_embeddings.astype("float32"))

# 6. Search using a student question
query = "How much extra money do I need to pay if I miss my fee deadline?"

query_embedding = model.encode(
    [query],
    convert_to_numpy=True,
    normalize_embeddings=True
)

# 7. Find the most similar documents
scores, indices = index.search(
    query_embedding.astype("float32"),
    k=min(2, len(clean_docs))
)

print("\nSemantic Search Results:\n")

for score, idx in zip(scores[0], indices[0]):
    if idx == -1:
        continue

    print("Document:", clean_docs[idx]["doc_id"])
    print("Title:", clean_docs[idx]["title"])
    print("Similarity:", round(float(score), 3))
    print()

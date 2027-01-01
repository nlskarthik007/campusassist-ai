import unittest

import numpy as np

from ai import retriever


class FakeModel:
    """Small deterministic model for testing cache behaviour."""

    def __init__(self):
        self.calls = []

    def encode(
        self,
        texts,
        convert_to_numpy=True,
        normalize_embeddings=True,
    ):
        self.calls.append(list(texts))

        return np.array(
            [
                [float(len(text)), float(sum(ord(c) for c in text) % 100)]
                for text in texts
            ],
            dtype="float32",
        )


class EmbeddingCacheTests(unittest.TestCase):

    def setUp(self):
        with retriever._embedding_cache_lock:
            retriever._embedding_cache.clear()

        self.model = FakeModel()

    def tearDown(self):
        with retriever._embedding_cache_lock:
            retriever._embedding_cache.clear()

    def test_reuses_cached_embeddings(self):
        first = retriever._get_document_embeddings(
            ["Tuition deadline"],
            self.model,
        )

        second = retriever._get_document_embeddings(
            ["Tuition deadline"],
            self.model,
        )

        self.assertEqual(len(self.model.calls), 1)
        np.testing.assert_array_equal(first, second)

    def test_changed_document_gets_new_embedding(self):
        retriever._get_document_embeddings(
            ["Old tuition deadline"],
            self.model,
        )

        retriever._get_document_embeddings(
            ["Updated tuition deadline"],
            self.model,
        )

        self.assertEqual(len(self.model.calls), 2)
        self.assertIn("Updated tuition deadline", self.model.calls[1])

    def test_lru_eviction_respects_cache_limit(self):
        original_limit = retriever.EMBEDDING_CACHE_MAX_SIZE

        try:
            retriever.EMBEDDING_CACHE_MAX_SIZE = 2

            retriever._get_document_embeddings(
                ["document A", "document B"],
                self.model,
            )

            # Make document A recently used.
            retriever._get_document_embeddings(
                ["document A"],
                self.model,
            )

            # Adding C should evict B, not A.
            retriever._get_document_embeddings(
                ["document C"],
                self.model,
            )

            with retriever._embedding_cache_lock:
                self.assertEqual(len(retriever._embedding_cache), 2)
                self.assertIn("document A", retriever._embedding_cache)
                self.assertIn("document C", retriever._embedding_cache)
                self.assertNotIn("document B", retriever._embedding_cache)

        finally:
            retriever.EMBEDDING_CACHE_MAX_SIZE = original_limit

    def test_batch_larger_than_cache_limit_returns_all_embeddings(self):
        original_limit = retriever.EMBEDDING_CACHE_MAX_SIZE
        document_texts = ["document A", "document B", "document C"]

        try:
            retriever.EMBEDDING_CACHE_MAX_SIZE = 2

            embeddings = retriever._get_document_embeddings(
                document_texts,
                self.model,
            )

            expected = np.array(
                [
                    [
                        float(len(text)),
                        float(sum(ord(c) for c in text) % 100),
                    ]
                    for text in document_texts
                ],
                dtype="float32",
            )

            np.testing.assert_array_equal(embeddings, expected)
            with retriever._embedding_cache_lock:
                self.assertEqual(len(retriever._embedding_cache), 2)
                self.assertLessEqual(
                    len(retriever._embedding_cache),
                    retriever.EMBEDDING_CACHE_MAX_SIZE,
                )
        finally:
            retriever.EMBEDDING_CACHE_MAX_SIZE = original_limit

    def test_returned_embeddings_cannot_modify_cache(self):
        first = retriever._get_document_embeddings(
            ["Campus transport"],
            self.model,
        )

        original = first.copy()

        first[0][0] = -999

        second = retriever._get_document_embeddings(
            ["Campus transport"],
            self.model,
        )

        np.testing.assert_array_equal(second, original)
        self.assertEqual(len(self.model.calls), 1)


if __name__ == "__main__":
    unittest.main()

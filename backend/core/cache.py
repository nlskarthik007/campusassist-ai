"""Version-aware in-memory response cache with per-campus invalidation."""

from typing import Optional

from contracts.schemas import QueryResponse


class VersionAwareCache:
    """Caches QueryResponse objects keyed by `{campus_id}:{normalized_query}`."""

    def __init__(self) -> None:
        self._store: dict[str, QueryResponse] = {}
        self._campus_versions: dict[str, int] = {}

    @staticmethod
    def make_key(campus_id: str, query: str) -> str:
        return f"{campus_id}:{query.strip().lower()}"

    def get_campus_version(self, campus_id: str) -> int:
        return self._campus_versions.get(campus_id, 1)

    def get(self, campus_id: str, query: str) -> Optional[QueryResponse]:
        key = self.make_key(campus_id, query)
        entry = self._store.get(key)
        return entry.model_copy(deep=True) if entry is not None else None

    def set(self, campus_id: str, query: str, response: QueryResponse) -> None:
        key = self.make_key(campus_id, query)
        self._store[key] = response.model_copy(deep=True)

    def invalidate_campus(self, campus_id: str) -> int:
        """Delete all cached entries for `campus_id` and bump its version counter."""
        prefix = f"{campus_id}:"
        keys_to_remove = [key for key in self._store if key.startswith(prefix)]
        for key in keys_to_remove:
            del self._store[key]
        self._campus_versions[campus_id] = self.get_campus_version(campus_id) + 1
        return len(keys_to_remove)

    def clear(self) -> None:
        self._store.clear()
        self._campus_versions.clear()


response_cache = VersionAwareCache()

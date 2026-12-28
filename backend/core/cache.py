"""Version-aware response cache with TTL, LRU bounds, metrics, and optional Redis."""

from collections import OrderedDict
import logging
import threading
import time
from typing import Any, Callable, Optional

from backend.config import settings
from contracts.schemas import QueryResponse

logger = logging.getLogger(__name__)


class VersionAwareCache:
    """Thread-safe cache keyed by `{campus_id}:v{version}:{normalized_query}`.

    Supports per-campus version bumping and explicit invalidation, TTL expiry,
    bounded LRU eviction, and an optional Redis backing store (falls back cleanly
    to the in-memory store when Redis is disabled, missing, or unreachable).
    """

    def __init__(
        self,
        *,
        ttl_seconds: int = settings.cache_ttl_seconds,
        max_entries: int = settings.cache_max_entries,
        redis_url: Optional[str] = None,
        redis_enabled: bool = settings.redis_enabled,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._lock = threading.RLock()
        self._ttl_seconds = ttl_seconds
        self._max_entries = max_entries
        self._clock = clock

        # In-memory LRU store: key -> (QueryResponse, expires_at_monotonic)
        self._store: OrderedDict[str, tuple[QueryResponse, float]] = OrderedDict()
        self._campus_versions: dict[str, int] = {}

        # Telemetry counters
        self._hits = 0
        self._misses = 0
        self._invalidations = 0
        self._evictions = 0
        self._expirations = 0

        # Optional Redis client (lazy import, zero hard dependency)
        self._redis: Any = None
        self._backend = "memory"
        if redis_enabled and redis_url:
            self._init_redis(redis_url)

    def _init_redis(self, redis_url: str) -> None:
        try:
            import redis  # type: ignore[import-not-found]

            client = redis.Redis.from_url(
                redis_url,
                decode_responses=True,
                socket_connect_timeout=1.0,
                socket_timeout=1.0,
            )
            client.ping()
            self._redis = client
            self._backend = "redis"
        except Exception as exc:  # pragma: no cover - optional external service
            logger.warning(
                "Redis unavailable (%s); falling back to in-memory version-aware cache.",
                exc,
            )
            self._redis = None
            self._backend = "memory"

    @property
    def backend_name(self) -> str:
        return self._backend

    @staticmethod
    def _normalize_query(query: str) -> str:
        return " ".join(query.strip().lower().split())

    def get_campus_version(self, campus_id: str) -> int:
        with self._lock:
            if self._redis is not None:
                try:
                    raw = self._redis.get(f"campusassist:ver:{campus_id}")
                    if raw is not None:
                        return int(raw)
                except Exception as exc:  # pragma: no cover
                    logger.warning("Redis version read failed: %s", exc)
            return self._campus_versions.get(campus_id, 1)

    def make_key(self, campus_id: str, query: str) -> str:
        version = self.get_campus_version(campus_id)
        normalized = self._normalize_query(query)
        return f"{campus_id}:v{version}:{normalized}"

    def _purge_expired_locked(self, now: float) -> None:
        expired_keys = [
            key for key, (_, expires_at) in self._store.items() if expires_at <= now
        ]
        for key in expired_keys:
            del self._store[key]
            self._expirations += 1

    def get(self, campus_id: str, query: str) -> Optional[QueryResponse]:
        with self._lock:
            key = self.make_key(campus_id, query)

            if self._redis is not None:
                try:
                    raw = self._redis.get(f"campusassist:cache:{key}")
                    if raw is not None:
                        self._hits += 1
                        return QueryResponse.model_validate_json(raw)
                    self._misses += 1
                    return None
                except Exception as exc:  # pragma: no cover
                    logger.warning("Redis get failed, falling back to memory: %s", exc)

            entry = self._store.get(key)
            if entry is None:
                self._misses += 1
                return None

            response, expires_at = entry
            if expires_at <= self._clock():
                del self._store[key]
                self._expirations += 1
                self._misses += 1
                return None

            # Mark as most recently used
            self._store.move_to_end(key)
            self._hits += 1
            return response.model_copy(deep=True)

    def set(self, campus_id: str, query: str, response: QueryResponse) -> None:
        if self._ttl_seconds <= 0 or self._max_entries <= 0:
            return

        with self._lock:
            key = self.make_key(campus_id, query)
            stored_copy = response.model_copy(deep=True)

            if self._redis is not None:
                try:
                    self._redis.setex(
                        f"campusassist:cache:{key}",
                        self._ttl_seconds,
                        stored_copy.model_dump_json(),
                    )
                    return
                except Exception as exc:  # pragma: no cover
                    logger.warning("Redis set failed, falling back to memory: %s", exc)

            now = self._clock()
            self._purge_expired_locked(now)

            expires_at = now + self._ttl_seconds
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = (stored_copy, expires_at)

            while len(self._store) > self._max_entries:
                self._store.popitem(last=False)
                self._evictions += 1

    def invalidate_campus(self, campus_id: str) -> int:
        """Delete cached entries for `campus_id` and bump its version counter."""
        with self._lock:
            new_version = self.get_campus_version(campus_id) + 1
            removed = 0

            if self._redis is not None:
                try:
                    pattern = f"campusassist:cache:{campus_id}:*"
                    keys = list(self._redis.scan_iter(match=pattern))
                    if keys:
                        removed = int(self._redis.delete(*keys))
                    self._redis.set(f"campusassist:ver:{campus_id}", new_version)
                    self._campus_versions[campus_id] = new_version
                    self._invalidations += removed
                    return removed
                except Exception as exc:  # pragma: no cover
                    logger.warning(
                        "Redis invalidation failed, clearing memory slice: %s", exc
                    )

            now = self._clock()
            self._purge_expired_locked(now)
            prefix = f"{campus_id}:"
            keys_to_remove = [key for key in self._store if key.startswith(prefix)]
            for key in keys_to_remove:
                del self._store[key]
            removed = len(keys_to_remove)
            self._campus_versions[campus_id] = new_version
            self._invalidations += removed
            return removed

    def entry_count(self, campus_id: Optional[str] = None) -> int:
        with self._lock:
            self._purge_expired_locked(self._clock())
            if self._redis is not None:
                try:
                    pattern = (
                        f"campusassist:cache:{campus_id}:*"
                        if campus_id
                        else "campusassist:cache:*"
                    )
                    return sum(1 for _ in self._redis.scan_iter(match=pattern))
                except Exception:  # pragma: no cover
                    pass
            if campus_id is None:
                return len(self._store)
            prefix = f"{campus_id}:"
            return sum(1 for key in self._store if key.startswith(prefix))

    def get_stats(self) -> dict[str, Any]:
        with self._lock:
            self._purge_expired_locked(self._clock())
            total_lookups = self._hits + self._misses
            hit_ratio = round(self._hits / total_lookups, 4) if total_lookups else 0.0
            return {
                "status": "ok",
                "backend": self._backend,
                "entries": self.entry_count(),
                "max_entries": self._max_entries,
                "ttl_seconds": self._ttl_seconds,
                "hits": self._hits,
                "misses": self._misses,
                "hit_ratio": hit_ratio,
                "invalidations": self._invalidations,
                "evictions": self._evictions,
                "expirations": self._expirations,
                "campus_versions": dict(self._campus_versions),
            }

    def clear(self) -> None:
        with self._lock:
            self._store.clear()
            self._campus_versions.clear()
            self._hits = 0
            self._misses = 0
            self._invalidations = 0
            self._evictions = 0
            self._expirations = 0


response_cache = VersionAwareCache(
    ttl_seconds=settings.cache_ttl_seconds,
    max_entries=settings.cache_max_entries,
    redis_url=settings.redis_url,
    redis_enabled=settings.redis_enabled,
)

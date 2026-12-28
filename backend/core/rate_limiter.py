"""Tenant-scoped sliding-window rate limiter for API gateway burst protection."""

from collections import deque
import threading
import time
from typing import Any, Callable

from backend.config import settings


class TenantRateLimiter:
    """Thread-safe sliding-window rate limiter scoped per `campus_id`.

    Protects downstream retrieval/LLM resources during registration/fee spikes
    or strict budget-cut twists. Set `requests_per_minute=0` to disable.
    """

    def __init__(
        self,
        *,
        requests_per_minute: int = 1200,
        window_seconds: float = 60.0,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._lock = threading.RLock()
        self.requests_per_minute = requests_per_minute
        self.window_seconds = window_seconds
        self._clock = clock
        self._buckets: dict[str, deque[float]] = {}
        self._total_allowed = 0
        self._total_rejected = 0

    def allow(self, campus_id: str) -> tuple[bool, int]:
        """Check and record one request for `campus_id`.

        Returns `(allowed, retry_after_seconds)`.
        """
        with self._lock:
            if self.requests_per_minute <= 0:
                self._total_allowed += 1
                return True, 0

            now = self._clock()
            cutoff = now - self.window_seconds
            bucket = self._buckets.setdefault(campus_id, deque())

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.requests_per_minute:
                self._total_rejected += 1
                oldest = bucket[0]
                retry_after = max(1, int(self.window_seconds - (now - oldest) + 0.999))
                return False, retry_after

            bucket.append(now)
            self._total_allowed += 1
            return True, 0

    def summary(self) -> dict[str, Any]:
        with self._lock:
            return {
                "status": "ok" if self.requests_per_minute > 0 else "disabled",
                "requests_per_minute": self.requests_per_minute,
                "window_seconds": self.window_seconds,
                "total_allowed": self._total_allowed,
                "total_rejected": self._total_rejected,
            }

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
            self._total_allowed = 0
            self._total_rejected = 0


rate_limiter = TenantRateLimiter(requests_per_minute=settings.rate_limit_rpm)

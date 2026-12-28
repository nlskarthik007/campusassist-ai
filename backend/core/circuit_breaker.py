"""Circuit breaker, 2.5s timeout guard, and static portal fallback helpers."""

from datetime import datetime, timezone
import threading
import time
from typing import Any, Callable, Optional, TypeVar
from uuid import uuid4

from backend.config import settings
from contracts.schemas import Citation, QueryResponse

T = TypeVar("T")

MAX_FALLBACK_LINKS = 3


class CircuitBreakerOpenError(RuntimeError):
    """Raised when a call is short-circuited because the breaker is OPEN."""


def run_with_timeout(
    func: Callable[..., T],
    *,
    timeout_seconds: float,
    args: tuple[Any, ...] = (),
    kwargs: Optional[dict[str, Any]] = None,
) -> T:
    """Execute `func` on a daemon thread and raise TimeoutError if it exceeds the budget.

    Using a daemon thread ensures a stalled upstream provider socket can never
    hang server or test shutdown after the timeout fires.
    """
    call_kwargs = kwargs or {}
    done = threading.Event()
    result_box: list[T] = []
    error_box: list[BaseException] = []

    def _target() -> None:
        try:
            result_box.append(func(*args, **call_kwargs))
        except BaseException as exc:  # pragma: no cover - re-raised on caller thread
            error_box.append(exc)
        finally:
            done.set()

    worker = threading.Thread(target=_target, name="cb-timeout-guard", daemon=True)
    worker.start()

    if not done.wait(timeout=timeout_seconds):
        raise TimeoutError(
            f"Upstream call exceeded timeout budget of {timeout_seconds:.2f}s"
        )
    if error_box:
        raise error_box[0]
    return result_box[0]


class CircuitBreaker:
    """Thread-safe closed / open / half_open circuit breaker with timeout guard."""

    def __init__(
        self,
        name: str,
        *,
        failure_threshold: int = 3,
        recovery_timeout_seconds: float = 30.0,
        timeout_seconds: float = 2.5,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.name = name
        self.failure_threshold = failure_threshold
        self.recovery_timeout_seconds = recovery_timeout_seconds
        self.timeout_seconds = timeout_seconds
        self._clock = clock
        self._lock = threading.RLock()

        self._state = "closed"
        self._failure_count = 0
        self._half_open_in_flight = False
        self._opened_at: Optional[float] = None
        self._last_failure_at_iso: Optional[str] = None
        self._total_trips = 0
        self._total_timeouts = 0
        self._total_short_circuits = 0

    @property
    def state(self) -> str:
        with self._lock:
            self._maybe_transition_to_half_open_locked()
            return self._state

    def _maybe_transition_to_half_open_locked(self) -> None:
        if (
            self._state == "open"
            and self._opened_at is not None
            and (self._clock() - self._opened_at) >= self.recovery_timeout_seconds
        ):
            self._state = "half_open"
            self._half_open_in_flight = False

    def allow_request(self) -> bool:
        with self._lock:
            self._maybe_transition_to_half_open_locked()
            if self._state == "closed":
                return True
            if self._state == "half_open" and not self._half_open_in_flight:
                self._half_open_in_flight = True
                return True
            return False

    def record_success(self) -> None:
        with self._lock:
            self._state = "closed"
            self._failure_count = 0
            self._half_open_in_flight = False
            self._opened_at = None

    def record_failure(self, *, timed_out: bool = False) -> None:
        with self._lock:
            if timed_out:
                self._total_timeouts += 1
            self._last_failure_at_iso = datetime.now(timezone.utc).isoformat()
            self._failure_count += 1
            if self._state == "half_open" or self._failure_count >= self.failure_threshold:
                if self._state != "open":
                    self._total_trips += 1
                self._state = "open"
                self._opened_at = self._clock()
                self._half_open_in_flight = False

    def call(
        self,
        func: Callable[..., T],
        *args: Any,
        timeout_seconds: Optional[float] = None,
        **kwargs: Any,
    ) -> T:
        if not self.allow_request():
            with self._lock:
                self._total_short_circuits += 1
            raise CircuitBreakerOpenError(
                f"Circuit breaker '{self.name}' is open; short-circuiting call."
            )

        effective_timeout = (
            self.timeout_seconds if timeout_seconds is None else timeout_seconds
        )
        try:
            result = run_with_timeout(
                func,
                timeout_seconds=effective_timeout,
                args=args,
                kwargs=kwargs,
            )
        except TimeoutError:
            self.record_failure(timed_out=True)
            raise
        except Exception:
            self.record_failure(timed_out=False)
            raise

        self.record_success()
        return result

    def status(self) -> dict[str, Any]:
        with self._lock:
            self._maybe_transition_to_half_open_locked()
            return {
                "name": self.name,
                "state": self._state,
                "failure_count": self._failure_count,
                "failure_threshold": self.failure_threshold,
                "recovery_timeout_seconds": self.recovery_timeout_seconds,
                "timeout_seconds": self.timeout_seconds,
                "last_failure_at": self._last_failure_at_iso,
                "total_trips": self._total_trips,
                "total_timeouts": self._total_timeouts,
                "total_short_circuits": self._total_short_circuits,
            }

    def reset(self) -> None:
        with self._lock:
            self._state = "closed"
            self._failure_count = 0
            self._half_open_in_flight = False
            self._opened_at = None
            self._last_failure_at_iso = None
            self._total_trips = 0
            self._total_timeouts = 0
            self._total_short_circuits = 0


llm_circuit_breaker = CircuitBreaker(
    name="llm",
    failure_threshold=settings.circuit_breaker_failure_threshold,
    recovery_timeout_seconds=settings.circuit_breaker_recovery_seconds,
    timeout_seconds=settings.llm_timeout_seconds,
)

db_circuit_breaker = CircuitBreaker(
    name="db",
    failure_threshold=settings.circuit_breaker_failure_threshold,
    recovery_timeout_seconds=settings.circuit_breaker_recovery_seconds,
    timeout_seconds=settings.llm_timeout_seconds,
)


def _build_static_citations(
    campus_id: str,
    fallback_links: dict[str, list[dict[str, Any]]],
    limit: int = MAX_FALLBACK_LINKS,
) -> list[Citation]:
    raw_links = fallback_links.get(campus_id, [])
    active_links = [link for link in raw_links if link.get("is_active", True)]
    return [
        Citation(
            doc_id=link["doc_id"],
            title=link["title"],
            url=link["url"],
            department=link["department"],
            effective_date=link["effective_date"],
            expiry_date=link.get("expiry_date"),
            version=str(link.get("version", "static")),
            is_active=bool(link.get("is_active", True)),
        )
        for link in active_links[:limit]
    ]


def build_db_fallback_response(
    campus_id: str,
    fallback_links: dict[str, list[dict[str, Any]]],
    trace_id: Optional[str] = None,
    latency_ms: float = 0.0,
) -> QueryResponse:
    """Return a `fallback_links` response when the document store/DB is down."""
    return QueryResponse(
        status="fallback_links",
        answer=(
            "The campus document database is temporarily unavailable. "
            "Please use these verified official campus portal links instead."
        ),
        citations=_build_static_citations(campus_id, fallback_links),
        cache_hit=False,
        latency_ms=latency_ms,
        trace_id=trace_id or str(uuid4()),
    )


def build_llm_fallback_response(
    campus_id: str,
    fallback_links: dict[str, list[dict[str, Any]]],
    trace_id: Optional[str] = None,
    latency_ms: float = 0.0,
    reason: str = "unavailable",
) -> QueryResponse:
    """Return top 3 verified links when the LLM provider times out or circuit is open."""
    if reason == "timeout":
        message = (
            "The answer generation service timed out (exceeded the 2.5s budget). "
            "Here are verified official campus portal links instead."
        )
    elif reason == "circuit_open":
        message = (
            "The answer generation service is in protective fallback mode after repeated "
            "failures. Here are verified official campus portal links instead."
        )
    else:
        message = (
            "The answer generation service is temporarily unavailable. "
            "Here are verified official campus portal links instead."
        )

    return QueryResponse(
        status="fallback_links",
        answer=message,
        citations=_build_static_citations(campus_id, fallback_links),
        cache_hit=False,
        latency_ms=latency_ms,
        trace_id=trace_id or str(uuid4()),
    )

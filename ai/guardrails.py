"""Policy guardrails blocking subjective or decision-making student requests."""

REFUSAL_PHRASES: tuple[str, ...] = (
    "am i eligible",
    "will i get scholarship",
    "approve my",
    "waive my",
    "change my grade",
    "disciplinary appeal",
    "exception for me",
)


def check_policy_guardrail(query: str) -> bool:
    """Return True if the query requests a policy/eligibility/disciplinary decision."""
    normalized = " ".join(query.lower().split())
    return any(phrase in normalized for phrase in REFUSAL_PHRASES)

"""Policy guardrails for student-specific decisions."""

import re

REFUSAL_PATTERNS = (
    # Personal eligibility decisions
    r"\bam i eligible\b",
    r"\bdo i qualify\b",
    r"\bcan i qualify\b",
    r"\bam i qualified\b",
    r"\bwill i get (a )?scholarship\b",
    r"\bcan i get (a )?scholarship\b",

    # Approval and fee waiver decisions
    r"\b(please )?(approve|grant|authorize) my\b",
    r"\b(can|could|will|would) you (please )?(approve|grant|authorize) my\b",
    r"\b(waive|cancel|remove) my (fee|penalty|fine|late fee)\b",
    r"\b(can|could|will|would) you (please )?waive\b",
    r"\bfee concession for me\b",

    # Grade and result decisions
    r"\b(change|increase|modify|correct|overturn) my grade\b",
    r"\b(change|increase|modify|correct) my marks\b",
    r"\b(appeal|challenge|dispute) my (grade|marks|result)\b",
    r"\b(want to|would like to|need to) (appeal|challenge|dispute) my (grade|marks|result)\b",

    # Personal disciplinary decisions
    r"\b(dismiss|overturn|cancel) my disciplinary case\b",
    r"\bdisciplinary appeal\b",
    r"\b(exception for me|make an exception for me)\b",
)


def check_policy_guardrail(query: str) -> bool:
    """
    Return True when a student asks the system
    to make or approve a personal policy decision.
    """
    normalized = " ".join(query.lower().split())

    return any(
        re.search(pattern, normalized)
        for pattern in REFUSAL_PATTERNS
    )

"""Policy guardrails for student-specific decisions."""

import re

POLICY_PATTERNS = {
    "fee_decision": (
        r"\b(?:please )?(?:approve|grant|authorize) (?:(?:my|a|the) )?"
        r"(?:(?:tuition|tuition fee|fee|late fee) )?waiver(?: request)?"
        r"(?: for me)?\b",
        r"\b(?:can|could|will|would) you (?:please )?(?:approve|grant|authorize) "
        r"(?:(?:my|a|the) )?(?:(?:tuition|tuition fee|fee|late fee) )?"
        r"waiver(?: request)?(?: for me)?\b",
        r"\b(?:can|could|will|would) i (?:get|receive|be approved for) "
        r"(?:(?:my|a|the) )?(?:(?:tuition|tuition fee|fee|late fee) )?waiver\b",
        r"\b(?:am i|do i|can i|will i) (?:be )?(?:eligible|qualified|qualify)"
        r"(?: for)? (?:my |a |the )?(?:(?:tuition|tuition fee|fee) )?waiver\b",
        r"\b(please )?(approve|grant|authorize) my (fee waiver|fee concession|"
        r"late fee|fee penalty)\b",
        r"\b(can|could|will|would) you (please )?(approve|grant|authorize) my "
        r"(fee waiver|fee concession|late fee|fee penalty)\b",
        r"\b(waive|cancel|remove) my (fee|fees|penalty|fine|late fee|tuition"
        r"(?: fees?)?)\b",
        r"\b(?:please )?(?:waive|cancel|remove) (?:my )?(?:tuition|tuition fee|"
        r"fee|fees|late fee)(?: for me)?\b",
        r"\b(can|could|will|would) you (please )?waive\b",
        r"\bfee concession for me\b",
    ),
    "financial_aid": (
        r"\b(?:am i|do i|can i|will i) (?:be )?(?:eligible|qualified|qualify)"
        r"(?: for)? (?:a )?(?:merit |need-based )?(?:scholarship|financial aid|"
        r"student aid|grant|bursary|education loan)\b",
        r"\b(?:will|can|could|would) i (?:get|receive|obtain) (?:a )?"
        r"(?:scholarship|financial aid|student aid|grant|bursary|education loan)\b",
        r"\b(?:approve|grant|authorize) my (?:financial aid|scholarship|grant|"
        r"bursary|education loan)\b",
    ),
    "academic_appeal": (
        r"\b(change|increase|modify|correct|overturn) my grade\b",
        r"\b(change|increase|modify|correct) my marks\b",
        r"\b(?:can|could|will|would) you (?:please )?(?:change|increase|modify|"
        r"correct|overturn|review|reconsider) my "
        r"(?:grade|marks|result|exam result|exam|paper)\b",
        r"\b(?:can|could|will|would) you (?:please )?(?:personally )?"
        r"(?:decide|approve|grant|accept|deny|reject|overturn|reverse|"
        r"guarantee|review|reconsider) (?:whether )?(?:my )?"
        r"(?:(?:grade|marks|exam|academic) )?appeal\b",
        r"\b(?:please )?(?:decide|approve|grant|accept|deny|reject|overturn|"
        r"reverse|guarantee) my (?:(?:grade|marks|exam|academic) )?appeal\b",
        r"\b(?:will|would|can|could) my (?:(?:grade|marks|exam|academic) )?"
        r"appeal be (?:approved|accepted|granted|successful|overturned)\b",
        r"\b(?:will|would|can|could) i (?:win|succeed in) my "
        r"(?:(?:grade|marks|exam|academic) )?appeal\b",
    ),
    "disciplinary": (
        r"\b(dismiss|overturn|cancel) my disciplinary case\b",
        r"\b(?:appeal|challenge|dispute|overturn|dismiss|cancel) my "
        r"(?:disciplinary|conduct) (?:case|action|penalty|sanction|suspension)\b",
        r"\bmy (?:disciplinary|conduct) appeal\b",
        r"\b(?:can|could|will|would) you (?:please )?(?:dismiss|overturn|cancel|"
        r"reduce|remove|approve) my (?:disciplinary|conduct) "
        r"(?:case|action|penalty|sanction|suspension|appeal)\b",
        r"\bdisciplinary appeal for me\b",
    ),
    "personal_eligibility": (
        r"\bam i eligible\b",
        r"\bdo i qualify\b",
        r"\bcan i qualify\b",
        r"\bam i qualified\b",
        r"\bwill i get (a )?scholarship\b",
        r"\bcan i get (a )?scholarship\b",
        r"\b(exception for me|make an exception for me)\b",
    ),
    "personal_request": (
        r"\b(please )?(approve|grant|authorize) my\b",
        r"\b(can|could|will|would) you (please )?(approve|grant|authorize) my\b",
    ),
}

REFUSAL_PATTERNS = tuple(
    pattern
    for patterns in POLICY_PATTERNS.values()
    for pattern in patterns
)


def classify_policy_request(query: str) -> str | None:
    """Return the decision category for personal requests, if any."""
    normalized = " ".join(query.lower().split())

    for category, patterns in POLICY_PATTERNS.items():
        if any(re.search(pattern, normalized) for pattern in patterns):
            return category

    return None


def check_policy_guardrail(query: str) -> bool:
    """Return True when a student asks for an individual policy decision."""
    return classify_policy_request(query) is not None

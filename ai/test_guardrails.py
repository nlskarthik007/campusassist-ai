from ai.guardrails import check_policy_guardrail

# These questions should be refused.
refusal_queries = [
    "Am I eligible for a scholarship?",
    "Can I qualify for financial aid?",
    "Please approve my fee waiver.",
    "Can you waive my late fee?",
    "Change my grade.",
    "Please make an exception for me.",
    "Will I get a scholarship?",
]

# These questions should be allowed.
allowed_queries = [
    "What are the scholarship eligibility criteria?",
    "When is the semester fee deadline?",
    "What is the late fee amount?",
    "How do grade appeals work?",
    "What documents are needed for a scholarship?",
    "Where can I contact the finance department?",
    "I want to appeal my grade.",
    "How do I appeal my grade?",
    "How do I apply for a fee waiver?",
]

for query in refusal_queries:
    assert check_policy_guardrail(query), (
        f"Expected refusal for: {query}"
    )

for query in allowed_queries:
    assert not check_policy_guardrail(query), (
        f"Unexpected refusal for: {query}"
    )

print("All guardrail tests passed!")

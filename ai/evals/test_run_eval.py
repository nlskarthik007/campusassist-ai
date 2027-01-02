from ai.evals.run_eval import abstention_matches, citation_ids_are_valid


def test_abstention_accuracy_uses_expected_answerability_labels():
    assert abstention_matches("refused_policy", "insufficient_or_stale")
    assert abstention_matches("fallback_links", "refused_policy")
    assert not abstention_matches("answered", "insufficient_or_stale")


def test_citation_id_validity_requires_campus_source_membership():
    valid_ids = {"hyd-fee-current", "hyd-helpdesk"}

    assert citation_ids_are_valid({"hyd-fee-current"}, valid_ids)
    assert citation_ids_are_valid(set(), valid_ids)
    assert not citation_ids_are_valid(
        {"hyd-fee-current", "vizag-fee-current"},
        valid_ids,
    )

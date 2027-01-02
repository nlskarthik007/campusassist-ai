
"""Evaluate CampusAssist AI status and citation correctness."""

import json
import sys
from datetime import date
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]

if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ai.ingestion import prepare_documents  # noqa: E402
from ai.service import (  # noqa: E402
    _resolve_fallback_citations,
    answer_query,
)

# Fixed evaluation date makes benchmark results reproducible.
EVALUATION_DATE = date(2026, 12, 28)


def abstention_matches(expected_status: str, actual_status: str) -> bool:
    """Treat every expected non-answer state, including outage links, as abstention."""
    expected_abstention = expected_status != "answered"
    actual_abstention = actual_status != "answered"
    return expected_abstention == actual_abstention


def citation_ids_are_valid(
    actual_ids: set[str],
    valid_ids: set[str],
) -> bool:
    """Check citation IDs against current campus sources, not factual entailment."""
    return actual_ids.issubset(valid_ids)


def main() -> None:
    data_dir = ROOT_DIR / "data"
    eval_dir = Path(__file__).resolve().parent

    docs = json.loads(
        (data_dir / "sample_docs.json").read_text(encoding="utf-8")
    )
    fallback_links = json.loads(
        (data_dir / "fallback_links.json").read_text(encoding="utf-8")
    )
    benchmark = json.loads(
        (eval_dir / "benchmark.json").read_text(encoding="utf-8")
    )

    passed_cases = 0
    evaluated_cases = 0
    skipped_cases = 0
    total_checks = 0
    passed_checks = 0
    abstention_cases_passed = 0
    citation_id_cases_passed = 0
    citation_ids_seen = 0
    citation_ids_valid = 0

    print(f"Benchmark entries: {len(benchmark)}")
    for case in benchmark:
        case_id = case["id"]

        # Database outages are tested by the backend circuit breaker.
        if case.get("simulate_db_down"):
            print(f"\n[SKIP] {case_id}: handled by backend")
            skipped_cases += 1
            continue

        evaluated_cases += 1

        active_docs = prepare_documents(
            docs=docs,
            campus_id=case["campus_id"],
            today=EVALUATION_DATE,
        )
        result = answer_query(
            campus_id=case["campus_id"],
            query=case["query"],
            docs=docs,
            fallback_links=fallback_links,
            simulate_llm_down=case.get("simulate_llm_down", False),
            today=EVALUATION_DATE,
        )

        actual_ids = {citation.doc_id for citation in result.citations}
        expected_ids = set(case.get("expected_citations", []))
        forbidden_ids = set(case.get("forbidden_citations", []))
        abstention_ok = abstention_matches(
            expected_status=case["expected_status"],
            actual_status=result.status,
        )

        valid_citation_ids = {
            str(doc["doc_id"])
            for doc in active_docs
            if doc.get("doc_id") is not None
        }
        if result.status == "fallback_links":
            valid_citation_ids = {
                citation.doc_id
                for citation in _resolve_fallback_citations(
                    campus_id=case["campus_id"],
                    fallback_links=fallback_links,
                    active_docs=active_docs,
                    today=EVALUATION_DATE,
                )
            }

        citation_id_ok = citation_ids_are_valid(
            actual_ids=actual_ids,
            valid_ids=valid_citation_ids,
        )
        abstention_cases_passed += int(abstention_ok)
        citation_id_cases_passed += int(citation_id_ok)
        citation_ids_seen += len(result.citations)
        citation_ids_valid += sum(
            citation.doc_id in valid_citation_ids
            for citation in result.citations
        )

        case_checks = []

        # Check 1: Response status.
        status_ok = result.status == case["expected_status"]
        case_checks.append(("status", status_ok))

        # Check 2: Expected answer-versus-abstention classification.
        case_checks.append(("abstention classification", abstention_ok))

        # Check 3: Citation IDs belong to current campus sources or fallback links.
        case_checks.append(("citation-ID validity", citation_id_ok))

        # Check 4: Required citations.
        missing_ids = expected_ids - actual_ids
        citations_ok = not missing_ids

        # If the expected list is explicitly empty, no citations are allowed.
        if "expected_citations" in case and not expected_ids:
            citations_ok = len(actual_ids) == 0

        case_checks.append(("expected citations", citations_ok))

        # Check 5: Forbidden citations must never appear.
        leaked_ids = forbidden_ids & actual_ids
        forbidden_ok = not leaked_ids
        case_checks.append(("forbidden citations", forbidden_ok))

        total_checks += len(case_checks)
        passed_checks += sum(1 for _, ok in case_checks if ok)

        case_passed = all(ok for _, ok in case_checks)

        if case_passed:
            passed_cases += 1

        marker = "PASS" if case_passed else "FAIL"

        print(f"\n[{marker}] {case_id}")
        print(f"  Status: {result.status}")
        print(f"  Citations: {sorted(actual_ids)}")

        if missing_ids:
            print(f"  Missing expected citations: {sorted(missing_ids)}")

        if leaked_ids:
            print(f"  Forbidden citations found: {sorted(leaked_ids)}")

        # Extra citations are reported for analysis, not automatically failed.
        extra_ids = actual_ids - expected_ids - forbidden_ids

        if extra_ids:
            print(f"  Additional citations to review: {sorted(extra_ids)}")

        for check_name, ok in case_checks:
            print(f"  {'PASS' if ok else 'FAIL'}: {check_name}")

    print("\n" + "=" * 45)
    print("CAMPUSASSIST AI EVALUATION SUMMARY")
    print("=" * 45)
    print(f"Cases passed: {passed_cases}/{evaluated_cases}")
    print(f"Checks passed: {passed_checks}/{total_checks}")
    print(f"Cases skipped: {skipped_cases}")

    if evaluated_cases:
        case_accuracy = passed_cases / evaluated_cases * 100
        abstention_accuracy = (
            abstention_cases_passed / evaluated_cases * 100
        )
        print(f"Case accuracy: {case_accuracy:.1f}%")
        print(
            f"Abstention accuracy: {abstention_cases_passed}/"
            f"{evaluated_cases} ({abstention_accuracy:.1f}%)"
        )

    if citation_ids_seen:
        citation_id_accuracy = citation_ids_valid / citation_ids_seen * 100
        print(
            f"Citation-ID validity: {citation_ids_valid}/{citation_ids_seen} "
            f"({citation_id_accuracy:.1f}%)"
        )
    else:
        print("Citation-ID validity: N/A (no citations returned)")

    print(
        "Semantic citation faithfulness: NOT MEASURED; valid IDs do not "
        "prove that claims are supported by cited text."
    )

    if total_checks:
        check_accuracy = passed_checks / total_checks * 100
        print(f"Check accuracy: {check_accuracy:.1f}%")

    if passed_cases == evaluated_cases:
        print("\nALL EVALUATED CASES PASSED!")
    else:
        print("\nSOME EVALUATION CASES FAILED.")
        sys.exit(1)


if __name__ == "__main__":
    main()

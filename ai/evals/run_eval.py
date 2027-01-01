
"""Evaluate CampusAssist AI status and citation correctness."""

import json
import sys
from datetime import date
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]

if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ai.service import answer_query  # noqa: E402

# Fixed evaluation date makes benchmark results reproducible.
EVALUATION_DATE = date(2026, 12, 28)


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

    for case in benchmark:
        case_id = case["id"]

        # Database outages are tested by the backend circuit breaker.
        if case.get("simulate_db_down"):
            print(f"\n[SKIP] {case_id}: handled by backend")
            skipped_cases += 1
            continue

        evaluated_cases += 1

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

        case_checks = []

        # Check 1: Response status.
        status_ok = result.status == case["expected_status"]
        case_checks.append(("status", status_ok))

        # Check 2: Required citations.
        missing_ids = expected_ids - actual_ids
        citations_ok = not missing_ids

        # If the expected list is explicitly empty, no citations are allowed.
        if "expected_citations" in case and not expected_ids:
            citations_ok = len(actual_ids) == 0

        case_checks.append(("expected citations", citations_ok))

        # Check 3: Forbidden citations must never appear.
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
        print(f"Case accuracy: {case_accuracy:.1f}%")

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

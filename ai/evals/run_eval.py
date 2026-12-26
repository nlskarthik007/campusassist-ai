"""Placeholder evaluation runner for CampusAssist AI (Member 2)."""

import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ai.service import answer_query  # noqa: E402


def main() -> None:
    data_dir = ROOT_DIR / "data"
    eval_dir = Path(__file__).resolve().parent

    docs = json.loads((data_dir / "sample_docs.json").read_text(encoding="utf-8"))
    fallback_links = json.loads((data_dir / "fallback_links.json").read_text(encoding="utf-8"))
    benchmark = json.loads((eval_dir / "benchmark.json").read_text(encoding="utf-8"))

    passed = 0
    for case in benchmark:
        if case.get("simulate_db_down"):
            print(f"[SKIP] {case['id']} (backend circuit breaker case)")
            continue

        result = answer_query(
            campus_id=case["campus_id"],
            query=case["query"],
            docs=docs,
            fallback_links=fallback_links,
            simulate_llm_down=case.get("simulate_llm_down", False),
        )
        ok = result.status == case["expected_status"]
        marker = "PASS" if ok else "FAIL"
        if ok:
            passed += 1
        print(
            f"[{marker}] {case['id']}: got={result.status} "
            f"expected={case['expected_status']} citations={len(result.citations)}"
        )

    evaluated = sum(1 for c in benchmark if not c.get("simulate_db_down"))
    print(f"\nSummary: {passed}/{evaluated} AI-layer benchmark cases matched expected status.")


if __name__ == "__main__":
    main()

from copy import deepcopy
from datetime import date

from ai.ingestion import load_json_file
from ai.service import _resolve_fallback_citations

TODAY = date(2026, 12, 28)

fallback_links = load_json_file("data/fallback_links.json")

# 1. Hyderabad receives only its own valid links.
hyd_citations = _resolve_fallback_citations(
    campus_id="hyd_main",
    fallback_links=fallback_links,
    active_docs=[],
    today=TODAY,
)

assert len(hyd_citations) == 3
assert all(c.doc_id.startswith("hyd-") for c in hyd_citations)

# 2. Vizag receives only its own valid links.
vizag_citations = _resolve_fallback_citations(
    campus_id="vizag_main",
    fallback_links=fallback_links,
    active_docs=[],
    today=TODAY,
)

assert len(vizag_citations) == 1
assert vizag_citations[0].doc_id == "vizag-portal-helpdesk"

# 3. Unknown campus must not receive another campus's links.
unknown_citations = _resolve_fallback_citations(
    campus_id="unknown_campus",
    fallback_links=fallback_links,
    active_docs=[],
    today=TODAY,
)

assert unknown_citations == []

# 4. Inactive link must be rejected.
inactive = deepcopy(fallback_links["hyd_main"][0])
inactive["is_active"] = False

assert _resolve_fallback_citations(
    "hyd_main", {"hyd_main": [inactive]}, [], TODAY
) == []

# 5. Expired link must be rejected.
expired = deepcopy(fallback_links["hyd_main"][0])
expired["expiry_date"] = "2026-12-27"

assert _resolve_fallback_citations(
    "hyd_main", {"hyd_main": [expired]}, [], TODAY
) == []

# 6. Future-effective link must be rejected.
future = deepcopy(fallback_links["hyd_main"][0])
future["effective_date"] = "2027-01-01"

assert _resolve_fallback_citations(
    "hyd_main", {"hyd_main": [future]}, [], TODAY
) == []

# 7. Non-HTTPS link must be rejected.
unsafe_url = deepcopy(fallback_links["hyd_main"][0])
unsafe_url["url"] = "http://example.com/portal"

assert _resolve_fallback_citations(
    "hyd_main", {"hyd_main": [unsafe_url]}, [], TODAY
) == []

# 8. Missing required field must be rejected.
missing_title = deepcopy(fallback_links["hyd_main"][0])
del missing_title["title"]

assert _resolve_fallback_citations(
    "hyd_main", {"hyd_main": [missing_title]}, [], TODAY
) == []

# 9. Malformed date must be rejected.
invalid_date = deepcopy(fallback_links["hyd_main"][0])
invalid_date["effective_date"] = "not-a-date"

assert _resolve_fallback_citations(
    "hyd_main", {"hyd_main": [invalid_date]}, [], TODAY
) == []

# 10. Flat list must not accept links without an explicit campus ID.
unscoped_link = deepcopy(fallback_links["hyd_main"][0])

assert _resolve_fallback_citations(
    "hyd_main", [unscoped_link], [], TODAY
) == []

print("ALL 10 FALLBACK VALIDATION TESTS PASSED!")

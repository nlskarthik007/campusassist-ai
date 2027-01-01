# Pitch Deck & Demo Assets

**Owner:** Member 3 (`feat/frontend-ui`)

Complete presentation package for **The Unforeseen | Chubb AI Case Competition** — CampusAssist AI (Option A: Retrieval-Grounded Answer Assistant).

## Contents
- [`round1_slides.md`](./round1_slides.md) — 9-slide Round 1 pitch deck template (Marp-ready Markdown)
- [`round2_twist_backup.md`](./round2_twist_backup.md) — **Exactly 2 slides** for the Round 2 twist backup
- [`demo_script.md`](./demo_script.md) — 2-minute live walkthrough script (Scenario 1, Scenario 2, stale, outage fallback, admin)
- Screenshots of all 4 response states (saved directly in this folder):
  - `answered.png`
  - `refused_policy.png`
  - `insufficient_or_stale.png`
  - `fallback_links.png`

The screenshots are captured from the running application in Mock mode and
include a visible `mock` badge. Their citations, contacts, and `campus.edu`
links are illustrative fixtures, not proof of live API output or real
institution-owned resources. The current live fallback data has fewer than
three links for Visakhapatnam and Bengaluru. The screenshots predate the
current demo-resource labels and may still show older "verified" wording;
rely on the visible mock label and treat all resource details as illustrative
and unverified.

## Rendering Slides
You can present `round1_slides.md` and `round2_twist_backup.md` directly with [Marp CLI](https://github.com/marp-team/marp-cli) (`npx @marp-team/marp-cli docs/pitch_deck/round1_slides.md --pdf`) or VS Code's Marp extension, or import into Google Slides / PowerPoint.

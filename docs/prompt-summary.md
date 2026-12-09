# Prompt summary — visualization project

Seojin Park · "Four colors, one at a time" (map coloring, step by step)

## Tool and models

- **Tool:** Claude Code, cloud sessions working directly in the GitHub repository
  `juuck14/map-viz`.
- **Models:** Claude Opus 5.5 in sessions 1 and 2. Session 3 started on Claude Opus 5.5
  and was switched to Claude Sonnet 5.5.
- **Total:** 3 sessions, 25 typed messages (6, 5 and 14), counted on Nov 30.
- The full prompt log is not included. Prompts below are summarized, not verbatim.

## Sessions

| # | Dates | Messages | Purpose of the prompts |
|---|---|---|---|
| 1 | Oct 28–29 | 6 | Read the proposal and course files and plan. Build the Nov 1 demo (manual coloring, graph view, greedy, backtracking). Then: make the maps far more varied and less ugly, visualize the computation, add algorithms. |
| 2 | Nov 14–17 | 5 | "You can't learn anything from this page. Show the inner mechanism so it clicks at a glance; rebuild it almost from scratch." Then publish to GitHub Pages and package the demo zip. |
| 3 | Nov 29–30 | 14 | Add the anonymized course notices. Ask what the presentation needs. Cut the text; remove sections 9 (peeling) and 8 (Kempe); add an "About this page" section; write a talk script and a site guide. |

## How the interaction was structured

- **First prompt:** the proposal and course files, with "read these and think about how to
  proceed". The AI proposed the plan (single HTML file, algorithms recorded as step traces,
  an independent checker, an AI-use log), and I approved it.
- **Continuing:** each later session started from my reaction to the page on screen, not
  from a code request. The AI diagnosed the problem from screenshots and proposed changes.
- **When it stalled:** on Nov 14 the page worked but taught nothing. Instead of patching,
  I asked for a rebuild around one question: what does the computation look like?
- **Handoff:** the repository carries the state between sessions: README, `docs/ai-log.md`
  (decisions, errors found, open items), and the tests.
- **Verification criteria:** every step of every run is re-checked against a neighbor list
  the page never uses; claims printed on the page are tests; bugs are planted to make sure
  the tests can fail; a headless browser runs every figure in light, dark and phone width.

## What the AI did and what I did

| | AI | Me |
|---|---|---|
| Code | All of it: algorithms, map generator, figures, build | — |
| Tests and checks | Wrote the tests, the checker, the palette checks, the mutation runs | Required an independent checker in the proposal |
| Text | First drafts of all page text | Asked for the cuts; edited the About section |
| Design | Proposed the stripe language and the search-tree view | Rejected the control-panel version; chose what to keep and cut |
| Math | Traced the small example runs | Topic and proposal; hand re-tracing still to do |

## Errors found in AI output (examples)

Full list in `docs/ai-log.md`.

- Kempe-chain repair never ran on any map, because the first design could never get stuck.
  Found by measuring, then redesigned.
- Forward checking with "most constrained first" never backtracked, so its benefit was
  invisible. Fixed by also running it in backtracking's fixed order.
- The first palette failed the color-vision check (two colors too close).
- Section 7's text said all three searches used the same order; one picks its own.
- Several layout bugs (edges outside the map, regions poking out from their dots) found
  on screenshots.

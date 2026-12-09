# Four colors, one at a time — visualization note

Seojin Park · AIM.60003 · Final submission, Dec 10, 2026\
Page: https://juuck14.github.io/map-viz/ (or `index.html`: one file, works offline) ·
Source: https://github.com/juuck14/map-viz

## 1. Goal

The Four Color Theorem says a valid coloring exists. It does not say how to find one.
The page shows that finding a coloring is a search, and draws *why* a search succeeds,
gets stuck, or wastes work. The reader should leave with one idea: looking ahead turns
9,254 tries into 30 on the same map.

## 2. Mathematical content

- **Map to graph.** Regions become vertices. Two regions are adjacent only if they share
  a border segment; touching at a point does not count (§1, "Four corners").
- **Lower bound.** An odd ring around a center (the wheel W₅) cannot be 3-colored: the ring
  must alternate two colors, and five is odd (§2).
- **Algorithms.** Greedy in a fixed order, DSATUR ("most cornered first"), backtracking,
  forward checking, and forward checking with the most-constrained region first. The
  playground also has peeling (smallest-last) and local search.
- **Wasted search.** A branch is *wasted* if some uncolored region already had no color
  left when the branch was grown. Forward checking's tree equals backtracking's tree with
  every branch below such a doomed choice removed.

What each claim rests on:

| Claim | Status |
|---|---|
| W₅ is not 3-colorable | Argued on the page; also checked by brute force in the tests |
| Each run on the page is a valid run of its algorithm | Computed; every step re-checked against an independent neighbor list (207 tests) |
| Forward-checking tree = backtracking tree minus wasted branches | Checked node for node on 63 runs; not written up as a proof |
| 9,254 / 77 / 30 tries in §7 | Computed for one map and one order; not a general rate |
| The Four Color Theorem itself | Cited, not proved or used |

## 3. Audience

People who know the Four Color Theorem by name but have no graph theory. No formulas are
needed. Everything is shown with one visual language: a region is **bare** while all four
colors are open, **striped** with the colors it can still take, and **dead** (dark, red
hatching) when none are left. A color "flies" across each border when a region is colored.

## 4. Prompts and steps

Built with Claude Code (cloud) in three sessions, 25 typed messages in total (see the
prompt summary for dates, models and purposes).

1. **Oct 28–29.** Plan from the proposal; first demo (manual coloring, graph view, greedy,
   backtracking). Then generated maps and seven algorithms.
2. **Nov 14–17.** My critique: the page was a control panel that taught nothing. Rebuilt it
   as a story of eight figures around the stripes and the red "wasted" branches. Published
   on GitHub Pages.
3. **Nov 29–30.** Cut the text by two thirds, removed two sections (peeling, Kempe), added
   the "About this page" section and a talk script.

The AI wrote all code, tests and first text drafts. I chose the topic, wrote the proposal,
judged each version on screen, and decided what to rebuild, keep and cut.

## 5. Things to think about

- **Examples are selected.** The maps are generated, then searched seed by seed until each
  lesson happens (greedy gets stuck, DSATUR finishes). The page shows that these things
  *can* happen, not how often.
- **Seeing versus being told.** "Stuck" was unclear as a paragraph and clear once the region
  visibly lost its stripes. Most of the work was finding that picture.
- **Checking AI code.** Tests compare every step with a neighbor list the page never uses,
  and bugs planted on purpose were caught. Two that were not caught turned out to change
  nothing. A passing test suite still needs someone to ask what it does not test.
- **Not yet done.** The small example runs were traced by the AI, not yet by hand, and the
  page has not been tried on a reader from the target audience.

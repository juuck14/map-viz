# Four colors, one at a time — visualization note

Seojin Park · AIM.60003 · Final submission, Dec 10, 2026\
Page: https://juuck14.github.io/map-viz/ (or `index.html`: one file, works offline) ·
Source: https://github.com/juuck14/map-viz

## 1. Goal

The Four Color Theorem says a valid coloring exists, not how to find one. The page draws
*why* a search succeeds, gets stuck or wastes work, where the rules of thumb fail, how the
cost grows with the map, and why four colors always suffice.

## 2. Mathematical content

- **Map to graph** (§1). **Lower bound:** an odd ring around a center needs four colors (§2).
- **Algorithms** (§4–§8): greedy, DSATUR, backtracking, forward checking, most constrained
  first. A branch is *wasted* if some region was already dead when it grew.
- **Where heuristics fail** (§6): DSATUR picks *where* well but takes the first free color.
  On one map that choice dooms it at step 12; no region runs out until step 17. Three
  mutually touching regions are left with two colors (§2's argument on a triangle).
- **Cost** (§9): greedy ~n, DSATUR ~n², searches up to 4ⁿ. Measured on random maps, every
  search hits a wall; looking ahead moves it from about 35 regions to 50 to 280. 3 colors
  are NP-complete on maps; 4 can be found in ~n² steps; 5 and 6 in ~n.
- **Proof idea** (§10): Euler gives a region with ≤ 5 neighbors; peel and put back (6
  colors); Kempe chains (4 neighbors: always works); the gap at 5; Appel–Haken's
  unavoidable, reducible configurations.

| Claim | Status |
|---|---|
| Each run on the page, and each §6 and §10 step | Computed; re-checked against an independent neighbor list (262 tests) |
| §6 "doomed from step 12" | Exact search, and brute force in the tests |
| Forward checking = backtracking minus wasted branches | Checked node for node on 63 runs; not proved |
| §9 curves | Measured on random Voronoi maps; not a worst-case bound |
| Results from the literature (§6, §9, §10) | Cited. Some confirmed in sources; 1,936, 633 and the quadratic time not yet |
| The Four Color Theorem | Cited; only its idea is shown |

## 3. Audience

People who know the theorem by name but no graph theory. One visual language: a region is
**bare** while all four colors are open, **striped** with the colors it can still take, and
**dead** (red hatching) when none are left.

## 4. Prompts and steps

Claude Code (cloud), four sessions, 27 typed messages (see the prompt summary).

1. **Oct 28–29.** Plan, first demo, generated maps, seven algorithms.
2. **Nov 14–17.** My critique: a control panel that taught nothing. Rebuilt around stripes.
3. **Nov 29–30.** Text cut by two thirds; two sections removed; "About" added.
4. **Dec 9.** Feedback: no complexity, no failure cases, no proof. Added §6, §9 and §10.

The AI wrote the code, tests and first drafts. I chose the topic, judged each version, and
decided what to rebuild, keep and cut.

## 5. Things to think about

- **Measure before writing.** DSATUR never failed on the first eight maps, and the "fast"
  search turned out to explode at 280 regions. Both claims came from data, not intuition.
- **Doomed is not dead.** The hard part of coloring is invisible locally: every region can
  still have options while the whole is already impossible.
- **Selected examples.** The maps were searched seed by seed; §9 shows how often.
- **Not yet done.** Hand-tracing the small runs; testing on a reader from the audience.

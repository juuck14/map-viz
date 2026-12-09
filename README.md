# Four colors, one at a time

An interactive, self-contained web page for people who have heard of the Four Color
Theorem but have little background in graph theory. It does not just replay algorithms:
it draws *why* they succeed or fail.

**Live: <https://juuck14.github.io/map-viz/>**, or open `dist/index.html` in any browser.
It is one file with no dependencies and no network access.

Every push to `main` rebuilds the page, runs the tests, and publishes it to GitHub Pages
(`.github/workflows/pages.yml`). If the tests fail, nothing is published.

Proposal and course material: [`ref/`](ref/). Course notices and assignment briefs, anonymized: [`ref/notice/`](ref/notice/).

## The idea

Every figure uses one visual language:

- An uncolored region stays **bare** while all four colors are open.
- Once a neighbor takes a color, the region is **striped** with the colors it can still take.
- When a region is colored, its color **flies across each border**, and each neighbor that
  loses the color drops that stripe.
- A region with no stripes left is **dead**: dark, hatched red, with arrows from the
  neighbors that block each color.

With this, the trap greedy walks into, DSATUR's rule, and the waste in backtracking are
visible on the map before any text explains them.

## What it shows

The page is a story in eleven sections. Each has one figure for one mechanism.

| § | Section | What the figure shows |
|---|---|---|
| 1 | The rule | Paint a map. Clashing borders light up. A slider morphs the map into its graph: regions shrink into dots, and borders become edges. |
| 2 | Why three colors are not enough | Five around one with three colors. “Show why” draws the odd ring and the forced alternation. |
| 3 | Every choice takes options away | Paint with stripes and pulses on. Regions die, with blame arrows. |
| 4 | Greedy | Step through greedy and watch L lose its stripes. At the dead end, arrows show the step each blocking color was set. The timeline marks the steps where L was already dead. |
| 5 | Most cornered first | Greedy and DSATUR side by side on the same 32-region map. Greedy dies; DSATUR finishes. |
| 6 | Where most cornered first goes wrong | DSATUR on "Blind spot". It takes the first free color at step 12, and from then on the map cannot be finished, although no region runs out until step 16. Three regions that all touch each other are left with two colors. A tab replays the run with the other color, and DSATUR finishes. A note lists what each rule promises. |
| 7 | Backtracking | The map and a growing search tree, in sync. Branches grown while some region was already dead are red. Click a branch to jump there. |
| 8 | Most of the search was wasted | Three searches race on one map, with trees drawn at the same scale: plain backtracking (9,254 tries, 9,177 wasted), forward checking (77), and most-cornered-first forward checking (30). |
| 9 | How the cost grows | Measured on random maps of 10 to 400 regions: median tries of the three searches, and how often greedy and DSATUR get stuck. Every search hits a wall; looking ahead moves it (from about 35 regions to 50 to 280). Notes give the work per method and how hard 2 to 6 colors are. |
| 10 | Why four colors are always enough | The proof's idea, run on a map: Euler's bound, peeling, and putting regions back with Kempe chains (one blocked, one open). Then the gap at five neighbors and the 1976 proof. |
| 11 | Playground | Six methods on nine maps, with orders, the search tree, and step explanations. |

Below the sections, **About this page** sums up what the course presentation asks for:
audience, message, why a picture helps, the look, the workflow, where it stalled, what is
checked, and how AI was used.

Section 8 rests on a fact the tests check node for node: forward checking's search tree
is exactly backtracking's tree with every branch below a doomed choice removed.

## Maps

Nine generated maps, from 6 to 62 regions:

| Map | What it shows |
|---|---|
| Four corners | Four regions meet at a single point; touching at a point does not make regions neighbors. |
| Five around one | An odd ring around a center: four colors are necessary. |
| Greedy trap | Alphabetical greedy gets stuck; backtracking repairs it. |
| Continent | 32 regions. Some orders get greedy stuck, and an unlucky order costs backtracking hundreds of backtracks. |
| Archipelago | Several islands, including a region that is an island of its own. |
| Ragged coast | Long, thin coastal regions around a crowded middle. |
| Isthmus | Two lands joined by a single region. |
| Blind spot | 28 regions. DSATUR gets stuck: one early color dooms it several steps before any region runs out. |
| Patchwork | 62 small regions, where plain backtracking can run out of steps. |

`tools/generate-maps.mjs` builds them:

1. Poisson-disc points become Voronoi cells.
2. Noise decides which cells are land.
3. Regions grow from seeds across the land, at uneven speeds and with noisy costs.
4. Enclaves and slivers are merged away. For the "Four corners" effect, a short border is
   squeezed to a single point.
5. Every border between two faces (a region or the sea) is one shared arc: smoothed,
   roughened and simplified once, so both neighbors use exactly the same line.
6. Seeds are searched until each map shows the behavior its note describes.

The output, `src/maps-data.js` (about 120 KB), is committed. Regenerating needs the dev
dependency `d3-delaunay`:

```bash
npm install
```

```bash
npm run generate
```

`npm run generate -- blindspot` regenerates one map and keeps the others.

The §9 measurements, `src/growth-data.js`, are committed too. `node tools/growth.js`
(about a minute) regenerates them.

## Structure

```
src/core.js         map geometry, neighbors from shapes, algorithm traces, options/dead/waste analysis (no DOM; runs in Node)
src/checker.js      independent checker: uses the generator's neighbor list
src/maps-data.js    the generated maps (arcs, regions, recorded neighbors)
src/view-map.js     MapView: SVG map with stripes, pulses, arrows, chains, map-to-graph morph
src/view-tree.js    TreeView: canvas search tree, with wasted branches in red
src/player.js       step player with a timeline strip of the whole run
src/page.js         the eleven sections, wired from the pieces above (and the §9 charts)
src/growth-data.js  measurements on random maps for §9 (generated by tools/growth.js)
src/style.css       styles (light and dark)
src/index.html      page text and template
build.js            inlines everything into dist/index.html
tools/generate-maps.mjs   the map generator
tools/growth.js     the §9 experiment: random Voronoi maps, tries and stuck runs per size
tools/smoke.js      headless-browser smoke test and screenshots
test/               node:test suites
docs/ai-log.md      log of AI use, errors found and fixes (for the report)
docs/talk-script.md  what to do and say in the 4-minute demo, section by section
docs/site-guide.md   what every part of the page shows and how it behaves
```

## Checking

```bash
npm run build
```

```bash
npm test
```

The tests cover:

- **Map geometry.** Every region is a simple polygon, no two borders cross, regions do not
  overlap, and labels sit inside their regions.
- **Neighbors.** The neighbors found from the drawn shapes match the neighbors the
  generator recorded from its Voronoi cells, point contacts included.
- **Every step of every run.** Runs cover every map, three fixed orders and six random
  orders. Each step is re-checked against the generator's neighbor list:
  - no clash ever appears, except in local search, where the clash count is recomputed
    at each step;
  - the listed free colors are right, and the lowest one is taken;
  - "stuck" really means stuck;
  - a Kempe chain is a closed two-colored group, and swapping it frees the promised color;
  - forward checking's lists are exactly the colors still allowed;
  - every finished coloring is complete and proper.
- **Selection rules.** Each algorithm's choice follows its rule: DSATUR's, "most
  constrained first", peeling's fewest-neighbors rule, and Euler's bound of 5.
- **Claims made on the page.** "Five around one" is not 3-colorable (brute force), and the
  behaviors promised in the map notes really happen.
- **Hand-traced runs.** Small runs traced by hand are compared step by step.
- **What the page claims.** Option sets and dead regions match the checker's neighbors.
  Forward checking's tree equals backtracking's tree minus the wasted branches, node for
  node, on 63 runs. Each section's example does what its text says: L dies two steps
  after it is doomed, greedy fails and DSATUR finishes on Continent, more than 95% of the
  §8 backtracking run is wasted.
- **The new sections (§6, §9, §10).**
  - "Can this still be finished?" agrees with brute force.
  - On Blind spot, DSATUR is doomed from step 12 (brute force), no region runs out before
    step 16, the trapped regions all touch each other, and the other color lets DSATUR
    finish.
  - The promises in §6: greedy succeeds on every map in a color-by-color order, and DSATUR
    uses two colors on grids and even rings.
  - The try counter agrees with the recorded searches, and the stored §9 numbers match a
    fresh run for the small sizes.
  - Every map has at most 3n − 6 borders. In the proof's run, each peeled region is the
    most connected one with at most five neighbors left, every chain is a closed
    two-colored group, blocked and open chains are what they say, and every swap keeps the
    coloring proper.
- **Build.** `dist/index.html` must match the sources.

The smoke test drives every figure in light mode, dark mode and at phone width. It runs
every method on every map in the playground and fails on any page error.
It needs Playwright:

```bash
node tools/smoke.js screenshots
```

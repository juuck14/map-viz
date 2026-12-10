# AI use log

Notes for the final report (due Dec 10): prompt summary, structure of the AI interaction,
errors found in AI output and how they were fixed. Newest entries at the bottom.

## 2026-10-28 — session 1: plan and first demo build

**Tool:** Claude Code (cloud session) working in this repository.

**Prompts (summary, not verbatim).**

1. Move the four course files into `ref/`, read them, and think about how to proceed.
   The AI summarized the proposal, the syllabus, the lecture slides, and the TA notice.
   It proposed a plan: single-file HTML, algorithms recorded as step traces, maps with
   automatic neighbor detection, an independent checker, and this log.
2. "Go ahead." The AI built the Nov 1 demo scope: manual coloring, graph view, greedy and
   backtracking step by step. It also built DSATUR, which the proposal had planned for
   after the demo.

**Design decisions made in this session.**

- **Maps are authored as letter grids.**
  - Corners are jittered and borders smoothed with Chaikin's corner cutting. Each border
    chain between junctions is smoothed on its own, so both sides of a border stay
    identical.
  - Neighbors come from the polygons: borders must overlap along a segment of positive
    length.
  - The checker reads neighbors from the grid instead, so the two methods check each other.
- **Algorithms output full traces.** Each step stores a complete snapshot, so the page can
  step backwards for free.
- **Palette.** Four colors from the reference palette, chosen by running the dataviz
  palette validator on every 4-color subset.
  - All pairs are tested, not just adjacent ones, because any two colors can touch on a
    map.
  - Blue, yellow, pink and green is one of only two subsets that pass every check in both
    light and dark mode.
  - Numbers inside regions give a second cue besides color.

**Errors found in AI-generated work and how they were fixed.**

1. **Graph edges bulged outside the map** on "Greedy trap" (H–F, I–J). Each edge was one
   quadratic curve forced through the border midpoint, which overshoots. It was replaced
   by two cubic pieces (Catmull-Rom style). Found by looking at screenshots.
2. **Small map on phones.** The SVG framed the whole grid, including the sea margin. The
   frame was cropped to the land. Found on the 390 px screenshot.
3. **Badge widths were estimated** from the character count, which breaks when fonts grow
   on small screens. Widths are now measured from the rendered text.
4. **The first palette guess** (blue, orange, aqua, pink) failed the normal-vision
   separation check: orange vs pink had ΔE 12.9, below the floor of 15. It was replaced as
   described above.
5. **The test command** `node --test test/` fails on Node 22, because a directory is not
   accepted. It was replaced by a glob.
6. **A weak mutation check.** To make sure the tests can fail, bugs were planted in a copy
   of `core.js`. "Make the minimum shared length negative" was *not* caught. On inspection
   this was not a hole in the tests: point contacts are rejected by the collinearity test,
   not by the length threshold. A sharper mutation ("any shared corner makes two regions
   neighbors") was caught. Four other planted bugs were caught as well: greedy taking the
   highest color, backtracking forgetting tried colors, a wrong DSATUR tie-break, and
   ignoring one neighbor.

**Still to do by a human.**

- [ ] Re-trace the golden examples in `test/golden.test.js` **by hand on paper**. The
      proposal promises this, and so far only the AI has traced them.
- [ ] Try the page with one or two people from the target audience. Note where they get
      confused.
- [ ] Decide what to submit on Nov 1: the `dist/index.html` file, a link, or both.

## 2026-10-29 — session 2: generated maps, seven algorithms, process views

**Prompt (summary).** The maps should be far more complex and varied; the current maps are
ugly; can the computation itself be visualized; can more algorithms be added?

**What changed.**

- **Generated maps.**
  - The hand-drawn letter-grid maps were replaced by a generator (`tools/generate-maps.mjs`).
    It works from Voronoi cells of Poisson-disc points, with noise-based land and regions
    grown at uneven speeds.
  - There are eight maps, from 6 to 62 regions: one island, an archipelago, a ragged coast,
    two lands joined by an isthmus, and a dense patchwork.
  - The lesson maps are found by seed search. "Five around one" must form a wheel. The
    "Greedy trap" must get alphabetical greedy stuck and be repaired by backtracking.
- **New look.**
  - Atlas style: ocean gradient with shallow-water bands, land shadow, paper grain,
    smoothed shared borders (thin inside, stronger at the coast), and labels sized to
    each region.
  - The palette is a muted 4-color set chosen with the dataviz validator, separately for
    light and dark mode.
- **Seven algorithms:** Greedy, DSATUR, Peeling (smallest-last), Kempe chains (greedy with
  Kempe-chain repairs), Backtracking, Forward checking (fixed order or "most constrained
  first"), and Local search (min-conflicts).
- **"Under the hood".**
  - A timeline of every region's color at every step.
  - A growing search tree for the backtracking variants.
  - Free colors per decision, neighbors left per removal (with Euler's bound), and
    clashes over time.
  - On the map: Kempe chains, forward-checking eliminations, "colors left" squares,
    peeled-off regions, and markers where regions touch at a point.
- **Checker.** The checker now uses the neighbor list the generator records from the
  Voronoi cells, independent of the page's shape-based neighbor detection.

**Errors and wrong turns found in AI-generated work, and fixes.**

1. **Kempe chains never fired.** The first design was "peel, then color back with Kempe
   swaps when stuck". Measuring showed that on every map peeling never removes a region
   with more than 3 neighbors left. So coloring back never gets stuck, and the Kempe code
   never ran. It was redesigned as greedy in a chosen order with Kempe repairs. That
   design needs 1–6 swaps on the maps where greedy fails.
2. **Forward checking never backtracked.** With "most constrained first" it solved every
   map with zero backtracks, so its look-ahead was invisible. It now also accepts the
   fixed orders. With the same order as backtracking, it cuts thousands of backtracks to
   tens.
3. **No seed was accepted for "Four corners".** The acceptance rule expected one
   point-contact pair, but squeezing a border to a point always creates two: both
   diagonal pairs. The rule and the map note were fixed.
4. **Scalloped coastlines.** Smoothing Voronoi corners left a regular bump at every cell.
   Now each chain is relaxed toward its neighbors' midpoints first, and fractal detail is
   added afterwards.
5. **The face on the other side of a border was guessed** from the corner's face sets,
   which is ambiguous for one-edge borders. The tracer now records the face across every
   edge.
6. **Enclave cleanup could flood the sea.** When a region had an inner ring, the code
   merged everything on the other side of that ring into the region. If the other side
   was sea (−1), every sea cell would have joined it. Sea is now skipped, and such seeds
   are rejected.
7. **Dark palette.** Darkening the light palette made green and ochre indistinguishable
   for protanopia (ΔE 2.8). A grid search over OKLCH lightness, run through the
   validator, found a passing set (worst ΔE 10.0).
8. **Chart and overlay fixes.**
   - The peeling chart drew regions removed with 0 neighbors left in red, as if they
     were failures.
   - "Colors left" squares were shown on peeled-off regions.
   - The search tree's root sat at the top center instead of above the first choice.
   - All three were found on screenshots and fixed.

**Verification.**

- 184 tests pass.
- Six bugs were planted in a copy of `core.js`, and each was caught by 6 to 61 failing
  tests:
  - a Kempe swap that misses a region;
  - forward checking that forgets to restore lists;
  - local search that prefers worse moves;
  - peeling that removes the most connected region;
  - a wrong DSATUR tie-break;
  - point contacts counted as neighbors.
- The headless-browser smoke test runs all 7 algorithms on all 8 maps without errors.

**Still to do by a human.**

- [ ] Re-trace the new golden examples in `test/golden.test.js` by hand. The neighbor
      lists are at the top of that file. The AI traced them before running the code, and
      they matched, but the proposal promises human traces.
- [ ] Decide whether 8 maps and 7 algorithms is too much for a 4-minute demo. A possible
      route: "Four corners" (rules) → "Greedy trap" (Greedy → Kempe → Backtracking) →
      "Patchwork" (Backtracking vs Forward checking, search tree).

## 2026-11-14 — session 3: rebuilt around what the computation looks like

**Prompt (summary).** The page is poor overall, not just in a few places. You can't learn
anything from it. A visualization should show the inner mechanism so that it clicks at
a glance. Think it over and rebuild it almost from scratch.

**Diagnosis (by the AI, from screenshots of the old page).**

- It was a control panel: 8 maps × 7 algorithms × toggles, with no story. The reader had
  to know what to look for.
- The mechanism was in the text, not in the picture. For example, "Stuck at L" was a
  paragraph, and the map only showed L in beige.
- The "Under the hood" charts (a timeline per region, a bar chart of free colors) were
  generic and answered no question.

**What changed.**

- **One visual language for "what is still possible".**
  - A region stays bare while all four colors are open.
  - It is striped with its remaining colors once constrained.
  - It is dark with red hatching when dead.
  - Coloring a region sends its color across each border as a pulse, and the neighbor
    loses that stripe when the pulse arrives.
  - The constraint front, forced regions, and dead regions are visible across the whole
    map at once.
- **A story in ten sections**, each with one figure for one mechanism. The sections are
  listed in the README.
- **The search tree as the central picture.**
  - Branches grown while some region was already dead are red ("wasted").
  - Measured first: forward checking's tree is exactly backtracking's tree minus every
    branch below a doomed node. It was checked node for node on 63 runs, so the page can
    say "forward checking cuts every red branch at its root".
  - Section 7 races three searches with trees at the same scale: 9,254 tries (99% wasted),
    then 77, then 30.
- **Kempe chains by hand.** The reader picks the neighbor and the color pair, and sees
  whether the chain wraps around L.
- **Map to graph is a morph.** Each region shrinks into its dot, and its edges straighten.
- **Palette.** A new, brighter four-color set, checked with an OKLab/CVD script. The
  minimum ΔE is 23 for normal vision and at least 11.5 under protanopia, deuteranopia
  and tritanopia.
- **New code.** `view-map.js`, `view-tree.js`, `player.js` and `page.js` replace `ui.js`
  and `charts.js`. `core.js` gained `optionMasks`, `deadRegions` and `searchWaste`.

**Errors and wrong turns found in AI-generated work, and fixes.**

1. **Four-color stripes everywhere** made the first build look like candy and hid the
   information. Showing all-open regions bare fixed it, and made the constraint front
   visible. Found on the first screenshots.
2. **Hover dimming** turned non-neighbors grey. Because Playwright's mouse stays where it
   last clicked, every later screenshot showed random grey regions. Hover now draws
   outlines instead.
3. **Shrunk regions poked out from behind their dots** in graph view. The scale used the
   inscribed radius, not the farthest corner.
4. **The player called its step handler before the run existed.** The first frame crashed
   in two figures, and the timeline was redrawn with the old run's length when the
   method changed. Both were found by the smoke test.
5. **Playback speed leaked between figures.** Setting one player to "very fast" switched
   off the animations in all the others, because the effect speed was global. Each step
   now restores it.
6. **The peel list called `scrollIntoView`,** which would have scrolled the whole page
   during playback. It now scrolls only inside the list.
7. **Two planted bugs in `searchWaste` went uncaught**, and both turned out to be
   equivalent. Once a region is dead it stays dead in every descendant, so "inherit the
   wasted flag" and "a dead leaf counts as doomed" change nothing. Two real mutations
   were caught by 5 tests each: judging doom from the state before the choice, and
   counting a doomed node as wasted itself.
8. **Section 7's text** first said all three searches "start from the same order". The
   most-cornered-first search picks its own order.

**Verification.** 207 tests pass. The smoke test drives every figure in light mode, dark
mode and at 390 px, and runs all 7 methods on all 8 maps, with no page errors.

**Still to do by a human.**

- [ ] Watch someone from the target audience go through §3–§7. Do the stripes read as
      "still possible" without the legend?
- [ ] Re-trace the golden examples by hand (carried over).

## 2026-11-29 — session 4: course notices, less text, an "About" section

**Prompts (summary).**

1. (A zip of the anonymized KLMS notices, no message.) The AI added it as `ref/notice/`.
   It also removed `ref/pasted.txt` (the raw 10/13 notice, with the TA's name and the
   professor's email) and the lecture PDF from the public tree.
2. "At the presentation, do I just open the site and demo it?" The AI listed what the
   notices ask for besides the demo: the file due 12/1, the model and version, and a
   4-minute slot including questions.
3. "Put the things I must say in the talk at the bottom of the site. Also, I think there
   is still too much text."
4. "Remove section 9. From the notices, write down what I should say and do in the demo."

**What changed.**

- **Less text.** Section text went from 894 to 330 words, and the hero from 80 to 39.
  Each section now has one short paragraph. Side-panel messages are one line, for
  example "Dead since step 10. No going back." instead of two paragraphs.
- **About this page** replaced the footer. It covers audience, message, why a picture,
  look, workflow, where it stalled, the hardest part, what is checked, and AI use (tool,
  what the AI did, what the author did, dates of the sessions).
- The model, its version and the number of conversations are left as marked blanks.
- **Section 9 (peeling) removed** at the author's request. The page now has nine
  sections. Peeling is still one of the methods in the playground.
- **Section 8 (Kempe's trick) and the Kempe method in the playground removed** at the
  author's request. The page now has eight sections and six methods. The Kempe code in
  `core.js` and its tests are still in the repository; the page no longer uses them.

**Notes.** The raw notice and the lecture PDF are still in `main`'s git history.

**Still to do by a human.**

- [ ] Fill in the model and version blank (`<mark class="todo">`) in `src/index.html`,
      then run `npm run build`. The number of messages is filled in: 25 typed messages in
      three sessions (6, 5 and 14), counted on Nov 30.
- [ ] Check that the "I did" and "Checked" lines say what you want to say.

## 2026-12-09 — session 5: final notes, then three sections from feedback

(The log's sessions 1 and 2 were one conversation, so this is the fourth conversation.)

**Prompts (summary).**

1. "Organize what is needed for tomorrow's final submission." The AI read the notices,
   listed what the visualization part needs, drafted the one-page note and the prompt
   summary (`docs/final-note.md`, `docs/prompt-summary.md`), and rendered them as PDFs.
2. Feedback on the page, three points:
   - algorithms are about time complexity, and the page says nothing about it;
   - the point of heuristics like DSATUR is when they fail, and there is no insight on that;
   - the page assumes the Four Color Theorem and gives no insight into its proof.

**What changed.**

- **§6 Where most cornered first goes wrong.** A new generated map, "Blind spot" (28
  regions), where DSATUR gets stuck. An exact check (`canFinish`) finds the step from which
  the map can no longer be finished: step 12, where V takes the first free color (yellow).
  No region runs out until step 16, and DSATUR notices at step 17. From step 12, Z, AA and
  AB all touch each other and have only blue and green left: §2's odd-ring argument on a
  triangle. A tab replays the run with green at V, and DSATUR finishes. A note lists what
  each rule promises.
- **§9 How the cost grows.** `tools/growth.js` measures greedy, DSATUR and three searches on
  random Voronoi maps of 10 to 400 regions (200 maps per size for the rules, 40 for the
  searches, searches stopped at 1,000,000 tries). Two charts, with hover and a table, and
  notes on the work per method and on how hard 2 to 6 colors are.
- **§10 Why four colors are always enough.** The proof's induction run on Greedy trap:
  Euler's bound, peeling the most connected region with at most five neighbors, and
  putting regions back with Kempe chains. G returns next to all four colors: one chain is
  blocked, the next one works. Then the gap at five neighbors and the 1976 proof.
- Sections 6–8 became 7, 8 and 11. The hero links to §10.

**Errors and wrong turns found in AI-generated work, and fixes.**

1. **Stale build.** The committed `dist/index.html` still said "Claude Opus 5." after the
   Nov 30 fix in `src/`. GitHub Pages rebuilds, so only the file in the repository (and any
   zip) was wrong. Rebuilt.
2. **The model line on the page.** It says Claude Opus 5.5 for all sessions, but the session
   record shows the Nov 29–30 session ended on Claude Sonnet 5.5. Flagged for the author.
3. **DSATUR never failed on the existing maps,** so "no promise for four" had no example.
   Measured first: DSATUR got stuck on 4 of about 600 generated maps of 24–40 regions, and on
   10% of random Voronoi maps of 40 regions. In all four generated cases the doomed step had
   another free color that would have saved the run. The map was then found by seed search.
4. **One-region Kempe chains.** The repair took the smallest chain that works, which on
   every map was mostly a single region: a recoloring, not a chain. The figure now shows the
   first blocked chain and then the largest open one.
5. **An assumption the data rejected.** Most-cornered forward checking looked linear up to
   200 regions (248 tries) but jumped to 274,661 at 280 and hit the cap at 400. The text says
   "each one hits a wall" instead of implying that looking ahead fixes the cost.
6. **"About six neighbors"** in the §9 caption was true only inland: random maps average
   3.5 neighbors at 10 regions and 5.7 at 400. Reworded.
7. **Charts on phones.** The SVG scaled down, so tick labels were about 6 px, and the table
   overflowed. Charts are now drawn at the box width (short labels when narrow), and the
   table scrolls.

**Verification.**

- 262 tests pass (33 new for §6, §9 and §10). Three planted bugs were caught by 10, 5 and 6
  tests: peeling the least connected region, the try counter forgetting to reset a region,
  and swapping a blocked chain.
- The try counter agrees with the recorded searches on every map, and the stored §9 numbers
  match a fresh run for sizes up to 25.
- The smoke test drives the new figures in light mode, dark mode and at 390 px.
- **Literature claims, checked against sources this network reaches** (Crossref, OpenAlex,
  zbMATH; Wikipedia is blocked):
  - Confirmed: Kempe 1879 (American Journal of Mathematics). Heawood 1890: the review
    says one swap suffices for four neighbors, five can need two swaps at once, Heawood
    gives a map where Kempe's method fails, five colors suffice, and the average region
    has 6 − 12/n borders. Brélaz 1979: "a method ... which is exact for bipartite graphs".
    Gonthier's formal proof: Notices of the AMS, 2008 (the page said 2005; corrected).
    Appel and Haken: announced 1976 (Bulletin of the AMS), full papers 1977.
  - Title and year only (content not read): Garey, Johnson and Stockmeyer 1976, "Some
    simplified NP-complete graph problems"; Robertson, Sanders, Seymour and Thomas 1996,
    "Efficiently four-coloring planar graphs", and 1997, "The Four-Colour Theorem"; Chiba,
    Nishizeki and Saito 1981, "A linear 5-coloring algorithm of planar graphs".
  - Not confirmed from a source: the counts 1,936 and 633, the quadratic running time,
    and that the 1976 paper covers 3-coloring of planar graphs.
  - Follow-up (messages 3–4 of this session): four journal and author hosts were allowed in
    the environment. Project Euclid and the ACM library answer scripts with a bot check, so
    the papers were not read. Robin Thomas's page on the RSST proof
    (thomas.math.gatech.edu/FC/fourcolor.html) was read. It confirms 633 configurations and
    a quadratic algorithm (vs. Appel–Haken's quartic). It gives Appel–Haken's unavoidable set
    as 1,476, so the page's "1,936" was **an error** (an unsourced number from the AI) and
    now reads "1,476 in their final version".
  - Follow-up (message 5): Seojin uploaded the Garey–Johnson–Stockmeyer paper (Theor.
    Comput. Sci. 1 (1976) 237–267). The table on p. 247 lists Planar Graph 3-Colorability
    with node degree at most 4 as NP-complete; Theorem 2.2 (p. 249) proves it with a
    13-node "crossover" gadget that removes edge crossings. Confirmed; §9 now adds the
    degree bound. The same page notes that with degree at most 3, Brooks' theorem makes
    3-coloring easy, so 4 is the exact threshold.

**Still to do by a human.**

- [ ] Read the new text in §6, §9 and §10 and make sure you can explain each step.
- [x] Check the cited claims: all now checked in a source (Dec 9, messages 3–5).
- [ ] Decide the model line in About (sessions 1–2 Opus 5.5, session 3 partly Sonnet 5.5,
      this one Opus 5.5) and the message count (30 in 4 sessions, as of the fifth message
      of this session).
- [ ] Re-trace the golden examples by hand (carried over).

## 2026-12-10 — final edits, made from the math project's session

These edits were requested in the math project's Claude Code session (Claude Opus 5.5)
during its final review, so they are counted in that project's prompt summary, not here.

- Student ID added to the note and the prompt summary.
- The page's AI-use line now also names Claude Sonnet 5.5 (part of session 3), as flagged on
  Dec 9.
- The author traced the small examples by hand; the page, the note and the prompt summary
  now say so.
- The note and the prompt summary moved from Markdown to `docs/print/*.html`, rendered
  by `node docs/print/build.js` in the same format as the math project's report.
- Independent review of the note and the prompt summary against this log:
  - Note §2: "no region runs out of colors before step 16" (it said step 17; DSATUR
    notices at step 17, but a region runs out at step 16).
  - Note §4 now names the models.
  - Literature status is now stated per reference: [2] read in the uploaded paper, [4]
    through Robin Thomas's summary, [1] and [3] by bibliographic record only. Reference
    [3] gained its pages (Illinois J. Math. 21 (1977) 429–567, Part II with J. Koch).
  - Prompt summary error #7 no longer says every cited result was checked in the
    original papers.
- The note and the prompt summary were rewritten in Korean, so that all submitted
  documents (math and visualization) are in one language and one format. The page itself
  stays in English. Content is unchanged except that the prompt summary's session table now
  has a model column, like the math project's.
- Second review: the note now names the three searches (backtracking, forward checking,
  most-cornered-first forward checking), the audience matches the page ("know the theorem
  by name"), and error 1 in the prompt summary names the step that never got stuck
  (coloring back after peeling).

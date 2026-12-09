# Prompt Summary: Visualization Project

Seojin Park, AIM.60003, final submission (December 10, 2026)\
Project: an interactive web page on map coloring algorithms and the Four Color Theorem

## 1. Tool and model

The project was built with Claude Code, run in cloud sessions that worked directly in the GitHub repository juuck14/map-viz. The model was Claude Opus 5.5 in sessions 1, 2, and 4. Session 3 started on Claude Opus 5.5 and was switched to Claude Sonnet 5.5 partway through. In total there were 4 sessions and 30 typed messages (6, 5, 14, and 5), counted on December 9, 2026. The prompts below are summarized; the full log is not included.

## 2. Sessions

| Session | Dates | Messages | Purpose of the prompts |
|----|--------|-----|----------------------------------------------------------|
| 1 | Oct 28–29 | 6 | Read the proposal and course files and plan the work. Build the demo for November 1 (manual coloring, graph view, greedy coloring, backtracking). Make the maps more varied, show the computation, and add more algorithms. |
| 2 | Nov 14–17 | 5 | I judged that the page did not teach anything and asked for it to be rebuilt so that the mechanism of each algorithm is visible at a glance. Publish the page on GitHub Pages and package the demo. |
| 3 | Nov 29–30 | 14 | Add the course notices on AI use. Prepare for the presentation. Shorten the text, remove the sections on peeling and Kempe chains, add a section describing how the page was made, and write a talk script and a guide to the site. |
| 4 | Dec 9 | 5 | Organize the final submission. Respond to feedback: add time complexity, cases where DSATUR fails, and the idea of the proof (Sections 6, 9, and 10). Check the cited results against the sources; I supplied one paper that could not be downloaded automatically. |

## 3. How the work was organized

In the first prompt I gave the proposal and the course files and asked for a plan. The AI proposed a single HTML file, algorithms recorded as step-by-step traces, an independent checker, and a log of AI use, and I approved this plan. Each later session started from my assessment of the page as it was, not from a request for specific code. When the page worked but did not explain anything (November 14), I asked for a rebuild instead of small fixes. The repository kept the state between sessions: the README, a log of decisions and errors, and the tests.

Results were verified as follows. Every step of every algorithm run is checked against an adjacency list that the page itself does not use. Numerical claims on the page are covered by tests. Errors were deliberately introduced into the code to confirm that the tests detect them. The page was tested in a browser in light mode, dark mode, and at phone width.

## 4. Division of work

| Part | AI | Me |
|-------|------------------------|------------------------|
| Code | Algorithms, map generator, figures, build script | None |
| Tests | Tests, checker, color checks, error-injection runs | Required an independent checker in the proposal |
| Text | First drafts of the page text | Requested cuts; edited the section on how the page was made |
| Design | Proposed the striped regions and the search-tree view | Rejected the first version; chose what to keep and remove |
| Mathematics | Traced the small examples | Chose the topic and wrote the proposal; hand-checking not yet done |

## 5. Errors found in the AI's output

- Kempe-chain repair never ran on any map, because the first design could never get stuck. This was found by measurement and the design was changed.
- Forward checking with the most-constrained-first rule never backtracked, so its benefit could not be seen. It is now also run in the fixed order used by backtracking.
- The first color palette failed a color-blindness check.
- The text of one section said that all three searches used the same order; one of them chooses its own.
- Several layout errors were found on screenshots.
- The first demonstration of Kempe chains only swapped chains of a single region, which did not show the idea. It now shows a blocked chain and then a chain that can be swapped.
- The log described cited results as checked before any source had been read, and gave the year of Gonthier's formal proof as 2005 instead of 2008. The page also gave the number of configurations in the Appel–Haken proof as 1,936; the source gives 1,476. Both were corrected. All cited results were then checked against the original papers or the authors' own description.

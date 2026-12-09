# Visualization Note: Map Coloring, Step by Step

Seojin Park, AIM.60003, final submission (December 10, 2026)\
Page: https://juuck14.github.io/map-viz/ (the submitted index.html is the same page and runs offline)\
Source code: https://github.com/juuck14/map-viz

## 1. Goal

The Four Color Theorem states that every map can be colored with four colors so that neighboring regions differ, but it does not say how to find such a coloring. The page shows how coloring algorithms work step by step: why a search succeeds, gets stuck, or wastes work, where common heuristics fail, how the running time grows with the size of the map, and why four colors always suffice.

## 2. Mathematical content

A map is turned into a planar graph (Section 1). A ring of an odd number of regions around a center needs four colors (Section 2). Sections 4 to 8 compare greedy coloring, DSATUR, backtracking, forward checking, and the most-constrained-first rule; a branch of the search is called wasted if some region already had no color left when the branch was created. Section 6 shows a failure of DSATUR: it chooses the next region well but always takes the first free color, and on one map this choice at step 12 makes the coloring impossible, although no region runs out of colors until step 17. Section 9 discusses running time: greedy coloring takes about n steps and DSATUR about n², while backtracking can take up to 4ⁿ. Measured on random maps, the three searches become impractical at about 35, 50, and 280 regions. Deciding 3-colorability is NP-complete even for planar graphs of maximum degree 4 [2], a 4-coloring can be found in O(n²) time [4], and a 5-coloring in linear time [1]. Section 10 outlines the proof: Euler's formula gives a region with at most five neighbors, which yields six colors; Kempe chains handle a region with four neighbors; the case of five neighbors is where Kempe's argument fails; the computer proofs [3, 4] close this gap.

| Claim | Status |
|---|---|
| Every coloring run shown on the page | Computed; checked against an independent adjacency list (262 tests) |
| Section 6: no valid completion after step 12 | Computed by exhaustive search |
| Forward checking explores backtracking's tree minus the wasted branches | Checked on 63 runs; not proved |
| Section 9 growth curves | Measured on random maps; not worst-case bounds |
| Results cited from the literature | Cited; each checked in the source |
| The Four Color Theorem | Cited; only the idea of the proof is shown |

## 3. Audience

Readers who know the statement of the theorem but have no background in graph theory. A region is drawn plain while all four colors are available, striped with the colors it can still take, and hatched in red when no color is left.

## 4. Prompts and process

The page was built with Claude Code in four sessions (October 28 to December 9, 2026) and 30 messages in total; details are in the prompt summary. October 28 to 29: plan, first demo, map generator, and algorithms. November 14 to 17: the first version taught little, so it was rebuilt around the striped regions. November 29 to 30: text shortened and two sections removed. December 9: Sections 6, 9, and 10 added in response to feedback. The AI wrote the code, the tests, and first drafts of the text. I chose the topic, reviewed each version, and decided what to rebuild, keep, and remove.

## 5. Points to consider

The failure of DSATUR and the limits of the searches were found by measurement, not expected in advance. A coloring can already be impossible while every region still has an available color, so the difficulty is not visible locally. The example maps were selected by searching over random seeds, and Section 9 shows how typical they are. The small examples have not yet been traced by hand.

## References

[1] N. Chiba, T. Nishizeki, N. Saito, A linear 5-coloring algorithm of planar graphs, J. Algorithms 2 (1981) 317–327.\
[2] M. R. Garey, D. S. Johnson, L. Stockmeyer, Some simplified NP-complete graph problems, Theoret. Comput. Sci. 1 (1976) 237–267.\
[3] K. Appel, W. Haken, Every planar map is four colorable, Illinois J. Math. 21 (1977).\
[4] N. Robertson, D. P. Sanders, P. Seymour, R. Thomas, Efficiently four-coloring planar graphs, STOC 1996.

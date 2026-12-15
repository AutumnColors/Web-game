# Yoccoz Puzzle Lab — phase 1 reference

A puzzle mechanism inside the Universal Lab (`explore/stopping-lab`), not a separate viewer.
Full spec: https://claude.ai/artifact/Q8goZVzr4oA8yKYWhkL6Md

Status: reference data only. No lab code is touched by this commit.
Nothing merges to main until Roman approves.

## Phase 1 scope

c = i only: depth-zero puzzle, exact refinement to depth 12, critical nest with degeneracy flags.

## Depth-zero puzzle (c = i)

| Item | Value | Label |
| --- | --- | --- |
| alpha | -0.30024259 + 0.62481053i, abs(2 alpha) = 1.38641 | Numerical |
| Rays at alpha | 1/7 -> 2/7 -> 4/7 (doubling) | Exact |
| Equipotential | G = G0, depth n uses G0 / 2^n | Theory |
| S1 = (1/7, 2/7) | contains i (ray 1/6) | Exact |
| S2 = (2/7, 4/7) | contains -1+i (ray 1/3) | Exact |
| S3 = (4/7, 8/7) | contains 0 (rays 1/12, 7/12) and -i (ray 2/3) | Exact |

Do not build the graph on the critical cycle {-1+i, -i}: one ray lands at each point.

## Pullback rule

Preimages of a class K: angles t/2 and t/2 + 1/2. The three inside H = (1/12, 7/12)
form one class, the three outside form another. Depth n has 2^n classes.

## Critical nest P_n(0) (Exact)

| n | Boundary classes (smallest angle) | Annulus n-1 -> n |
| --- | --- | --- |
| 0 | 1/7 | - |
| 1-3 | 1/14, 1/7 | degenerate |
| 4 | 9/112, 11/112 | non-degenerate |
| 5 | 9/112, 11/112 | degenerate |
| 6 | 37/448, 39/448 | non-degenerate |
| 7 | 37/448, 39/448 | degenerate |
| 8 | 149/1792, 151/1792 | non-degenerate |
| 9 | 149/1792, 151/1792 | degenerate |
| 10 | 597/7168, 599/7168 | non-degenerate |
| 11 | 597/7168, 599/7168 | degenerate |
| 12 | 2389/28672, 2391/28672 | non-degenerate |

Angle sets of P_n(0): n = 0: (4/7, 1/7) crossing 0; n = 1-3: (1/14, 1/7) U (4/7, 9/14);
n = 4: (9/112, 11/112) U (65/112, 67/112).

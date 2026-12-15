# Yoccoz puzzle layer — phase 1 handoff

Branch: `yoccoz-puzzle-lab`. Do not merge or deploy until Roman approves.
Spec: https://claude.ai/artifact/Q8goZVzr4oA8yKYWhkL6Md

## What it is

A layer of the Universal Lab (Layers panel → "Yoccoz puzzle · c = i"), not a separate viewer.
Phase 1 supports only the quadratic Julia set c = i in the Cartesian view.

Direct link (local server): `/explore/birth-of-structure-lab/?yoccoz=1#f=julia&jp=2&c=0,1&x=0&y=0&w=3.6`

## Files

| File | Role |
| --- | --- |
| `yoccoz-puzzle-math.js` | Exact combinatorics (classes, pullback, pieces, nest, degeneracy) and the numerical ray tracer and angle classifier |
| `yoccoz-puzzle-math.test.cjs` | 15 tests: spec section 7 phase 1 plus structural tests |
| `yoccoz-puzzle-worker.js` | Per-pixel Green potential, external angle, Julia / unresolved flags (runs only while the layer is on) |
| `yoccoz-puzzle.js` | Overlay, rays, panel, point picking |
| `index.html`, `overlays.js` | Two hooks: panel mount in Layers, overlay draw; both wrapped in try/catch |

## Exact versus numerical

- **Exact:** angles are integers k / D with D = 7 · 2^14. Pullback splits preimages by the half-circle (1/12, 7/12). Pieces come from union-find over gaps (crossing a landing point joins the gap ending at x with the gap starting at the class angle before x). Degeneracy = shared landing class. The critical nest uses the exact address 1/12.
- **Numerical:** ray tracing (Newton on f^m, with pullback of the ray 2θ where Newton loses conditioning near 0); per-pixel angle (Böttcher product once |z| > 3, then halving with the branch chosen by the side of the critical rays 1/12, 7/12, from a raster mask with an exact polygon test in the ambiguity band).
- **Uncertainty:** each classified point carries u (turns). A backward step whose point lies within 5% of a segment length of the traced critical rays (or near their untraced last chord to 0) can have the wrong branch, so it raises u to 2^-(s+1). A piece at depth n is assigned only when the whole interval θ ± u lies in one gap (`confidentPiece`); otherwise the pixel or depth is unresolved. About 0.2% of exterior points carry u > 1e-12.
- **Membership needs both conditions:** G(z) < G₀/2ⁿ and θ(z) in the piece's angle set. A picked exterior point's nest stops with "outside G₀/2ⁿ" at the first depth where its potential is too large.
- Picked Julia point: 8 samples at 2 px must all escape, lie inside the equipotential and agree confidently; otherwise that depth is unresolved.

## Display

Four separate objects: piece colours (interiors), Julia set (white: distance estimate < half a pixel), unresolved pixels (magenta), graph (yellow rays at α, cyan rays bounding the selected piece, dark piece edges and the equipotential G₀/2ⁿ).
Layers: Puzzle, Nest, Annuli (non-degenerate annuli bright, degenerate grey, innermost piece white).
Orbit time t (0..n) highlights f^t of the deepest nest piece, P_{n−t}(f^t z).

## Deviations from the spec, stated plainly

- Rays are traced directly per angle and cached, not built by pulling back cached rays. Only the 3 rays at α and the boundary rays of the selected piece are drawn as curves; all other piece edges come from the pixel labels. Pullback caching was not needed at this ray count.
- Orbit time t is a slider in the puzzle panel. It is not wired to the lab's global Time clock (that clock measures iteration budgets of the renderer, a different axis).
- Measurements (diameter, area, modulus, tableau, annulus following) are phase 2 and not implemented.

## Verification run on this branch

- `node --test explore/birth-of-structure-lab/yoccoz-puzzle-math.test.cjs`: 18/18 pass. The nest table to depth 12 was reproduced by an independent union-find implementation and matches the earlier sector-intersection computation.
- Angle classifier: angles of points on traced rays recovered within 1e-9 turns (or within the stated u) for G in [1e-9, 2]; the depth-12 minimum gap is 3.49e-5. The tracer now solves against a target radius 1e10, which removed a 4e-6 error at large G.
- Both sides of deep rays (P₁₂(0) and P₈(0) boundaries, two other deep rays): every confident assignment is one of the two adjacent pieces, never a wrong one; > 90% confident.
- 20,000 random points: confident pieces at depths 4, 8, 12 agree with an independent finer side test (3072² mask, 64 steps per halving).
- `core-smoke.browser.test.cjs` PR smoke suite (phone viewport, local Chromium): 23/23 pass, 66 s. The Yoccoz test also checks the equipotential cut-off for a picked point and that turning the layer off disarms picking and empties the ray queue.

## Review round 1 (ChatGPT, PR #264): resolved

| Finding | Fix |
| --- | --- |
| P1 exterior points ignore G | Nest stops at the first depth with G ≥ G₀/2ⁿ |
| P1 deep angle confidence | Propagated uncertainty u, `confidentPiece`, unresolved pixels/depths, deep two-sided and cross-check tests |
| P2 picking listeners survive turning off | `disarm()` on toggle off, when unsupported, on Escape, on a second press |
| P2 ray queue keeps running | Queue cleared and timer cancelled on toggle off |
| P2 incomplete traces drawn as landings | Cache keeps `complete`; incomplete rays dashed, landing dot only for complete traces reaching G ≤ 1e-6 |
- Other browser suites (controls, nightly) were not run locally.

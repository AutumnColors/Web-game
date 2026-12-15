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
- Picked exterior point: numerical angle address. Picked Julia point: 8 samples at 2 px; a depth where they disagree is reported as unresolved.

## Display

Four separate objects: piece colours (interiors), Julia set (white: distance estimate < half a pixel), unresolved pixels (magenta), graph (yellow rays at α, cyan rays bounding the selected piece, dark piece edges and the equipotential G₀/2ⁿ).
Layers: Puzzle, Nest, Annuli (non-degenerate annuli bright, degenerate grey, innermost piece white).
Orbit time t (0..n) highlights f^t of the deepest nest piece, P_{n−t}(f^t z).

## Deviations from the spec, stated plainly

- Rays are traced directly per angle and cached, not built by pulling back cached rays. Only the 3 rays at α and the boundary rays of the selected piece are drawn as curves; all other piece edges come from the pixel labels. Pullback caching was not needed at this ray count.
- Orbit time t is a slider in the puzzle panel. It is not wired to the lab's global Time clock (that clock measures iteration budgets of the renderer, a different axis).
- Measurements (diameter, area, modulus, tableau, annulus following) are phase 2 and not implemented.

## Verification run on this branch

- `node --test explore/birth-of-structure-lab/yoccoz-puzzle-math.test.cjs`: 15/15 pass. The nest table to depth 12 was reproduced by an independent union-find implementation and matches the earlier sector-intersection computation.
- Angle classifier: angles of points on traced rays recovered within 1e-5 turns for G in [1e-7, 2].
- `core-smoke.browser.test.cjs` PR smoke suite (phone viewport, local Chromium): 23/23 pass, including the new Yoccoz test; 63 s.
- Other browser suites (controls, nightly) were not run locally.

# Attachment Finder

`attachment-finder.js` finds the satellite attachments of a hyperbolic component of z^d + c for any whole period multiplier. It needs one verified component, not a known cascade. No DOM. `attachment-worker.js` runs it off the main thread. The Path Finder (`explore/birth-of-structure-lab/path-viewer.js`) applies it repeatedly; the Attachment Finder panel (`attachment-viewer.js`) shows every candidate of one component.

## Method

| Step | How | Accepted when |
| --- | --- | --- |
| Component of c | Critical orbit, cycle by Newton, then the internal ray to the center | \|λ\| < 1, exact period, center with no shorter return |
| Internal ray | Continuation in U = ∏ κzᵢ, κ = d^(1/(d−1)), λ = U^(d−1); Euler predictor, Newton corrector, adaptive step | Every correction is small beside its prediction |
| Attachment | f^P(z) = z and (f^P)′(z) = e^(2πik/m) solved together (`solveMultiplier`, moved here from `cascade-path.js`) | Residuals below 1e-10 and 1e-8, then polished |
| Child center | Newton from a + (dc/d ln λ)/m²; otherwise the attracting cycle beyond the attachment is carried to its center | Exact period Pm, and the child's own ray λ → 1 ends at this attachment |

U is one-to-one on the whole component and regular at its center, where λ has a zero of order d−1. This separates the d−1 lifts and removes the degeneracy at the center.

## Lifts and roots

Candidate (k, j) is the ray at angle (k/m + j)/(d−1), counted counterclockwise from the root. The root is the ray λ → 1 where the cycle merges with one of a proper divisor period (satellite), or, for a primitive component of degree ≥ 3, the only cusp where two parameter rays land. The other d−2 are co-roots.

## Branch policy

Read off the saved cascades, not invented:

1. A path keeps its rotation number and its lift. Every saved route does, once lifts are counted from the root.
2. A new path starts at 1/m. An upper path uses that, a lower path the mirror image. The side is that of the step that created the component; without one, the half-plane of its center. The real axis counts as upper.
3. The lift is the one of the saved route with the same degree and multiplier.

The saved routes follow no common formula for that lift (cubic ×4 and quintic ×2 take an outer one), so `SAVED_LIFTS` records the values and a test derives them again from the saved centers. **New:** where no saved route exists, the lift closest to straight ahead from the root is taken, the larger angle on a tie. This also gives the real route for doubling in every even degree.

If the root cannot be told apart from the co-roots, the result is `ambiguous`.

## External angles

Exact fractions over d^N − 1. For a satellite of the main component they come from the rotation set of k/m; for any other component by tuning, digit i → word wᵢ of the parent. The d rays at root and co-roots have consecutive numerators. Primitive starts are traced numerically and accepted only when two distances agree on a periodic angle. Status `verified` means exact combinatorics for the identified component; landing is not proved by interval arithmetic. Compared in the tests with rays traced beside the attachment and with the Julia Album dictionary.

## Accumulation and scaling constants

δ is the last settled gap ratio, the limit a geometric extrapolation, α the critical return ratio at the limit: the method of `cascade-estimates.json`. The limit and δ are shown only if two successive gap ratios agree within 5%, α only if two successive return ratios agree within 2%. None of them is needed to find an attachment.

α and δ of a path each carry a source, `library`, `measured` or `unavailable` (`scalingConstants` in `cascade-path.js`):

| Evidence | α | δ |
| --- | --- | --- |
| The path continues a saved route: same components, same branch. A reliable measured α does not contradict it | library | library |
| Measured α within 2% **and** measured δ within 1% of one saved class | library | library |
| δ agrees with a class, α was not measured | unavailable, α zoom off | measured |
| Measured α or δ disagrees with every class | measured | measured |
| No stable estimate, no saved route | unavailable, α zoom off | unavailable |

Agreement in δ alone never assigns α. An established class does not create an accumulation estimate.

## Limits

- Binary64 only. The Lab's higher-precision code renders Julia orbits and has no parameter derivatives, so it is not used here. A path stops when a component is below about 2e-10 of its parameter.
- Child period ≤ 16384, 12 generations, 8 s per path, 96 candidates shown. Multipliers up to 4096 are accepted, but very thin bulbs run out of precision first.
- External angles up to period 64; primitive starts up to period 12. A primitive start of degree ≥ 3 above period 12 is therefore ambiguous.
- Rays can be drawn for z² + c only: the Lab has no parameter-ray tracer for higher degrees.
- Satellites of z^d + c only. Primitive components inside a wake are not attachments and are not searched.
- Checks are numerical, not interval proofs.

## Fibonacci return paths

For real quadratic centers, start with a bulb of period p and a positive initial return interval Δ. The second period is q=p+Δ. The default Δ=p uses the existing, verified period-doubling attachment to find q=2p; a different interval uses a bounded outward real-axis root search and must verify the second center's primitive period, kneading prefix and previous closest return p. The advanced mode instead takes two explicitly selected centers. Subsequent periods are p+q, q+(p+q), and so on, with itinerary and closest-return checks. A period sequence alone does not fix a component. Complex tuning is not yet supported. The path stops at finite precision; only a matched saved reference or an explicitly estimated accumulation point can seed the additive native return-map preview.

## Satellite sequence · normalized geometry

In the quadratic Path Finder, choose a verified parent and the **Satellite sequence** rule. Select consecutive denominators 2–13, Fibonacci denominators 2–89, or up to 32 custom denominators between 2 and 128. Positive rotation uses 1/n; negative rotation uses (n−1)/n. Every satellite is attached to the same parent, not to the previous satellite. Each verified child independently runs the existing ×2 cascade (up to eight generations or the solver's precision/period/time limits).

The two sliders choose the sibling and the finite superstable generation. Accumulation lock is available only for a settled extrapolation; it clears if a selected sibling lacks one. The Julia player uses the same native parameter and base return P. Renormalize accumulation opens the existing dynamical renormalizer; parameter-plane normalization is not itself dynamical renormalization.

The chart uses w=(c−R)/(C−R). Its native camera is the inverse affine image of a normalized camera; the native Mandelbrot engine and world-space rays, pins and overlays remain unchanged. The normalized axes, scale, compass, selected coordinates and optional previous contour are session presentation. Switching siblings preserves normalized camera position, width and orientation while in the parameter player. Closing the Path Finder returns the readouts to native c; ordinary viewer links still store native camera coordinates. Pin accumulation uses existing local pins; export comparison JSON preserves the computed rows, uncertainty and diagnostics. No hardcoded named parameter or certified new universality constant is added to the Atlas.

The geometry diagnostics sample 48 matching multiplier angles on |λ|=.995 inside each component; the polygon area and maximum sample difference from the previous resolved contour are not exact boundary area or Hausdorff distance. All coordinates use binary64, and the normalized extrapolation uncertainty is the native uncertainty divided by |C−R|. Unresolved siblings, contours and accumulation estimates are not fabricated.

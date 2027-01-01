# Renormalization circle

For a map f, a centre q, a return time N = p·mⁿ and a cumulative complex scale A the viewer renders

    Gₙ(w) = Aₙ [f^N(q + w/Aₙ) − q]

- **Space + Time** (default) iterates Gₙ in the w-plane. One iteration is N evaluations of the family's own kernel. Escape, poles, roots and excursions are checked inside a return; cycles and the iteration budget are counted at returns.
- **Space only** keeps f and its clock and moves the camera to z = q + w/Aₙ.

p > 1 starts from the base return f^p, for a cascade inside a periodic window. Its level 0 is f^p, not f. At a stored accumulation point with p > 1 the base return is only preselected: level 0 stays f, level 1 composes f^(p·m), and Previous and Reset both return to f. Links mark this with a final `~f` in `rl`. Choosing p, or a point from the list in the panel, selects the base return itself.

## Where things live

| File | Role |
| --- | --- |
| `renormalization-adapters.js` | Critical points, capability, measured scales, class matching, diagnostics. No DOM. |
| `family-kernels.js` | `retN` in the kernel, `cfg.renorm`, links, orbits and markers in the w-plane. |
| `return-map.js`, `engine.js` | Polynomials zᵈ + c, through `cfg.returnMap`. |
| `renormalization-panel.js` | The panel. It reads availability through `Capabilities.resolve` and contains no family rules. |

## Support

| Family | Status | Centre q | Order |
| --- | --- | --- | --- |
| Polynomial zᵈ + c, d = 2–16 | classical | 0 | d |
| Sine | classical | π/2 + kπ | 2 |
| Symmetric cubic | classical | ±√(−a/3), merged at a = 0 | 2, or 3 when merged |
| Rational quadratic | classical | 0 (∞ has no chart here) | 2 |
| McMullen | classical | q^(n+m) = mλ/n; in the c-slice at λ = 0 (the polynomial zⁿ + c): 0 | 2; n at λ = 0 |
| Elliptic | classical | three half-periods | 2 |
| Newton (cubic) | classical | 0, unless it is a pole or a root | 2 |
| Antiholomorphic | classical, even returns holomorphic | 0 | n |
| Composition, Zeta, Feigenbaum Newton | classical, located numerically | zeros of f′ in the home window | counted |
| Moonshine Newton | classical, upper half-plane chart | two zeros of j″ | 2 |
| Universal polynomials and fixed points | classical | 0 | stored model |
| Tangent | experimental | a regular point | none |
| Ikeda | experimental | a regular point | none |
| Hénon | space only | a point of the slice | none |
| Exponential | space only | a point | none |

A family with no declared provider is unavailable (no time or spatial renormalization modes). Ordinary camera zoom remains available; an explicit spatial provider is a separate opt-in. The resolver checks eligibility before constructing an adapter, and rejects stale native return maps in configurations that do not support time renormalization.

"Classical" describes the operator. It does not say that a given parameter lies on a cascade.

## Choosing α

A stored class is a candidate only if its critical order, multiplier, real or complex type and holomorphy fit this centre. It is *confirmed* when the measured αₖ = Dₖ₋₁/Dₖ of this orbit agree within 2 %, with Dₖ = f^(p mᵏ)(q) − q. A real class that fits but is not confirmed is used as *provisional* and labelled so. Without a candidate the scale is measured. Polynomial degree and the distance to a known parameter do not decide. m = 4 uses α² of the doubling class.

## Reading the diagnostics

- J(Gₙ) = Aₙ(J(f) − q), so a similar silhouette proves nothing about convergence.
- The distance to the stored universal function uses the measured return only, no α.
- Before an accumulation point the maps can settle on a constant, the attracting cycle. Then αₖ → 1.

## Limits

- Return time is limited to 4096, and to 1024 for elliptic, zeta, Moonshine, Feigenbaum Newton and the universal fixed points.
- The automatic budget caps the native iterations per point. Unresolved points at deep levels are not proof of bounded orbits.
- Binary64 throughout. For q ≠ 0, Dₙ loses digits by subtraction; the panel reports how many are left.
- Landing colours, spherical metrics and pole distances stay in native z units.
- Stored fixed points reproduce themselves only within their numerical accuracy and near 0.

### Golden rotation — separate from additive real Fibonacci returns

Path Finder's **Golden rotation · Fibonacci rays** follows the multiplier
coordinate of the original quadratic hyperbolic component of period p. The
rational targets are 1/2, 2/3, 3/5, ...; the last target is the irrational
golden rotation (sqrt(5)-1)/2, solved independently by continuation from the
same center. A rational attachment is not a superstable child center.
Characteristic addresses use the parent's tuning words and an exact integer
rotation-orbit check; unavailable parent addresses or excessive address
length are reported instead of guessed. The existing native external ray
tracer only draws pairs within its denominator limit. The path connects
landmarks for navigation; its connecting segments are not ray trajectories.

The golden limit is pinned using the personal Atlas pin mechanism; the Julia
player carries a golden clock (base period, numerical neutral cycle point,
selected pair level/member) in the URL, bound to the parameter. The clock is
checked against the cycle and multiplier before reuse.

The independent **Golden Siegel · paired returns** panel uses consecutive
times a = p F_n and b = p F_(n+1), starting with p, 2p. Both native return
maps use the same complex coordinate z = D_a u, where D_a = f^a(0).
A(u) = f^a(D_a u)/D_a and B(u) = f^b(D_a u)/D_a. On the next level,
the times become b, a+b and a new common displacement is measured.
The displayed D_b/D_a is a finite-orbit diagnostic, not a universal
constant. These are global affine conjugacies of polynomial iterates,
not restricted commuting pairs with certified Siegel return domains.
Depth is bounded by finite orbit precision and the native 4096-step limit.
The original period-multiplication and real additive Fibonacci modes are
unchanged.

### Domain + Time (sampled recursive first return)

In a Cartesian quadratic Julia view open Renormalization → Domain + Time. For
the Fibonacci limit, use Path Finder → Renormalize accumulation first. The
sampled method is selected automatically for parameters outside the real
interval (-2,-1); its initial radius (default 0.05) is editable. The numerical worker measures the
first native return of zero to the current region, searches for the connected
same-time component containing zero on an odd grid, and refines its sampling
window. The resulting mask becomes the next target. No Fibonacci periods,
Basilica shape, or scaling constants are supplied to the solver. Previous and
Reset retain exact sampled checkpoints in the current session.

The native return-map renderer uses the measured period and the child's
sampling-window radius as its scale. Domain silhouette and Domain boundary
are separate overlays on the native canvas. Julia dynamics can be hidden
independently. With dynamics visible, the domain fill is translucent and
the exterior is never masked. This does not modify the renderer into a
restricted piecewise first-return map. The scale readout is a window-radius
ratio, not a critical-displacement α or a certified boundary measurement.
Switching to the other two modes restores the pre-session configuration and
camera. Domain masks are session-local: a copied native viewer URL restores
the finite return map, not the recursive mask history.

This is deliberately a numerical approximation to the principal-domain
construction, not an implementation of certified ray/equipotential
boundaries. A disk seed is exploratory, and finite raster membership errors
can alter deeper returns. Unresolved returns, undersampling, boundary contact,
non-shrinking components and budget/precision limits stop the calculation.
The Basilica is never part of the solver; a shape match alone would not prove
the published convergence theorem.

### Domain + Time (dynamical boundary, experimental)

The dynamical boundary is initialized automatically when Domain + Time
is opened for real quadratic parameters in (-2,-1). The seed
is the critical-side region bounded by approximate external rays 1/3 and 2/3
and equipotential 0.5. The worker finds the first native return of zero to
that domain, then lifts its boundary backwards along the critical orbit
using continuous square-root branches. The final critical lift joins both
sheets. It accepts only a shrinking, approximately nested component and uses
that component as the next target. No periods or target Basilica geometry
are passed to the solver.

Coordinates and inverse branches use 76 decimal digits of fixed-point
arithmetic. The shared Fibonacci reference JSON stores the last two numerical
superstable roots (periods 17711 and 28657); only the exact existing
Fibonacci Atlas coordinate selects that refined parameter. This is an
estimate, not a certified interval for the accumulation parameter. Other
parameters retain the accuracy of the entered coordinate.

Seed rays are numerical double-precision samples; subsequent inverse lifts
retain high precision, with bounded vector sampling (up to 1536 vertices).
Polygon membership, branch selection, and nestedness checks are approximate,
not certified continuum tests. Deep levels may take seconds or longer.
The native Julia evaluator uses the measured return time and exactly the
same normalization scale as the domain boundary. It still uses double
precision (including the parameter) and a capped iteration budget for
these high-period views. Its colors and pin orbits are exploratory at
depth, not a high-precision filled-Julia rendering. All three visibility
controls start enabled; disabling the outline and silhouette leaves the
native dynamics unobscured. Disabling dynamics leaves only the enabled
domain overlays. The silhouette is not evidence of Basilica convergence
by itself. Visibility preferences survive Previous, Next and Reset within
the session; solver selection is automatic rather than a separate mode.

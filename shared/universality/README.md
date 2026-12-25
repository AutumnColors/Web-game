# Shared universality engine

The Decoder, Atlas and Birth of Structure use this module, not page-specific copies. Load decoder.js, spectrum.js and index.js (in that order) in classic browser scripts, or require index.js in Node. The API exposes async load(), getClasses(), getClass(d,m), getScaling(d,m), getPolynomial(d,m), getSpectrum(d,m,n), and synchronous decode(coefficients,d). All scaling is signed, with g(0)=1. m=2 is the only supported return multiplier. Saved references in classes.json are finite numerical estimates; generated higher orders are explicitly provisional. A complex cascade must retain its own endpoint and evidence; reference scaling is not proof of class membership. Fixed-point Taylor spectra are separate from finite-cascade scaling and are never substituted silently. The visual experiment independently measures its chosen maps.


## Mandelbrot parameter-plane points

`getMandelbrotPoints()` reads the shared saved dictionary without generating high-order real classes. Each entry contains a complex center, coordinate uncertainty (estimated, not a rigorous bound), action, combinatorics, scope and source. For a fixed similarity the displayed normalized coordinate is u = δⁿ(c−c*); the camera therefore divides its width by |δ| and rotates by −arg δ. Real period-3-window doubling is distinct from complex period tripling. The GSK conjugate centers and factors follow z²+c (the cited article uses λ−z²). Similarity is asymptotic for the relevant structures, not exact invariance of the entire boundary.

The Fibonacci entry is a finite exploratory sequence: the decimal roots satisfy f_c^P(0)=0 for P=3,5,8,13,21,34,55,89. They were calculated by high-precision Newton iteration near the Fibonacci parameter estimate. Their stored distances from c* set widths 6|c_P−c*|; the first action focuses at P=3, later actions use successive distance ratios. This is a numerical proxy rather than the parapuzzle scaling theorem or a universal δ. The renderer stops at its precision limit. Picking an arbitrary point applies the selected rule only as a comparison.


## Quadratic coverage audit

`mandelbrotMemberRelation(class, member)` classifies each stored or generated real member. Direct quadratic and affine-conjugate logistic cases use the higher-precision common endpoint (c = r(2−r)/4). Sine links to the quadratic universality representative only, not its native parameter. All higher critical orders (including perturbed and generated orders) are excluded as direct quadratic accumulation points; numerical membership of their native parameter in M would not establish matching dynamics.

`mandelbrotAtlasRelation(entry, member)` connects the periodic atlas to the same saved points: D2, Q2 (two successive δ steps, same center), and the complex T2 counterpart (not certification of the real tripling candidate). Rotation families share exact **rotation-number counterparts**, not an identification of different critical orders. For digit k=1,2,3, ρ=(√(k²+4)−k)/2 and λ=exp(2πiρ), the quadratic fixed point z=λ/2 has parameter c=λ/2−λ²/4. Rational convergents p/q give main-cardioid root coordinates by the same expression; their distances define an exploratory measured zoom (width 4|c(p/q)−c(ρ)|), not a universal Siegel renormalization scale. The rotation counterpart is distinct from real Fibonacci closest returns. The lab dropdown uses the shared points; atlas links open the corresponding point directly.


## Universality view: return-field registry

`returnClasses` in classes.json is the single class registry for the Julia Album's Universality collection and the Universal Lab's Universality view. `return-field.js` (UMD, no DOM) builds it with `buildRegistry(saved)` and supplies complex-safe helpers, native and fixed-point samplers, frames, diagnostics and the δ measurement; `return-field-worker.js` computes frames off the main thread. Legacy `classes[].alpha` stays numeric: a real class refers to its legacy entry (`legacyClass`) instead of copying α or coefficients, and complex values are `{re, im}` objects only inside `returnClasses`.

Notation stays distinct: critical degree d, repetition factor m, base return period p (only p = 1 is supported), cascade level n, N = p·mⁿ. A period-3 center (rabbit, airplane) is a single superstable parameter and is rejected as an accumulation specimen.

- Native specimen f(z) = z^d + c: Dₙ = f^N(0), measured αₙ = Dₙ₋₁/Dₙ, field log₁₀|(f^N)′(Z·u)| with Z = D₀·S (reference α) or Z from Dₙ (measured). The derivative is a chain product f′(z) = d·z^(d−1), accumulated as logarithms.
- Fixed-point model g (g(0) = 1, g(u) = α·g^m(u/α) used only for validation): field log₁₀|(g^N)′(S·u)| by direct iteration, S = 1 (raw), |α|⁻ⁿ (scale only), α⁻ⁿ (aligned). The comparison reference is g′(u).
- Gray pixels are outside the guard (model) or escaping (native) or non-finite; a critical zero is drawn at the floor −12 and counted.
- δ is displayed with provenance. `measureDelta` measures it only from validated superstable centers (residual, exact primitive period, closer to c*); the reference δ is a Newton seed only, and binary64 precision failures stop the sequence with a reason.

Readiness: `supported` (quadratic doubling, upper GSK tripling, and the lower tripling by exact conjugation of c, α, δ and coefficients) or `browse-only` with a reason (quartic, sextic).

Convention review: the upper native specimen has α ≈ −2.096919 − 2.358279i while δ retains positive imaginary part. The issue #172 experimental α and all coefficients have been conjugated together for the upper specimen; the lower class is its exact conjugate. This preserves the fixed-point residual while matching the native coordinate orientation. The model remains approximate, not certified. The δ root sequence is a numerically selected candidate cascade (primitive periods and closer to c*), not a topological certificate of component adjacency.

## Independent universal polynomial systems

The Album's primary portraits and the Lab's universal-polynomial.html route use the same class registry but iterate the fixed-point Taylor polynomial directly in unscaled dynamical coordinates, with ordinary iteration counts rather than return levels. No native parameter is needed. The default X-ray uses a finite logarithmic chain derivative and masks orbits leaving the exploratory guard. The separate escape-time layer uses a conservative polynomial escape radius from leading-term dominance; it depicts the truncated polynomial's global dynamics, not a certified global Julia set of the exact universal function. The existing normalized-return viewer remains accessible via Renormalization.

## Universal fixed points as dynamical systems

`fixed-points.json` stores high-precision Taylor coefficients of universal fixed points (currently the quadratic
Feigenbaum fixed point, 49 coefficients in u = z², α to 40 digits), generated by `tools/feigenbaum-fixed-point.py`
(collocation + Newton in mpmath). They are distinct from the finite-return fits in `classes.json` (whose quadratic
z² coefficient −1.52763307 differs from the fixed point's −1.52763300 at the 10⁻⁷ level, as expected for a fitted
finite return). The Universal Lab's Universal Fixed Points family (`explore/birth-of-structure-lab/UNIVERSAL-FIXED-POINTS.md`)
keeps a tested snapshot of this file and continues g beyond the local disk through the functional equation.

## Attachment Finder

`attachment-finder.js` finds satellite attachments of any component of z^d + c for any period multiplier and builds cascades from them. See [ATTACHMENT-FINDER.md](ATTACHMENT-FINDER.md).

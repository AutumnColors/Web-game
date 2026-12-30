# Kernel families: sine, McMullen, tangent, Newton, elliptic

Five families of complex dynamics extend the Universal Lab next to the polynomial and exponential families.
They share one registry and one numerical kernel, `family-kernels.js`. The viewer asks the registry what a
family offers; it does not contain family-specific mathematics.

| Family | Map | Distinguished orbit(s) | Parameter plane default | Dynamical plane default |
|---|---|---|---|---|
| Sine | λ sin z | critical values ±λ (odd map: one orbit decides both) | Distinguished-orbit classification | Orbit sensitivity (spatial) |
| McMullen | zⁿ + λ/zᵐ (n ≥ 2, m ≥ 1; default 3, 3) | free critical points z^(n+m) = mλ/n (rotations of one another) | Distinguished-orbit classification (certified escape) | Escape time |
| Tangent | λ tan z | asymptotic values ±iλ (odd map: one orbit decides both) | Distinguished-orbit classification | Orbit sensitivity (spatial) |
| Newton | z − p/p′, p = (z − 1)[(z + ½)² − λ²] | free critical point 0 | Root destination | Root destination |
| Elliptic | ℘_Λ(z) + c (square, triangular or custom lattice) | critical values e₁ + c, e₂ + c, e₃ + c (three orbits) | Distinguished-orbit classification (three orbits) | Orbit sensitivity (spatial) |

The Universal Fixed Points category (the Feigenbaum fixed point as a dynamical system, states 11 *evaluation unresolved* and 12 *established outside the analytic domain*) is described in [UNIVERSAL-FIXED-POINTS.md](UNIVERSAL-FIXED-POINTS.md).

## Architecture

- `family-kernels.js` — registry (families, spaces, layers, parameters, markers, defaults, hash keys), the
  self-contained worker kernel `familyKernel` (copied into the Lab worker), the colour functions shared by
  the Lab, the preview lens, the album and the thumbnail generator, and the album-entry verifier.
- `geometry.js` — appends the registered families to `DYNAMICAL_FAMILIES`; `SPACE_REGISTRY`, `layerAllowed`
  and the landing page follow automatically. Polynomial layers exclude the kernel layers.
- `engine.js` — one adapter per registered space (`SPACE_ENGINES[id] = FamilyKernels.engine`), one worker
  branch (`m.fam` → `sampleFamily`), one extra per-pixel channel block `Y`, and `paintFamily` for the kernel layers.
  McMullen also fills the Lab's own escape step T and smooth fraction F, so the existing Escape time, Black/white,
  Orbit sensitivity (masked) and Green potential layers work unchanged.
- `lab.js`, `overlays.js`, `julia-lens.js`, `fractal-controls.js`, `system-picker.js`, `family-landing.js`,
  `index.html` — single hooks: link keys, world-change key, pin classification, preview lens, fractal-control
  fields, configuration-screen descriptor, thumbnails, navigation and marker panels.
- `family-ui.js` — viewer-side glue (markers, lens drawing, parameter ↔ dynamical navigation, fractal-control
  fields, configuration descriptors, thumbnails).
- `../julia-album/family-presets.json` — the single source of named configurations, read by the album and by the
  configuration screen (named sets, cycle-length filter, parameter-plane presets such as n = m = 3 vs n = m = 2).
- `family-thumbs/` — precomputed thumbnails (`generate.cjs`; `--check` recomputes them in CI).

There is no family selector in the viewer. Family and space are chosen on the landing page; the viewer's
navigation panel only switches between the parameter plane and the dynamical plane of the same family.

## Per-pixel numbers

`sampleFamily(pixel, P, out)` returns: escape/excursion step T, smooth escape fraction F (McMullen), sensitivity
S = ln(1 + |D|) and arg D at the stopping step, state, period, multiplier (or last point), spherical sensitivity,
steps to a decision, destination (root, escape route, attracted-orbit mask), log₁₀ pole distance, finite-time
Lyapunov indicator ln|D|/n, orbit agreement, and per-orbit S and state for the elliptic parameter plane.

### States (never merged into "escaped / inside")

1 certified escape (McMullen only) · 2 attracting cycle (numerical: the orbit closes within 10⁻¹¹ relative and
the product of derivatives over one period has |μ| < 1) · 3 converged to a root (|z − r| ≤ 10⁻¹⁰(1 + |r|)) ·
4 pole reached (the orbit ends at ∞) · 5 large finite excursion (|Im z| > 64 for sine, |Re z| or |Im z| > 10⁸;
not escape) · 6 overflow or invalid evaluation · 7 budget exhausted, bounded · 8 budget exhausted, large ·
9 degenerate parameter (λ = 0 for sine and tangent; λ = 0 in the McMullen parameter plane) ·
10 strong expansion: |D| > e⁴⁰ ≈ 2·10¹⁷ before any decision (numerical cutoff, unresolved; see below).

### Derivatives and sensitivity

Spatial: D₀ = 1, D_{k+1} = f′(z_k) D_k. Parameter: P_{k+1} = f′(z_k) P_k + ∂f/∂θ(z_k), with P₀ the derivative of
the seed: sine +λ → 1; tangent +iλ → i; McMullen critical point c = (mλ/n)^(1/(n+m)) → c/((n+m)λ); Newton 0 → 0;
elliptic e_j + c → 1. D is kept as e^dl·d to avoid overflow. S = ln(1 + |D|) at the stopping step is the same
quantity as the Lab's existing orbit sensitivity (Orbit sensitivity — full field, `waves`); in parameter planes it is
the parameter sensitivity. For the kernel families it is displayed on a logarithmic colour scale, because attracted
orbits make it span hundreds of decades.

Spherical sensitivity: σ = |D|(1 + |z₀|²)/(1 + |zₙ|²) (spatial, spherical metric at both ends) and
σ = 2|P|/(1 + |zₙ|²) (parameter; spherical output metric, Euclidean parameter metric). Displayed as ln(1 + σ).

Sensitivity regions: the Lab's existing Sensitivity ridges layer (`ridges`, unchanged, computed from S) and a
separate Linear-response radius r = ε/|D|, ε = 10⁻³, shown as log₁₀ r — a local linear approximation, not a
guaranteed stability region.

Several orbits (elliptic parameter plane): aggregate S = maximum of the three orbit sensitivities; individual
orbit sensitivities are separate layers; Orbit agreement is a separate classification (one shared cycle, two or
three different cycles, mixed fates, none attracted with the same or different states).

Derivative cutoff: for every family without a certified escape test (all but McMullen) the orbit stops when
|D| > e⁴⁰; past that point the rounding of z₀ is amplified beyond O(1), and continuing would only follow a
pseudo-orbit. This bounds the cost of chaotic regions (elliptic maps are chaotic on most of the plane).

## Family notes

- **Sine.** sin is evaluated as sin x cosh y + i cos x sinh y with x reduced modulo 2π. λ ↦ −λ: f₋λ = −f_λ and
  −z commutes with the odd map, so f₋λ² = f_λ² (same fates, periods may differ); λ ↦ λ̄ is a conjugation.
- **McMullen.** Certified escape radius R: R^(n−1) − |λ|R^−(m+1) ≥ 5/4, so |f(z)| ≥ 1.25|z| for |z| ≥ R.
  Certified trap disk ρ: |λ|ρ^−m − ρⁿ ≥ R, so the disk around the pole maps beyond R; the disk is connected and
  contains the pole, hence lies in the trap door T. The step out of the disk is taken in logarithms. Both bounds are
  checked in floating point, not interval arithmetic. λ = 0 is the polynomial zⁿ (z = 0 a superattracting fixed point,
  not a pole). Escape route (parameter plane): critical value beyond R · critical value in the trap disk · later entry
  into the trap disk · later crossing of R; the escape trichotomy (Devaney–Look–Uminsky 2005, 1/n + 1/m < 1) gives
  the topological interpretation only where its hypotheses are met.
- **Tangent.** tan(x + iy) = [2e sin 2x + i sgn(y)(1 − e²)] / [(1 − e)² + 4e cos² x], e = exp(−2|y|): no overflow
  for large |y| and no cancellation at the poles π/2 + kπ. Poles end the orbit (state 4); no asymptotic-value
  orbit is treated as a critical orbit.
- **Newton.** N(z) = z − 1/S₁, S₁ = Σ 1/(z − r_j), N′ = 1 − S₂/S₁², ∂N/∂λ = (1/(z − r₂)² − 1/(z − r₃)²)/S₁².
  Exact with repeated roots (λ = 0, ±3/2: multiplier ½ at the double root). A pole of N is where S₁ cancels
  (|S₁| ≤ 10⁻¹³ Σ|1/(z − r_j)|). λ and −λ give the same polynomial.
- **Elliptic.** Λ = ω(Z + τZ), τ reduced to the standard fundamental domain (ω absorbs the factor).
  ℘_τ(u) = (πθ₂θ₃ θ₄(πu)/θ₁(πu))² − π²(θ₂⁴ + θ₃⁴)/3 with Jacobi theta series in the nome q = e^{iπτ},
  |q| ≤ e^{−π√3/2}; 4–7 terms (chosen per lattice for 10⁻¹⁸), z reduced to the cell first. ℘′ from the series
  derivatives. Validated by periodicity, parity, ℘′² = 4℘³ − g₂℘ − g₃, the Laurent expansion, the lemniscatic
  value g₂(Z + iZ) = 4ϖ⁴, g₂ = 0 for the triangular lattice and a direct lattice sum. Degenerate or
  ill-conditioned lattices are rejected (Im τ ≤ 0.001|τ|, |τ| ≥ 1000, scale outside [0.001, 1000]).
  c ↦ c + ω is a conjugacy, so the parameter plane is lattice-periodic.

## Tests and tools

- `node --test explore/birth-of-structure-lab/family-kernels.test.cjs` — mathematics (13 tests).
- `node --test explore/birth-of-structure-lab/families.browser.test.cjs` — complete workflow per family and an
  unchanged-existing-families check (needs `python3 -m http.server 8765` at the repository root and Playwright).
- `node explore/birth-of-structure-lab/family-thumbs/generate.cjs [--check]` — thumbnails.
- `node explore/birth-of-structure-lab/family-benchmark.cjs [width height]` — single-thread kernel throughput.

## Mathematical review additions

The expansion cutoff is applied to the Euclidean derivative modulus at every step:
the first step with ln|D| > 40 is marked unresolved, not escaped. The exact
McMullen pole maps to infinity, so escape is certified but its affine derivative
is unavailable. The response-rate layer distinguishes spatial finite-time
Lyapunov indicators from parameter derivatives.

Sensitivity regions use fixed decade bands of the linear-response radius
(10^-3 / |D|); these are local first-order contours, not certified stable
neighbourhoods. Calibrated sensitivity uses a fixed S = ln(1 + |D|) scale
from 0 to 40 across kernel families, while the original adaptive view is
retained for detailed exploration. A common scale does not imply common
iteration horizons or parameter units.

## Symmetry research families

- **Antiholomorphic (Multicorn / Tricorn):** f(z) = conjugate(z)^n + c, n = 2…8.
  Critical orbit starts at 0. A real Jacobian is propagated column by column:
  D_x ← n conjugate(z)^(n−1) conjugate(D_x) + 1 and
  D_y ← n conjugate(z)^(n−1) conjugate(D_y) + i in parameter space (initial columns zero).
  In dynamical space omit the forcing, and initialize columns (1,i).
  Standard sensitivity uses the largest singular value of this Jacobian, with no assigned complex phase.
  Real and imaginary direction layers use column norms, and Weak sensitivity mode uses the smaller
  singular value. All are ln(1 + magnitude). For an odd-period return the cycle coefficient is
  antilinear; its modulus determines attraction, not a holomorphic multiplier phase.
- **Symmetric cubic:** f(z) = z³ + az. Critical points ±sqrt(−a/3) are exchanged by odd symmetry,
  so one critical value v = (2a/3)sqrt(−a/3) suffices. Its derivative with respect to a is
  sqrt(−a/3) on each local branch (zero at a=0); the other branch gives the opposite orbit.
  The parameter forcing is z and the spatial derivative is 3z²+a.
  Exact quotient w = z² satisfies w_next = w(w+a)²; the viewer evaluates the original cubic.
- Both maps use mathematical escape bounds, evaluated in floating point: for antiholomorphic
  maps R=max(2,|c|+1), for the cubic R=max(2,sqrt(|a|+2)). Strictly outside R the modulus grows.
  Undecided pixels after the iteration budget are not proofs of boundedness or connectedness.
  The new families provide named presets, parameter ↔ dynamics navigation, and sensitivity regions.

### Colored sensitivity ridges

The original black/white ridge mask is shared by **Sensitivity ridges — Phase** and **Sensitivity ridges — Magnitude**. The phase palette is cyclic, fixed in angle and approximately constant perceptual lightness (OKLCH); undefined phase is gray, including antiholomorphic Jacobian samples. Magnitude uses the existing raw log sensitivity S and the 2nd–98th percentiles of the detected ridge pixels only, with a visible nonblack sequential palette. In Current layer, lock the measured range to compare different views; the locked range is also carried in the viewer link. Active expedition playback/recording keeps the initial available magnitude range. These are finite stopping-orbit measurements, not a proof of an intrinsic ridge or stability boundary.

### Native Riemann zeta (dynamical only)

The map is (z \mapsto \zeta(z)), with each pixel the initial point and no
parameter plane, parameter picker, or distinguished critical seed. Euler–Maclaurin
continuation and its analytic derivative share the worker kernel. The initial
camera is centered near the first nontrivial zero; the default layer is sensitivity
ridges. Optional markers show known zeros, the pole, an attracting fixed point
and the critical strip. This is a finite, double-precision explorer, not a
certified Julia-set classification: the evaluation domain is Re z ≥ −8,
|Im z| ≤ 128 and cancellation can reduce accuracy on the left. Excursions outside
the domain are not certified escape. No album parameter presets are appropriate
for this single map.

## Orbit of the pin (all planes)

`pin-orbit.js` draws the orbit of the pinned point in every plane that has one, from one switch in the Layers panel
(link key `po=1`). Dynamical planes: the orbit of z₀. Parameter planes: the orbit of the plane's distinguished point for
the pinned parameter (`FamilyKernels.distinguishedOrbit`; Mandelbrot/Multibrot: the critical orbit of 0; exponential
parameter plane: the singular value), drawn in the same complex coordinates. The elliptic parameter plane (three
inequivalent orbits), geometric constructions, finite return maps, polar / log-polar / Böttcher views, the exponential
coordinate lift and derived fields draw nothing and say why. The pin label lists z₁…z₃. The kernel families' former
"Orbit of the pin" marker is this switch.

## Exponential Inversion

`f(z) = λ exp(1/z^m) + c` with inverse power m = 1…8. For nonzero λ, zero is an
essential singularity, not a pole; c is the sole finite asymptotic value at zero,
and there are no finite critical points. The map extends at infinity with value
λ+c. λ=0 is extended as the constant c. Parameter pixels vary c at fixed λ and m,
and start the asymptotic-value orbit at c with derivative 1. There is no radial
escape certificate: large excursions and unresolved evaluations remain distinct
from attraction and exact singularity hits.

The direct phase layer shows arg(f−c) and bands in ln|f−c| in log-polar arithmetic;
it is not a Julia-set classification. Numerical phase above the precision cutoff
and overflow/underflow in the iterated evaluator are left unresolved. The inverse
power controls the angular sectors; an essential singularity has no finite pole order.

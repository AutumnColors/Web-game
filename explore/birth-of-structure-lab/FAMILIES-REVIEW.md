# Review handoff: five new dynamical families in the Universal Lab

Branch `kernel-families`, based on `main` at c9a3cd4 (merge of #170 family-system-picker). Not merged.
Mathematical reference: `FAMILIES.md`. Named configurations: `../julia-album/family-presets.json`.

## 1. Architectural changes

- One registry and one numerical kernel for all five families: `family-kernels.js`. It declares each family's
  definition, parameters, both spaces, distinguished orbits and their seed derivatives, layers, default layers,
  markers, link keys and default views. It holds the worker kernel (`familyKernel`, self-contained, copied into the
  Lab worker as source), the colour functions (shared by Lab, preview lens, album and thumbnail generator), the
  single-point classifier and the album-entry verifier.
- The viewer stays family-agnostic: `geometry.js` appends the registered families to `DYNAMICAL_FAMILIES`, so
  `SPACE_REGISTRY`, `layerAllowed`, the landing rows, the configuration-screen layer group and the quick layer bar
  follow from the registry. Each other file has single hooks keyed on `SPACE_REGISTRY[id].kernel`.
- Worker: one branch (`m.fam`), one extra per-pixel channel block `Y` (6 floats; 12 in the elliptic parameter plane).
  McMullen also writes T and F, so the existing Escape time, Black/white, Orbit sensitivity and Green potential
  layers render it unchanged.
- No family selector in the viewer. The viewer's navigation panel switches only between the parameter plane and
  the dynamical plane of the current family (and frames the elliptic fundamental cell).
- Presets have one source: `family-presets.json`; the album tabs, the configuration screen's named sets, its
  cycle-length filter and its parameter-plane presets (McMullen n = m = 3 / n = m = 2, elliptic lattices) all read it.

## 2. Files

Added: `explore/birth-of-structure-lab/family-kernels.js`, `family-ui.js`, `family-kernels.test.cjs`,
`families.browser.test.cjs`, `family-benchmark.cjs`, `family-thumbs/generate.cjs` and ten PNGs, `FAMILIES.md`,
this file; `explore/julia-album/family-presets.json`.

Modified: `explore/birth-of-structure-lab/engine.js`, `lab.js`, `geometry.js`, `overlays.js`, `julia-lens.js`,
`fractal-controls.js`, `system-picker.js`, `family-landing.js`, `index.html`, `geometry.test.cjs`,
`controls.browser.test.cjs`; `explore/julia-album/systems.js`, `selection.js`, `families.js`, `index.html`,
`README.md`; `.github/workflows/birth-controls-regression.yml`, `scripts/regression-scope.py`.

Two existing assertions changed because the intended behaviour changed (the family list now has seven entries):
`geometry.test.cjs` and `controls.browser.test.cjs` ("clean family launcher"). No assertion was weakened.

## 3. Family by family

- **Sine** λ sin z. Parameter plane follows the critical value +λ with P₀ = 1; −λ is not computed because the map
  is odd (its orbit is the negative). Large |Im z| (> 64) or |Re z| (> 10⁸) is reported as a large excursion, never
  as escape. λ = 0 is a degenerate constant map.
- **McMullen** zⁿ + λ/zᵐ, default n = m = 3, any 2 ≤ n ≤ 8, 1 ≤ m ≤ 8. Moving critical point c = (mλ/n)^(1/(n+m))
  with P₀ = c/((n+m)λ); one representative orbit (f(ωz) = ωⁿf(z) for ω^(n+m) = 1). Certified escape radius and
  certified trap disk (floating point). λ = 0: the polynomial zⁿ in the dynamical plane (0 is not a pole);
  degenerate in the parameter plane. Escape-route classification of the critical orbit.
- **Tangent** λ tan z. Asymptotic value iλ with P₀ = i (one orbit by oddness); no critical-point algorithm is used.
  Overflow-free tangent formula; poles end the orbit. λ = 0 degenerate.
- **Newton** for (z − 1)[(z + ½)² − λ²]. Free critical point 0 (P₀ = 0). Root convergence, non-root attracting
  cycles and poles are separate states. Exact handling of repeated roots via Σ 1/(z − r_j).
- **Elliptic** ℘_Λ + c. Square, triangular and custom lattices with scale and orientation; τ reduced by SL₂(Z).
  Theta-series ℘ and ℘′. Three critical-value orbits; aggregate (maximum) and individual sensitivities, agreement.
  Default: square lattice of periods 2, 2i and c = 1 − ℘(1) (superattracting fixed point at the half-period 1).

## 4. Layers

P = parameter plane, D = dynamical plane. "Lab" marks an existing Lab layer reused unchanged.

| Layer | Sine P/D | McMullen P/D | Tangent P/D | Newton P/D | Elliptic P/D |
|---|---|---|---|---|---|
| Distinguished-orbit classification | **P** | **P** | **P** | – | **P** |
| Root destination | – | – | – | **P D** | – |
| Attracting basins | D | D | D | D | D |
| Escape time (Lab) | – | P **D** | – | – | – |
| Black/white, Green potential, masked sensitivity (Lab) | – | D | – | – | – |
| Orbit sensitivity, full field (Lab `waves`) | P **D** | P D | P **D** | P D | P (max) **D** |
| Sensitivity ridges (Lab) | P D | P D | P D | P D | P D |
| Linear-response radius | P D | P D | P D | P D | P D |
| Spherical sensitivity | P D | P D | P D | P D | P D |
| Finite-time Lyapunov indicator | P D | P D | P D | P D | P D |
| Detected cycle period | P D | P | P D | P | P D |
| Convergence speed | P D | P D | P D | P D | P D |
| Numerical orbit states | P D | P D | P D | P D | P D |
| Escape route | – | P D | – | – | – |
| Large-excursion time | P D | – | – | – | – |
| Pole proximity | – | D | P D | D | D |
| Orbit agreement | – | P (comparison orbit) | – | – | P |
| Orbit 1/2/3 sensitivity | – | – | – | – | P |

Bold = default. Markers (off by default, one switch each): symmetry axes and exceptional parameters (P);
critical points, critical values, asymptotic values, poles, roots, certified escape circle and trap disk,
fundamental cell, lattice points, half-periods, orbit of the pin (D).

## 5. Classification methods and tolerances

Attracting cycle: Brent-style return check with tolerance 10⁻¹¹·max(1, |z|); period measured up to 512 steps
(return within 8× that tolerance); attracting only if ln|μ| < −10⁻⁹ over one period; closed but not attracting →
"budget exhausted, bounded". Root: |z − r| ≤ 10⁻¹⁰(1 + |r|), coincident roots (≤ 10⁻¹⁴) share the lowest index.
Newton pole: |S₁| ≤ 10⁻¹³ Σ|1/(z − r_j)|. Tangent pole: distance to π/2 + kπ below 10⁻¹⁴·max(1, |x|).
Elliptic pole: reduced distance to a lattice point below 10⁻¹³ (lattice units). McMullen: certified radius R with
R^(n−1) − |λ|R^−(m+1) ≥ 1.25; certified trap disk ρ with |λ|ρ^−m − ρⁿ ≥ R (both re-checked after the root
finder). Excursion cutoffs: |Im z| > 64 (sine), |Re z| or |Im z| > 10⁸ (sine, tangent, elliptic), 10¹² (Newton).
Derivative cutoff |D| > e⁴⁰ (all but McMullen). Iteration budgets: sine 300, tangent 300, McMullen 300/500,
Newton 120, elliptic 200/160 (dynamical/parameter), rising with depth to at most 4000; the pin classifier uses 4000.

## 6. Derivatives and sensitivity

Spatial D₀ = 1, D_{k+1} = f′(z_k)D_k; parameter P_{k+1} = f′(z_k)P_k + ∂f/∂θ(z_k) with the seed derivatives of
section 3 (elliptic: 1). Stored S = ln(1 + |D|) at the stopping step, the existing Lab definition; colour scale
logarithmic for these families. Spherical: |D|(1 + |z₀|²)/(1 + |zₙ|²) and 2|P|/(1 + |zₙ|²) (Euclidean parameter
metric). Linear-response radius ε/|D|, ε = 10⁻³, labelled as a linear approximation. Aggregate over several orbits:
maximum. All derivatives are tested against finite differences (map, parameter, seeds, propagated orbits, the
logarithmic McMullen trap-disk step, spherical against chordal distances).

## 7. Album entries (31) and evidence

Every entry with a claim carries a `check` that the test suite recomputes (`verifyPreset`); all pass.

- Sine (7): λ = ½ attracting fixed point 0 [exact]; λ = π/2 critical point π/2 fixed [exact]; λ = −π/2 critical
  2-cycle ±π/2 [exact]; λ = 1 parabolic 0, no attracting claim [exact]; λ = 2.95 period 3, λ = −1.13i period 4,
  λ = 1.5 + 0.2i period 1 [numerical].
- Tangent (6): λ = ½ attracting 0 [exact]; λ = 2, J = ℝ ∪ {∞} via the invariant half-planes and Denjoy–Wolff
  [exact argument, fixed point iy₀ and multiplier recomputed]; λ = 1 parabolic [exact]; λ = iπ/2 asymptotic value
  on a pole [exact]; λ = 1.6i period 2, λ = 0.4 + 1.2i period 4 [numerical].
- McMullen (7): λ = 1 Cantor set [escape-trichotomy case 1; critical values certified beyond R];
  λ = −0.01 Cantor circles expected [critical values certified in the trap disk; T ≠ B not checked];
  λ = −0.04 + 0.137i Sierpiński candidate [numerical; trichotomy hypothesis not certified]; λ = ⅛ critical fixed
  point [exact]; λ = −⅛ critical 2-cycle ±i/√2 [exact]; λ = 0.0275 period 3 [numerical]; n = m = 2, λ = −1/16
  [comparison, no topology claim].
- Newton (6): z³ − 1 (0 is a pole of N) [exact]; z³ − z [exact]; non-root superattracting 2-cycle at
  λ ≈ −0.3333i, from z³ − 2z + 2 scaled by its real root [exact up to rounding]; double roots λ = 0 and λ = 3/2
  (multiplier ½) [exact]; λ = 0.05 nearly colliding roots.
- Elliptic (5): superattracting half-period for square, triangular and a custom lattice (c = ω₁/2 − e₁)
  [exact up to rounding]; square and triangular c = 0 [no classification].

References cited in entries: Devaney–Look–Uminsky, *The escape trichotomy for singularly perturbed rational maps*,
Indiana Univ. Math. J. 54 (2005); McMullen, *Automorphisms of rational maps* (1988). Please check these citations.

## 8. Tests (commands and results on this branch)

```
node --test <all 33 unit files of the birth-controls workflow + family-kernels.test.cjs>   # 204/204 pass (191 before)
node explore/birth-of-structure-lab/family-thumbs/generate.cjs --check                    # 10/10 up to date
python3 -m http.server 8765 &   # repository root
node --test --test-concurrency=1 <the 13 existing browser suites> explore/birth-of-structure-lab/families.browser.test.cjs
                                                                                          # 52/52 pass (46 before)
```

Baseline before any change: 191/191 unit, 46/46 browser.

## 9. Performance (single thread, `family-benchmark.cjs`, 390 × 844, Xeon 2.3 GHz, Node 22)

| Space | ms | µs/px |
|---|---|---|
| sine P / D | 433 / 268 | 1.3 / 0.8 |
| McMullen P / D | 1214 / 116 | 3.7 / 0.4 |
| tangent P / D | 3227 / 1726 | 9.8 / 5.2 |
| Newton P / D | 730 / 805 | 2.2 / 2.5 |
| elliptic P / D | 20686 / 5611 | 62.8 / 17.1 |

The Lab splits this among 2–8 workers and shows 1/64 and 1/9 previews first. In the headless mobile browser test the
elliptic parameter plane settles in about 12 s on this 2-core container; everything else in 1–4 s. Landing thumbnails
are precomputed PNGs loaded when the card scrolls into view; no family is rendered on the landing page.

## 10. Layouts

Checked with screenshots at 390 × 844 (mobile) and 1280 × 800 (desktop): landing family rows, configuration step,
parameter and dynamical planes, preview lens with "Open dynamical plane ↗", album family tabs, two-screen Prepare.
No page errors.

## 11. Incomplete, approximate or possibly problematic

- No existing layer is named "sensitivity regions / radius". I mapped it to the existing Sensitivity ridges layer
  (unchanged) plus a new, separately labelled Linear-response radius. Please confirm this is the intended meaning.
- The derivative cutoff |D| > e⁴⁰ is a new numerical state; in chaotic regions S saturates near 40 and the picture
  shows the time to the cutoff. It keeps elliptic maps usable.
- Kernel-family sensitivity uses a logarithmic colour scale (same quantity S; display differs from polynomial Julia).
- Entering or leaving full-field sensitivity or Green potential re-renders: existing `setMode` behaviour, unchanged.
- Theta-series ℘ loses relative accuracy as ~10⁻¹⁶/|z − ω| near lattice poles (cancellation in θ₁).
- Tangent: cycles with |μ| ≈ 0 and long periods appear where the asymptotic orbit reaches |Im z| ≳ 18, where tan
  rounds to ±i exactly; these are numerical detections.
- McMullen certificates use floating point, not interval arithmetic; T ≠ B (Cantor circles) and the Sierpiński
  hypothesis are not certified.
- Elliptic custom lattices: e₁, e₂, e₃ refer to the reduced basis, not the basis typed in.
- Not exploited: Newton λ ↦ −λ symmetry (same map) and conjugation symmetry; could halve parameter-plane cost.
- Orbit tracing is an overlay of the pinned orbit (200 points), not a pixel layer. The fundamental-cell view is a
  framing action plus marker, not a separate coordinate mode.
- Thumbnails are static: they do not follow palette changes. Album card previews are rendered on idle (84 px).
- No GPU path exists in the Lab; the CPU workers were extended.
- Fixed in passing: the album's polynomial sub-tabs stayed visible on other family tabs (`[hidden]` vs `display:flex`).

## 12. Commits

See `git log main..kernel-families`. Checkpoints: kernel and tests → viewer integration → album → CI, docs.

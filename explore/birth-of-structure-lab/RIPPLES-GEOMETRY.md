# From Ripples to Geometry — expedition notes

Entry: first card of the Birth of Structure expedition menu (`#ripples-geometry-entry`, preferred index 1; every other preferred index shifted by one, relative order unchanged). Also in the Expedition panel.

## Files
- `ripples-math.js` — isolated numerical engine (UMD: `window.RipplesMath` / `require`). No DOM.
- `ripples-tutorial.js` — dock (TutorialShell), zoomable plotting stage, ten chapters, CSV export, preferences (`localStorage: ripples-geometry-prefs-v1`).
- `ripples-math.test.cjs` — numerical regression (11 tests). `ripples.browser.test.cjs` — phone/landscape browser regression.
- One-line hook in `overlays.js` (probe ring on the Mandelbrot view, chapter 10 return).

## Engine
Period-2 bulb in λ = 4(c + 1); a = (−1 + √(1 − λ))/2; Eₖ = z₂ₖ − a, Sₖ = ∂Eₖ/∂c.
Long runs use Eₖ₊₁ = λEₖ + BEₖ² + HEₖ³ + Eₖ⁴ (b = −1 − a, B = 2b + 4a², H = 4a) and its exact c-derivative, in scaled form (unit mantissa + log amplitude, accumulated phase): no underflow to k = 3000 at |λ| = 0.5. Validated against direct iteration of z and dz/dc at early steps (rel. diff ≲ 1e−13); the direct method is shown losing digits later.

**Disclosure:** the recurrence's linear coefficient is λ. Recovering r = |λ| in Test 3 checks the machine; it is not an independent discovery. Measured zeros are counted and excluded from log fits, never replaced.

## Results produced by the code (not hardcoded)
| Quantity | This implementation | Historical (brief) |
|---|---|---|
| Test 2 mean p, 128–1024 / 256–1024 / 512–1024 | 1.97606 / 1.98253 / 1.98742 | 1.972555 / 1.981403 / 1.987179 |
| Power law beats exponential | 18/18 in every window | — |
| Test 3 mean sensitivity p (256–1024) | 0.99596 | 0.997290 |
| Test 3 orbit p | ~1e−10 | ≈ 0 |
| Test 3 pass (36 fits, tolerances 0.05 / 0.1%) | 36/36, 0 unresolved | — |
| Test 1 blind geometer | 19/19 (8 catalogue, 8 unseen, 3 irrational) | — |
| B_q(1024) vs q·|Im β| | agree to 0.1–0.3% | — |

Fitted β agrees with the Koenigs ratio β = (λ/4)Sₖ/Eₖ − k to < 1e−6.

## Finding worth reviewing
On the ray θ = 2π/5, Im β changes sign at |λ| ≈ 0.526928 (also q = 6 near 0.78, {8/3} near 0.77 and 0.93). There the closure does not drop to a faster power law: it falls geometrically to the rounding floor, as Sₖ ∼ Aλᵏ(k + β) with real β predicts (arg(k + β) ≡ 0). Shown as chapter 10 step 6.

## Categories kept separate
Every chapter has *Measured*, *Explanation · established theory* and *Open hypotheses*. The spatial ripples of Chapter 1 are explicitly **not** explained. The candidate link (Chapter 2's ring of near-zeros of dzₙ/dc, where Sₖ cancels a′(c)) is stated as an untested hypothesis.

## Not available
The standalone prototypes listed in the brief (ridge-expedition.html, test2.html, …) were not in the repository; the engine was reconstructed from the brief's specifications.

Chapter 1 note: the lab's existing layers show the interior ring only for some iteration counts and render resolutions (e.g. Sensitivity at 30 iterations shows it at phone DPR 2; Sensitivity ridges at 100 iterations shows it at DPR 1 but not at DPR 2). The chapter exposes both controls instead of hiding this.

## Reviewed radiation viewer
Chapter 6 now opens a nine-probe gallery (eight catalogue resonances plus a freely
tunable angle). Each path is the sequence of computed points, with no forced
closure, and the user can display either E or S, a common uniform fit within each
probe (raw amplitude ratios), entrance alignment, or unit-radius normalization.
The Mandelbrot overlay plots the same paths as small screen-space glyphs anchored
at their actual parameters c = −1 + λ/4; their size is illustrative, not a spatial
measurement in the parameter plane. Changing k, radius, free angle or source
recomputes the data. The gallery CSV includes visible coordinates and complete
log-amplitude / phase histories. The original sampled-vs-exact comparison remains
available by tapping a named gallery cell. Named rational angles are deliberately
selected inputs; a near-closed trace is therefore not evidence of a new
independent geometry theorem. The free angle and blind geometer are controls.
This does not establish a spatial ridge mechanism beyond the period-2 bulb.

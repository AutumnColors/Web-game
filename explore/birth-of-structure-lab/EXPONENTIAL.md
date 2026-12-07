# Exponential dynamics in the Universal Lab

Families (`exponential-math.js`, one module shared by the Lab, its worker, the Album and the tests):

| Family | Map | Singular value | Escape |
|---|---|---|---|
| classical | λ e^z | 0 (asymptotic) | numerical only: Re z > 700 means “left the computable range”, not proven escape |
| centered | λ (e^z − 1) | −λ (asymptotic) | numerical only |
| bridge | λ[(1 + z/n)^n − 1] = λ·expm1(n·log1p(z/n)) | −λ (critical value of −n) | certified polynomial bound |
| poly | λ z + a z² (a = 1) | −λ²/(4a) | certified bound (2 + |λ|)/|a| |

Centered λ is conjugate to classical λe^{−λ} by w = z + λ (tested); “Centered parabolic” and “Parabolic threshold” are the same system.

## Layers
Common: escape step, black/white, orbit sensitivity, sensitivity ridges, unmasked sensitivity, rotation phase.
Exponential: numerical states (`xclass`), attracting basins, escape channels, filaments, 2πi periodicity, nonlinear response (`xnonlin`), return drift (`xdrift`).

Numerical states are explicit: escaped (certified), left the computable range, attracted cycle (numerical, |multiplier| < 1), near anchor at the limit, bounded at the limit, unresolved, precision lost. None is a proof of Fatou or escaping-set membership.

## Local fields
`N_R(u) = (F(z* + Ru) − z* − μRu)/R^e` and `D_{q,R}(u) = (F^q(z* + Ru) − z* − Ru)/R^m`, at any fixed point or cycle (anchor period).
The stable mode evaluates the Taylor series obtained by composition (orders below the measured leading order are set to zero after a separation test), so the leading-order shape survives at R = 1e−4 and beyond. The direct mode shows the cancellation floor. Coefficient normalization divides by A.

Verified benchmarks (Taylor composition, independently with sympy): P⁴(z) − z = (−10 − 6i)z⁵ + (−24 + 6i)z⁶ + …, E⁴(z) − z = (−1 − 5i)/120·z⁵ + (1/40 − 3i/80)z⁶ + …, |A_P|/|A_E| = 274.4504999505.
The signature reports the order from the series together with a direct check (slope of log|D| and winding on circles). Winding counts every fixed point of F^q inside the circle; it equals m only where no other one is that close.

## Not yet available
`pi-julia-expedition-v2.html` was not found in the repository, its branches, Google Drive or earlier chats. Without it, the following are not implemented, to avoid substituting a look-alike: the compatibility normalization with the original numerical floor, the four-probe mechanism (Jacobians, matrix B, X′ = BX, circulation, π recovery, CSV), and the five-stage expedition. Also pending: fixed/periodic/singular-orbit markers drawn on the map, Save to Album for exponential portraits, and synchronized cameras between screens.

## Exponential Parameter Plane (`f=expparam`)

Pixel = λ, orbit of the asymptotic value: z₀ = 0, z → λe^z (multiplicative, `ec=mul`, default), or pixel = c, w₀ = c, w → e^w + c with λ = e^c (additive, `ec=add`; conjugate by w = z + c). Both are iterated directly, not mapped onto each other.

Classification (`sampleExponentialParameter`, worker and pin share it):
- a short return |F^p(z) − z| only nominates p;
- Newton refines the p-cycle; the primitive period is read from the refined cycle;
- the multiplier μ = Π cycle points (Π e^w additive) must satisfy |μ| < 1;
- the orbit must have converged: within 1e−6 of the cycle, or within 1e−3 with four successive returns contracting monotonically.
An orbit spiralling at a near-rational rotation inside the period-1 component (the prototype's false higher periods) is refined back to period 1 and is not accepted before it converges.

States: attracting period p · numerical overflow (Re z > 700: conservative floating-point cutoff; never called escape) · bounded at the limit · unresolved · precision lost (|Im z| > 1e12 with Re z > −40). An orbit that passes Re z > 50 is followed further: when the next point has a large negative real part it returns to 0, and these are genuine, strongly attracting tongues.

Benchmark: the exact period-1 boundary λ(θ) = e^{iθ − e^{iθ}} (c(θ) = iθ − e^{iθ} + 2πik), real points 1/e and −e, overlay `eb=1`. Membership is checked independently with the principal Lambert W: period 1 ⇔ |W₀(−λ)| < 1.

Layers: attracting period (default), numerical states, parameter sensitivity (d/dλ or d/dc; attracting and overflowing parameters normalized separately; for overflowing parameters the value when Re z first passes 50), sensitivity ridges, derivative phase, overflow step, black/white. Iterations grow with depth (512 at home); slow convergence near |μ| = 1 shows as grey and resolves with more iterations — accepted periods never change.

Pin: period and |μ| (16384 iterations), Julia preview, “Julia set of the pin” (classical λe^z at that λ, anchor = its attracting fixed point; “← Parameter plane” returns with the same parameter selected), “Julia set in a second screen” (screens.html; inside a screen the plane stays loaded and its pin is kept).

Not yet compared with `exponential.html`, which was not found in the repository, its branches or earlier chats.
The exponential Julia view and Julia Lens now use the same default numerical cutoff Re z > 700. Explicit legacy `ee` link values remain reproducible; the cutoff is never a proof of escape. The bridge uses its certified polynomial bound instead of a real-part cutoff.

### Explore (rotation coherence)
The default exponential dynamical-plane layer reproduces the original π expedition: 100 iterations in Auto, width 4 about zero, light cyan for coherent successive rotations and navy for interrupted observations. Its historical finite cutoff (Re > 30 or |Im| > 10¹² for exponential maps; radius 4 for the comparison polynomial) is an observation mask, not certified escape. Numerical classification and other orbit layers retain their separate cutoff. Explicit local-field links remain supported. Switching between Explore, nonlinear response, return drift and global orbit layers rebuilds the mathematical engine.

### Exponential coordinates
The dynamical plane offers Exponential (u = e^z) for the classical and centered families. Every pixel is lifted by the principal logarithm and evaluated with the existing orbit layer. This identifies vertical translates by 2πi; the negative real axis is the branch seam, and u=0 is excluded. Explore still measures the original z-orbit, not rotation in the quotient plane. The centered fixed point z=0 maps to u=1. Local Taylor fields and polynomial families stay in their original coordinates. Links store xc=1.

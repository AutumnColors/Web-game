# Exponential dynamics in the Universal Lab

Families (`exponential-math.js`, one module shared by the Lab, its worker, the Album and the tests):

| Family | Map | Singular value | Escape |
|---|---|---|---|
| classical | λ e^z | 0 (asymptotic) | numerical only: Re z > 50 means “left the computable range”, not proven escape |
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

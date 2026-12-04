# Scientific stabilization

Baseline: 26b9d3bcdbad3cc3cd320a93d9f3b5e1eb5b27b5. The December 4 audit is a starting point, not proof of correctness.

- Parameter Böttcher derivative fixed in worker and main thread; unchanged Newton tolerance until convergence is benchmarked.
- Renormalization excludes only certified escapes, including the final iterate. At c=-1.4011551890920506, n=1, coverage changes from 1 to 0.7231833910034602 and RMS from 0.2108245813539164 to 0.1018435702006436. At n=2,4,8 coverage remains 1 and RMS remains 0.0678284666669175, 0.0023567604224469865, 0.0012569467061083264. Do not treat this intentional correction as a regression. Compare RMS together with coverage.
- Parameter Green potential is normalized at z1=c, and experimental inward/fixed stopping is not a Green estimate. Böttcher measured values remain unchanged.
- Certified escape bound for integer polynomial outward mode; coherence and experimental exponents/stopping intentionally preserved. Finite nonescape is not a proof of membership.
- Anchor labels now use primitive period; the old circle-angle camera is accurately named, not redesigned.
- Add missing geometry/scalar and anchor CI tests; main pushes are path-filtered; preserve specialized branch checks. No blanket tests on unrelated feature pushes.

Deferred: broad scheduler rewrite, worker migration, dependency/module reorganization, controller consolidation, endpoint protection. Benchmark and isolate before changing them. No browser tests claimed locally.

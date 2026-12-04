# Scientific stabilization

Baseline: 26b9d3bcdbad3cc3cd320a93d9f3b5e1eb5b27b5. The December 4 audit is a starting point, not proof of correctness.

- Parameter Böttcher derivative fixed in worker and main thread; unchanged Newton tolerance until convergence is benchmarked.
- Renormalization excludes only certified escapes, including the final iterate. At c=-1.4011551890920506, n=1, coverage changes from 1 to 0.7231833910034602 and RMS from 0.2108245813539164 to 0.1018435702006436. At n=2,4,8 coverage remains 1 and RMS remains 0.0678284666669175, 0.0023567604224469865, 0.0012569467061083264. Do not treat this intentional correction as a regression. Compare RMS together with coverage.
- Parameter Green potential is normalized at z1=c, and experimental inward/fixed stopping is not a Green estimate. Böttcher measured values remain unchanged.
- Certified escape bound for integer polynomial outward mode; coherence and experimental exponents/stopping intentionally preserved. Finite nonescape is not a proof of membership.
- Anchor labels now use primitive period; the old circle-angle camera is accurately named, not redesigned.
- Add missing geometry/scalar and anchor CI tests; main pushes are path-filtered; preserve specialized branch checks. No blanket tests on unrelated feature pushes.

Deferred: broad scheduler rewrite, worker migration, dependency/module reorganization, controller consolidation, endpoint protection. Benchmark and isolate before changing them. No browser tests claimed locally.

## Low-risk idle pass

Passive readouts, palette checks and inactive toolbar/compass/circle polling are now gated to roughly 10 Hz (100 ms plus a frame); active expedition playback and the main renderer remain unchanged. Inactive circle no longer reads layout or clears a canvas every frame. Static readout writes are skipped when values are unchanged. This is not a full scheduler replacement; browser/mobile measurements are still required. Syntax and isolated timing semantics were checked.

## Stop lifecycle regression

CI run 47281657202 passed numerical steps but failed the renormalization mobile test when saving a new checkpoint immediately after stopping a limit-paused expedition. The programmatic Stop previously used a synthetic click on a periodically synchronized button; a stale disabled state suppressed the command. Stop now invokes the existing action directly, the launch/stop handlers synchronize disabled state, and the browser regression deliberately exercises stopping with stale toolbar state. No mathematical changes or relaxed assertions.

## Checkpoint paint regression

CI run 47282901803 passed the renormalization Stop case but the dictionary preview reported ready with a single-color canvas. The layout-critical bottom toolbar is restored to frame cadence; launch synchronizes the dock and camera immediately; pending manual checkpoints synchronize layout and require the pending draw to be completed in addition to settled worker jobs. The original browser regression retains its actual pixel and hit-target checks. The full lab browser command now includes the shared three-tutorial course regression and runs all five files even if one fails. The remaining passive readout optimizations are unchanged.

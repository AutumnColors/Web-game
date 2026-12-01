# Renormalization Radiation — living research notebook

**Checkpoint: 2026-12-01. Status: exploratory, real quadratic universality.**

## 1. The question and the research workflow

What survives when a dynamical system is renormalized, and where does the information distinguishing the original systems reside? We call the change between successive normalized functions **dust**, and its ordered sequence **radiation**. These are project terms, not claims about physical radiation. Our goal is to test whether a small universal set of deformation shapes, together with system-specific amplitudes, can reconstruct the original differences.

Keep this notebook readable, update it at the end of each research session, and retain old versions through Git. Separate exact identities, established theory, numerical observations, and conjectures. Do not promote numerical coincidences into discoveries. Prefer strong early signals and controlled comparisons to increasingly tiny late residuals.

## 2. Mathematical conventions

All experiments in the current phase use real maps, the same normalized interval [-1,1], critical point 0, and value 1 at 0. Complex extensions are deferred.

For an original map f with critical point p, set s=f(p)-p, T(x)=p+s x and g=T^{-1} f T. Record original map, parameter, domain, p, signed scale s, and orientation as **Dust 0**. This is reversible coordinate metadata, not a function difference. For a return map use its return image to set the scale.

The quadratic family is f_c(x)=x^2+c. The logistic family L_r(x)=r x(1-x) is exactly affinely conjugate to the quadratic map by z=r(1/2-x), c=r(2-r)/4. Thus logistic is a useful control but not an independent normalized seed. The sine map S_r(x)=r sin(pi x) is genuinely distinct in these coordinates. Its normalized form is (r cos(pi (r-1/2)x)-1/2)/(r-1/2).

Period-doubling renormalization, with signed scale t=g(1), is

    R(g)(x) = g(g(t x))/t.

At the Feigenbaum fixed point g*, R(g*)=g*, g*(1)=1/alpha. For quadratic criticality, alpha is approximately -2.502907875 and delta is approximately 4.669201609. Alpha is a spatial scale; delta is the leading unstable eigenvalue of the derivative DR at the fixed point. They are not individual Taylor coefficients.

Define g_n=R^n(g_0), D_n=g_(n-1)-g_n for n>=1, and E=(D_1,D_2,...). Exact finite telescoping:

    g_0 = g_N + sum_{n=1}^N D_n.

If the normalized sequence converges to g*, this yields g_0=g*+sum D_n. For two seeds converging to the same fixed point, their difference equals the sum of differences of their radiation. This identity is exact subject to convergence, but is not itself evidence of compression or irrecoverable information loss. A small finite universal mode representation would be a stronger, testable hypothesis.

## 3. The line of reasoning so far

1. We investigated period-doubling accumulation and spatial scaling visually in the Birth-of-Structure / Corn Valley experiments.
2. We compared quadratic, logistic and sine maps. After affine normalization, quadratic and logistic were identical, motivating Dust 0 and a deliberate real-only comparison.
3. We collected the raw dust of the first six renormalizations at a common grid of 201 coordinates. Sine emitted much less first-step dust and its later dust shape was almost constant; quadratic dust alternated and showed competing contributions.
4. We deliberately perturbed the accumulation parameter to reveal the growing delta direction. Its numerical fingerprint was shared across the two maps. Near the fixed point, DR(v_delta)=delta v_delta.
5. We projected dust onto that direction using the left eigenvector, not a Euclidean projection onto the right eigenfunction. The extracted contribution was small, consistent with tuning to accumulation. This is a linearized separation, not exact nonlinear removal.
6. Sine dust decay suggested alpha^(-2) ~ 0.15962844. A coordinate distortion x+epsilon x^3 shrinks by alpha^(-2) under alpha h(x/alpha). For the normalization h(0)=0, h(1)=1, the infinitesimal generator q=x^3-x yields v=g*' q-q(g*). This is a coordinate-induced mode, not the removal of alpha itself. Higher symmetry-preserving odd distortions can induce additional modes.
7. After removing delta and this cubic coordinate mode, sine's third dust became very small; the remaining quadratic dust was much stronger and showed a repeated sign-alternating shape. We observed very similar first cleaned dust shapes across both maps. We decided not to chase tiny higher-step sine residuals.
8. Cleaning functions directly (not just dust) was also explored. The reported improvement was strongest after two renormalizations; cleaning the original sine did not improve it. Those earlier coefficient and error tables require reproducible reruns before publication.
9. We asked how more polynomial coefficients could be introduced naturally. A manually chosen quartic family 1-a x^2+b x^4 can be tuned to accumulation with nonzero quadratic coefficient, but b is a free choice. We then moved to return maps generated entirely by quadratic dynamics.
10. We distinguished the base cycle length p from the degree of a composed return map (2^p). The principal cascade can be indexed by p=1 or by the Basilica period-2 starting point. The two-step return at the same accumulation is exactly R(G_1), not a new independent seed.
11. We investigated odd base periods 1,3,5,7. Period doubling preserves the odd part of a period, so 9 and other odd composites are also independent as lengths under doubling. Prime periods are a useful experimental selection, not an established special class.
12. We found that length alone is insufficient: different real windows of the same length can have different seeds. Period 3 has only one real exact-period-3 superstable parameter, since f_c^3(0)=c(c^3+2c^2+c+1). Period 5 has three real superstable windows. Compare these before jumping to higher periods or complex dynamics.

## 4. Seed dictionary and nomenclature

For each real window w of base period p, let c*_(p,w) be its own doubling accumulation parameter, F=f_c^p, s=F(0) and

    G_(p,w)(x) = F(s x)/s.

At the superstable birth F(0)=0, so this normalization must be made at accumulation, not at birth. Use the explicit period and window labels, not sequential names G2/G3 that obscure the base period. A distinct period-4 window can be genuinely independent even though 4 is a power of 2; the descendant of Basilica is not. Fix the window selection by its superstable parameter or kneading itinerary. At a common parameter, normalized f^(2p) equals R of normalized f^p algebraically.

| Seed | Degree | Approximate accumulation parameter from prior exploration |
|---|---:|---:|
| G_(1,principal) (Basilica) | 2 | -1.401155189 |
| G_(3,A) | 8 | -1.779818076 |
| G_(5,A) | 32 | -1.631019836 |
| G_(7,A) | 128 | -1.575861777 |
| G_(4,independent) (control) | 16 | -1.942173797 |
| G_(5,B) | 32 | -1.861868 |
| G_(5,C) | 32 | -1.985506 |
| Sine | analytic, non-polynomial | r=0.865579269 |

These window accumulation estimates are inherited from exploratory conversation; they are inputs, not independently certified accumulation roots in this checkpoint. The following coefficients were independently recomputed by direct composition from the listed rounded inputs at this checkpoint, rounded to avoid false precision. All constant coefficients are 1; all odd coefficients are zero.

| Seed | x^2 | x^4 | x^6 | x^8 |
|---|---:|---:|---:|---:|
| G_1 | -1.401155 | 0 | 0 | 0 |
| G_3 | -1.448009 | 0.048612 | -0.000481138 | 0.000001451 |
| G_5,A | -1.395826 | -0.007030 | 0.00147164 | -0.0000177094 |
| G_7,A | -1.395412 | -0.0062125 | 0.000283383 | 0.000000261447 |
| G_4,independent | -1.412038 | 0.0112253 | -0.0000304899 | 3.94221e-8 |
| G_5,B | -1.405496 | 0.00457877 | 0.000119819 | -9.97372e-7 |
| G_5,C | -1.410934 | 0.00276424 | -0.00000190538 | 6.66521e-10 |
| Sine | -1.561558 | 0.171648 | -0.00754712 | 0.000177769 |
| g* (reference approximation) | -1.527633 | 0.104815 | 0.026706 | -0.003527 |

In particular, the rounded period-5 C input is too coarse to support the earlier claimed six-digit seed coefficients. Recompute the window accumulation before comparing its fine structure. Do not treat this table as a certified critical manifold calculation. Degree alone does not determine closeness to the fixed point; several high-degree seeds look nearly quadratic at the return scale.

## 5. Evidence preserved from earlier experiments

The conversation contains CSV artifacts real_dust_zero.csv, real_dust_collection.csv, delta_projected_real_dust.csv, delta_projection_summary.csv, coordinate_distortion_dust.csv and coordinate_distortion_summary.csv. They are not yet committed to this repository. At this checkpoint, the saved coordinate_distortion_dust.csv was read directly and the following summary recalculated from its 201-point grids (peak absolute magnitude of residual after removing both linear modes):

| Step | Quadratic | Sine |
|---:|---:|---:|
| 1 | 0.0702477 | 0.00553505 |
| 2 | 0.00596354 | 0.000242609 |
| 3 | 0.000720348 | 0.00000215659 |

First-step cross-system cosine similarity = 0.999676. Quadratic consecutive signed similarities for steps 1->2 and 2->3 are -0.999952 and -0.999941. Sine values are -0.998825 and -0.918514. These validate the arithmetic of the saved samples, not the correctness of the underlying eigenmode extraction. Peak ratios are not percentages of information and can exceed one for nonorthogonal decompositions. Common projection can itself induce similar shapes.

Define cleaned dust H_n=D_n-a_n v_delta-b_n v_alpha^-2. Preserve the original D_n and both removed amplitudes. A clean function is a different operation: project g_n-g* instead of D_n. Near g*, a mode with eigenvalue lambda contributes (1-lambda) times its function amplitude to dust; far away linear relations are approximate.

## 6. Research hypotheses and controls

- H1: A small common set of dust modes captures much of the normalized seed difference. Test via out-of-sample reconstruction and residual norms rather than normalized plots alone.
- H2: Some dust modes are coordinate effects, others may reflect nontrivial dynamical differences. Coordinate equivalence must be tested, not inferred from matching shapes.
- H3: Window identity may be encoded in amplitudes or residual radiation even with fixed degree, critical order, and cycle length. Compare the three period-5 windows first.
- H4: Prime vs composite odd base periods may show distinct patterns. Currently speculative; test against period 9 only after controlling for window identity and normalization.

No new theorem or physics analogy is claimed. Established renormalization theory predicts linearized eigenmodes near a hyperbolic fixed point; our stronger question concerns early radiation, efficient reconstruction, and cross-window discrimination.

## 7. Next session — exact starting point

1. Verify each window's superstable root and accumulation parameter with documented high-precision continuation of f_c^(p*2^n)(0)=0, excluding lower-period roots and recording the ratios and uncertainty. Begin with the three period-5 windows and use G_1/G_3 as controls.
2. Generate seed coefficients directly and check them against independent orbit evaluation on [-1,1]. Store the signed scale, original parameter, actual degree, critical order, window ID, and numerical precision.
3. Collect raw dust at steps 1–3 for G_1, G_3, G_5,A/B/C, G_7 and sine. Preserve the common sample grid and exact normalization.
4. Reproduce fixed-point and left/right eigenvectors with truncation and residual checks. Apply the same projector to every seed. Compare the strong early dust shapes and amplitudes before chasing small residuals.
5. Reconstruct differences using the same modes learned from a subset of seeds; test on held-out windows. Report unnormalized maximum and RMS error, and relative error to the original difference. Keep failures. Only then compare primes versus composite periods or move to complex dynamics.

## 8. Suggested repository organization

This README is the research narrative and resume point. Add foundations.md only when the definitions outgrow this file; use seeds.json as a machine-readable catalog (separate from the existing universality-class dictionary, which should store class-level alpha/delta), experiments/ for dated manifests and scripts, data/ for immutable raw/processed CSVs, and results/ for concise tables/plots. Each experiment records source commit, code, precision, input parameters, normalization, window identity, measured outputs, error checks, and interpretation. Use statuses exact / established / observed / hypothesis / failed / needs replication. Never overwrite raw evidence or silently revise a prior result.

At the end of a research session, update this notebook's current question, verified changes, unresolved issues, and next experiment. Keep Git history as the chronological record; avoid creating a new long summary document for every chat. A future viewer can load the seed dictionary and dust data, but the notebook and reproducible computations should precede UI work.

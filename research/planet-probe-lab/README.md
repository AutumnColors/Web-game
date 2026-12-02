# Planet–Probe Lab

An experiment is a planet + probe + explicit action + observable + control. The engine does not infer the intrinsic symmetry of arbitrary functions. An invariance result is relative to a specific group action.

## Layout
- engine.mjs: exact squarefree-monomial permutation adapter, orbit and overlap engine, deterministic seeded noise.
- catalog.mjs: initial planet and probe definitions. M11 acts on 11 points embedded in 12, M12 acts on 12.
- replay.mjs: command-line reproducible Mathieu calibration and assertions.
- index.html / worker.mjs: browser experiment interface and JSON export.

Run with Node 18+ (no dependencies):
```sh
node research/planet-probe-lab/replay.mjs
```
For the browser from the repository root: `python -m http.server 8000`, then visit /research/planet-probe-lab/. No server-side calculation is required.

## Mathematical contract
A planet supplies typed mathematical data (here a set of squarefree monomials encoded as bit masks). A probe supplies a group, a representation/action, generators and order. An expedition selects these plus an observable and optional seeded controls. An incompatible pair is an error, not a zero measurement.

For a support B, the orbit under the generators is enumerated exactly. Each orbit member occurs for |G|/|Orb(B)| group elements, yielding the complete overlap histogram and stabilizer size without enumerating every group element separately. Overlap / |B| is the normalized dot product for these unit-coefficient support polynomials. Exact invariance is the fraction with full overlap. The replay independently verifies generator group orders and Witt-design incidence axioms.

This calibration is intentionally constructed using the group generators: successful recovery is a positive control, not independent discovery of M11/M12. A seeded shuffled support preserves degree, point count and number of monomials but need not preserve design axioms. The PRNG differs from the original Python script, so equal seeds need not give equal supports. This version uses Mulberry32. These are conventional Witt designs S(4,5,11) and S(5,6,12).

## Expansion plan
Keep separate registries (stable IDs, versioned data, source, expected invariants used only for validation):
- Planets: sparse weighted multivariate polynomials; cyclic/dihedral/alternating/symmetric examples; number-theory polynomials; Witt designs; damaged designs; seeded noise.
- Probes: each group representation separately, with generators, action domain and reference to the existing group atlas; add natural Mathieu M22/M23/M24 actions and independently supplied designs.
- Actions: squarefree permutations (implemented); weighted monomial permutations; Frobenius factor-cycle signature comparison; character-power projection (sampling, not an invariance detector); representation/tensor actions.
- Observables: exact stabilizer, orbit and overlap histogram (implemented); Gram matrix, character decomposition, modular-factor signature and blind calibration error.
- Expeditions: versioned JSON recipes with planet/probe IDs, action, observable, seed, alignment policy, exact/sampled mode, engine version, expected calibration checks. Export full input and results, never just colors. Separate observed metrics from expected labels.
- Archive: replay and compare runs, including controls and raw outputs. Larger computations should use a worker or backend, and report whether they are exact or sampled.

Do not claim prior Gamma or Mathieu character heatmap numerical results are reproduced by this adapter. The historical Galois and general polynomial calibration scripts, character tables and projection methods still need migration and independent verification. A scalar or arbitrary polynomial does not automatically define a group action.

## Expanded catalog
Four instruments are now available in the browser: Witt-design overlap, weighted polynomial permutation invariance (fixed alignment), Frobenius cycle distributions (250 good primes), and character power projection. The latter uses existing Periodic Table character data and GAP power maps (Mathieu source: https://sources.debian.org/src/gap-ctbllib/1.3.11-1/data/ctomathi.tbl/). The Janko coprime maps use Galois action on the character fields. Character projection checks orthogonality and integral Adams coefficients, then rounds those coefficients before multiplying the supplied polynomial. Supports exponents with prime factors 2,3,5,7,11. The dimension-cleaned view removes the dimension vector by an orthogonal projection. Gamma, basis functions and dust snapshots are reported inputs, not new renormalization calculations. Noise controls: M11 support shuffle, weighted coefficient shuffle, higher-order coefficient noise with preserved norm. Full historical randomized character-table ensembles, larger Witt-design natural actions, and the remaining renormalization calculations are not implemented here. Run `node research/planet-probe-lab/expanded-test.mjs` and replay exported JSON with `node research/planet-probe-lab/replay-expedition.mjs expedition.json`.

## Connection atlas
Default: orthogonality atlas. Preservation covers compatible calibration combinations; Galois match (1 − total variation distance) is displayed separately from exact invariance. Analytic pair matrices compare raw or dimension-cleaned character responses by signed cosine with input cosine shown. All 46 analytic planets give 1,035 pairs across 12 probes. Zero responses have no defined cosine. Anomaly uses 199 seeded Gaussian-rotation controls on the union of active powers, preserving input angle and using normalized inputs; lower-tail p=(hits+1)/(valid+1), with BH adjustment across the selected family. This conditional null is not a random character table, and BH under dependent tests is exploratory. Export includes family, threshold, seed, and all cells; tap to open either expedition or compare full matrices. Run `node research/planet-probe-lab/atlas-test.mjs`.

## Large Mathieu family
M24's octad orbit is generated using explicit 24-point permutation generators (https://en.wikipedia.org/wiki/Mathieu_group_M24#Construction_as_a_permutation_group). Derive M23 and M22 by conditioning on points 24 and 23 and removing them from the blocks. Independently verify Steiner incidence by visiting all t-subsets of each block; no repeated subset and the total must equal binomial(n,t). M22's design also admits an index-two extension of M22. The 24-coordinate embedded M12 is a dodecad stabilizer; the embedded M11 additionally fixes point 24 in that dodecad. The derived generators are stored in large-witt-data.mjs. This embedding is distinct from the local M11 probe which acts on coordinates 1–11 and fixes 12–24. Both are genuine M11 actions but different representations. Large planets share the 24-coordinate ambient space; smaller Witt designs keep their original 12-coordinate labeling. Cross-ambient pairs are not implicitly aligned. Local probe enumerates 7,920 permutations and counts overlaps without storing all images; embedded probes use exact orbit-stabilizer. Regression: `node research/planet-probe-lab/large-witt-test.mjs`.

## Representation-to-representation atlas
Rows are probe irreducible characters; columns are target irreducible characters, uniquely labeled by degree and table row. For H contained in G and fusion f, the signed matrix is <chi_i^H, restriction of psi^k chi_j^G> using the usual character inner product (real integer, with conjugation on the probe). k=1 is ordinary branching, k=2 gives the virtual Adams-square response. Negative coefficients are virtual multiplicities, not physical destructive interference. Reverse direction displays the transpose, not a different embedding. Same group uses identity fusion. GAP documented M11/M12 alternatives: https://docs.gap-system.org/pkg/ctbllib/doc/chap2_mj.html (section 2.2-5). Other maps are candidates from order, centralizer divisibility, power compatibility and nonnegative restriction multiplicities; verified as internally consistent, not identified with exact permutation embeddings. Unsupported pairs show no map rather than zero. M11/M22 is not assumed to be a subgroup pair. Character tables are reused from the existing atlas snapshots. Run `node research/planet-probe-lab/representation-test.mjs`.

### All-pairs common ambient comparison
Default comparison now uses M24 as a common ambient group: the matrix entry is the character inner product in M24 of Ind_H^M24(chi_i) with Ind_K^M24(psi^k eta_j). The target Adams operator is applied before induction. It is a comparison of induced representations, not an assertion that H embeds in K. Every ordered Mathieu pair has at least one compatible ambient fusion. The direct restriction mode remains available on supported pairs and is automatically replaced with the ambient mode when direct is unavailable. All M24 class fusion candidates are still conditional on the stored maps, not independently certified. Large coefficients reflect induction and the shared dimension channel, so they are not anomaly scores. Regression covers all variants, powers and ordered pairs and ordinary overlap symmetry.

## Direct signal expedition
A5 embeds in PSL(2,11) in M11 (ATLAS). Natural class fusion yields induction (a,b,c,d,e) -> (132a,12b,6c,0,d+e,0,0,0,0,0). Full outgoing and received characters, optional irreducible coefficients, raw JSON. Identity spike may be hidden for chart readability only. Cyclic prototype remains separate. Rank four; kernel spanned by the difference of the two three-dimensional characters.

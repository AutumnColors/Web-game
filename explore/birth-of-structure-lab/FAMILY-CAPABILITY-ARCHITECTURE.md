# Universal Lab / Atlas — Family and Capability Architecture

**Design blueprint · 30 December 2026 · Revision 2 (reviewed design) · Status: proposed, not implemented**  
**Audited main:** [327b282f5204314e3f8a441c0916df079c6289ff](https://github.com/AutumnColors/Web-game/tree/327b282f5204314e3f8a441c0916df079c6289ff)

## 1. Objective

Make new mathematical families inexpensive to add and immediately useful without pretending every mathematical tool applies to every family. Preserve the accessible named families and all their current specialized features. A new family should supply mathematics and a small declarative description, not a duplicate viewer, catalog, panel, or numerical infrastructure.

**Register once. Reuse whenever valid. Specialize when justified. Disable honestly otherwise.**

This is an incremental design, not permission to rewrite the renderer. Revision 2 incorporates Claude's code review and Roman's decision to expose only one deliberately selected research slider per viewer. The Atlas owns full configuration editing; the viewer is an instrument for exploring a selected dimension. The existing [Adding Families guide](ADDING-FAMILIES.md), [Renormalization guide](RENORMALIZATION.md), [Atlas architecture](../../shared/atlas/ARCHITECTURE.md), and [contributor instructions](../../AGENTS.md) remain in force until their corresponding implementation is migrated and tested. This document proposes the destination architecture; it does not assert that it exists already.

### Non-goals

- No new Path Finder, renormalization, external-ray or universality algorithms in the first release.
- No removal or renaming of existing public families, cards, routes, links, saved objects or specialized layers.
- No migration of everything into a single algebraic formula; transcendental, antiholomorphic, multidimensional and geometric systems retain appropriate engines.
- No user-supplied executable JavaScript or unbounded symbolic solver. Families are trusted engine modules; configurations and Atlas records are data.
- No broad engine-optimization effort or weakening of existing numerical/browser regression tests.

## 2. Existing system and the gap

The Lab already has useful foundations. Current code, inspected on the audited revision:

| Source | Current responsibility / limitation |
|---|---|
| [family-kernels.js](family-kernels.js) | FAMILIES, SPACES, parameter descriptors, defaults, normalization, worker evaluation, orbit states, supported layers, markers, navigation and hash encoding. New families still require multiple family-specific branches. In particular, paramKey is an ID-based c/lambda selection; McMullen c-slice is special-cased. |
| [family-ui.js](family-ui.js) | Registry-driven controls, markers, preview lens and parameter/dynamical navigation; some parameter labels and special controls remain bespoke. |
| [geometry.js](geometry.js), [engine.js](engine.js) | Registry-derived kernel spaces and allowed layers; existing polynomial/exponential paths are separate and need compatibility adapters, not replacement. |
| [Atlas spaces](../../shared/atlas/spaces.js), [identity](../../shared/atlas/atlas.js), [links](../../shared/atlas/links.js) | Names, groups, coordinate schemas, one default vary key, exact identity, plane keys and round trips. The McMullen Atlas schema and link conversion omit the c-slice: pinning c can save it as lambda, drop the fixed coefficient and mix the two slice pin keys. This is an existing correctness bug, not just a missing feature; fix it separately before the architecture migration (section 9). |
| [renormalization-adapters.js](renormalization-adapters.js) | Shared native return machinery with an explicit per-family rule (classical, experimental, spatial). Existing rules and their independent numerical tests are valuable. |
| [path-viewer.js](path-viewer.js) | Explicit support for polynomial parameter slices and n=1 Joukowsky; topology, continuation and attachment logic are not generic consequences of a complex evaluator. |
| [periodic-cycles-overlay.js](periodic-cycles-overlay.js), [chaotic-band-overlay.js](chaotic-band-overlay.js) | Explicit polynomial restrictions (chaotic bands: quadratic Julia); not automatically generalized. |
| [return-contour-overlay.js](return-contour-overlay.js) | Finite-return contour computation with a family allowlist and chart restrictions. |
| [orbit-history.js](orbit-history.js), [layer-legend.js](layer-legend.js) | Shared destination/journey/decision-time layers with specific native adapters; common legend rendering. History currently covers native integer-power Julia 2–10 and Joukowsky. |

The gap: one mathematical capability may be described in the kernel, separately allowed in geometry, separately checked by the tool, and implicitly assumed by a saved link. A new family can therefore require a surprising number of edits and incompatible behavior can slip through. Consolidate capability decisions and parameter metadata while keeping a compatibility facade around existing IDs. The review's rough search counted ~480 family/fractal-name comparisons in 64 files; not all are capability gates. Do not attempt to refactor them all in one change. Start with the bounded layer/overlay pilot in Milestone A.

## 3. The model: five separate things

| Concept | Example | Owner |
|---|---|---|
| Family definition | f(z) = a z^n + b/z^m + c | Trusted engine registration; coordinate/presentation projection in Atlas |
| Configuration / system | a=1, b=0.02i, n=2, m=1, c=-0.75 | Atlas immutable coordinate tuple, exact identity |
| Parameter slice | Vary c over C, hold a,b,n,m fixed | View state; not a second mathematical family |
| Instrument/view | Dynamical z-plane, layer, overlay, camera, iteration budget, optional single research-slider descriptor | Lab; saved as an Atlas view |
| Tool/operation | Iterate, trace preimages, find cycles, renormalize | Shared mathematical engine or specialized adapter |

Named systems remain easy to find. A named preset is a curated configuration and view with a stable ID, not a new evaluator unless its mathematics actually requires one.

A family card may have a preferred default slice, a small set of presets and an “Explore generalized family” link. Existing Mandelbrot, Julia, Multibrot, Joukowsky, McMullen and other cards still open their current instruments in one action. Existing favorites remain valid. Favorites may also reference a newly saved generalized configuration or a particular view. Do not replace favorites with a compulsory coefficient editor.

### Identity and slice semantics

- An object stores all defining coordinates (including complex coefficients and integer powers); names, palette, camera, layer and selected varied coordinate do not determine map identity.
- A parameter plane key includes the family/schema version, varied coordinate ID, the other fixed coordinates, and any mathematically relevant chart/seed context. It excludes the current value of the varied coordinate. Switching from c to a creates a different plane; moving the c probe does not.
- A dynamical point includes the configuration, physical point, and any applicable chart or normalized-return context. Never confuse a z-point with a parameter point.
- Preserve exact decimal/fraction representations and existing aliases. Retain currently inactive editor values (e.g. m when b=0) so the original view can be reconstructed. A map-equivalence relation may recognize that such a value is mathematically inactive, but do not silently merge or delete independently saved records.
- Matching a named specialization is exact on validated values, never an epsilon-based guess. “Close to Mandelbrot” is not Mandelbrot. A mathematically equivalent map can be displayed as an explicitly conjugate representation (see section 7); a nonidentity coordinate transform is not same-coordinate equality or permission to reuse a specialized layer without transport.
- A preset links to its generalized counterpart, not a forced migration of its stored identity; the original named system, instrument and URL remain available.
- Use existing Atlas source/build pipeline and records; no private coordinate constants copied into UI files.

## 4. Minimum registration contract

Use a declarative registry with a small adapter for existing specialized engines. Keep mathematical code in the engine, not in Atlas JSON. Reuse FAMILIES/SPACES where possible; the names below are proposed contracts, not mandatory new public APIs.

~~~js
const family = {
  id: 'some-family', title: '...', formula: '...',
  stateSpace: 'complex1',              // or declared alternative
  parameters: [                        // typed schema, defaults, validation
    { key: 'c', type: 'complex', default: {re: 0, im: 0} }
  ],
  defaultSlice: 'c',                    // optional; null is legitimate
  defaultView: { /* home camera and preferred plane */ },
  evaluator: 'trusted-worker-id',
  primitives: {
    // Optional, each with explicit domain and evidence.
    // spatialDerivative / realJacobian, parameterDerivative,
    // criticalPoints, distinguishedOrbits, poles, preimages,
    // certifiedEscapeRegion, fixedPoints, cycleDetector, ...
  },
  specializations: []                   // exact, tested predicates
};
~~~

The mandatory mathematics is native finite-step evaluation with explicit domain and outcomes. The family declares what its state means, how parameters are validated and which charts the evaluator supports. The worker evaluator returns a value or a typed outcome: regular, pole/infinity where meaningful, outside domain, numerical invalid or budget/unresolved. It must not force every map into “escaped” versus “inside.”

A parameter portrait additionally needs a declared varying coordinate and orbit/reference policy. A fixed probe, critical point, critical value and asymptotic value are different things and must be labeled as such. If critical seeds depend on the chosen parameter, derivatives of those seeds are part of the parameter response. A general fixed-probe portrait can be useful, but must not be labeled as a critical portrait or connectedness set.

**Optional means optional.** Derivative-free families still show valid finite-orbit/scalar information. A map without an invertible chart cannot use inverse tracing by default. A family with no known critical points or no safe escape certificate does not acquire them through guesswork.

Provide standard normalization, parameter controls, hash serialization, engine configuration, home camera, parameter/dynamical transition, layer discovery and the worker/main-thread handoff from this contract. Support legacy special cases through adapters until explicitly migrated. Maintain the self-contained worker kernel (functions are not sent as JSON messages), typed numerical buffers and cancellation behavior. No eval, arbitrary imported code, or per-pixel dynamic UI calls.

## 5. Capability resolution: shared, conditional, specialized

Introduce one pure resolver used by the viewer, tool launchers, layer picker, worker setup and Atlas links. Its answer depends on the actual **configuration**, active slice, plane/chart and selected operation; a family name alone is insufficient.

~~~js
resolveCapability(context, capabilityId)
// -> { status: 'available'|'experimental'|'unavailable',
//      adapterId?, reason?, prerequisites?, supportedModes? }
~~~

Keep capability availability distinct from success of a particular computation. For example, a native return can be computable while a measured renormalization scale is unresolved. A classical renormalization operator does not demonstrate that an arbitrary parameter is on a cascade. A failed search remains unresolved, not a proof of absence.

Resolution order:

1. Validate the configuration and active chart, parameter slice, operation arguments and numerical limits.
2. Use an exact, eligible specialized adapter when it has been explicitly registered and tested.
3. Otherwise use a mathematically valid shared adapter if its required primitives are present.
4. Offer an explicitly experimental numerical adapter only where its meaning, domain and limitations are declared and tested.
5. Otherwise report unavailable and why. Do not silently run a different algorithm or produce a plausible-looking unsupported image.

Specializations can add or restrict one operation rather than replace the entire evaluator. If an operation delegates to an existing named engine, transport the actual coordinates and preserve the observable's meaning. If delegation requires a coordinate change, make the transformation explicit and tested; it is not same-coordinate parity.

Existing polynomial/exponential/other specialized engines retain their tested implementations. A new capability registry must initially reproduce their present availability and restrictions, including clean view, return-map, polar and chart constraints. Do not turn existing false allowlist entries into true merely by renaming them. Until the explicit renormalization contract migration in Milestone C, follow the current ADDING-FAMILIES.md requirement for a per-family rule. At migration, absence of an optional renormalization provider becomes an explicit unavailable outcome from the resolver; it must not silently enable numerical experimental renormalization merely because the map has an evaluator.

### Capability inventory / initial policy

| Capability | Requirements / policy for new family |
|---|---|
| Camera, gestures, measurement, link/view recall, favorites | Generic wherever viewer charts exist. |
| Finite orbit trace, finite map/return value, iteration clock | Shared native evaluation and meaningful state/chart; propagate failure states. |
| Parameter portrait / lens | Declared varied complex coordinate, fixed parameters, distinguished orbit or explicitly named fixed probe; navigation must round-trip. |
| Derivative/sensitivity, linear response, ridges | Spatial derivative or correct real Jacobian; parameter derivative and seed derivative for parameter layers. Finite-difference fallbacks must be explicit, optional and labeled estimated if added. |
| Spherical sensitivity | Defined sphere or spherical output metric and correct Jacobian/coordinate handling. Actual pole/infinity continuation requires an eligible sphere evaluator; generic arithmetic cutoff is not that evaluator. |
| Escape time, Green potential, basin labels | Appropriate map-specific, chart-valid escape theorem/region, potential normalization or evidence of convergence. Generic finite magnitudes/excursions may be shown, not as certified escape or Green potential. |
| Critical points/values, poles, preimages, roots, fixed markers | Verified analytic providers or residual-checked numerical providers in supported domain, with incompleteness explicit. No markers for absent features. |
| Return map / real and imaginary zero contours | Native finite return on supported charts; respect normalization and existing overlay constraints. A finite return is not a proof of universality. |
| Attracting cycles / orbit destination, journey, decision time | Cycle/escape evidence, derivative and destination policies where needed; unresolved time budget has own category. Keep existing history adapters; generalize only with coverage. |
| Periodic cycles overlay | Current supported polynomial implementation only until a validated general solver supplies primitive periods, residual, multipliers and classification. |
| Renormalization | Existing tested rule for classical behavior; experimental/native return and spatial magnification are separate statuses. Select critical order and center correctly; measured-scale/cascade claims need actual evidence. No automatic classical designation. |
| Path Finder / attachment navigator | Existing family+slice+configuration-specific solver. Require verified component/cycle, appropriate continuation and combinatorics. No blanket enablement from evaluator or critical roots. |
| External/internal rays, Böttcher chart | Applicable map class, coordinate construction, ray solver, and tested chart domain. A pole/preimage path is not automatically an external ray. |
| Chaotic-band overlay, Siegel/Fibonacci and specialized expeditions | Keep existing explicit mathematical support. New availability requires a specific rule and tests. |

This table is an implementation policy, not a claim that every shared primitive is already extracted. When migrating tools, keep their current availability first. Extending a tool's mathematical domain is a separate, deliberate change.

## 6. Layers and overlays are capability consumers

A layer is a mathematical measurement, not simply a palette. Each base layer/overlay should declare its stable ID, applicable planes/charts/derived maps, required primitives, sampling/compute path, valid states, legend/units and presentation defaults. Support predicates must refer to the same context as the sampler. Prefer reusable layer descriptors and common color/legend rendering; avoid scattered allowlists. Preserve current labels and observables where they are already correct.

~~~js
const layer = {
  id: 'finiteMagnitude',
  kind: 'base',
  requires: ['finiteReturn'],
  appliesTo: 'supportedCartesianDynamicPlane',
  measurement: 'log-magnitude',
  // sampler, state mapping and legend are named engine descriptors
};
~~~

Policy:

- Automatic base candidates for a truly new native evaluator: a finite-orbit magnitude/field or another accurately defined default, plus typed numerical-state display where meaningful. An escape-time picture is not the universal fallback. If a generic layer does not yet exist in the worker, implement and test it before exposing it.
- Shared optional layers appear when prerequisites are satisfied by the actual configuration; specialized layers appear only through the appropriate tested provider.
- Existing base-layer-plus-overlay architecture stays: overlays can be enabled independently of a base layer. Keep their per-view selections and legends.
- Unsupported options can be hidden by default to keep controls compact, with a collapsed “Unavailable tools/layers” section or concise reason where useful. Active invalidation must be visible: select the declared valid default, explain the reason once, never leave stale pixels under the old legend.
- Remember the user's preferred layer per compatible view/slice. If a slider changes the domain, cancel obsolete sampling/overlay jobs, clear incompatible return/path state, recalculate capabilities, switch to a valid fallback, and optionally restore the earlier preference when it becomes valid again. Do not change the camera or silently change the mathematical definition of a layer.
- For an unsupported overlay, turn off/hide the actual stale overlay; preferences may be retained for later restoration. No worker should run for an off/unsupported overlay.
- Shared legends show what the current measurement means, including unresolved, pole, invalid and estimated categories; they never supply mathematical proofs.

## 7. First principal family: generalized Laurent rational maps

**Formula:** f(z) = a z^n + b/z^m + c, with n,m positive integers and a,b,c complex. This is a useful principal family, not the family of all rational maps. Newton and general rational quadratics remain separate.

| Named entry / preset | Parameters | Navigation |
|---|---|---|
| Mandelbrot | a=1, b=0, n=2; vary c | Existing viewer remains; link to generalized configuration |
| Multibrot | a=1, b=0, n≥2; vary c | Existing supported degrees retain their behavior |
| Joukowsky | a=b=1, n=m; vary c | Existing n range and native tools remain |
| McMullen | a=1, c=0, n≥2, b=lambda; vary b | Existing family and translated c-slice preserved |
| Singularity emergence | fixed n,m; vary magnitude of b, with exact b=0 | Reuse the existing expedition and camera behavior |
| Spiral pole | n=m=1, b=1, c=0; a=0.87 exp(i*pi/6) as an example | Save as an Atlas configuration/preset; default numerical cycle/basin layer, not escape; not a new engine |

Do not invent numerical coordinates for accumulation points or assert that a spiral, Feigenbaum behavior, or a connectedness locus follows from a preset alone. Record measured evidence separately. In the spiral preset, infinity is repelling. Claude reported a period-6 attracting cycle; a standalone binary64 check of a free critical orbit after 2500 iterations returned to its starting value after 6 steps, with shorter return residuals exceeding 0.4 and multiplier modulus about 0.76104. This is numerical evidence, not a proof or a test of the Lab renderer. Use the eligible numerical attracting-cycle/basin layer as default; if the detector is unresolved, show that status, never an escape picture.

### Mathematical primitives and degeneracies

- Native regular evaluator: a z^n + b z^(-m) + c. At b=0 evaluate the polynomial directly before testing z=0; there is no pole in that case.
- Spatial derivative for regular points: n a z^(n-1) - m b z^(-m-1). Parameter partials: z^n, z^(-m), 1 for a,b,c on regular domains; at b=0,z=0 the derivative with respect to b is singular even though the polynomial map itself is regular. At other near-degenerate settings label unresolved rather than fake a derivative.
- For a,b both nonzero, finite free critical points satisfy z^(n+m)=m b/(n a), with local degree 2. Pole 0 and infinity may have their own local degrees; do not mislabel these as ordinary finite free critical points. When one coefficient vanishes, recompute the applicable critical set and order.
- With b≠0, a finite pole exists at 0 of order m. With b=0 it disappears exactly. With a=0 the map is a different rational/constant degeneration; implement it with valid outcomes or refuse it explicitly in v1 (no hidden clamp). Same for constant maps. Restrict power ranges for performance/accuracy and state them.
- When a,b≠0, preimages of target w satisfy a z^(n+m)+(c-w)z^m+b=0. Use the existing polynomial root solver if its residual/degree limits are appropriate; never count an extraneous padded zero as a preimage. When b=0 solve the polynomial directly. Numerical roots need residual checks and an explicit incomplete/unresolved result if root enumeration is unreliable.
- Infinity for a≠0,n≥2 is superattracting; for n=1 its multiplier in the inverse coordinate is 1/a. Thus |a|<1 gives repelling infinity, |a|>1 attracting infinity, |a|=1 neutral (including parabolic/resonant cases where applicable). a=0 has a different behavior. A large |z| is not evidence of the same fate across these cases. Do not copy a polynomial's escape threshold.
- Rotational symmetry: for any nonzero complex a,b and c=0, if omega^(n+m)=1 then f(omega z)=omega^n f(z). Consequently f^k(omega z)=omega^(n^k) f^k(z); all free critical orbit magnitudes and escape/attraction fates correspond. Arbitrary phases of a,b do not break this symmetry; a nonzero c can break the full rotational correspondence. Reuse one representative where the observable is rotation-invariant, but do not assume identical primitive periods, cycle identities or absolute phases without checking them. For a,b nonzero and any c, the critical values number (n+m)/gcd(n,m): in particular n=m has two values c ± 2 sqrt(ab). Evaluate distinct required critical-value orbits, not every equivalent critical point. Distinguish mixed/unresolved evidence. A chosen critical orbit remains a separately labeled probe.

### Scaling equivalence (do not confuse parameter redundancy with identity)

For s nonzero, the coordinate change z=s w gives the conjugate map

    g(w) = f(s w)/s = (a s^(n-1)) w^n + (b s^(-m-1))/w^m + c/s.

For n≥2 and a≠0, choose s with a s^(n-1)=1 to normalize the leading coefficient. For n=2,b=0 take s=1/a; the normalized quadratic parameter is a*c. Thus an a-slice with fixed c≠0 is a rescaled parameter view of the quadratic family in that special case, not a new universality. If b=c=0 and n≥2, every nonzero a is conjugate to w^n; a critical-fate portrait varying a can therefore be uninformative (raw coordinate-dependent layers need not be constant). For n=1 the coefficient a is invariant under this scaling; when b≠0 one can instead normalize b using a suitable (m+1)-st root. Preserve the actual coordinate tuples and chosen scaling branch; display an “Equivalent to…” relation with the transform. Do not merge Atlas objects or substitute a specialized engine without transporting its coordinates, observables and slice.

### Sufficient escape-region rule for the generalized coefficient a

For a≠0 and |z|=r, the reverse triangle inequality gives |f(z)| ≥ |a| r^n - |b|/r^m - |c|. For n≥2 a conservative radius is

    R >= max(1, (4/|a|)^(1/(n-1)), |b|^(1/(m+1)), |c|).

Then for every r≥R, |f(z)| ≥ 2r, proving radial growth in exact arithmetic. For n=1, |a|>1, set d=|a|-1>0 and choose R≥max(1, (4|b|/d)^(1/(m+1)), 4|c|/d). Then |f(z)| ≥ (1+d/2)r for r≥R. Use conservative rounding/slack and finite, validated bounds; if the bound cannot be safely represented, report unresolved rather than false escape. These are sufficient bounds, not sharp radii. For n=1, |a|≤1 this argument gives no radial escape certificate; existing tested directional/parabolic methods may remain separately eligible. For a=0 use its own valid degeneration behavior. Test representative scales, zero coefficients and boundary cases independently.

### Controls: one research slider per view (explicit product decision)

Offer the named launchers first and the full general editor in Atlas. Do not turn the viewer into a second coefficient editor. This is a deliberate, narrow exception to the earlier Atlas-only editing convention: a saved research view may promote exactly one parameter direction into a live slider. Moving it explores a temporary instance; it never changes the family definition or the stored Atlas object. An explicit Save configuration action creates a new Atlas object (or references the exact existing tuple), with a separate saved view. Existing polynomial builder editing stays in Atlas.

| Parameter | Full Atlas editor | New live viewer controls in first release |
|---|---|---|
| n,m | Bounded integer selectors | None |
| Magnitude of a | Complex coefficient entry | None |
| Phase of a | Complex coefficient entry | One angular slider, if chosen for the spiral-pole research view (fixed nonzero magnitude) |
| Magnitude of b | Complex coefficient entry | One log-magnitude slider with exact-zero toggle, if chosen for singularity emergence (fixed phase, remembered last nonzero value) |
| Phase of b | Complex coefficient entry | None |
| c | Complex entry | Existing parameter-plane probe/navigation; no additional generic c slider |

Only one of the promoted research sliders is shown at a time, chosen by the saved view/preset in Atlas. No arbitrary simultaneous coefficient sliders, new in-view selector matrix, or live n/m editing in v1. Keep any existing named-family/expedition controls intact. Build the two research views using the shared slider mechanism; more promoted directions can be added later when useful. If b is exactly zero and there is no previous nonzero phase, use the phase explicitly set by that view/preset. Bound controls, expose ranges and do not silently coerce values.

For v1 prioritize the native z-plane and the c-parameter plane of the generalized family; preserve existing McMullen lambda and c planes. The schema can represent a/b complex parameter slices, but new a/b-planes or a full arbitrary slice chooser are deferred until requested and validated. Existing Atlas/general-polynomial coefficient slices keep working. Hold other values fixed and label the varied coordinate. Slider movement preserves the camera and invalidates obsolete computation; selecting a different plane remembers/restores its own camera. Save current configuration/view to Atlas; links round-trip all fixed values, selected slice and optional slider descriptor/value, including exact zero, integer exponents and chosen layer. Favorite named cards and specific configurations separately.

### Exact specialization examples

A named specialization is eligible only where its instrument and mathematical slice agree, not because a visual resemblance is close.

| Context | Eligible behavior |
|---|---|
| a=1,b=0,n=2, c-slice | Existing quadratic parameter/dynamical tools in their current supported charts; raw generalized view can offer a direct named-view link or delegate through tested adapter. |
| Same configuration viewed in an existing b-slice or a future a/b-slice | Generic parameter portrait. The varied coefficient changes the family in neighboring pixels; do not launch Mandelbrot-specific Path Finder on the entire slice. The selected map may still open its named dynamical instrument. |
| a=b=1,n=m=1, c-slice | Existing Joukowsky Path Finder/renormalizer only in the currently supported contexts; no new assumptions. |
| b nonzero arbitrary | Native general orbit/derivative/marker diagnostics where valid; unsupported specialized tools remain unavailable. |
| A slider changes any fixed coefficient | Re-evaluate capabilities; invalidate derived maps/caches whose system key changed. |

## 8. State, links, cache and persistence

Separate mathematical system identity from view identity and computation identity. An orbit/return/derivative cache includes all defining parameters, evaluator/adapter version, active chart/slice and numerical/operation arguments appropriate to its result. Do not reuse results from an earlier coefficient or old critical seed; changing camera alone should not alter the mathematical system.

Keep old hash parsers/links as compatibility adapters. Introduce generic schema-driven serialization for new configurations that includes version, all fixed coefficients, exponents, varied coordinate and plane, and the optional research-slider descriptor in view metadata (not map identity). Validate on read, preserve literal saved coordinate text, reject unsupported combinations with a reason, and never silently reopen a different system. Add round-trip tests covering current Atlas data and named legacy links before removing any special-case code. Old personal records/IDs remain readable; no deletion or migration by surprise. Historical McMullen records affected by the wrong-map c-slice save cannot reliably be reconstructed from their stored tuple alone. Preserve them, distinguish verifiably affected/ambiguous records where evidence exists, warn about the known historical issue, and allow manual recovery only from independent evidence or explicit user correction. Do not guess which lambda-only records were intended to represent c-slice maps or attach old ambiguous pin keys to either new slice.

No universal schema may contain executable code. Atlas stores declarative data, references to well-known engine IDs, view metadata, evidence and relations. Engines own numerical evaluation and capabilities; Atlas owns identity and saved objects. Register one canonical parameter schema (or generate a tested presentation projection) so the Lab and Atlas do not disagree on valid coordinates. Do not introduce a circular dependency or duplicate writable sources.

## 9. Implementation sequence (separate reviewable changes)

**Prerequisite P0 — settle active work and re-audit.** PR #355 (Exponential Inversion and featured Atlas families) touches the registry and Atlas files and was still open at this revision. Resolve it by normal owner-reviewed merge or closure, then refresh main and audit the actual merged code/tests before architecture implementation. Do not combine its runtime edits into this document-only PR or merge it on the strength of this design. Existing contributor rules remain authoritative.

**Prerequisite P1 — separate McMullen correctness bug-fix PR, before Milestone A.** The reviewer reproduced pinning c=-1 with lambda=0.1 and getting an Atlas map lambda=-1 with no c, plus c-plane and lambda-plane sharing a pin key. The source on the audited revision supports that finding: the Atlas schema has only the lambda vary key and the legacy link conversion uses it. Fix full map coordinate storage, slice-aware fromConfig/links/planeKey, and distinct pin keys that include the fixed coordinates and varied coordinate ID. Test c=-1, lambda=0.1 with n,m fixed; c and lambda plane-probe round trips; saved, reopened and pinned maps; distinct fixed lambda or c offsets; exact lambda=0; legacy valid lambda-only records. Never guess the coordinates of already corrupted historical records; keep ambiguous old pins/records accessible but not relabeled as either slice. Add the existing McMullen lambda=0 renormalization regression: in the translated c-slice the map reduces to z^n+c and native finite critical center z=0 has local degree n, but the current rule returns no center. Correct this existing bug in a focused prerequisite change (separate PR if needed), with direct composition/critical-order checks. No new solver.

**Milestone A — bounded capability pilot.** Read AGENTS.md, ADDING-FAMILIES.md, actual CI and relevant fixtures on refreshed main. Scope implementation to layer availability and only three overlays: real/imaginary return contours, periodic cycles, and chaotic bands. Add a small resolver/registry facade reproducing their current availability and restrictions, with parity tests for supported and unsupported configurations. Do not migrate every family-name comparison, Path Finder, renormalization, all overlays or Atlas contracts in A. No new mathematical algorithms or user-visible behavior intended. Audit remaining gates for later work, without refactoring them.

**Milestone B — generic parameter schema and slices.** Extract/commonize validation, typed Atlas controls, default varied coordinate selection, links, parameter-to-dynamical navigation and Atlas slice keys. Use the now-correct McMullen c/lambda switching and existing general-polynomial coefficient slices as compatibility tests. Preserve all old links and valid canonical old maps. Keep legacy controls until parity passes; implement the shared *single research-slider view descriptor* without a generic viewer editor.

**Milestone C — incremental capability and contributor-contract migration.** Extend the pilot resolver to necessary additional layer picker/worker/legend/tool/Atlas-link gates in isolated changes. Keep existing numerical implementations; add an honest finite-field default if needed, and safe invalidation/fallback. Explicitly update ADDING-FAMILIES.md and the declaration assertion in renormalization-adapters.test.cjs in the renormalization capability change of this milestone, *before* adding a family without a renormalizer. Test every family resolves to a valid declared classical/experimental/spatial provider OR explicit unavailable with a reason; optional absent provider no longer requires a dummy RULES entry, and the existing blanket undeclared experimental fallback must not silently enable it. Retain independent numerical and capability tests for all declared adapters and add disabled/hidden tool, invalidation and legacy behavior checks. No changes to unrelated rules or algorithms. Deprecate only duplicated availability checks covered by parity.

**Milestone D — generalized Laurent rational family.** Add one native implementation and schema, not one engine per preset. Prioritize c-parameter and native z planes, a full editor in Atlas, and exactly two research view options (one active at a time): b-magnitude/zero and a-phase. Preserve existing named-family and McMullen planes/controls. Defer new generalized a/b complex planes or additional promoted sliders until a later need. Implement honest finite diagnostics and the analytic primitives, symmetry, degeneracy and escape-bound rules above. Link named cards to exact configurations and add spiral-pole preset with numerical basin/cycle default. No new universal renormalization/Path Finder solver. Use tested exact-special-case bridges for existing tools; otherwise disable. Generate catalog/required real thumbnails through existing pipeline.

**Milestone E — optional future specializations.** When a configuration becomes important enough, add one adapter for its specific operation (e.g., an independently validated continuation algorithm for a new parameter slice). Do not widen availability automatically from a single interesting picture. Store computed coordinates and evidence in the Atlas sources; expose the new tool only after tests. Later families should be able to register simple maps without touching unrelated solvers.

Each milestone should be small enough to review and preserve the previous production experience. Do not bundle a new rendering architecture, a general CAS, or an unrequested renormalizer into this work.

## 10. Acceptance tests / regression discipline

The existing contribution contract stays authoritative, including explicit ordered launcher assertion, exact Atlas registry membership in other launcher tests (no duplicated literal counts), generated catalogs/thumbnails, stable links, and the bounded ranked PR smoke suite. Maintain independent mathematical checks rather than deriving all expected results from the code under test.

- **Registry:** every engine/space has the required valid descriptor, unique ID, schema and compatible default layer. No ambiguity among specialization matches; unresolved/unavailable have meaningful reasons. Missing optional operations are accepted, not test failures. Keep intentional ordered launcher product contract.
- **Numerical parity:** independent evaluations, derivatives/real Jacobian and parameter derivatives including changing seeds, worker/main-thread agreement, classification statuses, precision and overflow tests. Existing polynomial/Joukowsky/McMullen tests remain unchanged unless a deliberate product contract changes. For exact configurations compare legacy and generalized evaluator at identical physical points; compare layer outputs only when their observable/domain/normalization agree.
- **Degeneracies:** b=0 removes the pole even at z=0; b≠0 reports genuine pole; as b crosses zero, critical points change and unsupported overlays stop. The existing McMullen lambda=0 c-slice regression checks finite critical center 0, local degree n and direct return parity. An a crossing the |a|=1 boundary must not render a previously valid escape classification under the wrong label. Verify generalized sufficient radius for arbitrary a,b,c on applicable n and domains, floating-point safety, and absent radial bound where inapplicable. a=0/constant case either correctly handled or clearly refused. Independent root residual/coverage checks. Test scaling conjugacy numerically on independent points (including a*c quadratic example), c=0 rotational covariance with complex a,b, n=m two critical values for c≠0, and spiral preset's numerical period-six evidence and no radial escape default.
- **Capabilities:** table-driven representative configurations and slices; verify default/generic, specialized, unavailable and experimental. Path Finder does not become available just from a derivative or critical marker. Verified existing classical renormalizers retain support; generic return is not presented as a new universality theorem. Retain explicit unsupported/refused-mode regression assertions and verify fallback/restoration.
- **Atlas:** full object and view link round trips, favorites, exact old IDs and coordinate text, collision-free plane identity with fixed a,b,n,m,c context, inactive values retained, McMullen c/lambda slice regression and historical ambiguity safeguards, switching planes with independent cameras, all catalog sources and generated projections checked. Moving a research slider never mutates a stored object; explicit save stores the resulting tuple and optional slider descriptor. Equivalence labels do not merge objects.
- **Mobile/browser:** old launchers unchanged; new card and named configuration links work; collapsed controls do not obscure viewer; at most one promoted research slider is visible (no new full coefficient editor), exact-zero toggle restores remembered value, angle slider leaves magnitude fixed, slider edits preserve camera and latest render wins; navigation to parameter/dynamic planes, first manual gesture, deep link load, restore; no page error. Disabled options cannot be invoked by a stale hash or shortcut. Use actual production smoke commands, stable canvas gesture helpers and affected full/nightly coverage as instructed by AGENTS.md.
- **Performance:** no per-pixel registry lookup, no idle work for disabled overlays, no full-screen rerender on pure recolor, no stale jobs after slider changes. Test real mobile-size rendering, cancellation and navigation. Keep PR smoke bounded; do not weaken or reroute required tests.
- **Deployment:** review diff; run actual required checks on exact commit. Do not claim unrun checks passed. Never merge without authorization and passing required checks when applicable.

## 11. Definition of done for the architecture

A contributor can add a basic family by declaring one trusted evaluator, a typed schema and defaults/presentation; the shared viewer and Atlas supply eligible controls, links, finite diagnostics and available layers. Optional primitives yield additional capabilities without rewriting the viewer. After the explicit Milestone C contributor-contract/test migration, an unsupported specialized tool neither demands a dummy implementation nor silently pretends to work. A mathematically significant case can later receive an isolated, tested specialization.

Existing named families remain immediate, favorites preserve research context, and the generalized family makes movement between those worlds observable rather than burying the user in settings.

**The final measure of success is not how many families are listed. It is how little infrastructure must change when a new mathematical idea arrives — while the meaning of every picture remains valid.**

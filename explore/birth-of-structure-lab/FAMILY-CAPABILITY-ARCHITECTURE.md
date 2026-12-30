# Universal Lab / Atlas — Family and Capability Architecture

**Design blueprint · 30 December 2026 · Status: proposed, not implemented**  
**Audited main:** [327b282f5204314e3f8a441c0916df079c6289ff](https://github.com/AutumnColors/Web-game/tree/327b282f5204314e3f8a441c0916df079c6289ff)

## 1. Objective

Make new mathematical families inexpensive to add and immediately useful without pretending every mathematical tool applies to every family. Preserve the accessible named families and all their current specialized features. A new family should supply mathematics and a small declarative description, not a duplicate viewer, catalog, panel, or numerical infrastructure.

**Register once. Reuse whenever valid. Specialize when justified. Disable honestly otherwise.**

This is an incremental design, not permission to rewrite the renderer. The existing [Adding Families guide](ADDING-FAMILIES.md), [Renormalization guide](RENORMALIZATION.md), [Atlas architecture](../../shared/atlas/ARCHITECTURE.md), and [contributor instructions](../../AGENTS.md) remain in force until their corresponding implementation is migrated and tested. This document proposes the destination architecture; it does not assert that it exists already.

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
| [Atlas spaces](../../shared/atlas/spaces.js), [identity](../../shared/atlas/atlas.js), [links](../../shared/atlas/links.js) | Names, groups, coordinate schemas, one default vary key, exact identity, plane keys and round trips. The existing McMullen Atlas schema does not yet describe its optional c-slice and fixed c offset. |
| [renormalization-adapters.js](renormalization-adapters.js) | Shared native return machinery with an explicit per-family rule (classical, experimental, spatial). Existing rules and their independent numerical tests are valuable. |
| [path-viewer.js](path-viewer.js) | Explicit support for polynomial parameter slices and n=1 Joukowsky; topology, continuation and attachment logic are not generic consequences of a complex evaluator. |
| [periodic-cycles-overlay.js](periodic-cycles-overlay.js), [chaotic-band-overlay.js](chaotic-band-overlay.js) | Explicit polynomial restrictions (chaotic bands: quadratic Julia); not automatically generalized. |
| [return-contour-overlay.js](return-contour-overlay.js) | Finite-return contour computation with a family allowlist and chart restrictions. |
| [orbit-history.js](orbit-history.js), [layer-legend.js](layer-legend.js) | Shared destination/journey/decision-time layers with specific native adapters; common legend rendering. History currently covers native integer-power Julia 2–10 and Joukowsky. |

The gap: one mathematical capability may be described in the kernel, separately allowed in geometry, separately checked by the tool, and implicitly assumed by a saved link. A new family can therefore require a surprising number of edits and incompatible behavior can slip through. Consolidate capability decisions and parameter metadata while keeping a compatibility facade around existing IDs.

## 3. The model: five separate things

| Concept | Example | Owner |
|---|---|---|
| Family definition | f(z) = a z^n + b/z^m + c | Trusted engine registration; coordinate/presentation projection in Atlas |
| Configuration / system | a=1, b=0.02i, n=2, m=1, c=-0.75 | Atlas immutable coordinate tuple, exact identity |
| Parameter slice | Vary c over C, hold a,b,n,m fixed | View state; not a second mathematical family |
| Instrument/view | Dynamical z-plane, layer, overlay, camera, iteration budget | Lab; saved as an Atlas view |
| Tool/operation | Iterate, trace preimages, find cycles, renormalize | Shared mathematical engine or specialized adapter |

Named systems remain easy to find. A named preset is a curated configuration and view with a stable ID, not a new evaluator unless its mathematics actually requires one.

A family card may have a preferred default slice, a small set of presets and an “Explore generalized family” link. Existing Mandelbrot, Julia, Multibrot, Joukowsky, McMullen and other cards still open their current instruments in one action. Existing favorites remain valid. Favorites may also reference a newly saved generalized configuration or a particular view. Do not replace favorites with a compulsory coefficient editor.

### Identity and slice semantics

- An object stores all defining coordinates (including complex coefficients and integer powers); names, palette, camera, layer and selected varied coordinate do not determine map identity.
- A parameter plane key includes the family/schema version, varied coordinate ID, the other fixed coordinates, and any mathematically relevant chart/seed context. It excludes the current value of the varied coordinate. Switching from c to a creates a different plane; moving the c probe does not.
- A dynamical point includes the configuration, physical point, and any applicable chart or normalized-return context. Never confuse a z-point with a parameter point.
- Preserve exact decimal/fraction representations and existing aliases. Retain currently inactive editor values (e.g. m when b=0) so the original view can be reconstructed. A map-equivalence relation may recognize that such a value is mathematically inactive, but do not silently merge or delete independently saved records.
- Matching a named specialization is exact on validated values, never an epsilon-based guess. “Close to Mandelbrot” is not Mandelbrot.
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

Existing polynomial/exponential/other specialized engines retain their tested implementations. A new capability registry must initially reproduce their present availability and restrictions, including clean view, return-map, polar and chart constraints. Do not turn existing false allowlist entries into true merely by renaming them.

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
| Spiral pole | n=m=1, b=1, c=0; a=0.87 exp(i*pi/6) as an example | Save as an Atlas configuration/preset; not a new engine |

Do not invent numerical coordinates for accumulation points or assert that a spiral, Feigenbaum behavior, or a connectedness locus follows from a preset alone. Record measured evidence separately.

### Mathematical primitives and degeneracies

- Native regular evaluator: a z^n + b z^(-m) + c. At b=0 evaluate the polynomial directly before testing z=0; there is no pole in that case.
- Spatial derivative for regular points: n a z^(n-1) - m b z^(-m-1). Parameter partials: z^n, z^(-m), 1 for a,b,c on regular domains; at b=0,z=0 the derivative with respect to b is singular even though the polynomial map itself is regular. At other near-degenerate settings label unresolved rather than fake a derivative.
- For a,b both nonzero, finite free critical points satisfy z^(n+m)=m b/(n a), with local degree 2. Pole 0 and infinity may have their own local degrees; do not mislabel these as ordinary finite free critical points. When one coefficient vanishes, recompute the applicable critical set and order.
- With b≠0, a finite pole exists at 0 of order m. With b=0 it disappears exactly. With a=0 the map is a different rational/constant degeneration; implement it with valid outcomes or refuse it explicitly in v1 (no hidden clamp). Same for constant maps. Restrict power ranges for performance/accuracy and state them.
- When a,b≠0, preimages of target w satisfy a z^(n+m)+(c-w)z^m+b=0. Use the existing polynomial root solver if its residual/degree limits are appropriate; never count an extraneous padded zero as a preimage. When b=0 solve the polynomial directly. Numerical roots need residual checks and an explicit incomplete/unresolved result if root enumeration is unreliable.
- Infinity for a≠0,n≥2 is superattracting; for n=1 its multiplier in the inverse coordinate is 1/a. Thus |a|<1 gives repelling infinity, |a|>1 attracting infinity, |a|=1 neutral (including parabolic/resonant cases where applicable). a=0 has a different behavior. A large |z| is not evidence of the same fate across these cases. Do not copy a polynomial's escape threshold.
- With c nonzero or arbitrary a,b, do not assume the rotational equivalence of all free critical orbits. A multi-orbit critical portrait must actually evaluate the required orbits and distinguish mixed/unresolved evidence. A single chosen critical orbit can be a separate labeled probe.

### Controls

Offer the existing named launchers first and the general editor as an additional entry. Use collapsible controls on phone:

- n and m: bounded integer selectors.
- a and b: complex magnitude/angle controls plus direct complex entry; b uses a log magnitude slider with a separate exact-zero option. Choose finite, tested ranges and expose them rather than silently coercing values. Remember the last nonzero value for the zero toggle.
- c: complex entry/probe.
- Plane: c, a or b (complex parameter slices) or native z (dynamical). Hold other parameters fixed and label the probe. The z-plane fixes all parameters. A slider on a different parameter preserves camera; selecting a different coordinate plane remembers/restores its own camera rather than pretending the previous coordinates have the same meaning.
- Save current configuration/view to Atlas; link round-trips all fixed values and the selected slice, including zero coefficient, integer exponents and chosen layer. Favorite named cards and specific configurations separately.

### Exact specialization examples

A named specialization is eligible only where its instrument and mathematical slice agree, not because a visual resemblance is close.

| Context | Eligible behavior |
|---|---|
| a=1,b=0,n=2, c-slice | Existing quadratic parameter/dynamical tools in their current supported charts; raw generalized view can offer a direct named-view link or delegate through tested adapter. |
| Same configuration viewed in a-slice or b-slice | Generic parameter portrait. The varied coefficient changes the family in neighboring pixels; do not launch Mandelbrot-specific Path Finder on the entire slice. The selected map may still open its named dynamical instrument. |
| a=b=1,n=m=1, c-slice | Existing Joukowsky Path Finder/renormalizer only in the currently supported contexts; no new assumptions. |
| b nonzero arbitrary | Native general orbit/derivative/marker diagnostics where valid; unsupported specialized tools remain unavailable. |
| A slider changes any fixed coefficient | Re-evaluate capabilities; invalidate derived maps/caches whose system key changed. |

## 8. State, links, cache and persistence

Separate mathematical system identity from view identity and computation identity. An orbit/return/derivative cache includes all defining parameters, evaluator/adapter version, active chart/slice and numerical/operation arguments appropriate to its result. Do not reuse results from an earlier coefficient or old critical seed; changing camera alone should not alter the mathematical system.

Keep old hash parsers/links as compatibility adapters. Introduce generic schema-driven serialization for new configurations that includes version, all fixed coefficients, exponents, varied coordinate and plane. Validate on read, preserve literal saved coordinate text, reject unsupported combinations with a reason, and never silently reopen a different system. Add round-trip tests covering current Atlas data and named legacy links before removing any special-case code. Old personal records/IDs remain readable; no deletion or migration by surprise.

No universal schema may contain executable code. Atlas stores declarative data, references to well-known engine IDs, view metadata, evidence and relations. Engines own numerical evaluation and capabilities; Atlas owns identity and saved objects. Register one canonical parameter schema (or generate a tested presentation projection) so the Lab and Atlas do not disagree on valid coordinates. Do not introduce a circular dependency or duplicate writable sources.

## 9. Implementation sequence (separate reviewable changes)

**Milestone A — inventory and compatibility contract.** Read AGENTS.md, ADDING-FAMILIES.md, actual CI and all affected test fixtures. Enumerate current family/layer/tool capability decisions and add a resolver/registry facade reproducing them. Add parity tests for current configuration restrictions, including unsupported cases. No user-visible behavior change yet.

**Milestone B — generic parameter schema and slices.** Extract/commonize validation, typed controls, default varied coordinate selection, links, parameter-to-dynamical navigation and Atlas slice keys. First exercise existing general-polynomial coefficient slices and McMullen c/lambda switching. Preserve all old links; fix loss of c/slice context in saved McMullen views as a tested migration without altering canonical old maps. Keep the existing legacy controls until parity passes.

**Milestone C — shared layer/tool gating.** Route layer picker, workers/overlays, legends, specialized tool launchers and Atlas links through the same resolver; keep existing numerical implementations. Add the honest finite-field default if needed. On invalidation from slider or chart change, clear old computation and use a safe fallback. Deprecate only duplicated availability checks that are fully covered by parity.

**Milestone D — generalized rational family.** Add one native implementation and schema, not one new family per preset. Provide the two planes and adjustable complex parameter slices; finite diagnostics and analytic primitives with honest domain/degeneracy handling. Existing named-family cards link to exact configurations; add spiral-pole preset as a research entry. Begin with basic viewer, no new universal renorm/path solver. Use tested exact-special-case bridges for existing tools; otherwise disable. Generate Atlas catalog/required real thumbnails through existing pipeline.

**Milestone E — optional future specializations.** When a configuration becomes important enough, add one adapter for its specific operation (e.g., an independently validated continuation algorithm for a new parameter slice). Do not widen availability automatically from a single interesting picture. Store computed coordinates and evidence in the Atlas sources; expose the new tool only after tests. Later families should be able to register simple maps without touching unrelated solvers.

Each milestone should be small enough to review and preserve the previous production experience. Do not bundle a new rendering architecture, a general CAS, or an unrequested renormalizer into this work.

## 10. Acceptance tests / regression discipline

The existing contribution contract stays authoritative, including explicit ordered launcher assertion, exact Atlas registry membership in other launcher tests (no duplicated literal counts), generated catalogs/thumbnails, stable links, and the bounded ranked PR smoke suite. Maintain independent mathematical checks rather than deriving all expected results from the code under test.

- **Registry:** every engine/space has the required valid descriptor, unique ID, schema and compatible default layer. No ambiguity among specialization matches; unresolved/unavailable have meaningful reasons. Missing optional operations are accepted, not test failures. Keep intentional ordered launcher product contract.
- **Numerical parity:** independent evaluations, derivatives/real Jacobian and parameter derivatives including changing seeds, worker/main-thread agreement, classification statuses, precision and overflow tests. Existing polynomial/Joukowsky/McMullen tests remain unchanged unless a deliberate product contract changes. For exact configurations compare legacy and generalized evaluator at identical physical points; compare layer outputs only when their observable/domain/normalization agree.
- **Degeneracies:** b=0 removes the pole even at z=0; b≠0 reports genuine pole; as b crosses zero, critical points change and unsupported overlays stop; a crossing the |a|=1 boundary must not render a previously valid escape classification under the wrong label. a=0/constant case either correctly handled or clearly refused. Independent root residual/coverage checks.
- **Capabilities:** table-driven representative configurations and slices; verify default/generic, specialized, unavailable and experimental. Path Finder does not become available just from a derivative or critical marker. Verified existing classical renormalizers retain support; generic return is not presented as a new universality theorem. Retain explicit unsupported/refused-mode regression assertions and verify fallback/restoration.
- **Atlas:** full object and view link round trips, favorites, exact old IDs and coordinate text, collision-free plane identity with fixed a,b,n,m,c context, inactive values retained, McMullen c/lambda slices, switching planes with independent cameras, all catalog sources and generated projections checked.
- **Mobile/browser:** old launchers unchanged; new card and named configuration links work; collapsed controls do not obscure viewer; slider edits preserve camera and latest render wins; navigation to parameter/dynamic planes, first manual gesture, deep link load, restore; no page error. Disabled options cannot be invoked by a stale hash or shortcut. Use actual production smoke commands, stable canvas gesture helpers and affected full/nightly coverage as instructed by AGENTS.md.
- **Performance:** no per-pixel registry lookup, no idle work for disabled overlays, no full-screen rerender on pure recolor, no stale jobs after slider changes. Test real mobile-size rendering, cancellation and navigation. Keep PR smoke bounded; do not weaken or reroute required tests.
- **Deployment:** review diff; run actual required checks on exact commit. Do not claim unrun checks passed. Never merge without authorization and passing required checks when applicable.

## 11. Definition of done for the architecture

A contributor can add a basic family by declaring one trusted evaluator, a typed schema and defaults/presentation; the shared viewer and Atlas supply eligible controls, links, finite diagnostics and available layers. Optional primitives yield additional capabilities without rewriting the viewer. An unsupported specialized tool neither demands a dummy implementation nor silently pretends to work. A mathematically significant case can later receive an isolated, tested specialization.

Existing named families remain immediate, favorites preserve research context, and the generalized family makes movement between those worlds observable rather than burying the user in settings.

**The final measure of success is not how many families are listed. It is how little infrastructure must change when a new mathematical idea arrives — while the meaning of every picture remains valid.**

# Universal Lab — adding a dynamical family

Required preflight for ChatGPT, Claude and human contributors. Read this guide before editing a family. Keep the shared kernel as the source of truth; do not add a journey or universality claim unless requested.

## 1. Mathematics and integration

- Define the map, parameter domain, spatial and parameter derivatives (real Jacobian for nonholomorphic maps), distinguished seed and its parameter derivative. Distinguish a fixed probe from a critical orbit. State singularities, degeneracies, stopping conditions and which classifications are actually justified.
- In `family-kernels.js`, add a unique family code, registry entry, parameter and dynamical spaces, defaults, normalization/validation, parameter setting, evaluation, orbit sampling and supported layers. Inspect existing branches in each relevant function. Ensure the self-contained worker kernel and main-thread sampler agree.
- The primary varied coordinate is the one `params` entry with `type:'complex'` and without `family:true`. Keep all other complex fields marked fixed. `paramKey` is the legacy hash key, while `parameterSlice(family, params)` describes the active slice and `withParameter` replaces its selected point. Declare explicitly supported alternate keys in `parameterSlices` (with matching native evaluation and validation), or a `coefficientSlice` for indexed polynomial coefficients. Never add a family-name conditional to shared point navigation.
- Verify home views, parameter-to-dynamical navigation, hash/config round trips, system keys, markers, iteration budgets and layer semantics. Do not treat a transcendental large excursion as certified escape.
- Inspect `geometry.js`, `engine.js`, Lab UI and Atlas integration. Reuse registry-driven behavior rather than duplicate family lists. Update explicit mappings only where needed.
- Give the family one presentation entry in `../../shared/atlas/spaces.js` (title, group, formula and launcher metadata). Its `vary` and typed `coords` are projected from the kernel registry; do not duplicate them. Put Atlas-only field rules on the kernel parameter descriptor's `atlas` metadata (`false` for context-only fields, overrides for legacy defaults, conditions or labels). Use `atlasCoordinates` only for a different stored representation, such as the coefficient array; `atlasExtra` declares additional stored fields not present in the legacy viewer editor. Keep identity validation independent of numerical admissibility: Atlas may preserve a coordinate whose instrument refuses to run. `shared/atlas/atlas.test.cjs` verifies this contract.
- Add presets to `../../shared/atlas/sources/family-presets.json` and run `node shared/atlas/tools/build-catalog.cjs`. Never edit the generated copy in `../julia-album/`. A dynamical classification must have a reproducible check supported by `verifyPreset`. A parameter-only comparison is not a dynamical classification: test its actual parameter and map identities explicitly, and do not mark it dynamically verified. Normally provide at least four presets; document and test intentional smaller collections (Composition has three).

Universal fixed points (category `universal-fixed-point`) follow [UNIVERSAL-FIXED-POINTS.md](UNIVERSAL-FIXED-POINTS.md) in addition: each model brings its own construction, and `universal-fixed-points.test.cjs` / `universal-fixed-points.browser.test.cjs` must cover it.

### Layers and overlays

The viewer asks `capabilities.js` whether a layer, the zero contours, periodic cycles or chaotic bands are defined for a configuration. A family's own `layers` list still decides its base layers. The three overlays stay unavailable for a new family unless their `check` is extended with tests. See [CAPABILITIES.md](CAPABILITIES.md).

### Renormalization

Renormalization is optional. A family without a rule in `RULES` of `renormalization-adapters.js` is explicitly unavailable, with a reason and no numerical critical-point search, return map or renormalization controls. Ordinary camera magnification still works. To enable time renormalization, declare a tested rule (`classical` or `experimental`) with the appropriate centers and local orders; `spatial` rules may explain family-specific restrictions. Return maps, measured scales, class matching, links, markers and the panel are shared. `renormalization-adapters.test.cjs` verifies the default refusal and existing rules; `capabilities.test.cjs` exercises the configuration-specific resolver; add independent formula tests before enabling a new return map. See [RENORMALIZATION.md](RENORMALIZATION.md).

### Research directions

New research views may promote a single complex coefficient direction via `research-slider.js`. Its version-1 descriptor declares a stable id, complex field key, log-magnitude or phase kind, bounds, step and initial value. The optional exact-zero switch applies only to log magnitude, with a declared fallback phase. `observe` reads the coefficient and retains the last nonzero value; `setPosition` and `setZero` return temporary parameter objects without editing the original. The caller owns validation against the family, cancellation/re-rendering, camera and persistence. The existing Singularity Emergence expedition uses this logic without changing its legacy controls. A phase slider is a supported numerical primitive, not yet a new viewer. Register each supported research direction in the trusted `ResearchSlider.views` registry; its descriptor is not user-executable data. `researchView` lives in the Lab view configuration, separate from `fk` and object identity. The versioned `rsv` hash stores the registered view id and exact remembered nonzero coefficient, not arbitrary slider definitions. Saved Atlas views preserve it through their full hash; old links retain the existing default direction and phase. At most one registered direction is selected for a configuration.

### Important parameters

Axes, magnets, pins, links and the important-points checkbox work in every parameter plane without family code. Known accumulation points, periodic centres, bifurcations and other landmarks are records of `../../shared/parameters` ([README](../../shared/parameters/README.md)): add them in its generator, never in UI code. A family without a verified accumulation point gets none. Landmarks that are formulas of the other parameters belong to the `exceptional` markers in `family-kernels.js`, which the same plane shows.

## 2. Mandatory test updates

| File (relative to this directory unless noted) | What to inspect/update |
| --- | --- |
| `family-kernels.test.cjs` | Known function values, finite differences for spatial/parameter derivatives, seed and propagated derivatives, sensitivity meaning, symmetries, singularities, classifications, preset checks/counts, worker integration, layers and links. Add family-specific tests where the generic holomorphic tests do not apply. Inspect hard-coded FAMS/PARAM lists; do not assume registry tests cover the new mathematics. |
| `geometry.test.cjs` | Explicit ordered DYNAMICAL_FAMILIES list, registry/space consistency and layer permissions. Preserve existing order and assertions. |
| `controls.browser.test.cjs` | Update the explicit ordered family launcher assertion (clean family launcher test); inspect preview counts separately, since they need not equal family counts. |
| `families.browser.test.cjs` | Inspect explicit family lists; verify both new spaces, controls, navigation, album links and mobile rendering. Add coverage where missing. |
| `../../shared/atlas/atlas.test.cjs`, `../mathematical-atlas/*.browser.test.cjs` | One space per family, exact coordinates, link round trips, pins and pickers. |
| `../julia-album/album.test.cjs`, `systems.test.cjs`, `album.browser.test.cjs` (all in Julia Album) | Inspect family/preset counts, links, filters and round trips. |
| `family-thumbs/generate.cjs` | Generate both new PNGs from the shared kernel; commit them. Do not use placeholders or relax pixel tolerance. |
| `../../scripts/regression-scope.py` | Ensure changed files route to relevant browser tests. Shared or unknown Lab files already trigger all suites. |
| `../../.github/workflows/birth-controls-regression.yml` | Authoritative CI command list; inspect before every family addition. |

Search the repository for explicit lists, old family counts and the existing neighboring family IDs, especially in tests. Do not blindly replace every list: some deliberately cover only a mathematical subclass.

## 3. Run before pushing

From repository root, using Node 22:

```sh
node --check explore/birth-of-structure-lab/family-kernels.js
node --test explore/birth-of-structure-lab/family-kernels.test.cjs
node --test explore/birth-of-structure-lab/geometry.test.cjs explore/birth-of-structure-lab/scalar-fields.test.cjs
node shared/atlas/tools/build-catalog.cjs
node --test shared/atlas/atlas.test.cjs explore/julia-album/album.test.cjs explore/julia-album/systems.test.cjs
node explore/birth-of-structure-lab/family-thumbs/generate.cjs
node explore/birth-of-structure-lab/family-thumbs/generate.cjs --check
```

Inspect generated PNG changes; commit new thumbnails and only intended updates to existing ones. Run all numerical steps from the workflow, not just the first failing test. For browser tests install Playwright and Chromium as in CI, serve the repository on port 8765, and run the suites selected by scripts/regression-scope.py (including families, controls and album when relevant). Verify a phone-sized viewport and both planes. If local execution is unavailable, disclose that limitation and use CI; do not claim local tests passed.

## 4. Definition of done

- Mathematical implementation and independent tests agree.
- All presets are honest and their stated properties checked.
- Both computed thumbnails pass pixel comparison.
- Registry, album, navigation and mobile controls pass.
- Birth controls and Public app catalog regressions pass on the exact final commit; skipped or pending checks are not passes. Inspect failures and rerun after fixes. Merge only with authorization and passing required checks.

## 5. Lesson from Composition (2026-12-08)

Four sequential CI failures were avoidable: comparison presets had no dynamical check and the generic minimum expected four; the two generated thumbnails were missing or mismatched; the geometry test still expected nine families instead of ten. The mobile launcher browser test also expected nine families. Address all four in the initial implementation. Never weaken unrelated tests to accommodate a new family.

## 6. UI regression preflight (all Lab and Julia Album UI changes)

Apply the root [AGENTS.md](../../AGENTS.md) rules even when no new family is added. Changes to categories, launcher cards, album sections, links, labels, selectors, layers, controls, and preset lists require a proactive test audit.

- Search browser and unit tests for the edited UI identities, visible names, counts, ordering and navigation routes. Inspect both Lab and Album tests when they share the changed feature.
- Check existing locators for ambiguity after adding a sibling control or link. Prefer stable IDs or accessible names, and assert each intended destination separately.
- Update expectations and add new behavior coverage before the initial push; keep all unrelated assertions intact.
- Run the relevant smoke suites and verify mobile behavior using the workflow instructions in section 3. Inspect regression scope and the final diff.

Lesson from PR #178 (2026-12-08): adding a Universal polynomials link made the broad `#familyLanding a` locator match two links. The correct fix was to identify each link by its accessible name and verify both destinations, not remove the check or select an arbitrary first match.

### Shared orbit-history layers and the layer legend

Orbit destination, journey and decision time are native **dynamical** base
layers, not parameter-plane layers or independent overlays. To add another
family, extend the adapters in `orbit-history.js` with a native step,
derivative modulus, marked critical seeds, a conservative family-specific
escape region and diagnostic landmark neighborhoods. Register that native
space in the availability/parameter adapters and geometry layer registry.
Do not reuse a polynomial radial escape bound for rational maps. If the
family lacks reliable destination evidence, keep its unfinished orbit
unresolved; crossing a finite radius alone is not sufficient.

The worker fills a common four-channel integer buffer. Switching among these
three layers only recolors it; switching into or out of history computes a
fresh field. The same sampler powers the pinned-point description. The
critical/pole/distant thresholds are observational neighborhoods, not
mathematical basin boundaries. Cycles are numerical (discovered from critical
orbits, periods up to 256); unconfirmed cycles and exhausted budgets remain
unresolved. These first adapters are native integer powers 2–10 and Joukowsky.

`layer-legend.js` is the common legend descriptor/renderer. A base layer
contributes its actual palette ramp/range or category entries, plus any
necessary explanation. It never changes the selected measurement or its
colors. Legacy bespoke encodings use their registry descriptions until an
exact structured descriptor is added. The details element preserves open or
closed state across layer changes; it is hidden with clean view.

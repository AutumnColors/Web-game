# Mathematical Atlas V1 — architecture and implementation blueprint

**For Claude Code · AutumnColors/Web-game · 27 December 2026**

> **Amendments, 27 December 2026.** Where these differ from the text below, these win.
>
> **Status:** M0–M4 are built on `refactor/atlas-v2` and wait for Roman's review. How it works now: [README.md](README.md). Differences and open points are listed here.
>
> 1. **Browser pins are out of scope (Roman).** No pin export screen in production and no import of old `universal-lab-*-pins` keys. Old keys are left untouched, never deleted. New Atlas pins still work in M3.
> 2. All work lives on `refactor/atlas-v2`, with its own Vercel preview. `main` is merged into it regularly.
> 3. The storage format is fixed in M1, because M2 already saves objects.
> 4. Shared code uses the classic-script + CommonJS format of `shared/parameters`, not `.mjs`: the Lab needs it synchronously, and CI only syntax-checks `.js`.
> 5. The Polynomial Lab (M5) is a separate project after this one.
> 6. `ADDING-FAMILIES.md` is updated at cutover, so new presets go to the Atlas rather than the Julia Album.
> 7. The quadratic accumulation point is stored as both -1.4011551890920506 and -1.401155189092073 (`classes.classes[0].members[0]`). The second is wrong beyond its 13th decimal and is flagged on import.
> 8. In the coefficient plane, identity must not include the current value of the coefficient being varied.
> 9. Modular Worlds keeps its own τ pins: lattice shapes are not Atlas objects yet.
> 10. Families are one tap deeper in the launcher (one collapsed list) instead of a dropdown, so previews and the existing pickers stay.

**Status:** Design only; approved direction is to create a new application, not to rewrite the Julia Album. No application, Git branch, tag, deployment, or saved research data was changed while producing this document.

**Audited revision:** `3d3202bee458ffaa54460e8fe9fd90b56b3b35e0` (default-branch files retrieved directly through GitHub). The wider dependency search also used a previous local checkout, so repeat the repository-wide search on the actual new branch before implementing. Source audit, not a live-production mobile/browser test. Counts below describe this revision, not acceptance targets for future versions.

## 0. Executive decision

Build a new app at `explore/mathematical-atlas/` with a new shared data/API layer at `shared/atlas/`. Do not rename, copy, or extend the existing Julia Album UI into the new app. The existing Universal Lab remains at `explore/birth-of-structure-lab/` with its viewer, workers, mathematical kernels, gestures, tools, native controls, camera, mini-maps, and all existing deep-link semantics.

The Atlas is the authoritative **catalogue of mathematical spaces and objects**. The Lab is an instrument that visualizes and operates on them. The Journal is documentation and research history. The engines supply computation. The Atlas is not itself a second fractal renderer, a second renormalization engine, or a research-notes app.

> Register once. Identify once. Store coordinates once. Open in every compatible instrument.

For the first release, prioritize: family discovery, parameter landmarks, named mathematical systems, geometric fractals, finite polynomials and reference functions, personal saved objects/pins, views and compatible navigation. Preserve canonical mathematical generators; migrate custody of the records without rewriting their mathematics. A big-bang redesign of the viewer or unrelated group-theoretic applications is out of scope.

### Target information flow

```text
             Homepage / public app catalog
                       |
       +---------------+---------------+
       |               |               |
  Mathematical      Universal       Research
     Atlas             Lab           Journal
       |               |               |
       |         Polynomial Lab        | links to objects
       |         Other instruments     |
       +---------------+---------------+
                 shared/atlas API
         built-in catalog + personal store
         spaces / objects / provenance /
         relationships / view presets
                       |
         typed adapters / capability registry
                       |
      existing mathematical engine + generators
```

Dependencies: libraries never import UI or reference a DOM. Atlas records reference engines by stable ID, never by arbitrary executable code. Instruments query Atlas using a shared contract; the engines can use a small generated synchronous lookup for named mathematical data where needed. Avoid a circular dependency between family discovery and kernel initialization.

## 1. Safety, branch and release plan

Before editing:

1. Read current `AGENTS.md`, all nested instructions and `explore/birth-of-structure-lab/ADDING-FAMILIES.md`. Fetch main; record the precise SHA and baseline CI status. Verify current production deployment URL/commit from README and Vercel metadata; document in PR. Do not claim a preview has been deployed until it exists.
2. Create an annotated recovery tag `pre-atlas-refactor` at the chosen stable main SHA (if already present, inspect it and use a new unique suffix, never rewrite). Create `refactor/atlas-v2` from that SHA. Do not deploy to production/merge main without Roman's review. Open a draft PR. Use a separate Vercel branch preview on the same project if configured; isolate its browser-origin storage, do not assume it sees production captures.
3. Export existing personal pins/captures/selection state from production on the user's device before the final migration; offer a migration/export screen in preview and production. A Git tag protects source, not browser data. Never delete browser DBs or keys on migration, even after import.
4. Keep commits milestone-sized and pull/reconcile main deliberately; don't copy the whole Lab to a second permanent path. Preview is the test instance of the same app. Avoid unrelated renderer/performance changes.
5. Record baseline tests and known failures separately. A migration must not make known numerical results drift. Preserve URL hashes, image paths, scenario IDs, precision, class IDs and data-generation commands or compatible wrappers.
6. In each milestone use the old production behavior until its replacement passes parity. Shadow read comparisons/test-only adapters are allowed during transition. At cutover remove independent writers/data copies; never maintain two writable sources.
7. Final release: merge only after owner approval, parity reports, affected browser suites and all required checks on exact final commit. Keep the tag and old URLs. Rollback via revert/previous deployment and old read data; if V2 writes exist, retain them and export before rollback. Don't auto-reset or force-push main.

## 2. Audited current architecture and problems

### 2.1 Universal Lab landing and viewer

`explore/birth-of-structure-lab/index.html` is both configuration/landing sheet and viewer. It creates `#cfg`, `#landing-research-notes`, tutorials, `#landing-expeditions`, `#entryChoices`, `#familyLanding` and `#advancedSetup`. The advanced section has its own 'Fractal library' (`#gFractal`), degree and seed pickers, coordinate system, layer, palette, clean view and shortcuts. The second library is an alternate configuration path, not another mathematical collection.

`family-landing.js` builds Explore, Physics Dynamics, Families with parameter/dynamical cards, Modular Worlds, Julia Album / Universal polynomials links, Other fractals and inserts a distinct 'The Renormalization Process' section with hardwired g* and H links. `system-picker.js` creates a separate family-specific defaults/named/custom picker; universality has an additional gallery and short model buttons. `family-ui.js` provides kernel descriptors. `geometry.js` defines DYNAMICAL_FAMILIES and SPACE_REGISTRY from polynomial/exponential special cases plus FamilyKernels.FAMILIES; `engine.js` has FRACTALS, SEEDS, DEFAULTS; `family-kernels.js` has executable family registry FAMILIES/SPACES, defaults, parameter normalization, worker parameters, allowed layers, hashes and verifiers. Modular views are special entries, not ordinary orbit-kernel spaces.

Consequences: mathematical families, objects, actions, layers and tutorial shortcuts appear as peers; two family selectors can diverge; the default launcher is buried; important functions appear both as family presets and special launch shortcuts. The actual viewer is working and need not be redesigned.

### 2.2 Existing data stores and reference sources

| Source at audited revision | Contents | Target disposition |
|---|---|---|
| `explore/julia-album/combinatorial.json` | 53 quadratic centers, exact periods 1–6; ray angles, kneading, trees, residuals, tuning ancestry, views, images | Import every source field, preserve mathematical generator and legacy projection. |
| `explore/julia-album/period8.json` | 120 exact-period-8 centers as numerically solved coordinates, conjugation/tuning/view metadata | Import each with original numerical precision; do not infer missing rays or trees. |
| `explore/julia-album/records.json` | 4 accumulation entries, alpha/delta, c, evidence and thumbnails | Resolve repeated accumulation data against reference classes; keep images and views as presets. |
| `explore/julia-album/family-presets.json` | 77 named configurations with params, tags, layer/camera, classification + checks | A mathematical object (or view of the same object), not a separate orbit algorithm. Preserve statuses/checks. |
| `explore/julia-album/polynomial-gallery.json` | 34 gallery entries; dense real/complex coefficients or reference sources; normalization and scale | Atlas polynomial/function records. Resolve reference g*/H without copying authoritative coefficients. |
| `explore/julia-album/systems.js` | Synthesizes the catalog and links from previous sources plus special/exp/bridge/library records; legacy refs `comb:`, `acc:`, `p8:`, `special:`, `exp:`, `bridge:` | Extract link/identity behavior to tested shared adapters. Keep compatibility facade for old Album and screens. Move hardcoded named mathematical data into canonical tables. |
| `shared/parameters/important-parameters.js` | 1,446 generated records (92 accumulation, 971 superstable, 373 bifurcation, 6 Misiurewicz, 4 landmark); 12 family IDs; excludes quadratic Mandelbrot dictionary | Preserve generator, decimal strings, fixed-parameter filtering, statuses, source, uncertainty, conjugacies. Catalog and marker read path becomes Atlas-backed. File may remain a generated compatibility asset. |
| `shared/parameters/library.js`, `tools/generate.py`, `tools/newton-moonshine.json` | Exact stored-coordinate matching, branch conversion, marker selection, numerical precision, generator | Keep computation/filters as adapters; do not hand-edit generated JS. Migrate generators' output location or project manifest; one canonical editable source. |
| `shared/universality/classes.json` | 10 mandelbrotPoints; 3 legacy classes; 5 returnClasses (not disjoint sets); nested specimens/cascades/constants | Keep authoritative reference model once, linked Atlas objects, class and parameter records. Preserve IDs and metadata. |
| `shared/universality/fixed-points.json` | 5 extended reference fixed-point models; normalization, critical degree, repetition, series, references | Reference functions / finite approximations. Keep numerical representation, domain and precision distinctions. |
| `shared/universality/cascade-estimates.json` | 9 computed paths | Atlas cascade/path relationship records, reference not automatically certified. Existing solver/path engine stays. |
| `engine.js` SEEDS / BASILICA_ACCUMULATION, `FeigenbaumDirections.center`, `julia-album-markers.js` known real centers, `ExponentialMath.catalog()`, `NewtonReturns.cascades`, selected model descriptors | Named data still embedded in code | Inventory definitions and extract curated coordinates to Atlas. Keep runtime constants that are intrinsically algorithm inputs/fixtures; derive shared famous reference values from Atlas with synchronous compatibility exports. Preserve duplicates until reconciled by evidence. |
| `explore/fractal-dictionary/index.html` | Inline entries[]: self-similar / self-affine / complex dynamics / real dynamics; exact reconstruction, dimension, symmetries, geometry, finite preview renderer | Extract declarative catalog into shared Atlas objects; leave existing renderer as separate tool consuming the catalog. See §5. |
| `explore/fractal-atlas/index.html` | Legacy terrain redirect to stopping-lab; terrain.html remains 3D renderer | NOT the desired database; do not repurpose this legacy route. |
| `explore/periodic-universality/`, `explore/renormalization-atlas/`, `explore/universality-machine/` | Existing specialist views reading shared universality references | Continue to work; no new source of duplicate class coordinates. Add Atlas navigation and read through shared reference adapter where they use curated coordinates. |

Counts are imported record counts, not unique object counts. At cutover compare all original IDs and source fields; no dedup based on unsupported mathematical claims.

### 2.3 Personal data and separate view state

- Album captures: `explore/julia-album/store.js` opens IndexedDB `julia-album-v1`, store `captures` keyed by ID; image Blob plus mathematical and camera metadata; current allowed degree cells [2,4,6], periods [2..7]; candidate status, not a proof. `julia-album-capture.js` and Picture pane feed it.
- `julia-album-markers.js` has browser-local personal pins. Keys: `universal-lab-mandelbrot-pins-v1`, `universal-lab-parameter-pins-v1:<planeKey>`, `universal-lab-newton-parameters-v1`, `universal-lab-newton-z-v1:<context>`, `universal-lab-moon-v1:<targets/context>`. Return-map plane storage adds period/q/scale suffix. Parse the real key builder, not an assumed delimiter; reconstruct fixed parameters and chart/return context precisely. Some legacy pins have only re/im and context from the key. Do not convert a dynamical-plane point into a parameter.
- `modular-worlds.js` saves `universal-lab-modular-pins-v1`; inventory other pin stores in repository.
- `selection.js` stores A/B selection in `julia-album-selection-v1`; `screens.html` stores system/view envelope in hash. Preserve its semantics.
- `native-recall.js` saves `universal-lab-recall-v1` (viewer config/camera). Recall, active settings, current scenario, progress, color choices are view/session state, not Atlas mathematical data. Offer explicit “Save view” but don't import arbitrary session state as verified objects.

## 3. Layer separation and family discovery

### 3.1 Model types

The Atlas is not a flat list of complex numbers. It stores typed mathematical spaces, objects in those spaces, and relationships.

1. **Space / family definition**: mathematical formula and parameter schema; supported coordinate charts and subspaces; stable engine adapter ID; default object/coordinates; mathematical restrictions. Example unicritical polynomial family: z^d+c, d integer (where supported), c complex. It exposes parameter and dynamical planes. Degree-2 Mandelbrot is a view of that family, not a new copy of the family.
2. **Object**: a complete coordinate tuple in a specific space, or declarative representation of a function/construction/class/constant. Example degree 2 and c=-1. Different (d,c) are different maps. A named parameter landmark can identify the map and a mathematical classification; one object can be selected in both planes.
3. **Point inside an object**: z0 in the dynamical plane of a fixed system, with system ref and coordinate chart; distinct from c. For a general polynomial coefficient-slice point, include the fixed coefficients and varied index or slice basis. Newton target λ versus initial z versus root index are not interchangeable.
4. **View preset**: links object/space to camera, layer, palette, zoom, resolution, chart and optional operation arguments. Can have many presets for one object. Image/thumbnail is view metadata, not mathematical proof.
5. **Relation/collection**: documented relation between records, e.g. conjugate, same-map representation, conjugacy transform, associated class, cascade member, derived return map, approximation of, parent-tuning, screenshot-of; collections group IDs without copying records.
6. **Operation**: compute on objects (renormalize, return map, differentiate, compose, trace rays, find roots). Operations belong to the engine/Lab, not stored as fake family records. A saved operation result is a new derived object or a saved view with explicit base and arguments. H and g* themselves are functions, while “renormalize” is an operation.

### 3.2 The family registry question (important)

Keep the Universal Lab family chooser and existing family engines. Change the chooser's source of discoverable metadata, ordering and defaults to Atlas.

- Current executable capability declarations (functions, worker dispatch, normalization, parameter validation, hash codecs, layers) remain code-side in `family-kernels.js`, `geometry.js`, `engine.js` and associated adapters; do not move functions into JSON or add dynamic eval.
- Introduce a canonical declarative descriptor set for families/spaces consumed by both Atlas and Lab. Phase 1: generate descriptors from tested current registry plus the special polynomial, exponential, modular and construction entries; this is safe because the source definitions still have one owner. Phase 2: extract only pure mathematical metadata into the shared registry where possible; runtime registration consumes it. Runtime functions and capabilities remain in code. Generated descriptor artifact is a projection, never a second hand-written registry.
- A descriptor may declare capabilities/adapterId, not claim renderer support arbitrarily. Intersect declared types with actual registered handlers. A new engine family still requires math implementation; declaring it once makes it discoverable only in compatible viewers.
- Keep legacy runtime IDs (mandelbrot, multibrot, julia, expparam, exponential, general, generalparam etc.) as aliases/adapter targets. Do not use display label as identity. Distinguish legacy family 'polynomial' (unicritical) and 'general' (arbitrary coefficients). Preserve charts, degree lenses and layer rules.
- Migrate the two current family discovery paths to one Atlas-driven list. Sorting/display group and featured flags live in Atlas family presentation metadata or a single Lab view policy; not in several hardcoded lists. “Other fractals” becomes construction families in the Atlas's Fractals category and an on-demand viewer filter; do not assert parameter-plane support where none exists.
- Existing universal finite models and UFP family IDs are implementation aliases for compatible function-model objects, not many different UI family categories. The single Universality entry opens the family/model picker by degree, repetition, approximation and available modes; analytic continuation is separately labeled and constrained. Keep all legacy IDs and actual engines.
- Class model (critical order, repeated return multiplier/combinatorics, base period if relevant) is not polynomial degree and not iteration count. Preserve exact distinctions for tripling/Fibonacci and arbitrary base periods; no default-to-doubling fallback where unsupported.

### 3.3 Example structures (illustrative schema, implement and document v1)

```json
{
  "schemaVersion": 1,
  "id": "space:unicritical",
  "kind": "family",
  "title": "Unicritical polynomials",
  "formula": "z^d+c",
  "coordinateSchema": [
    {"key": "d", "type": "integer", "required": true},
    {"key": "c", "type": "complex", "required": true}
  ],
  "subspaces": [
    {"id": "parameter", "vary": "c", "fixed": ["d"]},
    {"id": "dynamical", "coordinate": "z", "fixed": ["d", "c"]}
  ],
  "defaultObjectId": "system:unicritical:quadratic-zero",
  "adapterId": "unicritical-v1",
  "aliases": ["polynomial", "mandelbrot", "multibrot", "julia"]
}
```

```json
{
  "schemaVersion": 1,
  "id": "system:unicritical:basilica",
  "kind": "system",
  "spaceId": "space:unicritical",
  "name": "Basilica",
  "coordinates": {
    "d": 2,
    "c": {"re": "-1", "im": "0"}
  },
  "classification": {
    "kind": "superstable",
    "period": 2,
    "status": "exact",
    "evidence": "f(0)=-1; f(-1)=0"
  },
  "origin": "builtin",
  "sourceRefs": [{"source": "combinatorial", "legacyId": "resolved-on-import"}],
  "tags": ["quadratic", "period-2"]
}
```

Illustrative legacyId above is a placeholder; actual migration must map the existing ID, not introduce synthetic evidence. A personal pin in a different plane is a separate point:

```json
{
  "schemaVersion": 1,
  "id": "user:uuid",
  "kind": "point",
  "name": "My probe",
  "spaceId": "space:unicritical/dynamical",
  "systemId": "system:unicritical:basilica",
  "coordinates": {"z": {"re": "0.125", "im": "0.25"}},
  "origin": "user",
  "classification": {"status": "unclassified"}
}
```

Polynomial example:

```json
{
  "schemaVersion": 1,
  "id": "user:polynomial-uuid",
  "kind": "polynomial",
  "spaceId": "space:general-polynomial",
  "name": "Cubic perturbation",
  "representation": {
    "type": "dense-complex-polynomial",
    "coefficientOrder": "ascending",
    "coefficients": [
      {"re": "-1", "im": "0"},
      {"re": "0", "im": "0"},
      {"re": "1", "im": "0"},
      {"re": "0.1", "im": "0"}
    ]
  },
  "origin": "user",
  "classification": {"status": "unclassified"}
}
```

Relations example: quadratic accumulation point and logistic r∞ linked by exact parameter formula c=r(2-r)/4 on the relevant chart/branch; g* associated through renormalization, **not the same mathematical system**. An exponential λ and logarithmic additive c=logλ+2πik have branch-tagged representations and conjugacy provenance; retain branch ID and actual formula. Distinct conjugate systems stay distinct records. Do not merge coordinates by rounded display or closeness.

### 3.4 Data contracts and invariants

- Stable namespaced seed IDs, immutable canonical identity, alias table mapping every legacy ID/path/hash key; personal UUIDs. Resolve names only for search; no identifier based on name, card order, or camera.
- Coordinate serialization: exact rational/integer expressions or canonical decimal strings including high precision where present, with derived finite double for existing renderers. Preserve original text and uncertainty; converting decimal to JS number is an adapter decision, not storage rewrite. Explicit complex pair; no NaN/Infinity. Normalize -0 only in identity where safe; trailing zeros and source precision separately retained. Do not run untrusted formula strings. Existing numeric parser/validators should be reused.
- Object equality on normalized full mathematical identity (space + all defining coordinates/representation; include fixed parameters, convention/normalization/branch/domain where relevant). Distinguish equality of stored numbers from mathematical equality. Reconcile independently verified aliases by explicit mapping, not tolerance. A duplicate coordinate from different sources can retain several evidence records; conflicting values remain marked alternatives. Do not silently move a landmark.
- Numerical status carries source's original status vocabulary and a normalized UI badge. Exact by formula; numerical solution; numerical estimate with uncertainty; certified condition and unchecked hypotheses; approximation; unclassified/user candidate/comparison. Preserve all original evidence/reference/check objects. Verified status comes from the existing verifier, not custom data or a visual likeness.
- Shallow status changes never modify kernel behavior. User observations cannot replace builtin reference values. Optional notes/attachments point to Journal/asset; no giant image embedded per catalog row.
- Record chart-specific metadata: parameter chart, dynamical chart, fixed parameters, critical anchor, affine/return normalization and ordering if applicable. Transformation objects have source+target domain, branch selection and mathematical status.
- Coefficients: support complex dense ascending powers; validate actual degree after removing mathematically zero trailing terms while retaining original representation if meaningful. All finite polynomial maps exact as representations but coefficients may approximate a target function. A truncated series, q-series or analytic-continuation model is not the underlying infinite function; include valid domain, input/output scaling, truncation order/error if known. Distinguish eigenfunction H from g*, derivative and dynamical map. Do not fabricate convergence domains.
- Built-in data are read-only in browser. Edits create a working copy, user record or derivative. A view duplicate references same object; a coefficient or coordinate change is a new mathematical identity. Builtin changes require versioned source change plus evidence/test.
- References validated, no orphan relations. Store typed unknowns explicitly instead of inventing defaults. Use migrations across schemaVersion. Unknown legacy records stay exportable in an “Unresolved imports” area.

## 4. Shared API and repository structure

Suggested implementation layout (adapt extension/module style to current no-build repo):

```text
shared/atlas/
  README.md                   # ownership, invariants, how to add records
  schema.mjs                  # type checks and normalization
  registry.mjs                # generated/lazy catalog manifest and adapters
  identities.mjs              # canonical keys, aliases, relations, precision
  catalog.mjs                 # preload, search, query, get, list spaces
  store.mjs                   # IDB personal storage, transaction, export/import
  migrations/
    legacy-album.mjs
    legacy-pins.mjs
    legacy-views.mjs
  adapters/
    universal-lab.mjs          # read UI config -> Atlas context; record -> existing hash
    polynomial.mjs             # resolve exact finite coeff vector / reference
    geometry.mjs               # construction descriptors
    modular.mjs                # tau/chart adapters
    legacy-systems.mjs          # compatible AlbumSystems + screens interface
  picker.mjs                   # reusable data-bound lightweight UI component
  picker.css
  data/                       # canonical data / generated projections, manifest
  tools/build-catalog.*
  *.test.cjs or *.test.mjs
explore/mathematical-atlas/
  index.html
  atlas.js
  atlas.css
  atlas.browser.test.cjs
  README.md
```

Avoid dependency on a framework or backend migration. Use existing static JS architecture (classic browser scripts and native modules, CommonJS tests); if an existing global needs synchronous data, provide a generated read-only facade or bootstrap before viewer init. No duplicated independent fetches on every frame.

Interface (pseudocode; names can be refined during implementation, behavioral contracts mandatory):

```ts
atlas.ready({ collections?: string[] }): Promise<void>
atlas.get(idOrAlias): ObjectRecord | null
atlas.resolve(idOrAlias, representation?): ResolvedObject
atlas.families({ instrument?, capability?, category? }): FamilyDescriptor[]
atlas.search({ query?, kinds?, spaceId?, period?, degree?, status?, origin?, tags?, page?, limit? }): ResultPage
atlas.objectsForSpace(spaceId, fixedContext?): ObjectRecord[]
atlas.landmarksFor(planeContext): MarkerRecord[]
atlas.matchStoredCoordinate(context, value): Record | null
atlas.related(id, relationType?): Relation[]
atlas.compatibleViews(idOrDraft): Destination[]
atlas.createDraft(spaceId, values): ValidatedDraft
atlas.saveObject(draft, metadata): Promise<ObjectRecord>
atlas.saveView(objectId, viewConfig): Promise<ViewPreset>
atlas.setPinned(objectIdOrDraft, planeContext, enabled): Promise<void>
atlas.subscribe(listener): unsubscribe
atlas.export({ includeImages? }): Promise<Blob>
atlas.import(blob, { dryRun?: boolean }): Promise<ImportReport>
atlas.openLink(idOrDraft, destination, preset?): {url, reason?}
```

- Build manifest once; index by stable ID, alias, space, kind, normalized identity and exact plane context. Lazy-load heavy combinatorics, thumbnails and optional assets; don't delay the existing viewer for full catalog or images. For markers, preload only relevant records, provide revision number, synchronous cache read and invalidate after import/save. Existing per-frame drawing/hit testing stays synchronous.
- Data generator: validate imported source schemas, produce deterministic stable order, emit alias map and import reconciliation report of every source record (canonical ID, references, conflicts, unresolved). Check reproducibility/diff in CI. Keep numerically generated files generated. Large data can stay in `shared/parameters` / `shared/universality` as authoritative Atlas-owned sources listed in manifest until safe move; update ownership README and enforce no second edited copy. Album-owned dictionaries migrate to shared authoritative path; old paths served as generated compatibility outputs or thin adapter, checked byte/semantic parity. No runtime Lab fetch from album app path once cutover complete.
- In early branch phases Atlas read adapter wraps existing data without altering originals. This is transition architecture, not final dual storage. Source data may remain at shared paths but all applications use Atlas API or typed read-only adapters, not private lists.
- Use route adapters to construct current exact hash using existing `FamilyKernels.hashFor`, `readHash`/`currentLinkHash`, ExponentialMath and existing family codecs as appropriate. Centralize the defining-system key list for `systems.js` and `screens.html` rather than leave divergent copies. Preserve old serialized state; embedded/standalone views and compare Prepare workflow still work.
- When presenting a derived/unsupported function offer valid actions only. Return a reason rather than silently choose a fallback family/degree. Source errors are visible and retryable; viewer default/custom mode still works on Atlas load failure (use existing engine defaults only, not stale hand-curated duplicate catalog). Old raw deep links do not require network/Atlas availability.

### Personal store and persistence

Use same-origin IndexedDB (new database e.g. `mathematical-atlas-v1`; v1 stores objects, views, relationships, collections/pins, attachments, migrationLedger). No server assumed. Production same-origin apps share data; preview/other devices do not. Say clearly “Saved on this browser” or equivalent. Export/import versioned JSON including optional images; do not introduce authentication or sync without separate approval. Future backend can implement same interface.

- User records immutable by default (named notes/tags mutable), edits clone source. Autosave drafts only if explicitly surfaced; don't save every slider step.
- Transactions and migrations idempotent; deterministic legacy mapping via source ID/context; dry run reports count and conflicts; insert then verify and mark ledger only after successful transaction. Retry safely; preserve all old stores. On quota, corruption or write failure, no false success. Import rejects invalid schema, malformed numeric text, oversized image/content, arbitrary script; DOM via textContent.
- For duplicate exact object prompt “Use existing / save separate view / create distinct experiment note”; no accidental duplicates on repeated migration. Distinguish a pin flag from object identity: unpin hides marker but keeps saved object. Delete only personal object with confirmation and address related views/refs; cannot remove builtin records. Hide builtins per user view preferences without altering references.
- Cross-tab refresh via BroadcastChannel or invalidation on focus/storage + IDB reload; updates in same tab immediate. For mobile Vercel preview use explicit export/import: data origin can't be magically bridged.
- Capture: let Picture offer Save view to Atlas: coordinate identity, optional image, camera and capture quality, optional period *candidate*. Support all compatible spaces, not only degree 2/4/6 and cells. Preserve old PNG exports and metadata. Keep old Album workflow during migration; at cutover Album capture reader queries legacy projection/new Atlas storage without writing two independent records.
- Personal saved parameter defaults pinned on its matching map (clear choice checkbox); fixed-system z0 pins only in correct dynamical chart and system. “Important points” vs “My pins” toggles independent. Builtin landmarks don't disappear by unpinning a personal favorite.

## 5. Fractal Dictionary integration

The real earlier database is `explore/fractal-dictionary/index.html`, not the old `fractal-atlas/` terrain redirect.

Extract its inline `entries` and `sim`/`dyn` metadata into a declarative source imported by Atlas. At the audited revision it includes Koch curve and snowflake boundary, Cantor set and dust, Sierpiński triangle/carpet/tetrahedron, Vicsek cross, Menger sponge, dragon, Hilbert, Barnsley fern, Mandelbrot/cubic Multibrot, Basilica, unit circle, Chebyshev interval, Rabbit, Burning Ship, Tricorn, Newton basins and logistic attractor. Preserve every actual entry (verify count during import), formulas, affine maps or L-system, N/r/b, dimension and dimension scope, invariants, geometry/symmetry, max preview depth and existing source references. Store mathematical construction separately from render hints. Correct classification distinctions:
- Koch curve and snowflake boundary related but not same object; filled snowflake dimension is not boundary dimension.
- Mandelbrot vs Julia parameter vs dynamical plane, preimage rules do not imply a global contractive IFS; dimension claims belong to precise geometric object. The unit circle is not a generic fractal; finite drawing is approximation.
- For matching known dynamical objects (Basilica, Rabbit, Chebyshev, unit circle), reference Atlas system ID plus view/geometry property instead of copying coefficients or coordinates. Use source-based reconciliation; avoid rounding-based merge.
- Construction fractals with no orbit-kernel support can open existing Fractal Dictionary renderer with stable `?object=<id>` (new route adapter). Those supported natively can also open Universal Lab in actual construction mode. Existing geometry settings (e.g. nonstandard ratios) mean variant object parameters, not a change to canonical definition.
- Keep existing Dictionary as specialized geometry/scaling instrument. Change its data source and picker to Atlas, rather than extend its inline list. Link from Atlas; once migration passes, remove redundant public navigation if desired but keep old route. Do not rebuild its renderer.
- `fractal-atlas/terrain.html` and existing terrain integration stay untouched.

## 6. New Atlas app: visual and interaction design

Mobile-first. Existing dark navy interface with mint/cyan accents, familiar buttons, thumbnails from current mathematical renderers/assets. Do not introduce stock artwork, a second navigation design or decorative counters. Text is concise, formulas and coordinates copyable, controls thumb-friendly (at least 44 px). Desktop uses list/detail split; mobile uses single-column list then selected object's page/bottom sheet with Back preserving filter and scroll.

### 6.1 Landing page

```text
← Home                    Mathematical Atlas       [+ Create]
[ Search: name, c, formula, degree, period, tag, ID         ]
[ All | Families | Systems | Functions | Fractals | Constants ]
[ Collection: All ▾ ]   [ Status ▾ ]          [ My objects ]
---------------------------------------------------------------
Recent / Favorites (only if any; compact)
---------------------------------------------------------------
[small preview] Basilica
                z²−1 · c = −1 · period 2
                Exact                              [Open ›]
[small preview] Principal Feigenbaum accumulation
                z²+c · c≈−1.401155189...
                Numerical estimate                 [Open ›]
[small preview] Quadratic universal g*
                critical order 2 · doubling
                Finite model / reference           [Open ›]
...
```

Filters dependent on category: family/degree/period/chart and kind for systems; critical order/repetition/model for functions; construction type/dimension where meaningful for fractals; reference statuses; user vs builtin; optional tags. Show relevant filters only. Sort searchable list stable by name/type; favorite/recent optional. Avoid grids of all 1,446 marks or 77 family cards up front. Virtualize/paginate lists; display preview only when visible; no expensive full fractal renderer in every card. Existing thumbnail can be reused with accurate object metadata and finite-preview label. Numeric coordinate search supports explicit tuple or exact stored identifier, not ambiguous nearest-point selection.

### 6.2 Record detail

Top: name, formula, type, a concise status, origin, copy ID/link. Main: mathematical coordinate form (read-only for builtin); defining coefficients/parameters/construction; optional preview(s); known properties with source/uncertainty; related objects; compatible destinations. Collapse extended evidence and technical fields on mobile but make available. Actions at bottom: Open, Copy coordinates/link, Favorite/Pin toggle (where map supports), Save as new / Edit draft.

For Basilica:
- parameter c=-1, d=2; exact period-two critical orbit;
- actions “Open parameter plane” (selected pin at -1; appropriate camera), “Open Julia”, “Open Polynomial Lab”, “Prepare comparison”;
- show linked combinatorial tree/ray data, classification/reference, related cascade links only if known. Do not show nonexistent relation buttons.
- other view presets: escape, Green, sensitivity etc. A view preset is not a separate mathematical record.

Family detail: formula, allowed parameters/default object, parameter and dynamical subspaces, searchable related objects and "Open family" / "Create object in family". Show supported instruments dynamically. An uninstantiated family has no unique Julia set; open default or request parameters explicitly.

### 6.3 Create/edit flow

1. + Create -> select mathematical type/space (parameter/system, polynomial/function representation, geometry if schema-supported, lattice, constant with unit/convention, dynamical probe).
2. Fill required coordinates from typed space schema. For polynomial, table of a0,a1,... (complex number or paired Re/Im), add/remove term, paste comma/list or JSON; live validated formula preview; explicit coefficient order. No arbitrary executable expression parsing. Degree caps follow actual renderer limits; unsupported higher-degree record may be stored, but disable unsupported viewer with reason.
3. Enter optional name/tags/notes; user-created/unclassified by default. Two clear buttons: **Explore without saving** and **Save to Atlas**. Draft remains temporary until save. If save from viewer infer complete coordinate context from current config; ask only missing fields necessary for valid record. Don't conflate current camera with math.
4. Open appropriate view. Edits in viewer stay local until Save new object; offer “Save view” if only camera/layer changed. Confirm copy/new identity, optional relation “derived from”. Never overwrite builtin.
5. Optional import/export and merge UI located in My objects Settings, not primary workflow. Show data storage scope (this browser), unresolved imports, last successful backup.

### 6.4 Shared Atlas picker

One lightweight picker used in Universal Lab, Polynomial Lab and other instruments, filtered by capabilities and context. Supports named/default/custom, search, last opened, favorites, explicit coordinates, "Browse Atlas →" and create without leaving instrument (modal or inline). Opening compatible view constructs existing full hash; back returns to prior instrument state. The same record shown in independent pickers has same ID/name/coordinates. Keep keyboard/accessible roles, Escape close, no horizontal overflow at 360/390 px. Do not load full Atlas UI just to choose a seed.

## 7. Universal Lab landing redesign — preserve viewer

### 7.1 Design priority

The landing is a launcher, not a database or a manual. Put unstructured exploration first, guided content second. Keep actual canvas/viewer, bottom dock, mobile mini, navigation/pins/axes/layers, recording, scenario operations, capture controls, and renormalization tools working identically. Retain current routes and links. The user should recognize the existing visual style.

```text
Universal Lab                             [Atlas ↗]

[ Explore → ]                      (primary; existing default)
[ Resume last view ]               (when valid saved recall exists)

Browse family
[ Unicritical polynomials    ▾ ]   (Atlas-driven)
[ Parameter plane ] [ Dynamical plane ]
[ Object: default / select saved / custom coordinates ▾ ]
[ Open viewer ]

Featured quick starts (up to 3: Mandelbrot, Julia, Universal functions)
[ Browse all families ▾ ]          (search, grouped, no giant cards)

Expeditions
[ current top 3 from production allocator ]    [All expeditions ▾]

Guided lessons
[ compact expandable list ]

[ Advanced setup ▾ ]              (only for current configuration)
```

Alternative UI: keep existing family cards in a collapsed “Browse all families” list if that is easier to preserve the feel. Do not place all family cards and fractal library and universal functions on the main open sheet at once. One family/space selection pathway, shared picker. Open instantly with current defaults. Avoid adding a second redundant “Start” operation. Keep configuration ID/state hooks where possible.

### 7.2 Triage each existing section

| Current landing section | Proposed destination |
|---|---|
| Research Notes (`#landing-research-notes`) | Remove from Lab launcher; include Topic notes in Research Journal beside daily entries, link original note pages and back to relevant Atlas records. Preserve exact URLs and all note content; adjust backlinks. |
| Explore | Move to top, primary button, same default launch. |
| Families + paired cards | Single compact Atlas-backed family → space → object path; can expose existing previews on demand. Modular Worlds included only as compatible route adapter. |
| Other fractals / General Fractal / Fractal library | Atlas Fractals + construction families filter. Existing native construction view accessible; dictionary-only renderers go to correct independent tool. Remove competing launcher selection. |
| Julia Album / Universal polynomials links | One Atlas entry point, optional contextual link for currently selected family. No top-level duplicate Album or universal-polynomial gallery. Old routes continue as compatibility/archives. |
| The Renormalization Process | Remove special landing section; g* and H are records in Atlas (Universal functions/filter) opening existing correct view. Renormalization action remains in viewer where mathematically supported. Return-time X-ray, renormalization error and reconstruction remain guided expeditions. Do not change step math or return mode. |
| Physics Dynamics | Existing separate route remains. Move standalone experiment links into relevant family/“Related instruments” or directory, not mixed into family database. |
| Expeditions | Keep existing catalog allocator and workflow, top three + expandable list, stable IDs and dates. Sort with existing allocator, no manual renumbering. |
| Tutorials / Guided lessons | Compact collapsible section; maintain all chapter continuity and routes. |
| Advanced setup | Only contextual controls for selected space/current draft & expedition preparation: chart, initial layer, palette, display, iteration/settings. Advanced should not have separate hardcoded family/seed database. Existing settings accessible from viewer. |
| Shortcuts (Wave, Open capture etc.) | Keep accessible in relevant Advanced/Tools/resume flow; don't remove capability. |

Notes are distinct from Atlas data; Journal can link to math records, Atlas evidence can link to notes. Preserve historical note URLs; don't move/delete content physically until redirects/backlinks verified. Existing Journal top nav Album link becomes Atlas, optionally legacy Archive link in secondary navigation.

### 7.3 Implementation seam

Refactor only `index.html` landing markup, `family-landing.js`, `system-picker.js`, `family-ui.js` (descriptor bridge), and setup adapters needed. `engine.js` and `geometry.js` should retain behaviors; migrate curated SEEDS and descriptor metadata through shared readonly bridge. Preserve `launch()` flow: clone(DEFAULTS) / normalized config, existing draft, `applyConfig`, `syncCfg`, `#useCfg`, selected pin/camera, `chooseGeometryExplore`, setup and checkpoint behavior. Don't initialize a second state or renderer. On selecting destination use adapter/validated config, exact raw hash fallback. When entering from deep link, skip unnecessary landing. When viewer returns to setup, maintain current object/draft. Mobile hardware Back and navigation never discard custom drafts silently.

Do not change `#entryChoices` IDs, `data-expedition`, `data-added-at`, campaign events or checkpoint contracts unintentionally. If changing DOM grouping, update catalog browser helper and every applicable test in same commit. Maintain existing `openFamilyLanding` and setup lifecycle semantics or explicit compatible facade. The viewer's three-state flow (launcher, prepare advanced, active viewer) stays. Preserve embed behavior in `screens.html`.

## 8. Integration points and migration checklist

Every item below was found through the current GitHub source audit and/or repository-wide grep; before implementation repeat full grep on latest fetched main, classify additional matches, and attach a report to PR. Documentation and tests may still contain old strings for compatibility; production write/read paths should not.

| Consumer/path (under Lab unless shown) | Current role | Required change |
|---|---|---|
| `geometry.js` | DYNAMICAL_FAMILIES and SPACE_REGISTRY; .album URL; per-family spaces | Discover Atlas descriptors/aliases; retain legacy runtime lookup and allowed-layer logic. No hardcoded Album URLs for new navigation. |
| `family-kernels.js` | FAMILIES, SPACES, defaults, param metadata, executable math, verifyPreset, hashFor, model IDs; .album links | Separate declarative metadata bridge; keep executable math; route album links through Atlas adapter. Do not alter workers/iteration. |
| `engine.js`, `lab.js` | FRACTALS, SEEDS, defaults, seed chips, parseC, readHash/current hash, applyConfig, capture metadata | Seed chips from Atlas; defaults from descriptor/engine; complete coordinate extraction; keep parse/hash and old view contracts. |
| `family-landing.js`, `system-picker.js`, `family-ui.js` | Landing/picker, `AlbumSystems.loadCatalog()`, family filters, custom, direct .album links, universal model gallery | Use shared picker and registry; retain exact launch and model semantics; no Album path dependency. |
| `julia-album-markers.js` | Hardcoded real centers, fetches combinatorial.json, loads ImportantParameters, personal pins, axes/magnets, navigation | Replace curated catalog and personal storage behind marker service `Atlas.landmarksFor`/pin API. Keep drawing, axes, snap tolerances, current pin, cached revision, finite chart transformations, computed-marker overlay. Builtins versus temporary solver results distinct. |
| `overlays.js`, `minimap.js`, `lab.js`, `birth.js` | consume JuliaAlbumMarkers, selected pin, stored identity, snap, capture, hash | Keep marker compatibility facade in place initially; migrate internals to Atlas. Exact stored identity and matched precision; maintain axes, mini-map, links and magnets. |
| `attachment-viewer.js`, `path-viewer.js`, `attachment-client.js`, `cascade-path.js` | generated path/attachment markers, next target, selection | Continue calculators unchanged. setComputed remains ephemeral (cleared appropriately); user can explicitly save a computed landmark with evidence/candidate status. Resolve known path checkpoints by ID where available, not new hardcoded list. |
| `shared/parameters/library.js`, `shared/parameters/important-parameters.js`, generator | per-family landmarks (nonquadratic), exact matching, additive branches, precision | Atlas ownership/readonly compatibility. Preserve synchronous lookups, fixed-context and branch projection; unify quadratic sources behind same Atlas API without injecting them into unrelated family lookups. Preserve formula-derived exceptional markers as computed. |
| `renormalization-panel.js`, `renormalization-adapters.js`, `newton-renormalization.js`, `exponential-ui.js` | reference parameters, follow current accumulation point, alpha/delta, normalization, branch/center selection | Atlas reference resolver supplies existing record shapes and precision. Keep class matching, verified return periods, critical order/anchor and explicit unsupported cases. `window.ImportantParameters` may be compatibility facade. No automatic validity from visual data. |
| `expedition-actions.js`, `return-contour-overlay.js`, `mandelbrot-spatial-tutorial.js`, `corn-valley-ui.js` | dictionary point/scaling terms, paths and research checkpoints | Check each actual reference; use Atlas lookup for stored landmarks/scaling records; leave algorithmic experiment checkpoints intact. Preserve scenario-specific meaning and source evidence. |
| `shared/universality/polynomial-gallery.mjs`, `polynomial-editor.js`, `renormalization-stages.js` | gallery loader, both polynomial editors, reference resolution, preset/blend state, replay | Atlas polynomial resolver with existing dense coefficient shape and scale. Editing clone. Replay embeds actual coefficients, normalization and return args; reproducible without Atlas. Gallery link becomes filtered Atlas. |
| `universal-polynomial.html`, `explore/universality-polynomial-lab/` | model/coeff exploration, links to gallery and class dictionary | Atlas picker, reference resolver, keep existing operations. Separate Polynomial Lab changes described §9. |
| `explore/julia-album/systems.js` | aggregation and named coordinate/link definitions | Compatibility facade over Atlas (legacy refs, hashes and exact existing system representations). Don't carry UI/DOM into Atlas. Legacy `returnSeries` / normalization math remains in math module/facade with tests. |
| `explore/julia-album/album.js`, `families.js`, `universality.js`, `polynomials.mjs`, `combinatorial.js`, `index.html` | original collections/preview/UI | Keep old collection pages operational with compatible projections; mark archive after parity. Add Open in Atlas with matching record/view. New UI isn't derived from this code. |
| `explore/julia-album/selection.js`, `screens.html` | A/B Prepare 1×1/1×2/2×2, view vs system hash keys | Atlas comparison picker shares existing renderer and schemas, not a new multi-screen engine. Keep original selection links, embed, same system twice/different views, raw hash fallback. Back link points to originating Atlas/legacy view. |
| `explore/julia-album/store.js`, `julia-album-capture.js`, Picture pane | Browser captures, restricted degree/cycle cells | Non-destructive migration to Atlas object+view+attachment. Preserve metadata and image. Old Album read compatibility. Save to Atlas across supported spaces. |
| `modular-worlds.js` | independent modular pin storage/chart and lattice parameters | Migrate modular tau/context with validated adapter; modular τ is not Mandelbrot c; preserve projection and magnetic behavior. Lattice Explorer links supported when correct. |
| `explore/fractal-dictionary/index.html` | inline entries; exact constructions and renderer | Extract and validate the full actual list; reuse renderer, add ID selection. No duplicate geometry data. |
| `explore/periodic-universality/atlas.js`, `explore/renormalization-atlas/{index,decoder}.html`, `explore/universality-machine/index.html` | independent reference views, dictionaries and computations | Keep all tools; resolve curated shared data through reference adapter; link class objects and compatible viewer. No algorithm rewrites. |
| `explore/research-journal/index.html`, `research-notes/` | old album link, separate topical notes | Journal is home for notes, existing note links preserved; use Atlas record hyperlinks. |
| `public-apps.js`, `explore.js`, generated `app-catalog.json`, site chrome/navigation | home catalog pins and links | Add new app, pin Atlas in former Album position (pin 1), Journal remains pin 2 and Lab pin 3; preserve dates for existing entries. Legacy Album accessible as archive/compat; Fractal Dictionary remains tool. Confirm explicit product order with Roman at preview review if changed. Regenerate app catalog and update tests. |

### 8.1 Pin correctness and mathematical identity

Current source comments explicitly: Mandelbrot uses album quadratic dictionary; other planes use shared param library. A bug to prevent is assuming all markers were previously sourced uniformly.

- Parameter map context := family ID + independent fixed parameters + varied parameter + chart + relevant model. E.g. multicritical polynomial slice holding other coefficients fixed, McMullen (n,m), cubic parameter, sine λ, additive exponential branch, modular τ.
- Dynamical plane context := full system identity + coordinate chart + return map normalization if present. Attracting cycle/critical points from calculator are dynamic markers, not Atlas records by default. Store user z0 against exact context. Computed orbit overlays and auto-generated intersection points are ephemeral.
- Native axis snap and nearby marker snap are distinct from identifying a stored exact coordinate. Snap behavior maintained, but identity matching uses exact stored coordinate data per current ImportantParameters logic. Never call approximate marker a certified point because snapped.
- On selecting a builtin landmark show mathematical status, copy precision, open associated Julia/system. On adding new personal pin, one save transaction upserts object identity and pin relation; same record appears in Atlas and correct map. Unpin not delete. Map only shows compatible objects, not 1,446 all at once. Any selected point may be saved as user unclassified, not verified.
- Parameter projection (e.g. c=logλ+2πik), return normalization and modular chart are adapters. Transform stored value on display; don't overwrite it. Preserve exact existing canonical ID and branch.
- Retain fast path on pan/zoom and no synchronous IDB/large array filtering inside rendering loop. Register cache revision and test updated pin appearing without manual reload in same tab and after reload.

### 8.2 Full repo audit commands (run on actual branch, save output)

```bash
git grep -nEi 'julia-album|JuliaAlbum|AlbumSystems|polynomial-gallery|family-presets\.json|combinatorial\.json|period8\.json|records\.json'
git grep -nE 'ImportantParameters|IMPORTANT_PARAMETERS|DYNAMICAL_FAMILIES|SPACE_REGISTRY|FamilyKernels\.FAMILIES|\bSEEDS\b|BASILICA_ACCUMULATION|FeigenbaumDirections\.center'
git grep -nE 'classes\.json|fixed-points\.json|cascade-estimates\.json|ExponentialMath\.catalog|NewtonReturns\.cascades|Fractal Dictionary'
git grep -nE 'localStorage|indexedDB|pinKey|storageKey|labHash|SYSTEM_KEYS|\breadHash\b|\bcurrentLinkHash\b'
git grep -nE 'entryChoices|preferredIndex|displayIndex|expedition-more|Recall / Scenarios' -- '*test.cjs' '*.test.js'
git grep -nEi 'Julia Album|Fractal Dictionary|Renormalization Process|Fractal library|familyLanding|gFractal|systemPicker|landing-research-notes' -- '*test.cjs' '*.test.js' '*.py' '*.yml'
```

Classify each as canonical data, downstream reader, legacy compatibility, executable mathematical function, test/fixture, documentation, or unrelated UI. Do not mass replace strings, numeric constants, or fixture expectations. Inspect any code that serializes current config, even if not named Album. New Atlas must not depend on the deprecated app to load data after cutover.

## 9. Polynomial Lab (second instrument, later milestone)

Extend the existing `explore/universality-polynomial-lab/` into **Polynomial Lab**, rather than create a third polynomial database or change Atlas into a graphing app. Reuse existing `shared/universality/polynomial-system.js`, gallery resolver and native general-polynomial family/worker. Keep the old route. Atlas picker at top filters finite polynomials and compatible model sources; custom real/complex coefficients; builtin reference resolution follows exact current models and preserves series truncation and q scaling. Existing loaded class references stay valid.

One active expression and synchronized views:
1. Function: real-axis graph (Re, Im, |P| for complex); precise formula and editable dense coeff vector.
2. Complex geometry: Re(active expression)=0 turquoise and Im(...)=0 orange; true roots marked by solver/residual check where supported. Existing sampled sign-crossing contours remain clearly sampled; avoid claiming intersections prove roots. Domain coloring/magnitude optional; actual current sector vs disk and valid radius constraints.
3. Dynamics: iterate active map in existing native Universal Lab or embedded compatible renderer, not a new implementation. Escape time, Green potential (only when valid), sensitivity and other compatible layers. Finite iteration not proof of boundedness. When expression is constant, linear without valid escape semantics, meromorphic/model outside domain, derivative or residual not compatible with supported engine, explain disabled/inconclusive rather than fake a fractal. Polynomial derivative can be iterated when mathematically defined and renderer valid; label that it is a different map.

Coefficient actions: reveal terms, perturb, edit/add/remove, reset to saved, compare. Existing Polynomial/Derivative/Compose twice/Renormalization/Renormalization residual/Difference actions stay; exact composed polynomial vs truncation explicitly labeled; renormalization uses proper normalization and return rule (not assumed doubling), if supported. All panes evaluate same active expression; when action view differs by necessity label exactly which function. On mobile switch Function/Geometry/Dynamics, optional stacked view; desktop synchronized 2–3 panels, shared coordinate probe and independent view camera as appropriate. Save new Atlas polynomial, save view, open in Universal Lab. Re-explore H and g* as separate objects (H eigenfunction, g* fixed-point function); no implied relation to alpha/delta unless evidence.

Ship after Atlas/core viewer integration parity; not required to block safe early preview of new Atlas.

## 10. Delivery milestones (implementation order and acceptance)

### M0 — Baseline and report
- branch/tag/export plan §1; inventory actual latest sources, status and tests, mobile baseline screenshots and sample exact Lab links; document source record counts, conflicts and old public routes.
- No change to viewer. Add design document to branch, note assumptions and estimate review checkpoints.

### M1 — Atlas core read-only (no UI changes)
- Schema, sources manifest, conversion, IDs/alias map, identity, provenance, capability adapters, test fixtures and migration report; full source-field parity. Expose compatibility read interfaces.
- Families can be listed without loading UI or worker. Builtin coordinate records match legacy exact doubles/text. All current aliases resolve; collisions reported and explicit.
- Acceptance: counts per source, source checks, round-trip links, known marker set parity; repo snapshot shows no behavioral change.

### M2 — New standalone Atlas UI
- Implement browse/search/filter/details/family/related objects, geometry data, compatible navigation, draft create and local save. Add homepage new app, old Album still present while preview. Mobile layout and accessibility. User can create c and custom polynomial and open existing Universal Lab, even without full Polynomial Lab redesign.
- Acceptance: search Basilica, open matching c=-1 Julia and parameter pin; find g*/H and open correct model; browse Fractal Dictionary records and open existing renderer; create polynomial [−1,0,1,0.1] and open same coefficients in General Polynomial.
- Demo to Roman on preview, before invasive migration.

### M3 — Viewer integration + landing cleanup
- Replace live discovery and all named-coordinate reads with Atlas-backed adapters; marker/picker, family schema, current links, renormalization selection. Implement clean landing. Fold duplicate entry categories; move Notes directory links to Research Journal. Keep deep links/canvas unchanged. Old Album compatibility facade.
- Acceptance: old links through every type (parameter, Julia, Newton, exponential, modular, geometry, general polynomial, UFP, renorm) and custom input; axes/magnets and computed overlays; launch/return/prepare; mobile default first action; no duplicate family selector. Before/after numerical/render configuration parity tests.

### M4 — Personal storage & compatibility cutover
- non-destructive dry-run/import and export, pin/view/object save/restore across tabs, Capture integration, old views/Prepare A/B, legacy Album read compatibility. Test origin scope and duplicate detection; no write to old storage for new app after cutover unless explicit compatibility export. Do not delete old data.
- Acceptance: new point saved in Atlas appears on matching parameter plane; viewer pin appears in Atlas; unpin doesn't delete object; modified polynomial saves separately; preview imports production export; reload. Simulate blocked IDB and quota, corrupt legacy record, schema migration. Capture image Blob and prior links preserved.

### M5 — Polynomial Lab and remaining consumer cleanup
- Existing polynomial lab synchronized views, filtered picker, shared reference resolver, all caller paths updated and no new duplicate coordinate list; other specialist viewers integrated where appropriate. Document extension API to future labs. Integrate Fractal Dictionary read path.
- Acceptance: compare known polynomials and complex coefficient outputs at same probes, saved Atlas object opens both instruments; no numerical drift vs legacy except intended view differences.

### M6 — Release audit
- Search §8.2 again; categorize every remaining legacy reference, remove accidental caller dependencies, retain justified compatibility/test links. Read-only generated parity assets and old endpoints remain.
- Audit navigation and visible layout on mobile and desktop. Check all baseline data counts/status/references and exact links, storage upgrade and backward safety. Run CI exact SHA. Obtain Roman's approval for production cutover; preserve recovery option.

## 11. Detailed acceptance and testing matrix

### Mathematical parity (unit/integration)
- Each source record imported (including 53, 120, 4, 77, 34, 1,446, class/model references at audited revision; update counts from actual main). Every legacy ID -> exact new canonical ID or explicit conflict, all original source fields retained. Numeric value and high-precision decimal strings preserved. Report dedup separately from counts.
- Basilica c=-1, Rabbit existing precise root, Airplane and principal Feigenbaum; compare exact current coordinate text, periods and source classifications. Match Mandelbrot/Julia same object and independent view. No accidentally merge c=-1 degree 2 vs degree 4.
- Nonquadratic context filtering: sine positive/negative record distinctions; McMullen n/m filtering; multibrot degree filtering; additive exponential branches and canonical λ; Newton and Moonshine distinct targets vs dynamical probes; modular lattice τ and chart; general complex-coefficient slice. No fabricated accumulation point for a family without one.
- Verify existing critical-order/base/repetition inference and `alpha`, `delta` selection, return map scale and anchor exact same given legacy config. Preserve doubling, tripling, existing Fibonacci/other return profiles where supported. Check unsupported paths reject as before.
- Polynomial equality, coefficient ordering/complex, reference g*/H source resolution and normalization, domain/precision, perturb clone; compare sample engine evaluations and numerical results. No silent degree change or reference model duplication.
- All legacy links with `albumPeriod`, historical hashes and selected pin `pc`, embedded screens and A/B replay; old config metadata graphs; old capture PNG+view artifacts. Compare decoded config/camera and point vs previous.
- Test conversion roundtrips of Atlas object → runtime config/hash → object identity, viewport parameters not part of identity. Links created with ID should carry existing complete raw reproducible config/hash fallback for arbitrary user data and work when Atlas unavailable.

### Personal data
- Legacy IDB captures including image bytes/hash, exact coords and candidate status. Every pin key (including context/return suffix) reconstruct correctly or flagged unresolved; repeated migration no duplicates; old data intact. Import/export roundtrip, validation/sandboxed JSON, quota/denied/partial transaction, schema upgrades and duplicate identity. Cross-tab updates / no stale pin after reload. User cannot alter builtin. Draft preview not persisted until Save. Same coordinates in different spaces not merged.

### Browser/navigation and UI
- Separate fresh mobile tests at 360–390 px and desktop. Atlas search/create/filter/detail/back, picker matching, copy coordinate, bookmark and map navigation. Viewer opens without waiting on full dataset/thumbnails. Default/custom launch works when Atlas fetch fails visibly.
- Core smoke: no unexpected page errors, viewer pan/pinch, mini collapse, snapping, important points toggles, pin, info -> Julia, layer selection, return-mode support/refusal, picture capture, default launch, back to landing.
- Family list metadata from registry; no duplicate “Fractal library” visible; old direct links decode; no dead controls or removed tutorial/expedition, route fallback correct. Compare screens 1×1, 1×2, 2×2 and same object two distinct views.
- Existing sampling/renderer baselines (use numerical/decoded state and stable screenshot tests where already established, not exact pixel parity across devices). Same iteration budgets, no re-render or catalog load on every pointer movement.
- Journal notes links and correct source/return navigation.
- Fractal Dictionary exact source metadata/schema and same renderer previews/dimension semantics; old route remains. New Atlas no expensive previews for 1,446 records.
- Full regression with current CI route. No change to test cadence/scheduling without owner instruction.

### Test files and CI routing
Read real current workflow, not remembered schedule. Current audited `.github/workflows/birth-controls-regression.yml` has PR-scoped checks and full dispatch. Ensure new `shared/atlas/**`, `explore/mathematical-atlas/**`, `explore/fractal-dictionary/**` and polynomial integration paths trigger relevant checks. Update `scripts/pr-regression-scope.py`, its tests and `scripts/regression-scope.py` as necessary. New shared registry changes must hit relevant marker/family/renorm/polynomial/album regression, not only syntax. Keep PR bounded per AGENTS.md; targeted full tests on affected paths/manual full dispatch. Never weaken assertions/remove coverage to pass.

Inspect (not exhaustive): `controls.browser.test.cjs`, `core-smoke.browser.test.cjs`, `families.browser.test.cjs`, `important-parameters.browser.test.cjs`, `exponential-screens.browser.test.cjs`, `exponential-parameter.browser.test.cjs`, `attachment-finder.browser.test.cjs`, `pin-orbit.browser.test.cjs`, `renormalization-stages.browser.test.cjs`, `renormalization-modes.browser.test.cjs`, `renormalization-families.browser.test.cjs`, `return-map.browser.test.cjs`, `universality-view.browser.test.cjs`, `universal-fixed-points.browser.test.cjs`, relevant expedition/tutorial suites, `explore/julia-album/album.browser.test.cjs`, family/geometry/kernels/return-map/renormalization/unit tests, `shared/parameters/parameters.test.cjs`, `shared/universality/{universality,return-field,polynomial-system,attachment-finder}.test.cjs`, Album systems/combinatorics/store tests. New Atlas schema/migrations/API/facade/browser tests. Use actual suite names from repo. Keep `openExpedition(page,selector)` helper and production-ranked smoke requirements from AGENTS.md. No fixed ordinal assertions outside catalog contract.

App catalog registration: add new record in `public-apps.js` with actual ISO added timestamp including zone, unique stable path. Existing entries keep original timestamps. Replace Album pin only after new Atlas passes preview and migration; leave legacy album app reachable, secondary unpinned or archive as agreed. Regenerate with:
```bash
python3 scripts/generate-app-catalog.py
python3 scripts/test-public-apps.py
node --test scripts/app-order.test.cjs
python3 scripts/pr-regression-scope.test.py
```

Review exact diff, run full affected commands from workflow on current branch, document timings/test results/known blockers. Require green checks on final commit before merge.

## 12. Definition of done and review requests

1. New Atlas application—not a copy of Julia Album—with actual browsable objects, typed custom creation, save, compatible navigation.
2. Unified read path for families and object coordinates. Each authoritative mathematical value is owned once; generated compatibility projections are explicitly generated. No active Lab launcher or map marker fetches the Album app as a database.
3. Existing Universal Lab viewer and old links preserved. Launcher clear, note content accessible in Journal, no duplicate library navigators, renormalization appropriately an operation. No removed family, mathematical model, expedition, tutorial or viewer feature.
4. All legacy source data and personal objects importable without destructive migration. Landmark status, precision, coordinates and image/view metadata retained. Atlas pin visible across compatible components and user can create objects without saving.
5. Legacy Julia Album can remain a read-only archive after successful migration (including existing browse/Prepare links); no requirement to remove it physically, no duplicate active writer. Fractal Dictionary becomes a specialized tool using shared records.
6. Preview demonstrates at least: Basilica → Mandelbrot → Julia → Polynomial Lab; sine accumulation → Julia + renormalization; geometry object → appropriate construction viewer; new custom polynomial → save → reopen; personal parameter pin in Atlas and correct map; compare two views in screens; research notes accessible from Journal. Include mobile screen captures and test evidence.
7. Provide Roman a migration report, unresolved/ambiguous mappings, any chosen deviation, exact preview link and full rollback plan. Do not merge without approval.

## 13. Source references from audit

Revision-pinned paths (all relative to [GitHub revision](https://github.com/AutumnColors/Web-game/tree/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0)):
- [Lab landing/viewer HTML](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/birth-of-structure-lab/index.html), [family landing](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/birth-of-structure-lab/family-landing.js), [system picker](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/birth-of-structure-lab/system-picker.js).
- [Album README and dictionaries](https://github.com/AutumnColors/Web-game/tree/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/julia-album), [systems.js](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/julia-album/systems.js), [marker implementation](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/birth-of-structure-lab/julia-album-markers.js).
- [Parameter library](https://github.com/AutumnColors/Web-game/tree/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/shared/parameters), [universality reference stores](https://github.com/AutumnColors/Web-game/tree/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/shared/universality), [Fractal Dictionary](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/fractal-dictionary/index.html).
- [Family integration instructions](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/explore/birth-of-structure-lab/ADDING-FAMILIES.md), [AGENTS.md](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/AGENTS.md), [PR/regression workflow](https://github.com/AutumnColors/Web-game/blob/3d3202bee458ffaa54460e8fe9fd90b56b3b35e0/.github/workflows/birth-controls-regression.yml).

**Claude: start with Milestone M0 and M1, then implement M2 as a separate preview. This document authorizes work on the refactor branch when Roman gives the file to you, not a production merge. Show the migration report and Atlas/launcher preview before cutover. If mathematical definitions, source mappings or storage conflicts are ambiguous, preserve the source and flag them rather than guessing.**

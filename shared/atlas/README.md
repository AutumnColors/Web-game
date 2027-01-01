# shared/atlas — the mathematical objects of this site

One catalogue of families, systems, functions, fractals and universality data. The [Atlas app](../../explore/mathematical-atlas/README.md) shows it; the Universal Lab, the Fractal Dictionary and the old Julia Album read it. Design and decisions: [ARCHITECTURE.md](ARCHITECTURE.md).

## Who owns what

| Data | Edit here | Then |
| --- | --- | --- |
| Quadratic centres, period 8, accumulation points, presets, polynomials, fractals | `sources/*.json` (`combinatorial.json` comes from `explore/julia-album/generate-combinatorial.cjs`) | `node shared/atlas/tools/build-catalog.cjs` |
| Parameter landmarks | `shared/parameters/tools/generate.py` | the same |
| Universality classes, fixed points, cascades | `shared/universality/*.json` | the same |
| Families: name, group, order, coordinates | `spaces.js` | `node --test shared/atlas/atlas.test.cjs` |
| Formulas, evaluation, layers, defaults | the engines (`family-kernels.js`, …), never here | |

Generated, never edited: `data/catalog.json`, `data/picker.json`, `data/report.json`, and `combinatorial`, `period8`, `records`, `family-presets`, `polynomial-gallery` `.json` in `explore/julia-album/`. CI fails when they are stale.

## Rules

- An object is a space plus **all** its defining coordinates. Names, cameras and layers are not identity.
- Two records are one object only when every stored coordinate is equal. Never merge by closeness; `data/report.json` lists near misses, merges and rejected values.
- Every old identifier stays an alias: `comb:`, `p8:`, `acc:`, `special:`, `fk:`, `exp:`, `bridge:`, `param:`, `poly:`, `dict:`, `ufp:`, `model:`, `mandelbrot-point:`.
- Status says how a value is known: exact, solved numerically, numerical estimate, finite approximation, unclassified. A user's object is always unclassified.
- Computed points of parameter planes are marked `minor`: found by search and shown on request.

- Polynomial coefficients are edited only in the Atlas builder (`#new=1&space=general&coeff=…`). The Lab shows a polynomial, varies one coefficient as the plane of its coefficient plane, and links back with `AtlasLinks.editURL`.

## Files

- `atlas.js` — identity, planes, number parsing, search, relations. `Atlas.ready()` loads the catalogue.
- `links.js` — object → instrument links, and Lab configuration → object (`fromConfig`, `planeKey`). A test sends every link of every object there and back.
- `store.js` — personal objects, views, pictures, pins and favorites in IndexedDB `mathematical-atlas-v1`, in this browser only.

All are classic scripts that also load in Node, because the Lab needs them synchronously. Load order: `family-kernels.js`, `exponential-math.js`, `spaces.js`, `atlas.js`, `links.js`, `store.js`.

Two things still sit in the archived Album folder and are only code and pictures, not data: `explore/julia-album/systems.js` (old references and compare links) and the stored thumbnails.

Native family editor fields and the primary varied coordinate are projected from the typed kernel registry by `spaces.js`. Only presentation metadata is declared in the Atlas family list. Kernel field metadata can explicitly override Atlas labels, defaults, conditional fields or storage representation. Runtime numerical validation remains distinct from exact saved coordinate identity; the Atlas can preserve a record even when an instrument refuses to launch it.

## Personal records (schemaVersion 1)

- object `{id:'user:…', kind:'system'|'polynomial'|'point', space, coords, title, notes?, tags?, text?, active?, z?, pins?, from?, created, updated}`. `text` keeps the digits as typed. Coordinates of a saved object never change; a changed copy is a new object.
- pin `{plane, re, im}` inside its object. `plane` names the family and the fixed coordinates, so a pin shows only where it belongs. Unpinning keeps the object.
- view `{id:'view:…', object, title, hash, layer?, image, created}`; `hash` is a complete Lab link. A registered research direction is encoded by `rsv` (version, view id, last nonzero coefficient); the actual coefficient remains in the mathematical hash, and remembered slider state never enters object identity.

Pins of the previous version (`universal-lab-*-pins*` in localStorage) are neither read nor deleted. Modular Worlds still keeps its own τ pins.

### Replay and exact input

- `Atlas.ready().then(a => a.picker())` returns the generated named-system projection, with a canonical `objectId` for each old named choice and its instrument representations. The Lab no longer loads or rebuilds the legacy Album catalog. The generator preserves the Album's compatibility choices; neither JSON projection is edited by hand.
- Exact input decimals and fractions are validated against their numerical projection, reduced to a rational identity, and copied literally. Most viewers still use binary64; native Julia links retain terminating decimals for the adaptive-precision engine. Nonterminating fractions are approximated in viewer links, not in saved identity.
- Point objects save chart and normalized-return coordinates (period, anchor and scale); the point is in that plane, not necessarily the native z-plane. Coefficient slices retain their selected index even when that coefficient is zero. Exponential polynomial maps save both λ and a.
- Old V1 records are normalized in memory. Context can be inferred from a unique existing point pin; ambiguous records are preserved for export/deletion but are not replayed as a different map.

### McMullen maps: two parameter planes

- The map is zⁿ + λ/zᵐ + c. `c` is stored only when it is not exactly 0, so records and identities without it are unchanged.
- `active: 'c'` on a McMullen object means it was chosen in the c-plane (λ fixed). It matters only when c = 0; it is not part of the identity.
- Pin planes name the varied coordinate and every fixed one: `mcmullen|vary=lambda|n=3|m=2` and `mcmullen|vary=c|n=3|m=2|lambda=0.1,0`.
- Until 30 December 2026 the c-plane was saved as λ and both planes used `mcmullen|n=…|m=…`. Old pins last saved before the c-plane existed (`MCMULLEN_C_SLICE`) are read as λ-plane pins. Later ones are ambiguous: they keep their key, show in neither plane, and the Atlas page says so. `Atlas.historyIssue` also reports a record whose own saved view shows a different map. No record is corrected automatically.

### Finite groups

`sources/groups.js` is the source of the supported group IDs, descriptive
metadata and exact sporadic orders (also consumed by the simple-groups table).
The generated catalogue uses `kind: group`, `category: groups`; these are
not dynamical spaces and have no fractal coordinates. Group links open the
normal Universal Lab route with `#group=<id>` (optional `gn=<n>` for cyclic/
dihedral groups), not a setup sheet. The group adapter reuses the Lab canvas,
camera transforms, pan/zoom/rotation, link writing and shared legend.

`group-math.js` constructs the finite multiplication/action models for Cn,
Dn, V4, Q8, A4, S4 and A5; the spatial groups are genuine rotations of the
tetrahedron, octahedron and icosahedron. Cayley graph layouts and order rings
are display conventions; character coordinates are numerical evaluations of
ordinary irreducible characters. Larger catalogue groups use the existing
GAP/ATLAS character-table files, with exact element-order counts inferred
from conjugacy class sizes. No element enumeration is attempted for them.

### Arithmetic dynamics

`sources/arithmetic-dynamics.json` records objects without a fractal parameter plane.
The Adding Machine opens directly inside the Atlas. Its exact integer-time
projections are shared across nested clocks, digits, address tree and a
constructed Cantor embedding. The base-2 quadratic view samples the critical
orbit using the existing Atlas Feigenbaum landmark; it is a finite illustration,
not an inferred conjugacy or a new Lab instrument.

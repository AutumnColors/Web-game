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

Generated, never edited: `data/catalog.json`, `data/report.json`, and `combinatorial`, `period8`, `records`, `family-presets`, `polynomial-gallery` `.json` in `explore/julia-album/`. CI fails when they are stale.

## Rules

- An object is a space plus **all** its defining coordinates. Names, cameras and layers are not identity.
- Two records are one object only when every stored coordinate is equal. Never merge by closeness; `data/report.json` lists near misses, merges and rejected values.
- Every old identifier stays an alias: `comb:`, `p8:`, `acc:`, `special:`, `fk:`, `exp:`, `bridge:`, `param:`, `poly:`, `dict:`, `ufp:`, `model:`, `mandelbrot-point:`.
- Status says how a value is known: exact, solved numerically, numerical estimate, finite approximation, unclassified. A user's object is always unclassified.
- Computed points of parameter planes are marked `minor`: found by search and shown on request.

## Files

- `atlas.js` — identity, planes, number parsing, search, relations. `Atlas.ready()` loads the catalogue.
- `links.js` — object → instrument links, and Lab configuration → object (`fromConfig`, `planeKey`). A test sends every link of every object there and back.
- `store.js` — personal objects, views, pictures, pins and favorites in IndexedDB `mathematical-atlas-v1`, in this browser only.

All are classic scripts that also load in Node, because the Lab needs them synchronously. Load order: `family-kernels.js`, `exponential-math.js`, `spaces.js`, `atlas.js`, `links.js`, `store.js`.

Two things still sit in the archived Album folder and are only code and pictures, not data: `explore/julia-album/systems.js` (old references and compare links) and the stored thumbnails.

## Personal records (schemaVersion 1)

- object `{id:'user:…', kind:'system'|'polynomial'|'point', space, coords, title, notes?, tags?, text?, active?, z?, pins?, from?, created, updated}`. `text` keeps the digits as typed. Coordinates of a saved object never change; a changed copy is a new object.
- pin `{plane, re, im}` inside its object. `plane` names the family and the fixed coordinates, so a pin shows only where it belongs. Unpinning keeps the object.
- view `{id:'view:…', object, title, hash, layer?, image, created}`; `hash` is a complete Lab link.

Pins of the previous version (`universal-lab-*-pins*` in localStorage) are neither read nor deleted. Modular Worlds still keeps its own τ pins.

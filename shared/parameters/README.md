# Important parameters

One list of known parameters for every dynamical family except z² + c. The parameter-plane markers and magnets, "Go to accumulation point", the Renormalization panel, the Newton and Moonshine return studies and the Julia Album all read it. z² + c keeps its existing sources, `../universality/classes.json` and `shared/atlas/sources/combinatorial.json`.

| File | Role |
| --- | --- |
| `important-parameters.js` | The records. Generated; do not edit. |
| `library.js` | Lookup: which records belong to the configuration on screen. No mathematics, no DOM. |
| `tools/generate.py` | Computes the records with 50 digits (`python3 generate.py`, needs mpmath and numpy, about 2 minutes). |
| `tools/newton-moonshine.json` | Records published in the Lab earlier, kept digit for digit. |
| `parameters.test.cjs` | Checks every record again with the Lab's own kernels. |

## Record

- `family`, `fixed`: the family and the values of its other parameters. A record is shown only at exactly these values. `multibrot` is zᵈ + c, `exponential` is λeᶻ in λ (the additive plane is converted by `library.js`).
- `value`: the double the Lab uses. `decimal`: more digits, when computed.
- `kind`: `accumulation`, `superstable`, `bifurcation`, `misiurewicz` or `landmark`; `name`.
- Accumulation points: `base` p and `repetition` m (N = p·mⁿ), `center` (the critical point, named as in `renormalization-adapters.js`), `criticalOrder`, `universality` (an id in `classes.json`; absent when there is no stored class), `ratio` (last spacing ratio), `levels`, `uncertainty`.
- Others: `period`, `center`, and for bifurcations `multiplier` and `point` on the cycle.
- `set`: other parameters to select when the point is opened (Moonshine start and chart).
- `counterpart`: the symmetry that produced the record from another one.
- `status`: `exact` (a formula), `verified` (a solved equation, shorter periods excluded) or `verified numerical estimate` (the limit of a computed cascade). `source` says how.

## What a match means

A record is identified by equality with its stored double, never by closeness. That says which record is on screen, not that the parameter is mathematically exact: an accumulation point is a numerical estimate with the stated `uncertainty` (at best the rounding of the double), a `verified` record is a numerical solution, and only `exact` records come from a formula, still rounded when stored. `precision(record)` in `library.js` gives the wording used in the interface.

The stored McMullen records are for the unshifted λ-plane only. The translated c-slice has no verified records; its axes and personal pins remain available, but λ landmarks and λ renormalization presets are not offered there (including at c = 0).

In the additive exponential plane one λ appears at c = log λ + 2πik, k = −1, 0, 1. Each counterpart has its own id (`…-log-minus-1`, `…-log`, `…-log-plus-1`) and `canonical` names the stored record.

## What counts as an accumulation point

The limit of a computed sequence of superstable parameters whose spacing ratio has settled at the known constant. Nothing is listed because it looks right or because a formula suggests it. The test then requires that the critical orbit at the stored parameter confirms the class by itself.

Symmetric copies follow the exact conjugacy. For λ sin z, f₋λ = −f_λ: the copy at −λ has an even base period, 1 → 2 and 3 → 6, and a period-tripling limit has no such copy. The cubic family behaves the same way under a → −a.

Families without a record of this kind (tangent, exponential, composition, Hénon, Ikeda, Feigenbaum Newton; McMullen with m = 1; rational maps with b ≠ 0.1; elliptic lattices other than the square one of scale 2) show axes, magnets and their other landmarks only.

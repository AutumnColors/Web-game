# Julia Album

18 cells: unicritical polynomial degree 2, 4, 6 × repeated renormalization cycle length 2–7. Cells are collections, not claims of uniqueness. The checked-in data is in `records.json`, and images in `images/`. No unknown accumulation coordinates are invented.

Initial records are copied from the existing `shared/universality/classes.json` dictionary (three real period-doubling estimates and the upper complex period-tripling estimate). PNGs are finite escape-time pictures of z^d+c at those coordinates, 480×480, width 3.5, 800 iterations, radius 4. Non-escaping pixels are finite-iteration estimates, not proofs of membership.

Use the Universal Lab's existing Picture action, select a cycle length, and Save to Julia Album. The clean captured PNG and captured parameter/camera metadata are saved in same-origin IndexedDB. Multiple captures can coexist in a cell, and they are labeled as user-selected candidates, not verified accumulation points. The album links use the Lab's existing hash format. The JSON export/import transfers personal captures across devices; it is not a shared online write API and does not modify the checked-in dictionary.

Tests: `node --test explore/julia-album/album.test.cjs`

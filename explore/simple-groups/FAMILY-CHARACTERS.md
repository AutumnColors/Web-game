# Character-table source dictionary
The family source manifest enumerates 16 Lie types, six ascending admissible field sizes at the first rank of the existing periodic table, with exact group orders. The source identifiers marked indexConfirmed were checked against the public CTblLib index; other names are candidates, not confirmed tables. This is independent of the current UI and does not change the public-app registry.

Run from the repository root with GAP and CTblLib installed:
```sh
python3 tools/export-family-characters.py --family 2A --step 1
python3 tools/export-family-characters.py --family G2 --step 1
python3 tools/export-family-characters.py --family 2B2 --step 1
```
The exporter attempts named ordinary tables, then supported generic tables (PSL2, Suzuki, SU3 with central quotient for PSU3). It requires the expected group order, verifies square table shape, sum of squared degrees and row norms, and deduplicates values with GAP's exact cyclotomic arithmetic. Output contains exact sparse root-of-unity coefficients, a symbolic label (quadratic radicals when applicable), numerical coordinates and cell counts. Results are stored in family-spectra/; a missing or oversized table is explicitly marked, not treated as an empty spectrum. The default cap is 250 classes and a per-member timeout; generic specialization above q=128 is not attempted. No browser integration or imported GAP cache is claimed by this commit.

The ordinary character spectra of finite crystallographic point groups are a separate extension; the Bilbao POINT tables and GAP CrystCat are linked in the manifest. Infinite space groups require translation/momentum parameters and are not finite character-table objects.

## Explicit tables in the viewer
`chartables/` holds every explicit ordinary table the periodic table can show: the 26 sporadics and the Tits group (including B and M), A5–A12, and each displayed Lie-type member (first 8 field sizes per tile) whose table is in CTblLib, under its ATLAS name, with matching group order and at most 500 classes. Regenerate from the repository root:
```sh
python3 -I tools/chartable_convert.py <ctbllib>/data explore/simple-groups/chartables   # sporadics, A5, A6
python3 -I tools/chartable_members.py <ctbllib>/data explore/simple-groups/chartables   # A7–A12 and Lie members; prints CT_LIE / CT_LIE_K for index.html
```
The CTblLib data directory is in the PyPI wheel `passagemath-gap-pkg-ctbllib-data` (no GAP needed). Four members have library tables over the cap and are not drawn: O8+(7) (976 classes), O12+(3) (864), O12−(3) (1326), U6(4) (1580). The other displayed members have no explicit table in the library.

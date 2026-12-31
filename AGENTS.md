# Contributor instructions

## Research experiments and expeditions — data-only by default (mandatory)

When Roman asks to try, visualize, compare, probe, explore, or create an experiment, tutorial, or **expedition** for a mathematical idea, treat it as a quick research experiment. The word "expedition" alone is not authorization to extend the native expedition player.

- Start by reading [the Experiments authoring contract](explore/birth-of-structure-lab/experiments/AGENTS.md) and its `catalog.json`. Use existing viewer hashes, engines, layers, controls, and checkpoint coordinates.
- The entire experiment PR must change exactly one file: `explore/birth-of-structure-lab/experiments/catalog.json`. Append one experiment definition. Do not change mathematical/rendering engines, native viewer code, expedition execution or scenario frameworks (including `birth.js`, `native-recall.js`, and `scenario-engine.js`), shared tools, navigation, Atlas, tests, CI, or the Experiments runner. Do not add a separate app or launcher card.
- If a needed operation is not supported, publish the supported part and describe the missing capability in the experiment's `missing` field. Do not implement the capability as part of the experiment, even if it seems trivial. Ask Roman for explicit approval of a separate infrastructure task when necessary.
- Validate using the existing experiment format test and check the native viewer links in a browser if available. Before committing, inspect the changed-file list: if anything other than the catalog changed, stop and remove those experiment-unrelated changes from your own patch. Return the experiment's direct link and PR status; report any verification limitation.
- Only a separate, explicit request to modify a named feature, engine, native expedition framework, or other infrastructure changes this default. Native expedition implementation rules below apply only to such expressly authorized work, not to routine research experiments.

## UI changes and regression tests — mandatory preflight

Treat UI implementation and its regression tests as one change. Do not wait for CI to reveal predictable stale assertions.

- Before changing UI, identify affected browser/smoke and unit tests. Inspect the relevant CI workflow and regression scope.
- Whenever adding, removing, renaming, reordering or regrouping categories, families, links, tabs, layers, controls or presets, search tests for affected labels, selectors, IDs, counts, ordering, routes and fixtures. Review related apps and shared navigation as well.
- Update affected tests in the same commit as the intentional UI change. Preserve existing coverage and add checks for the new behavior. Do not weaken assertions, skip tests, or change unrelated expectations merely to make CI green.
- Prefer stable IDs or accessible role/name locators over positional selectors and ambiguous broad selectors. Assert exact counts/order when these are intentional product contracts. For family membership, keep the explicit ordered launcher assertion in controls.browser.test.cjs; other launcher tests must verify exact set membership against the Atlas registry (including duplicate detection), not duplicate a literal family count. PR #348 also failed the Atlas launcher test because the count 19 was not updated to 20; check both the Atlas and Lab browser suites when adding a family.
- Before pushing, review the complete diff and run relevant unit tests and browser smoke suites, including mobile navigation where applicable. Follow the workflow commands and ensure regression scope includes the changed behavior. If local execution is unavailable, disclose this and use CI as verification; never claim unrun tests passed.
- After pushing, verify required checks on the exact final commit before merging. Pending or skipped required checks are not evidence of a pass.

For Universal Lab family integration, additionally follow [ADDING-FAMILIES.md](explore/birth-of-structure-lab/ADDING-FAMILIES.md).

## Adding apps to the home page

Every entry in `public-apps.js` needs `added`: the ISO time, with zone, when the app was first added. Set it once and never change it, including during site-wide edits, moves and redesigns. The home page is ordered and numbered only from this (see `app-order.js`); never order it by git commit dates, build time or last update. Do not write numbers for new apps. Use `order` only when the owner asks to move an app. Run `python3 scripts/generate-app-catalog.py`, then `python3 scripts/test-public-apps.py` and `node --test scripts/app-order.test.cjs`.

## Mathematical objects belong to the Atlas

Named systems, presets, polynomials and fractals are records in `shared/atlas/sources/` (parameter landmarks stay in `shared/parameters`, universality classes in `shared/universality`). Never add a named coordinate to a page or a viewer script. After changing a source run `node shared/atlas/tools/build-catalog.cjs` and `node --test shared/atlas/atlas.test.cjs`. The JSON files in `explore/julia-album/` are generated copies. See `shared/atlas/README.md`.

## Adding native expeditions (only with explicit infrastructure authorization)

Give each new expedition a stable unique ID and `data-added-at` (ISO creation date or timestamp). Do not assign a preferred index to new entries. The catalog sorts newest dates first, breaks ties by stable ID, and computes ordinal numbers at runtime. New entries without a date or preferred index also precede legacy ranked entries. Use the shared expedition checkpoint, preview and recording lifecycle rather than a separate player.

### Expedition/browser regression gate (required)

- Ordering is a catalog-wide contract, not an individual expedition contract. Only the centralized catalog test may assert displayed ordinal positions. Functional expedition tests must locate by stable ID or unique accessible label, expand the catalog if the card is hidden, and verify the expedition's behavior. Never assert a fixed first/second slot or uniqueness of a preferred rank in individual tests.
- Before changing catalog, landing, launch, or navigation, search **all** browser suites (including album and tutorial suites), not only controls.browser.test.cjs. From repo root run: `git grep -nE 'entryChoices|preferredIndex|displayIndex|expedition-more|Recall / Scenarios' -- '*test.cjs' '*.test.js'`. Review every matching assertion and the CI-selected browser suite list. Update functional tests in the same commit.
- When changing a guided expedition chapter count, update cross-course continuation tests (including basilica-logistic.browser.test.cjs) to reach the actual final chapter, not the old hard-coded index. Verify independent entry and course continuation.
- For deep links, test a real page load with a pageerror listener registered before navigation. Assert the prepared checkpoint immediately after load, then exercise the first real manual action and reverse it; don't rely solely on a 30-second wait for a state that may never initialize.
- Configuration clone helpers are schema-specific: `clone(cfg)` expects fractal fields including panels. Clone cameras with `{...camera}` or structuredClone; do not pass camera/state envelopes to the config clone helper. Check save/restore and URL initialization separately.
- If local checkout/browser is unavailable, state that explicitly; CI is the first real browser execution, not confirmation of a locally tested change. Inspect failed job logs and fix root causes before retrying. Do not merge until all required checks on the new commit pass.

- All browser expedition launches, including every reload, reopen and return-to-landing path, must use `openExpedition(page, selector)` from `explore/birth-of-structure-lab/browser-catalog-helper.cjs`. Never duplicate expansion logic or directly click an expedition card. Only catalog layout tests may manipulate the More toggle directly. Audit every launch call, not just the initial entry.

### Canvas gestures and layout transitions (mandatory)

- After changing a dock, mode, header, viewport, or comparison layout, synchronize CSS canvas geometry and backing-store dimensions before interpreting pointer coordinates. Explicit tutorial picker transitions use `TutorialShell.flush()`; scheduled ResizeObserver updates remain for passive resize. The gesture guard must still cancel an actual surface change mid-gesture.
- Browser tests must wait for the intended plane/mode and use `stableCanvasPoint(page, fx, fy)` from browser-catalog-helper.cjs for fractional canvas gestures following a layout transition. It checks canvas hit-testing, CSS/backing-store geometry, and stability across animation frames; do not capture a raw bounding box immediately after changing a dock or use arbitrary sleeps. Assert the gesture's actual outcome (including picker exit, selected mathematical coordinate, and camera preservation). Include actual coordinates and geometry in failure messages.
- Before pushing a UI or shared-viewer change, run the **exact** production-ranked smoke command (not merely the changed unit tests): `EXPEDITION_REGRESSION=latest node --test --test-concurrency=1 --test-name-pattern='^PR smoke:' explore/birth-of-structure-lab/core-smoke.browser.test.cjs $(node explore/birth-of-structure-lab/browser-catalog-helper.cjs)`, with the HTTP server and Playwright Chromium from the workflow. If the environment cannot run Chromium, identify that limitation, not a passing browser check.
- When an unrelated smoke test fails, read its log, check the shared preconditions (layout, fresh page, current render, mode and gesture state), and fix the cause on the branch. Never remove the test, increase its tolerance, or reroute it out of the PR. PR #348: all numerical checks passed, but the Degree Grid picker could sample the old canvas geometry after changing the dock height. The fix synchronizes the picker and waits for a stable hit-tested surface before the real tap.

### Fast versus nightly expedition coverage (mandatory)

- Expeditions are quick laboratories and trigger the minimum. A PR containing only an expedition's own pieces (its landing card, new files, files named after its entry ID, its tests, and, when adding a new card, its entry in the player files) runs one `Expedition check` job: syntax, scenario/catalog unit tests and that expedition's browser test. A PR that changes only the experiments `catalog.json` runs the format test and the runner test. Maths, smoke and all other suites are left to the nightly run. Name files after the entry ID (`x-entry` owns `x.js`, `x-ui.js`, `x.browser.test.cjs`), and do not edit the workflow to add a unit test: unlisted ones are found automatically. Any other changed file returns the PR to normal routing.
- For every other PR, the gate is a bounded smoke suite, not the full integration suite. Its jobs run in parallel: maths and syntax, browser smoke, and one job per targeted suite the changed files need. `regression` is the single overall result. It runs the isolated core-smoke browser file and the three highest-ranked expeditions calculated using the production catalog allocator. All other browser tests run nightly (04:17 Vietnam) or on manual full dispatch.
- Register new expedition tests with `expeditionTest(["stable-id"], name, fn)`. The runner labels selected tests automatically; missing latest coverage fails loudly. Do not use shared-file changes to fall back to all end-to-end tests in a PR.
- Each smoke test starts with a fresh page and makes its own prerequisites explicit. Never conditionally remove setup actions within an existing multi-step test. Never rely on another test or a previously selected expedition to prepare its state.
- Keep smoke checks short, with explicit waits and actionable assertions. The PR browser stage has a 90-second hard budget; long rendering, capture, sweeping all families, historical scenarios and full journeys belong to nightly. Run a dedicated affected full test locally or via manual dispatch when changing its feature.
- Keep fast numerical/syntax checks in PRs; expensive thumbnail and Corn outer-edge checks run when their related source changes or in the full nightly run. Document actual PR duration and check failures, not only pass/fail.

## Production viewer links (mandatory)

- Use the stable main production deployment, currently https://web-game-cyan-eta.vercel.app (README Live), not a GitHub source URL, preview deployment, or legacy viewer. Confirm the current domain from production deployment metadata or README and the public path from public-apps.js on main before giving links.
- The current Universal Lab entry is `/explore/birth-of-structure-lab/`; `/explore/stopping-lab/` and earlier fractal-lab paths are legacy and must not be used for user links. Verify the current `readHash` / `currentLinkHash` contract in the current Lab's lab.js. For Cartesian Julia links use `#f=julia&jp=2&c=RE,IM&x=X&y=Y&w=WIDTH`; for Mandelbrot use `#f=mandelbrot&x=X&y=Y&w=WIDTH`. Add only valid layer and coordinate keys. Test the actual production link when accessible; if deployment is pending or cannot be verified, say so rather than implying it is live.

### PR regression scope and layer contracts

- Selected targeted browser probes are independent jobs, so they run even if maths, smoke or another probe fails. This exposes independent failures in one CI cycle without expanding the selected test set, weakening a required check, or masking failures. Do not use `continue-on-error` for these checks.
- Outside expedition-only PRs, keep core smoke and the three production-ranked expeditions unconditional; the full browser suite stays on full dispatch. The additional PR suites are routed by `scripts/pr-regression-scope.py`. Cache-only script URL version changes are routed as changes to those scripts; only recognized return-map-local edits narrow shared files. Edits confined to the landing page's expedition cards need only smoke, and Markdown or unit-test files select no browser suite. Unknown shared edits retain their existing broad probes, except the long parameter level sweep (`levels`): it runs in a PR only when renormalization or important-parameter code changes, otherwise nightly. Changing the workflow or the router runs every targeted suite. To add a targeted suite, add one entry to `SUITES` in the router; the workflow builds its jobs from that list. Test any change to this mechanism with `python3 scripts/pr-regression-scope.test.py`.
- When exposing a layer, search **all** tests for the layer name, allowlists and refused-mode assertions (including the full-dispatch suites). Update the real feature contract and verify that a genuinely unsupported layer still falls back and restores. Keep the expected available/refused modes explicit; do not remove a relevant assertion or suppress a failed suite to make a new layer green.
- The standalone four-stage replay and the viewer's interactive return-map layers are independently routed. Changes to parameter registries or the shared renormalization panel still verify parameter journeys.

## Quick experiments (data-only)

Follow the mandatory data-only default at the top of this file and the [Experiments authoring contract](explore/birth-of-structure-lab/experiments/AGENTS.md).

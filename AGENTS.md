# Contributor instructions

## UI changes and regression tests — mandatory preflight

Treat UI implementation and its regression tests as one change. Do not wait for CI to reveal predictable stale assertions.

- Before changing UI, identify affected browser/smoke and unit tests. Inspect the relevant CI workflow and regression scope.
- Whenever adding, removing, renaming, reordering or regrouping categories, families, links, tabs, layers, controls or presets, search tests for affected labels, selectors, IDs, counts, ordering, routes and fixtures. Review related apps and shared navigation as well.
- Update affected tests in the same commit as the intentional UI change. Preserve existing coverage and add checks for the new behavior. Do not weaken assertions, skip tests, or change unrelated expectations merely to make CI green.
- Prefer stable IDs or accessible role/name locators over positional selectors and ambiguous broad selectors. Assert exact counts/order when these are intentional product contracts.
- Before pushing, review the complete diff and run relevant unit tests and browser smoke suites, including mobile navigation where applicable. Follow the workflow commands and ensure regression scope includes the changed behavior. If local execution is unavailable, disclose this and use CI as verification; never claim unrun tests passed.
- After pushing, verify required checks on the exact final commit before merging. Pending or skipped required checks are not evidence of a pass.

For Universal Lab family integration, additionally follow [ADDING-FAMILIES.md](explore/birth-of-structure-lab/ADDING-FAMILIES.md).

## Adding expeditions

Give each new expedition a stable unique ID and `data-added-at` (ISO creation date or timestamp). Do not assign a preferred index to new entries. The catalog sorts newest dates first, breaks ties by stable ID, and computes ordinal numbers at runtime. New entries without a date or preferred index also precede legacy ranked entries. Use the shared expedition checkpoint, preview and recording lifecycle rather than a separate player.

### Expedition/browser regression gate (required)

- Ordering is a catalog-wide contract, not an individual expedition contract. Only the centralized catalog test may assert displayed ordinal positions. Functional expedition tests must locate by stable ID or unique accessible label, expand the catalog if the card is hidden, and verify the expedition's behavior. Never assert a fixed first/second slot or uniqueness of a preferred rank in individual tests.
- Before changing catalog, landing, launch, or navigation, search **all** browser suites (including album and tutorial suites), not only controls.browser.test.cjs. From repo root run: `git grep -nE 'entryChoices|preferredIndex|displayIndex|expedition-more|Recall / Scenarios' -- '*test.cjs' '*.test.js'`. Review every matching assertion and the CI-selected browser suite list. Update functional tests in the same commit.
- For deep links, test a real page load with a pageerror listener registered before navigation. Assert the prepared checkpoint immediately after load, then exercise the first real manual action and reverse it; don't rely solely on a 30-second wait for a state that may never initialize.
- Configuration clone helpers are schema-specific: `clone(cfg)` expects fractal fields including panels. Clone cameras with `{...camera}` or structuredClone; do not pass camera/state envelopes to the config clone helper. Check save/restore and URL initialization separately.
- If local checkout/browser is unavailable, state that explicitly; CI is the first real browser execution, not confirmation of a locally tested change. Inspect failed job logs and fix root causes before retrying. Do not merge until all required checks on the new commit pass.

- All browser expedition launches, including every reload, reopen and return-to-landing path, must use `openExpedition(page, selector)` from `explore/birth-of-structure-lab/browser-catalog-helper.cjs`. Never duplicate expansion logic or directly click an expedition card. Only catalog layout tests may manipulate the More toggle directly. Audit every launch call, not just the initial entry.

### Fast versus nightly expedition coverage

- Pull requests run shared viewer/catalog smoke and the three highest-ranked expeditions, determined by the production allocator. Tag expedition-specific browser tests with `expeditionTest(["stable-id"], name, fn)` from browser-catalog-helper.cjs; mandatory latest suites are added to path-based routing automatically. Missing coverage for a top-three entry fails the gate. Older expedition-specific journeys are exercised by nightly full regression at 04:00 Vietnam time and manual full workflow dispatch. Keep general viewer/engine smoke and mathematical unit tests in the PR gate. Never hard-code current top-three IDs in CI.

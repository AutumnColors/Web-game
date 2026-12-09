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

# Layer, overlay and tool availability

`capabilities.js` answers one question for a complete configuration: is this layer, overlay or tool defined here, and if not, why? It is Milestone A of the family and capability architecture (PR #356). Milestone A changed no availability; Milestone C adds opt-in renormalization.

```js
Capabilities.resolve(cfg, 'layer:waves')             // {status:'available', adapterId:'polynomial'}
Capabilities.resolve(cfg, 'overlay:periodicCycles')  // {status:'unavailable', reason:'…'}
```

- `available` — the measurement is defined. It does not say that a computation will succeed or find anything.
- `drawn` — available, and not hidden by clean view. `offered` — the Layers panel shows the control. `note` — the standing restriction as text.
- `experimental` — a declared, nonclassical operation is available with a reason. Renormalization reports supported `modes` (`time`, `space`) separately from adapter kind and numerical success. A missing provider is `unavailable` with no modes.
- The mathematics stays with its owner. `lab.js` passes those rules to `CapabilityResolver.create`.

## Changing availability

- A layer of a kernel family: its `layers` list in `family-kernels.js`, as before.
- An independent overlay: its `check` in `capabilities.js`.
- `capabilities.test.cjs` compares every answer with the rules as they were on 30 December 2026. List a deliberate change in its `EXCEPTIONS`, with a test of the new mathematics.

## Optional renormalization

Use `Capabilities.resolve(cfg, 'tool:renormalization')` for availability and supported modes. The provider query is cheap and never searches critical points. The panel constructs the numerical adapter only on eligible configurations; `applyConfig` rejects native return maps if the current provider does not support time renormalization. Declared spatial-only providers retain their existing behavior. Ordinary zoom is always independent of this tool.

## Specialized tools (Milestone C)
- `tool:pathFinder` keeps the existing degree, family, chart and active journey restrictions. Its caller passes transient session, started and journey/recording state; direct mounting without eligibility is refused.
- `tool:externalRays` shares the same native-plane check with `ParameterRays.supportsConfig`. Rendering/picking restrictions and ray solver remain unchanged.
- `tool:yoccoz` uses the existing mathematical reference from the puzzle provider and preserves its Cartesian/return-map restrictions. The overlay's worker lifecycle remains with the puzzle.
- None of these tools becomes eligible merely because a new kernel can iterate. The numerical operations stay independent.

## Not migrated (audit of main 446e219)

| Gate | Where | Decides from |
| --- | --- | --- |
| Return-map layer fallback | `renormalization-panel.js`, `readHash` in `lab.js` | the same two lists the resolver receives |
| Layers read from links | `familyFromHash`, `hashFor` in `family-kernels.js`; `singularity-emergence.js` | `viewerLayerAllowed` |
| Böttcher, exponential and polar coordinates | `supportsBottcher`, `bottcherLayerAllowed` in `lab.js`; `supportsExpCoord` in `engine.js` | plane, degree, layer |
| Compare panels, grid overlay | `lab.js`, `gridOverlayAvailable` in `engine.js` | mode lists, plane |
| Band entry | `band-entry-overlay.js` | chaotic-bands overlay, then its own checks |
| Pin orbit, vector arrows, 3D terrain, cycle tools | `pin-orbit.js`, `vector-field-overlay.js`, `terrain-addon.js`, `cycle-addon.js` | plane and degree |

## Adding machine clock

`overlay:addingClock` is offered only for the native Cartesian quadratic Feigenbaum accumulation Julia set, using the existing Feigenbaum reference. The optional dock and finite critical-orbit overlay share the Atlas adding-machine arithmetic. Returned maps, comparison views, other parameters and non-Cartesian charts do not display it. The observer does not change the base layer or camera; the finite 1024-point orbit is not a conjugacy test.

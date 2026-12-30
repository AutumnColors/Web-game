# Layer and overlay availability

`capabilities.js` answers one question for a complete configuration: is this layer or overlay defined here, and if not, why? It is Milestone A of the family and capability architecture (PR #356). It changed no availability.

```js
Capabilities.resolve(cfg, 'layer:waves')             // {status:'available', adapterId:'polynomial'}
Capabilities.resolve(cfg, 'overlay:periodicCycles')  // {status:'unavailable', reason:'…'}
```

- `available` — the measurement is defined. It does not say that a computation will succeed or find anything.
- `drawn` — available, and not hidden by clean view. `offered` — the Layers panel shows the control. `note` — the standing restriction as text.
- An `experimental` status is reserved for later milestones; nothing returns it now.
- The mathematics stays with its owner. `lab.js` passes those rules to `CapabilityResolver.create`.

## Changing availability

- A layer of a kernel family: its `layers` list in `family-kernels.js`, as before.
- One of the three overlays: its `check` in `capabilities.js`.
- `capabilities.test.cjs` compares every answer with the rules as they were on 30 December 2026. List a deliberate change in its `EXCEPTIONS`, with a test of the new mathematics.

## Not migrated (audit of main 446e219)

| Gate | Where | Decides from |
| --- | --- | --- |
| Return-map layer fallback | `renormalization-panel.js`, `readHash` in `lab.js` | the same two lists the resolver receives |
| Layers read from links | `familyFromHash`, `hashFor` in `family-kernels.js`; `singularity-emergence.js` | `viewerLayerAllowed` |
| Böttcher, exponential and polar coordinates | `supportsBottcher`, `bottcherLayerAllowed` in `lab.js`; `supportsExpCoord` in `engine.js` | plane, degree, layer |
| Compare panels, grid overlay | `lab.js`, `gridOverlayAvailable` in `engine.js` | mode lists, plane |
| Renormalization | `RULES` in `renormalization-adapters.js` | family rule (every family still needs one) |
| Path Finder, attachments | `path-viewer.js` | plane, n = 1 Joukowsky |
| Yoccoz puzzle | `yoccoz-puzzle.js` | c = i, Cartesian |
| External rays | `parameter-rays.js` | Mandelbrot, or Julia of integer degree 2–10 |
| Band entry | `band-entry-overlay.js` | chaotic-bands overlay, then its own checks |
| Pin orbit, vector arrows, 3D terrain, cycle tools | `pin-orbit.js`, `vector-field-overlay.js`, `terrain-addon.js`, `cycle-addon.js` | plane and degree |

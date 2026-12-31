# Author a new experiment in one prompt

**Read this file and `catalog.json` only to start.** The Experiments runner is a consumer of existing engines, not an engine development surface. A request for a new research expedition is also governed by this contract, unless Roman explicitly authorizes a separate native expedition/infrastructure change. The single-file rule includes the native expedition player, scenario engine, viewer, navigation, Atlas, tests, and CI; do not edit any of them to add an experiment. Use `missing` for unsupported capabilities and request separate approval before implementing them.

Before committing, verify the patch changes only `explore/birth-of-structure-lab/experiments/catalog.json`. Give the direct experiment link, rather than adding an expedition launcher card.

1. Append one object to `catalog.json`. Use a unique lowercase hyphenated ID, a question, and one or more steps. Each step has a title, instruction, optional observation and 1–2 views. Use existing native viewer links (copy their actual hash or URL). Do not implement a renderer, numerical kernel, or arbitrary JS/HTML.
2. For a dynamics/geometry plane set `engine: "lab"` and provide the real viewer hash (e.g. `f=julia&jp=2&c=0,0&m=escape&x=0&y=0&w=3`). For a group use `engine: "group"` with its Atlas group hash. For another existing engine use `engine: "native"` with its root-relative `/explore/.../` or `/explore/.../file.html` URL. Native viewers retain their own controls. No arbitrary/external URLs, scripts, hand-coded canvases, or copied mathematics.
3. Optional `requires: ["layer:…", "overlay:…", "tool:…"]` on a Lab view requests availability, not automatic activation. Use native hash flags for actual activation. The host asks the actual capability resolver and refuses unsupported views; group instrument selection is validated against the existing group registry. Non-Lab adapters have no general capability resolver yet. For an unsupported operation write `"missing": "precise capability and why it is needed"` in the relevant step; you can still include supported views. Do not implement or fake the missing quantity.
4. Optional `control` on a step: one numeric slider with `label,min,max,step,initial,scale` (linear or log10), optional `zero:true`, and `targets:[{view,key,format}]`. Targets are Lab view IDs, existing URL parameter keys and either `number` or `complex-real` (changes the real coordinate, preserves imaginary part). The parameter must already be present in the native current link. Updates use the native configuration API, not frame reload or numerical code; cameras remain fixed. Native viewer controls remain available. Use the existing native controls for everything else.
5. Run from repository root:

   ```sh
   node --test explore/birth-of-structure-lab/experiments/format.test.cjs
   ```

   For new Lab hashes check actual native restoration in the runner with a browser. Commit only `catalog.json` to the experiment PR. Do not touch engine, Atlas, navigation, or runner code for an ordinary experiment. Use the usual repository PR checks before merging.

Direct link: `/explore/birth-of-structure-lab/experiments/?id=YOUR-ID&step=1`. The catalog is loaded directly; no registry regeneration or build changes.

If converting an HTML prototype, recover the mathematical question, native systems/settings, sliders and sequence of observations. Translate those into steps and links. A missing mathematical operation is a reported gap, not permission to copy an independent implementation.

The host is intentionally small: up to two simultaneous views, independent cameras, manual chapters, one linked numeric slider per chapter, supported native controls, and no arbitrary code execution. Persist mathematical discoveries to Atlas only as a separate task.

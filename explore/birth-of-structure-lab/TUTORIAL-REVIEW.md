# Universal Lab: viewer ownership audit

Classification is based on actual viewer ownership, not on whether a lesson is guided.
A tutorial has independent plots and local state; it never calls FractalLab.apply,
changes the camera or selects an expedition. Its close action reveals the same
configuration menu, viewer, and draft underneath. Opening while an expedition or
recording is running is deliberately blocked. Direct standalone URLs also work.

| Existing item | Classification | Evidence / exit behavior |
|---|---|---|
| Deriving the Logistic Map from the Basilica (course, both parts) | Course | BasilicaLogisticTutorial changes F.cfg and switches Julia/Mandelbrot; stop redraws and does not restore entry view. |
| Corn Valley (course) | Course | Composes three viewer-dependent expeditions below; course navigation uses the current dock and viewer. |
| Hidden Geometry of the Basilica | Expedition | Applies Julia seed, potential mode, coordinate chart and camera; stop leaves current config. |
| Birth of Infinite Geometry | Expedition | Changes seed to successive centers, ray/geometry overlays, camera; stop leaves current config. |
| Geometry of Universality | Expedition | Mixes graphs with native Julia geometry and resets the shared camera; keep as expedition. |
| Mandelbrot Spatial Scaling | Expedition | Changes Mandelbrot camera and config; deliberately leaves measured view. |
| From Ripples to Geometry | Expedition (hybrid) | Chapters 1 and 10 depend on native Mandelbrot renderer, other chapters use isolated plots; stop leaves Mandelbrot view. |
| Line and Circle (+ four constants continuation) | Tutorial | Already has independent HTML/canvases; now opens in isolated tutorial dialog. |
| Zero & Deviation | Tutorial | Previously replaced the entire shared canvas and restored cfg/view on exit; now uses its own canvas and never changes the viewer. |
| Logistic Reconstruction / Symmetry Residual | Dedicated research labs | Standalone linked experiments, with their own persistent working view rather than explanatory widgets. Leave links for now; do not silently reclassify or rewrite. |
| Logistic Map Lab | Dedicated research lab | Standalone tool, not a tutorial. |
| Corn Valley / Function Reconstruction / Potential Calibration / Reconstruction / Quartic / Sextic / Cycle Comparison / Perturbation | Expeditions | Shared configurations, camera and measured geometry; preparation/preview produces a usable viewer checkpoint. |
| Complete Journey / Birth to Accumulation / Alpha Lab / Delta Lab / Coherence / Renormalization Error | Expeditions | Viewer checkpoint evolution or live measurements; retain existing scientific functionality. |
| Explore | Free exploration | Not a course or tutorial. |

New tutorial: From Julia to Mandelbrot, with independent critical-orbit,
period-doubling, alpha, delta and logistic-conjugacy sections.
The existing Alpha/Delta Labs are deliberately retained: they are research tools,
not substitutes for the elementary tutorial widgets.

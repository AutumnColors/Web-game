"""Independent tests of the PR routing contract; no GitHub or browser needed."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('scope', Path(__file__).with_name('pr-regression-scope.py'))
scope = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scope)
L = scope.LAB


def chosen(paths, changes=None):
    return {name for name, active in scope.select(paths, lambda p: (changes or {}).get(p, (None, None))).items() if active}


class Scope(unittest.TestCase):
    def test_stages_do_not_trigger_parameter_or_family_sweeps(self):
        old = '<script src="renormalization-stages.js?v=10"></script>'
        new = old.replace('v=10', 'v=11')
        self.assertEqual(chosen([scope.INDEX, L+'renormalization-stages.js', 'shared/universality/return-family.js'],
                                {scope.INDEX: (old, new)}), {'stages'})

    def test_cache_bump_routes_to_actual_dependency(self):
        old = '<script src="../../shared/universality/return-family.js?v=1"></script>'
        self.assertEqual(chosen([scope.INDEX], {scope.INDEX: (old, old.replace('v=1','v=2'))}), {'stages'})
        self.assertEqual(scope.cache_only('<script src="https://example.org/a.js?v=1"></script>',
                                        '<script src="https://example.org/a.js?v=2"></script>'), None)
        # Adding/removing a script, modifying markup or switching a script path are structural.
        self.assertIn('parameters', chosen([scope.INDEX], {scope.INDEX: (old, old+'<button>New</button>')}))
        self.assertIn('ufp', chosen([scope.INDEX], {scope.INDEX: (old, old.replace('return-family','other'))}))

    def test_layer_only_config_does_not_run_registry_sweep(self):
        old = "/* A normalized finite return map description. */\nconst RETURN_MAP_LAYERS=['escape','binary'];\nfunction unrelated(){}"
        new = old.replace("'binary'", "'binary','potential'")
        self.assertEqual(chosen([scope.CONFIG], {scope.CONFIG: (old, new)}), {'returns'})
        self.assertIn('parameters', chosen([scope.CONFIG], {scope.CONFIG: (old, new.replace('unrelated','changed'))}))
        unsafe = old.replace("'binary'", "getLayer()")
        self.assertIn('time', chosen([scope.CONFIG], {scope.CONFIG: (old, unsafe)}))

    def test_capability_rules_keep_the_coverage_of_the_viewer_configuration(self):
        self.assertEqual(chosen([L+'capabilities.js']), chosen([scope.CONFIG]))

    def test_return_worker_branch_and_shared_fallback(self):
        old = '      if(m.returnMap){sample();continue;}\n      native();\n'
        new = old.replace('if(m.returnMap){', 'if(m.returnMap){if(m.needReturnGreen&&G){const {scale:s,c,degree=2}=m.returnMap;const g=bottcherPotential(s.re*pr-s.im*pq,s.re*pq+s.im*pr,c.re,c.im,degree);if(g>0&&Number.isFinite(g))G[i]=Math.log(g);}')
        self.assertEqual(chosen([scope.ENGINE], {scope.ENGINE: (old, new)}), {'returns'})
        self.assertEqual(chosen([scope.ENGINE], {scope.ENGINE: (old, new.replace('native()', 'changed()'))}), {'returns','time'})
        self.assertEqual(chosen([scope.ENGINE], {scope.ENGINE: (old, new.replace('sample()', 'changedReturnCore()'))}), {'returns','time'})

    def test_atlas_changes_reach_atlas_and_its_lab_consumers(self):
        for path in ('shared/atlas/links.js', 'shared/atlas/sources/family-presets.json', 'shared/atlas/store.js'):
            self.assertEqual(chosen([path]), {'atlas','parameters','stages','ufp'})
        for path in ('explore/mathematical-atlas/atlas.js', 'explore/fractal-dictionary/index.html', 'explore/julia-album/systems.js'):
            self.assertEqual(chosen([path]), {'atlas'})
        for name in ('julia-album-markers.js', 'atlas-capture.js', 'family-landing.js', 'system-picker.js', 'screens.html'):
            self.assertIn('atlas', chosen([L+name]))

    def test_real_panel_and_registry_changes_keep_parameter_coverage(self):
        self.assertEqual(chosen([scope.PANEL]), {'returns','parameters'})
        self.assertEqual(chosen(['shared/parameters/library.js']), {'returns','parameters','atlas'})
        self.assertEqual(chosen([L+'renormalization-modes.browser.test.cjs', L+'return-map.test.cjs']), {'returns'})
        self.assertEqual(chosen(['explore/universality-machine/index.html']), {'stages'})

    def test_gallery_data_and_both_editors_select_gallery_browser_journey(self):
        old = '<script src="polynomial-panel.js?v=1"></script>'
        new = old.replace('v=1', 'v=2')
        for path in ('explore/julia-album/polynomial-gallery.json', 'explore/julia-album/polynomials.html', 'explore/julia-album/polynomials.mjs', 'shared/universality/polynomial-gallery.mjs', L+'polynomial-panel.js'):
            self.assertEqual(chosen([path]), {'stages'})
        self.assertEqual(chosen([scope.INDEX], {scope.INDEX:(old,new)}), {'stages'})

    def test_combined_scope_is_union_not_intersection(self):
        self.assertEqual(chosen([L+'renormalization-stages-worker.js', L+'return-map.test.cjs']), {'stages','returns'})

    def test_data_only_experiments_route_to_the_isolated_runner(self):
        self.assertEqual(chosen([L+'experiments/catalog.json']), {'experiments'})

    def test_unknown_shared_changes_do_not_get_narrowed(self):
        for path in [scope.CONFIG, scope.INDEX]:
            active = chosen([path])
            self.assertTrue({'time','parameters','returns','ufp'} <= active, active)


if __name__ == '__main__':
    unittest.main()

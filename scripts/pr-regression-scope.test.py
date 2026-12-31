"""Independent tests of the PR routing contract; no GitHub or browser needed."""
import importlib.util
import re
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
        self.assertEqual(chosen([scope.PANEL]), {'returns','parameters','levels'})
        self.assertEqual(chosen(['shared/parameters/library.js']), {'returns','parameters','levels','atlas'})
        self.assertEqual(chosen([L+'renormalization-modes.browser.test.cjs', L+'return-map.js']), {'returns'})
        self.assertEqual(chosen(['explore/universality-machine/index.html']), {'stages'})

    def test_gallery_data_and_both_editors_select_gallery_browser_journey(self):
        old = '<script src="polynomial-panel.js?v=1"></script>'
        new = old.replace('v=1', 'v=2')
        for path in ('explore/julia-album/polynomial-gallery.json', 'explore/julia-album/polynomials.html', 'explore/julia-album/polynomials.mjs', 'shared/universality/polynomial-gallery.mjs', L+'polynomial-panel.js'):
            self.assertEqual(chosen([path]), {'stages'})
        self.assertEqual(chosen([scope.INDEX], {scope.INDEX:(old,new)}), {'stages'})

    def test_combined_scope_is_union_not_intersection(self):
        self.assertEqual(chosen([L+'renormalization-stages-worker.js', L+'return-map.js']), {'stages','returns'})

    def test_data_only_experiments_route_to_the_isolated_runner(self):
        self.assertEqual(chosen([L+'experiments/catalog.json']), {'experiments'})

    def test_unknown_shared_changes_do_not_get_narrowed(self):
        for path in [scope.CONFIG, scope.INDEX]:
            active = chosen([path])
            self.assertTrue({'time','parameters','returns','ufp'} <= active, active)

    def test_expedition_cards_alone_need_only_smoke(self):
        page = '<details class="landing-section" id="landing-expeditions"><summary>Expeditions</summary>%s</details><script src="%s?v=%s"></script>%s'
        old = page % ('<a>One</a>', 'return-map.js', 1, '')
        card = '<a>Two</a><a>One</a>'
        def edit(*new):
            return chosen([scope.INDEX], {scope.INDEX: (old, page % new)})
        self.assertEqual(edit(card, 'return-map.js', 1, ''), set())
        self.assertEqual(edit(card, 'return-map.js', 2, ''), {'returns'})
        # A new script or any edit outside the cards is still structural.
        self.assertIn('parameters', edit(card, 'return-map.js', 1, '<script src="new.js?v=1"></script>'))
        self.assertIn('ufp', edit(card, 'return-map.js', 1, '<script>changed()</script>'))
        # The real page must keep the section the rule recognizes.
        real = (Path(__file__).parent.parent / scope.INDEX).read_text()
        self.assertEqual(len(scope.EXPEDITION_CARDS.findall(real)), 1)
        self.assertNotIn('id="entryChoices"', scope.without_expedition_cards(real))
        self.assertIn('id="familyLanding"', scope.without_expedition_cards(real))

    def test_level_sweep_runs_only_for_the_code_it_exercises(self):
        for path in (scope.CONFIG, scope.INDEX, L+'overlays.js', L+'capabilities.js', 'shared/atlas/links.js'):
            self.assertIn('parameters', chosen([path]))
            self.assertNotIn('levels', chosen([path]))
        for path in (L+'renormalization-math.js', L+'important-parameters.browser.test.cjs', 'shared/universality/classes.json'):
            self.assertIn('levels', chosen([path]))

    def test_documents_and_unit_tests_select_no_browser_suite(self):
        self.assertEqual(chosen(['shared/atlas/README.md', 'shared/atlas/atlas.test.cjs', L+'capabilities.test.cjs']), set())

    def test_changing_the_routing_runs_every_targeted_suite(self):
        for path in scope.ROUTING:
            self.assertEqual(chosen([path]), set(scope.KEYS))

    def quick(self, files, page=None, before=None):
        """files: path -> (before, after); page/before: the landing page's cards and rest."""
        make = lambda c, rest='': f'<details class="landing-section" id="landing-expeditions">{c}</details>{rest}'
        old = make('<a id="old-entry">Old</a>', before or '')
        content = dict(files)
        content[scope.INDEX] = (old, make(*page) if page else old)
        tests = {L+'old.browser.test.cjs': '', L+'new.browser.test.cjs': 'expeditionTest(["new-entry"],'}
        return scope.expedition(list(files) + ([scope.INDEX] if page else []),
                                lambda p: content.get(p, (None, None)), tests)

    def test_new_expedition_runs_only_its_own_check(self):
        both = '<a id="new-entry">New</a><a id="old-entry">Old</a>'
        mine = {L+'new.browser.test.cjs': (None, 'x'), L+'new-ui.js': (None, 'x'), L+'new.test.cjs': (None, 'x')}
        scenario = {**mine, **{p: ('a', 'b') for p in scope.PLAYER}}
        for files in (mine, scenario):
            job = self.quick(files, (both, '<script src="new-ui.js?v=1"></script>'))
            self.assertIn(L+'new.browser.test.cjs', job['run'])
            self.assertIn(L+'new.test.cjs', job['run'])
            self.assertNotIn(L+'old.browser.test.cjs', job['run'])
        # Shared code, page logic, or a missing test return to normal routing.
        self.assertIsNone(self.quick({**mine, scope.CONFIG: ('a', 'b')}, (both,)))
        self.assertIsNone(self.quick(mine, (both, '<script>changed()</script>')))
        self.assertIsNone(self.quick({}, ('<a id="untested-entry">No test</a><a id="old-entry">Old</a>',)))
        self.assertIsNone(self.quick(mine, ('<a id="new-entry">New</a>',)))

    def test_editing_an_expedition_runs_its_own_check(self):
        self.assertIn('old.browser.test.cjs', self.quick({L+'old-ui.js': ('a', 'b')})['run'])
        self.assertIn('old.browser.test.cjs', self.quick({}, ('<a id="old-entry">Reworded</a>',))['run'])
        # Without a new expedition, player edits are shared-code edits.
        self.assertIsNone(self.quick({L+'old-ui.js': ('a', 'b'), scope.PLAYER[0]: ('a', 'b')}))
        self.assertIsNone(self.quick({scope.ENGINE: ('a', 'b')}))
        self.assertIsNone(self.quick({'shared/atlas/links.js': ('a', 'b')}))
        self.assertIsNone(self.quick({'AGENTS.md': ('a', 'b')}))

    def test_data_only_experiment_runs_format_and_runner(self):
        job = self.quick({scope.EXPERIMENTS: ('a', 'b')})
        self.assertIn('format.test.cjs', job['run'])
        self.assertIn('experiment-runner.browser.test.cjs', job['run'])
        self.assertIsNone(self.quick({scope.EXPERIMENTS: ('a', 'b'), L+'experiments/runner.js': ('a', 'b')}))

    def test_real_landing_page_cards_are_recognized(self):
        found = scope.cards((Path(__file__).parent.parent / scope.INDEX).read_text())
        self.assertGreater(len(found), 30)
        self.assertIn('scale-invariance-entry', found)

    def test_every_suite_is_reachable_and_names_real_files(self):
        root = Path(__file__).parent.parent
        self.assertTrue({s[0] for s in scope.SUITES} | {'corn', 'thumbs'} == set(scope.KEYS))
        everything = scope.jobs({key: True for key in scope.KEYS})
        self.assertEqual(len({j['name'] for j in everything}), len(scope.SUITES))
        for job in everything:
            files = [w for w in job['run'].split() if w.endswith('.cjs')]
            self.assertTrue(files and all((root / f).is_file() for f in files), job)
            # A renamed test must fail here, not leave a green job that ran nothing.
            for pattern in re.findall(r"--test-(?:name|skip)-pattern='([^']+)'", job['run']):
                source = '\n'.join((root / f).read_text() for f in files)
                for part in re.sub(r'[\^()]', '|', pattern).split('|'):
                    self.assertIn(part, source, job['name'])
        self.assertEqual(scope.jobs({key: False for key in scope.KEYS}), [])


if __name__ == '__main__':
    unittest.main()

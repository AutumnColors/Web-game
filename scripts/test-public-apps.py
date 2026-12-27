import datetime, json, pathlib, re, subprocess, unittest
root=pathlib.Path(__file__).resolve().parents[1]
class CatalogTests(unittest.TestCase):
    def test_registry(self):
        apps=json.loads((root/'public-apps.js').read_text().split('window.PUBLIC_APPS = ',1)[1].strip().removesuffix(';'))
        paths=[a['path'] for a in apps]
        self.assertEqual(len(paths),len(set(paths)))
        self.assertEqual(sorted([(a['path'],a['pin']) for a in apps if a.get('pin')], key=lambda a:a[1]),[('explore/mathematical-atlas/',1),('explore/research-journal/',2),('explore/birth-of-structure-lab/',3),('explore/simple-groups/',4)])
        for a in apps:
            p=a['path']
            self.assertIn(a['status'],['core','incubator'])
            self.assertTrue((root/(p+'index.html' if p.endswith('/') else p)).is_file(),p)
            self.assertNotRegex(p,r'/(dynamics|dynamics-map)/|^legacy/')
        self.assertEqual(set(paths),{a['path'] for a in json.loads((root/'app-catalog.json').read_text())['apps']})
    def test_added_dates(self):
        apps=json.loads((root/'public-apps.js').read_text().split('window.PUBLIC_APPS = ',1)[1].strip().removesuffix(';'))
        dates={a['path']:a['date'] for a in json.loads((root/'app-catalog.json').read_text())['apps']}
        git=lambda *args: subprocess.run(['git',*args],cwd=root,capture_output=True,text=True).stdout.split()
        full=git('rev-parse','--is-shallow-repository')==['false']
        for a in apps:
            p=a['path']
            self.assertIn('added',a,p+' needs "added", the moment it was first added')
            added=datetime.datetime.fromisoformat(a['added'])
            self.assertIsNotNone(added.tzinfo,p)
            self.assertEqual(dates[p],a['added'],p+': run scripts/generate-app-catalog.py')
            # An edit must never re-date an app: "added" cannot be later than its first commit.
            first=git('log','--reverse','--format=%aI','--',p+'index.html' if p.endswith('/') else p) if full else []
            if first:
                self.assertLess(added-datetime.datetime.fromisoformat(first[0]),datetime.timedelta(days=1),p)
    def test_independent_lattice_labs(self):
        apps = json.loads((root/'public-apps.js').read_text().split('window.PUBLIC_APPS = ',1)[1].strip().removesuffix(';'))
        for slug in ('lattice-gardens', 'inward-pressure', 'ideals', 'moonshine', 'lattice-pendulum', 'lattice-to-moonshine'):
            path = f'explore/{slug}/'
            self.assertIn(path, (root/'explore.js').read_text())
            self.assertEqual(next(a for a in apps if a['path']==path)['status'], 'core')
            self.assertIn('viewport', (root/path/'index.html').read_text())

    def test_ideal_reference(self):
        html = (root/'explore/ideals/index.html').read_text()
        headings = re.findall(r'<h3 id="(def-[a-z]+)">(.*?)</h3>', html)
        self.assertEqual([key for key, _ in headings], [
            'def-' + term for term in
            'ring lattice basis rank ideal generator principal other pid class number ufd heegner'.split()
        ])
        for key, title in headings:
            self.assertIn(f'<option value="{key}">{title}</option>', html)
        for target in re.findall(r'(?:href="#|<option value=")([^"]+)"', html):
            self.assertEqual(html.count(f'id="{target}"'), 1)

    def test_lattice_explorer(self):
        path = "explore/lattice-explorer/"
        self.assertIn(path, (root/"explore.js").read_text())
        entry = next(a for a in json.loads((root/"app-catalog.json").read_text())["apps"] if a["path"] == path)
        self.assertEqual((entry["title"], entry["category"]), ("Lattice Explorer", "Explore"))
    def test_planet_probe_discoverable(self):
        path = 'research/planet-probe-lab/'
        apps = json.loads((root/'public-apps.js').read_text().split('window.PUBLIC_APPS = ',1)[1].strip().removesuffix(';'))
        app = next(a for a in apps if a['path'] == path)
        self.assertEqual(app['status'], 'core')
        metadata = next(a for a in json.loads((root/'app-catalog.json').read_text())['apps'] if a['path'] == path)
        self.assertTrue(metadata['date'])
    def test_redirects(self):
        for d in ['stopping-lab','feigenbaum-constant-lab','orbit-stability-lab']:
            for p in ['dynamics','dynamics-map']:
                f=root/'explore'/d/p/'index.html'
                self.assertIn("location.replace('../../birth-of-structure-lab/dynamics-map/'+location.search+location.hash)",f.read_text())
                self.assertTrue((f.parent/'../../birth-of-structure-lab/dynamics-map/index.html').resolve().is_file())
    def test_curated_home(self):
        home=(root/'index.html').read_text()
        self.assertIn('window.PUBLIC_APPS',home)
        self.assertIn("draw(incubating,'incubating')",home)
        self.assertNotIn('fallbackItems',home)
        self.assertIn('orderApps(window.PUBLIC_APPS',home)
        self.assertNotIn('app-catalog.json',home)
    def test_title_and_deploy_time(self):
        import datetime,runpy
        home=(root/'index.html').read_text()
        self.assertIn("<h1>Roman's Lab</h1>",home)
        self.assertIn('scripts/stamp-deploy-time.py',json.loads((root/'vercel.json').read_text())['buildCommand'])
        stamp=runpy.run_path(str(root/'scripts/stamp-deploy-time.py'))['stamp']
        out=stamp(home,datetime.datetime(2026,12,27,17,30,tzinfo=datetime.timezone.utc))
        self.assertIn('datetime="2026-12-28T00:30:00+07:00">Updated 28 Dec 2026, 00:30</time>',out)
        self.assertNotIn('id="deployed" hidden',out)
        with self.assertRaises(ValueError): stamp(out,datetime.datetime.now(datetime.timezone.utc))
if __name__=='__main__': unittest.main()

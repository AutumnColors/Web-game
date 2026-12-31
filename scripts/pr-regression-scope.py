"""Route extra PR browser probes by dependency; core smoke and top three stay unconditional.

Full dispatch/nightly still uses regression-scope.py with all suites. The only
narrow exceptions for shared files are cache-version-only HTML, edits confined to
the expedition cards of the landing page, and provably return-map-only edits. Any
other edit to the shared code retains broad coverage, except for the long level
sweep ('levels'): it runs in a PR only for the code it exercises, else nightly.

A PR made only of an expedition's own pieces is a quick laboratory: it gets one
small job with that expedition's tests, without maths or smoke (`quick` output).

Each selected suite in SUITES runs as its own parallel job (`suites` output).
"""
import argparse
import json
import posixpath
import re
import shlex
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LAB = 'explore/birth-of-structure-lab/'
INDEX = LAB + 'index.html'
ENGINE = LAB + 'engine.js'
CONFIG = LAB + 'lab.js'
PANEL = LAB + 'renormalization-panel.js'
KEYS = ('corn', 'time', 'infinite', 'golden', 'physics', 'parameters',
        'returns', 'stages', 'attachments', 'thumbs', 'ufp', 'atlas', 'experiments', 'levels')
# Editing the routing or the workflow itself proves every targeted job still runs.
ROUTING = ('.github/workflows/birth-controls-regression.yml', 'scripts/pr-regression-scope.py')

NODE = 'node --test --test-concurrency=1 '
LEVELS = "'^(level 0 → 1 → Previous|opening a known accumulation point)'"


def lab(*names):
    return ' '.join(f'{LAB}{name}.browser.test.cjs' for name in names)


# (routing key, job name, seconds allowed, command). One entry is one parallel job.
SUITES = (
    ('experiments', 'Experiments runner', 120, NODE + lab('experiment-runner')),
    ('atlas', 'Mathematical Atlas', 240, NODE + 'explore/mathematical-atlas/atlas.browser.test.cjs explore/mathematical-atlas/lab.browser.test.cjs'),
    ('physics', 'Physics Dynamics', 90, NODE + "--test-name-pattern='^(Physics Dynamics opens|Hénon family launches)' " + lab('physics-dynamics', 'henon-memory')),
    ('ufp', 'Universal Fixed Points and pin orbit', 150, NODE + lab('universal-fixed-points', 'pin-orbit')),
    ('parameters', 'Important parameters', 240, NODE + f'--test-skip-pattern={LEVELS} ' + lab('important-parameters')),
    ('levels', 'Important parameters, level sweep', 300, NODE + f'--test-name-pattern={LEVELS} ' + lab('important-parameters')),
    ('parameters', 'Lab places', 150, NODE + lab('lab-places')),
    ('returns', 'Return-map modes', 150, NODE + lab('renormalization-modes')),
    ('returns', 'Return-map layers', 90, NODE + "--test-name-pattern='renormalized: renderer|^Green potential of normalized return' " + lab('return-map')),
    ('stages', 'Four-stage renormalization', 90, NODE + lab('renormalization-stages')),
    ('attachments', 'Attachment Finder and Path Finder', 150, NODE + lab('attachment-finder')),
    ('time', 'Native time', 120, NODE + "--test-name-pattern='^(native time dock|mobile toolbar shell and panel lifecycle|clean family launcher opens existing spaces)' " + lab('controls')),
    ('golden', 'Golden Bridge', 90, NODE + lab('golden-bridge')),
    ('infinite', 'Infinite Geometry', 120, NODE + lab('infinite-tutorial', 'tutorial-course')),
)
EXPEDITION_CARDS = re.compile(r'(<details class="landing-section" id="landing-expeditions">).*?(</details>)', re.S)
SCRIPT_VERSION = re.compile(r'(<script\b[^>]*?\bsrc=")([^"?]+)\?v=([^"]+)(")')


def cache_only(before, after):
    """Return the versioned script paths iff *only* their cache keys changed."""
    scrub = lambda text: SCRIPT_VERSION.sub(r'\1\2?v=VERSION\4', text)
    if before is None or after is None or scrub(before) != scrub(after):
        return None
    old, new = list(SCRIPT_VERSION.finditer(before)), list(SCRIPT_VERSION.finditer(after))
    changed = set()
    for a, b in zip(old, new):
        if a[3] == b[3]:
            continue
        if ':' in b[2] or b[2].startswith('/'):
            return None  # remote/absolute resources: treat as structural
        changed.add(posixpath.normpath(LAB + b[2]))
    return changed


def without_expedition_cards(text):
    """Drop the landing page's expedition list: smoke covers it and its newest cards."""
    return text and EXPEDITION_CARDS.sub(r'\1\2', text, count=1)


def config_without_return_layers(text):
    # A literal allowlist (not arbitrary executable code) and its adjacent doc.
    text = re.sub(r'/\* A normalized finite return map[^*]*?\*/\n'
                  r"const RETURN_MAP_LAYERS=\['[a-zA-Z0-9-]+'(?:,'[a-zA-Z0-9-]+')*\];",
                  'RETURN_LAYER_CONTRACT', text, count=1)
    for line in (
        "  const returnGreenChange=Boolean(next.returnMap&&next.mode==='potential')!==Boolean(cfg.returnMap&&cfg.mode==='potential');\n",
        '  if(returnGreenChange&&!world){base=null;under=null;cur=null;renderHome();}\n',
    ):
        text = text.replace(line, '', 1)
    return text


def engine_without_return_rendering(text):
    # Narrowly recognize the isolated if(returnMap) branch and opt-in transport
    # for its Green field. Do not strip general worker or cache changes.
    for old, new in (
        ('if(m.returnMap){if(m.needReturnGreen&&G){const {scale:s,c,degree=2}=m.returnMap;const g=bottcherPotential(s.re*pr-s.im*pq,s.re*pq+s.im*pr,c.re,c.im,degree);if(g>0&&Number.isFinite(g))G[i]=Math.log(g);}', 'if(m.returnMap){'),
        ('const G=bottcher||m.needCoordinate||m.needReturnGreen?', 'const G=bottcher||m.needCoordinate?'),
        ("  L.returnMap=!!e.returnMap;if(L.returnMap&&cfg.mode==='potential')L.G=new Float64Array(L.W*L.H).fill(NaN);\n", ''),
        ('needReturnGreen:!!e.returnMap&&!!L.G,', ''),
        ('if((L.bottcher||L.CQ||L.returnMap)&&L.G)', 'if((L.bottcher||L.CQ)&&L.G)'),
        ('  if(L.returnMap)return NaN; // Return counts cannot stand in for native escape time.\n', ''),
    ):
        text = text.replace(old, new, 1)
    return text


def panel_without_return_comment(text):
    # This standalone doc line was updated to reflect the supported layer.
    return re.sub(r'(?m)^  // (?:layers that describe f itself \(potential, \|g\|, …\) are not defined for a return map: show an allowed one, then give the layer back|Layers with no return-map definition \(distance, coherence, …\) fall back, then restore when returning to f\.)\n',
                  '', text, count=1)


def narrow(before, after, normalize):
    return before is not None and after is not None and normalize(before) == normalize(after)


def select(paths, read=lambda path: (None, None)):
    paths = set(paths)
    if paths.intersection(ROUTING):
        return {key: True for key in KEYS}
    # Documents have no behaviour, and unit tests always run in the maths job.
    paths = {p for p in paths if not p.endswith('.md')
             and (not p.endswith('.test.cjs') or p.endswith('.browser.test.cjs'))}
    selected = set()
    if INDEX in paths:
        scripts = cache_only(*map(without_expedition_cards, read(INDEX)))
        if scripts is not None:
            # Script version changes should route like the script itself, not
            # like a structural edit to the navigation shell.
            paths.remove(INDEX)
            paths.update(scripts)
    for path in sorted(paths):
        # The Atlas feeds the markers, pickers, links and pins of the Lab.
        if path.startswith(('shared/atlas/', 'explore/mathematical-atlas/', 'explore/fractal-dictionary/', 'explore/julia-album/systems.js')):
            selected.add('atlas')
        if path.startswith('shared/atlas/'):
            selected.update(('parameters', 'stages', 'ufp'))
        if path.startswith('shared/parameters/'):
            selected.update(('parameters', 'levels', 'returns', 'atlas'))
        if path.startswith(('shared/universality/attachment-', 'shared/universality/return-field')):
            selected.add('attachments')
        if path.startswith('shared/universality/fixed-points'):
            selected.add('ufp')
        if path.startswith(('shared/universality/polynomial-gallery', 'explore/julia-album/polynomial-gallery', 'explore/julia-album/polynomials.', 'shared/universality/return-family', 'explore/universality-machine/', 'shared/field-raster.js')):
            selected.add('stages')
        if path == 'shared/universality/classes.json':
            selected.update(('stages', 'parameters', 'levels', 'returns'))
        if not path.startswith(LAB):
            continue
        name = path[len(LAB):]
        if name.startswith(('experiments/', 'experiment-runner.')):
            selected.add('experiments')
        if path == CONFIG and narrow(*read(path), config_without_return_layers):
            selected.add('returns')
            continue
        if path == ENGINE and narrow(*read(path), engine_without_return_rendering):
            selected.add('returns')
            continue
        if path == PANEL and narrow(*read(path), panel_without_return_comment):
            selected.add('returns')
            continue
        if re.match(r'(julia-album-markers|atlas-capture|family-landing|system-picker|family-kernels|geometry\.js$|screens\.html$)', name):
            selected.add('atlas')
        if name.startswith('corn-'):
            selected.add('corn')
        if re.match(r'(time-|engine\.js$|birth\.js$|lab\.js$|overlays\.js$|index\.html$|controls\.browser\.test\.cjs$)', name):
            selected.add('time')
        # Availability of every layer and three overlays: the same reach as lab.js, which used to hold it.
        if name.startswith('capabilities'):
            selected.update(('time', 'ufp', 'parameters', 'returns'))
        if name.startswith(('infinite-', 'course-catalog')):
            selected.add('infinite')
        if name.startswith('golden-bridge'):
            selected.add('golden')
        if name.startswith(('physics-dynamics', 'family-landing', 'henon-memory', 'family-kernels')):
            selected.add('physics')
        if name.startswith(('family-kernels', 'family-thumbs', 'family-presets')):
            selected.add('thumbs')
        if re.match(r'(family-kernels|family-landing|family-ui|system-picker|universal-fixed-points|pin-orbit|lab\.js$|lab-addons\.js$|overlays\.js$|index\.html$|universality-view)', name):
            selected.add('ufp')
        if name.startswith(('attachment-', 'cascade-path', 'path-viewer', 'julia-album-markers')):
            selected.add('attachments')
        if name.startswith('renormalization-stages') or name in ('tutorial-shell.js', 'index.html', 'polynomial-panel.js'):
            selected.add('stages')
        # Important-parameter journeys rely on the interactive panel/adapters,
        # but not on the separate four-stage polynomial renderer or its editor.
        if re.match(r'(important-parameters|julia-album-markers|renormalization-(?!stages)|newton-renormalization|family-ui|exponential-ui|minimap|lab-places|julia-lens|resonance-ui|path-viewer|lab\.js$|overlays\.js$|index\.html$)', name):
            # The modes test file exercises return behaviour, not registry/navigation.
            if name != 'renormalization-modes.browser.test.cjs':
                selected.add('parameters')
                # The sweep walks every family through the return levels (over two
                # minutes). Shell edits rely on smoke and the nightly run for it.
                if re.match(r'(important-parameters|renormalization-|newton-renormalization)', name):
                    selected.add('levels')
            selected.add('returns')
        if name.startswith('return-map') or name == 'engine.js':
            selected.add('returns')
    return {key: key in selected for key in KEYS}


# The expedition player. Its files also hold the scenario list, so they count as
# part of an expedition only in a PR that adds a new expedition card.
PLAYER = tuple(LAB + n for n in ('birth.js', 'native-recall.js', 'scenario-engine.js'))
EXPERIMENTS = LAB + 'experiments/catalog.json'
QUICK_UNITS = tuple(LAB + n for n in ('expedition-index.test.cjs', 'scenario-engine.test.cjs'))
CARD = re.compile(r'<(a|button)\b[^>]*?\b(?:data-expedition|id)="([^"]+)".*?</\1>', re.S)


def cards(page):
    """Expedition id -> its card markup on the landing page."""
    section = EXPEDITION_CARDS.search(page or '')
    return {m[2]: m[0] for m in CARD.finditer(section[0])} if section else {}


def browser_tests():
    return {str(p.relative_to(ROOT)): p.read_text() for p in (ROOT / LAB).glob('*.browser.test.cjs')}


def expedition(paths, read=lambda path: (None, None), tests=None):
    """The single quick job for an expedition-only PR, or None to route normally."""
    tests = browser_tests() if tests is None else tests
    paths = {p for p in paths if not p.endswith('.md')}
    if not paths:
        return None
    if paths == {EXPERIMENTS}:
        return quick_job([], [LAB + 'experiments/format.test.cjs'], [LAB + 'experiment-runner.browser.test.cjs'])
    added = {p for p in paths if p != INDEX and p.startswith((LAB, 'shared/'))
             and (lambda before, after: before is None and after is not None)(*read(p))}
    touched, new, bumped = set(), set(), set()
    before, after = read(INDEX)
    known = cards(after)
    if INDEX in paths:
        old = cards(before)
        if set(old) - set(known):
            return None  # removing an expedition is a catalog change
        new = set(known) - set(old)
        touched = {i for i in known if known[i] != old.get(i)}
        # A tag that loads one of the added files belongs to the expedition too.
        page = re.sub(r'<script\b[^>]*?\bsrc="([^"?]+)[^"]*"[^>]*></script>\n?', lambda m:
                      '' if posixpath.normpath(LAB + m[1]) in added else m[0], after or '')
        bumped = cache_only(without_expedition_cards(before), without_expedition_cards(page))
        if bumped is None:
            return None  # the page itself changed, not only cards and versions
    # An expedition "x-entry" owns x.js, x-ui.js, x.html, x.test.cjs, ...
    def owner(path):
        name = path[len(LAB):] if path.startswith(LAB) else ''
        return next((i for i in known if i.endswith('-entry')
                     and re.match(re.escape(i[:-6]) + r'[-.]', name)), None)
    for path in (paths | bumped) - {INDEX}:
        if path in added or (path in PLAYER and new):
            continue
        if path in QUICK_UNITS:
            continue
        own = owner(path)
        # Files that other suites depend on (e.g. renormalization-stages) are shared code.
        if not own or any(select([path]).values()):
            return None
        touched.add(own)
    browser = {p for p in paths if p in tests}
    for i in touched:
        mine = {p for p, source in tests.items() if f'"{i}"' in source or owner(p) == i}
        if not mine:
            return None  # normal routing reports the missing expedition test
        browser |= mine
    if not browser:
        return None
    units = {p for p in paths if p.endswith('.test.cjs') and p not in tests}
    scripts = {p for p in paths if p.endswith('.js')}
    return quick_job(scripts, units.union(QUICK_UNITS), browser)


def quick_job(scripts, units, browser):
    names = lambda files: ' '.join(shlex.quote(f) for f in sorted(files))
    steps = [f'node --check {shlex.quote(f)}' for f in sorted(scripts)]
    steps += ['node --test ' + names(units), NODE + names(browser)]
    return {'name': 'Expedition check', 'seconds': 180, 'run': ' && '.join(steps)}


def jobs(chosen):
    """The workflow matrix: one job per selected browser suite."""
    return [{'name': name, 'seconds': seconds, 'run': run}
            for key, name, seconds, run in SUITES if chosen[key]]


def git(*args):
    return subprocess.check_output(['git', *args], text=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--base', default='')
    p.add_argument('--head', default='')
    args = p.parse_args()
    if not args.base or not args.head:
        chosen, quick = select([]), None
    else:
        base = git('merge-base', args.base, args.head).strip()
        paths = git('diff', '--name-only', base, args.head).splitlines()
        def read(path):
            result = []
            for rev in (base, args.head):
                proc = subprocess.run(['git', 'show', f'{rev}:{path}'], text=True, errors='replace', capture_output=True)
                result.append(proc.stdout if proc.returncode == 0 else None)
            return tuple(result)
        quick = expedition(paths, read)
        chosen = select([] if quick else paths, read)
    print('Targeted PR suites: ' + ', '.join(k for k, v in chosen.items() if v), file=sys.stderr)
    for key, value in chosen.items():
        print(f'{key}={str(value).lower()}')
    # ensure_ascii keeps the output on one plain line; fromJSON restores the text.
    print('quick=' + str(bool(quick)).lower())
    print('suites=' + json.dumps([quick] if quick else jobs(chosen)))


if __name__ == '__main__':
    main()

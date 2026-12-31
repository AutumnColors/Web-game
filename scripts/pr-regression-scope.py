"""Route extra PR browser probes by dependency; core smoke and top three stay unconditional.

Full dispatch/nightly still uses regression-scope.py with all suites. The only
narrow exceptions for shared files are cache-version-only HTML and provably
return-map-only edits. Any other edit to the shared code retains broad coverage.
"""
import argparse
import posixpath
import re
import subprocess
import sys

LAB = 'explore/birth-of-structure-lab/'
INDEX = LAB + 'index.html'
ENGINE = LAB + 'engine.js'
CONFIG = LAB + 'lab.js'
PANEL = LAB + 'renormalization-panel.js'
KEYS = ('corn', 'time', 'infinite', 'golden', 'physics', 'parameters',
        'returns', 'stages', 'attachments', 'thumbs', 'ufp', 'atlas', 'experiments')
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
    selected = set()
    if INDEX in paths:
        scripts = cache_only(*read(INDEX))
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
            selected.update(('parameters', 'returns', 'atlas'))
        if path.startswith(('shared/universality/attachment-', 'shared/universality/return-field')):
            selected.add('attachments')
        if path.startswith('shared/universality/fixed-points'):
            selected.add('ufp')
        if path.startswith(('shared/universality/polynomial-gallery', 'explore/julia-album/polynomial-gallery', 'explore/julia-album/polynomials.', 'shared/universality/return-family', 'explore/universality-machine/', 'shared/field-raster.js')):
            selected.add('stages')
        if path == 'shared/universality/classes.json':
            selected.update(('stages', 'parameters', 'returns'))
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
            selected.add('returns')
        if name.startswith('return-map') or name == 'engine.js':
            selected.add('returns')
    return {key: key in selected for key in KEYS}


def git(*args):
    return subprocess.check_output(['git', *args], text=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--base', default='')
    p.add_argument('--head', default='')
    args = p.parse_args()
    if not args.base or not args.head:
        chosen = select([])
    else:
        base = git('merge-base', args.base, args.head).strip()
        paths = git('diff', '--name-only', base, args.head).splitlines()
        def read(path):
            result = []
            for rev in (base, args.head):
                proc = subprocess.run(['git', 'show', f'{rev}:{path}'], text=True, capture_output=True)
                result.append(proc.stdout if proc.returncode == 0 else None)
            return tuple(result)
        chosen = select(paths, read)
    print('Targeted PR suites: ' + ', '.join(k for k, v in chosen.items() if v), file=sys.stderr)
    for key, value in chosen.items():
        print(f'{key}={str(value).lower()}')


if __name__ == '__main__':
    main()

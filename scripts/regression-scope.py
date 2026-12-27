"""Conservative browser-test routing. Unknown or shared Lab files run everything."""
import sys
from pathlib import Path
L = 'explore/birth-of-structure-lab/'
A = 'explore/julia-album/'
BASE_SUITES = (
    A+'album.browser.test.cjs',
    *('explore/mathematical-atlas/'+n+'.browser.test.cjs' for n in ('atlas', 'lab')),
    *(L+n+'.browser.test.cjs' for n in (
        'mandelbrot-spatial','controls','exponential-screens','return-map',
        'exponential-parameter','basilica-tutorial','infinite-tutorial',
        'universality-tutorial','tutorial-course','ripples','isolated-tutorials','bottcher-ray','families','universality-view')),
)
ALL = tuple(dict.fromkeys((*BASE_SUITES, *sorted(str(p) for p in Path(L).glob('*.browser.test.cjs')))))

def select(paths):
    selected = set()
    def add(*names):
        selected.update(L+n+'.browser.test.cjs' for n in names)
    for path in paths:
        if path.startswith(A):
            selected.add(ALL[0])
            selected.update(ALL[1:3])
            add('exponential-screens','return-map')
            if Path(path).name in ('universality.js','album.js','index.html','store.js','selection.js'):
                add('universality-view')
            if Path(path).name in ('family-presets.json','families.js','selection.js','systems.js'):
                add('families')
            if Path(path).name in ('combinatorial.json','records.json'):
                add('controls')
        elif path.startswith(L):
            name = path[len(L):]
            if name.startswith(('julia-album-markers','julia-lens','julia-album-capture')):
                selected.add(ALL[0]); add('controls')
            elif name.startswith('family-') or name.startswith('families'):
                add('families','controls','universal-fixed-points')
            elif name.startswith('universal-fixed-points'):
                add('universal-fixed-points','pin-orbit','controls')
            elif name.startswith('pin-orbit'):
                add('pin-orbit','controls')
            elif name.startswith('universality-view'):
                add('universality-view','controls')
            elif name.startswith('return-map'):
                add('return-map','exponential-screens')
            elif name.startswith('exponential-'):
                add('exponential-screens','exponential-parameter','return-map')
            elif name == 'screens.html':
                add('exponential-screens','return-map')
            elif name.startswith('mandelbrot-spatial'):
                add('mandelbrot-spatial','controls')
            elif name.startswith('ripples'):
                add('ripples','controls')
            elif name.startswith(('bottcher-ray','bottcher-coordinates')):
                add('bottcher-ray','controls')
            elif name.startswith('yoccoz-puzzle'):
                add('controls')
            else:
                return ALL
        elif path.startswith(('explore/mathematical-atlas/', 'explore/fractal-dictionary/')):
            selected.update(ALL[1:3])
        elif path.startswith(('shared/','explore/renormalization-atlas/','.github/','scripts/','site-chrome.js')):
            return ALL
    return tuple(p for p in ALL if p in selected) or ALL

if __name__ == '__main__':
    print(' '.join(select(sys.stdin.read().splitlines())))

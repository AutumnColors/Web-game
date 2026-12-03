"""Changed-path regression routing. Run --self-test or --plan for inspection."""
import argparse, fnmatch, os, pathlib, re, subprocess, sys, time, urllib.request
from dataclasses import dataclass
B='explore/birth-of-structure-lab/'
L='explore/logistic-lab/'
P='research/planet-probe-lab/'
I='research/induction-lab/'
U='shared/universality/'
S='shared/groups/'
ROOT=pathlib.Path(__file__).resolve().parents[1]
os.chdir(ROOT)
@dataclass(frozen=True)
class Case:
    name:str
    patterns:tuple
    command:tuple
    browser:bool=False
def unit(name,path,deps):
    return Case(name,tuple(deps)+(path,),('node','--test',path))
def browser(name,pattern,deps,file=B+'controls.browser.test.cjs'):
    return Case(name,tuple(deps),('node','--test','--test-name-pattern='+pattern,file),True)
def paths(prefix,*names): return [prefix+n for n in names]
core=paths(B,'engine.js','lab.js','geometry.js','scalar-fields.js','overlays.js','julia-fields.js','lab-addons.js','vector-field-overlay.js','fractal-controls.js','oklch-addon.js','terrain-addon.js','music-addon.js')
shell=paths(B,'index.html','birth.js','light-recorder.js')+['site-chrome.js']
exp=paths(B,'birth.js','expedition-actions.js')+[U+'*']
corn=paths(B,'corn-valley.js','corn-valley-ui.js')
recon=paths(B,'corn-reconstruction.js','corn-reconstruction-ui.js')
leaf=paths(B,'corn-leaf-projection.js','corn-potential-calibration.js')
cases_birth=[
 unit('universality',U+'universality.test.cjs',[U+'*']),
 unit('expedition actions',B+'expedition-actions.test.cjs',paths(B,'expedition-actions.js','corn-valley.js')+[U+'*']),
 unit('Corn Valley math',B+'corn-valley.test.cjs',paths(B,'corn-valley.js','expedition-actions.js')+[U+'*']),
 unit('stem reconstruction math',B+'corn-reconstruction.test.cjs',paths(B,'corn-reconstruction.js')),
 unit('leaf projection math',B+'corn-leaf-projection.test.cjs',paths(B,'corn-leaf-projection.js')),
 unit('Green calibration math',B+'corn-potential-calibration.test.cjs',paths(B,'corn-potential-calibration.js')),
 unit('cycle math',B+'cycle-evolution.test.cjs',paths(B,'cycle-evolution.js')),
 unit('renormalization error math',B+'renormalization-error.test.cjs',paths(B,'renormalization-error.js')),
 unit('Böttcher math',B+'bottcher-coordinates.test.cjs',paths(B,'engine.js')),
 unit('coherence math',B+'coherence-calibration.test.cjs',paths(B,'engine.js')),
 unit('geometry math',B+'geometry.test.cjs',paths(B,'geometry.js','engine.js')),
 unit('scalar field math',B+'scalar-fields.test.cjs',paths(B,'scalar-fields.js')),
 browser('viewer shell','mobile toolbar shell|desktop camera orientation',shell+core),
 browser('geometry and scalar controls','fractal controls change geometry|shared scalar fields|automatic recursive detail',core+paths(B,'index.html')),
 browser('coherence rendering','coherence zoom settles',core+paths(B,'birth.js')),
 browser('Böttcher rendering','Böttcher selection|circular log view',core+paths(B,'index.html')),
 browser('renormalization error preview','renormalization error mobile',core+exp+paths(B,'renormalization-error.js','index.html')),
 browser('shared expedition controls','manual preview advances|mobile dictionary expedition|expedition readiness',core+exp+shell+paths(B,'cycle-addon.js','cycle-evolution.js','feigenbaum.js')),
 browser('Delta preview','Delta Lab advances',core+exp),
 browser('Corn Valley travel','Corn Valley uses the real preview|Corn Valley Perturbation|Corn Leaf stem study|Corn Valley comparison',core+exp+corn),
 browser('Alpha preview','Alpha fitted action|Alpha preview retains|Alpha Grid follows',core+exp+corn),
 browser('stem reconstruction preview','Corn Valley Reconstruction ·',core+exp+corn+recon),
 browser('leaf projection preview','Leaf projection keeps native field',core+exp+corn+recon+leaf+paths(B,'index.html')),
]
cases_logistic=[]
for name,dependencies in [
 ('reconstruction',paths(L,'reconstruction.js','reconstruction-ui.js','reconstruction.html')),
 ('directions',paths(L,'directions.js','directions-flow.js','directions-ui.js','directions.html','reconstruction.js')),
 ('residual',paths(L,'residual.js','residual-ui.js','residual.html','reconstruction.js')),
 ('slides',paths(L,'slides.js','slides-ui.js','index.html','reconstruction.js','directions.js','directions-flow.js'))]:
    test=L+name+'.test.cjs'; bt=L+name+'.browser.test.cjs'
    cases_logistic.append(unit(name+' math',test,[p for p in dependencies if p.endswith('.js') and not p.endswith('-ui.js')]))
    pattern='Logistic reconstruction ·' if name=='reconstruction' else '.*'
    cases_logistic.append(browser(name+' preview',pattern,dependencies+[bt,'site-chrome.js'],bt))
cases_logistic.append(browser('Universal Logistic links','Universal Lab links',paths(B,'index.html')+paths(L,'index.html','reconstruction.html','directions.html','residual.html','reconstruction.browser.test.cjs'),L+'reconstruction.browser.test.cjs'))
def node_case(name,file,deps): return Case(name,tuple(deps)+(file,),('node',file))
cases_public=[
 unit('group convolution',S+'convolution.test.cjs',[S+'*']),
 node_case('planet probe replay',P+'replay.mjs',paths(P,'catalog.mjs','engine.mjs','worker.mjs','index.html')),
 node_case('planet expedition',P+'expanded-test.mjs',paths(P,'expedition.mjs','algebra.mjs','catalog.mjs','engine.mjs','index.html')),
 node_case('planet atlas',P+'atlas-test.mjs',paths(P,'atlas.mjs','atlas-ui.mjs','atlas-worker.mjs','expedition.mjs','algebra.mjs','catalog.mjs','engine.mjs','index.html')),
 node_case('large Witt',P+'large-witt-test.mjs',paths(P,'large-witt.mjs','large-witt-data.mjs','engine.mjs','index.html')),
 node_case('representation transfer',P+'representation-test.mjs',paths(P,'representation-transfer.mjs','representation-ui.mjs','characters.mjs','index.html')),
 node_case('channel kernels',P+'channel-kernels-test.mjs',paths(P,'channel-kernels.mjs','channel-kernels-ui.mjs','characters.mjs','index.html')),
 node_case('direct channel',P+'direct-channel-test.mjs',paths(P,'direct-channel.mjs','direct-channel-ui.mjs','characters.mjs','index.html')),
 node_case('induction',I+'test.mjs',[I+'*.mjs',I+'index.html',S+'*']),
 Case('public registry',('public-apps.js','app-catalog.json','index.html','scripts/generate-app-catalog.py','scripts/test-public-apps.py','explore/*/index.html','research/*/index.html','explore/*/dynamics*/index.html'),('python3','scripts/test-public-apps.py')),
 Case('catalog generation',('public-apps.js','app-catalog.json','scripts/generate-app-catalog.py','scripts/test-public-apps.py','explore/*/index.html','research/*/index.html'),('python3','scripts/generate-app-catalog.py')),
]
SUITES={'birth':cases_birth,'logistic':cases_logistic,'public':cases_public}
WORKFLOWS={'birth':'.github/workflows/birth-controls-regression.yml','logistic':'.github/workflows/logistic-reconstruction.yml','public':'.github/workflows/public-apps-regression.yml'}
ROUTER='scripts/run-component-regression.py'
def matches(path,patterns): return any(fnmatch.fnmatchcase(path,p) for p in patterns)
def select(suite,changed,full=False,changed_browser_patterns=None):
    result=[]
    for case in SUITES[suite]:
        if full or any(matches(p,case.patterns) for p in changed):
            result.append(case);continue
        if suite=='birth' and case.browser and B+'controls.browser.test.cjs' in changed:
            if changed_browser_patterns is None or any(re.search(case.command[2].split('=',1)[1],t) for t in changed_browser_patterns): result.append(case)
    return result
def git(*args): return subprocess.check_output(['git',*args])
def changes():
    if os.environ.get('GITHUB_EVENT_NAME')=='workflow_dispatch': return [],True,None
    base=os.environ.get('REGRESSION_BASE','')
    if not base or not re.fullmatch(r'[a-fA-F0-9]{40}',base) or set(base)=={'0'}:
        print('No usable comparison base; selecting full suite to avoid silent coverage loss.')
        return [],True,None
    try: changed=git('diff','--name-only','--no-renames','-z',base,'HEAD').decode().strip('\0').split('\0')
    except subprocess.CalledProcessError:
        print('Comparison base unavailable; selecting full suite.')
        return [],True,None
    changed=[p for p in changed if p]
    # Test-only edits in the old combined browser file still run the edited tests.
    # If a shared helper or a deletion changes, conservatively run the whole browser file.
    names=[]
    f=B+'controls.browser.test.cjs'
    if f in changed:
        try:
            old=git('show',base+':'+f).decode().splitlines()
            new=pathlib.Path(f).read_text().splitlines()
            import difflib
            starts=[]
            for i,line in enumerate(new):
                m=re.search(r"\btest\('([^']+)'",line)
                if m: starts.append((i,m.group(1)))
            for op,a,b,c,d in difflib.SequenceMatcher(a=old,b=new,autojunk=False).get_opcodes():
                if op=='equal': continue
                if not starts or c<starts[0][0] or op=='delete':
                    names=None;break
                for j in range(c,max(c+1,d)):
                    candidates=[t for i,t in starts if i<=j]
                    if candidates: names.append(candidates[-1])
        except (OSError,subprocess.CalledProcessError,UnicodeError): names=None
    return changed,False,names
def self_test():
    def names(s,changed,**kw): return {c.name for c in select(s,changed,**kw)}
    assert names('birth',[B+'corn-leaf-projection.js'])=={'leaf projection math','leaf projection preview'}
    assert names('birth',[B+'corn-reconstruction.js'])=={'stem reconstruction math','stem reconstruction preview','leaf projection preview'}
    assert not names('public',[B+'corn-leaf-projection.js'])
    assert not names('logistic',[B+'corn-leaf-projection.js'])
    assert names('logistic',[L+'slides.js'])=={'slides math','slides preview'}
    assert names('public',[P+'characters.mjs'])=={'representation transfer','channel kernels','direct channel'}
    assert 'coherence math' in names('birth',[B+'engine.js'])
    assert 'Böttcher math' in names('birth',[B+'engine.js'])
    assert 'Corn Valley math' in names('birth',[U+'classes.json'])
    assert names('birth',[B+'controls.browser.test.cjs'],changed_browser_patterns=['Leaf projection keeps native field'])=={'leaf projection preview'}
    assert len(names('birth',[],full=True))==len(cases_birth)
    print('Component routing self-test passed.')
def run(cmd):
    print('+',' '.join(cmd),flush=True)
    subprocess.run(cmd,check=True)
def syntax(suite,changed,full):
    for p in changed:
        if not pathlib.Path(p).is_file(): continue
        belongs=(suite=='birth' and (p.startswith(B) or p.startswith(U))) or (suite=='logistic' and p.startswith(L)) or (suite=='public' and (p.startswith(P) or p.startswith(I) or p.startswith(S) or p in ('index.html','public-apps.js') or p.startswith('explore/group-')))
        if not belongs: continue
        if p.endswith(('.js','.mjs','.cjs')): run(('node','--check',p))
        elif p.endswith('.html'):
            for src in re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>',pathlib.Path(p).read_text(),re.S):
                if src.strip(): subprocess.run(['node','--check','-'],input=src,text=True,check=True)
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('suite',choices=SUITES,nargs='?')
    ap.add_argument('--self-test',action='store_true')
    ap.add_argument('--plan',action='store_true')
    ap.add_argument('--full',action='store_true')
    a=ap.parse_args();self_test()
    if not a.suite: return
    changed,full,bt=changes();full=full or a.full
    plan=select(a.suite,changed,full,bt)
    print('Changed files:',', '.join(changed) or '(none / full)')
    print('Selected components:',', '.join(c.name for c in plan) or '(none)')
    if a.plan: return
    syntax(a.suite,changed,full)
    for c in plan:
        if not c.browser: run(c.command)
    if a.suite=='public' and any(c.name=='catalog generation' for c in plan):
        run(('python3','scripts/test-public-apps.py'))
    browsers=[c for c in plan if c.browser]
    if not browsers: return
    run(('npm','install','--no-save','--package-lock=false','playwright'))
    run(('npx','playwright','install','--with-deps','chromium'))
    with subprocess.Popen([sys.executable,'-m','http.server','8765'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL) as server:
        try:
            for _ in range(50):
                try:
                    with urllib.request.urlopen('http://127.0.0.1:8765/',timeout=1): break
                except OSError: time.sleep(.2)
            else: raise RuntimeError('Regression server did not start')
            for c in browsers: run(c.command)
        finally: server.terminate()
if __name__=='__main__': main()

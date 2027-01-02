'use strict';
/* The shared resolver must decide exactly as the separate rules did before it. `legacy` is those rules, copied verbatim from main at
   446e219 (30 December 2026) and never updated together with capabilities.js: a deliberate change of availability belongs in EXCEPTIONS. */
const test=require('node:test'), assert=require('node:assert/strict'), N=require('./capabilities-node.cjs');
const D=N.deps(), F=D.families, X=N.create(), G=require('./geometry.js');
const legacy=(()=>{
  const {layerAllowed,isGeometry,coordinateMode,coordinateSpaceSupported}=D, OrbitHistory=D.orbitHistory, FibonacciReturn=D.fibonacciReturn, FamilyKernels=F, RETURN_MAP_LAYERS=['none','escape','binary','potential','sens','waves','ridges','ridgephase','ridgemagnitude','phase'], M={MAX_DEGREE:64};
  const isReturnMap=c=>c.fractal==='julia'&&!!c.returnMap;
  function allowedFor(c,m){if(OrbitHistory.isMode(m))return layerAllowed(c.fractal,m)&&OrbitHistory.supports(c);if(m==='none')return !isGeometry(c.fractal)&&!['even','angle','split'].includes(c.degreeLens);if(m==='firstReturn')return !!FibonacciReturn.spec(c);if((m==='hbasin'||m==='htime')&&!FamilyKernels.isHMap(c))return false;return (!['even','angle','split'].includes(c.degreeLens)||m==='escape')&&(!coordinateMode(m)||coordinateSpaceSupported(c))&&layerAllowed(c.fractal,m)&&(!isReturnMap(c)||RETURN_MAP_LAYERS.includes(m))&&(!FamilyKernels.returnOf(c)||FamilyKernels.RETURN_LAYERS.has(m));}
  function contours(cfg){
    const cmp=()=>cfg.mode==='compare';
    if(cfg.polar||cfg.bottcher||cfg.expCoord||cfg.relativeBranch||cmp()||['even','angle','split'].includes(cfg.degreeLens))return false;
    if(cfg.fractal==='julia')return Number.isInteger(cfg.juliaPower)&&cfg.juliaPower>=2&&cfg.juliaPower<=16;
    return ['sine','cubic','general','universality','anti','tangent','mcmullen','rational','composition','newton'].includes(cfg.fractal);
  }
  const cycles=c=>c.fractal==='julia'&&Number.isInteger(c.juliaPower)&&c.juliaPower>=2&&c.juliaPower<=M.MAX_DEGREE&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord&&!c.degreeMode&&!c.returnMap&&!c.renorm;
  const bands=c=>c.fractal==='julia'&&c.juliaPower===2&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord&&!c.clean&&!c.degreeMode;
  return {allowedFor,contours,cycles,cyclesDrawn:c=>cycles(c)&&!c.clean,bands};
})();
const EXCEPTIONS=[];   // none in Milestone A
const planes=[...Object.keys(G.SPACE_REGISTRY),...Object.keys(G.GEOMETRIC)], C=(re,im=0)=>({re,im});
const base=(fractal,x={})=>({fractal,mode:'escape',panels:['escape','sens','waves','phase'],juliaPower:2,power:3,seed:C(-1.4),fk:F.defaults(),...x});
// a family return map is recognised only with its own key
const returned=c=>{ const d={...c}; d.renorm={key:F.returnKey(d),period:2,q:C(.1),scale:C(.5)}; return d; };
const FIB={juliaPower:2,seed:C(-1.8705286321646448),pathClock:{rule:'fibonacci',degree:2,re:-1.8705286321646448,im:0,p:1,q:2,maxLevel:9}};
const fib=(()=>{ for(const period of [2,3,5,8,13,21]){ const c=base('julia',{...FIB,returnMap:{c:C(FIB.seed.re),degree:2,period,scale:C(.3)}}); if(D.fibonacciReturn.spec(c))return c; } return null; })();
const subsets=(keys,values={})=>keys.reduce((all,k)=>all.flatMap(o=>[o,{...o,[k]:values[k]??true}]),[{}]);

test('every layer on every plane: same answer as the previous rule',()=>{
  const modes=[...N.modes().filter(m=>m!=='frate'),'notALayer']; assert.ok(modes.length>=100,String(modes.length)); let n=0, h=0; const seen={true:0,false:0};
  for(const f of planes){
    const kernel=F.SPACES[f], states=[];
    for(const x of subsets(['bottcher','expCoord','polar','clean']))for(const degreeLens of [undefined,'radial','even','angle','split'])states.push(base(f,{...x,degreeLens}));
    if(f==='julia'){ for(const juliaPower of [2,2.5,3,10,11,16,17,64,'2',undefined])for(const returnMap of [null,{c:C(-1.4),degree:2,period:4,scale:C(.2)}])states.push(base(f,{juliaPower,returnMap}),base(f,{juliaPower,returnMap,renorm:{period:2}})); if(fib)states.push(fib,{...fib,degreeLens:'split'}); }
    if(kernel?.kind==='dynamical')for(const c of [base(f)]){ const r=returned(c); states.push(r,{...r,degreeLens:'even'}); }
    if(f==='universality'){ const h=base(f); h.fk.universality={...h.fk.universality,model:'unstable-h'}; states.push(h,returned(h)); }
    if(f==='mcmparam'||f==='mcmullen'){ const s=base(f); s.fk.mcmullen={...s.fk.mcmullen,slice:'c',c:C(.1),lambda:C(0)}; states.push(s); }
    for(const c of states)for(const m of modes){ const was=!!legacy.allowedFor(c,m), now=X.available(c,'layer:'+m); if(was!==now&&!EXCEPTIONS.includes(f+':'+m))assert.fail(f+' '+m+': '+was+' → '+now+' '+JSON.stringify({...c,fk:0})); seen[was]++; n++; h+=was&&m==='hbasin'; }
  }
  assert.ok(seen.true>10000&&seen.false>10000,JSON.stringify(seen)); assert.ok(n>200000,String(n)); assert.ok(h>0,'the H layers were reached');
});
test('the three overlays: same answer as the previous rules, in every combination of states',()=>{
  const count={contours:[0,0],cycles:[0,0],bands:[0,0]}, tick=(k,v)=>count[k][+v]++;
  const flags=subsets(['polar','logPolar','bottcher','expCoord','clean','degreeMode','relativeBranch','returnMap','renorm'],{degreeMode:'continuous',relativeBranch:1,returnMap:{c:C(-1.4),degree:2,period:2,scale:C(.4)},renorm:{period:2}});
  for(const f of planes)for(const juliaPower of f==='julia'?[2,2.5,3,1,0,-2,10,16,17,64,65,NaN,'2',undefined]:[2])for(const mode of ['escape','compare'])for(const degreeLens of [undefined,'even','angle','split'])for(const x of flags){
    const c={fractal:f,juliaPower,mode,degreeLens,...x}, why=()=>JSON.stringify(c);
    const r=legacy.contours(c), p=legacy.cycles(c), b=legacy.bands(c);
    assert.equal(X.available(c,'overlay:returnContours'),r,why()); assert.equal(X.drawn(c,'overlay:returnContours'),r&&!c.clean,why());
    assert.equal(X.available(c,'overlay:periodicCycles'),p,why()); assert.equal(X.drawn(c,'overlay:periodicCycles'),legacy.cyclesDrawn(c),why());
    assert.equal(X.drawn(c,'overlay:chaoticBands'),b,why());
    assert.equal(X.offered(c,'overlay:returnContours'),r); assert.equal(X.offered(c,'overlay:periodicCycles'),f==='julia'); assert.equal(X.offered(c,'overlay:chaoticBands'),f==='julia'&&juliaPower===2);
    tick('contours',r); tick('cycles',p); tick('bands',b);
  }
  for(const [k,[off,on]] of Object.entries(count))assert.ok(on>=8&&off>1000,k+' '+off+' '+on);
});
test('restrictions that must not disappear, written out by hand',()=>{
  const j=x=>base('julia',x), table=[
    // configuration, contours, cycles, bands
    ['quadratic Julia',j({}),1,1,1],['degree 16',j({juliaPower:16}),1,1,0],['degree 17',j({juliaPower:17}),0,1,0],['degree 65',j({juliaPower:65}),0,0,0],['half-integer degree',j({juliaPower:2.5}),0,0,0],
    ['return map',j({returnMap:{c:C(-1.4),degree:2,period:2,scale:C(.4)}}),1,0,1],['log-polar flag alone',j({logPolar:true}),1,0,0],['polar',j({polar:true}),0,0,0],['Böttcher',j({bottcher:true}),0,0,0],['comparison',j({mode:'compare'}),0,1,1],
    ['Mandelbrot',base('mandelbrot'),0,0,0],['sine',base('sine'),1,0,0],['sine parameter plane',base('sineparam'),0,0,0],['McMullen',base('mcmullen'),1,0,0],['Joukowsky',base('joukowski'),0,0,0],['Hénon',base('henon'),0,0,0],['elliptic',base('elliptic'),0,0,0],['exponential inversion',base('expinversion'),0,0,0],['Koch',base('koch'),0,0,0]];
  for(const [name,c,...want] of table)assert.deepEqual(['returnContours','periodicCycles','chaoticBands'].map(k=>+X.available(c,'overlay:'+k)),want,name);
  assert.ok(F.SPACES.sineparam,'the parameter plane above exists');
  assert.equal(X.available(base('mandelbrot'),'layer:externalRays'),true); assert.equal(X.available(j({}),'layer:externalRays'),false); assert.equal(X.available(base('sine'),'layer:froot'),false); assert.equal(X.available(j({juliaPower:11}),'layer:orbitTime'),false);
  assert.ok(fib,'a verified Fibonacci return'); assert.equal(X.available(fib,'layer:firstReturn'),true);
});
test('an unavailable answer always has a reason, an available one an adapter; unknown names are refused',()=>{
  for(const f of planes)for(const id of [...N.modes().map(m=>'layer:'+m),...X.overlays])for(const c of [base(f),base(f,{degreeLens:'even'})]){ const r=X.resolve(c,id); if(r.status==='available')assert.ok(r.adapterId&&!r.reason,f+id); else{ assert.equal(r.status,'unavailable'); assert.ok(r.reason.length>10,f+id); } }
  for(const id of ['','layer:','overlay:','overlay:toString','overlay:pathFinder','renormalization','x:escape'])assert.equal(X.available(base('julia'),id),false,id);
});
test('the resolver is pure: the configuration is not changed',()=>{
  const c=returned(base('sine')), before=JSON.stringify(c); for(const id of ['layer:waves','layer:firstReturn',...X.overlays])X.resolve(c,id); assert.equal(JSON.stringify(c),before);
});
test('the viewer and the three overlays ask the resolver and keep no private copy of the rules',()=>{
  const read=f=>require('node:fs').readFileSync(require.resolve('./'+f),'utf8');
  assert.match(read('lab.js'),/function allowedFor\(c,m\)\{return Capabilities\.available\(c,'layer:'\+m\);\}/);
  for(const f of ['return-contour-overlay.js','periodic-cycles-overlay.js','chaotic-band-overlay.js']){ const t=read(f); assert.match(t,/Capabilities\.drawn\(/,f); assert.doesNotMatch(t,/juliaPower>=|\.bottcher|\.expCoord|\.degreeMode/,f); }
  const page=read('index.html'), at=s=>page.indexOf(s); assert.ok(at('src="capabilities.js')>0&&at('src="capabilities.js')<at('src="lab.js'));
});

test('renormalization tool uses a declared provider and preserves explicit experimental and spatial modes',()=>{
  const A=require('./renormalization-adapters.js'),id='tool:renormalization';
  for(const [c,status,modes] of [
    [base('julia'),'available',['time','space']],
    [base('julia',{juliaPower:17}),'unavailable',[]],
    [base('mandelbrot'),'unavailable',[]],
    [base('mcmparam'),'unavailable',[]],
    [base('sine'),'available',['time','space']],
    [base('tangent'),'experimental',['time','space']],
    [base('general'),'experimental',['time','space']],
    [base('expinversion'),'available',['space']],
    [base('henon'),'available',['space']]
  ]){
    const r=X.resolve(c,id);assert.equal(r.status,status,c.fractal);assert.deepEqual(r.modes,modes,c.fractal);
    assert.equal(X.available(c,id),status!=='unavailable');assert.equal(X.offered(c,id),status!=='unavailable');
    if(status==='unavailable')assert.ok(r.reason);
  }
  const old=A.RULES.sine,c=base('sine'),before=JSON.stringify(c);
  try{delete A.RULES.sine;assert.equal(X.offered(c,id),false);assert.match(X.resolve(c,id).reason,/No renormalization provider/);}
  finally{A.RULES.sine=old;}
  assert.equal(X.offered(c,id),true);assert.equal(JSON.stringify(c),before);
});

test('Path Finder capability preserves the old degree and active Julia-session gate',()=>{
  const old=(c,{session,started,modular,expedition,recording})=>{
    if(!started||modular||c.polar||c.logPolar||c.bottcher||c.expCoord||c.clean||c.mode==='compare'||expedition||recording)return 0;
    if(session?.julia&&c.fractal==='julia'&&c.juliaPower===session.d&&session.family!=='joukowski')return session.d;
    if(c.fractal==='joukowskiparam'||session?.julia&&session.family==='joukowski'&&c.fractal==='joukowski')return (c.fk?.joukowski?.n||1)===1?2:0;
    return c.fractal==='mandelbrot'?2:c.fractal==='multibrot'?c.power:0;
  };
  const sessions=[null,{julia:true,d:2,family:'quadratic'},{julia:true,d:3,family:'polynomial:3'},{julia:true,d:2,family:'joukowski'},{julia:false,d:2,family:'quadratic'}];
  const contexts=[{started:false},{started:true},{started:true,modular:true},{started:true,expedition:true},{started:true,recording:true}];
  for(const f of planes)for(const flags of [{},{polar:true},{logPolar:true},{bottcher:true},{expCoord:true},{clean:true},{mode:'compare'}])for(const n of [1,2])for(const juliaPower of [2,3])for(const session of sessions)for(const ctx of contexts){
    const c=base(f,{...flags,juliaPower});c.fk.joukowski.n=n;
    const context={...ctx,session},expected=old(c,context),r=X.resolve(c,'tool:pathFinder',context);
    assert.equal(r.degree,expected,f);assert.equal(X.available(c,'tool:pathFinder',context),!!expected,f);
    if(!expected)assert.ok(r.reason);else assert.ok(r.adapterId);
  }
});
test('external rays and Yoccoz preserve the existing plane and chart restrictions',()=>{
  const R=require('./parameter-rays.js'),reference=C(0,1);
  for(const f of planes)for(const d of [1,2,3,10,11,2.5])for(const fields of [{},{returnMap:{}},{polar:true},{logPolar:true},{bottcher:true},{mode:'compare'}])for(const seed of [reference,C(0,.9)]){
    const c=base(f,{juliaPower:d,seed,...fields});
    const rays=f==='mandelbrot'||f==='julia'&&!c.returnMap&&Number.isInteger(d)&&d>=2&&d<=10;
    const puzzle=f==='julia'&&d===2&&!c.returnMap&&!c.polar&&!c.bottcher&&!c.logPolar&&c.mode!=='compare'&&Math.abs(seed.re-reference.re)<1e-12&&Math.abs(seed.im-reference.im)<1e-12;
    assert.equal(X.available(c,'tool:externalRays'),rays);assert.equal(R.supportsConfig(c),rays);
    assert.equal(X.available(c,'tool:yoccoz',{reference}),puzzle);
  }
  assert.equal(X.available(base('julia',{seed:reference}),'tool:yoccoz'),false,'no provider reference, no puzzle');
});

test('instrument projection preserves every native mode and the capability gate',()=>{
  const I=require('./instruments.js');
  const ids=N.modes();
  const modes=ids.map(v=>({v,t:v}));
  const groups=new Set(I.GROUPS.map(([id])=>id).concat('legacy'));
  for(const f of planes){
    const c=base(f);
    const rows=I.catalog(modes,m=>X.available(c,'layer:'+m));
    assert.deepEqual(rows.map(r=>r.id),ids.filter(m=>X.available(c,'layer:'+m)));
    for(const r of rows)assert.ok(groups.has(r.group),r.id);
    for(const g of I.groups(rows))assert.ok(rows.some(r=>r.group===g[0]));
  }
  for(const id of ['jointmag','jointphase','vdiv','vcurl'])assert.equal(I.describe(id).group,'legacy');
  assert.equal(I.describe('none').group,'none');
  assert.notEqual(I.describe('fftle').observable,I.describe('fradius').observable);
  assert.notEqual(I.describe('fsph').time,I.describe('fratsph').time);
  assert.notEqual(I.describe('phase').encoding,I.describe('faxis').encoding);
  assert.notEqual(I.describe('waves').mask,I.describe('sens').mask);
  assert.equal(I.describe('fregions').observable,I.describe('fradius').observable);
  const ridges=['ridges','ridgephase','ridgemagnitude'].map(I.describe);
  assert.equal(I.candidates(ridges,ridges[0],'encoding','Phase').id,'ridgephase');
  assert.equal(I.candidates(ridges,ridges[1],'encoding','Magnitude').id,'ridgemagnitude');
  assert.equal(I.candidates(ridges,ridges[0],'metric','Spherical'),null);
});

test('Adding clock is offered only in native Cartesian quadratic Feigenbaum geometry',()=>{
  const c=base('julia',{seed:C(D.feigenbaumCenter)}),id='overlay:addingClock';
  assert.equal(X.offered(c,id),true);assert.equal(X.drawn(c,id),true);
  assert.equal(X.drawn({...c,clean:true},id),false);assert.equal(X.offered({...c,clean:true},id),true);
  for(const change of [{seed:C(-1)},{seed:C(D.feigenbaumCenter,0.001)},{juliaPower:4},{fractal:'mandelbrot'},{polar:true},{bottcher:true},{logPolar:true},{expCoord:true},{returnMap:{}},{renorm:{}},{degreeMode:'continuous'},{degreeLens:'split'},{mode:'compare'}]){
    assert.equal(X.offered({...c,...change},id),false,JSON.stringify(change));
    assert.equal(X.drawn({...c,...change},id),false,JSON.stringify(change));
  }
});

test('principal layer recommendations are eligible and signed rate has an explicit native-map gate',()=>{
 const I=require('./instruments.js'), modes=N.modes().map(v=>({v,t:v}));
 for(const f of planes){
  const c=base(f), rows=I.catalog(modes,m=>X.available(c,'layer:'+m)), picks=I.primary(rows,c);
  assert.ok(picks.length<=6,f); assert.equal(new Set(picks.map(r=>r.id)).size,picks.length);
  for(const r of picks)assert.ok(X.available(c,'layer:'+r.id),f+':'+r.id);
  if(F.SPACES[f])assert.equal(X.available(c,'layer:frate'),X.available(c,'layer:fftle'),f);
  for(const m of ['mandelPeriod','mandelMultiplier'])assert.equal(X.available(c,'layer:'+m),f==='mandelbrot',f+m);
 }
 assert.ok(X.available(base('julia'),'layer:frate'));
 assert.ok(X.available(base('mandelbrot'),'layer:frate'));
 assert.ok(X.available(base('multibrot'),'layer:frate'));
 for(const c of [base('julia',{juliaPower:2.5}),base('julia',{returnMap:{period:2}}),base('julia',{degreeLens:'even'}),returned(base('sine'))])assert.equal(X.available(c,'layer:frate'),false);
 assert.equal(I.describe('frate').group,'stability');
 assert.deepEqual(I.primary(I.catalog(modes,m=>X.available(base('mandelbrot'),'layer:'+m)),base('mandelbrot')).map(r=>r.id).slice(0,4),['escape','frate','mandelMultiplier','mandelPeriod']);
});

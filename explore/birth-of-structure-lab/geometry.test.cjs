const assert=require('node:assert/strict');const {geometrySample:s,GEOMETRIC,layerAllowed}=require('./geometry.js');for(const [f,x,y,d,w] of [["carpet",0,0,4,0],["carpet",-0.49,-0.49,3,1],["dust",0,-0.4,4,0],["gasket",0,0,4,0],["gasket",0,0.55,3,1],["koch",0,0,4,1],["koch",0,-0.5,0,0],["koch",0,-0.5,1,1],["koch",0.9,0.9,7,0],["tree",0,-0.5,7,1],["tree",1.9,1.9,7,0]])assert.equal(s(f,x,y,d)[0],w);for(const f of Object.keys(GEOMETRIC)){assert.ok(layerAllowed(f,'construction'));assert.ok(!layerAllowed(f,'sens'));for(let j=1;j<=8;j++)for(let i=0;i<80;i++){const x=Math.sin(i*12.23)*1.2,y=Math.cos(i*2.17)*1.2,a=s(f,x,y,j),b=s(f,x,y,j+1);assert.ok(a[1]>=0&&a[1]<=j);assert.ok(f==='koch'||f==='tree'?a[0]<=b[0]:a[0]>=b[0]);}}console.log('Geometry checks passed');
const fs=require('node:fs'),vm=require('node:vm');const source=fs.readFileSync(__dirname+'/engine.js','utf8');const worker=source.match(/const WORKER_SRC=`([\s\S]*?)`;/)[1];const geo=s.toString();for(const f of [...Object.keys(GEOMETRIC),null]){let result;const ctx={postMessage:m=>result=m};vm.createContext(ctx);vm.runInContext(geo+'\n'+worker,ctx);ctx.onmessage({data:{W:40,y0row:0,rows:40,or:-1,oi:1,exr:.05,exi:0,eyr:0,eyi:-.05,maxIt:32,kind:f?2:0,pw:2,kr:0,ki:0,R2:4,stopMode:'outward',needD:false,needDLD:false,geometry:f,geometryDepth:6}});assert.equal(result.T.length,1600);assert.ok(result.T.some(x=>x===65535));assert.ok(result.T.some(x=>x!==65535));}console.log('Worker integration passed');

const {geometryParameters}=require('./geometry.js');for(const [f,key,v1,v2] of [['koch','kochHeight',.25,1],['tree','treeAngle',10,70],['tree','treeRatio',.4,.72],['tree','treeThickness',.015,.09],['carpet','carpetGrid',3,7],['gasket','gasketRatio',.25,.5],['dust','dustRatio',.15,.49]]){let diff=0;for(let i=0;i<60;i++)for(let j=0;j<60;j++){const x=(i-29.5)/30,y=(j-29.5)/30;if(s(f,x,y,4,{[key]:v1})[0]!==s(f,x,y,4,{[key]:v2})[0])diff++;}assert.ok(diff>0,key);assert.ok(Number.isFinite(geometryParameters({fractal:f,[key]:Infinity})[key]));}console.log('All seven shape parameters change sampled geometry');

const {geometryDepth:adaptiveDepth,geometryMinWidth}=require('./geometry.js');for(const f of ['koch','tree','carpet','gasket','dust']){const c={fractal:f,geometryDepth:0};assert.ok(adaptiveDepth(c,.01,400)>=adaptiveDepth(c,1,400));assert.ok(geometryMinWidth(c)>0);assert.equal(adaptiveDepth({...c,geometryDepth:2},1e-20,400),2);assert.equal(geometryMinWidth({...c,geometryDepth:2}),0);}console.log('Adaptive depth checks passed');

const {DYNAMICAL_FAMILIES,SPACE_REGISTRY}=require('./geometry.js');
// Registered families: the two originals keep their place and order; the kernel families follow, the universal fixed points last.
assert.deepEqual(DYNAMICAL_FAMILIES.map(f=>f.id),['polynomial','exponential','rational','joukowski','composition','sine','mcmullen','tangent','newton','feignewton','moonshine','elliptic','anti','cubic','general','zeta','universality','henon','ikeda','feigenbaumfp','feigenbaum4fp','feigenbaum6fp','feigenbaum12fp','gskfp']);
for(const f of DYNAMICAL_FAMILIES){
 assert.equal(f.spaces.some(s=>s.space==='parameter'),!['universality','zeta','feigenbaumfp','feigenbaum4fp','feigenbaum6fp','feigenbaum12fp','gskfp'].includes(f.id));
 assert.ok(f.spaces.some(s=>s.space==='dynamical'));
 for(const s of f.spaces){
  assert.equal(SPACE_REGISTRY[s.id].family,f.id);
  assert.ok(layerAllowed(s.id,s.defaultLayer));
  if(s.julia)assert.equal(SPACE_REGISTRY[s.julia].family,f.id);
 }
}
assert.ok(layerAllowed('mandelbrot','mandelLayers'));
// kernel-family layers belong to their families only
for(const m of ['fcycle','fbasin','froot','fsph','fradius','fdisagree'])for(const f of ['mandelbrot','multibrot','julia','expparam','exponential','koch'])assert.ok(!layerAllowed(f,m),f+' '+m);
assert.ok(layerAllowed('sine','waves')&&layerAllowed('newtonparam','froot')&&!layerAllowed('sine','froot'));
assert.ok(!layerAllowed('julia','mandelLayers'));
assert.ok(layerAllowed('expparam','xperiodic'));
assert.ok(!layerAllowed('expparam','xdrift'));
assert.ok(layerAllowed('exponential','xdrift'));


assert.ok(layerAllowed('composition','fperiod'));
assert.ok(layerAllowed('composition','fbasin'));
assert.ok(layerAllowed('compositionparam','fperiod'));

assert.ok(layerAllowed('mandelbrot','externalRays'));
for(const f of [...Object.keys(SPACE_REGISTRY),...Object.keys(GEOMETRIC)])if(f!=='mandelbrot')assert.ok(!layerAllowed(f,'externalRays'),f);

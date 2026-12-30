'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const O=require('./orbit-history.js'),L=require('./layer-legend.js'),{layerAllowed}=require('./geometry.js');
const j=O.prepare({family:'joukowski',cr:-1,ci:0});
const p=O.prepare({family:'polynomial',degree:2,cr:-1,ci:0});
const inspect=(s,x,y,N=300)=>O.inspect(s,x,y,N);
test('Joukowsky: two seeds near the pole have different eventual destinations',()=>{
  assert.equal(j.cycles[0].period,1);
  const a=inspect(j,2.5524,-1.8146),b=inspect(j,2.5475,1.7378),c=inspect(j,2.582,1.707);
  assert.equal(a.destination,2);assert.equal(a.step,5);assert.equal(a.journey,6);
  assert.equal(b.destination,2);assert.equal(b.step,27);assert.equal(b.journey,6);
  assert.equal(c.destination,1);assert.equal(c.journey,10);assert.equal(c.cycle.period,1);
  assert.deepEqual(c.events.slice(0,3).map(e=>e.region),['pole neighborhood','distant region','critical neighborhood']);
  assert.equal(inspect(j,4.009,.24).destination,1);
  const d=inspect(j,10.865,2.692);assert.equal(d.destination,2);assert.ok(!d.events.some(e=>e.region==='pole neighborhood'));
});
test('real parameters preserve conjugacy, including the ordered journey and time',()=>{
  for(const s of [p,j])for(const [x,y] of [[2.5524,1.8146],[2.5475,1.7378],[2.582,1.707],[.3,.1],[-.7,.1],[4,.2]]){
    assert.deepEqual(inspect(s,x,y),inspect(s,x,-y));
  }
});
test('exact pole, finite large excursions, and unresolved budgets stay distinct',()=>{
  assert.equal(inspect(j,0,0).journey,9);assert.equal(inspect(j,0,0).step,1);
  assert.equal(inspect(j,0,0,0).destination,0);
  assert.equal(inspect(j,2.582,1.707,5).destination,0);
  assert.equal(inspect(j,2.582,1.707,300).destination,1);
  assert.equal(inspect(j,NaN,0).destination,3);
  const zero=O.prepare({family:'joukowski',cr:0,ci:0});assert.equal(inspect(zero,2,0).destination,2);assert.equal(inspect(zero,-2,0).destination,2);
});
test('native polynomial attracts a verified period-two orbit, but not its repelling fixed point',()=>{
  assert.equal(p.cycles.length,1);assert.equal(p.cycles[0].period,2);
  assert.equal(inspect(p,0,0).destination,1);assert.equal(inspect(p,0,0).step,0);
  assert.equal(inspect(p,3,0).destination,2);
  const rep=(1-Math.sqrt(5))/2;assert.equal(inspect(p,rep,0,12).destination,0);
  const no=O.prepare({family:'polynomial',degree:2,cr:.3,ci:0});assert.equal(no.cycles.length,0);
  assert.equal(inspect(no,0,0,1000).destination,2);
});
test('worker samples and pin reports agree; all three layers read one buffer',()=>{
  const buf=new Uint16Array(8),s=O.sampler(j);
  s.sample(2.5524,-1.8146,300,buf,0);s.sample(2.582,1.707,300,buf,4);
  assert.deepEqual([...buf],[2,6,5,0,1,10,18,1]);
  const lut=Uint32Array.from({length:1024},(_,i)=>0xff000000+i);
  for(const m of O.MODES){const result=O.colorize(buf,m.v,300,lut,new Uint32Array(2));assert.notEqual(result[0],result[1]);}
  assert.equal(L.css(O.colorize(buf,'orbitDestination',300,lut,new Uint32Array(2))[0]),O.DEST[2][0]);
});
test('history layers are native dynamical layers, never parameter plane layers',()=>{
  for(const {v} of O.MODES){
    for(const f of ['julia','joukowski'])assert.equal(layerAllowed(f,v),true);
    for(const f of ['mandelbrot','multibrot','joukowskiparam','sine'])assert.equal(layerAllowed(f,v),false);
  }
  assert.equal(O.supports({fractal:'julia',juliaPower:2}),true);
  assert.equal(O.supports({fractal:'julia',juliaPower:2,returnMap:{period:2}}),false);
  assert.equal(O.supports({fractal:'julia',juliaPower:1.5}),false);
});
test('legend uses the same categorical colors and the actual time range; no pole routes in polynomials',()=>{
  const lut=Uint32Array.from({length:1024},(_,i)=>0xff000000+i);
  const describe=(mode,history)=>L.describe({mode,definition:O.MODES.find(m=>m.v===mode),history,budget:300,palette:{seq:lut,cyc:lut}});
  assert.deepEqual(describe('orbitDestination',j).entries,O.DEST);
  assert.ok(describe('orbitJourney',j).entries.some(([_,t])=>t==='Pole → distant → critical'));
  assert.ok(!describe('orbitJourney',p).entries.some(([_,t])=>/pole/i.test(t)));
  const time=describe('orbitTime',j);assert.deepEqual(time.ramps[0].ends,['0','300']);assert.equal(time.ramps[0].colors[0],L.css(lut[0]));assert.equal(time.ramps[0].colors.at(-1),L.css(lut[1023]));
});
test('actual worker strip transfers orbit history without interpreting it as escape data',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const src=fs.readFileSync(require.resolve('./engine.js'),'utf8').match(/const WORKER_SRC=`([\s\S]*?)`;/)[1];
  let result,transfer;const ctx={postMessage:(q,t)=>{result=q;transfer=t;}};ctx.self=ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require.resolve('./orbit-history.js'),'utf8')+'\n'+src,ctx);
  ctx.onmessage({data:{tag:'main',W:1,rows:1,y0row:0,or:2.582,oi:1.707,exr:0,exi:0,eyr:0,eyi:0,kind:1,pw:2,kr:-1,ki:0,R2:4,maxIt:300,needD:false,needDLD:false,stopMode:'outward',orbitHistory:j,fam:{nch:6}}});
  assert.deepEqual(Array.from(result.OH),[1,10,18,1]);assert.equal(result.T[0],65535);assert.ok(Number.isNaN(result.F[0]));assert.ok(transfer.includes(result.OH.buffer));assert.equal(result.K,null);assert.equal(result.Y,null);
});

test('Joukowsky viewer-only layers survive generation and reading of deep links without becoming kernel colorize modes',()=>{
 const FK=require('./family-kernels.js');
 for(const {v} of O.MODES){
   assert.equal(FK.viewerLayerAllowed('joukowski',v),true);
   assert.equal(FK.viewerLayerAllowed('joukowskiparam',v),false);
   assert.equal(FK.SPACES.joukowski.layers.includes(v),false);
   assert.equal(FK.MODE_IDS.has(v),false);
   const q=Object.fromEntries(new URLSearchParams(FK.hashFor('joukowski',{c:{re:-1,im:0}},{layer:v,iterations:40})));
   assert.equal(q.m,v);assert.equal(q.it,'40');
   const cfg=FK.fromHash(q,{fractal:q.f,mode:q.m,fk:FK.defaults()});
   assert.equal(cfg.mode,v);assert.deepEqual(cfg.fk.joukowski.c,{re:-1,im:0});
   assert.equal(FK.fromHash({...q,f:'joukowskiparam'},{fractal:'joukowskiparam',mode:v,fk:FK.defaults()}).mode,'fjoukportrait');
 }
});

test('Higher Joukowsky exponents distinguish the two critical-value orbits',()=>{
  for(let n=2;n<=5;n++){
    const p=O.prepare({family:'joukowski',degree:n,cr:-1,ci:0});
    assert.equal(O.inspect(p,1,0,40).destination,1);
    assert.equal(O.inspect(p,Math.cos(Math.PI/n),Math.sin(Math.PI/n),40).destination,2);
    assert.equal(O.inspect(p,-5,0,40).destination,2);
    assert.equal(O.parameters({fractal:'joukowski',fk:{joukowski:{n,c:{re:-1,im:0}}}}).degree,n);
  }
});

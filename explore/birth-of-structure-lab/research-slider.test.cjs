'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),R=require('./research-slider.js');
const spec=R.descriptor({id:'pole-strength',key:'b',kind:'log-magnitude',min:-4,max:0,step:.01,initial:-2,zero:true,phase:Math.PI/3});
const phase=R.descriptor({id:'spiral-phase',key:'a',kind:'phase',min:-Math.PI,max:Math.PI,step:.01,initial:0});
const near=(a,b)=>assert.ok(Math.hypot(a.re-b.re,a.im-b.im)<1e-14);
test('log magnitude changes only the promoted direction, including exact-zero restoration of complex phase',()=>{
 const original={n:3,m:2,a:{re:1,im:0},b:{re:.003,im:.004},c:{re:-1,im:0}};
 const seen=R.observe(spec,original);
 const moved=R.setPosition(spec,original,-1,seen);
 near(moved.b,{re:.06,im:.08});
 assert.deepEqual({...moved,b:original.b},original);
 const zero=R.setZero(spec,original,true,seen);
 assert.deepEqual(zero.b,{re:0,im:0});
 assert.deepEqual(R.setZero(spec,zero,false,R.observe(spec,zero,seen)),original);
 assert.deepEqual(original.b,{re:.003,im:.004});
 const fresh=R.setZero(spec,zero,false);
 near(fresh.b,{re:.005,im:Math.sqrt(3)*.005});
 assert.throws(()=>R.setPosition(spec,zero,-2,seen),/Restore/);
});
test('phase direction preserves the exact mathematical magnitude and does not expose a zero switch',()=>{
 const p={a:{re:.87,im:0},b:{re:1,im:0},n:1,m:1};
 const next=R.setPosition(phase,p,Math.PI/6);
 near(next.a,{re:.87*Math.sqrt(3)/2,im:.435});
 assert.ok(Math.abs(Math.hypot(next.a.re,next.a.im)-.87)<1e-15);
 assert.deepEqual(next.b,p.b);assert.deepEqual(p.a,{re:.87,im:0});
 assert.throws(()=>R.setZero(phase,p,true),/no exact-zero/);
 assert.throws(()=>R.observe(phase,{a:{re:0,im:0}}),/nonzero/);
});
test('out-of-range current values are surfaced without modifying them; bad input is refused',()=>{
 const p={b:{re:2,im:1}};
 const s=R.observe(spec,p);assert.equal(s.outside,true);assert.equal(s.position,0);
 assert.deepEqual(R.setZero(spec,R.setZero(spec,p,true,s),false,s),p);
 assert.throws(()=>R.setPosition(spec,p,1),/outside/);
 assert.throws(()=>R.observe(spec,{b:{re:Infinity,im:0}}),/finite complex/);
 assert.throws(()=>R.descriptor({...spec,max:-5}),/Invalid/);
 assert.throws(()=>R.descriptor({...phase,zero:true}),/Invalid/);
});

test('a registered research view serializes exact zero memory and refuses unrelated or malformed descriptors',()=>{
 const spec=R.views[0].spec, initial={fractal:'mcmullen',fk:{mcmullen:{slice:'c',lambda:{re:.003,im:.004},n:3,m:2,c:{re:-1,im:0}}}};
 const view=R.viewFor(initial), zero={...initial,fk:{mcmullen:R.setZero(spec,initial.fk.mcmullen,true,view)},researchView:view};
 assert.deepEqual(zero.fk.mcmullen.lambda,{re:0,im:0});
 const hash=R.hashFor(zero);
 assert.equal(hash,'1,singularity-emergence,0.003,0.004');
 const fresh=JSON.parse(JSON.stringify(zero));delete fresh.researchView;
 const restored=R.fromHash(fresh,hash);
 assert.deepEqual(restored,view);
 assert.deepEqual(R.setZero(spec,fresh.fk.mcmullen,false,restored),initial.fk.mcmullen);
 assert.deepEqual(R.fromHash({...fresh,fractal:'mcmparam'},hash),view);
 const fallback=R.fromHash(fresh,undefined);
 assert.deepEqual(fallback.lastNonzero,{re:10**spec.initial,im:0});
 for(const invalid of ['2,singularity-emergence,0.1,0','1,unregistered,0.1,0','1,singularity-emergence,0,0','1,singularity-emergence,1e309,0','1,singularity-emergence,,1','1,singularity-emergence,1,0,extra']){
  assert.deepEqual(R.fromHash(fresh,invalid),fallback,invalid);
 }
 assert.deepEqual(R.fromHash(initial,'1,singularity-emergence,0.1,0'),view,'the actual nonzero map determines its coefficient');
 assert.equal(R.fromHash({...fresh,fractal:'sine'},hash),null);
 assert.equal(R.fromHash({...fresh,fk:{mcmullen:{lambda:{re:0,im:0}}}},hash),null);
 assert.equal(R.hashFor({...zero,fractal:'julia'}),null);
});

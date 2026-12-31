const {test}=require('node:test');const assert=require('node:assert/strict');const E=require('./scenario-engine.js');test('deterministic seeking and continuous segments',()=>{for(const s of E.scenarios.filter(s=>!s.frames)){assert.ok(Math.abs(E.duration(s)-32)<1e-9);for(let i=1;i<s.segments.length;i++){const a=E.sampleSegment(s.segments[i-1],1),b=E.sampleSegment(s.segments[i],0);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-12)}const a=E.sample(s,.5);E.sample(s,.9);assert.deepEqual(E.sample(s,.5),a)}});
test('Survival advances discrete orbit time',()=>{const s=E.scenarios.find(s=>s.id==='survival');assert.deepEqual(E.sample(s,0),[0,0]);assert.deepEqual(E.sample(s,.5),[8,0]);assert.deepEqual(E.sample(s,1),[16,0]);});

test('Fibonacci checkpoints preserve rational angles and radial perturbation',()=>{const s=E.scenarios.find(s=>s.id==='fibonacci-flowers');assert.deepEqual(s.frames.map(f=>f.q),[2,3,5,8,13,21,34,55,89,144]);for(let i=0;i<s.frames.length;i++){const f=s.frames[i];assert.deepEqual(E.sample(s,i/(s.frames.length-1)),f.at);assert.ok(Math.abs(Math.hypot(...f.fixed)*2-f.r)<1e-12);assert.ok(f.width>0);}assert.equal(s.frames.at(-1).iterations,40000);for(const f of s.frames){const a=2*Math.PI*f.rotation,c=E.card(1,a),old=E.card(1.001,a);const max=Math.hypot(old[0]-c[0],old[1]-c[1]);assert.ok(Math.abs(f.disturbance-Math.min(.05*f.spacing,max))<1e-12);assert.ok(f.r>1&&f.r<=1.001);}assert.ok(s.frames.at(-1).disturbance<1e-5);});

test('two-sided cascade pairs principal flip roots and verifies exact discrete checkpoint order',()=>{
 const s=E.scenarios.find(s=>s.id==='two-sided-cascade');
 assert.equal(s.paired,true);
 assert.deepEqual(s.frames.filter(f=>f.landmark).map(f=>f.generation),['0 · cusp','1/32','1/16','1/8','1/4','1/2','1','2 · center','2','4 · center','4','8 · center','8','16 · center','16','32 · center','32','Feigenbaum']);
 assert.equal(s.frames.length,129);assert.equal(s.frameMs,600);assert.ok(Math.abs(E.duration(s)-76.8)<1e-10);
 for(let i=0;i<s.frames.length;i++){
  const f=s.frames[i],p=f.parentPeriod;
  assert.deepEqual(E.sample(s,i/(s.frames.length-1)),f.at);
  assert.deepEqual(f.fixed,[0,0]);assert.equal(f.width,4.2);
  assert.equal(f.iterations,s.initialState.iterations);
  if(!f.landmark){
   assert.equal(f.K,null);
   if(f.side==='angular-transition'){
    assert.deepEqual(f.at,E.card(1,f.angle));assert.deepEqual(f.cycleMultiplier,[Math.cos(f.angle),Math.sin(f.angle)]);
   }else if(f.side==='real-transition'){
    assert.ok(f.at[0]<s.frames[i-1].at[0]&&f.at[1]===0);
    let z=f.witness,D=1;
    for(let j=0;j<p;j++){D*=2*z;z=z*z+f.at[0];}
    assert.ok(Math.abs(z-f.witness)<1e-10);assert.ok(Math.abs(D-f.cycleMultiplier[0])<1e-10);assert.ok(Math.abs(D)<1);
   }else{assert.equal(f.side,'limit-transition');assert.equal(f.cycleMultiplier,null);}
   continue;
  }
  if(f.side==='cusp'){
   assert.deepEqual(f.at,[.25,0]);assert.deepEqual(f.cycleMultiplier,[1,0]);
   assert.equal(f.K,Math.PI**2);assert.equal(f.KLimit,true);
   assert.equal(f.witness**2+f.at[0],f.witness);continue;
  }
  if(f.side==='center'){
   assert.deepEqual(f.cycleMultiplier,[0,0]);assert.equal(f.K,null);
   let z=0;for(let j=0;j<p;j++){z=z*z+f.at[0];if(j<p-1)assert.ok(Math.abs(z)>1e-8);}
   assert.ok(Math.abs(z)<1e-10);continue;
  }
  if(f.side==='limit'){assert.ok(Math.abs(f.at[0]+1.401155189092)<1e-12);assert.equal(f.cycleMultiplier,null);continue;}
  assert.equal(f.angle,Math.PI/p);
  assert.ok(Math.abs(f.K-p*p*((1-f.multiplier[0])**2+f.multiplier[1]**2))<1e-12);
  const pair=s.frames.find(g=>g.parentPeriod===p&&g.side===(f.side==='angular'?'temporal':'angular'));if(pair)assert.equal(f.K,pair.K);
  let x=1,y=0;
  for(let j=0;j<p;j++){[x,y]=[x*f.multiplier[0]-y*f.multiplier[1],x*f.multiplier[1]+y*f.multiplier[0]];}
  assert.ok(Math.hypot(x+1,y)<1e-12);
  if(f.side==='angular'){
   assert.equal(f.petals,2*p);assert.deepEqual(f.cycleMultiplier,f.multiplier);
   assert.deepEqual(f.at,E.card(1,f.angle));
   assert.ok(Math.abs((2*p)**2*Math.hypot(f.at[0]-.25,f.at[1])-f.K)<1e-10);
  }else{
   assert.equal(f.childPeriod,2*p);assert.deepEqual(f.cycleMultiplier,[-1,0]);
   let z=f.witness,D=1;
   for(let j=0;j<p;j++){
    D*=2*z;z=z*z+f.at[0];
    if(j<p-1)assert.ok(Math.abs(z-f.witness)>1e-5,'primitive parent period');
   }
   assert.ok(Math.abs(z-f.witness)<1e-12,'periodic orbit residual');
   assert.ok(Math.abs(D+1)<1e-10,'parent flip multiplier residual');
  }
 }
 assert.deepEqual(s.frames[64].at,[-.75,0]);
 assert.equal(s.frames[32].generation,'1/2');
 for(let i=1;i<=64;i++)assert.ok(Math.abs(s.frames[i].angle-s.frames[i-1].angle-Math.PI/64)<1e-14);
 for(let i=65;i<s.frames.length;i++)assert.ok(s.frames[i].at[0]<s.frames[i-1].at[0]);
 assert.ok(s.frames[2].K<Math.PI**2);
});

test('paired observer uses one native parameter render and follows the current Julia seed',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const s=E.scenarios.find(s=>s.id==='two-sided-cascade');
 const calls=[],marks=[],labels=[],image={nativeMap:true};
 const local={fractal:'julia',juliaPower:2,returnMap:null,seed:{re:s.frames[0].at[0],im:s.frames[0].at[1]}};
 const win={},context={window:win,ScenarioEngine:E,cfg:local,DEFAULTS:{},clone:v=>({...v}),needDraw:false,
  engineOf:c=>{assert.equal(c.fractal,'mandelbrot');return c;},
  render:(tag,cam,W,H,N,engine,needD,complete)=>{calls.push({tag,cam,W,H,N,needD});complete({});},
  paint:(_L,mode)=>{assert.equal(mode,'escape');return image;},
 };
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'two-sided-cascade.js'),'utf8'),context);
 const observer=win.TwoSidedCascade;
 observer.activate();observer.activate();
 assert.equal(calls.length,1);assert.equal(calls[0].tag,'cascade-map');
 assert.equal(observer.status().generation,'0 · cusp');assert.equal(observer.ready(),true);
 const g={save(){},restore(){},scale(){},fillRect(){},strokeRect(){},beginPath(){},fill(){},stroke(){},
  fillText(t){labels.push(t);},drawImage(im){assert.equal(im,image);},arc(x,y,r){if(r===5)marks.push([x,y]);}};
 observer.draw(g,local,390,844,1);
 assert.ok(labels.includes('Cusp · period 1'));
 observer.setCollapsed(true);const count=labels.length;observer.draw(g,local,390,844,1);assert.equal(labels.length,count);assert.equal(observer.status().collapsed,true);
 Object.assign(local.seed,{re:-.75,im:0});assert.equal(observer.status().collapsed,true);observer.setCollapsed(false);
 observer.draw(g,local,390,844,1);
 assert.ok(labels.includes('Basilica root → period 2'));assert.notDeepEqual(marks[0],marks[1]);
 assert.equal(observer.status().K,4);
 observer.deactivate();assert.equal(observer.status().active,false);
 observer.activate();assert.equal(calls.length,1,'reuses the native Mandelbrot raster');
 local.seed.re=0;assert.equal(observer.status().active,false,'unrelated Julia parameters cannot show a stale marker');
});

test('directional portrait uses matched distances and frozen direction with increasing observation horizon',()=>{
 const D=require('./directional-evolution.js'),s=E.scenarios.find(s=>s.id==='directional-evolution');
 assert.deepEqual(s.frames.map(f=>f.iterations),Array.from({length:11},(_,i)=>2**i));
 for(const x of [-2,-1.4,-1,-.75,0,.25]){
  const d=D.direction(x),r=D.distance(.5),a=D.parameter(x,r,1,d),b=D.parameter(x,r,-1,d);
  assert.ok(Math.abs(Math.hypot(a[0]-x,a[1])-r)<1e-14);
  assert.ok(Math.abs(a[0]+b[0]-2*x)<1e-14);assert.equal(a[1],b[1]);
  assert.ok(D.orbit(...a,2).sensitivity>=0);
 }
 assert.equal(D.distance(0),2**-18);assert.equal(D.distance(1),2**-3);
});

test('regeneration advances each independent local pointer and preserves the common horizon',()=>{
 const R=require('./regeneration.js'),s=E.scenarios.find(s=>s.id==='regeneration');
 assert.equal(s.frames.length,11);
 for(const [i,f] of s.frames.entries()){
  assert.equal(f.iterations,128);assert.equal(f.radius,.25*.75**i);
  assert.deepEqual(f.at,f.tracks[0].c);
  for(const [j,t] of f.tracks.entries()){
   assert.equal(t.rule,R.rules[j]);
   assert.deepEqual(t.c,i?s.frames[i-1].tracks[j].next:[-1,0]);
   assert.ok(Math.abs(Math.hypot(...t.eta)-f.radius)<1e-12);
   assert.deepEqual(t.next,[t.c[0]+t.eta[0],t.c[1]+t.eta[1]]);
   assert.deepEqual(t.next,R.choose(t.c,f.radius,t.rule).next);
  }
 }
 assert.deepEqual(s.frames,R.frames());
});

test('composition clocks meet at 8 by independent composition trees and expose intermediate returns',()=>{
 const C=require('./composition-clocks.js'),s=E.scenarios.find(s=>s.id==='composition-clocks');
 assert.deepEqual(s.frames.map(f=>[f.generation,f.fibonacci,f.doubling]),[[1,1,1],[2,2,2],[3,3,2],[4,3,4],[5,5,4],[8,8,8]]);
 assert.notDeepEqual(C.tree('fibonacci',8),C.tree('doubling',8));
 for(const [x,y] of [[0,0],[.1,.3],[-.5,.1],[1,.2]]){
  assert.deepEqual(C.evalTree(C.tree('fibonacci',8),x,y),C.evalTree(C.tree('doubling',8),x,y));
  assert.notDeepEqual(C.evalTree(C.tree('fibonacci',3),x,y),C.evalTree(C.tree('doubling',4),x,y));
 }
});

test('Hénon expedition isolates memory with a fixed Basilica, camera and horizon',()=>{
 const s=E.scenarios.find(s=>s.id==='henon-memory');assert.equal(s.family,'henon');
 assert.deepEqual(s.frames.map(f=>f.memory),[0,.001,.01,.1,.5,1]);
 for(const f of s.frames){assert.deepEqual(f.at,[-1,0]);assert.deepEqual(f.fixed,[0,0]);assert.equal(f.width,3.5);assert.equal(f.iterations,48);}
});

test('Four Views advances left through the main band mergers into period three',()=>{
 const frames=E.scenarios.find(s=>s.id==='four-views').frames;
 const walk=frames.slice(frames.findIndex(f=>f.bands));
 assert.deepEqual(walk.filter(f=>f.bands).map(f=>f.bands),[32,16,8,4,2,1]);
 assert.deepEqual(walk.filter(f=>f.merger).map(f=>f.merger),[16,8,4,2,1]);
 for(const [i,f] of walk.entries()){
  if(i)assert.ok(f.at[0]<walk[i-1].at[0]);
  let x=.5;
  const advance=n=>{for(let j=0;j<n;j++)x=f.r*x*(1-x);return x};
  if(f.merger)assert.ok(Math.abs(advance(2*f.merger+1)-advance(f.merger))<1e-10);
  if(f.bands){
   const n=f.bands;
   assert.equal(2**f.zoom,n);
   const starts=Array.from({length:n},()=>advance(1));
   const intervals=starts.map(a=>[a,advance(1)].sort((a,b)=>a-b)).sort((a,b)=>a[0]-b[0]);
   for(let j=1;j<n;j++)assert.ok(intervals[j-1][1]<intervals[j][0]);
   let sum=0;
   for(let j=0;j<10000;j++)sum+=Math.log(Math.abs(f.r*(1-2*advance(1))));
   assert.ok(sum>0);
  }
 }
 assert.ok(Math.abs(walk.find(f=>f.label==='Period 3 begins').at[0]+1.75)<1e-12);
 const r=walk.find(f=>f.label==='Period 3 centre').r;
 const F=x=>r*x*(1-x);
 assert.ok(Math.abs(F(F(F(.5)))-.5)<1e-12);
});

test('Feigenbaum gallery alternates the two actual attractors using the same critical-return camera',()=>{
 const B=require('../../shared/universality/chaotic-bands.js'),G=require('../../shared/universality/feigenbaum-gallery.js');
 const s=E.scenarios.find(s=>s.id==='feigenbaum-two-directions');
 assert.equal(s.baseLayer,'escape');assert.equal(s.frames.length,15);assert.deepEqual(s.frames,G.frames());
 let shrink=Infinity;
 for(let level=0;level<7;level++){
  const [a,b]=s.frames.slice(2*level,2*level+2),N=2**level;
  assert.deepEqual([a.side,b.side],['chaotic','periodic']);
  assert.equal(a.period,N);assert.equal(b.period,N);
  assert.equal(a.width,b.width);assert.equal(a.scale,b.scale);assert.equal(a.cameraAngle,b.cameraAngle);
  assert.equal(a.width,3.2*a.scale,'same normalized window at every level');
  // The native Cartesian portrait camera clamps to 2.2 × its home width.
  // Verify both requested widths fit even on the smallest (portrait) home view.
  for(const f of [a,b]){
   const rad=(1+Math.sqrt(1+4*Math.abs(f.at[0])))/2;
   assert.ok(f.width<=2.2*2.08*rad,'camera would clamp '+f.label);
  }
  assert.equal(a.cameraAngle,level%2?Math.PI:0);
  assert.ok(a.width<shrink);shrink=a.width;
  assert.deepEqual(a.fixed,[0,0]);assert.deepEqual(b.fixed,[0,0]);
  assert.ok(Math.abs(a.at[0]-(G.limit-.45/G.delta**level))<3e-15);
  assert.ok(a.at[0]<G.limit&&b.at[0]>G.limit);
  const bands=B.real(a.at[0]);assert.equal(bands.status,'intervals');assert.equal(bands.period,N);assert.ok(bands.lyapunov>0);
  let z=0,d=0;
  for(let k=1;k<=N;k++){
   z=z*z+b.at[0];d=d*d+G.limit;
   if(k<N)assert.ok(Math.abs(z)>1e-7,'shorter cycle at level '+level);
  }
  assert.ok(Math.abs(z)<1e-10,'critical return at level '+level);
  assert.ok(Math.abs(Math.abs(d)-a.scale)<2e-11,'critical scale at level '+level);
  assert.equal(B.real(b.at[0]).status,'unresolved');
 }
 const end=s.frames.at(-1);
 assert.equal(end.side,'limit');assert.equal(end.period,null);assert.deepEqual(end.at,[G.limit,0]);
 assert.equal(end.width,s.frames.at(-2).width);
 for(const [i,f] of s.frames.entries())assert.deepEqual(E.sample(s,i/(s.frames.length-1)),f.at);
});

test('pole alpha probe preserves the map and time while applying signed spatial scaling',()=>{
 const s=E.scenarios.find(s=>s.id==='pole-alpha-probe');
 assert.equal(s.family,'joukowski');
 assert.equal(s.baseLayer,'fjouksph');
 assert.equal(s.frames.length,9);
 assert.equal(E.duration(s),20);
 for(const [i,f] of s.frames.entries()){
  assert.deepEqual(E.sample(s,i/8),[0,0]);
  assert.deepEqual(f.fixed,[0,0]);
  assert.equal(f.iterations,64);
  assert.equal(f.width,4*Math.abs(f.probeY));
  assert.equal(f.cameraAngle,(i%2)*Math.PI);
  if(i)assert.ok(Math.abs(s.frames[i-1].probeY/f.probeY+2.5029078750958928)<1e-12);
 }
});

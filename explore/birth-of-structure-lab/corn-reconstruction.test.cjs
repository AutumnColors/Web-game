const test=require('node:test'),assert=require('node:assert/strict'),M=require('./corn-reconstruction.js');
function source(axis=y=>.58+.07*Math.sin(y*4),uniform=false,noise=5){
 const W=120,H=160,T=new Uint16Array(W*H).fill(24),S=Float64Array.from({length:W*H},(_,i)=>{
  if(uniform)return 20;const x=(i%W+.5)/W,y=(Math.floor(i/W)+.5)/H,t=Math.abs(x-axis(y));
  return 10+20*(1-Math.exp(-t*t/.0006))+noise*Math.sin(t*48+y*8);
 });
 return {W,H,T,S,rgba:new Uint8ClampedArray(W*H*4),a:Math.PI/4,angleSpan:Math.PI/2,logOuter:-2,logSpan:3,c:-1.40114689794};
}
const g=source(),d=M.build(g),close=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<t, a+' != '+b);
test('native log-polar coordinate inversion and actual complex conjugation',()=>{
 for(const [x,y] of [[.05,.1],[.45,.5],[.95,.9]]){
  const z=M.chartToZ(g,x,y),p=M.zToChart(g,z);close(x,p[0]);close(y,p[1]);
  const q=M.conjugateZ(z);close(q[0],z[0]);close(q[1],-z[1]);
  const c={...g,a:-g.a},v=M.chartToZ(c,1-x,y);close(v[0],q[0]);close(v[1],q[1]);
  const w=M.returnOrbit(q,g.c,4),u=M.conjugateZ(M.returnOrbit(z,g.c,4));close(w[0],u[0]);close(w[1],u[1]);
 }
});
test('valley axis follows an isolated curved trough, tracks its translation, and rejects a flat field',()=>{
 const axis=y=>.58+.07*Math.sin(y*4),a=M.build(source(axis,false,.35));
 assert.ok(a.resolved);let error=0;for(let j=0;j<a.axis.length;j++){const y=(j+.5)/a.axis.length;error+=Math.abs(a.axis[j]-axis(y))}
 assert.ok(error/a.axis.length<.05,'isolated trough average error '+error/a.axis.length);
 const shifted=M.build(source(y=>.33+.04*Math.sin(y*4),false,.35));assert.ok(a.axis[80]-shifted.axis[80]>.15);
 assert.equal(M.build(source(undefined,true)).resolved,false);
 const guided=M.build(g,{pins:[{x:.64,y:.35},{x:.61,y:.6}]});assert.equal(guided.manualPins,2);assert.ok(Math.abs(M.axisAt(guided,.35)-.64)<.025);assert.ok(Math.abs(M.axisAt(guided,.6)-.61)<.025);
});
test('axis shear, cascade reflection, conjugation and normalization are reversible',()=>{
 const p=M.toST(d,.35,.45),q=M.fromST(d,p.s,p.t);close(q[0],.35);close(q[1],.45);
 for(const reflect of [false,true])for(const conjugate of [false,true])for(const normalize of [false,true])for(const overlay of [false,true]){
  const o={reflect,conjugate,normalize,overlay},t=M.joined(d,p,0,o),r=M.inverseJoined(d,t,0,o);close(r.s,p.s);close(r.t,p.t);
 }
 assert.ok(d.normalization.valid);assert.ok(d.normalization.stats.every(s=>s.count>12));
});
test('extracted edges are observed connected pixels, not interpolated ancestry',()=>{
 const {W,mask,nodes,edges}=d.ridge;assert.ok(nodes.length>0&&edges.length>0);
 for(const [a,b] of edges){assert.ok(mask[a]&&mask[b]);assert.ok(Math.abs(a%W-b%W)<=1&&Math.abs(Math.floor(a/W)-Math.floor(b/W))<=1)}
 assert.equal(M.at(g,-.01,.5),-1);assert.equal(M.at(g,.5,1.01),-1);
});
test('return matches satisfy the actual map and measured pixel tolerance',()=>{
 const m=M.correspondence(d);assert.ok(m.checked>0);
 for(const h of m.hits){const w=M.returnOrbit(M.chartToZ(d,h.from.x,h.from.y),d.c,h.returnTime),q=M.zToChart(d,h.conjugate?M.conjugateZ(w):w);close(q[0],h.actual[0]);close(q[1],h.actual[1]);assert.ok(h.error<=m.tolerance);assert.notEqual(M.toST(d,h.from.x,h.from.y).t<0,M.toST(d,h.to.x,h.to.y).t<0)}
});
test('residual has explicit paired coverage and gamma ratios are not imposed',()=>{
 const r=M.residual(d,25);assert.ok(r.coverage>0&&r.coverage<=1);assert.ok(Number.isFinite(r.rms)&&r.rms>=0);assert.equal(r.rows.length,25);
 const a=M.gamma(g.c),b=M.gamma(-1.40115518909205);assert.ok(a.length>0);assert.ok(a.some((v,i)=>Math.abs(v.ratio-(b[i]?.ratio??v.ratio))>1e-5));
});

test('independently evaluated quadratic sensitivity at the seven-delta anchor contains an observed graph',()=>{
 const W=240,H=336,c=-1.40114689794,alpha=2.502907875,logOuter=Math.log(2.26/2/alpha**5),logSpan=3*Math.log(alpha),a=Math.PI/4,angleSpan=Math.PI/2,T=new Uint16Array(W*H),S=new Float64Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*W+i,r=Math.exp(logOuter-logSpan*(j+.5)/H),theta=a+angleSpan*((i+.5)/W-.5);let x=r*Math.cos(theta),y=r*Math.sin(theta),logD=0,n=0;
  while(n<724&&x*x+y*y<=4){logD+=Math.log(2*Math.hypot(x,y));const z=x*x-y*y+c;y=2*x*y;x=z;n++}
  if(n>=724){T[k]=65535;continue}T[k]=n;S[k]=logD>40?logD:Math.log1p(Math.exp(logD));
 }
 const d=M.build({W,H,T,S,rgba:new Uint8ClampedArray(W*H*4),a,angleSpan,logOuter,logSpan,c});
 assert.ok(d.ridge.nodes.length>500);assert.ok(d.normalization.valid);assert.ok(M.correspondence(d).hits.length>0);assert.ok(M.residual(d).coverage>.5);
});

test('alpha recurrence selects its radial spacing without specifying an angle',()=>{
 const a=2.502907875,span=3*Math.log(a),g=source(y=>.64,false,.35),d=M.build({...g,logSpan:span,alphaMagnitude:a});
 assert.equal(d.alphaGuided,true);close(d.alphaShift,1/3);assert.ok(Math.abs(d.alphaColumn-.64)<.07);assert.ok(d.alphaSupport>0);
 const b=M.build({...source(y=>.34,false,.35),logSpan:span,alphaMagnitude:a});
 assert.ok(Math.abs(b.alphaColumn-.34)<.07);
 const flat=M.build({...source(undefined,true),logSpan:span,alphaMagnitude:a});assert.equal(flat.alphaGuided,false);
});

 test('manual trace is exact even against stronger alpha attractor and offset',()=>{
 const pins=[{x:.16,y:.13},{x:.81,y:.31},{x:.24,y:.32},{x:.45,y:.85}];
 const d=M.build({...source(y=>.64,false,.35),alphaMagnitude:2.502907875},{pins,offset:.2});
 assert.equal(d.manual,true);assert.equal(d.resolved,false);
 for(const p of pins)close(M.axisAt(d,p.y),p.x);
 close(M.axisAt(d,.315),.525);
 close(M.axisAt(d,0),.16);close(M.axisAt(d,1),.45);
 const q=M.toST(d,.23,.315),v=M.fromST(d,q.s,q.t);close(v[0],.23);close(v[1],.315);
 assert.equal(M.build(source(),{pins,manual:false}).manual,undefined);
 });

const Dual=require('./corn-dual-axis.js');
test('independent strips preserve endpoints, unequal lengths, and reversible parity transport',()=>{
 const a=Dual.frame(g,[{x:.2,y:.1},{x:.25,y:.7}],.1),b=Dual.frame(g,[{x:.75,y:.2},{x:.7,y:.9}],.1);
 assert.notEqual(a.length,b.length);assert.deepEqual(Dual.inverse(a,0,0),[.25,.7]);assert.deepEqual(Dual.inverse(b,0,0),[.7,.9]);
 for(const f of [a,b])for(const p of [false,true]){const q=Dual.inverse(f,.2,.03,p),v=Dual.forward(f,...q,p);close(v.d,.2);close(v.t,.03);}
 assert.equal(Dual.inverse(a,a.length+.1,0),null);assert.equal(Dual.frame(g,[{x:.3,y:.2}],.1),null);
});
test('transport reads raw values without merging, and reports unavailable samples separately',()=>{
 const q={W:4,H:4,T:new Uint16Array(16),S:Float64Array.from({length:16},(_,i)=>i%4<2?2:7),logSpan:1,angleSpan:1};
 const a=Dual.frame(q,[{x:.25,y:0},{x:.25,y:1}],.1),b=Dual.frame(q,[{x:.75,y:0},{x:.75,y:1}],.1);
 const e=Dual.compare(q,a,b,'sensitivity',null,false,8);close(e.rms,5);close(e.coverage,1);
 const p={W:4,H:4,values:Float64Array.from({length:16},(_,i)=>i%4<2?-3:-8)};close(Dual.compare(q,a,b,'potential',p,false,8).rms,5);
 q.T.fill(65535);assert.equal(Dual.compare(q,a,b,'sensitivity',p,false,8).rms,null);assert.equal(Dual.compare(q,a,b,'sensitivity',p,false,8).coverage,0);
 close(Dual.compare(q,a,b,'potential',p,false,8).coverage,1);
});

test('magnetic path stays in a local corridor, preserves endpoints and follows a weak repeated crack',()=>{
 const W=160,H=180,axis=y=>.5+.023*Math.sin(y*4*Math.PI),q={W,H,T:new Uint16Array(W*H),S:Float64Array.from({length:W*H},(_,i)=>{const x=(i%W+.5)/W,y=(Math.floor(i/W)+.5)/H;return 20-5*Math.exp(-(((x-axis(y))/.008)**2))-19*Math.exp(-(((x-.75)/.012)**2));})};
 const pins=[{x:.5,y:0},{x:.5,y:1}],p=Dual.magnetic(q,pins);
 assert.deepEqual(p[0],pins[0]);assert.deepEqual(p.at(-1),pins[1]);
 assert.ok(p.every(v=>Math.abs(v.x-.5)<.04));assert.ok(p.length>100);
 const error=p.reduce((s,v)=>s+Math.abs(v.x-axis(v.y)),0)/p.length;assert.ok(error<.014,'local crack error '+error);
});
test('horizontal placement keeps both halves distinct and applies independent scaling and shift',()=>{
 const f=Dual.frame(g,[{x:.5,y:.1},{x:.5,y:.9}],.2),a=Dual.placement(f,0,{scale:2,shift:.1,gap:.4}),b=Dual.placement(f,1,{scale:1,shift:-.1,gap:.4});
 const q=Dual.displayToSource(f,a,-.6,.13,true,1),r=Dual.displayToSource(f,b,.4,-.07,false,1);
 close(q[1],r[1]);assert.ok(q[0]<.5&&r[0]>.5);
 assert.equal(Dual.displayToSource(f,a,0,.13,true,1),null);
 assert.equal(Dual.displayToSource(f,a,-.6,.07,true,1),null);
});

test('cut-through preserves straight launch and bounds every local turn without fabricating unresolved samples',()=>{
 const W=120,H=160,q={W,H,T:new Uint16Array(W*H),S:Float64Array.from({length:W*H},(_,i)=>2+4*(1-Math.floor(i/W)/H)),angleSpan:2,logSpan:4};
 const start={x:.45,y:.85},knee={x:.5,y:.55},r=Dual.cutThrough(q,start,knee,{maxTurn:2});
 assert.deepEqual(r.launch,[start,knee]);assert.deepEqual(r.points.slice(0,2),[start,knee]);assert.ok(r.points.length>20);
 assert.ok(r.angles.every(v=>Math.abs(v)<=2+1e-9));assert.ok(r.increases.filter(v=>v!==null).every(v=>v>=-1e-10));assert.equal(r.reason,'top of window');
 const fine=Dual.cutThrough(q,start,knee,{launchOffset:.1});close(fine.initialAngle-r.initialAngle,.1);assert.notEqual(fine.launch[1].x,knee.x);
 assert.equal(Dual.cutThrough(q,knee,start),null);
 q.T.fill(65535);const u=Dual.cutThrough(q,start,knee);assert.equal(u.points.length,2);assert.equal(u.reason,'unresolved or outside window');
});
test('chart fit preserves equal scale on horizontal and vertical chart axes',()=>{
 const f=Dual.chartFit(-3,4,-.5,1,300,600);close(f.width/7,f.height/1.5);assert.ok(f.width<=300&&f.height<=600);assert.equal(Dual.chartFit(0,0,0,1,100,100),null);
});

test('Green joint remains fixed under continuation steering and manual sensitivity edits',()=>{
 const W=80,H=100,g={W,H,T:new Uint16Array(W*H),S:new Float64Array(W*H).fill(5),angleSpan:2,logSpan:3};
 const green=[{x:.45,y:.85},{x:.5,y:.55}],tail=[{x:.54,y:.4},{x:.6,y:.25},{x:.9,y:.55},{x:.1,y:.7}];
 const a=Dual.joinedCut(g,green,[],{launchOffset:2}),b=Dual.joinedCut(g,green,tail,{launchOffset:-2});
 assert.deepEqual(a.launch,green);assert.deepEqual(b.launch,green);assert.deepEqual(b.points,[...green,...tail.slice(0,2)]);
 close(b.distortion[1].angle,0);assert.ok(b.rms>0);assert.ok(b.manual);
 const f=Dual.frame(g,b.points,.2);for(const p of b.points){const q=Dual.forward(f,p.x,p.y);assert.ok(q);close(q.t,0);}
 assert.deepEqual(green,[{x:.45,y:.85},{x:.5,y:.55}]);
});

const Inspector=require('./corn-result-inspector.js');
test('viewer alignment matches selected source points without changing either source frame',()=>{
 const a=Dual.frame(g,[{x:.4,y:.1},{x:.5,y:.9}],.2),b=Dual.frame(g,[{x:.6,y:.2},{x:.7,y:.8}],.2);
 const ps=[Dual.placement(a,0,{scale:1,shift:0,gap:.1}),Dual.placement(b,1,{scale:1.3,shift:.05,gap:.1})],sides=Inspector.geometry(Dual,[a,b],ps,true,false);
 const p=[Dual.inverse(a,.5,.1,true),Dual.inverse(b,.6,.08,false)],before=JSON.stringify([a,b,ps]);
 assert.ok(p.every(Boolean));assert.ok(Inspector.alignPair(Dual,sides,p));const A=Inspector.forward(Dual,sides[0],p[0]),B=Inspector.forward(Dual,sides[1],p[1]);close(A[0],B[0]);close(A[1],B[1]);
 for(let i=0;i<2;i++){const xy=Inspector.forward(Dual,sides[i],p[i]),q=Inspector.inverse(Dual,sides[i],...xy);close(q[0],p[i][0]);close(q[1],p[i][1]);}
 assert.equal(JSON.stringify([a,b,ps]),before);const box=Inspector.bounds(sides);assert.ok(box.x1>box.x0&&box.y1>box.y0);assert.equal(Inspector.alignPair(Dual,sides,[null,p[1]]),false);
});
test('viewer trace lookup handles dense bends and exact endpoints',()=>{
 const p=Dual.trace(Array.from({length:501},(_,i)=>({x:.5+.02*Math.sin(i/10),y:i/500})));
 for(const i of [0,1,99,250,499,500])close(Dual.axisAt(p,p[i].y),p[i].x);
 close(Dual.axisAt(p,.501),.5*(p[250].x+p[251].x));
});

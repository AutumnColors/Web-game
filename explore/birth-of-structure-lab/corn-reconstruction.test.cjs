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

test('logistic reference tracks actual periodic orbits and terminal fold',()=>{
 const d=M.logisticReference();assert.equal(d.stages.length,7);assert.equal(d.terminal.length,128);
 for(const row of d.stages.flat()){for(let j=0;j<row.v.length-1;j++)close(d.f(row.v[j],row.r),row.v[j+1]);close(d.f(row.v.at(-1),row.r),row.v[0]);}
 for(const [a,b] of d.pairs)close(a,b);
});
test('alpha registration uses discrete shifts and preserves transverse widths',()=>{
 const a=2.502907875,v=M.build({...g,alphaMagnitude:a,logSpan:3*Math.log(a)});
 close(v.registration.shift,v.registration.k*Math.log(a));
 const p=M.toST(v,.3,.5);for(const side of [0,1])for(const overlay of [false,true]){
  const o={overlay},q=M.aligned(v,p,side,o),r=M.inverseAligned(v,q,side,o);close(p.s,r.s);close(p.t,r.t);close(Math.abs(q.t),Math.abs(p.t));
 }
});
test('Green potential uses the native finite-escape formula and unresolved samples are excluded',()=>{
 const q={T:[20,65535,900],F:[.25,0,.25]};
 close(M.greenLog2(q,0),Math.log2(Math.LN2)+1-.25-20);assert.ok(Number.isNaN(M.greenLog2(q,1)));assert.ok(Number.isFinite(M.greenLog2(q,2)));
});

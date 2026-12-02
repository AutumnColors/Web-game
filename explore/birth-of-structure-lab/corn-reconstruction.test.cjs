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

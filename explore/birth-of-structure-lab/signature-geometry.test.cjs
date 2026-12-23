const {test}=require('node:test');
const assert=require('node:assert/strict');
const {trace,iterate,bounded}=require('./signature-geometry.js');

test('c=0 traces the exact finite-depth circle and maps samples by the return',()=>{
 const depth=8,returns=2;
 const g=trace({c:0,half:1.2,depth,returns,resolution:80});
 assert.ok(g.source.length>100);
 const expected=2**(1/2**depth),target=2**(1/2**(depth-returns));
 for(let i=0;i<g.source.length;i++)for(let k=0;k<2;k++){
  const p=g.source[i][k],q=g.image[i][k];
  assert.ok(Math.abs(Math.hypot(...p)-expected)<1e-6);
  assert.deepEqual(q,iterate(0,p,returns));
  assert.ok(Math.abs(Math.hypot(...q)-target)<4e-6);
 }
});
test('Feigenbaum traces remain local and map at all five magnified return scales',()=>{
 const r=3.569945671870945,c=r*(2-r)/4;
 for(let zoom=1;zoom<=5;zoom++){
  const returns=2**zoom,depth=192,half=.24*r/2.502907875**zoom;
  const g=trace({c,half,depth,returns});
  assert.ok(g.source.length>20,'resolved contour at f^'+returns);
  assert.equal(g.source.length,g.image.length);
  for(let i=0;i<g.source.length;i++)for(let k=0;k<2;k++){
   const p=g.source[i][k],q=g.image[i][k];
   assert.ok(p.every(x=>Math.abs(x)<=half));
   assert.deepEqual(q,iterate(c,p,returns));
   assert.ok(bounded(c,...p,depth,4));
   assert.ok(bounded(c,...q,depth-returns,4));
  }
 }
});
test('interior-only window is empty rather than fabricating geometry',()=>{
 const g=trace({c:0,half:.1,depth:64,returns:2});
 assert.deepEqual(g.source,[]);
 assert.deepEqual(g.image,[]);
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const model=require('./function-space.js');
test('quadratic saddle remains fixed and the three tangent multipliers agree',()=>{
 const origin=model([0,0,0,8]);
 assert.ok(Math.max(...origin.trail.flat().map(Math.abs))<1e-6);
 for(const [i,m] of [4.66920,.15963,-.12365].entries()){
  const w=[0,0,0,1];w[i]=1e-6;
  const p=model(w);w[i]*=-1;
  assert.ok(Math.abs((p.trail[1][i]-model(w).trail[1][i])/2e-6-m)<.0001);
 }
 assert.equal(model([.08,0,0,1]),null);
});

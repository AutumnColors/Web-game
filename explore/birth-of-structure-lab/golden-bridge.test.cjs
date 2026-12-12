const {test}=require('node:test'),assert=require('node:assert/strict'),G=require('./golden-bridge.js'),F=require('./fermat-landings.js');
const close=(a,b,e=1e-12)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
test('Fibonacci approximation alternates and contracts by phi; rational cycles close primitively',()=>{
 for(let i=0;i<G.fib.length-1;i++){
  const s=G.stage(i);assert.equal(Math.sign(s.error),i%2?-1:1);
  close(s.error,(-1)**i*G.phi**(-i-3)); // F3 = 2
  close(G.signedTurn(s.q*s.theta),0);
  for(let k=1;k<s.q;k++)assert.notEqual(G.signedTurn(k*s.theta),0);
  if(i)close(G.metrics(s).angularRatio,G.phi,1e-9);
 }
});
test('Cardioid attachment has exactly the specified fixed point and multiplier',()=>{
 for(let i=0;i<G.fib.length-1;i++){
  const s=G.stage(i);close(s.zr*s.zr-s.zi*s.zi+s.cr,s.zr);close(2*s.zr*s.zi+s.ci,s.zi);
  close(Math.hypot(2*s.zr,2*s.zi),1);
  close(2*s.zr,Math.cos(2*Math.PI*s.theta));close(2*s.zi,Math.sin(2*Math.PI*s.theta));
 }
 close(G.stage(0).cr,-.75);close(G.stage(0).ci,0);
 const m=G.metrics(G.stage(9));close(m.spatialRatio,G.phi**2,0.002);
});
test('Julia orbit uses actual iteration, not rational rotation or an assumed critical period',()=>{
 const s=G.stage(3),path=G.orbit(s,s.q);
 assert.deepEqual(path[0],[0,0]);assert.deepEqual(path[1],[s.cr,s.ci]);
 assert.equal(path.length,s.q+1);assert.ok(G.displacement(path)>0);
 const near=G.orbit(s,1,'perturbed');close(near[0][0],s.zr+.001);
 close(near[1][0],near[0][0]**2-near[0][1]**2+s.cr);
 close(near[1][1],2*near[0][0]*near[0][1]+s.ci);
 assert.equal(G.displacement(G.orbit(s,0)),0);
 assert.deepEqual([G.stage(0,'limit').cr,G.stage(0,'limit').ci],[G.stage(9,'limit').cr,G.stage(9,'limit').ci]);
});
test('Fermat control reuses existing candidates, not multiplier approximations',()=>{
 F.points.forEach((p,i)=>{const s=G.stage(i,'fermat');assert.equal(s.cr,p.cr);assert.equal(s.ci,p.ci);assert.equal(s.external,1/p.den);assert.equal(G.metrics(s).spatialRatio,null)});
 assert.equal(G.stage(5,'fermat'),null);
 assert.match(G.link(G.stage(3),'julia','sens','critical',0),/golden=golden,3,0,critical#f=julia&jp=2&c=/);
});

const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('./family-kernels.js');
const T=require('./newton-renormalization.js');
const K=F.kernel;
test('reduction preserves the invariant and identifies elliptic points',()=>{
  assert.deepEqual(K.moonInfo(.5,.5).j,[1728,0]);
  assert.deepEqual(K.moonInfo(.5,Math.sqrt(.75)).j,[0,0]);
  for(const [x,y] of [[.5,.396359598678],[.21,.41],[1.33,.7]]){
    const {j,reduced:[u,v]}=K.moonInfo(x,y);
    assert.ok(Math.abs(u)<=.5 && u*u+v*v>=1-1e-13);
    const r=K.moonInfo(u,v).j;
    assert.ok(Math.hypot(j[0]-r[0],j[1]-r[1])<1e-9*(1+Math.hypot(...j)));
  }
});
for(const q of T.cascades)test(q.seed+' real fold and first superstable return',()=>{
  const p=F.workerParams('moonshine',{moonshine:{c:{re:q.centers[0],im:0}}});
  const a=q.origin.im;
  const at=y=>K.familyEval(p,.5,y);
  assert.ok(Math.abs(at(a).d[0])<1e-10);
  assert.ok(at(a-1e-6).d[0]*at(a+1e-6).d[0]<0);
  let y=a;
  for(let i=0;i<q.base;i++){
    const r=at(y);
    assert.equal(r.status,0);
    assert.ok(Math.abs(r.f[0]-.5)<1e-10);
    y=r.f[1];
  }
  assert.ok(Math.abs(y-a)<1e-10);
});

const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./farey-arithmetic.js');
test('T adds componentwise; S is an involution; Farey adjacency survives',()=>{
 const p=F.initial();
 assert.deepEqual(F.apply(p,'T'),[[1,3],[0,1]]);
 assert.deepEqual(F.apply(F.apply(p,'S'),'S'),p);
 let state=p;
 for(const op of 'TSTTSTSTTSSST'){state=F.apply(state,op);assert.equal(Math.abs(F.det(state)),1);}
 assert.equal(F.det(F.apply(p,'T')),F.det(p));
 assert.equal(F.det(F.apply(p,'S')),-F.det(p));
});
test('metallic presets give actual continued fraction convergents and rates',()=>{
 for(const [m,expected] of [[1,[[1,1],[1,2],[2,3],[3,5],[5,8]]] ,[2,[[1,2],[2,5],[5,12],[12,29],[29,70]]],[3,[[1,3],[3,10],[10,33],[33,109],[109,360]]]]){
  let p=F.seed(m);
  for(const a of expected){assert.deepEqual(p[0],a);assert.equal(Math.abs(F.det(p)),1);p=F.generation(p,m);}
  assert.ok(Math.abs(F.fraction(p[0])-F.limit(m))<.005);
 }
});
test('attachment coordinates, angular invariant, S preserves physical separation',()=>{
 const p=F.initial(),s=F.apply(p,'S');
 assert.ok(Math.abs(F.rootOf([1,2])[0]+.75)<1e-14);
 assert.ok(Math.abs(F.rootOf([0,1])[0]-.25)<1e-14);
 assert.equal(F.gap(p),Math.abs(F.fraction(p[0])-F.fraction(p[1])));
 assert.equal(F.distance(...p.map(F.rootOf)),F.distance(...s.map(F.rootOf)));
 assert.equal(F.apply([[1,F.MAX_Q],[0,1]],'T'),null);
});

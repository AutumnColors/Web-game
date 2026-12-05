const test=require('node:test'),assert=require('node:assert/strict'),U=require('./index.js');
test('one dataset contains saved and provisional references',async()=>{const data=await U.load();assert.equal(await U.load(),data);for(const d of [2,4,6,8,10,12,16,24,32,48,64]){const c=await U.getClass(d);assert.ok(c,'missing order '+d+': '+JSON.stringify(data.failures));assert.equal(c.experimental,d>=8);assert.ok(c.alpha<-1&&c.delta>1);assert.equal((await U.getScaling(d)).alpha,c.alpha);assert.equal(await U.getPolynomial(d),c.function);assert.ok(c.function.coefficients.every((q,i)=>q.power===i*d&&Number.isFinite(q.value)));}assert.equal(await U.getClass(3),null);assert.equal(await U.getClass(8,3),null);});
test('decoding and finite spectrum retain separate estimates',async()=>{const c=await U.getClass(2),v=U.decode(c.function.coefficients.map(q=>q.value),2);assert.ok(Math.abs(v.alpha-c.alpha)<.01);assert.ok(Math.abs(v.delta-c.delta)<.1);for(const n of [1,2,3,4]){const s=await U.getSpectrum(2,2,n);assert.ok(s.ok,JSON.stringify(s));assert.equal(s.eigenvalues.length,n);assert.ok(s.residual<1e-8);assert.equal(s,await U.getSpectrum(2,2,n));}});

test('Mandelbrot coverage classifies every saved and generated member without confusing native parameters',async()=>{
 const d=await U.load(),points=await U.getMandelbrotPoints(),ids=new Set(points.map(p=>p.id));
 for(const c of d.classes)for(const m of c.members){
  const r=U.mandelbrotMemberRelation(c,m);
  assert.ok(r.reason);
  if(c.criticalOrder!==2){assert.equal(r.relation,'excluded');assert.equal(r.pointId,undefined);}
  else{assert.equal(r.pointId,'doubling');assert.equal(r.relation,({Quadratic:'direct',Logistic:'affine',Sine:'representative'})[m.name]);assert.ok(ids.has(r.pointId));}
 }
 const r=(await U.getClass(2)).members.find(m=>m.name==='Logistic').accumulation;
 assert.ok(Math.abs(r*(2-r)/4-points.find(p=>p.id==='doubling').center.re)<1e-10);
 for(const d of [2,4,6,8])for(const p of [2,3,4]){
  const mapping=U.mandelbrotAtlasRelation({kind:'interval',d,p});
  assert.ok(mapping.pointIds.every(id=>ids.has(id)));
  if(d!==2)assert.equal(mapping.relation,'excluded');
  else assert.equal(mapping.relation,({2:'direct',3:'complex-counterpart',4:'alias'})[p]);
 }
 for(const d of [3,5,7])for(const k of [1,2,3]){
  const mapping=U.mandelbrotAtlasRelation({kind:'circle',d,k});
  assert.equal(mapping.relation,'rotation-counterpart');assert.ok(mapping.pointIds.every(id=>ids.has(id)));
 }
 assert.equal(U.mandelbrotAtlasRelation({kind:'interval',d:2,p:2},'Sine').relation,'representative');
});

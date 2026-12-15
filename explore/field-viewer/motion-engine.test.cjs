const test=require('node:test'),assert=require('node:assert/strict'),E=require('./electrostatic-engine.js'),C=require('./conductor-engine.js'),Mo=require('./motion-engine.js'),e=E.UNIT_NC;
const rel=(a,b)=>Math.abs(a-b)/Math.abs(b);
test('circular orbit keeps its radius and period, energy conserved',()=>{let P=Mo.presets(E.V1).orbit.make(),s=Mo.create(P.charges),v=P.charges[1].vy,T=2*Math.PI*.02/v;
 for(let k=0;k<100;k++){Mo.advance(s,T/50);let p=s.p[1];assert.ok(Math.abs(Math.hypot(p.x,p.y)-2)<2e-3)}
 let p=s.p[1];assert.ok(Math.hypot(p.x-2,p.y)<.02,'back after 2 periods');assert.ok(Math.abs(Mo.stats(s).drift)<1e-6)});
test('two protons from rest: each reaches v∞ = √(ke²/(m·1 cm))',()=>{let s=Mo.create(Mo.presets(E.V1).repel.make().charges);Mo.advance(s,.5,{maxSteps:20000});
 let r=Math.hypot(s.p[1].x-s.p[0].x,s.p[1].y-s.p[0].y),vexp=Math.sqrt(E.K*E.ELEMENTARY_CHARGE**2/(Mo.MP*.01)*(1-1/r));assert.ok(rel(s.p[1].vx,vexp)<2e-4,s.p[1].vx+' vs '+vexp);assert.ok(rel(s.p[0].vx,-vexp)<2e-4);assert.ok(Math.abs(Mo.stats(s).drift)<2e-4)});
test('Rutherford scattering angle matches tan(θ/2) = kq₁q₂/(m v² b)',()=>{let v=Math.sqrt(2*E.K*E.ELEMENTARY_CHARGE**2/(Mo.MP*.003));
 for(const b of [.2,.6,1.5]){let s=Mo.create([{x:0,y:0,q:e,pinned:true},{x:-80,y:b,q:e,vx:v}]);for(let k=0;k<400&&s.p[1].x<80;k++)Mo.advance(s,.5,{maxSteps:20000});let q=s.p[1];
  assert.ok(Math.abs(Math.atan2(q.vy,q.vx)-Mo.rutherfordAngle(e,e,Mo.MP,v,b))<.004*Mo.rutherfordAngle(e,e,Mo.MP,v,b)+1e-3,'b '+b)}});
test('capacitor: electron gains e·ΔV and is absorbed by the + plate; conserved energy includes battery work',()=>{let P=Mo.presets(E.V1).capacitorAccel.make(),sys=C.build(P.conductors),s=Mo.create(P.charges,{conductors:P.conductors,sys}),plates=C.solve(sys,[]);
 let V0=E.sample(plates.sources,.35,0).V,maxDrift=0;for(let k=0;k<2000&&s.p.length;k++){Mo.advance(s,2e-7);if(s.p.length)maxDrift=Math.max(maxDrift,Math.abs(Mo.stats(s).drift))}
 assert.equal(s.events.length,1);assert.equal(s.events[0].conductor,0);let dV=E.sample(plates.sources,-.5,0).V-V0;assert.ok(rel(s.events[0].eV,dV)<.02,s.events[0].eV/dV);assert.ok(maxDrift<1e-6,'drift '+maxDrift)});
test('floating conductor gains the absorbed charge',()=>{let cond=[{type:'sphere',x:0,y:0,r:1,mode:'floating',Q:0}],sys=C.build(cond),s=Mo.create([{x:1.5,y:0,q:-e,vx:-50}],{conductors:cond,sys});
 for(let k=0;k<200&&s.p.length;k++)Mo.advance(s,1e-5);assert.equal(s.p.length,0);assert.ok(rel(cond[0].Q,-e)<1e-12);let sol=C.solve(sys,[]);assert.ok(rel(sol.conductors[0].Q,-e)<1e-9)});
test('pinned charges do not move and masses follow species',()=>{let s=Mo.create([{x:0,y:0,q:e,pinned:true},{x:1,y:0,q:-e}]);Mo.advance(s,1e-5);assert.equal(s.p[0].x,0);assert.ok(s.p[1].x<1);
 assert.equal(Mo.massOf({q:e},'real'),Mo.MP);assert.equal(Mo.massOf({q:-e},'real'),Mo.ME);assert.equal(Mo.massOf({q:e},'allElectron'),Mo.ME);assert.ok(Mo.stats(s).beta2<1e-10)});

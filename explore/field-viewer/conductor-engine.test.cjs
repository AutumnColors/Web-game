const test=require('node:test'),assert=require('node:assert/strict'),E=require('./electrostatic-engine.js'),C=require('./conductor-engine.js');
const rel=(a,b)=>Math.abs(a-b)/Math.abs(b);
test('grounded sphere matches the method of images',()=>{let q={x:1.8,y:0,q:E.UNIT_NC},sys=C.build([{type:'sphere',x:0,y:0,r:1,mode:'grounded'}]),sol=C.solve(sys,[q]);
 assert.ok(rel(sol.conductors[0].Q,-E.UNIT_NC/1.8)<.01,'induced charge −qR/d');
 let img=[q,{x:1/1.8,y:0,q:-E.UNIT_NC/1.8,radius:1e-6}];for(const [x,y] of [[2.5,1],[0,1.6],[-2,-.5],[1.4,.5]]){assert.ok(Math.abs(E.sample(sol.sources,x,y).V-E.sample(img,x,y).V)<.02*E.V1)}
 assert.ok(C.surfaceError(sys,sol)<.1)});
test('isolated sphere capacitance is 4πε₀R',()=>{let sys=C.build([{type:'sphere',x:0,y:0,r:1,mode:'voltage',V:1}]),sol=C.solve(sys,[]);assert.ok(rel(C.capacitance(sol.conductors[0].Q,1),4*Math.PI*E.EPS0*.01)<.01)});
test('floating neutral sphere keeps zero net charge and is one equipotential',()=>{let sys=C.build([{type:'sphere',x:.4,y:0,r:1,mode:'floating',Q:0}]),sol=C.solve(sys,[{x:-2.2,y:0,q:E.UNIT_NC}]);
 assert.ok(Math.abs(sol.conductors[0].Q)<1e-12*E.UNIT_NC);assert.ok(sol.conductors[0].V>0);let qs=sol.patches.map(p=>p.q);assert.ok(Math.min(...qs)<0&&Math.max(...qs)>0,'induced dipole');assert.ok(C.surfaceError(sys,sol)<.1)});
test('Faraday cage: charge inside a grounded shell leaves no field outside',()=>{let q={x:.4,y:.2,q:E.UNIT_NC},sys=C.build([{type:'sphere',x:0,y:0,r:1.4,mode:'grounded'}]),sol=C.solve(sys,[q]);
 assert.ok(rel(sol.conductors[0].Q,-E.UNIT_NC)<.01,'induced −q');for(const [x,y] of [[3,0],[0,-2.5],[-2,2]]){let s=E.sample(sol.sources,x,y),bare=E.sample([q],x,y);assert.ok(s.E<.03*bare.E,'outside field '+s.E/bare.E)}});
test('shielding: a grounded shell screens an outside charge',()=>{let sys=C.build([{type:'sphere',x:0,y:0,r:1.4,mode:'grounded'}]),q={x:-3,y:0,q:E.UNIT_NC},sol=C.solve(sys,[q]);for(const [x,y] of [[0,0],[.5,.3]]){assert.ok(E.sample(sol.sources,x,y).E<.03*E.sample([q],x,y).E)}});
test('plate capacitor: opposite equal charges, field between plates near V/d, capacitance with fringing',()=>{let P=C.presets(E.V1).capacitor,sys=C.build(P.conductors),sol=C.solve(sys,[]);let [a,b]=sol.conductors;
 assert.ok(rel(a.Q,-b.Q)<1e-6);assert.ok(a.Q>0);let s=E.sample(sol.sources,0,0),ideal=8*E.V1/.012;assert.ok(rel(s.ex,ideal)<.15,'E '+s.ex/ideal);assert.ok(Math.abs(s.ey)<.01*s.ex);
 // Fringing: compare with Kirchhoff's edge-corrected formula for a disc of equal area; a square has more edge, so C sits a little above it.
 let Cnum=C.capacitance(a.Q,8*E.V1),ra=.032/Math.sqrt(Math.PI),d=.012,Ck=E.EPS0*Math.PI*ra*ra/d+E.EPS0*ra*(Math.log(16*Math.PI*ra/d)-1);assert.ok(Cnum>Ck&&Cnum<1.2*Ck,'C/Ckirchhoff '+Cnum/Ck)});
test('Gauss flux through a sphere enclosing a conductor counts the induced charge exactly',()=>{let sys=C.build([{type:'sphere',x:0,y:0,r:1,mode:'grounded'}]),sol=C.solve(sys,[{x:1.8,y:0,q:E.UNIT_NC}]);
 let g=E.gaussFlux(sol.sources,0,0,1.3);assert.ok(rel(g.flux,g.expected)<1e-6);assert.ok(rel(g.enclosed,sol.conductors[0].Q)<1e-9);
 let all=E.gaussFlux(sol.sources,0,0,4);assert.ok(rel(all.enclosed,E.UNIT_NC+sol.conductors[0].Q)<1e-9)});
test('conductor field lines stop on the surface and seeds follow surface charge sign',()=>{let sys=C.build(C.presets(E.V1).capacitor.conductors),sol=C.solve(sys,[]),seeds=C.outlineSeeds(sys,sol,12);
 assert.ok(seeds.some(s=>s.sign>0)&&seeds.some(s=>s.sign<0));assert.ok(seeds.filter(s=>s.sign>0).every(s=>s.x<0),'positive plate on the left');
 let L=E.fieldLines(sol.sources,{seedable:()=>false,extraSeeds:seeds,bounds:{x0:-6,x1:6,y0:-6,y1:6},stop:(x,y)=>C.surfaceSign(sys,sol,x,y),field:C.fastSampler([],sol),near:C.nearHook([],sys.conductors)});
 let across=L.filter(l=>l.end==='surface'&&l.surfaceSign<0);assert.ok(across.length>=10,'lines cross the gap to the − plate');for(const l of across)assert.ok(l.points[0][0]<0&&l.points[l.points.length-1][0]>0)});
test('fast display sampler agrees with the exact Coulomb sum',()=>{for(const name of ['capacitor','cage','imageSphere','shield']){const P=C.presets(E.V1)[name],ch=P.charges.map(c=>({x:c.x,y:c.y,q:c.s*E.UNIT_NC})),sys=C.build(P.conductors),sol=C.solve(sys,ch),f=C.fastSampler(ch,sol),scaleE=E.V1/.01;
 for(let i=0;i<200;i++){let x=-5+10*((i*.618)%1),y=-5+10*((i*.377)%1);if(C.onConductor(P.conductors,x,y,.25))continue;let a=f(x,y),b=E.sample(sol.sources,x,y);assert.ok(Math.abs(a.V-b.V)<2e-3*E.V1,name+' V');assert.ok(Math.hypot(a.ex-b.ex,a.ey-b.ey)<5e-3*Math.max(b.E,scaleE*.05),name+' E')}}});

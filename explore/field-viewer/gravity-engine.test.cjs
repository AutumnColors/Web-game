const test=require('node:test'),assert=require('node:assert/strict');
const G=require('./gravity-engine.js');
const close=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${msg}: ${a} vs ${b}`);

test('G = 4π² reproduces the SI value of G within the unit conventions',()=>{
 const gsi=G.G*G.AU**3/(G.MSUN*G.YEAR**2);close(gsi,G.G_SI,2e-4,'G in SI');
 // Sun's pull at Earth: 5.93 mm/s².
 close(G.sample([{x:0,y:0,m:1}],1,0).g*G.ACC_SI,5.93e-3,2e-3,'g at 1 AU');
});

test('field points at the mass and falls as 1/r² outside; linear inside the sphere',()=>{
 const sun=[{x:0,y:0,m:1,radius:.1}],a=G.sample(sun,1,0),b=G.sample(sun,2,0),c=G.sample(sun,0,-3);
 assert.ok(a.gx<0&&Math.abs(a.gy)<1e-15,'points toward mass');assert.ok(c.gy>0,'points toward mass from below');
 close(b.g/a.g,.25,1e-12,'inverse square');close(a.phi,-G.G,1e-12,'φ = −GM/r');
 const i1=G.sample(sun,.05,0),i2=G.sample(sun,.025,0);close(i1.g/i2.g,2,1e-12,'linear inside');
 const s=G.sample(sun,.1-1e-12,0),o=G.sample(sun,.1+1e-12,0);close(s.g,o.g,1e-9,'continuous at surface');close(s.phi,o.phi,1e-9,'φ continuous at surface');
});

test('g = −∇φ and the tidal tensor = Hessian of φ (finite differences)',()=>{
 const bodies=[{x:-1,y:.3,m:1},{x:1.4,y:-.2,m:.4},{x:.2,y:1.1,m:.1}],h=1e-5;
 for(const [x,y] of [[.3,-.7],[2.5,1.5],[-2,-1]]){
  const s=G.sample(bodies,x,y),px=(G.sample(bodies,x+h,y).phi-G.sample(bodies,x-h,y).phi)/(2*h),py=(G.sample(bodies,x,y+h).phi-G.sample(bodies,x,y-h).phi)/(2*h);
  close(s.gx,-px,1e-6,'gx');close(s.gy,-py,1e-6,'gy');
  const gxx=(G.sample(bodies,x+h,y).gx-G.sample(bodies,x-h,y).gx)/(2*h),gxy=(G.sample(bodies,x,y+h).gx-G.sample(bodies,x,y-h).gx)/(2*h),gyy=(G.sample(bodies,x,y+h).gy-G.sample(bodies,x,y-h).gy)/(2*h);
  close(s.txx,-gxx,1e-5,'Txx');close(s.txy,-gxy,1e-5,'Txy');close(s.tyy,-gyy,1e-5,'Tyy');
 }
});

test('two equal masses: null point at the midpoint, never a repulsion',()=>{
 const pair=[{x:-1,y:0,m:1},{x:1,y:0,m:1}],m=G.sample(pair,0,0);assert.ok(m.g<1e-12);
 const off=G.sample(pair,0,2);assert.ok(off.gy<0,'pulled back toward the pair');
});

test('field lines start far away and end on a mass; count ∝ mass',()=>{
 const bodies=[{x:-1.5,y:0,m:1},{x:1.5,y:0,m:.25}],lines=G.fieldLines(bodies,{perUnit:16,bounds:{x0:-6,x1:6,y0:-6,y1:6}});
 assert.equal(lines.filter(l=>l.body===0).length,16);assert.equal(lines.filter(l=>l.body===1).length,4);
 for(const l of lines){const [x,y]=l.points[l.points.length-1],b=bodies[l.body];assert.ok(Math.hypot(x-b.x,y-b.y)<1e-9,'ends at its body');
  // Along the line (in drawing order) φ only decreases: the line runs downhill into the well.
  const p=l.points.slice(0,-2).map(([x,y])=>G.sample(bodies,x,y).phi);for(let k=1;k<p.length;k++)assert.ok(p[k]<=p[k-1]+1e-9,'downhill')}
});

test('Earth orbit: one year later Earth is back, energy drift tiny',()=>{
 const P=G.preset('earth'),s=G.create(P.bodies,P.particles),E0=G.energy(s).E;
 G.advance(s,1);const e=s.b[1];
 assert.ok(Math.hypot(e.x-1,e.y)<1e-3,`back after 1 yr: ${e.x},${e.y}`);
 close(G.energy(s).E,E0,1e-9,'energy');
});

test('figure-eight three-body orbit returns after one period; momentum stays zero',()=>{
 const P=G.preset('figure8'),s=G.create(P.bodies,P.particles,{eta:.005}),E0=G.energy(s).E,start=s.b.map(b=>[b.x,b.y]);
 G.advance(s,P.period,{maxSteps:200000});
 s.b.forEach((b,i)=>assert.ok(Math.hypot(b.x-start[i][0],b.y-start[i][1])<1e-2,`body ${i} back`));
 const e=G.energy(s);close(e.E,E0,1e-6,'energy');assert.ok(Math.abs(e.px)<1e-9&&Math.abs(e.py)<1e-9,'momentum');
 assert.equal(s.merges,0);
});

test('binary stars keep circular separation and total momentum',()=>{
 const P=G.preset('binary'),s=G.create(P.bodies,P.particles);G.advance(s,2);
 close(Math.hypot(s.b[0].x-s.b[1].x,s.b[0].y-s.b[1].y),2,1e-6,'separation');const e=G.energy(s);assert.ok(Math.hypot(e.px,e.py)<1e-9);
});

test('Trojan test particles near L4/L5 stay near the Lagrange points for a Jupiter orbit',()=>{
 const P=G.preset('trojans'),s=G.create(P.bodies,P.particles,{dtMax:.02}),T=2*Math.PI/Math.sqrt(G.G*(1+G.MJUP)/5.2**3);
 G.advance(s,T,{maxSteps:100000});const [sun,jup]=s.b;
 for(const p of s.p){const ds=Math.hypot(p.x-sun.x,p.y-sun.y),dj=Math.hypot(p.x-jup.x,p.y-jup.y);assert.ok(Math.abs(ds-5.2)<.2&&Math.abs(dj-5.2)<1.2,`near L4/L5: ${ds}, ${dj}`)}
});

test('mergers conserve mass and momentum; particles inside a body are absorbed',()=>{
 const s=G.create([{x:-.5,y:0,m:1,vx:1,radius:.3},{x:.5,y:0,m:.5,vx:-3,radius:.3}],[{x:4,y:0,vy:0}]);
 const before=G.energy(s);G.advance(s,.5);assert.equal(s.b.length,1);assert.equal(s.merges,1);close(s.b[0].m,1.5,1e-12,'mass');
 const after=G.energy(s);close(after.px,before.px,1e-9,'px');close(after.py,before.py,1e-9,'py');
 const t=G.create([{x:0,y:0,m:1,pinned:true,radius:.2}],[{x:.1,y:0}]);G.step(t,.001);assert.equal(t.p.length,0);assert.equal(t.absorbed,1);
});

test('presets are well formed',()=>{
 for(const id of ['sun','earth','binary','unequal','trojans','figure8','dust','collapse','empty']){const P=G.preset(id);assert.ok(P&&Array.isArray(P.bodies)&&P.width>0,id);for(const b of P.bodies)assert.ok(b.m>0&&Number.isFinite(b.x+b.y),id)}
 assert.equal(G.preset('nope'),null);
});

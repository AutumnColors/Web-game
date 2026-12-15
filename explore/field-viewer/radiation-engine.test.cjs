const test=require('node:test'),assert=require('node:assert/strict'),R=require('./radiation-engine.js');
const rel=(a,b)=>Math.abs(a-b)/Math.abs(b);
test('charge at rest: Coulomb field 1/r², no magnetic field',()=>{let f=R.field([{q:1,traj:R.still(0,0)}],2,0,0,5);assert.ok(rel(f.ex,.25)<1e-12);assert.ok(f.B<1e-15&&f.Erad<1e-15)});
test('uniform motion: field from the present position, Heaviside formula',()=>{const b=.7,ch=[{q:1,traj:R.uniform(0,0,b,0,0)}],t=3;
 for(const [x,y] of [[2.1+3*b-2.1,1.5],[3*b+2,0],[3*b-1,-1.2],[3*b+.5,2.5]]){let f=R.field(ch,x,y,0,t),dx=x-b*t,dy=y,r=Math.hypot(dx,dy),s2=(dy/r)**2,E=(1-b*b)/(r*r*Math.pow(1-b*b*s2,1.5));
  assert.ok(rel(f.E,E)<1e-9,'magnitude');assert.ok(Math.abs(f.ex*dy-f.ey*dx)<1e-9*f.E*r,'radial from present position');assert.ok(Math.abs(f.bz-b*f.ey)<1e-9*f.E,'B = v × E')}});
test('causality: outside the light sphere of a sudden start the field is still the static field',()=>{const ch=[{q:1,traj:R.ramp(0,.8,1,.3,0)}],t=4;
 let out=R.field(ch,0,4,0,t),stat=R.field([{q:1,traj:R.still(0,0)}],0,4,0,t);assert.ok(rel(out.ey,stat.ey)<1e-12&&out.Erad===0,'outside: r=4 > c(t−1)=3');
 let shell=R.field(ch,0,2.85,0,t);assert.ok(shell.Erad>0,'inside the shell (radius between c(t−1.3) and c(t−1)) the kink is passing');let after=R.field(ch,0,2.5,0,t);assert.equal(after.Erad,0)});
test('radiation field: ∝ 1/R, transverse to n, |B| = |E_rad| far away',()=>{const ch=[{q:1,traj:R.oscillate(.05,2,[0,1])}];
 let a=R.field(ch,50,0,0,100.8),b=R.field(ch,100,0,0,150.8);assert.ok(rel(a.Erad*50,b.Erad*100)<.01);assert.ok(Math.abs(a.erx)<1e-3*a.Erad,'transverse');assert.ok(rel(b.B,b.Erad)<.05,'far zone: |B| ≈ |E_rad|')});
test('Larmor: time-averaged power through a sphere equals q²a₀²/(3c³)',()=>{const A=.02,w=1,ch=[{q:1,traj:R.oscillate(A,w,[0,1])}],Rs=40,T=2*Math.PI/w;
 // Gauss–Legendre in cos θ about the y axis (oscillation axis) × trapezoid in φ, averaged over one period.
 const n=24,np=24,xs=[],ws=[];for(let i=1;i<=n;i++){let z=Math.cos(Math.PI*(i-.25)/(n+.5)),pp;for(let it=0;it<100;it++){let p1=1,p2=0;for(let j=1;j<=n;j++){let p3=p2;p2=p1;p1=((2*j-1)*z*p2-(j-1)*p3)/j}pp=n*(z*p1-p2)/(z*z-1);let z1=z;z=z1-p1/pp;if(Math.abs(z-z1)<1e-15)break}xs.push(z);ws.push(2/((1-z*z)*pp*pp))}
 let P=0;const NT=16;for(let k=0;k<NT;k++){let t=200+T*k/NT,F=0;for(let i=0;i<n;i++){let ct=xs[i],st=Math.sqrt(1-ct*ct);for(let j=0;j<np;j++){let ph=2*Math.PI*(j+.5)/np,nx=st*Math.cos(ph),nz=st*Math.sin(ph),ny=ct,f=R.field(ch,Rs*nx,Rs*ny,Rs*nz,t);F+=ws[i]*(f.Sx*nx+f.Sy*ny+f.Sz*nz)}}P+=F*2*Math.PI/np*Rs*Rs/NT}
 assert.ok(rel(P,A*A*w**4/3)<.02,P+' vs '+A*A*w**4/3)});
test('recorded hand path: at rest before the first sample, follows samples after',()=>{const r=R.recorder(0,0);for(let i=1;i<=100;i++)r.push(i*.01,.5*i*.01,0);let s=r.traj(-1);assert.equal(s.x,0);let m=r.traj(.505);assert.ok(Math.abs(m.x-.2525)<1e-9&&Math.abs(m.vx-.5)<1e-9);
 let f=R.field([{q:1,traj:r.traj}],3,0,0,1.2);assert.ok(Number.isFinite(f.E)&&f.E>0)});
test('finger follower: smooth, below c, settles on the target',()=>{const r=R.recorder(0,0);R.follow(r,[2,1],0,6,.6);let p=r.last();assert.ok(Math.hypot(p.x-2,p.y-1)<1e-2);let vmax=0;for(let t=0;t<6;t+=.013){let q=r.traj(t);vmax=Math.max(vmax,Math.hypot(q.vx,q.vy))}assert.ok(vmax<=.6+1e-9)});
test('Faraday: ∮E·dl around a pickup loop equals −dΦ/dt from the B flux (computed independently)',()=>{
 const P=R.presets(.5),loop={x:3,y:.5,r:.8};
 for(const [id,ts] of [['oscillate',[20,21.3,22.7]],['antenna',[20.5,23]],['stop',[2.5,4.2,5]],['uniform',[3,5]],['circle',[15,16.1]]]){const ch=P[id].charges;
  for(const t of ts){const r=R.induction(ch,loop,t);assert.equal(r.inside,false);const scale=Math.max(Math.abs(r.emf),Math.abs(r.fromFlux),1e-2);assert.ok(Math.abs(r.emf-r.fromFlux)<5e-3*scale+1e-9,id+' t='+t+': '+r.emf+' vs '+r.fromFlux)}}
 const st=R.induction(P.static.charges,loop,3);assert.ok(Math.abs(st.emf)<1e-12&&Math.abs(st.fromFlux)<1e-9,'static: no EMF')});
test('a pickup loop stays silent until light from the moving charge arrives',()=>{const ch=[{q:1,traj:R.ramp(0,.5,2,.3,0)}],loop={x:0,y:4,r:.8};
 // the charge starts moving at t = 2; the nearest point of the loop is 3.2 away, so nothing can happen before t = 5.2
 assert.ok(Math.abs(R.induction(ch,loop,4.5,{check:false}).emf)<1e-12);let r=R.induction(ch,loop,6.5);assert.ok(Math.abs(r.emf)>1e-4);assert.ok(Math.abs(r.emf-r.fromFlux)<5e-3*Math.abs(r.emf))});

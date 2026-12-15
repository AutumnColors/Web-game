(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RadiationField=factory()})(globalThis,function(){
'use strict';
// Electrodynamics with sources (phase 5): fields of point charges on prescribed paths — Liénard–Wiechert.
// This is the exact solution of Maxwell's equations for a point charge with a given motion.
// Light units: c = 1, lengths in cm, time in cm/c (= 33.4 ps), Gaussian-style charge units (q = 1 ⇒ E = 1/r² at rest).
// Why light units: at Charge World's real scales light crosses the view in < 1 ns and charges move at ~10⁻⁶ c,
// so radiation would be invisible. Here speeds up to 0.95 c are allowed.
// Not modelled: the force that makes the charge follow its path, and radiation reaction on the charge.
// Fields are sampled on the plane of motion (z = 0): E lies in the plane, B points along z.
const C=1;
// Retarded time: solve t − t_r = |r − w(t_r)|/c. Newton, with a bisection fallback (|v| < c makes the root unique).
function retarded(traj,x,y,z,t){
 const f=tr=>{let w=traj(tr),dx=x-w.x,dy=y-w.y;return {f:t-tr-Math.sqrt(dx*dx+dy*dy+z*z)/C,w,dx,dy}};
 let w0=traj(t),tr=t-Math.hypot(x-w0.x,y-w0.y,z)/C;
 for(let i=0;i<30;i++){let r=f(tr),R=Math.sqrt(r.dx*r.dx+r.dy*r.dy+z*z)||1e-12,d=-1+(r.dx*r.w.vx+r.dy*r.w.vy)/(R*C),step=r.f/d;tr-=step;if(Math.abs(step)<1e-11*(1+Math.abs(tr)))return tr}
 // Fallback: bracket [lo, hi] with f(lo) > 0 ≥ f(hi), then bisect.
 let hi=t,lo=t-1;while(f(lo).f<=0)lo-=2*(t-lo);
 for(let i=0;i<80;i++){let m=(lo+hi)/2;if(f(m).f>0)lo=m;else hi=m}return (lo+hi)/2;
}
// E = velocity part (∝ 1/R², Coulomb-like) + radiation part (∝ 1/R, needs acceleration). B = n × E per charge.
function parts(c,w,n,R){const [nx,ny,nz]=n,bx=w.vx/C,by=w.vy/C,ax=w.ax/C,ay=w.ay/C,kap=1-(nx*bx+ny*by),k3=kap*kap*kap,b2=bx*bx+by*by,ux=nx-bx,uy=ny-by,uz=nz,fv=c.q*(1-b2)/(k3*R*R),nA=nx*ax+ny*ay,nU=nx*ux+ny*uy+nz*uz,fr=c.q/(k3*R*C);
 // n × ((n − β) × β̇) = (n − β)(n·β̇) − β̇ (n·(n − β))
 return {v:[fv*ux,fv*uy,fv*uz],r:[fr*(ux*nA-ax*nU),fr*(uy*nA-ay*nU),fr*uz*nA]}}
function field(charges,x,y,z,t){
 let ex=0,ey=0,ez=0,rx=0,ry=0,rz=0,bx=0,by=0,bz=0;
 for(const c of charges){
  const tr=retarded(c.traj,x,y,z,t),w=c.traj(tr),Rx=x-w.x,Ry=y-w.y,R=Math.hypot(Rx,Ry,z);if(R<1e-9)continue;
  const n=[Rx/R,Ry/R,z/R],p=parts(c,w,n,R),e=[p.v[0]+p.r[0],p.v[1]+p.r[1],p.v[2]+p.r[2]];
  ex+=e[0];ey+=e[1];ez+=e[2];rx+=p.r[0];ry+=p.r[1];rz+=p.r[2];
  bx+=n[1]*e[2]-n[2]*e[1];by+=n[2]*e[0]-n[0]*e[2];bz+=n[0]*e[1]-n[1]*e[0];
 }
 const k=C/(4*Math.PI),Sx=k*(ey*bz-ez*by),Sy=k*(ez*bx-ex*bz),Sz=k*(ex*by-ey*bx);
 return {ex,ey,ez,E:Math.hypot(ex,ey,ez),erx:rx,ery:ry,erz:rz,Erad:Math.hypot(rx,ry,rz),bx,by,bz,B:Math.hypot(bx,by,bz),Sx,Sy,Sz,S:Math.hypot(Sx,Sy,Sz)};
}
// ---- Paths ----
const still=(x,y)=>()=>({x,y,vx:0,vy:0,ax:0,ay:0});
function uniform(x0,y0,vx,vy,t0=0){return t=>({x:x0+vx*(t-t0),y:y0+vy*(t-t0),vx,vy,ax:0,ay:0})}
// Speed changes smoothly from β₀ to β₁ along x over [ts, ts + τ] (cosine ramp); uniform motion before and after.
function ramp(b0,b1,ts,tau,xs){
 const dv=b1-b0,P=Math.PI/tau;
 return t=>{if(t<ts)return {x:xs+b0*(t-ts),y:0,vx:b0,vy:0,ax:0,ay:0};
  if(t>ts+tau){let xe=xs+b0*tau+dv*tau/2;return {x:xe+b1*(t-ts-tau),y:0,vx:b1,vy:0,ax:0,ay:0}}
  let s=t-ts,v=b0+dv*(1-Math.cos(P*s))/2,x=xs+b0*s+dv*(s/2-Math.sin(P*s)/(2*P)),a=dv*P*Math.sin(P*s)/2;return {x,y:0,vx:v,vy:0,ax:a,ay:0}};
}
function oscillate(A,w,dir=[1,0],x0=0,y0=0,phase=0){return t=>{let s=A*Math.sin(w*t+phase),v=A*w*Math.cos(w*t+phase),a=-A*w*w*Math.sin(w*t+phase);return {x:x0+dir[0]*s,y:y0+dir[1]*s,vx:dir[0]*v,vy:dir[1]*v,ax:dir[0]*a,ay:dir[1]*a}}}
function circle(R,w){return t=>({x:R*Math.cos(w*t),y:R*Math.sin(w*t),vx:-R*w*Math.sin(w*t),vy:R*w*Math.cos(w*t),ax:-R*w*w*Math.cos(w*t),ay:-R*w*w*Math.sin(w*t)})}
// A path recorded from the user's finger: at rest before the first sample; position, velocity and acceleration
// are stored per sample (from the follower's own equations of motion) and interpolated linearly between samples.
function recorder(x0,y0){
 const T=[0],S=[[x0,y0,0,0,0,0]];
 function push(t,x,y,vx,vy,ax,ay){const n=T.length-1,dt=t-T[n];if(dt<=0)return;if(vx===undefined){vx=(x-S[n][0])/dt;vy=(y-S[n][1])/dt;ax=(vx-S[n][2])/dt;ay=(vy-S[n][3])/dt}T.push(t);S.push([x,y,vx,vy,ax,ay])}
 function traj(t){if(t<=T[0])return {x:S[0][0],y:S[0][1],vx:0,vy:0,ax:0,ay:0};const n=T.length-1;if(t>=T[n]){const q=S[n];return {x:q[0],y:q[1],vx:0,vy:0,ax:0,ay:0}}
  let lo=0,hi=n;while(hi-lo>1){let m=(lo+hi)>>1;if(T[m]<=t)lo=m;else hi=m}const s=(t-T[lo])/(T[hi]-T[lo]),a=S[lo],b=S[hi],L=k=>a[k]+s*(b[k]-a[k]);
  return {x:L(0),y:L(1),vx:L(2),vy:L(3),ax:L(4),ay:L(5)}}
 function last(){const q=S[S.length-1];return {t:T[T.length-1],x:q[0],y:q[1],vx:q[2],vy:q[3]}}
 return {push,traj,last,samples:()=>T.length};
}
// Smooth follower for the finger: a critically damped spring toward the target, speed capped below c.
function follow(r,target,t0,t1,vmax,w0=6){
 for(let s=t0;s<t1-1e-9;){const dt=Math.min(.01,t1-s),p=r.last();let ax=w0*w0*(target[0]-p.x)-2*w0*p.vx,ay=w0*w0*(target[1]-p.y)-2*w0*p.vy,vx=p.vx+ax*dt,vy=p.vy+ay*dt,v=Math.hypot(vx,vy);
  if(v>vmax){vx*=vmax/v;vy*=vmax/v;ax=(vx-p.vx)/dt;ay=(vy-p.vy)/dt}s+=dt;r.push(s,p.x+vx*dt,p.y+vy*dt,vx,vy,ax,ay)}
}
function presets(beta){const b=Math.min(.95,Math.max(.05,beta));return {
 static:{label:'Charge at rest (Coulomb field)',charges:[{q:1,traj:still(0,0)}],tMax:10},
 uniform:{label:'Uniform motion (field squeezed sideways)',charges:[{q:1,traj:uniform(-6*b,0,b,0,0),}],tMax:12,note:'Field points from the present position, compressed perpendicular to the motion.'},
 stop:{label:'Sudden stop (radiation kink)',charges:[{q:1,traj:ramp(b,0,2,.3,-b*.15)}],tMax:14},
 start:{label:'Sudden start',charges:[{q:1,traj:ramp(0,b,1,.3,0)}],tMax:10},
 oscillate:{label:'Oscillating charge (dipole radiation)',charges:[{q:1,traj:oscillate(.3,b/.3,[0,1])}],tMax:40},
 circle:{label:'Circular motion (beaming at high speed)',charges:[{q:1,traj:circle(.6,b/.6)}],tMax:40},
 antenna:{label:'Dipole antenna (+ and − oscillating)',charges:[{q:1,traj:oscillate(.3,b/.3,[0,1])},{q:-1,traj:oscillate(.3,b/.3,[0,-1])}],tMax:40},
 hand:{label:'Your hand: drag the charge',charges:[{q:1,traj:null}],tMax:Infinity,hand:true}
}}
// Larmor (non-relativistic): radiated power 2q²a²/(3c³).
function larmor(q,a){return 2*q*q*a*a/(3*C**3)}
return {C,retarded,field,still,uniform,ramp,oscillate,circle,recorder,follow,presets,larmor};
});

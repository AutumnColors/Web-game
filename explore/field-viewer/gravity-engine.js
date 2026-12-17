(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./electrostatic-engine.js'));else root.GravityField=factory(root.ElectrostaticField)})(globalThis,function(ES){
'use strict';
// Newtonian gravity (phase 1). Sampled on the plane z = 0; all bodies lie in that plane.
// Units: astronomical units (AU), solar masses (M☉), years (yr).
// In these units G = 4π² exactly by Kepler's third law: a circular 1 AU orbit around 1 M☉ takes 1 yr
// (the planet's own mass neglected). SI readouts convert with the constants below.
// Bodies are uniform spheres of a stated radius, so the field stays finite inside them without artificial softening.
// Same law as the electrostatic engine with k → −G and only positive "charge": like masses attract, nothing repels,
// so there are no dipoles, no shielding, and every field line ends on a mass.
const G=4*Math.PI*Math.PI,AU=1.495978707e11,YEAR=365.25*86400,MSUN=1.98847e30,G_SI=6.6743e-11;
const ACC_SI=AU/YEAR**2,PHI_SI=(AU/YEAR)**2;            // 1 AU/yr² and 1 AU²/yr² in m/s² and J/kg
const PHI1=G;                                            // |φ| of 1 M☉ at 1 AU; contour levels are −PHI1·2^k
const DEFAULT_DENSITY_RADIUS=.05;                        // AU for 1 M☉; radius ∝ m^(1/3) (same density)
function defaultRadius(m){return DEFAULT_DENSITY_RADIUS*Math.cbrt(Math.max(m,1e-12))}
function radiusOf(b){return b.radius??defaultRadius(b.m)}

// Field g = −∇φ, potential φ, and the tidal tensor T = ∂²φ/∂x_i∂x_j (in-plane part) at (x, y).
function sample(bodies,x,y,exclude=-1){
 let gx=0,gy=0,phi=0,txx=0,txy=0,tyy=0;
 for(let i=0;i<bodies.length;i++){if(i===exclude)continue;const b=bodies[i],dx=x-b.x,dy=y-b.y,r2=dx*dx+dy*dy,r=Math.sqrt(r2),a=radiusOf(b),GM=G*b.m;
  if(r>=a){const r3=r2*r,f=GM/r3;gx-=f*dx;gy-=f*dy;phi-=GM/r;const r5=r3*r2;txx+=GM*(r2-3*dx*dx)/r5;tyy+=GM*(r2-3*dy*dy)/r5;txy-=3*GM*dx*dy/r5}
  else{const f=GM/(a*a*a);gx-=f*dx;gy-=f*dy;phi-=GM*(3*a*a-r2)/(2*a*a*a);txx+=f;tyy+=f}
 }
 return {gx,gy,g:Math.hypot(gx,gy),phi,txx,txy,tyy};
}
function nearestBody(bodies,x,y){let best=Infinity,idx=-1;for(let i=0;i<bodies.length;i++){const b=bodies[i],d=Math.hypot(x-b.x,y-b.y)-radiusOf(b);if(d<best){best=d;idx=i}}return {d:best,i:idx}}

// ---- Field lines ----
// Lines are traced outward from each body (against g) with the electrostatic engine's RK4 tracer, then reversed so they
// point the way g points: from far away onto the mass. Moving against g raises φ, and bodies are minima of φ, so a line
// can never end on another body; it ends at the view edge, its length limit, or a null point where g = 0.
// In 3-D the number of lines leaving a body is proportional to its mass (Gauss), so seeds ∝ m. On a planar slice the
// line density still does NOT encode |g| exactly — same caveat as the electric field lines.
function fieldLines(bodies,{perUnit=16,minLines=4,maxLines=32,bounds=null,maxLength=60,hMin=.0005,hMax=.05}={}){
 const mMax=Math.max(0,...bodies.map(b=>b.m)),charges=bodies.map(b=>({x:b.x,y:b.y,q:b.m,radius:radiusOf(b)}));
 const field=(x,y)=>{const s=sample(bodies,x,y);return {ex:s.gx,ey:s.gy,E:s.g}},near=(x,y)=>nearestBody(bodies,x,y),lines=[];
 bodies.forEach((b,i)=>{if(!(b.m>0))return;const n=Math.max(minLines,Math.min(maxLines,Math.round(perUnit*b.m/mMax))),r=radiusOf(b)*1.02;
  for(let k=0;k<n;k++){const a=2*Math.PI*(k+.5)/n,l=ES.traceLine(charges,{x:b.x+r*Math.cos(a),y:b.y+r*Math.sin(a)},-1,{from:i,hMin:Math.min(hMin,r/4),hMax,maxLength,bounds,field,near});
   l.points.unshift([b.x,b.y]);l.points.reverse();l.reversed=true;l.body=i;lines.push(l)}});
 return lines;
}
function potentialLevels(kMin=-4,kMax=6){const l=[];for(let k=kMin;k<=kMax;k++)l.push(-PHI1*2**k);return l.sort((a,b)=>a-b)}

// ---- Motion ----
// Bodies attract each other; test particles feel the bodies but have no mass of their own.
// Integrator: kick–drift–kick leapfrog (velocity Verlet), symplectic for a fixed step, so the energy error stays bounded
// instead of drifting. The step is dt = min(dtMax, η·min √(r³/(G·M))) over close pairs: constant on a circular orbit
// (exactly symplectic there), shorter during close passes. The app reports the energy drift live.
// Bodies that touch merge (mass and momentum conserved, uniform density kept); particles that enter a body are absorbed.
function create(bodies,particles=[],{eta=.01,dtMax=.01}={}){
 const s={t:0,eta,dtMax,merges:0,absorbed:0,escaped:0,
  b:bodies.map(b=>({x:b.x,y:b.y,m:b.m,radius:radiusOf(b),vx:b.vx||0,vy:b.vy||0,pinned:!!b.pinned,name:b.name||'',trail:[[b.x,b.y]]})),
  p:particles.map(p=>({x:p.x,y:p.y,vx:p.vx||0,vy:p.vy||0,trail:[[p.x,p.y]]}))};
 accel(s);s.E0=energy(s).E;return s;
}
function accel(s){
 for(let i=0;i<s.b.length;i++){const p=s.b[i];if(p.pinned){p.ax=p.ay=0;continue}const f=sample(s.b,p.x,p.y,i);p.ax=f.gx;p.ay=f.gy}
 for(const p of s.p){const f=sample(s.b,p.x,p.y);p.ax=f.gx;p.ay=f.gy}
}
// Total energy of the bodies: kinetic + Σ_{i<j} −G mᵢmⱼ/dᵢⱼ (exact for non-overlapping uniform spheres).
function energy(s){
 let K=0,U=0,px=0,py=0,L=0;
 for(let i=0;i<s.b.length;i++){const a=s.b[i];if(!a.pinned){K+=.5*a.m*(a.vx*a.vx+a.vy*a.vy);px+=a.m*a.vx;py+=a.m*a.vy;L+=a.m*(a.x*a.vy-a.y*a.vx)}
  for(let j=i+1;j<s.b.length;j++){const c=s.b[j];U-=G*a.m*c.m/Math.hypot(a.x-c.x,a.y-c.y)}}
 return {K,U,E:K+U,px,py,L};
}
// Specific orbital energy of each test particle (½v² + φ). With pinned bodies only it is conserved per particle.
function particleEnergy(s,p){return .5*(p.vx*p.vx+p.vy*p.vy)+sample(s.b,p.x,p.y).phi}
function stepSize(s){
 let tmin=Infinity;const pairs=(a,b,M)=>{const r=Math.hypot(a.x-b.x,a.y-b.y);if(M>0)tmin=Math.min(tmin,Math.sqrt(r*r*r/(G*M)))};
 for(let i=0;i<s.b.length;i++){for(let j=i+1;j<s.b.length;j++)pairs(s.b[i],s.b[j],s.b[i].m+s.b[j].m);for(const p of s.p)pairs(p,s.b[i],s.b[i].m)}
 return Math.min(s.dtMax,s.eta*tmin);
}
function step(s,dt=stepSize(s)){
 const all=[...s.b.filter(b=>!b.pinned),...s.p];
 for(const p of all){p.vx+=.5*dt*p.ax;p.vy+=.5*dt*p.ay;p.x+=dt*p.vx;p.y+=dt*p.vy}
 accel(s);
 for(const p of all){p.vx+=.5*dt*p.ax;p.vy+=.5*dt*p.ay}
 s.t+=dt;collide(s);return dt;
}
function collide(s){
 let changed=false;
 for(let i=0;i<s.b.length;i++)for(let j=i+1;j<s.b.length;j++){const a=s.b[i],c=s.b[j];if(Math.hypot(a.x-c.x,a.y-c.y)>=a.radius+c.radius)continue;
  const m=a.m+c.m,pin=a.pinned||c.pinned;
  // A pinned body stays put and swallows the other; otherwise merge at the centre of mass with total momentum.
  const x=pin?(a.pinned?a.x:c.x):(a.m*a.x+c.m*c.x)/m,y=pin?(a.pinned?a.y:c.y):(a.m*a.y+c.m*c.y)/m;
  const vx=pin?0:(a.m*a.vx+c.m*c.vx)/m,vy=pin?0:(a.m*a.vy+c.m*c.vy)/m;
  const radius=Math.cbrt(a.radius**3+c.radius**3);
  s.b[i]={...a,x,y,vx,vy,m,radius,pinned:pin,name:a.m>=c.m?a.name:c.name,trail:a.trail};s.b.splice(j,1);j--;s.merges++;changed=true}
 const before=s.p.length;s.p=s.p.filter(p=>{const n=nearestBody(s.b,p.x,p.y);return !(n.i>=0&&n.d<=0)});s.absorbed+=before-s.p.length;
 if(changed){accel(s);s.E0=energy(s).E}   // a merger is inelastic: restart the energy reference
}
function advance(s,T,{maxSteps=20000}={}){let t=0,n=0;while(t<T-1e-15&&n<maxSteps){const dt=Math.min(stepSize(s),T-t);step(s,dt);t+=dt;n++}return n}

// ---- Starting configurations ----
const MJUP=9.547919e-4,MEARTH=3.003489e-6;
function circularSpeed(M,r){return Math.sqrt(G*M/r)}
function preset(id){
 const B=(x,y,m,o={})=>({x,y,m,...o});
 switch(id){
  case 'sun':return {bodies:[B(0,0,1,{pinned:true,name:'Sun'})],particles:[],width:8};
  case 'earth':return {bodies:[B(0,0,1,{pinned:true,name:'Sun'}),B(1,0,MEARTH,{vy:circularSpeed(1,1),name:'Earth',radius:.02})],particles:[],width:3};
  case 'binary':{const v=Math.sqrt(G*1/(4*1));return {bodies:[B(-1,0,1,{vy:-v,name:'Star A'}),B(1,0,1,{vy:v,name:'Star B'})],particles:[],width:8}}
  case 'unequal':{const m1=1,m2=.25,d=3,M=m1+m2,w=Math.sqrt(G*M/d**3),x1=-d*m2/M,x2=d*m1/M;return {bodies:[B(x1,0,m1,{vy:w*x1,name:'Star'}),B(x2,0,m2,{vy:w*x2,name:'Companion'})],particles:[],width:8}}
  case 'trojans':{
   // Sun–Jupiter in the centre-of-mass frame, plus test particles near L4 and L5 (60° ahead and behind Jupiter).
   const a=5.2,M=1+MJUP,w=Math.sqrt(G*M/a**3),xs=-a*MJUP/M,xj=a/M,parts=[];
   for(const sgn of [1,-1])for(let k=0;k<12;k++){const ang=sgn*Math.PI/3+(k%4-1.5)*.02,rr=a*(1+(Math.floor(k/4)-1)*.004),x=xs+rr*Math.cos(ang),y=rr*Math.sin(ang);parts.push({x,y,vx:-w*y,vy:w*x})}
   return {bodies:[B(xs,0,1,{vy:w*xs,name:'Sun'}),B(xj,0,MJUP,{vy:w*xj,name:'Jupiter',radius:.08})],particles:parts,width:14}}
  case 'figure8':{
   // Chenciner–Montgomery three-body figure-eight (G = m = 1 units), velocities scaled by √G = 2π. Period 6.3259/2π yr.
   const x=.97000436,y=-.24308753,vx=-.93240737*2*Math.PI,vy=-.86473146*2*Math.PI;
   return {bodies:[B(x,y,1,{vx:-vx/2,vy:-vy/2,radius:.03}),B(-x,-y,1,{vx:-vx/2,vy:-vy/2,radius:.03}),B(0,0,1,{vx,vy,radius:.03})],particles:[],width:3.2,period:6.32591398/(2*Math.PI)}}
  case 'dust':{
   // A ring of dust thrown sideways past a fixed star at slightly different speeds: slingshots, ellipses and escapes.
   const parts=[];for(let k=0;k<40;k++){const y=-3+6*k/39;parts.push({x:-4,y,vx:3+.6*Math.sin(k),vy:0})}
   return {bodies:[B(0,0,1,{pinned:true,name:'Sun'})],particles:parts,width:10}}
  case 'collapse':{
   // Masses at rest scattered in a disk (deterministic pseudo-random): pure attraction, so they clump.
   let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,bodies=[];
   for(let k=0;k<30;k++){const r=3*Math.sqrt(rnd()),a=2*Math.PI*rnd();bodies.push(B(r*Math.cos(a),r*Math.sin(a),.02+.04*rnd()))}
   return {bodies,particles:[],width:8}}
  case 'empty':return {bodies:[],particles:[],width:8};
 }
 return null;
}

return {G,AU,YEAR,MSUN,G_SI,ACC_SI,PHI_SI,PHI1,MJUP,MEARTH,defaultRadius,radiusOf,sample,nearestBody,fieldLines,potentialLevels,contour:ES.contour,
 create,accel,energy,particleEnergy,stepSize,step,advance,collide,circularSpeed,preset};
});

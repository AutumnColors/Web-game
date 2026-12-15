(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./electrostatic-engine.js'),require('./conductor-engine.js'));else root.ChargeMotion=factory(root.ElectrostaticField,root.ConductorField)})(globalThis,function(E,C){
'use strict';
// Charges that move (phase 3).
// Model: Newtonian motion under the electrostatic (Coulomb) force only — the quasi-static limit.
// Neglected: magnetic forces between moving charges (relative size ≈ (v/c)²), radiation, relativity.
// At these scales v/c ≈ 10⁻⁶, so the neglected terms are about 10⁻¹² of the force. The app shows (v/c)² live.
// Conductors respond instantly (their patch charges are re-solved every step). A charge that touches a conductor
// is absorbed: a floating conductor gains its charge; a grounded or voltage-held one passes it to its source.
// Units: positions cm, velocities m/s, time s, masses kg.
const ME=9.1093837015e-31,MP=1.67262192369e-27,C_LIGHT=299792458;
function massOf(c,species){return species==='allElectron'?ME:species==='allProton'?MP:(c.q>0?MP:ME)}
// Characteristic time: how long it takes the Coulomb force at 1 cm to move a mass by about 1 cm.
function tau(m){return Math.sqrt(m*1e-6/(E.K*E.ELEMENTARY_CHARGE**2))}
function create(charges,{conductors=[],sys=null,species='real',bz=null}={}){
 const s={t:0,species,conductors,sys,bz,events:[],absorbed:0,escaped:0,
  p:charges.map(c=>({x:c.x,y:c.y,q:c.q,vx:c.vx||0,vy:c.vy||0,pinned:!!c.pinned,m:massOf(c,species),trail:[[c.x,c.y]]}))};
 accel(s);s.E0=energy(s).conserved;return s;
}
function charges(s){return s.p.map(p=>({x:p.x,y:p.y,q:p.q}))}
function accel(s){
 const ch=charges(s);s.sol=s.sys&&s.sys.patches.length?C.solve(s.sys,ch):null;const src=s.sol?s.sol.sources:ch;
 s.p.forEach((p,i)=>{if(p.pinned){p.ax=p.ay=0;return}let f=E.sample(src,p.x,p.y,0,i),k=p.q*1e-9/p.m;p.ax=k*f.ex;p.ay=k*f.ey});
}
// Energy that the motion conserves:  KE + ½Σ q_i φ_others(x_i) + ½Σ_floating Q_k V_k − ½Σ_held Q_k V_k.
// (Held conductors: the battery does work Σ V_k ΔQ_k, which is accounted for by the sign.)
function energy(s){
 let KE=0,U=0;const ch=charges(s),src=s.sol?s.sol.sources:ch;
 s.p.forEach((p,i)=>{KE+=.5*p.m*(p.vx*p.vx+p.vy*p.vy);U+=.5*p.q*1e-9*E.sample(src,p.x,p.y,0,i).V});
 let B=0;if(s.sol)s.conductors.forEach((c,k)=>{let r=s.sol.conductors[k];if(c.mode==='floating')B+=.5*r.Q*1e-9*r.V;else if(c.mode==='voltage')B-=.5*r.Q*1e-9*r.V});
 return {KE,U:U+B,conserved:KE+U+B};
}
function nearestGap(s,i){
 const p=s.p[i];let d=Infinity;
 s.p.forEach((o,j)=>{if(j!==i)d=Math.min(d,Math.hypot(o.x-p.x,o.y-p.y))});
 for(const c of s.conductors){let g;if(c.type==='sphere')g=Math.abs(Math.hypot(p.x-c.x,p.y-c.y)-c.r);else{let dx=c.x1-c.x0,dy=c.y1-c.y0,t=Math.max(0,Math.min(1,((p.x-c.x0)*dx+(p.y-c.y0)*dy)/(dx*dx+dy*dy)));g=Math.hypot(p.x-c.x0-t*dx,p.y-c.y0-t*dy)}d=Math.min(d,g)}
 return Math.max(d,E.RADIUS);
}
// One step. Without a magnetic field: velocity Verlet. With B_z(x,y) (phase 4, Lorentz force q v × B):
// Strang splitting  E-kick(½dt) · drift(½dt) · exact rotation by ω dt (ω = −qB_z/m) · drift(½dt) · E-kick(½dt).
// The rotation keeps |v| exactly, so the magnetic force does no work, as it must. Step size adapts (η sets accuracy).
function step(s,dtMax,eta=.004){
 let dt=dtMax;
 s.p.forEach((p,i)=>{if(p.pinned)return;let d=nearestGap(s,i)*.01,a=Math.hypot(p.ax,p.ay),v=Math.hypot(p.vx,p.vy);if(a>0)dt=Math.min(dt,eta*Math.sqrt(d/a)*4);if(v>0)dt=Math.min(dt,eta*d/v*4);
  if(s.bz){let w=Math.abs(p.q*1e-9*s.bz(p.x,p.y)/p.m);if(w>0)dt=Math.min(dt,eta*25/w)}});
 if(s.bz){
  for(const p of s.p){if(p.pinned)continue;p.vx+=p.ax*dt/2;p.vy+=p.ay*dt/2;p.x+=p.vx*dt*50;p.y+=p.vy*dt*50;
   let th=-p.q*1e-9*s.bz(p.x,p.y)/p.m*dt,c=Math.cos(th),sn=Math.sin(th),vx=p.vx*c-p.vy*sn,vy=p.vx*sn+p.vy*c;p.vx=vx;p.vy=vy;p.x+=p.vx*dt*50;p.y+=p.vy*dt*50}
 }else for(const p of s.p){if(p.pinned)continue;p.vx+=p.ax*dt/2;p.vy+=p.ay*dt/2;p.x+=p.vx*dt*100;p.y+=p.vy*dt*100}
 absorb(s);accel(s);
 for(const p of s.p){if(p.pinned)continue;p.vx+=p.ax*dt/2;p.vy+=p.ay*dt/2}
 s.t+=dt;return dt;
}
function absorb(s){
 if(!s.conductors.length)return;let changed=false;
 for(let i=s.p.length-1;i>=0;i--){const p=s.p[i];if(p.pinned||!C.onConductor(s.conductors,p.x,p.y,E.RADIUS))continue;
  const k=s.conductors.findIndex(c=>C.onConductor([c],p.x,p.y,E.RADIUS)),c=s.conductors[k],KE=.5*p.m*(p.vx*p.vx+p.vy*p.vy);
  if(c.mode==='floating')c.Q=(c.Q||0)+p.q;
  s.events.push({t:s.t,type:'absorbed',conductor:k,q:p.q,KE,eV:KE/E.ELEMENTARY_CHARGE});s.p.splice(i,1);s.absorbed++;changed=true}
 if(changed){accel(s);s.E0=energy(s).conserved}// energy bookkeeping restarts after an absorption
}
// Advance by physical time T (s), with a cap on steps; returns steps taken.
function advance(s,T,{maxSteps=4000,eta=.004}={}){
 const end=s.t+T;let n=0;
 while(s.t<end&&n<maxSteps){if(!s.p.some(p=>!p.pinned)){s.t=end;break}step(s,end-s.t,eta);n++}
 for(const p of s.p){let last=p.trail[p.trail.length-1];if(Math.hypot(p.x-last[0],p.y-last[1])>.01){p.trail.push([p.x,p.y]);if(p.trail.length>1500)p.trail.splice(0,p.trail.length-1500)}}
 return n;
}
function stats(s){
 const e=energy(s);let vmax=0;for(const p of s.p)vmax=Math.max(vmax,Math.hypot(p.vx,p.vy));
 const scale=Math.max(Math.abs(e.KE),Math.abs(e.U),Math.abs(s.E0),1e-40);
 return {...e,drift:(e.conserved-s.E0)/scale,vmax,beta2:(vmax/C_LIGHT)**2};
}
function defaultRate(s){let m=Math.min(...s.p.filter(p=>!p.pinned).map(p=>p.m),MP);return 2*tau(m)}
// Analytic helpers used by tests and readouts.
function cyclotron(q,m,B,v){let w=Math.abs(q*1e-9*B/m);return {omega:w,period:2*Math.PI/w,radius:v/w*100}}
function rutherfordAngle(q1,q2,m,v,b){return 2*Math.atan(E.K*q1*q2*1e-18/(m*v*v*b*.01))}
function circularSpeed(qc,q,m,r){return Math.sqrt(-E.K*qc*q*1e-18/(m*r*.01))}
function presets(V1){const e=E.UNIT_NC;return {
 orbit:{label:'Orbit (electron around pinned proton)',view:{cx:0,cy:0,w:6},speed:0,make:()=>({charges:[{x:0,y:0,q:e,pinned:true},{x:2,y:0,q:-e,vx:0,vy:circularSpeed(e,-e,ME,2)}],conductors:[]})},
 rutherford:{label:'Rutherford scattering (protons on pinned +e)',view:{cx:-2,cy:0,w:16},speed:-.8,make:()=>{const v=Math.sqrt(2*E.K*E.ELEMENTARY_CHARGE**2/(MP*.003));return {charges:[{x:0,y:0,q:e,pinned:true},{x:-5,y:.35,q:e,vx:v},{x:-7.5,y:-1.1,q:e,vx:v},{x:-10,y:2.2,q:e,vx:v}],conductors:[]}}},
 repel:{label:'Two protons released from rest',view:{cx:0,cy:0,w:10},speed:-.3,make:()=>({charges:[{x:-.5,y:0,q:e},{x:.5,y:0,q:e}],conductors:[]})},
 // ±200 V₁ (≈ ±29 µV): at ±4 V₁ the electron's attraction to its own image in the near plate beats the capacitor field.
 capacitorAccel:{label:'Electron accelerated in a capacitor (±200 V₁)',view:{cx:0,cy:0,w:4},speed:-2,make:()=>({charges:[{x:.35,y:0,q:-e}],conductors:C.presets(V1).capacitor.conductors.map(c=>({...c,V:Math.sign(c.V)*200*V1}))})},
 cyclotron:{label:'Cyclotron: electron in uniform B (0.1 µT)',view:{cx:0,cy:0,w:3},speed:0,make:()=>({charges:[{x:0,y:-.5686,q:-e,vx:100,vy:0}],conductors:[],magnet:{wires:[],loops:[],bUniform:1e-7}})},
 exbDrift:{label:'E×B drift: electron in capacitor + uniform B (5 µT)',view:{cx:0,cy:0,w:4},speed:-2,make:()=>({charges:[{x:0,y:1.2,q:-e}],conductors:C.presets(V1).capacitor.conductors.map(c=>({...c,V:Math.sign(c.V)*200*V1})),magnet:{wires:[],loops:[],bUniform:5e-6}})},
 loopDrift:{label:'Proton gyrating inside a current loop (grad-B drift)',view:{cx:0,cy:0,w:5},speed:-1.2,make:()=>({charges:[{x:1.3,y:0,q:e,vx:0,vy:30}],conductors:[],magnet:{wires:[],loops:[{x:0,y:0,R:2,I:1}],bUniform:0}})},
 imageFall:{label:'Electron falls onto a grounded sphere',view:{cx:0,cy:0,w:5},speed:-1,make:()=>({charges:[{x:1.6,y:.3,q:-e}],conductors:[{type:'sphere',x:0,y:0,r:1,mode:'grounded'}]})}
}}
return {cyclotron,create,step,advance,energy,stats,accel,massOf,tau,defaultRate,rutherfordAngle,circularSpeed,presets,ME,MP,C_LIGHT};
});

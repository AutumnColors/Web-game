(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./electrostatic-engine.js'));else root.ConductorField=factory(root.ElectrostaticField)})(globalThis,function(E){
'use strict';
// Conductors in the 3-D Coulomb world (phase 2): boundary-element method.
// Each conductor surface is split into small patches. Each patch carries an unknown charge and is modelled as a small
// uniformly charged sphere (the same source model as Charge World charges), so field, potential, Gauss flux and work
// all use one exact Coulomb kernel. We solve for patch charges so every conductor is an equipotential:
//   grounded: V = 0 · voltage: V = V_set · floating: total charge Q fixed, V unknown.
// Approximation: collocation at patch centres only. The remaining error is measured on the surface between them (surfaceError).
// Units: cm, nC, volts. Conductor shapes are symmetric about z = 0, so the z = 0 slice stays a symmetry plane.
const K=E.K;
// Sphere = thin conducting shell (a cavity inside is allowed: Faraday cage). Plate = thin square-ish sheet standing
// perpendicular to the plane: the segment (x0,y0)–(x1,y1) in the slice, height h along z.
function patchesOf(c,k,fine){
 const out=[];
 if(c.type==='sphere'){
  const half=fine?420:160,N=2*half,A=4*Math.PI*c.r*c.r/N,rho=.75*Math.sqrt(A/Math.PI),ga=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<half;i++){let z=(i+.5)/half,s=Math.sqrt(1-z*z),ph=i*ga;for(const sz of [1,-1])out.push({x:c.x+c.r*s*Math.cos(ph),y:c.y+c.r*s*Math.sin(ph),z:sz*c.r*z,q:0,radius:rho,area:A,cond:k})}
 }else{
  const L=Math.hypot(c.x1-c.x0,c.y1-c.y0),h=c.h??L,n=fine?24:16,nx=Math.max(4,Math.round(n*Math.sqrt(L/h))),nz=Math.max(4,Math.round(n*Math.sqrt(h/L))),A=L*h/(nx*nz),rho=.75*Math.sqrt(A/Math.PI);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){let t=(i+.5)/nx;out.push({x:c.x0+t*(c.x1-c.x0),y:c.y0+t*(c.y1-c.y0),z:((j+.5)/nz-.5)*h,q:0,radius:rho,area:A,cond:k})}
 }
 return out;
}
function unitPotential(src,x,y,z){let r=Math.hypot(x-src.x,y-src.y,z-src.z)*.01,a=src.radius*.01;return K*1e-9*(r>=a?1/r:(3*a*a-r*r)/(2*a**3))}
// Dense LU with partial pivoting.
function lu(A,n){const piv=new Int32Array(n);for(let i=0;i<n;i++)piv[i]=i;
 for(let k=0;k<n;k++){let p=k,m=Math.abs(A[k*n+k]);for(let i=k+1;i<n;i++){let v=Math.abs(A[i*n+k]);if(v>m){m=v;p=i}}
  if(m===0)throw new Error('Singular conductor system');
  if(p!==k){for(let j=0;j<n;j++){let t=A[k*n+j];A[k*n+j]=A[p*n+j];A[p*n+j]=t}let t=piv[k];piv[k]=piv[p];piv[p]=t}
  const d=A[k*n+k];for(let i=k+1;i<n;i++){let f=A[i*n+k]/d;if(!f)continue;A[i*n+k]=f;const ri=i*n,rk=k*n;for(let j=k+1;j<n;j++)A[ri+j]-=f*A[rk+j]}}
 return {A,piv,n};
}
function luSolve({A,piv,n},b){const x=new Float64Array(n);for(let i=0;i<n;i++)x[i]=b[piv[i]];
 for(let i=0;i<n;i++){let s=x[i];for(let j=0;j<i;j++)s-=A[i*n+j]*x[j];x[i]=s}
 for(let i=n-1;i>=0;i--){let s=x[i];for(let j=i+1;j<n;j++)s-=A[i*n+j]*x[j];x[i]=s/A[i*n+i]}return x}
// Geometry-only part: patches + factorized matrix. Reuse while only the free charges move.
function build(conductors,{fine=false}={}){
 const patches=[];conductors.forEach((c,k)=>patches.push(...patchesOf(c,k,fine)));
 const P=patches.length,fl=conductors.map((c,k)=>c.mode==='floating'?k:-1).filter(k=>k>=0),n=P+fl.length,A=new Float64Array(n*n);
 for(let i=0;i<P;i++){const pi=patches[i];for(let j=0;j<P;j++)A[i*n+j]=unitPotential(patches[j],pi.x,pi.y,pi.z);
  const f=fl.indexOf(pi.cond);if(f>=0)A[i*n+P+f]=-1}
 fl.forEach((k,f)=>{for(let j=0;j<P;j++)if(patches[j].cond===k)A[(P+f)*n+j]=1});
 return {conductors,patches,floating:fl,factor:P?lu(A,n):null,fine};
}
// Solve for the patch charges given free charges. Returns sources (charges + charged patches) and per-conductor results.
function solve(sys,charges){
 const {conductors,patches,floating,factor}=sys,P=patches.length;
 if(!P)return {sources:charges.slice(),patches:[],conductors:[]};
 const b=new Float64Array(factor.n);
 for(let i=0;i<P;i++){const p=patches[i],c=conductors[p.cond];b[i]=(c.mode==='voltage'?c.V:0)-E.sample(charges,p.x,p.y,p.z).V}
 floating.forEach((k,f)=>b[P+f]=conductors[k].Q??0);
 const x=luSolve(factor,b),solved=patches.map((p,i)=>({...p,q:x[i]}));
 const res=conductors.map((c,k)=>{let q=0,area=0;for(const p of solved)if(p.cond===k){q+=p.q;area+=p.area}
  let f=floating.indexOf(k);return {Q:q,V:c.mode==='grounded'?0:c.mode==='voltage'?c.V:x[P+f],area}});
 return {sources:charges.concat(solved),patches:solved,conductors:res};
}
// Measured error: potential on the conductor surface between collocation points, relative to the potential scale.
function surfaceError(sys,sol){
 const scale=Math.max(E.V1,...sol.conductors.map(c=>Math.abs(c.V)),...sys.conductors.map(c=>Math.abs(c.V||0)));let worst=0;
 sys.conductors.forEach((c,k)=>{const V=sol.conductors[k].V,pts=[];
  if(c.type==='sphere'){for(let i=0;i<40;i++){let z=Math.cos(Math.PI*(i+.37)/40)*.98,s=Math.sqrt(1-z*z),ph=i*2.399+.7;pts.push([c.x+c.r*s*Math.cos(ph),c.y+c.r*s*Math.sin(ph),c.r*z])}}
  else{const L=Math.hypot(c.x1-c.x0,c.y1-c.y0),h=c.h??L;for(let i=0;i<8;i++)for(let j=0;j<5;j++){let t=.1+.8*(i+.31)/8;pts.push([c.x0+t*(c.x1-c.x0),c.y0+t*(c.y1-c.y0),((j+.43)/5-.5)*.8*h])}}
  for(const [x,y,z] of pts)worst=Math.max(worst,Math.abs(E.sample(sol.sources,x,y,z).V-V)/scale)});
 return worst;
}
// Is (x,y) on or inside a conductor's slice (used to stop field lines)?
// Sign (+1/−1) of the surface charge where (x,y) touches a conductor slice, 0 if not on one. Used to stop field lines.
function surfaceSign(sys,sol,x,y){
 if(!onConductor(sys.conductors,x,y,sol.patches[0].radius*1.2))return 0;
 let best=null,d=Infinity;for(const p of sol.patches){if(Math.abs(p.z)>p.radius*4)continue;let e=Math.hypot(p.x-x,p.y-y);if(e<d){d=e;best=p}}
 return best?(best.q>0?1:-1):0;
}
function onConductor(conductors,x,y,pad){
 for(const c of conductors){
  if(c.type==='sphere'){if(Math.abs(Math.hypot(x-c.x,y-c.y)-c.r)<=pad)return true}
  else{let dx=c.x1-c.x0,dy=c.y1-c.y0,t=Math.max(0,Math.min(1,((x-c.x0)*dx+(y-c.y0)*dy)/(dx*dx+dy*dy)));if(Math.hypot(x-c.x0-t*dx,y-c.y0-t*dy)<=pad)return true}
 }return false;
}
// Seeds for field lines along each conductor's slice outline, signed by the local surface charge.
function outlineSeeds(sys,sol,perConductor=24){
 const seeds=[];
 sys.conductors.forEach((c,k)=>{const mine=sol.patches.filter(p=>p.cond===k),pad=mine[0].radius*1.6,pts=[];
  if(c.type==='sphere'){for(let i=0;i<perConductor;i++){let a=2*Math.PI*(i+.5)/perConductor;for(const r of [c.r+pad,c.r-pad])pts.push([c.x+r*Math.cos(a),c.y+r*Math.sin(a),c.x+c.r*Math.cos(a),c.y+c.r*Math.sin(a)])}}
  else{let dx=c.x1-c.x0,dy=c.y1-c.y0,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L;for(let i=0;i<perConductor;i++){let t=(i+.5)/perConductor,px=c.x0+t*dx,py=c.y0+t*dy;for(const s of [1,-1])pts.push([px+s*pad*nx,py+s*pad*ny,px,py])}}
  const fields=pts.map(([x,y])=>E.sample(sol.sources,x,y)),emax=Math.max(...fields.map(f=>f.E));
  pts.forEach(([x,y,sx,sy],pi)=>{if(fields[pi].E<.04*emax)return;let best=null,d=Infinity;for(const p of mine){if(Math.abs(p.z)>pad*2)continue;let e=Math.hypot(p.x-sx,p.y-sy);if(e<d){d=e;best=p}}
   if(!best||!best.q)return;
   // Only seed where the field actually leaves (σ>0) or enters (σ<0) on this side.
   let s=fields[pi],out=(x-sx)*s.ex+(y-sy)*s.ey;if(best.q>0&&out>0)seeds.push({x,y,sign:1});else if(best.q<0&&out<0)seeds.push({x,y,sign:-1})});
 });
 return seeds;
}

// ---- Fast display sampler (treecode) ----
// Free charges are summed directly. Patches are grouped by recursive bisection; a group far from the point
// (distance > 3 × its radius) is replaced by its monopole + dipole + quadrupole. Used only for drawing
// (heatmap, contours, field lines). Gauss flux and the work meter use the exact sum.
function multipole(list){let q=0,cx=0,cy=0,cz=0,w=0;for(const p of list){let a=Math.abs(p.q)+1e-300;cx+=a*p.x;cy+=a*p.y;cz+=a*p.z;w+=a;q+=p.q}cx/=w;cy/=w;cz/=w;
 let r=0,px=0,py=0,pz=0,Q=[0,0,0,0,0,0];for(const p of list){let dx=(p.x-cx)*.01,dy=(p.y-cy)*.01,dz=(p.z-cz)*.01,d2=dx*dx+dy*dy+dz*dz;r=Math.max(r,Math.sqrt(d2)+p.radius*.01);px+=p.q*dx;py+=p.q*dy;pz+=p.q*dz;
  Q[0]+=p.q*(3*dx*dx-d2);Q[1]+=p.q*(3*dy*dy-d2);Q[2]+=p.q*(3*dz*dz-d2);Q[3]+=p.q*3*dx*dy;Q[4]+=p.q*3*dx*dz;Q[5]+=p.q*3*dy*dz}
 return {q,cx,cy,cz,r,p:[px,py,pz],Q}}
function tree(list,leaf=8){const n=multipole(list);if(list.length<=leaf){n.list=list;return n}
 let ext=['x','y','z'].map(k=>{let a=list.map(p=>p[k]);return [Math.max(...a)-Math.min(...a),k]}).sort((a,b)=>b[0]-a[0])[0][1];
 let s=list.slice().sort((a,b)=>a[ext]-b[ext]),m=s.length>>1;n.kids=[tree(s.slice(0,m),leaf),tree(s.slice(m),leaf)];return n}
function fastSampler(charges,sol){
 // One tree per conductor: plates of opposite charge never share a node, so far-field cancellation stays accurate.
 const roots=[...new Set(sol.patches.map(p=>p.cond))].map(c=>tree(sol.patches.filter(p=>p.cond===c))),k=K*1e-9,THETA=3.5;
 return function(x,y,z=0){
  let s=E.sample(charges,x,y,z),ex=s.ex,ey=s.ey,ez=s.ez,V=s.V;
  const stack=roots.slice();
  while(stack.length){const c=stack.pop();let Rx=(x-c.cx)*.01,Ry=(y-c.cy)*.01,Rz=(z-c.cz)*.01,R=Math.sqrt(Rx*Rx+Ry*Ry+Rz*Rz);
   if(R<THETA*c.r){if(c.kids){stack.push(c.kids[0],c.kids[1]);continue}let t=E.sample(c.list,x,y,z);ex+=t.ex;ey+=t.ey;ez+=t.ez;V+=t.V;continue}
   let i1=1/R,i3=i1*i1*i1,i5=i3*i1*i1,i7=i5*i1*i1,[px,py,pz]=c.p,[Qxx,Qyy,Qzz,Qxy,Qxz,Qyz]=c.Q,pR=px*Rx+py*Ry+pz*Rz;
   let QRx=Qxx*Rx+Qxy*Ry+Qxz*Rz,QRy=Qxy*Rx+Qyy*Ry+Qyz*Rz,QRz=Qxz*Rx+Qyz*Ry+Qzz*Rz,RQR=Rx*QRx+Ry*QRy+Rz*QRz;
   V+=k*(c.q*i1+pR*i3+.5*RQR*i5);
   ex+=k*(c.q*Rx*i3-px*i3+3*pR*Rx*i5-QRx*i5+2.5*RQR*Rx*i7);
   ey+=k*(c.q*Ry*i3-py*i3+3*pR*Ry*i5-QRy*i5+2.5*RQR*Ry*i7);
   ez+=k*(c.q*Rz*i3-pz*i3+3*pR*Rz*i5-QRz*i5+2.5*RQR*Rz*i7)}
  let Em=Math.hypot(ex,ey,ez);return {ex,ey,ez,V,E:Em,U:E.EPS0*Em*Em/2};
 };
}
// Distance from (x,y) to the nearest free-charge surface or conductor slice (for field-line step size and hits).
function nearHook(charges,conductors){
 return (x,y)=>{let b=E.nearestBody(charges,x,y);
  for(const c of conductors){let d;if(c.type==='sphere')d=Math.abs(Math.hypot(x-c.x,y-c.y)-c.r);else{let dx=c.x1-c.x0,dy=c.y1-c.y0,t=Math.max(0,Math.min(1,((x-c.x0)*dx+(y-c.y0)*dy)/(dx*dx+dy*dy)));d=Math.hypot(x-c.x0-t*dx,y-c.y0-t*dy)}
   if(d<b.d)b={d,i:-1}}
  return b};
}
function capacitance(Q,dV){return dV?Math.abs(Q*1e-9/dV):NaN}
function presets(V1){return {
 imageSphere:{label:'Grounded sphere + charge',charges:[{x:1.8,y:0,s:1}],conductors:[{type:'sphere',x:0,y:0,r:1,mode:'grounded'}]},
 capacitor:{label:'Plate capacitor (±4 V₁)',charges:[],conductors:[{type:'plate',x0:-.6,y0:-1.6,x1:-.6,y1:1.6,h:3.2,mode:'voltage',V:4*V1},{type:'plate',x0:.6,y0:-1.6,x1:.6,y1:1.6,h:3.2,mode:'voltage',V:-4*V1}]},
 cage:{label:'Faraday cage (charge inside grounded shell)',charges:[{x:.4,y:.2,s:1}],conductors:[{type:'sphere',x:0,y:0,r:1.4,mode:'grounded'}]},
 shield:{label:'Shielding (neutral shell beside a dipole)',charges:[{x:-3,y:.4,s:1},{x:-3,y:-.4,s:-1}],conductors:[{type:'sphere',x:.5,y:0,r:1.4,mode:'floating',Q:0}]},
 neutralSphere:{label:'Neutral sphere near a charge',charges:[{x:-2.2,y:0,s:1}],conductors:[{type:'sphere',x:.4,y:0,r:1,mode:'floating',Q:0}]}
}}
return {fastSampler,nearHook,build,solve,surfaceError,onConductor,surfaceSign,outlineSeeds,capacitance,presets,patchesOf};
});

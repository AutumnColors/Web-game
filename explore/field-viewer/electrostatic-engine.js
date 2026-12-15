(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ElectrostaticField=factory()})(globalThis,function(){
'use strict';
// Physical 3-D Coulomb field, sampled on z=0. Coordinates cm, charges nC.
// Uniform spherical charges of radius 0.1 cm avoid point singularities without artificial softening.
const ELEMENTARY_CHARGE=1.602176634e-19,UNIT_NC=ELEMENTARY_CHARGE/1e-9;
const EPS0=8.8541878128e-12,K=1/(4*Math.PI*EPS0),RADIUS=.1,E0=K*1e-9/(.01**2),V0=K*1e-9/.01,U0=EPS0*E0**2/2;
function sample(charges,x,y,z=0,exclude=-1){
 let ex=0,ey=0,ez=0,V=0;
 for(let i=0;i<charges.length;i++){if(i===exclude)continue;let c=charges[i],dx=(x-c.x)*.01,dy=(y-c.y)*.01,dz=(z-(c.z??0))*.01,r=Math.hypot(dx,dy,dz),a=(c.radius??RADIUS)*.01,q=K*c.q*1e-9;
 if(r>=a){let f=q/r**3;ex+=f*dx;ey+=f*dy;ez+=f*dz;V+=q/r}
 else{let f=q/a**3;ex+=f*dx;ey+=f*dy;ez+=f*dz;V+=q*(3*a*a-r*r)/(2*a**3)}
 }
 let E=Math.hypot(ex,ey,ez);return {ex,ey,ez,V,E,U:EPS0*E*E/2};
}
function force(charges,i){let c=charges[i],s=sample(charges,c.x,c.y,0,i);return {x:c.q*1e-9*s.ex,y:c.q*1e-9*s.ey}}
function preset(id){let c=(x,y,q)=>({x,y,q});return ({single:[c(0,0,1)],negative:[c(0,0,-1)],dipole:[c(-1,0,1),c(1,0,-1)],like:[c(-1,0,1),c(1,0,1)],negativePair:[c(-1,0,-1),c(1,0,-1)],quadrupole:[c(-1,-1,1),c(1,-1,-1),c(-1,1,-1),c(1,1,1)]})[id]||[]}
function elementaryPreset(id){return preset(id).map(c=>({...c,q:Math.sign(c.q)*UNIT_NC}))}

// ---- Field lines (phase 1) ----
// All sources lie in z=0, so E_z=0 on the plane: a line started in the plane stays in it.
// These are true 3-D field lines, integrated with RK4 on the unit direction E/|E| and an adaptive step.
// Line density in a planar slice does NOT encode |E| (in 3-D, line count per area does).
// Optional hooks: field(x,y) → {ex,ey,E} (fast sampler), near(x,y) → {d: distance to nearest body surface, i: charge index or −1}.
function nearestBody(charges,x,y){let best=Infinity,idx=-1;for(let i=0;i<charges.length;i++){let c=charges[i],d=Math.hypot(x-c.x,y-c.y,c.z??0)-(c.radius??RADIUS);if(d<best){best=d;idx=i}}return {d:best,i:idx}}
function traceLine(charges,start,sign,{from=-1,hMin=.002,hMax=.1,maxLength=50,bounds=null,maxSteps=6000,stop=null,field=null,near=null}={}){
 const F=field||((x,y)=>sample(charges,x,y)),NB=near||((x,y)=>nearestBody(charges,x,y));
 const dir=(x,y)=>{let s=F(x,y);return s.E>0?[sign*s.ex/s.E,sign*s.ey/s.E,s.E]:[0,0,0]};
 let x=start.x,y=start.y,pts=[[x,y]],len=0,end='length',to=-1,surfaceSign=0;
 for(let n=0;n<maxSteps&&len<maxLength;n++){
  let nb=NB(x,y),h=Math.max(hMin,Math.min(hMax,.15*Math.max(nb.d+RADIUS*.5,0)));
  let k1=dir(x,y);if(k1[2]<1e-300){end='null';break}
  let k2=dir(x+h/2*k1[0],y+h/2*k1[1]),k3=dir(x+h/2*k2[0],y+h/2*k2[1]),k4=dir(x+h*k3[0],y+h*k3[1]);
  let dx=h*(k1[0]+2*k2[0]+2*k3[0]+k4[0])/6,dy=h*(k1[1]+2*k2[1]+2*k3[1]+k4[1])/6;x+=dx;y+=dy;len+=Math.hypot(dx,dy);pts.push([x,y]);
  let hit=NB(x,y);if(hit.i>=0&&hit.d<=0&&(hit.i!==from||n>3)){to=hit.i;end='charge';if(to!==from)pts.push([charges[to].x,charges[to].y]);break}
  if(stop&&n>2){let sg=stop(x,y);if(sg){end='surface';surfaceSign=sg;break}}
  if(bounds&&(x<bounds.x0||x>bounds.x1||y<bounds.y0||y>bounds.y1)){end='bounds';break}
 }
 return {points:pts,from,to,end,sign,length:len,surfaceSign};
}
function fieldLines(charges,{perCharge=16,bounds=null,hMin=.002,hMax=.1,maxLength=50,seedable=null,extraSeeds=[],stop=null,field=null,near=null}={}){
 const lines=[];
 // Optional: only some sources get their own seeds (conductor patches are seeded along the conductor outline instead).
 for(const sd of extraSeeds){let l=traceLine(charges,sd,sd.sign,{from:-1,hMin,hMax,maxLength,bounds,stop,field,near});
  // A line can only run from + to −: drop seeds that end on a surface or charge of their own sign (numerical noise in a screened region).
  let endSign=l.surfaceSign||(l.to>=0?Math.sign(charges[l.to].q):0);if(endSign===sd.sign||l.end==='null')continue;
  if(sd.sign<0){if(endSign>0)continue;l.points.reverse();l.reversed=true}lines.push(l)}
 charges.forEach((c,i)=>{if(!c.q||(seedable&&!seedable(i)))return;let sign=c.q>0?1:-1,r=(c.radius??RADIUS)*1.02;
  for(let k=0;k<perCharge;k++){let a=2*Math.PI*(k+.5)/perCharge,l=traceLine(charges,{x:c.x+r*Math.cos(a),y:c.y+r*Math.sin(a)},sign,{from:i,hMin,hMax,maxLength,bounds,stop,field,near});
   l.points.unshift([c.x,c.y]);
   // A line from a negative charge that ends on a positive one was already drawn from that positive charge.
   if(sign<0&&(l.to>=0&&charges[l.to].q>0||l.surfaceSign>0))continue;
   if(sign<0){l.points.reverse();l.reversed=true}
   lines.push(l)}
 });
 return lines;
}
// ---- Work meter (phase 1) ----
// ∫E·dl along a polyline (points in cm), Simpson's rule on sub-steps of at most maxStep cm.
// Returns volts; the work done by the field on charge q is q·∫E·dl. Conservative field ⇒ ∫E·dl = V(a) − V(b).
function lineIntegral(charges,points,{maxStep=.005}={}){
 let I=0,L=0;
 for(let p=1;p<points.length;p++){let [ax,ay]=points[p-1],[bx,by]=points[p],dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy);if(!d)continue;L+=d;
  // Split where the path crosses a sphere surface: E is continuous there but its slope jumps, which would spoil Simpson.
  let cuts=[0,1];for(const c of charges){let a=c.radius??RADIUS,fx=ax-c.x,fy=ay-c.y,A=dx*dx+dy*dy,B=2*(fx*dx+fy*dy),C=fx*fx+fy*fy-a*a,D=B*B-4*A*C;if(D>0){for(const t of [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)])if(t>0&&t<1)cuts.push(t)}}
  cuts.sort((u,v)=>u-v);
  for(let c=1;c<cuts.length;c++){let t0=cuts[c-1],t1=cuts[c],px=ax+t0*dx,py=ay+t0*dy,ex=dx*(t1-t0),ey=dy*(t1-t0),dd=d*(t1-t0);if(dd<=0)continue;
   let n=2*Math.max(1,Math.ceil(dd/maxStep/2)),hx=ex/n,hy=ey/n,sum=0;
   for(let k=0;k<=n;k++){let s=sample(charges,px+k*hx,py+k*hy),w=k===0||k===n?1:k%2?4:2;sum+=w*(s.ex*hx+s.ey*hy)}
   I+=sum/3*.01}}
 let a=points[0],b=points[points.length-1],Va=sample(charges,a[0],a[1]).V,Vb=sample(charges,b[0],b[1]).V;
 return {integral:I,Va,Vb,dV:Va-Vb,length:L,closed:points.length>2&&Math.hypot(a[0]-b[0],a[1]-b[1])<1e-12};
}
// ---- Equipotentials (phase 1) ----
// Marching squares on a node grid g[(j*(w+1))+i] (w×h cells). Returns segments [x0,y0,x1,y1] in grid units.
function contour(g,w,h,level){
 const out=[],W=w+1,lerp=(a,b)=>(level-a)/(b-a);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let a=g[j*W+i],b=g[j*W+i+1],c=g[(j+1)*W+i+1],d=g[(j+1)*W+i];
  if(![a,b,c,d].every(Number.isFinite))continue;
  let m=(a>level)|((b>level)<<1)|((c>level)<<2)|((d>level)<<3);if(m===0||m===15)continue;
  let e=[[i+lerp(a,b),j],[i+1,j+lerp(b,c)],[i+lerp(d,c),j+1],[i,j+lerp(a,d)]],ctr=(a+b+c+d)/4>level;
  const S={1:[[3,0]],2:[[0,1]],3:[[3,1]],4:[[1,2]],5:ctr?[[3,2],[0,1]]:[[3,0],[1,2]],6:[[0,2]],7:[[3,2]],8:[[2,3]],9:[[0,2]],10:ctr?[[0,3],[1,2]]:[[0,1],[2,3]],11:[[1,2]],12:[[1,3]],13:[[0,1]],14:[[0,3]]}[m];
  for(const [p,q] of S)out.push([e[p][0],e[p][1],e[q][0],e[q][1]]);
 }
 return out;
}

// ---- Gauss sphere (phase 2) ----
// Exact enclosed charge for uniformly charged source spheres: full, none, or the lens-volume fraction.
function enclosedFraction(R,a,D){
 if(D+a<=R)return 1;if(D>=R+a)return 0;if(D+R<=a)return R**3/a**3;
 let v=Math.PI*(R+a-D)**2*(D*D+2*D*a-3*a*a+2*D*R+6*a*R-3*R*R)/(12*D);return v/(4/3*Math.PI*a**3);
}
function enclosedCharge(charges,cx,cy,R){let q=0;for(const c of charges)q+=c.q*enclosedFraction(R,c.radius??RADIUS,Math.hypot(c.x-cx,c.y-cy,c.z??0));return q}
// Flux of E through the 3-D sphere centred at (cx,cy,0), radius R cm. Gauss–Legendre in cos θ, trapezoid in φ.
const GL={};
function legendre(n){if(GL[n])return GL[n];let x=[],w=[];for(let i=1;i<=n;i++){let z=Math.cos(Math.PI*(i-.25)/(n+.5)),pp;for(let it=0;it<100;it++){let p1=1,p2=0;for(let j=1;j<=n;j++){let p3=p2;p2=p1;p1=((2*j-1)*z*p2-(j-1)*p3)/j}pp=n*(z*p1-p2)/(z*z-1);let z1=z;z=z1-p1/pp;if(Math.abs(z-z1)<1e-15)break}x.push(z);w.push(2/((1-z*z)*pp*pp))}return GL[n]={x,w}}
function gaussFlux(charges,cx,cy,R,{n=null}={}){
 let gap=Infinity;for(const c of charges)gap=Math.min(gap,Math.abs(Math.hypot(c.x-cx,c.y-cy,c.z??0)-R)/R);
 let nt=n||Math.max(32,Math.min(192,Math.ceil(12/Math.max(gap,.02)))),np=2*nt,{x,w}=legendre(nt),F=0;
 for(let i=0;i<nt;i++){let ct=x[i],st=Math.sqrt(1-ct*ct);for(let j=0;j<np;j++){let ph=2*Math.PI*(j+.5)/np,nx=st*Math.cos(ph),ny=st*Math.sin(ph),nz=ct,s=sample(charges,cx+R*nx,cy+R*ny,R*nz);F+=w[i]*(s.ex*nx+s.ey*ny+s.ez*nz)}}
 F*=2*Math.PI/np*(R*.01)**2;
 let q=enclosedCharge(charges,cx,cy,R);return {flux:F,enclosed:q,expected:q*1e-9/EPS0,nTheta:nt};
}
// Potential of one elementary charge at 1 cm; contour levels are ±2^k of this (and 0).
const V1=K*ELEMENTARY_CHARGE/.01;
function potentialLevels(kMin=-3,kMax=3){let l=[0];for(let k=kMin;k<=kMax;k++)l.push(V1*2**k,-V1*2**k);return l.sort((a,b)=>a-b)}

return {nearestBody,enclosedFraction,enclosedCharge,gaussFlux,traceLine,fieldLines,lineIntegral,contour,potentialLevels,V1,sample,force,preset,elementaryPreset,ELEMENTARY_CHARGE,UNIT_NC,EPS0,K,RADIUS,E0,V0,U0};
});

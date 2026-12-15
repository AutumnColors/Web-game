(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.MagnetField=factory()})(globalThis,function(){
'use strict';
// Magnetostatics (phase 4): steady currents, exact Biot–Savart fields sampled on the plane z = 0.
// Wires: infinite straight wires along z through the plane (current I > 0 flows out of the screen, ⊙).
//   Their field lies in the plane: B = μ₀I/(2πr) φ̂. Wires have radius 0.1 cm (uniform current inside).
// Loops: circular current loops lying in the plane (I > 0 counter-clockwise seen from above).
//   On their own plane their field points purely along z; B_z uses complete elliptic integrals.
// Uniform B_z: an external field perpendicular to the plane (as inside a large solenoid).
// Units: cm, A, T.
const MU0=1.25663706212e-6,RADIUS=.1,B1=MU0/(2*Math.PI*.01);// B1 = field of 1 A at 1 cm = 2 × 10⁻⁵ T
function wireB(wires,x,y){
 let bx=0,by=0;
 for(const w of wires){let dx=(x-w.x)*.01,dy=(y-w.y)*.01,r2=dx*dx+dy*dy,a=(w.radius??RADIUS)*.01,f=MU0*w.I/(2*Math.PI)*(r2>=a*a?1/r2:1/(a*a));bx-=f*dy;by+=f*dx}
 return {bx,by};
}
// Vector potential A_z (relative): B = ∇×(A_z ẑ). Its contours are exactly the magnetic field lines of the wires,
// and equal steps of A_z make line spacing ∝ 1/|B| — line density shows field strength (exact for infinite wires).
function wireAz(wires,x,y){let A=0;for(const w of wires){let r=Math.hypot(x-w.x,y-w.y)*.01,a=(w.radius??RADIUS)*.01;A+=-MU0*w.I/(2*Math.PI)*(r>=a?Math.log(r/.01):Math.log(a/.01)+(r*r-a*a)/(2*a*a))}return A}
// Complete elliptic integrals K(m), E(m), parameter m = k², by the arithmetic–geometric mean.
function ellipKE(m){let a=1,b=Math.sqrt(1-m),c=Math.sqrt(m),s=c*c/2,p=1;for(let i=0;i<40&&Math.abs(c)>1e-16;i++){let an=(a+b)/2;c=(a-b)/2;b=Math.sqrt(a*b);a=an;p*=2;s+=p*c*c/2}let K=Math.PI/(2*a);return {K,E:K*(1-s)}}
function loopBz(loops,x,y){
 let bz=0;
 for(const L of loops){let R=L.R*.01,rho=Math.hypot(x-L.x,y-L.y)*.01,a=(L.radius??RADIUS)*.01;
  if(Math.abs(rho-R)<a)rho=R+(rho>=R?a:-a);// wire thickness: clamp inside the conductor
  if(rho<1e-12){bz+=MU0*L.I/(2*R);continue}
  let m=4*R*rho/((R+rho)**2),{K,E}=ellipKE(m);bz+=MU0*L.I/(2*Math.PI)*(K+(R*R-rho*rho)/((R-rho)**2)*E)/(R+rho)}
 return bz;
}
function field(world,x,y){let w=wireB(world.wires||[],x,y),bz=(world.bUniform||0)+loopBz(world.loops||[],x,y);return {bx:w.bx,by:w.by,bz,B:Math.hypot(w.bx,w.by,bz)}}
// Ampère's law: ∮B·dl along a polyline (cm) vs μ₀ I_enc (winding number of the path around each wire).
function winding(points,x,y){let a=0;for(let i=1;i<points.length;i++){let a0=Math.atan2(points[i-1][1]-y,points[i-1][0]-x),a1=Math.atan2(points[i][1]-y,points[i][0]-x),d=a1-a0;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;a+=d}return a/(2*Math.PI)}
function ampere(wires,points,{maxStep=.005}={}){
 let I=0;
 for(let p=1;p<points.length;p++){let [ax,ay]=points[p-1],[bx,by]=points[p],dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy);if(!d)continue;
  let n=2*Math.max(1,Math.ceil(d/maxStep/2)),hx=dx/n,hy=dy/n,s=0;for(let k=0;k<=n;k++){let b=wireB(wires,ax+k*hx,ay+k*hy),w=k===0||k===n?1:k%2?4:2;s+=w*(b.bx*hx+b.by*hy)}I+=s/3*.01}
 let a=points[0],b=points[points.length-1],closed=points.length>2&&Math.hypot(a[0]-b[0],a[1]-b[1])<1e-12;
 let enc=0,partial=false;if(closed)for(const w of wires){let n=Math.round(winding(points,w.x,w.y));enc+=n*w.I;
  for(let i=1;i<points.length;i++){let [x0,y0]=points[i-1],[x1,y1]=points[i],dx=x1-x0,dy=y1-y0,t=Math.max(0,Math.min(1,((w.x-x0)*dx+(w.y-y0)*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(w.x-x0-t*dx,w.y-y0-t*dy)<(w.radius??RADIUS))partial=true}}
 return {integral:I,closed,enclosed:enc,expected:MU0*enc,partial};
}
// Force per unit length on each wire from all others: F/L = I ẑ × B (N/m).
function wireForces(wires){return wires.map((w,i)=>{let b=wireB(wires.filter((_,j)=>j!==i),w.x,w.y);return {fx:-w.I*b.by,fy:w.I*b.bx}})}
function presets(){return {
 parallel:{label:'Parallel wires (attract)',wires:[{x:-1,y:0,I:1},{x:1,y:0,I:1}],loops:[],bUniform:0},
 antiparallel:{label:'Antiparallel wires (repel)',wires:[{x:-1,y:0,I:1},{x:1,y:0,I:-1}],loops:[],bUniform:0},
 ampere:{label:'Ampère’s law: three wires',wires:[{x:-.8,y:.3,I:2},{x:.7,y:-.4,I:-1},{x:2.8,y:1.2,I:1.5}],loops:[],bUniform:0,ampere:Array.from({length:97},(_,i)=>{let t=2*Math.PI*(i%96)/96;return [.1+2*Math.cos(t),2*Math.sin(t)*.8]})},
 loop:{label:'Current loop (field through the plane)',wires:[],loops:[{x:0,y:0,R:2,I:1}],bUniform:0}
}}
return {MU0,B1,RADIUS,wireB,wireAz,loopBz,ellipKE,field,winding,ampere,wireForces,presets};
});

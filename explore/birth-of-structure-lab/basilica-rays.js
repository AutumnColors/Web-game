/* Basilica tutorial geometry, independent of the viewer. Complex numbers are [x,y]. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BasilicaRays=api;})(globalThis,()=>{
'use strict';
const TAU=2*Math.PI, alpha=(1-Math.sqrt(5))/2;
const norm=z=>Math.hypot(...z), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), neg=z=>[-z[0],-z[1]];
const f=([x,y])=>[x*x-y*y-1,2*x*y], add1=([x,y])=>[x+1,y];
function sqrt([x,y]){const r=Math.hypot(x,y);if(x>=0){const a=Math.sqrt((r+x)/2);return a?[a,y/(2*a)]:[0,0];}const b=(y<0?-1:1)*Math.sqrt((r-x)/2);return [y/(2*b),b];}
function div([a,b],[c,d]){const q=c*c+d*d;return [(a*c+b*d)/q,(b*c-a*d)/q];}
const polar=(r,t)=>[r*Math.cos(TAU*t),r*Math.sin(TAU*t)];
const closer=(z,ref)=>dist(z,ref)<=dist(neg(z),ref)?z:neg(z);
// Inverse of F=f^2=z^4-2z^2 on the basin of zero, using a cancellation-free formula.
// Lift the radial path from small radius; retain the branch at every return level.
function internal(theta, samples=150,max=.99999){
 if(!Number.isFinite(theta)||!(max>0&&max<1))throw Error('Invalid internal coordinate');
 const points=[[0,0]],radii=[0],previous=[];
 for(let i=1;i<=samples;i++){
  const r=max*(1-Math.pow(1-i/samples,3));let h=-Math.log(r),n=0;
  while(h*2**n<20)n++;
  let w=neg(polar(Math.exp(-h*2**n)/2,theta*2**n));
  previous[n]=w;
  for(let j=n-1;j>=0;j--){
   const q=sqrt(add1(w)),z=sqrt(div(neg(w),add1(q)));
   const ref=previous[j]||neg(polar(1,theta*2**j));
   w=closer(z,ref);previous[j]=w;
  }
  points.push(w);radii.push(r);
 }
 return {theta,points,radii};
}
// f: U_{-1} -> U_0 is conformal; use its negative square-root inverse.
function other(ray){return {...ray,points:ray.points.map(z=>neg(sqrt(add1(z))))};}
function pullback(points,sign=1){
 let last=null;return points.map(p=>{let z=sqrt(add1(p));if(last&&norm(last)>1e-14)z=closer(z,last);else if(sign<0)z=neg(z);last=z;return z;});
}
function angles(depth){let a=[1/3,2/3];for(let i=0;i<depth;i++)a=[...new Set(a.flatMap(t=>[t/2,(t+1)/2]))];return a.sort((a,b)=>a-b);}
function anchors(depth){let a=[[alpha,0]];for(let i=0;i<depth;i++){const next=[];for(const p of a)for(const q of [sqrt(add1(p)),neg(sqrt(add1(p)))])if(!next.some(x=>dist(x,q)<1e-12))next.push(q);a=next;}return a;}
function match(rays,depth,tolerance=.012){
 const a=anchors(depth),groups=a.map(point=>({point,rays:[]}));
 for(const ray of rays){const end=ray.points.at(-1);if(!end||!end.every(Number.isFinite))continue;let g=groups.reduce((a,b)=>dist(a.point,end)<dist(b.point,end)?a:b);const earlier=ray.points[Math.max(0,ray.points.length-11)];const reached=ray.potentials?.at(-1)<=1.00001e-6;if(reached&&earlier&&dist(end,g.point)<tolerance&&dist(end,g.point)<dist(earlier,g.point)&&!g.rays.some(t=>Math.abs(t-ray.theta)<1e-12))g.rays.push(ray.theta);}
 return groups.filter(g=>g.rays.length===2);
}
function external(theta,inverse,samples=100){
 const points=[],potentials=[],state={};
 for(let i=0;i<=samples;i++){const g=1.2*Math.exp(Math.log(1e-6/1.2)*i/samples),z=inverse(g,TAU*theta,-1,0,2,0,state);if(!z.every(Number.isFinite))break;points.push(z);potentials.push(g);}
 return {theta,points,potentials};
}
function skeleton(depth=2){
 const a=internal(0),b=other(a);
 // The two rays approach alpha from opposite basins. Do not invent the tiny missing segment.
 let edges=[b.points,a.points];let layer=edges;
 for(let k=0;k<depth;k++){layer=layer.flatMap(p=>[pullback(p),pullback(p,-1)]);edges=edges.concat(layer);}
 return edges;
}
return {alpha,f,dist,internal,other,pullback,angles,anchors,match,external,skeleton};
});
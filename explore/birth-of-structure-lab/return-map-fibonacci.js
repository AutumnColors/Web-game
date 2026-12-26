/* Numerical first-return partition at a Fibonacci closest-return level.
   The target is a disk centered at the critical point, not a certified puzzle piece.
   Radius is between the two closest critical displacements; all orbit lengths
   are native f-steps, even though the display uses the current normalized coordinates. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.FibonacciReturn=factory();
})(typeof globalThis!=='undefined'?globalThis:self,()=>{
'use strict';
const colors={previous:'#42d8c0',current:'#ffd36a',other:'#9b82d6',escaped:'#263745',unresolved:'#697789',outside:'#101923'};
function spec(c){
 const k=c?.pathClock,r=c?.returnMap;
 if(c?.fractal!=='julia'||c.juliaPower!==2||!r||r.degree!==2||k?.rule!=='fibonacci'||k.degree!==2||k.im!==0||c.seed?.im!==0||k.re!==c.seed.re||r.c?.re!==k.re||r.c?.im!==0)return null;
 if(!Number.isInteger(k.p)||k.p<1||!Number.isInteger(k.q)||k.q<=k.p||!Number.isInteger(k.maxLevel)||k.maxLevel<1||k.maxLevel>14)return null;
 let p=k.p,q=k.q,level=1;
 while(q<r.period&&q<=512&&level<k.maxLevel){[p,q]=[q,p+q];level++;}
 if(q!==r.period||q>512||q<=p)return null;
 // Verify that the selected times actually are consecutive closest returns.
 // The next level's disk contains f^q(0), but no earlier critical iterate.
 let z=0,previous=Infinity,previousTime=0;
 for(let n=1;n<=q;n++){
  z=z*z+k.re;
  if(!Number.isFinite(z)||Math.abs(z)>2)return null;
  if(n!==q&&Math.abs(z)<previous){previous=Math.abs(z);previousTime=n;}
 }
 const current=Math.abs(z),scale=Math.hypot(r.scale?.re,r.scale?.im);
 if(previousTime!==p||!(current>1e-13&&current<previous)||!(scale>0&&Number.isFinite(1/scale)))return null;
 const radius=Math.sqrt(current*previous),uRadius=radius/scale;
 if(!(uRadius>0&&Number.isFinite(uRadius)))return null;
 return {p,q,level,cr:k.re,sr:r.scale.re,si:r.scale.im,radius,radius2:radius*radius,uRadius,limit:Math.min(4096,4*q)};
}
// Positive: least native iterate returning to disk. 0: outside initial disk,
// -1: no return within horizon, -2: escaped before returning. This function
// is also serialized directly into the rendering worker.
function sampleFirstReturn(x,y,s){
 let zr=s.sr*x-s.si*y,zi=s.sr*y+s.si*x;
 if(!(zr*zr+zi*zi<s.radius2))return 0;
 const escape2=Math.max(4,s.cr*s.cr);
 for(let n=1;n<=s.limit;n++){
  const t=zr*zr-zi*zi+s.cr;zi=2*zr*zi;zr=t;
  const r2=zr*zr+zi*zi;
  if(r2<s.radius2)return n;
  if(!(r2<=escape2))return -2;
 }
 return -1;
}
function kind(n,s){return n===s.p?'previous':n===s.q?'current':n>0?'other':n===0?'outside':n===-2?'escaped':'unresolved';}
function text(n,s){return n>0?'First return · '+n+' native steps'+(n===s.p?' · previous Fibonacci time':n===s.q?' · current Fibonacci time':' · other return'):n===0?'Outside the starting disk':n===-2?'Escaped before returning':'No return observed in '+s.limit+' native steps';}
return {spec,sample:sampleFirstReturn,kind,text,colors};
});

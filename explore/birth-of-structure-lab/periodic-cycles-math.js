/* Bounded numerical inventory of primitive cycles of z^d+c.
 * The Attachment Finder jet evaluates f^p and its complex multiplier.
 * A return residual alone is not evidence of a primitive cycle. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('../../shared/universality/return-field.js'),require('../../shared/universality/attachment-finder.js'));
 else root.PeriodicCyclesMath=factory(root.UniversalityReturnField,root.AttachmentFinder);
})(globalThis,(F,A)=>{
'use strict';
const {C,add,sub,mul,div,abs,powInt,isFinite:finite}=F.complex;
const MAX_PERIOD=64, MAX_DEGREE=64, NEUTRAL=1e-6;
const validPeriod=p=>Number.isInteger(p)&&p>=1&&p<=MAX_PERIOD;
const distance=(a,b)=>abs(sub(a,b));
const step=(z,c,d)=>add(powInt(z,d),c);
const classification=m=>Math.abs(m-1)<=NEUTRAL?'neutral':m<1?'attracting':'repelling';
// For the auto inventory, include low periods and the divisors of the
// detected attracting period; a bound Path Finder clock adds its generations.
function periods(clock,attractingPeriod,selected=0){
 if(validPeriod(selected))return [selected];
 const ps=new Set([1,2,4]);
 if(Number.isInteger(attractingPeriod)&&attractingPeriod>0){
  for(let p=1;p<=MAX_PERIOD;p++)if(attractingPeriod%p===0)ps.add(p);
 }else for(let p=8;p<=16;p*=2)ps.add(p);
 if(clock&&!clock.rule&&Number.isInteger(clock.m)&&clock.m>=2&&validPeriod(clock.p)){
  for(let p=clock.p;p<=MAX_PERIOD;p*=clock.m)ps.add(p);
 }
 return [...ps].sort((a,b)=>a-b);
}
function verify(z,c,d,p){
 if(!finite(z)||!finite(c)||!validPeriod(p))return null;
 const tol=2e-10*Math.max(1,abs(z));
 const j=A.jet(z,c,d,p);
 if(!j||!finite(j.A)||distance(j.w,z)>tol)return null;
 // Reject lower periods (including numerically unresolved coalescence).
 for(let q=1;q<p;q++)if(p%q===0){
  const low=A.jet(z,c,d,q);
  if(!low||distance(low.w,z)<=tol)return null;
 }
 const points=[];let w=z;
 for(let i=0;i<p;i++){points.push(w);w=step(w,c,d);if(!finite(w))return null;}
 // Verify a full return and multiplier at every phase; a badly conditioned
 // repelling solution may close at one seed but not at its rounded images.
 const m=abs(j.A),kind=classification(m);
 // At a multiplier-one collision, a tiny residual can represent a multiple
 // lower-period root. Refuse unresolved phase separations at this precision.
 const phaseTol=distance(j.A,C(1))<=NEUTRAL?1e-4:2e-10;
 for(const w of points){
  const r=A.jet(w,c,d,p);
  if(!r||!finite(r.A)||distance(r.w,w)>2e-8*Math.max(1,abs(w))||distance(r.A,j.A)>2e-7*Math.max(1,m))return null;
  for(let q=1;q<p;q++)if(p%q===0){
   const low=A.jet(w,c,d,q);
   if(!low||distance(low.w,w)<=phaseTol*Math.max(1,abs(w)))return null;
  }
 }
 const first=points.reduce((best,w,i)=>w.re<points[best].re||w.re===points[best].re&&w.im<points[best].im?i:best,0);
 return {period:p,points:points.slice(first).concat(points.slice(0,first)),multiplier:j.A,modulus:m,kind,residual:distance(j.w,z)};
}
function refine(z,c,d,p){
 for(let i=0;i<40;i++){
  const j=A.jet(z,c,d,p);if(!j)return null;
  const r=sub(j.w,z),der=sub(j.A,C(1));
  if(abs(r)<=1e-14*Math.max(1,abs(z))&&abs(der)<1e-12)return verify(z,c,d,p);
  const delta=div(r,der);
  if(!finite(delta))return null;
  if(abs(delta)<=2e-13*Math.max(1,abs(z)))return verify(z,c,d,p);
  z=sub(z,delta);
 }
 return null;
}
function sqrt(z){const r=abs(z);return C(Math.sqrt(Math.max(0,(r+z.re)/2)),(z.im<0?-1:1)*Math.sqrt(Math.max(0,(r-z.re)/2)));}
function quadratic(c,p){
 // f(z)-z and its exact period-two quotient (f²(z)-z)/(f(z)-z).
 const q=sqrt(p===1?C(1-4*c.re,-4*c.im):C(-3-4*c.re,-4*c.im)),b=p===1?1:-1;
 return [C((b+q.re)/2,q.im/2),C((b-q.re)/2,-q.im/2)];
}
function same(a,b){
 const eps=a.kind==='neutral'&&b.kind==='neutral'?2e-6:2e-8;
 return a.period===b.period&&a.points.some(z=>distance(z,b.points[0])<=eps*Math.max(1,abs(z)));
}
function search({c,d,requested,attracting=null}){
 const rows=[];
 if(!finite(c)||!Number.isInteger(d)||d<2||d>MAX_DEGREE)return rows;
 for(const p of [...new Set(requested)].filter(validPeriod)){
  const cycles=[],exact=d===2&&p<=2,cap=p<=4?24:8;
  const addCycle=q=>{if(q&&!cycles.some(a=>same(a,q))&&cycles.length<cap)cycles.push(q);};
  if(attracting?.period===p&&attracting.points?.length)addCycle(verify(C(...attracting.points[0]),c,d,p));
  if(exact){
   for(const z of quadratic(c,p))addCycle(verify(z,c,d,p));
  }else{
   // Prefer the critical orbit and real seeds: these recover old real
   // period-doubling cycles before sampling unrelated complex roots.
   const seeds=[C(0)],R=Math.max(2,abs(c)+1);
   let z=C(0);
   for(let i=0;i<Math.min(2*p+8,96);i++){z=step(z,c,d);if(!finite(z)||abs(z)>R)break;seeds.push(z);}
   const n=p<=4?32:20;
   for(let i=0;i<=n;i++)seeds.push(C(R*(2*i/n-1)));
   // A finite deterministic search, not an enumeration of d^p roots.
   for(let i=0;i<(p<=4?96:48);i++){
    const t=i*2.399963229728653,r=R*Math.sqrt((i+.5)/(p<=4?96:48));
    seeds.push(C(r*Math.cos(t),r*Math.sin(t)));
   }
   for(const z of seeds){if(cycles.length>=cap)break;addCycle(refine(z,c,d,p));}
  }
  rows.push({period:p,cycles,method:exact?'quadratic formula':'bounded Newton search'});
 }
 return rows;
}
return {MAX_PERIOD,MAX_DEGREE,NEUTRAL,periods,verify,search};
});

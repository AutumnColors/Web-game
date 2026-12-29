/* Multiplier-coordinate period doubling for marked, simple critical points.
   Only the map, two derivatives and critical points are family-specific.
   No external rays, stored accumulation coordinates or scaling constants. */
(function(root,factory){
 if(typeof module==='object')module.exports=factory(require('./return-field.js'));
 else root.MultiplierPath=factory(root.UniversalityReturnField);
})(globalThis,F=>{
'use strict';
const {C,add,sub,mul,div,scale,abs,isFinite:finite}=F.complex;
const ONE=C(1),ZERO=C(0),EPS=Number.EPSILON;
const families={
 quadratic:{critical:[C(0)],evaluate(z,c){return [add(mul(z,z),c),scale(z,2),C(2)];}},
 joukowski:{critical:[C(1),C(-1)],evaluate(z,c){
  const v=div(ONE,z),v2=mul(v,v);
  return [add(add(z,v),c),sub(ONE,v2),scale(mul(v,v2),2)];
 }}
};
const family=id=>families[id];
const check=o=>{if(Date.now()>o.deadline)throw Error('Time budget reached.');};
function jet(f,z,c,p){
 let w=z,A=ONE,B=ZERO,H=ZERO,K=ZERO;
 for(let i=0;i<p;i++){
  const [next,d,dd]=f.evaluate(w,c);
  H=add(mul(d,H),mul(dd,mul(A,A)));
  K=add(mul(d,K),mul(dd,mul(A,B)));
  A=mul(d,A);B=add(mul(d,B),ONE);w=next;
  if(!finite(w)||abs(w)>1e12||!finite(A)||!finite(B)||!finite(H)||!finite(K))return null;
 }
 return {w,A,B,H,K};
}
function linear(j,r,s){
 const a=sub(j.A,ONE),det=sub(mul(a,j.K),mul(j.B,j.H));
 return {dz:div(sub(mul(r,j.K),mul(j.B,s)),det),dc:div(sub(mul(a,s),mul(j.H,r)),det)};
}
function correct(f,z,c,p,target,reach){
 const initial=c;
 for(let i=0;i<24;i++){
  const j=jet(f,z,c,p);if(!j)return null;
  const r=sub(j.w,z),s=sub(j.A,target),u=linear(j,r,s);
  if(!finite(u.dz)||!finite(u.dc))return null;
  if(abs(r)<1e-10&&abs(s)<2e-7&&abs(u.dc)<=32*EPS*Math.max(1,abs(c))&&abs(u.dz)<1e-8)return {z,c,lambda:j.A};
  z=sub(z,u.dz);c=sub(c,u.dc);
  if(abs(sub(c,initial))>reach)return null;
 }
 return null;
}
function trace(f,start,p,from,to,o){
 let {z,c}=start,t=0,h=1/8;
 const ray=[c],span=sub(to,from);
 while(t<1){
  check(o);h=Math.min(h,1-t);
  const j=jet(f,z,c,p),u=j&&linear(j,sub(z,j.w),scale(span,h));
  if(!u||!finite(u.dc)||!finite(u.dz))throw Error('Singular multiplier coordinate.');
  const guess=add(c,u.dc),reach=.5*abs(u.dc)+128*EPS*Math.max(1,abs(c));
  const next=correct(f,add(z,u.dz),guess,p,add(from,scale(span,t+h)),reach);
  if(!next||abs(sub(next.z,add(z,u.dz)))>.5*abs(u.dz)+1e-11){
   h/=2;if(h<1e-6)throw Error('Multiplier continuation is precision-limited.');continue;
  }
  ({z,c}=next);t=Math.min(1,t+h);ray.push(c);h=Math.min(1/8,1.5*h);
 }
 return {z,c,ray};
}
function criticalReturn(f,u,c,p){
 let z=u,v=ZERO,min=Infinity;
 for(let i=1;i<=p;i++){
  const [w,d]=f.evaluate(z,c);v=add(mul(d,v),ONE);z=w;
  if(!finite(z)||!finite(v)||abs(z)>1e12)return null;
  if(i<p&&p%i===0)min=Math.min(min,abs(sub(z,u)));
 }
 return {r:sub(z,u),v,min};
}
function center(f,u,c,p,reach){
 const start=c;let best=null;
 for(let i=0;i<45;i++){
  const j=criticalReturn(f,u,c,p);if(!j)return null;
  const d=div(j.r,j.v),err=abs(d);
  if(!finite(d))return null;
  if(abs(j.r)<1e-7&&j.min>Math.max(1e-8,100*abs(j.r))&&err<=64*EPS*Math.max(1,abs(c)))return {c,z:u,period:p,critical:u};
  if(best&&err>=best.err)return null;
  best={err};c=sub(c,d);
  if(abs(sub(c,start))>reach)return null;
 }
 return null;
}
// Only finite, attracting primitive cycles reached by the selected marked critical orbit.
function attract(f,u,c,o){
 let z=u;
 for(let block=0;block<8;block++){
  check(o);
  for(let i=0;i<(256<<block);i++){
   z=f.evaluate(z,c)[0];if(!finite(z)||abs(z)>1e8)return null;
  }
  let w=z;
  for(let p=1;p<=1024;p++){
   w=f.evaluate(w,c)[0];if(!finite(w)||abs(w)>1e8)return null;
   if(abs(sub(w,z))>1e-7)continue;
   let v=z;
   for(let k=0;k<20;k++){
    const j=jet(f,v,c,p);if(!j)break;
    const d=div(sub(j.w,v),sub(j.A,ONE));if(!finite(d))break;
    v=sub(v,d);
    if(abs(d)<1e-10){
     const q=jet(f,v,c,p);
     if(q&&abs(q.A)<1-1e-8&&abs(sub(q.w,v))<1e-9&&abs(sub(v,z))<1e-5)return {z:v,c,period:p,lambda:q.A};
     break;
    }
   }
  }
 }
 return null;
}
function resolve(input,options={}){
 const f=family(input.family),o={deadline:Date.now()+8000,...options};
 if(!f)return {status:'unsupported',reason:'Unsupported multiplier family.'};
 const candidates=input.critical?f.critical.filter(u=>abs(sub(u,input.critical))<1e-12):f.critical;
 const c=input.parameter||input.center;
 if(!finite(c))return {status:'unresolved',reason:'Select a finite parameter.'};
 const matches=[];
 try{
  for(const u of candidates){
   check(o);
   if(input.center&&Number.isInteger(input.period)&&input.period>0&&input.period<=2048){
    const k=center(f,u,c,input.period,1e-7);
    if(k&&k.c&&abs(sub(k.c,c))<1e-8){matches.push(k);continue;}
   }
   const a=attract(f,u,c,o);if(!a)continue;
   const end=trace(f,a,a.period,a.lambda,ZERO,o);
   const k=center(f,u,end.c,a.period,1e-6);
   if(k?.c)matches.push(k);
  }
 }catch(e){return {status:'unresolved',reason:e.message};}
 if(matches.length!==1)return {status:matches.length?'ambiguous':'unresolved',reason:matches.length?'Both marked critical orbits resolve to centers. Select one critical orbit.':'No finite attracting component was resolved. Select inside a bulb.'};
 return {status:'verified',degree:2,family:input.family,center:matches[0].c,critical:matches[0].critical,period:matches[0].period};
}
function estimate(centers,f,critical,p){
 if(centers.length<5)return {status:'unresolved',reason:'At least five verified centers are needed.'};
 const values=[];
 for(let i=2;i<centers.length;i++){
  const gap=sub(centers[i],centers[i-1]),delta=div(sub(centers[i-1],centers[i-2]),gap);
  const limit=add(centers[i],div(gap,sub(delta,ONE)));
  if(!finite(delta)||!finite(limit)||abs(delta)<=1.5)return {status:'unresolved',reason:'Center gaps do not yet shrink geometrically.'};
  values.push({delta,limit});
 }
 const a=values.at(-2),b=values.at(-1),drift=abs(sub(a.delta,b.delta))/abs(b.delta);
 if(drift>.02)return {status:'unresolved',reason:'Successive gap ratios have not settled.'};
 const uncertainty=Math.max(abs(sub(a.limit,b.limit)),32*EPS*Math.max(1,abs(b.limit)));
 let z=critical,n=0,previous=null,lastRatio=null,alpha=null,bestDrift=.02;
 for(let i=0;i<centers.length-1;i++){
  for(;n<p*2**i;n++)z=f.evaluate(z,b.limit)[0];
  if(!finite(z))break;
  const d=sub(z,critical);
  if(previous){const ratio=div(previous,d);if(finite(ratio)&&abs(ratio)>1&&lastRatio){const drift=abs(sub(ratio,lastRatio))/abs(ratio);if(drift<bestDrift){alpha=ratio;bestDrift=drift;}}lastRatio=ratio;}
  previous=d;
 }
 return {status:'estimated',limit:b.limit,delta:b.delta,alpha,uncertainty,drift};
}
function discover(input,options={}){
 const f=family(input.family),o={deadline:Date.now()+8000,...options},steps=[],centers=[],periods=[];
 const first=resolve(input,o);
 if(first.status!=='verified')return {...first,steps,centers,periods};
 const u=first.critical;let c=first.center,p=first.period,stop;
 centers.push(c);periods.push(p);
 try{
  for(let i=0;i<Math.min(options.maxGenerations??10,12);i++){
   check(o);if(p*2>2048)throw Error('Period limit reached (2048).');
   const parent=trace(f,{z:u,c},p,ZERO,C(-1),o),j=jet(f,parent.z,parent.c,p);
   const tangent=linear(j,ZERO,C(-1)).dc,step=scale(tangent,.25);
   if(abs(step)<1e5*EPS*Math.max(1,abs(c)))throw Error('Child component is below the reliable precision scale.');
   let child=null;
   for(const factor of [1,.85,1.2,.7,1.45]){
    check(o);
    const k=center(f,u,add(parent.c,scale(step,factor)),2*p,1.5*abs(step));
    if(!k?.c)continue;
    // Follow the candidate child back towards its birth (λ=+1). Solve the
    // lower-period parent at that end and verify the same λ=−1 attachment.
    try{
     const edge=trace(f,k,2*p,ZERO,C(.98),o);
     const paired=jet(f,edge.z,edge.c,p);
     const midpoint=scale(add(edge.z,paired.w),.5);
     const root=correct(f,midpoint,edge.c,p,C(-1),.2*abs(step));
     if(!root||abs(sub(root.c,parent.c))>Math.max(1e-5*abs(step),128*EPS*Math.max(1,abs(c))))continue;
     child={...k,ray:[parent.c,...edge.ray.slice().reverse()]};break;
    }catch(e){if(Date.now()>o.deadline)throw e;}
   }
   if(!child)throw Error('No primitive doubled center connected to the same attachment was verified.');
   steps.push({attachment:parent.c,rootCycle:parent.z,ray:parent.ray,childRay:child.ray,rotation:{k:1},childCenter:child.c});
   c=child.c;p*=2;centers.push(c);periods.push(p);
   options.onProgress?.({stage:'generation',generation:i+1,period:p});
  }
  stop={status:'budget',reason:'Generation limit reached.'};
 }catch(e){stop={status:'unresolved',reason:e.message};}
 return {status:steps.length?'partial':'unresolved',family:input.family,critical:u,degree:2,multiplier:2,steps,periods,centers,stop,accumulation:estimate(centers,f,u,first.period)};
}
return {resolve,discover,jet,families};
});

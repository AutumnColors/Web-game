// Library specimens only. δ seeds the center search, α sets the Julia lens scale.
(function(root,factory){
 if(typeof module==='object')module.exports=factory(require('../../shared/universality/return-field.js'));
 else root.CascadePath=factory(root.UniversalityReturnField);
})(globalThis,function(F){
'use strict';
const {C,add,sub,scale,abs,div,mul,powInt,isFinite:finite}=F.complex;
const mix=(a,b,t)=>add(a,scale(sub(b,a),t));
function choices(saved,d,extra=[]){
 const estimates=extra.filter(p=>p.d===d).map(p=>({
  id:'estimated-'+d+'-'+p.m,criticalDegree:d,repetition:p.m,
  levels:{max:5},specimens:[{c:{value:p.limit}}],alpha:{value:p.alpha},delta:{value:p.delta},
  centers:p.centers.slice(0,6)
 }));
 return F.buildRegistry(saved).classes.filter(k=>k.criticalDegree===d&&k.basePeriod===1&&
  [k.alpha.value,k.delta.value].every(x=>finite(x)&&abs(x)>1)&&finite(k.specimens[0].c.value)).concat(estimates);
}
// Solve f^N(z)=z and (f^N)'(z)=exp(±2πi/m) jointly. Propagate both
// derivatives of the multiplier so no finite-difference scale is needed.
function attachment(a,b,d,m,side){
 const target=m===2?C(-1):C(Math.cos(2*Math.PI/m),side*Math.sin(2*Math.PI/m));
 const gap=abs(sub(b.c,a.c));
 for(const fraction of [.55,.35,.7]){
  let c=mix(a.c,b.c,fraction),z=C(0);
  for(let j=0;j<a.N;j++)z=add(powInt(z,d),c);
  for(let iter=0;iter<24;iter++){
   let w=z,u=C(1),v=C(0),h=C(0),k=C(0);
   for(let j=0;j<a.N;j++){
    const p=scale(powInt(w,d-1),d),q=scale(powInt(w,d-2),d*(d-1));
    h=add(mul(p,h),mul(q,mul(u,u)));
    k=add(mul(p,k),mul(q,mul(u,v)));
    u=mul(p,u);v=add(mul(p,v),C(1));w=add(powInt(w,d),c);
   }
   const r=sub(w,z),s=sub(u,target),t=sub(u,C(1)),det=sub(mul(t,k),mul(v,h));
   if(abs(r)<1e-10&&abs(s)<1e-8&&abs(sub(c,a.c))<gap&&abs(sub(c,b.c))<gap)return c;
   z=sub(z,div(sub(mul(r,k),mul(v,s)),det));
   c=sub(c,div(sub(mul(t,s),mul(h,r)),det));
   if(!finite(z)||!finite(c)||abs(sub(c,a.c))>gap)break;
  }
 }
 return null;
}
function build(cls,start=0){
 const limit=cls.specimens[0].c.value,d=cls.criticalDegree,m=cls.repetition;
 const {rows,failure}=cls.centers?{rows:cls.centers.map((c,n)=>({c,n,N:m**n}))}:F.cascadeCenters(cls,limit,{levels:cls.levels.max});
 if(failure)throw Error(failure);
 const points=[],side=cls.centers?1:Math.sign(limit.im);
 function push(c,kind,label,n){
  const last=points.at(-1);
  points.push({c,kind,label,n,length:last?last.length+abs(sub(c,last.c)):0});
 }
 for(const a of rows.slice(start)){
  push(a.c,'center','Period '+a.N+' center',a.n);
  const b=rows[a.n+1];
  if(b){
   const c=attachment(a,b,d,m,side);
   if(c)push(c,'fork',a.N+' → '+b.N+' bifurcation',a.n+.5);
  }
 }
 const last=points.at(-1),tail=sub(limit,last.c);
 push(limit,'limit','Accumulation · library estimate',last.n+1);
 push(add(limit,scale(tail,4)),'beyond','Straight extension',last.n+2);
 return {points,cls,rows,limit:points.length-2};
}
function sample(path,t){
 const p=path.points,i=Math.floor(t),a=p[i],b=p[i+1];
 if(i===t)return a;
 const f=t-i;
 return {c:mix(a.c,b.c,f),length:a.length+f*(b.length-a.length),n:a.n+f*(b.n-a.n),
  label:i===path.limit?'Straight extension':'Between landmarks'};
}
function position(path,key,x){
 const pts=path.points,i=pts.findIndex(p=>p[key]>=x);
 if(i<0)return pts.length-1;
 if(!i)return 0;
 const a=pts[i-1][key];
 return i-1+(x-a)/(pts[i][key]-a);
}
return {attachment,choices,build,sample,position};
});

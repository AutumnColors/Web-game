/* Quadratic external-ray tutorial. Angles are in turns, G = log |Phi|. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BottcherRayMath=api;})(globalThis,()=>{
'use strict';
const TAU=2*Math.PI, wrap=t=>((t%1)+1)%1, signed=t=>t-Math.round(t);
const abs=z=>Math.hypot(...z), angle=z=>Math.atan2(z[1],z[0])/TAU;
const polar=(r,t)=>[r*Math.cos(TAU*wrap(t)),r*Math.sin(TAU*wrap(t))];
const f=([x,y],c)=>[x*x-y*y+c,2*x*y];
const systems=[{name:'Basilica',c:-1,angles:[1/3,2/3],labels:['1/3','2/3']},{name:'Airplane',c:-1.7548776662466927,angles:[3/7,4/7],labels:['3/7','4/7']}];
// Start at infinity and continuously lift the ray at each inverse level.
// The root nearer the previous sample keeps the correct analytic branch.
function inverse(g,t,c){
 if(!(g>0))throw Error('Potential must be positive');
 let h=20,prev=[];
 function lift(v){
  let n=0;while(v*2**n<20)n++;
  const out=[];out[n]=polar(Math.exp(v*2**n),t*2**n);
  for(let k=n-1;k>=0;k--){
   const p=[out[k+1][0]-c,out[k+1][1]],a=angle(p)/2,
    ref=prev[k]?angle(prev[k]):wrap(t*2**k);
   out[k]=polar(Math.sqrt(abs(p)),a+Math.round(2*(ref-a))/2);
   if(prev[k]&&Math.abs(signed(angle(out[k])-ref))>1/12)return null;
  }
  return out;
 }
 if(g>=20)return polar(Math.exp(g),t);
 prev=lift(h);
 let step=.3;
 while(h>g*(1+1e-14)){
  const v=Math.max(g,h*Math.exp(-step)),p=lift(v);
  if(!p){step/=2;if(step<1e-8)throw Error('Ray branch could not be continued');continue;}
  h=v;prev=p;step=Math.min(.3,step*1.3);
 }
 return prev[0];
}
// Forward orbit: lift each phase continuously relative to doubling the last phase.
// For real -2 <= c <= 0 the correction ratio 1+c/z² cannot cross the negative
// real axis on the escaping domain (such real z would belong to the filled set).
// Keep the lifted phase as turns; undoing squaring divides both log-radius and phase.
function orbit(z,c,max=32){
 const out=[{z,log:Math.log(abs(z)),phase:angle(z)}];
 while(out.length<=max&&out.at(-1).log<20){
  const p=out.at(-1),q=f(p.z,c),a=angle(q),b=angle(p.z);
  out.push({z:q,log:Math.log(abs(q)),phase:2*p.phase+signed(a-2*b)});
 }
 if(out.at(-1).log<20)throw Error('Escape not confirmed');
 return out;
}
function undo(trace,n,k=n){
 const p=trace[n],r=Math.exp(p.log/2**k),t=p.phase/2**k;
 return {z:polar(r,t),r,t:wrap(t),phase:t};
}
function recover(z,c){const tr=orbit(z,c);return undo(tr,tr.length-1);}
function ray(c,t,low=1e-6,count=100){
 return Array.from({length:count+1},(_,i)=>{const g=1.15*(low/1.15)**(i/count),z=inverse(g,t,c);return {g,z,w:recover(z,c).z};});
}
function angleCycle(t,p){return Array.from({length:p+1},(_,i)=>wrap(t*2**i));}
return {systems,abs,angle,wrap,signed,polar,f,inverse,orbit,undo,recover,ray,angleCycle};
});

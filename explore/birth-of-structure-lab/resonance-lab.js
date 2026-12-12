/* Quadratic rotation probes. The multiplier is prescribed; an attracting
   primitive cycle is a numerical outcome, not guaranteed by the fraction. */
(function(root){
'use strict';
const RETURN_MAG=1.0158762126923968, RETURN_PHASE_DEG=-0.018981721965758425, MAX_Q=1024;
function gcd(a,b){while(b){const r=a%b;a=b;b=r;}return a;}
function probe(p,q,mirror=false){
 if(!Number.isSafeInteger(p)||!Number.isSafeInteger(q)||q<2||q>MAX_Q||p<1||p>=q)return null;
 const d=gcd(p,q), phase=RETURN_PHASE_DEG*(mirror?-1:1);
 const magnitude=RETURN_MAG**(1/q),theta=(2*Math.PI*p+phase*Math.PI/180)/q;
 const fixed={re:magnitude*Math.cos(theta)/2,im:magnitude*Math.sin(theta)/2};
 const {re:x,im:y}=fixed;
 return {p,q,primitiveP:p/d,primitiveQ:q/d,mirror:!!mirror,fixed,c:{re:x-x*x+y*y,im:y-2*x*y},magnitude,theta,returnMagnitude:RETURN_MAG,returnPhase:phase};
}
function hash(s,plane){
 if(!s||!['julia','mandelbrot'].includes(plane))return null;
 const c=s.c, julia=plane==='julia',p=julia?s.fixed:c;
 return '#f='+plane+(julia?'&jp=2&c=':'&pc=')+c.re+','+c.im+
  '&x='+p.re+'&y='+p.im+'&w='+(julia?1:.12)+'&m='+(julia?'ridges':'escape')+'&it='+(julia?40000:1400)+'&R=2&pal=classic&sm=outward';
}
const api={probe,hash,MAX_Q,RETURN_MAG,RETURN_PHASE_DEG};
if(typeof module==='object')module.exports=api;else root.ResonanceLab=api;
})(typeof globalThis==='undefined'?this:globalThis);

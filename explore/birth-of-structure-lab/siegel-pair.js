/* Experimental paired return maps at a golden Siegel parameter. A single
   complex displacement normalizes both maps; no certified domains are implied. */
(function(root){
'use strict';
const omega=(Math.sqrt(5)-1)/2,abs=z=>Math.hypot(z.re,z.im);
const mul=(a,b)=>({re:a.re*b.re-a.im*b.im,im:a.re*b.im+a.im*b.re});
const sub=(a,b)=>({re:a.re-b.re,im:a.im-b.im});
const div=(a,b)=>{const d=b.re*b.re+b.im*b.im;return {re:(a.re*b.re+a.im*b.im)/d,im:(a.im*b.re-a.re*b.im)/d};};
const f=(z,c)=>({re:z.re*z.re-z.im*z.im+c.re,im:2*z.re*z.im+c.im});
function validate(k){
 if(!k||k.rule!=='golden'||k.degree!==2||!Number.isSafeInteger(k.p)||k.p<1||k.p>2048||!Number.isInteger(k.level)||k.level<0||k.level>16||!['raw','A','B'].includes(k.member)||![k.re,k.im,k.z?.re,k.z?.im].every(Number.isFinite))return false;
 let z=k.z,m={re:1,im:0};
 for(let n=1;n<=k.p;n++){
  m=mul(m,{re:2*z.re,im:2*z.im});z=f(z,k);
  if(n<k.p&&k.p%n===0&&abs(sub(z,k.z))<1e-9)return false;
 }
 return abs(sub(z,k.z))<1e-9&&abs(sub(m,{re:Math.cos(2*Math.PI*omega),im:Math.sin(2*Math.PI*omega)}))<1e-7;
}
function levels(k){
 if(!validate(k))return [];
 const rows=[];let a=k.p,b=2*k.p,z={re:0,im:0},t=0,previous=null;
 while(b<=4096){
  let A,B;
  while(t<b){z=f(z,k);t++;if(t===a)A=z;if(!Number.isFinite(abs(z))||abs(z)>Math.max(2,abs(k)))return rows;}
  // The preceding B is this level's A: no duplicate integration.
  A=previous?.B||A;B=z;
  if(!A||abs(A)<1e-12||abs(B)<1e-12)break;
  const row={a,b,A,B,scale:A,ratio:div(B,A)};rows.push(row);
  previous=row;[a,b]=[b,a+b];
 }
 return rows;
}
function map(k,row,member){return {c:{re:k.re,im:k.im},degree:2,period:member==='A'?row.a:row.b,scale:{...row.scale}};}
const api={omega,validate,levels,map};
if(typeof module==='object')module.exports=api;else root.SiegelPair=api;
})(globalThis);

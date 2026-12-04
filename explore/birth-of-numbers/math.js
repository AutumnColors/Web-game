(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.BirthNumbers=api;})(globalThis,function(){
"use strict";
function primesThrough(max){const out=[];for(let p=3;p<=max;p+=2){let prime=true;for(let d=3;d*d<=p;d+=2)if(p%d===0){prime=false;break;}if(prime)out.push(p);}return out;}
function build(p){if(!Number.isSafeInteger(p)||p<3||p%2===0||!primesThrough(p).includes(p))throw new RangeError("Expected an odd prime");
const squares=new Set();for(let k=1;k<p;k++)squares.add(k*k%p);
const roots=Array.from({length:p-1},(_,i)=>{const k=i+1,a=2*Math.PI*k/p;return {k,family:squares.has(k)?0:1,x:Math.cos(a),y:Math.sin(a)};});
const sums=[{x:0,y:0},{x:0,y:0}];for(const r of roots){sums[r.family].x+=r.x;sums[r.family].y+=r.y;}
const preserved=roots.every(r=>squares.has(p-r.k)===(r.family===0));
return {p,roots,sums,preserved,degree:(p-1)/2,order:p*(p-1)/2,discriminant:preserved?p:-p};}
function verify(d){const [a,b]=d.sums,eps=1e-9;return Math.abs(a.x+b.x+1)<eps&&Math.abs(a.y+b.y)<eps&&d.sums.every(z=>Math.abs((2*z.x+1)**2-4*z.y*z.y-d.discriminant)<eps&&Math.abs(4*z.y*(2*z.x+1))<eps)&&d.preserved===(d.p%4===1);}
return {primesThrough,build,verify};
});

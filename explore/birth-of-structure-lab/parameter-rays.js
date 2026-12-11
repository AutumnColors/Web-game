/* Parameter-plane ray probes using the native inverse Böttcher solver. */
(function(root){
'use strict';
function parse(raw){
 const value=String(raw).trim(),m=/^(\d+)\s*\/\s*(\d+)$/.exec(value);
 if(!m)throw Error('Enter a fraction, e.g. 1/7.');
 let a=Number(m[1]),b=Number(m[2]);
 if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||b<1||b>1000000||a>b)throw Error('Use 0 ≤ numerator ≤ denominator ≤ 1,000,000.');
 a%=b;const gcd=(x,y)=>y?gcd(y,x%y):x,d=gcd(a,b);
 return {label:(a/d)+'/'+(b/d),theta:2*Math.PI*a/b};
}
function reference(label){
 const rotation={'0/1':0,'1/3':.5,'2/3':.5,'1/7':1/3,'2/7':1/3,'5/7':2/3,'6/7':2/3}[label];
 if(rotation!==undefined){const a=2*Math.PI*rotation;return {re:.5*Math.cos(a)-.25*Math.cos(2*a),im:.5*Math.sin(a)-.25*Math.sin(2*a)};}
 if(label==='3/7'||label==='4/7')return {re:-1.75,im:0};
 return null;
}
function trace(raw,inverse){
 const angle=parse(raw),state={},points=[];
 for(let i=0;i<=100;i++){
  const g=3*Math.pow(1e-5/3,i/100),p=inverse(g,angle.theta,state);
  if(!p.every(Number.isFinite))break;
  points.push({re:p[0],im:p[1],g});
 }
 return {...angle,points,end:points.at(-1),complete:points.length===101,landing:reference(angle.label)};
}
let result,cacheKey;
function getResult(){
 const raw=new URLSearchParams(location.search).get('ray');if(raw===null)return null;
 if(cacheKey!==raw){cacheKey=raw;try{result=trace(raw,parameterInverse);}catch{result=null;}}
 return result;
}
function draw(ctx,cfg,spots){
 if(cfg.fractal!=='mandelbrot'||cfg.polar||cfg.bottcher||cfg.mode==='compare')return;
 const result=getResult();if(!result?.end)return;
 const pts=result.points.map(p=>spots(p.re,p.im)[0]),end=pts.at(-1);
 ctx.save();ctx.strokeStyle='#ffd166';ctx.lineWidth=2.2;ctx.beginPath();
 pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
 ctx.fillStyle='#ffd166';ctx.strokeStyle='#12202e';ctx.beginPath();ctx.arc(end.x,end.y,5,0,2*Math.PI);ctx.fill();ctx.stroke();
 ctx.font='bold 13px system-ui';ctx.fillText(result.label,end.x+8,end.y-8);
 if(result.landing){const p=spots(result.landing.re,result.landing.im)[0];ctx.strokeStyle='#64e6ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x-6,p.y);ctx.lineTo(p.x,p.y-6);ctx.lineTo(p.x+6,p.y);ctx.lineTo(p.x,p.y+6);ctx.closePath();ctx.stroke();}
 ctx.restore();
}

const api={parse,reference,trace,draw,getResult};
if(typeof module==='object'&&module.exports)module.exports=api;else root.ParameterRays=api;
})(globalThis);

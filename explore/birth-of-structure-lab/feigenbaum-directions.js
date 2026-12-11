/* Joint scaling experiment; supplied constants are hypotheses, not measurements. */
(function(root){
'use strict';
const center=-1.4011551890920506,delta=4.66920160910299,alpha=-2.50290787509589;
function stage(n,theta,rho=0.3){
 if(!Number.isInteger(n)||n<0||n>10||!Number.isFinite(theta)||!Number.isFinite(rho)||rho<0||rho>1)throw RangeError('Invalid probe');
 const angle=theta*Math.PI/180, radius=rho/delta**n,scale=alpha**(-n);
 return {n,theta,rho,cr:center+radius*Math.cos(angle),ci:radius*Math.sin(angle),radius,scale,time:2**n};
}
function value(p,x,y){
 let a=x*p.scale,b=y*p.scale;
 for(let i=0;i<p.time;i++){const t=a*a-b*b+p.cr;b=2*a*b+p.ci;a=t;if(!Number.isFinite(a)||Math.hypot(a,b)>4)return null;}
 return [a/p.scale,b/p.scale];
}
function compare(p,q){
 let sum=0,count=0,excluded=0;
 for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
  const a=value(p,i/8,j/8),b=value(q,i/8,j/8);
  if(!a||!b){excluded++;continue;}sum+=(a[0]-b[0])**2+(a[1]-b[1])**2;count++;
 }
 return {rms:count?Math.sqrt(sum/count):null,count,excluded};
}
function link(p,plane,layer='escape'){
 const julia=plane==='julia';
 return './?direction='+p.n+','+p.theta+','+p.rho+'#f='+plane+'&jp=2&c='+p.cr+','+p.ci+'&x='+(julia?0:center)+'&y=0&w='+(julia?3.6*Math.abs(p.scale):3.6/delta**p.n)+'&m='+layer+'&it='+Math.min(8192,256*p.time);
}
function draw(ctx,cfg,spots){
 const raw=new URLSearchParams(location.search).get('direction');
 if(!raw||cfg.fractal!=='mandelbrot'||cfg.bottcher||cfg.polar||cfg.logPolar)return;
 let p;try{p=stage(...raw.split(',').map(Number))}catch{return;}
 const a=spots(center,0),b=spots(p.cr,p.ci);
 a.forEach((v,i)=>{const q=b[i];if(!q)return;ctx.save();ctx.beginPath();ctx.rect(v.x0,v.y0,v.w,v.h);ctx.clip();ctx.strokeStyle='#f8cb73';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(v.x,v.y);ctx.lineTo(q.x,q.y);ctx.stroke();for(const [pt,color] of [[v,'#f8cb73'],[q,'#73c9ff']]){ctx.fillStyle=color;ctx.beginPath();ctx.arc(pt.x,pt.y,4,0,Math.PI*2);ctx.fill()}ctx.restore()});
}
const api={center,delta,alpha,stage,value,compare,link,draw};if(typeof module==='object')module.exports=api;else root.FeigenbaumDirections=api;
})(typeof globalThis!=='undefined'?globalThis:this);

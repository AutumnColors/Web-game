/* Golden Bridge: internal rotation numbers versus independent external Fermat rays.
   Native Lab supplies the fractal field; the overlay is a finite orbit, not a
   claim of exact periodicity of the critical point. */
(function(root){
'use strict';
const omega=(Math.sqrt(5)-1)/2, phi=1/omega, tau=2*Math.PI;
const fib=[1,2,3,5,8,13,21,34,55,89,144];
const fermat=typeof module==='object'?require('./fermat-landings.js'):root.FermatLandings;
const point=theta=>[Math.cos(tau*theta),Math.sin(tau*theta)];
function attachment(theta){
 const [a,b]=point(theta),zr=a/2,zi=b/2;
 return {cr:zr-zr*zr+zi*zi,ci:zi-2*zr*zi,zr,zi};
}
const limit=attachment(omega);
function distance(a,b){return Math.hypot(a.cr-b.cr,a.ci-b.ci)}
function stage(index,mode='golden'){
 if(!Number.isInteger(index)||index<0||index>=fib.length-1||!['golden','limit','fermat'].includes(mode))return null;
 if(mode==='fermat'&&index>=fermat.points.length)return null;
 const p=fib[index],q=fib[index+1],theta=p/q,error=q*omega-p;
 const a=mode==='fermat'?fermat.stage(index):mode==='limit'?limit:attachment(theta);
 return {...a,p,q,theta,error,index,mode,external:mode==='fermat'?1/a.den:null};
}
function orbit(s,t,kind='critical'){
 // Fixed point is stationary; deliberately perturb it to measure nonlinear motion.
 const start=kind==='critical'?[0,0]:[s.zr+0.001,s.zi];
 const path=[start];let [a,b]=start;
 for(let i=0;i<t;i++){
  const x=a*a-b*b+s.cr,y=2*a*b+s.ci;a=x;b=y;
  if(!Number.isFinite(a)||!Number.isFinite(b))break;
  path.push([a,b]);if(Math.hypot(a,b)>4)break;
 }
 return path;
}
function displacement(path){const a=path[0],b=path.at(-1);return Math.hypot(a[0]-b[0],a[1]-b[1])}
function signedTurn(x){return x-Math.round(x)}
function metrics(s){
 const prev=stage(s.index-1,s.mode),gold=stage(s.index-1);
 const critical=displacement(orbit(s,s.q));
 const prevCritical=prev?displacement(orbit(prev,prev.q)):null;
 const spatial=distance(s,limit);
 const step=prev?distance(s,prev):null;
 const before=stage(s.index-2,s.mode);
 const prevStep=prev&&before?distance(prev,before):null;
 return {critical,criticalRatio:critical>0&&prevCritical!==null?prevCritical/critical:null,
 angularRatio:gold?Math.abs(gold.error/s.error):null,spatial,
 spatialRatio:s.mode==='golden'&&prev&&spatial>0?distance(prev,limit)/spatial:null,
 step,stepRatio:step>0&&prevStep!==null?prevStep/step:null};
}
function link(s,plane,layer='escape',kind='critical',t=s.q){
 const julia=plane==='julia', near=kind==='perturbed'&&s.mode!=='fermat'&&julia;
 const x=julia?(near?s.zr:0):-.55,y=julia?(near?s.zi:0):0,w=julia?(near ? .012 : 3.4):3.4;
 return './?golden='+[s.mode,s.index,t,kind].join(',')+'#f='+plane+'&jp=2&c='+s.cr+','+s.ci+'&x='+x+'&y='+y+'&w='+w+'&m='+layer+'&it=256';
}
let override=null;
function setTime(t){if(Number.isInteger(t)&&t>=0&&t<=144){override=t;root.draw?.()}}
function overlayTime(){return override}
function draw(ctx,cfg,spots){
 const raw=new URLSearchParams(location.search).get('golden');
 if(!raw||cfg.bottcher||cfg.polar||cfg.logPolar||cfg.returnMap)return;
 const [mode,index,t,kind]=raw.split(','),s=stage(Number(index),mode);
 if(!s)return;
 const time=Math.min(s.q,Math.max(0,override??(Number(t)||0)));
 const julia=cfg.fractal==='julia'&&cfg.juliaPower===2&&Math.hypot(cfg.seed.re-s.cr,cfg.seed.im-s.ci)<1e-12;
 if(!julia&&cfg.fractal!=='mandelbrot')return;
 const selected=spots(julia?0:s.cr,julia?0:s.ci);
 function mark(p,color,r,label){
  ctx.beginPath();ctx.arc(p.x,p.y,r,0,tau);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#101820';ctx.lineWidth=1.4;ctx.stroke();
  if(label){ctx.font='bold 12px system-ui';ctx.fillText(label,p.x+8,p.y-8)}
 }
 selected.forEach((a,i)=>{
  ctx.save();ctx.beginPath();ctx.rect(a.x0,a.y0,a.w,a.h);ctx.clip();
  if(julia){
   const path=orbit(s,time,kind==='perturbed'&&mode!=='fermat'?'perturbed':'critical').map(([x,y])=>spots(x,y)[i]);
   ctx.beginPath();path.forEach((p,j)=>j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='#f4d17e';ctx.lineWidth=1.5;ctx.stroke();
   if(mode!=='fermat')mark(spots(s.zr,s.zi)[i],'#a3e635',3,'fixed');
   mark(path[0],'#fff',4,kind==='perturbed'&&mode!=='fermat'?'seed':'0');mark(path.at(-1),'#fbbf24',4,'t='+ (path.length-1));
  }else{
   const points=Array.from({length:mode==='fermat'?fermat.points.length:fib.length-1},(_,j)=>stage(j,mode==='fermat'?'fermat':'golden'));
   points.forEach((p,j)=>mark(spots(p.cr,p.ci)[i],mode==='fermat'?'#a78bfa':p.error>0?'#fbbf24':'#60a5fa',j===s.index?4:2));
   if(mode!=='fermat')mark(spots(limit.cr,limit.ci)[i],'#a3e635',4,'limit');
   mark(a,'#fff',5,mode==='fermat'?'1/'+s.den:mode==='limit'?'ω':s.p+'/'+s.q);
  }ctx.restore();
 });
}
const api={omega,phi,fib,limit,attachment,stage,orbit,displacement,signedTurn,metrics,link,draw,setTime,overlayTime};
if(typeof module==='object')module.exports=api;else root.GoldenBridge=api;
})(typeof globalThis==='undefined'?this:globalThis);

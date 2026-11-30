/* Corn Field research: first expedition, Corn Valley.
 * Numeric profile matching on the existing sensitivity grid. No new fractal renderer. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornValley=api;})(globalThis,()=>{
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fold=(a,span)=>{const x=((a%(2*span))+2*span)%(2*span);return x>span?2*span-x:x;};
function frame(actions,seed,reference,camera,step,kind){
 const signed=actions.alphaCamera(camera,reference.alpha,step);
 const parameter=kind==='alpha'?{re:reference.accumulation,im:reference.accumulationIm??0}:actions.deltaFrame(seed,reference,step);
 return {parameter,camera:signed,step,kind};
}
function point(grid,theta,u){
 const x=Math.floor(theta/grid.angleSpan*grid.W),y=Math.floor((grid.outer-u)/grid.span*grid.H);
 if(x<0||y<0||x>=grid.W||y>=grid.H)return null;
 const i=y*grid.W+x,inside=grid.T[i]===65535,s=grid.S[i];
 return {inside,s:!inside&&Number.isFinite(s)?s:null};
}
const halfAngle=0.105,halfLog=0.13;
function patch(grid,theta,u){
 const samples=[];for(let y=-2;y<=2;y++)for(let x=-4;x<=4;x++)samples.push(point(grid,theta+x*halfAngle/4,u+y*halfLog/2));
 return samples;
}
function profile(grid,theta,u){
 return Array.from({length:41},(_,i)=>{const offset=(i-20)*0.0125,p=point(grid,theta+offset,u);return {offset,...(p||{inside:null,s:null})};});
}
function compare(a,b){
 let n=0,mask=0,aa=[],bb=[];for(let i=0;i<a.length;i++){const x=a[i],y=b[i];if(!x||!y)continue;n++;mask+=x.inside===y.inside?1:0;if(x.s!==null&&y.s!==null){aa.push(x.s);bb.push(y.s);}}
 if(n<a.length*.75||aa.length<6)return null;
 const ma=aa.reduce((s,v)=>s+v,0)/aa.length,mb=bb.reduce((s,v)=>s+v,0)/bb.length;
 let ab=0,va=0,vb=0;for(let i=0;i<aa.length;i++){const x=aa[i]-ma,y=bb[i]-mb;ab+=x*y;va+=x*x;vb+=y*y;}
 if(!(va>1e-16&&vb>1e-16))return null;
 const correlation=clamp(ab/Math.sqrt(va*vb),-1,1);
 return {score:.65*(correlation+1)/2+.35*mask/n,correlation,maskAgreement:mask/n,coverage:n/a.length};
}
function find(grid,template,theta,u){
 let best=null,second=null;
 for(let j=-12;j<=12;j++)for(let i=-18;i<=18;i++){
  const a=theta+i*.0125,b=u+j*.02;if(a<0||a>grid.angleSpan)continue;
  const result=compare(template,patch(grid,a,b));if(!result)continue;
  const candidate={theta:a,u:b,...result};
  if(!best||candidate.score>best.score){second=best;best=candidate;}else if(!second||candidate.score>second.score)second=candidate;
 }
 if(!best||best.score<.6)return null;
 return {...best,runnerUp:second?.score??null};
}
function observe(grid,theta,u){return {theta,u,r:Math.exp(u),patch:patch(grid,theta,u),profile:profile(grid,theta,u)};}
const DELTA_COUNT=7,ALPHA_COUNT=5,FIT_ALPHA_SCALES=3,TOTAL=DELTA_COUNT+ALPHA_COUNT+1;
// Observer-only fit: keep the outer radius and angular domain, narrow ln(r).
function radialFit(config,reference){
 if(!config.polar||!config.logPolar||config.bottcher)return {...config};
 const mag=Math.hypot(...[].concat(reference.alpha));
 if(!(mag>1)||!Number.isFinite(mag)||!(config.logSpan>0))throw Error('Invalid Corn Valley radial fit');
 return {...config,logSpan:Math.min(config.logSpan,FIT_ALPHA_SCALES*Math.log(mag))};
}
function sequenceFrame(actions,seed,reference,camera,index){
 if(!Number.isInteger(index)||index<0||index>TOTAL)throw Error('Invalid Corn Valley checkpoint');
 const d=Math.min(index,DELTA_COUNT),a=Math.min(ALPHA_COUNT,Math.max(0,index-DELTA_COUNT));
 return {index,deltaStep:d,alphaStep:a,stage:index===TOTAL?'radial-fit':index===0?'base':a?'alpha':'delta',
  parameter:actions.deltaFrame(seed,reference,d),camera:actions.alphaCamera(camera,reference.alpha,a)};
}
function perturbationStart(actions,seed,ref,camera){
 return {...sequenceFrame(actions,seed,ref,camera,TOTAL),index:0,stage:'base',fitted:true};
}
function perturbationFrame(actions,previous,ref,action){
 const next={...previous,index:previous.index+1,stage:action,parameter:{...previous.parameter},camera:{...previous.camera}};
 delete next.radialFit;
 if(action==='delta'){
  next.parameter=actions.deltaFrame(previous.parameter,ref,1);
  if(next.parameter.re===previous.parameter.re&&next.parameter.im===previous.parameter.im)throw Error('δ parameter precision limit reached');
  next.deltaStep++;
 }else if(action==='alpha'){
  next.camera=actions.alphaCamera(previous.camera,ref.alpha,1);
  next.alphaStep++;
 }else if(action==='radial-fit'){
  next.fitted=true;
 }else throw Error('Unknown Corn Valley action');
 return next;
}
// Orthogonal least squares: residuals normalized by the traced extent, not pixel aspect ratio.
function lineFit(points){
 if(points.length<3||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
 const n=points.length,x=points.reduce((s,p)=>s+p[0],0)/n,y=points.reduce((s,p)=>s+p[1],0)/n;
 let xx=0,xy=0,yy=0;for(const p of points){const a=p[0]-x,b=p[1]-y;xx+=a*a;xy+=a*b;yy+=b*b;}
 const a=.5*Math.atan2(2*xy,xx-yy),dx=Math.cos(a),dy=Math.sin(a),t=points.map(p=>(p[0]-x)*dx+(p[1]-y)*dy),e=points.map(p=>Math.abs(-(p[0]-x)*dy+(p[1]-y)*dx)),length=Math.max(...t)-Math.min(...t);
 if(!(length>0))return null;
 return {center:[x,y],direction:[dx,dy],angle:a,length,rms:Math.hypot(...e)/Math.sqrt(n)/length,max:Math.max(...e)/length};
}
function stemMetrics(points,origin=[0,0]){
 if(points.length<3)return null;
 const polar=[];for(const p of points){const x=p[0]-origin[0],y=p[1]-origin[1],r=Math.hypot(x,y);if(!(r>0))return null;let a=Math.atan2(y,x);if(polar.length){const prev=polar.at(-1)[0];a=prev+Math.atan2(Math.sin(a-prev),Math.cos(a-prev));}polar.push([a,Math.log(r)]);}
 const cartesian=lineFit(points),logPolar=lineFit(polar);
 if(!cartesian||!logPolar)return null;
 const angle=polar.reduce((s,p)=>s+p[0],0)/polar.length,angularRms=Math.hypot(...polar.map(p=>p[0]-angle))/Math.sqrt(polar.length);
 return {cartesian,logPolar,rayAngle:angle,angularRms,angularMax:Math.max(...polar.map(p=>Math.abs(p[0]-angle))),count:points.length};
}
return {lineFit,stemMetrics,perturbationStart,perturbationFrame,fold,frame,point,patch,profile,compare,find,observe,DELTA_COUNT,ALPHA_COUNT,FIT_ALPHA_SCALES,TOTAL,sequenceFrame,radialFit};
});

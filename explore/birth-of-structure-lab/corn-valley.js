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
const DELTA_COUNT=12,ALPHA_COUNT=5,FIT_ALPHA_SCALES=3,TOTAL=DELTA_COUNT+ALPHA_COUNT+1;
function alphaCount(reference){return reference?.alphaCount??ALPHA_COUNT;}
function deltaCount(reference){return reference?.deltaCount??DELTA_COUNT;}
function totalSteps(reference){return deltaCount(reference)+alphaCount(reference)+1;}
// Reserve 64 machine epsilons of critical-orbit displacement at the deepest visible radius.
function precisionPlan(reference,camera){
 const logA=Math.log(Math.abs(reference.alpha)),outer=Math.log(camera.w/2),floor=Math.max(-32,Math.log(64*Number.EPSILON*Math.max(Math.abs(reference.start),Math.abs(reference.accumulation)))/reference.degree),margin=.01;
 const maxAlpha=Math.floor((outer-floor-margin)/logA-FIT_ALPHA_SCALES),n=alphaCount(reference),span=Math.min(Math.log(1000),outer-n*logA-floor-margin);
 if(!(logA>0&&Number.isInteger(n)&&n>=0&&n<=maxAlpha&&span>=FIT_ALPHA_SCALES*logA))throw Error('Insufficient radial precision for this Corn Valley preset');
 return {outer,span,floor,maxAlpha,alphaCount:n,magnification:Math.exp(n*logA)};
}
// Observer-only fit: keep the outer radius and angular domain, narrow ln(r).
function radialFit(config,reference){
 if(!config.polar||!config.logPolar||config.bottcher)return {...config};
 const mag=Math.hypot(...[].concat(reference.alpha));
 if(!(mag>1)||!Number.isFinite(mag)||!(config.logSpan>0))throw Error('Invalid Corn Valley radial fit');
 return {...config,logSpan:Math.min(config.logSpan,FIT_ALPHA_SCALES*Math.log(mag))};
}
function sequenceFrame(actions,seed,reference,camera,index){
 const count=alphaCount(reference),total=totalSteps(reference);
 if(!Number.isInteger(index)||index<0||index>total)throw Error('Invalid Corn Valley checkpoint');
 const dc=deltaCount(reference),d=Math.min(index,dc),a=Math.min(count,Math.max(0,index-dc));
 return {index,deltaStep:d,alphaStep:a,deltaCount:dc,alphaCount:count,stage:index===total?'radial-fit':index===0?'base':a?'alpha':'delta',
  parameter:actions.deltaFrame(seed,reference,d),camera:actions.alphaCamera(camera,reference.alpha,a),parameterGap:Math.hypot(seed.re-reference.accumulation,seed.im-(reference.accumulationIm??0))/Math.hypot(...[].concat(reference.delta))**d};
}
function perturbationStart(actions,seed,ref,camera){
 return {...sequenceFrame(actions,seed,ref,camera,totalSteps(ref)),index:0,stage:'base',fitted:true};
}
function perturbationFrame(actions,previous,ref,action){
 const next={...previous,index:previous.index+1,stage:action,parameter:{...previous.parameter},camera:{...previous.camera}};
 delete next.radialFit;
 if(action==='delta'){
  next.parameter=actions.deltaFrame(previous.parameter,ref,1);
  if(next.parameter.re===previous.parameter.re&&next.parameter.im===previous.parameter.im)throw Error('δ parameter precision limit reached');
  next.deltaStep++;
  next.parameterGap=Math.hypot(next.parameter.re-ref.accumulation,next.parameter.im-(ref.accumulationIm??0));
 }else if(action==='alpha'){
  next.camera=actions.alphaCamera(previous.camera,ref.alpha,1);
  next.alphaStep++;
 }else if(action==='radial-fit'){
  next.fitted=true;
 }else throw Error('Unknown Corn Valley action');
 return next;
}

/* Intrinsic coordinates of a manually selected axis in the rectangular display
 * chart (x right, y down). Not a rotation of the complex dynamical plane. */
function axisFrame(p,q){
 const dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy);
 if(![p.x,p.y,q.x,q.y,L].every(Number.isFinite)||L<=0)throw Error('Choose two distinct stem points');
 return {x:p.x,y:p.y,ux:dx/L,uy:dy/L,L};
}
// Inverse of a centered chart preview rotated by t and translated by (dx,dy).
function axisFromAlignment(w,h,t,dx,dy){
 const c=Math.cos(t),s=Math.sin(t),x=w/2-c*dx-s*dy,y=h/2+s*dx-c*dy,L=Math.min(w,h)/4;
 return axisFrame({x,y},{x:x-s*L,y:y-c*L});
}
function axisTo(a,x,y){
 const dx=x-a.x,dy=y-a.y;
 return {x:-a.uy*dx+a.ux*dy,y:a.ux*dx+a.uy*dy};
}
function axisFrom(a,x,y){return {x:a.x-a.uy*x+a.ux*y,y:a.y+a.ux*x+a.uy*y};}
function axisBounds(a,w,h){
 const p=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>axisTo(a,x,y));
 return {minX:Math.min(...p.map(q=>q.x)),maxX:Math.max(...p.map(q=>q.x)),minY:Math.min(...p.map(q=>q.y)),maxY:Math.max(...p.map(q=>q.y))};
}
function axisSample(g,x,y){
 if(!(x>=0&&y>=0&&x<g.width&&y<g.height))return null;
 const i=Math.floor(y/g.height*g.H)*g.W+Math.floor(x/g.width*g.W);
 const inside=g.T[i]===65535,s=g.S[i];
 return {inside,s:!inside&&Number.isFinite(s)?s:null};
}
function axisPair(g,a,x,y){
 const p=axisFrom(a,-x,y),q=axisFrom(a,x,y);
 return [axisSample(g,p.x,p.y),axisSample(g,q.x,q.y)];
}
function axisCompare(g,a,b,n=160){
 const width=Math.max(-b.minX,b.maxX),height=b.maxY-b.minY,step=Math.max(width,height)/n;
 if(!(step>0))return null;
 let covered=0,total=0,mismatch=0,count=0,err=0,energy=0;
 for(let y=b.minY+step/2;y<b.maxY;y+=step)for(let x=step/2;x<width;x+=step){
  const [l,r]=axisPair(g,a,x,y);if(!l&&!r)continue;total++;if(!l||!r)continue;
  covered++;if(l.inside!==r.inside)mismatch++;
  if(l.s!==null&&r.s!==null){count++;err+=(l.s-r.s)**2;energy+=l.s*l.s+r.s*r.s;}
 }
 return {coverage:total?covered/total:null,maskError:covered?mismatch/covered:null,fieldError:energy>0?Math.sqrt(err/energy):null,paired:covered,exteriorPairs:count};
}
function axisLog(y,L){return Math.sign(y)*L*Math.log1p(Math.abs(y)/L);}
function axisUnlog(y,L){return Math.sign(y)*L*Math.expm1(Math.abs(y)/L);}

return {alphaCount,deltaCount,totalSteps,precisionPlan,axisFrame,axisFromAlignment,axisTo,axisFrom,axisBounds,axisSample,axisPair,axisCompare,axisLog,axisUnlog,perturbationStart,perturbationFrame,fold,frame,point,patch,profile,compare,find,observe,DELTA_COUNT,ALPHA_COUNT,FIT_ALPHA_SCALES,TOTAL,sequenceFrame,radialFit};
});

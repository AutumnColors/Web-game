/* Euler observation coordinates on the existing native return and sine family kernels. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('../../shared/universality/return-field.js'):root.UniversalityReturnField,typeof module==='object'&&module.exports?require('./family-kernels.js'):root.FamilyKernels);if(typeof module==='object'&&module.exports)module.exports=api;else root.EulerGeometryMath=api;})(globalThis,(U,K)=>{
'use strict';
const TAU=2*Math.PI, X=U.complex;
function sample(f,row,x,y,time=2**row.n,withLogDerivative=false){
 const u=X.C(Math.exp(x)*Math.cos(y),Math.exp(x)*Math.sin(y));
 let q;
 if(f.id!=='sine')q=U.sampleNative(X.C(row.c),f.degree,time,X.C(row.d),u,10,true,withLogDerivative);
 else{
  // a cos z is an input-shift of the Lab's native a sin z kernel.
  const P={fam:1,lr0:row.c,li0:0};let z=X.scale(u,row.d),L=0,phase=0;
  let tangent=z,logDerivative=X.C(1);
  let critical=false;for(let j=0;j<time;j++){
   if(X.abs(z)>10)return null;
   const v=K.kernel.familyEval(P,z.re+Math.PI/2,z.im);
   if(v.status)return null;
   const d=X.C(...v.d);if(X.abs(d)===0)critical=true;
   if(withLogDerivative&&!critical){logDerivative=X.add(logDerivative,X.mul(X.div(X.scale(X.C(...v.f),-1),d),tangent));tangent=X.mul(tangent,d);}
   if(X.abs(d)!==0){L+=Math.log(X.abs(d));phase+=X.arg(d);}z=X.C(...v.f);
   if(!X.isFinite(z))return null;
  }
  if(X.abs(z)>10)return null;
  q={v:L/Math.LN10,phase,flag:critical?U.FLAG.CRITICAL:U.FLAG.VALID,z,logDerivative};
 }
 if(q.flag===U.FLAG.CRITICAL)return {log:-Infinity,phase:0,z:q.z};
 if(q.flag!==U.FLAG.VALID)return null;
 return {log:q.v*Math.LN10+x,phase:q.phase+y,z:q.z,logDerivative:q.logDerivative};
}
const anchors=[{x:0,y:0,label:"1",input:"0"},{x:0,y:Math.PI/2,label:"i",input:"iπ/2"},{x:0,y:Math.PI,label:"−1",input:"iπ"},{x:0,y:-Math.PI/2,label:"−i",input:"−iπ/2"}];
function anchorValues(f,row,time){return anchors.map(a=>{const q=sample(f,row,a.x,a.y,time);return {...a,value:q?X.scale(q.z,1/row.d):null};});}
function point(view,a,b,center,R){
 if(view==='overview')return {x:-1.5+3.5*a,y:Math.PI*(1-2*b)};
 if(view==='cart')return {x:center.x+R*(2*a-1),y:center.y+R*(1-2*b)};
 const rho=R*Math.exp(-6+6*a),theta=Math.PI*(1-2*b);
 return {x:center.x+rho*Math.cos(theta),y:center.y+rho*Math.sin(theta)};
}
function project(view,p,center,R){
 if(view==='overview')return {a:(p.x+1.5)/3.5,b:(1-p.y/Math.PI)/2};
 const x=p.x-center.x,y=p.y-center.y;
 return view==='cart'?{a:(x/R+1)/2,b:(1-y/R)/2}:{a:1+Math.log(Math.hypot(x,y)/R)/6,b:(1-Math.atan2(y,x)/Math.PI)/2};
}
function residual(q,base){
 if(!q||!base)return null;
 const k=Math.max(q.log,base.log);
 if(k===-Infinity)return null;
 const a=Math.exp(q.log-k),b=Math.exp(base.log-k),re=a*Math.cos(q.phase)-b*Math.cos(base.phase),im=a*Math.sin(q.phase)-b*Math.sin(base.phase);
 return {log:k+Math.log(Math.hypot(re,im)),phase:Math.atan2(im,re)};
}
function measure(f,row,center,R,time=2**row.n){
 const base=sample(f,row,center.x,center.y,time);
 if(!base)return null;
 function ring(r){let prev=null,w=0,logs=0;
  for(let i=0;i<=128;i++){const a=TAU*i/128,q=residual(sample(f,row,center.x+r*Math.cos(a),center.y+r*Math.sin(a),time),base);if(!q||!Number.isFinite(q.log))return null;if(prev!==null)w+=Math.atan2(Math.sin(q.phase-prev),Math.cos(q.phase-prev));prev=q.phase;logs+=q.log;}
  return {w:w/TAU,mean:logs/129};
 }
 const radius=Math.min(R,.015),a=ring(radius),b=ring(radius/2);
 return {log:base.log,winding:a?.w??NaN,order:a&&b?(a.mean-b.mean)/Math.LN2:NaN};
}
// One observable for all coordinate charts; no view-specific measurement or normalization.
const layers={
 phase:{label:'Sensitivity phase · arg H′',style:'phase'},
 magnitude:{label:'Sensitivity magnitude · ln |H′|',style:'signed'},
 returnPhase:{label:'Return geometry · arg H',style:'phase'},
 returnMagnitude:{label:'Return geometry · ln |H|',style:'signed'},
 relative:{label:'Relative sensitivity · ln |H′/H′*|',style:'signed'},
 relativePhase:{label:'Relative sensitivity · arg(H′/H′*)',style:'phase'},
 logDerivative:{label:'Log derivative · ln |H″/H′|',style:'signed'},
 logDerivativePhase:{label:'Log derivative · arg(H″/H′)',style:'phase'},
 deformation:{label:'Local deformation · ln |H−H*|',style:'signed'},
 deformationPhase:{label:'Local deformation · arg(H−H*)',style:'phase'},
 ridges:{label:'Sensitivity contours',style:'gray'},
 residual:{label:'Sensitivity residual · arg(H′−H′*)',style:'phase'}
};
function observable(q,base,row,mode){
 if(!q)return NaN;
 const normalized=z=>X.scale(z,1/row.d);
 const complexValue=(z,phase)=>z&&X.abs(z)>0?(phase?X.arg(z):Math.log(X.abs(z))):NaN;
 switch(mode){
 case 'phase':return Number.isFinite(q.log)?q.phase:NaN;
 case 'magnitude':return q.log;
 case 'returnPhase':case 'returnMagnitude':return complexValue(normalized(q.z),mode==='returnPhase');
 case 'relative':case 'relativePhase':return base&&Number.isFinite(base.log)&&Number.isFinite(q.log)?(mode==='relative'?q.log-base.log:q.phase-base.phase):NaN;
 case 'logDerivative':case 'logDerivativePhase':return complexValue(q.logDerivative,mode==='logDerivativePhase');
 case 'deformation':case 'deformationPhase':return base?complexValue(normalized(X.sub(q.z,base.z)),mode==='deformationPhase'):NaN;
 case 'ridges':return Math.exp(-Math.pow(Math.sin(5*q.log)/.12,2));
 case 'residual':return residual(q,base)?.phase??NaN;
 default:return NaN;
 }
}
function grid(f,row,center,R,view,mode,N,time=2**row.n){
 const derivative=mode.startsWith('logDerivative'),base=sample(f,row,center.x,center.y,time),values=new Float32Array(N*N);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const p=point(view,(i+.5)/N,(j+.5)/N,center,R),q=sample(f,row,p.x,p.y,time,derivative);
  values[j*N+i]=observable(q,base,row,mode);
 }return values;
}
function trace(f,row,p,time){const out=[];for(let t=0;t<=time;t++){const q=sample(f,row,p.x,p.y,t);if(!q)break;out.push({t,...q});}return out;}
return {anchors,anchorValues,sample,point,project,residual,measure,grid,trace,layers,observable};
});

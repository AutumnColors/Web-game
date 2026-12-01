/* Viewer registry and native real-dynamics mathematics. Legacy engines are not modified. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UniversalViewer=api;})(globalThis,()=>{
'use strict';
const registry=Object.freeze([
 Object.freeze({id:'complex',systems:Object.freeze(['julia','mandelbrot','multibrot','logistic']),coordinates:'complex'}),
 Object.freeze({id:'geometric',systems:Object.freeze(['koch','tree','carpet','gasket','dust']),coordinates:'plane'}),
 Object.freeze({id:'bifurcation',systems:Object.freeze(['logistic']),coordinates:'parameter-state'}),
 Object.freeze({id:'return-map',systems:Object.freeze(['logistic']),coordinates:'normalized-state'})
]);
function viewerFor(system,id){const v=registry.find(q=>q.id===id&&q.systems.includes(system));if(!v)throw Error('Unsupported system / viewer: '+system+' / '+id);return v;}
function logisticReference(dictionary){
 const m=dictionary?.classes?.find(q=>q.criticalOrder===2&&q.returnMultiplier===2)?.members?.find(q=>q.name==='Logistic');
 if(!m||![m.accumulation,m.criticalPoint,m.alpha,m.delta].every(Number.isFinite)||m.accumulation<1||m.accumulation>4||m.criticalPoint!==.5||m.alpha>=-1||m.delta<=1)throw Error('Verified logistic reference unavailable');
 return Object.freeze({r:m.accumulation,x:m.criticalPoint,alpha:m.alpha,delta:m.delta,source:'shared/universality: Logistic member (finite numerical estimates)'});
}
const logistic=(r,x)=>r*x*(1-x);
function initial(ref){return {r:ref.r,x:ref.x,rSpan:ref.r-3,xSpan:.5,orientation:1,deltaSteps:0,alphaSteps:0};}
function validate(s,ref){
 if(s.r!==ref.r||s.x!==ref.x||![s.rSpan,s.xSpan].every(Number.isFinite)||s.rSpan<=64*Number.EPSILON*Math.max(1,Math.abs(s.r))||s.xSpan<=64*Number.EPSILON||s.r-s.rSpan<0||s.x-s.xSpan<0||s.x+s.xSpan>1||![1,-1].includes(s.orientation)||![s.deltaSteps,s.alphaSteps].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('Camera precision or domain limit');
}
function transform(s,action,ref){
 validate(s,ref);if(!['alpha','delta','both'].includes(action))throw Error('Unsupported camera action');
 const t={...s};
 if(action!=='alpha'){t.rSpan/=ref.delta;t.deltaSteps++;}
 if(action!=='delta'){t.xSpan/=Math.abs(ref.alpha);t.orientation*=-1;t.alphaSteps++;}
 validate(t,ref);return t;
}
function history(s,ref){
 validate(s,ref);const states=[{...s}];let i=0;
 return {current:()=>({...states[i]}),step(action){const next=transform(states[i],action,ref);states.splice(i+1);states.push(next);i++;return {...next};},back(){i=Math.max(0,i-1);return {...states[i]};},reset(){i=0;states.splice(1);return {...states[0]};},index:()=>i};
}
// A viewport is not a dynamical parameter. r is the right edge, x the vertical center.
function validateFree(s){
 if(![s.r,s.x,s.rSpan,s.xSpan].every(Number.isFinite)||s.rSpan<=64*Number.EPSILON*Math.max(1,Math.abs(s.r))||s.xSpan<=64*Number.EPSILON*Math.max(1,Math.abs(s.x))||s.rSpan>16||s.xSpan>8||Math.abs(s.r)>32||Math.abs(s.x)>32||![1,-1].includes(s.orientation)||![s.deltaSteps,s.alphaSteps].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('Camera numerical or navigation range limit');
 return s;
}
function worldAt(s,u,v){return {r:s.r+(u-1)*s.rSpan,x:s.x+(.5-v)*2*s.xSpan*s.orientation};}
function pan(s,du,dv){return validateFree({...s,r:s.r-du*s.rSpan,x:s.x+dv*2*s.xSpan*s.orientation});}
function zoom(s,kr,kx,u=.5,v=.5){
 if(![kr,kx,u,v].every(Number.isFinite)||kr<=0||kx<=0)throw Error('Invalid zoom');
 const p=worldAt(s,u,v),rSpan=s.rSpan/kr,xSpan=s.xSpan/kx;
 return validateFree({...s,r:p.r+(1-u)*rSpan,x:p.x-(.5-v)*2*xSpan*s.orientation,rSpan,xSpan});
}
function freeTransform(s,action,ref,anchor={r:ref.r,x:ref.x}){
 validateFree(s);if(!['alpha','delta','both'].includes(action)||![anchor.r,anchor.x].every(Number.isFinite))throw Error('Invalid scaling action or anchor');
 const t={...s};
 if(action!=='alpha'){t.r=anchor.r+(s.r-anchor.r)/ref.delta;t.rSpan/=ref.delta;t.deltaSteps++;}
 if(action!=='delta'){t.x=anchor.x+(s.x-anchor.x)/ref.alpha;t.xSpan/=Math.abs(ref.alpha);t.orientation*=-1;t.alphaSteps++;}
 return validateFree(t);
}
function freeHistory(s,ref){
 validateFree(s);const states=[{...s}];let i=0;
 const commit=t=>{validateFree(t);if(Object.keys(t).every(k=>t[k]===states[i][k]))return {...states[i]};states.splice(i+1);states.push({...t});i++;return {...t};};
 return {current:()=>({...states[i]}),commit,step:(action,anchor)=>commit(freeTransform(states[i],action,ref,anchor)),back(){i=Math.max(0,i-1);return {...states[i]};},reset(){i=0;states.splice(1);return {...states[0]};},index:()=>i};
}
// Portable observer session: camera, mathematical actions and independent view histories.
function overview(ref){return validateFree({...initial(ref),r:4,rSpan:4});}
const RETURN_HOME=Object.freeze({r:1.2,x:0,rSpan:2.4,xSpan:1.5,orientation:1,deltaSteps:0,alphaSteps:0});
function session(ref){
 const copy=v=>JSON.parse(JSON.stringify(v));
 const initialViews={bifurcation:{camera:initial(ref),level:0},'return-map':{camera:{...RETURN_HOME},level:0}};
 let mode='bifurcation',views=copy(initialViews),undos={bifurcation:[],'return-map':[]};
 const checked=v=>{if(!v||!Number.isSafeInteger(v.level)||v.level<0||v.level>16)throw Error('Invalid return level');validateFree(v.camera);return copy(v);};
 const change=v=>{v=checked(v);if(JSON.stringify(v)!==JSON.stringify(views[mode])){undos[mode].push(copy(views[mode]));views[mode]=v;}return copy(v.camera);};
 const select=id=>{viewerFor('logistic',id);if(!Object.hasOwn(views,id))throw Error('Unsupported native observation');mode=id;return copy(views[id].camera);};
 const capture=()=>copy({schemaVersion:1,system:'logistic',mode,reference:ref,views});
 return {select,mode:()=>mode,camera:()=>copy(views[mode].camera),level:()=>views[mode].level,capture,
  restore(checkpoint){
   if(checkpoint?.schemaVersion!==1||checkpoint.system!=='logistic'||!Object.hasOwn(initialViews,checkpoint.mode)||!['r','x','alpha','delta'].every(k=>checkpoint.reference?.[k]===ref[k]))throw Error('Incompatible observer checkpoint');
   const next={bifurcation:checked(checkpoint.views?.bifurcation),'return-map':checked(checkpoint.views?.['return-map'])};
   views=next;mode=checkpoint.mode;undos={bifurcation:[],'return-map':[]};return capture();
  },
  move(camera){return change({...views[mode],camera});},
  apply(action,anchor){if(mode!=='bifurcation')throw Error('Scaling applies to parameter-state observation');return change({...views[mode],camera:freeTransform(views[mode].camera,action,ref,anchor)});},
  doubleReturn(){if(mode!=='return-map')throw Error('Return doubling applies to return-map observation');const next=views[mode].level+1;return change({...views[mode],level:next});},
  back(){if(undos[mode].length)views[mode]=undos[mode].pop();return copy(views[mode].camera);},
  canBack:()=>undos[mode].length>0,
  reset(){return change(copy(initialViews[mode]));},
  overview(){if(mode!=='bifurcation')throw Error('Overview applies to parameter-state observation');return change({camera:overview(ref),level:0});}
 };
}
function returnMap(r,xc,k,u){
 if(!Number.isFinite(r)||r<1||r>4||xc!==.5||!Number.isInteger(k)||k<0||k>16||!Number.isFinite(u))throw Error('Invalid real return');
 const n=2**k,iterate=x=>{for(let i=0;i<n;i++)x=logistic(r,x);return x;},scale=iterate(xc)-xc;
 if(!Number.isFinite(scale)||Math.abs(scale)<=64*Number.EPSILON)throw Error('Unresolved return scale');
 const start=xc+scale*u;
 if(start<0||start>1)return {value:null,scale,period:n,status:'outside-domain'};
 const value=(iterate(start)-xc)/scale;
 if(!Number.isFinite(value))throw Error('Nonfinite normalized return');
 return {value,scale,period:n,status:'finite'};
}
// Finite orbit samples, not an exact attractor; budget and uncertainty must be exposed.
function sample(s,ref,{columns=360,burn=2048,count=256}={}){
 validateFree(s);
 if(![columns,burn,count].every(Number.isSafeInteger)||columns<2||columns>1600||burn<0||count<1||burn+count>65536)throw Error('Sampling budget exceeded');
 const points=[];
 for(let i=0;i<columns;i++){
  const r=s.r-s.rSpan*(1-i/(columns-1));if(r<0||r>4)continue;let x=ref.x;
  for(let k=0;k<burn;k++)x=logistic(r,x);
  for(let k=0;k<count;k++){x=logistic(r,x);const y=.5-(x-s.x)*s.orientation/(2*s.xSpan);if(y>=0&&y<=1)points.push(i/(columns-1),y);}
 }
 return {points,columns,burn,count,approximate:true};
}
return {registry,viewerFor,logisticReference,logistic,initial,transform,history,returnMap,sample,validateFree,worldAt,pan,zoom,freeTransform,freeHistory,overview,session};
});

'use strict';
importScripts('../../shared/universality/return-field.js','../../shared/field-raster.js','../../shared/universality/return-family.js');
const U=UniversalityReturnField;
self.onmessage=({data:{system,n,k,camera,W,H,component,layer,angle=0,coordinates="cartesian",intrinsic=false,fundamental=false,mesh=false}})=>{
 const F=UniversalityReturnFamily,custom=system.family==='editable',X=U.complex,C=U.C,degree=F.localOrder(system),N=UniversalityReturnFamily.returnTime(system,n),nextN=UniversalityReturnFamily.returnTime(system,n+1),parameter=C(...system.c);
 const family=UniversalityReturnFamily.make(system),iterate=(N,z=C(0))=>family?family.iterate(N,z):U.iterateNative(parameter,degree,N,z);
 const scales=F.stageScales(system,n,k,iterate);
 if(scales.error){self.postMessage(scales);return;}
 const {a,input,output,iterations}=scales;
 const finite=z=>Number.isFinite(z.re)&&Number.isFinite(z.im)&&X.abs(z)>1e-14;
 const theta=angle*Math.PI/180,cos=Math.cos(theta),sin=Math.sin(theta);
 const canonical=!intrinsic&&coordinates==='canonical';
 let base,b,valid=0,deformation=0,masked=0;
 function evaluate(z){
  if(family){const q=family.jet(iterations,X.mul(input,z),input);return q?{value:X.div(q.v,output),derivative:X.div(q.d,output)}:null;}
  const q=U.sampleNative(parameter,degree,iterations,input,z,1e150,true);
  if(!q.z)return null;
  const value=X.div(q.z,output);
  const derivative=q.flag===U.FLAG.CRITICAL?C(0):X.mul(X.div(input,output),C(10**q.v*Math.cos(q.phase),10**q.v*Math.sin(q.phase)));
  return {value,derivative};
 }
 // A mesh transports labelled material points, rather than sampling a scalar field.
 if(mesh){
  const effective=n+(k===3?1:0),normalized=k===0||k===3;
  const previous=normalized&&effective>0?F.stageScales(system,effective-1,0,iterate):null;
  const comparison=previous&&!previous.error?previous:null;
  const rotate=z=>angle===0?z:C(z.re*cos+z.im*sin,z.im*cos-z.re*sin);
  function mapped(s,z){
   const q=family?iterate(s.iterations,X.mul(s.input,z)):U.sampleNative(parameter,degree,s.iterations,s.input,z,1e150,true).z;
   if(!q)return null;
   const v=X.div(q,s.output);return X.isFinite(v)?rotate(v):null;
  }
  const lines=[],half=camera.w/2,count=9,samples=65;
  let valid=0,pairs=0,total=0,maxError=0,sum2=0;
  for(let axis=0;axis<2;axis++)for(let j=0;j<count;j++){
   const points=[];
   for(let i=0;i<samples;i++){
    const a=half*(2*i/(samples-1)-1),b=half*(2*j/(count-1)-1);
    const z=C(camera.cx+(axis?a:b),camera.cy+(axis?b:a));
    const value=mapped(scales,z),old=comparison?mapped(comparison,z):null;
    const dust=value&&old?X.sub(value,old):null;
    total++;if(value)valid++;if(dust){pairs++;const e=X.abs(dust);maxError=Math.max(maxError,e);sum2+=e*e;}
    points.push({z,value,old,dust});
   }
   lines.push({axis,points});
  }
  self.postMessage({mesh:true,lines,a,input,output,iterations,effective,normalized,comparison:!!comparison,alpha:comparison?X.div(comparison.input,input):k?X.div(C(1),a):null,comparisonError:previous?.error||null,valid,pairs,total,maxError,rms:pairs?Math.sqrt(sum2/pairs):null});
  return;
 }
 // Search the actual normalized return map from the critical center outward.
 // A bounded inverse beam in physical coordinates can discard the core branch.
 const coreMask=intrinsic;
 const sym=custom?F.symmetry(system):{order:degree,real:system.c[1]===0||!!family};
 if((intrinsic&&custom&&system.normalization==='fixed')||(fundamental&&custom&&!sym.real&&sym.order===1)){self.postMessage({error:'This view requires a resolved return scale and verified symmetry.'});return;}
 const sector=fundamental?(sym.real?Math.PI:2*Math.PI)/sym.order:null;
 const inSector=z=>sector===null||X.abs(z)<1e-12||(X.arg(z)>=-1e-10&&X.arg(z)<=sector+1e-10);
 let landmarks=null;
 if(intrinsic){
  const roots=[],critical=degree>1?[C(0)]:[],normalizer=iterate(iterations);
  function jet(z){
   if(family){const q=family.jet(iterations,X.mul(input,z),input);return q?{v:X.div(q.v,normalizer),d:X.div(q.d,normalizer),dd:X.div(q.dd,normalizer)}:null;}
   let q=X.mul(input,z),d=input,dd=C(0);
   for(let j=0;j<iterations;j++){
    const a=X.scale(X.powInt(q,degree-1),degree),b=X.scale(X.powInt(q,degree-2),degree*(degree-1));
    dd=X.add(X.mul(a,dd),X.mul(b,X.mul(d,d)));d=X.mul(a,d);q=X.add(X.powInt(q,degree),parameter);
    if(!X.isFinite(q)||X.abs(q)>1e70||!X.isFinite(d)||!X.isFinite(dd))return null;
   }
   return {v:X.div(q,normalizer),d:X.div(d,normalizer),dd:X.div(dd,normalizer)};
  }
  function record(list,z){if(!list.some(q=>X.abs(X.sub(q,z))<1e-6*Math.max(1,X.abs(z))))list.push(z);}
  function solve(seed,limit,crit=false){
   let z=seed;
   for(let j=0;j<28;j++){
    const q=jet(z);if(!q)return;
    const v=crit?q.d:q.v,d=crit?q.dd:q.d,step=X.div(v,d);
    if(X.abs(v)<1e-8&&X.isFinite(step)&&X.abs(step)<1e-6*Math.max(1,X.abs(z))){
     for(let k=0;k<sym.order;k++){const t=2*Math.PI*k/sym.order,w=X.mul(z,C(Math.cos(t),Math.sin(t))),check=jet(w);if(check&&X.abs(crit?check.d:check.v)<1e-7)record(crit?critical:roots,w);}return;
    }
    if(!X.isFinite(step))return;
    z=X.sub(z,X.scale(step,Math.min(1,limit/Math.max(X.abs(step),1e-30))));
    if(X.abs(z)>limit*1.5)return;
   }
  }
  function shells(){
   roots.sort((a,b)=>X.abs(a)-X.abs(b));
   const r=roots.length?X.abs(roots[0]):0,second=roots.find(z=>X.abs(z)>r*(1+1e-5));
   return [r,second?X.abs(second):null];
  }
  // Use two successive angular resolutions and a phase-step guard. This is
  // numerical evidence, not an interval-arithmetic certificate.
  function winding(r){
   let previous=null;
   for(const count of [64,128,256,512]){
    let last=null,sum=0,max=0,ok=true;
    for(let j=0;j<=count;j++){
     const t=2*Math.PI*j/count,q=jet(C(r*Math.cos(t),r*Math.sin(t)));
     if(!q||X.abs(q.v)<1e-8){ok=false;break;}
     const phase=X.arg(q.v);if(j!==0){const delta=Math.atan2(Math.sin(phase-last),Math.cos(phase-last));sum+=delta;max=Math.max(max,Math.abs(delta));}last=phase;
    }
    const turn=Math.round(sum/(2*Math.PI));
    if(ok&&max<.8&&turn===previous)return turn;
    previous=ok&&max<.8?turn:null;
   }
   return null;
  }
  let r1=0,r2=null,boundary=null,checked=false;
  for(let radius=.125;radius<=32;radius*=1.35){
   for(let j=0;j<24;j++){const t=2*Math.PI*(j+.173)/24;solve(C(radius*Math.cos(t),radius*Math.sin(t)),radius*1.2);}
   [r1,r2]=shells();
   if(r1&&iterations===1&&!family){boundary=1.4*r1;checked=true;break;}
   if(r1&&r2&&radius>=r2){
    boundary=Math.sqrt(r1*r2);
    const firstCount=roots.filter(z=>X.abs(z)<boundary).length;
    const below=winding(r1*.8),inside=winding(boundary);
    // Verify the entire detected second shell as well, not merely the first.
    const third=roots.find(z=>X.abs(z)>r2*(1+1e-5)),outer=third?Math.sqrt(r2*X.abs(third)):r2*1.015;
    const after=winding(outer),secondCount=roots.filter(z=>X.abs(z)<outer).length;
    checked=below===0&&inside===firstCount&&after===secondCount;
    if(checked)break;
   }
   if(r1&&radius>Math.max(4*r1,8))break;
  }
  if(!(r1>1e-12)||r1>8){self.postMessage({error:'Core zero not resolved; refusing distant scale anchor'});return;}
  // If the second shell is unresolved, retain a conservative local view.
  if(!r2||!checked)boundary=1.15*r1;
  if(r2)boundary=Math.min(boundary,Math.sqrt(r1*r2));
  const core=roots.filter(z=>X.abs(z)<=r1*(1+1e-5));
  for(let ring=1;ring<=4;ring++)for(let j=0;j<16;j++){const t=2*Math.PI*(j+.31)/16,r=boundary*ring/4;solve(C(r*Math.cos(t),r*Math.sin(t)),boundary,true);}
  landmarks={radius:r1,secondRadius:r2,boundary,checked,roots:core,critical:critical.filter(z=>X.abs(z)<boundary),truncated:!checked};
  const R=boundary/r1;
  const scale=camera.fit?(fundamental?1.18*R*Math.max(sector>Math.PI/2?1-Math.cos(sector):1,Math.sin(Math.min(sector,Math.PI/2))*W/H):2.12*R*Math.max(1,W/H)):camera.w;
  if(fundamental&&camera.fit)camera={...camera,cx:R*(1+Math.min(0,Math.cos(sector)))/2,cy:R*Math.sin(Math.min(sector,Math.PI/2))/2};
  camera={cx:camera.cx*r1,cy:camera.cy*r1,w:scale*r1};
  landmarks.width=scale;
  if(fundamental)Object.assign(landmarks,{sector,cx:camera.cx/r1,cy:camera.cy/r1,roots:core.filter(inSector),critical:landmarks.critical.filter(inSector)});
 }
 if(canonical){
  if(custom&&degree!==1&&degree!==2){self.postMessage({error:'Local inverse coordinates require linear or quadratic leading order for editable polynomials.'});return;}
  // Coefficient of z^D from the critical orbit, not a fitted contour.
  if(family){const q=family.jet(iterations,C(0),input);if(!q){self.postMessage({error:'Canonical coefficient unavailable'});return;}base=X.div(q.v,output);b=custom&&degree===1?X.div(q.d,output):X.scale(X.div(q.dd,output),.5);}else{let z=parameter;b=X.div(X.powInt(input,degree),output);
  for(let j=1;j<iterations;j++){b=X.mul(b,X.scale(X.powInt(z,degree-1),degree));z=X.add(X.powInt(z,degree),parameter);}
  base=X.div(z,output);}
  if(!finite(b)||!X.isFinite(base)){self.postMessage({error:'Canonical coefficient unavailable'});return;}
 }
 function canonicalSample(w){
  if(X.abs(w)<1e-8)return {value:base,z:C(0)};
  // Continue the inverse branch z~w along a radial path, using guarded Newton.
  let z=C(0),last=C(0);
  for(let j=1;j<=4;j++){
   const v=X.scale(w,j/4),target=X.add(base,X.mul(b,X.powInt(v,degree)));
   z=X.add(last,X.scale(w,1/4));let ok=false;
   for(let it=0;it<9;it++){
    const q=evaluate(z);if(!q||!X.isFinite(q.value))return null;
    const r=X.sub(q.value,target);
    if(X.abs(r)<=1e-9*Math.max(1,X.abs(target))){ok=true;break;}
    const step=X.div(r,q.derivative);
    if(!X.isFinite(step)||X.abs(step)>Math.max(.15,X.abs(w)))return null;
    z=X.sub(z,step);
   }
   if(!ok||X.abs(X.sub(z,last))>Math.max(.2,X.abs(w)*.8))return null;
   last=z;
  }
  const q=evaluate(z);return q?{value:q.value,z}:null;
 }
 const cameraMask=intrinsic&&coreMask;
 const raw=new Float64Array(W*H),imag=(intrinsic||component==="combined")?new Float64Array(W*H):null;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const [re,im]=FieldRaster.coordinates(camera,W,H,x,y);
  const w=C(re,im);let z;
  if(intrinsic&&cameraMask&&X.abs(w)>landmarks.boundary){raw[y*W+x]=NaN;if(imag)imag[y*W+x]=NaN;continue;}
  if(canonical){const q=canonicalSample(w);z=q?.value;if(q){valid++;deformation+=X.abs(X.sub(q.z,w));}}
  else if(family){const q=iterate(iterations,X.mul(input,w));z=q?X.div(q,output):null;}
  else {const q=U.sampleNative(parameter,degree,iterations,input,w,1e150,true);z=q.z?X.div(q.z,output):null;}
  if(z&&angle!==0)z=C(z.re*cos+z.im*sin,z.im*cos-z.re*sin);
  if(!z||!X.isFinite(z))masked++;
  raw[y*W+x]=z?z[imag?"re":component]:NaN;
  if(imag)imag[y*W+x]=z?z.im:NaN;
 }
 const values=new Float32Array(raw.length);
 function crosses(field,i){const v=field[i],r=i%W<W-1?field[i+1]:NaN,d=i+W<field.length?field[i+W]:NaN;return Number.isFinite(v)&&(v===0||(Number.isFinite(r)&&Math.sign(v)!==Math.sign(r))||(Number.isFinite(d)&&Math.sign(v)!==Math.sign(d)));}
 for(let i=0;i<raw.length;i++){
  const v=raw[i];
  if(imag){values[i]=!Number.isFinite(v)||!Number.isFinite(imag[i])?NaN:Number(crosses(raw,i))+2*Number(crosses(imag,i));}
  else if(!intrinsic&&layer==='zero'){const right=i%W<W-1?raw[i+1]:NaN,down=i+W<raw.length?raw[i+W]:NaN;values[i]=!Number.isFinite(v)?NaN:v===0||v*right<0||v*down<0?1:0;}
  else values[i]=Math.asinh(v);
 }
 if(fundamental)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const w=C(...FieldRaster.coordinates(camera,W,H,x,y));
  if(!inSector(w))values[y*W+x]=NaN;
 }
 self.postMessage({a,values,N,iterations,landmarks,masked:masked/raw.length,coverage:canonical?valid/raw.length:null,deformation:valid?deformation/valid:null},[values.buffer]);
};

'use strict';
const GEOMETRIC={koch:{name:'Koch snowflake',rule:'Four segments at scale 1/3',depth:6,max:8,span:1.65},tree:{name:'Binary ghost tree',rule:'Two branches at ±32°, scale 0.65',depth:10,max:12,span:2.7},carpet:{name:'Sierpiński carpet',rule:'Remove the middle ninth',depth:7,max:20,span:1.3},gasket:{name:'Sierpiński triangle',rule:'Remove the central triangle',depth:8,max:24,span:1.3},dust:{name:'Cantor dust',rule:'Keep four corner thirds',depth:6,max:20,span:1.3}};
const isGeometry=f=>Object.hasOwn(GEOMETRIC,f);
// Feature contraction of each construction; tree generation 1 is the trunk.
function geometryScale(c){const p=geometryParameters(c);switch(c.fractal){case 'tree':return {r:p.treeRatio,unit:.76/p.treeRatio};case 'carpet':return {r:1/p.carpetGrid,unit:1};case 'gasket':return {r:p.gasketRatio,unit:1};case 'dust':return {r:p.dustRatio,unit:1};default:return {r:1/3,unit:1};}}
function geometryDepth(c,w,pixels=256){
 const g=GEOMETRIC[c.fractal],fixed=Math.round(c.geometryDepth)||0;
 if(fixed>0)return Math.min(g.max,fixed);
 if(!(w>0))return g.depth;
 const {r,unit}=geometryScale(c);
 // Increase construction depth until the smallest feature is at most a pixel, bounded by the family budget.
 return Math.max(g.depth,Math.min(g.max,Math.ceil(Math.log(unit*Math.max(1,pixels)/w)/Math.log(1/r))));
}
function geometryMinWidth(c){
 const g=GEOMETRIC[c.fractal],{r,unit}=geometryScale(c);
 // At this width the last available recursive feature occupies 1/8 of the view.
 // Fixed-depth shapes are intentional finite objects and can be inspected up to numerical precision.
 return c.geometryDepth>0?0:Math.min(g.span*.9,8*unit*r**g.max);
}
const EXPO_LAYERS=['xexplore','xclass','xbasin','xchannel','xfilament','xperiod','xnonlin','xdrift','escape','binary','sens','waves','ridges','ridgephase','ridgemagnitude','phase'];
const EXPO_PARAM_LAYERS=['xperiodic','xclass','waves','ridges','ridgephase','ridgemagnitude','phase','escape','binary'];
// Family descriptors are code-side registrations, not viewer controls.
const coordinateLayer=m=>['coordStretch','coordRotation','coordField','coordBalance'].includes(m);
const historyLayer=m=>['orbitDestination','orbitJourney','orbitTime'].includes(m);
const polynomialLayer=m=>m==='frate'||!historyLayer(m)&&!coordinateLayer(m)&&!/^x(explore|class|basin|channel|filament|period|periodic|nonlin|drift)$/.test(m)&&m!=='construction'&&!['mandelLayers','mandelPeriod','mandelMultiplier'].includes(m)&&m!=='externalRays'&&!FAMILY_KERNELS?.MODE_IDS.has(m);
const DYNAMICAL_FAMILIES=[
 {id:'polynomial',title:'Polynomial',album:'../mathematical-atlas/#space=unicritical',rule:'zᵈ + c',spaces:[
  {id:'mandelbrot',title:'Mandelbrot',description:'z → z² + c',space:'parameter',defaultLayer:'escape',allows:m=>coordinateLayer(m)||['mandelLayers','mandelPeriod','mandelMultiplier'].includes(m)||m==='externalRays'||polynomialLayer(m),julia:'julia'},
  {id:'multibrot',title:'Multibrot',picker:'multibrot',description:'z → zⁿ + c',space:'parameter',defaultLayer:'escape',allows:polynomialLayer},
  {id:'julia',title:'Julia',picker:'polynomial',description:'z → z² + c, c fixed',space:'dynamical',defaultLayer:'escape',allows:m=>coordinateLayer(m)||polynomialLayer(m)}]},
 {id:'exponential',title:'Exponential',album:'../mathematical-atlas/#space=exponential',rule:'λeᶻ / λ(eᶻ − 1)',spaces:[
  {id:'expparam',title:'Parameter plane',catalogTitle:'Exponential Parameter Plane',description:'pixel = λ: orbit of 0 under λe^z',space:'parameter',defaultLayer:'xperiodic',allows:m=>EXPO_PARAM_LAYERS.includes(m),julia:'exponential'},
  {id:'exponential',title:'Julia',picker:'exponential',catalogTitle:'Exponential',description:'λe^z · λ(e^z − 1) · bridge · λz + z²',space:'dynamical',defaultLayer:'xexplore',allows:m=>EXPO_LAYERS.includes(m)}]}
];
// Kernel families (sine, McMullen, tangent, Newton, elliptic) register themselves from family-kernels.js:
// spaces, default layers and allowed layers come from that registry, not from viewer code.
const FAMILY_KERNELS=typeof FamilyKernels!=='undefined'?FamilyKernels:typeof require==='function'?require('./family-kernels.js'):null;
if(FAMILY_KERNELS) for(const f of Object.values(FAMILY_KERNELS.FAMILIES)) DYNAMICAL_FAMILIES.push({id:f.id,title:f.title,album:f.album,rule:f.rule,category:f.category,kernel:true,
  spaces:Object.keys(f.spaces).map(kind=>{const s=f.spaces[kind],own=f.params.some(p=>p.family);return {id:s.id,title:s.title,catalogTitle:s.catalogTitle,description:s.description,space:kind,defaultLayer:s.defaultLayer,
    allows:m=>FAMILY_KERNELS.viewerLayerAllowed(s.id,m),kernel:true,thumbnail:s.thumbnail,picker:kind==='dynamical'&&f.params.length||own?'kernel:'+f.id+':'+kind:undefined,julia:kind==='parameter'?f.spaces.dynamical.id:undefined};})});
const SPACE_REGISTRY=Object.fromEntries(DYNAMICAL_FAMILIES.flatMap(f=>f.spaces.map(s=>[s.id,{...s,family:f.id}])));
const layerAllowed=(f,m)=>historyLayer(m)&&f==='julia'?true:SPACE_REGISTRY[f]?SPACE_REGISTRY[f].allows(m):isGeometry(f)?['construction','binary','scalar','distance','sgrad','sdiv','scurl','shess'].includes(m):polynomialLayer(m);

const GEOMETRY_CONTROLS={
 koch:[{key:'kochHeight',label:'Bump height',min:.25,max:1,step:.05,value:1}],
 tree:[{key:'treeAngle',label:'Branch angle (°)',min:10,max:70,step:1,value:32},{key:'treeRatio',label:'Length ratio',min:.4,max:.72,step:.01,value:.65},{key:'treeThickness',label:'Relative branch thickness',min:.015,max:.09,step:.005,value:.045}],
 carpet:[{key:'carpetGrid',label:'Subdivision grid (n × n)',min:3,max:7,step:2,value:3}],
 gasket:[{key:'gasketRatio',label:'Triangle scale',min:.25,max:.5,step:.01,value:.5}],
 dust:[{key:'dustRatio',label:'Corner scale',min:.15,max:.49,step:.01,value:1/3}]
};
function geometryParameters(c){
 const p={};for(const d of GEOMETRY_CONTROLS[c.fractal]||[]){const raw=c[d.key];let v=raw==null||raw===''?d.value:Number(raw);if(!Number.isFinite(v))v=d.value;v=Math.max(d.min,Math.min(d.max,v));if(d.key==='carpetGrid')v=3+2*Math.round((v-3)/2);p[d.key]=v;}return p;
}
function geometryRule(c){const p=geometryParameters(c);switch(c.fractal){case 'koch':return 'Four segments; bump height ×'+p.kochHeight.toFixed(2);case 'tree':return 'Two branches at ±'+p.treeAngle+'°, scale '+p.treeRatio.toFixed(2);case 'carpet':return 'Remove middle of '+p.carpetGrid+' × '+p.carpetGrid+' grid';case 'gasket':return 'Three corner triangles at scale '+p.gasketRatio.toFixed(2);case 'dust':return 'Four corner squares at scale '+p.dustRatio.toFixed(3);default:return '';}}
function geometrySample(kind,x,y,depth,p={}){
 const h=Math.sqrt(3)/2;
 if(kind==='carpet'||kind==='dust'){
  x+=.5;y+=.5;if(x<0||x>=1||y<0||y>=1)return [0,0];
  if(kind==='carpet'){const n=p.carpetGrid??3,mid=(n-1)/2;for(let j=1;j<=depth;j++){x*=n;y*=n;const a=Math.floor(x),b=Math.floor(y);if(a===mid&&b===mid)return [0,j];x-=a;y-=b;}}
  else {const r=p.dustRatio??1/3;for(let j=1;j<=depth;j++){if((x>=r&&x<1-r)||(y>=r&&y<1-r))return [0,j];x=(x>=1-r?x-(1-r):x)/r;y=(y>=1-r?y-(1-r):y)/r;}}
  return [1,depth];
 }
 const tri=(ax,ay,bx,by,cx,cy)=>{
  const a=(bx-ax)*(y-ay)-(by-ay)*(x-ax),b=(cx-bx)*(y-by)-(cy-by)*(x-bx),c=(ax-cx)*(y-cy)-(ay-cy)*(x-cx);
  return (a>=0&&b>=0&&c>=0)||(a<=0&&b<=0&&c<=0);
 };
 if(kind==='gasket'){
  let u=x+.5-(y+h/3)/(2*h),v=(y+h/3)/h;if(u<0||v<0||u+v>1)return [0,0];
  const r=p.gasketRatio??.5,k=1-r;
  for(let j=1;j<=depth;j++){if(u>=k)u=(u-k)/r,v/=r;else if(v>=k)v=(v-k)/r,u/=r;else if(u+v<=r)u/=r,v/=r;else return [0,j];}return [1,depth];
 }
 if(kind==='koch'){
  const height=p.kochHeight??1,ay=-h/3,cy=2*h/3;if(tri(-.5,ay,.5,ay,0,cy))return [1,0];
  function bump(ax,ay,bx,by,j){
   if(j>depth)return -1;
   const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy,px=x-ax,py=y-ay,t=(px*dx+py*dy)/l2,s=(dx*py-dy*px)/l2;
   if(t<-.5||t>1.5||s>.5||s<-.5)return -1;
   const ux=ax+dx/3,uy=ay+dy/3,vx=ax+2*dx/3,vy=ay+2*dy/3,mx=(ax+bx)/2+dy*h*height/3,my=(ay+by)/2-dx*h*height/3;
   if(tri(ux,uy,mx,my,vx,vy))return j;
   if(j===depth)return -1;
   let k=bump(ax,ay,ux,uy,j+1);if(k>=0)return k;k=bump(ux,uy,mx,my,j+1);if(k>=0)return k;k=bump(mx,my,vx,vy,j+1);return k>=0?k:bump(vx,vy,bx,by,j+1);
  }
  let j=bump(-.5,ay,.5,ay,1);if(j<0)j=bump(.5,ay,0,cy,1);if(j<0)j=bump(0,cy,-.5,ay,1);return j>=0?[1,j]:[0,0];
 }
 if(kind==='tree'){
  const ratio=p.treeRatio??.65,angle=(p.treeAngle??32)*Math.PI/180,thickness=p.treeThickness??.045;
  function branch(ax,ay,a,len,j){
   if(j>depth||Math.hypot(x-ax,y-ay)>len/(1-ratio)+len*thickness)return -1;
   const dx=Math.cos(a)*len,dy=Math.sin(a)*len,px=x-ax,py=y-ay,t=Math.max(0,Math.min(1,(px*dx+py*dy)/(len*len)));
   if(Math.hypot(px-t*dx,py-t*dy)<=len*thickness)return j;
   const k=branch(ax+dx,ay+dy,a-angle,len*ratio,j+1);return k>=0?k:branch(ax+dx,ay+dy,a+angle,len*ratio,j+1);
  }
  const j=branch(0,-.95,Math.PI/2,.76,1);return j>=0?[1,j]:[0,0];
 }return [0,0];
}
if(typeof module!=='undefined')module.exports={geometrySample,GEOMETRIC,geometryDepth,layerAllowed,DYNAMICAL_FAMILIES,SPACE_REGISTRY,GEOMETRY_CONTROLS,geometryParameters,geometryRule,geometryScale,geometryMinWidth};


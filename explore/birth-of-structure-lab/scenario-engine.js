(function(root){
'use strict';
const lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const card=(r,a)=>[r*Math.cos(a)/2-r*r*Math.cos(2*a)/4,r*Math.sin(a)/2-r*r*Math.sin(2*a)/4];
const A=[-1.401155189092,0],B=[-.0236411685377,.7836606508052];
const make=(id,title,r)=>({schemaVersion:1,id,title,family:'quadratic',initialState:{iterations:96,zoom:1},segments:r===null?[{type:'linear',from:A,to:B,duration:32}]:[
{type:'linear',from:A,to:card(1,Math.PI),duration:8},
{type:'cardioid-radial',angle:Math.PI,radius:[1,r],duration:1.6},
{type:'cardioid-arc',radius:r,angle:[Math.PI,2*Math.PI/3],duration:12.8},
{type:'cardioid-radial',angle:2*Math.PI/3,radius:[r,1],duration:1.6},
{type:'linear',from:card(1,2*Math.PI/3),to:B,duration:8}]});
// First ten rational approximants to 1/phi.
// Each checkpoint is an actual quadratic parameter, not an interpolated fraction.
function fibonacciFrames(){
 const frames=[];let p=1,q=2;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const neutral=t=>card(1,2*Math.PI*t);
 while(frames.length<10){const rotation=p/q,d=distance(neutral(rotation),neutral(q/(p+q)));frames.push(fibonacciFrame(rotation,p,q,localRadius(rotation,d),d));[p,q]=[q,p+q];}
 return frames;
}
// Match a Euclidean parameter-space offset to 5% of the local root spacing.
// Cap the outward multiplier at the original 1.001 so early flowers do not become more disturbed.
function localRadius(rotation,spacing){
 const a=2*Math.PI*rotation,c=card(1,a),target=.05*spacing;
 const distance=r=>{const p=card(r,a);return Math.hypot(p[0]-c[0],p[1]-c[1]);};
 let lo=1,hi=1.001;if(distance(hi)<=target)return hi;
 for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(distance(mid)<target)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
function fibonacciFrame(rotation,p,q,r=1.001,spacing=null){
 const a=2*Math.PI*rotation,at=card(r,a),fixed=[r*Math.cos(a)/2,r*Math.sin(a)/2];
 return {p,q,rotation,r,at,fixed,spacing,disturbance:Math.hypot(...at.map((v,i)=>v-card(1,a)[i])),width:1.25*Math.min(1,Math.sqrt(34/(q||987))),iterations:r===1||q&&q<13?4000:40000};
}
const fibFrames=fibonacciFrames();
const fibonacci={schemaVersion:1,id:'fibonacci-flowers',title:'Fibonacci · Birth of the Golden Flower',family:'quadratic',initialState:{iterations:4000,zoom:1},frames:fibFrames,segments:fibFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:3}))};
// The angular and temporal branches are paired by the principal p-th root
// of the flip multiplier -1. This is a phase correspondence, NOT a spatial
// conjugacy or a claim that the two parameter cascades share a limit.
const flipRoots=[
 [1,-.75,-.5],
 [2,-1.25,.2071067811865475244],
 [4,-1.3680989393912580257,-.0836220541723711549],
 [8,-1.3940461566007627126,.0334781318687044327],
 [16,-1.3996312388737840242,-.0133819947978831110],
 [32,-1.4008287423709234265,.00534710073550721450]
];
function twoSidedLandmarks(){
 const frames=[];
 function frame([parentPeriod,bifurcation,witness],side){
  const angle=Math.PI/parentPeriod,multiplier=parentPeriod===1?[-1,0]:[Math.cos(angle),Math.sin(angle)];
  const K=(2*parentPeriod*Math.sin(angle/2))**2,angular=side==='angular';
  const generation=angular?'1/'+parentPeriod:String(parentPeriod);
  return {generation,side,parentPeriod,childPeriod:angular?null:2*parentPeriod,petals:angular?2*parentPeriod:null,
   angle,multiplier,K,cycleMultiplier:angular?multiplier:[-1,0],at:angular?card(1,angle):[bifurcation,0],witness:angular?null:witness,
   fixed:[0,0],width:4.2,iterations:1600};
 }
 // Cusp and angular branch live on the principal cardioid's boundary.
 frames.push({generation:'0 · cusp',side:'cusp',parentPeriod:1,angle:0,multiplier:[1,0],cycleMultiplier:[1,0],K:Math.PI**2,KLimit:true,at:card(1,0),witness:.5,fixed:[0,0],width:4.2,iterations:1600});
 for(const root of flipRoots.slice(1).reverse())frames.push(frame(root,'angular'));
 frames.push(frame(flipRoots[0],'junction'));
 // Preserve the original flip-root pairing; insert superattracting centers on the real branch.
 const centers=[-1,-1.310702641336833,-1.3815474844320614,-1.3969453597045605,-1.400253081214783];
 for(const [i,root] of flipRoots.slice(1).entries()){
  const p=root[0];
  frames.push({generation:p+' · center',side:'center',parentPeriod:p,angle:null,multiplier:null,cycleMultiplier:[0,0],K:null,at:[centers[i],0],witness:0,fixed:[0,0],width:4.2,iterations:1600});
  frames.push(frame(root,'temporal'));
 }
 frames.push({generation:'Feigenbaum',side:'limit',parentPeriod:null,angle:null,multiplier:null,cycleMultiplier:null,K:null,at:[-1.4011551890920506,0],fixed:[0,0],width:4.2,iterations:1600});
 return frames.map(f=>({...f,landmark:true}));
}
// Sample the actual cardioid boundary, not a linear chord between roots.
// Preserve every original landmark verbatim; resolve real-cycle multipliers
// by continuation from the superattracting center, not interpolation.
const geometry=typeof module==='object'&&module.exports?require('./infinite-geometry.js'):root.InfiniteGeometry;
const angularSteps=64,realSubsteps=6,tailSubsteps=4,cascadeFrameMs=600;
function twoSidedFrames(){
 const landmarks=twoSidedLandmarks(),frames=[landmarks[0]];
 for(let i=1;i<landmarks.length;i++){
  const a=landmarks[i-1],b=landmarks[i],angular=b.side==='angular'||b.side==='junction';
  const count=angular?Math.round((b.angle-a.angle)*angularSteps/Math.PI):b.side==='limit'?tailSubsteps:realSubsteps;
  for(let j=1;j<count;j++){
   const t=j/count,common={generation:null,landmark:false,K:null,fixed:b.fixed.slice(),width:b.width,iterations:b.iterations};
   if(angular){
    const angle=lerp(a.angle,b.angle,t);
    frames.push({...common,side:'angular-transition',label:'Angle '+(angle*180/Math.PI).toFixed(3)+'°',angle,parentPeriod:1,cycleMultiplier:[Math.cos(angle),Math.sin(angle)],at:card(1,angle)});
   }else{
    const at=mix(a.at,b.at,t),p=b.parentPeriod,r=p?geometry.cycleAt(at[0],p):null;
    frames.push({...common,side:p?'real-transition':'limit-transition',label:p?'Period '+p+' · evolution':'Toward Feigenbaum',angle:null,parentPeriod:p,cycleMultiplier:r?[r.multiplier,0]:null,witness:r?.x??null,at});
   }
  }
  frames.push(b);
 }
 return frames;
}
const cascadeFrames=twoSidedFrames();
const twoSided={schemaVersion:1,id:'two-sided-cascade',title:'The Two-Sided Cascade',family:'quadratic',paired:true,frameMs:cascadeFrameMs,
 initialState:{iterations:cascadeFrames[0].iterations,zoom:1},frames:cascadeFrames,
 segments:cascadeFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:cascadeFrameMs/1000}))};
const directionalFrames=Array.from({length:11},(_,g)=>({at:[0,0],fixed:[-.875,0],width:3.2,iterations:2**g,generation:g,label:"Generation "+g+" · N="+2**g}));
const directional={schemaVersion:1,id:"directional-evolution",title:"Directional Evolution",family:"quadratic",directional:true,frameMs:900,frames:directionalFrames,initialState:{iterations:1,zoom:1},segments:directionalFrames.slice(1).map(f=>({type:"hold",at:f.at,duration:.9}))};
const regenMath=typeof module==="object"&&module.exports?require("./regeneration.js"):root.Regeneration;
const regenFrames=regenMath.frames();
const regeneration={schemaVersion:1,id:"regeneration",title:"Regeneration",family:"quadratic",regeneration:true,frames:regenFrames,frameMs:1400,initialState:{iterations:128,zoom:1},segments:regenFrames.slice(1).map(f=>({type:"hold",at:f.at,duration:1.4}))};
const clockMath=typeof module==="object"&&module.exports?require("./composition-clocks.js"):root.CompositionClocks;
const clockFrames=clockMath.frames();
const clocks={schemaVersion:1,id:"composition-clocks",title:"Fibonacci and Doubling · Composition Clocks",family:"quadratic",compositionClocks:true,frames:clockFrames,frameMs:1600,initialState:{iterations:1,zoom:1},segments:clockFrames.slice(1).map(f=>({type:"hold",at:f.at,duration:1.6}))};
const memoryFrames=[0,.001,.01,.1,.5,1].map((memory,generation)=>({at:[-1,0],memory,generation,fixed:[0,0],width:3.5,iterations:48,label:memory===0?'Basilica · memory disconnected; w slice uniform':'Coupled present and memory · a = '+memory}));
const memory={schemaVersion:1,id:'henon-memory',title:'Basilica → Hénon · Memory and Geometry',family:'henon',frames:memoryFrames,frameMs:1800,initialState:{iterations:48,zoom:1},segments:memoryFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:1.8}))};
const limitR=3.569945671870945;
const signatureFrames=[
 [2,'Find the centre','The gold dot is ½. At r = 2 it maps to itself. The blue interval spans the filled disk. Teal marks late critical visits.'],
 [2.9,'Lift a point','Pink follows x + iy. Each step multiplies y by r(1 − 2x). Move x across ½ and watch the first image change sides.',1],
 [3,'Land on the line','Set x to ½. Every height lands on the real axis in one step. The first doubling occurs at r = 3.',1],
 [1+Math.sqrt(5),'Meet the Basilica','Gold alternates between ½ and r/4. The vertical mint line maps onto the real axis.',0,1],
 [1+Math.sqrt(5),'Go back one more step','The new curves land on the vertical line, then on the real axis. Change the depth to reveal earlier ancestors.',0,2],
 [3.4985616993277016,'Four visits','Count the gold points before the critical orbit returns to ½.',0,3],
 [3.554640862768825,'Eight visits','Each pair has split again. Compare the gaps on opposite sides of ½.',0,4],
 [limitR,'At accumulation','Gold traces the first 32 critical iterates. Follow the next views to compare returns near ½.'],
 ...[1,2,3,4,5].map(k=>[limitR,'Return after '+2**k+' steps','Magnify by |α| ≈ 2.503. White traces the local escape boundary; violet shows its image under the return. Pink marks the image of ½.',0,0,k]),
 [3.83,'A window of three','Follow the late teal points. The critical orbit settles near a cycle of three.'],
 [4,'The interval remains','The Julia set is now exactly [0, 1]. The orbit goes ½ → 1 → 0. Lift a point and see how fast it leaves.',3]
].map(([r,label,hint,steps=0,depth=0,zoom=0])=>({
 r,label,hint,steps,depth,zoom,at:[r*(2-r)/4,0],fixed:[0,0],width:1.38*r/2.502907875**zoom,iterations:192
}));
const signature={schemaVersion:1,id:'real-signature',signatureView:true,title:'Logistic · The Real Signature',family:'quadratic',
 frames:signatureFrames,frameMs:6000,initialState:{iterations:192,zoom:1},
 segments:signatureFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:6}))};
// At a 2N → N merger the critical orbit satisfies x_(2N+1) = x_(3N+1).
// The samples between mergers are distinct from the preperiodic boundaries.
const mergers=[3.678573510428322,3.5925721841069786,3.5748049387592076,
 3.5709859403416147,3.570168472496375];
const bandWalk=[5,4,3,2,1,0].flatMap(k=>{
 const n=2**k,level=Math.min(4,k);
 const sample=[limitR+.16/4.669201609**k,n===1?'One chaotic band':n+' chaotic bands',
  n===1?'One broad band remains. Small periodic windows still interrupt the chaos.':
  'Mint shows all bands. Gold samples every '+n+' steps inside one band.',level,k,n];
 if(k===5)return [sample];
 return [[mergers[k],2*n+' → '+n+' bands',
  'Pairs of bands touch here. One step further takes us inside the merged bands.',level,k,0,n],sample];
});
const atlasFrames=[
 [2,'Start at the centre','Drag either map. The gold markers select one law in both worlds.'],
 [3,'First doubling','Watch the real branch split as the marker enters the period-2 bulb.'],
 [1+Math.sqrt(5),'Basilica','Follow the gold cobweb from ½ to r/4 and back. Tap the graph to move the start.'],
 [3.4985616993277016,'Period 4','The two maps zoom toward the limit. Count four visits on the real line.',1],
 [3.554640862768825,'Period 8','Compare the next fork on the tree with the next bulb.',2],
 [3.5666673798562685,'Period 16','Each increase in depth magnifies the parameter windows by δ.',3],
 [limitR,'Accumulation','Both cursors reach the limit. Now follow returns near ½.',4],
 ...[1,2,3,4,5].map(k=>[limitR,'Return · '+2**k,'The real graph and Julia view zoom by |α|. White traces the local escape boundary; violet is its return image. Pink marks the return of ½.',4,k]),
 ...bandWalk,
 [3.82,'Before the gap','The gold cursor moves left in Mandelbrot space. Look for the opening near c = −1.75.'],
 [1+Math.sqrt(8),'Period 3 begins','At c = −1.75 a neutral three-cycle appears. Nearby orbits can linger beside it.'],
 [3.83,'Period 3','Three narrow branches emerge inside the gap. Follow the cobweb for three steps.'],
 [3.8318740552833157,'Period 3 centre','The critical point now returns to ½ after exactly three steps to numerical precision.'],
 [4,'Left tip','The Julia set fills [0,1]. Raise ε to lift the pink orbit off the line.']
].map(([r,label,hint,level=0,zoom=0,bands=0,merger=0])=>({
 atlas:true,r,label,hint,level,zoom,bands,merger,x:.5,y:0,steps:16,depth:0,
 at:[r*(2-r)/4,0],fixed:[0,0],width:1.38*r/2.502907875**zoom,iterations:192
}));
const fourViews={...signature,id:'four-views',title:'One Orbit · Four Views',frames:atlasFrames,
 segments:atlasFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:6}))};
const galleryMath=typeof module==='object'&&module.exports?require('../../shared/universality/feigenbaum-gallery.js'):root.FeigenbaumGallery;
const galleryFrames=galleryMath.frames();
const gallery={schemaVersion:1,id:'feigenbaum-two-directions',title:'Two Directions · One Scale',family:'quadratic',baseLayer:'escape',labelSteps:true,frames:galleryFrames,frameMs:3500,
 initialState:{iterations:galleryFrames[0].iterations,zoom:1},
 segments:galleryFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:3.5}))};
// A fixed-map spatial probe, not a recovered period-doubling cascade.
// Signed ruler z_k = i / alpha^k; the camera stays at the pole and reverses by pi.
const poleAlpha=-2.5029078750958928;
const poleAlphaFrames=Array.from({length:9},(_,level)=>{
 const probeY=poleAlpha**(-level);
 return {at:[0,0],fixed:[0,0],width:4*Math.abs(probeY),cameraAngle:(level%2)*Math.PI,
  iterations:64,level,probeY,label:'α '+level+' / 8 · y = '+probeY.toPrecision(4)};
});
const poleAlphaProbe={schemaVersion:1,id:'pole-alpha-probe',title:'Pole Cascade · Alpha Probe',family:'joukowski',
 baseLayer:'fjouksph',labelSteps:true,frames:poleAlphaFrames,frameMs:2500,
 initialState:{iterations:64,zoom:1},segments:poleAlphaFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:2.5}))};
const scenarios=[make('inside','Through cardioid',.92),make('boundary','Cardioid boundary',1),make('direct','Straight line',null),{schemaVersion:1,id:'survival',title:'Survival of Dynamics',family:'composition',initialState:{iterations:1,zoom:1},segments:[{type:'orbit-time',from:0,to:16,duration:32}]},fibonacci,twoSided,directional,regeneration,clocks,memory,signature,fourViews,gallery,poleAlphaProbe];
function duration(s){return s.segments.reduce((sum,x)=>sum+x.duration,0)}
function sampleSegment(s,t){switch(s.type){
case 'orbit-time':return [Math.round(lerp(s.from,s.to,t)),0];
case 'linear':return mix(s.from,s.to,t);
case 'cardioid-radial':return card(lerp(...s.radius,t),s.angle);
case 'cardioid-arc':return card(s.radius,lerp(...s.angle,t));
case 'hold':return s.at.slice();
default:throw Error('Unsupported transformation: '+s.type)}}
function sample(s,t){if(s.frames)return s.frames[Math.round(Math.max(0,Math.min(1,t))*(s.frames.length-1))].at.slice();let left=Math.max(0,Math.min(1,t))*duration(s);for(const x of s.segments){if(left<=x.duration)return sampleSegment(x,left/x.duration);left-=x.duration}return sampleSegment(s.segments.at(-1),1)}
const api={scenarios,sample,duration,card,sampleSegment};if(typeof module!=='undefined')module.exports=api;else root.ScenarioEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);


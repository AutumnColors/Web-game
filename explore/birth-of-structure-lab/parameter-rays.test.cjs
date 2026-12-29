const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),R=require('./parameter-rays.js');
const s=fs.readFileSync(require('node:path').join(__dirname,'engine.js'),'utf8');
const {parameterInverse:inverse,parameterRaySlope:measure}=new Function(s.slice(s.lastIndexOf('function parameterLogPhi'),s.lastIndexOf('const wrap='))+';return {parameterInverse,parameterRaySlope}')();
test('rational angles are reduced and invalid inputs are rejected',()=>{
 assert.equal(R.parse('2/6').label,'1/3');assert.equal(R.parse('1/1').label,'0/1');
 for(const x of ['1/0','x','9/7','1/1000001'])assert.throws(()=>R.parse(x));
});
test('native rays approach classic landings and respect conjugation',()=>{
 const a=R.trace('1/3',inverse,measure),b=R.trace('2/3',inverse,measure),c=R.trace('1/7',inverse,measure);
 assert.ok(a.complete&&b.complete&&c.complete);assert.ok(Math.abs(a.end.re-b.end.re)<1e-9&&Math.abs(a.end.im+b.end.im)<1e-9);
 assert.ok(a.end.g<1e-5);assert.ok(Math.abs(a.landing.re+.75)<1e-12);assert.ok(Math.abs(c.landing.im-3*Math.sqrt(3)/8)<1e-12);
 assert.ok(Math.hypot(a.end.re-a.landing.re,a.end.im-a.landing.im)<.2);
 assert.equal(R.reference('1/17'),null);
});

test('1/33 continues with measured Green potential and independently solves nearby parabolic equations',()=>{
 const r=R.trace('1/33',inverse,measure);assert.ok(r.end.g<1e-12);assert.ok(r.points.every(p=>Math.abs(p.actual/p.g-1)<=.01));
 assert.ok(r.candidate);assert.equal(r.candidate.period,10);assert.ok(r.candidate.residual<1e-12);assert.ok(Math.hypot(r.landing.re-.441490289936629,r.landing.im-.250104022846151)<1e-9);assert.equal(r.known,false);
 const b=R.trace('32/33',inverse,measure);assert.ok(b.candidate);assert.ok(Math.hypot(r.landing.re-b.landing.re,r.landing.im+b.landing.im)<1e-9);
});

test('collection traces 64 distinct equally spaced exterior angles and preserves conjugation',()=>{
 const rays=R.traceCollection(inverse,measure);
 assert.equal(rays.length,R.COLLECTION_COUNT);
 for(const [k,ray] of rays.entries()){
  assert.ok(Math.abs(ray.theta-2*Math.PI*k/rays.length)<1e-12);
  assert.ok(ray.points.length>100);
  assert.ok(ray.points.at(-1).g<2*R.COLLECTION_MIN_G);
  for(const p of ray.points){
   assert.ok(Number.isFinite(p.re)&&Number.isFinite(p.im));
   assert.ok(p.g>0&&Math.abs(p.actual/p.g-1)<=.01);
  }
  if(k>0&&k<rays.length/2)assert.deepEqual(rays[rays.length-k].points,ray.points.map(p=>({...p,im:-p.im})));
 }
 assert.ok(Math.abs(rays[32].points.at(-1).re+2)<1e-8);
});

test('overlay density is configurable and segment picking clamps to endpoints',()=>{
 const rays=R.traceCollection(inverse,measure,16);
 assert.equal(rays.length,16);assert.equal(rays[4].theta,Math.PI/2);
 assert.deepEqual(R.closestSegment(5,3,0,0,10,0),{x:5,y:0,t:.5,distance:3});
 assert.equal(R.closestSegment(20,0,0,0,10,0).t,1);
});
test('picking consults highest priority first and stops at first visible hit',()=>{
 for(const [mask,want] of [[7,'pin'],[6,'ray'],[4,'contour'],[0,'field']]){
  const calls=[],names=['pin','ray','contour','field'];
  const found=R.pickFirst(...names.map((name,i)=>()=>{calls.push(name);return i===3||(mask&(1<<i))?name:null;}));
  assert.equal(found,want);assert.deepEqual(calls,names.slice(0,names.indexOf(want)+1));
 }
});

const coordinateQ=new Function(s.slice(s.indexOf('function coordinateLogDerivative'),s.indexOf('const coordinateMode'))+';return coordinateLogDerivative')();
test('coordinate logarithmic derivative agrees with Green gradient and conjugation',()=>{
 const calc=(x,y,n=2000)=>coordinateQ(x,y,n);
 const q=calc(1,1),r=calc(1,-1);
 assert.ok(q&&r);
 const re=Math.exp(q.logAbs)*Math.cos(q.angle),im=Math.exp(q.logAbs)*Math.sin(q.angle);
 assert.ok(Math.abs(re-.4839915215)<1e-8);
 assert.ok(Math.abs(im+.3103843287)<1e-8);
 assert.ok(Math.abs(q.logAbs-r.logAbs)<1e-12&&Math.abs(q.angle+r.angle)<1e-12);
 const G=(x,y)=>Math.exp(calc(x,y).logG),h=1e-5;
 assert.ok(Math.abs(re-(G(1+h,1)-G(1-h,1))/(2*h))<1e-8);
 assert.ok(Math.abs(im+(G(1,1+h)-G(1,1-h))/(2*h))<1e-8);
 for(const [x,y] of [[0,0],[-1,0],[.25,0]])assert.equal(calc(x,y),null);
 assert.equal(calc(.26,0,4),null);
 assert.ok(calc(.26,0,1000));
 const far=calc(1000,0);assert.ok(Math.abs(1000*Math.exp(far.logAbs)-1)<.001);
});

test('ray density accepts arbitrary counts and clamps only at the practical bounds',()=>{
 assert.equal(R.normalizeCount(73),73);assert.equal(R.normalizeCount(777),777);
 assert.equal(R.normalizeCount(99999),2048);assert.equal(R.normalizeCount(1),4);assert.equal(R.normalizeCount('bad'),64);
 const rays=R.traceCollection(inverse,measure,73);
 assert.equal(rays.length,73);
 for(let k=0;k<rays.length;k++){assert.ok(Math.abs(rays[k].theta-2*Math.PI*k/73)<1e-12);assert.ok(rays[k].points.length>100);}
});

test('relative stretching removes Green-potential scale without underflow',()=>{
 const rel=new Function(s.slice(s.indexOf('const coordinateStretchLog='),s.indexOf('const coordinateMode='))+';return coordinateStretchLog')();
 assert.equal(rel(-900,-910),10);assert.equal(rel(-1900,-1910),10);
 assert.ok(Number.isNaN(rel(NaN,-1)));
 const q=coordinateQ(1,1,2000),h=1e-5,logG=(x,y)=>coordinateQ(x,y,2000).logG;
 const gx=(logG(1+h,1)-logG(1-h,1))/(2*h),gy=(logG(1,1+h)-logG(1,1-h))/(2*h);
 assert.ok(Math.abs(Math.exp(rel(q.logAbs,q.logG))-Math.hypot(gx,gy))<1e-8);
});

const juliaQ=new Function(s.slice(s.indexOf('function juliaCoordinateLogDerivative'),s.indexOf('const coordinateStretchLog='))+';return juliaCoordinateLogDerivative')();
test('Julia monomial exterior has Q=1/z independently of degree',()=>{
 for(const power of [2,4,10]){
  const q=juliaQ(1.2,.7,0,0,power,1000),mag=Math.hypot(1.2,.7);
  assert.ok(q);
  assert.ok(Math.abs(Math.exp(q.logAbs)-1/mag)<1e-10);
  assert.ok(Math.abs(q.angle+Math.atan2(.7,1.2))<1e-10);
  assert.ok(Math.abs(Math.exp(q.logG)-Math.log(mag))<1e-10);
  assert.equal(juliaQ(.5,0,0,0,power,100),null);
 }
});
test('Julia derivative matches the fixed-parameter Green gradient and handles critical zeros',()=>{
 const q=juliaQ(1.5,.8,-1,0,2,1000),h=1e-5;
 const G=(x,y)=>Math.exp(juliaQ(x,y,-1,0,2,1000).logG);
 const re=Math.exp(q.logAbs)*Math.cos(q.angle),im=Math.exp(q.logAbs)*Math.sin(q.angle);
 assert.ok(Math.abs(re-(G(1.5+h,.8)-G(1.5-h,.8))/(2*h))<1e-8);
 assert.ok(Math.abs(im+(G(1.5,.8+h)-G(1.5,.8-h))/(2*h))<1e-8);
 for(const [z,c] of [[0,3],[2,-4]]){
  const critical=juliaQ(z,0,c,0,2,1000);assert.ok(critical&&Number.isFinite(critical.logG));
  assert.equal(critical.logAbs,-Infinity);assert.ok(Number.isNaN(critical.angle));
 }
 assert.equal(juliaQ(1,0,0,0,.5,1000),null);
 const p=require('./julia-precision.js').create(1e-8,2,-1,0,['-1','0']);
 const precise=juliaQ(1.5,.8,-1,0,2,1000,p);assert.ok(Math.abs(precise.logAbs-q.logAbs)<1e-10);
});

test('actual Julia worker returns the exterior field and preserves bounded mask',()=>{
 const vm=require('node:vm');
 let result;const context={postMessage:r=>result=r};vm.createContext(context);
 const helpers=s.slice(s.indexOf('function coordinateLogDerivative'),s.indexOf('const coordinateMode'));
 const worker=s.split('const WORKER_SRC=\x60')[1].split('\x60;')[0];
 vm.runInContext(helpers+'\n'+worker,context);
 context.onmessage({data:{W:2,rows:1,y0row:0,or:0,oi:0,exr:3,exi:0,eyr:0,eyi:0,maxIt:100,kind:1,pw:4,kr:0,ki:0,R2:4,stopMode:'outward',needCoordinate:true,coordinateOnly:true}});
 assert.equal(result.T[0],65535);assert.ok(Number.isNaN(result.CQ[0]));
 assert.equal(result.T[1],0);assert.ok(Math.abs(result.CQ[1]+Math.log(3))<1e-10);
 assert.ok(Math.abs(result.G[1]-Math.log(Math.log(3)))<1e-10);assert.equal(result.CA[1],0);
});

test('coordinate palettes change display without changing field values or introducing angular seams',()=>{
 const color=new Function(s.slice(s.indexOf('function coordinatePaletteColor'),s.indexOf('function paint(L,mode)'))+';return coordinatePaletteColor')();
 const A={seq:Uint32Array.from([0xff000000,0xff0000ff]),cyc:Uint32Array.from([0xff0000ff,0xff00ff00])};
 const B={seq:Uint32Array.from([0xff000000,0xffff0000]),cyc:Uint32Array.from([0xffff0000,0xff00ff00])};
 for(const mode of ['coordStretch','coordRotation','coordField'])assert.notEqual(color(mode,1,0,A),color(mode,1,0,B));
 assert.equal(color('coordField',1,0,A),color('coordRotation',0,0,A));
 assert.equal(color('coordField',0,0,A),0xff00001f);
 assert.equal(color('coordRotation',.2,0,A),color('coordRotation',.8,2*Math.PI,A));
 const seq=Uint32Array.from([0xff000000,0xff999999,0xffffffff]),P={seq,cyc:seq};
 assert.equal(color('coordRotation',1,-1e-6,P),color('coordRotation',1,1e-6,P));
 assert.equal(color('coordRotation',1,Math.PI,P),0xffffffff);
});

test('coordinate balance is a signed world-direction projection with a fixed zero',()=>{
 const project=new Function(s.slice(s.indexOf('const normalizeBalanceAngle='),s.indexOf('const coordinateSpaceSupported='))+';return coordinateBalance')();
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12, a+' != '+b);
 near(project(0,0),1);near(project(Math.PI,0),-1);near(project(-Math.PI/2,0),0);
 near(project(-Math.PI/2,90),1);near(project(Math.PI/2,90),-1);
 near(project(-Math.PI/4,45),1);near(project(-Math.PI/4,405),1);
 near(project(1.2+Math.PI,33),-project(1.2,33));assert.ok(Number.isNaN(project(NaN,0)));
});

const {bottcherInverse:dynInverse,bottcherPotential:dynPotential}=new Function(s.slice(s.lastIndexOf('function bottcherPotential'),s.lastIndexOf('// Numerical parameter-plane uniformization'))+';return {bottcherInverse,bottcherPotential}')();
test('Julia ray collection validates potential, angle doubling and the Basilica landing',()=>{
 const rays=R.traceJuliaCollection(dynInverse,dynPotential,-1,0,2,12);
 assert.equal(rays.length,12);
 const a=rays[4],b=rays[8],end=a.points.at(-1);
 assert.ok(end.g<=R.COLLECTION_MIN_G*1.001);
 assert.ok(Math.hypot(end.re-(1-Math.sqrt(5))/2,end.im)<.02);
 assert.deepEqual(b.points,a.points.map(p=>({...p,im:-p.im})));
 for(const ray of rays)for(const p of ray.points)assert.ok(Math.abs(p.actual/p.g-1)<.01);
 const p=a.points.find(p=>p.g<.1),q=dynInverse(2*p.g,2*a.theta,-1,0,2);
 assert.ok(Math.hypot(p.re*p.re-p.im*p.im-1-q[0],2*p.re*p.im-q[1])<1e-8);
});
test('Julia complex parameters use independent angles and disconnected rays stop above critical potential',()=>{
 const rays=R.traceJuliaCollection(dynInverse,dynPotential,0,1,2,12);
 assert.equal(rays.length,12);
 assert.ok(rays.every(r=>r.points.length>100));
 const a=rays[2].points.find(p=>p.g<.1),b=rays[10].points.find(p=>p.g<.1);
 assert.ok(Math.hypot(a.re-b.re,a.im+b.im)>.01);
 const critical=dynPotential(0,0,1,1,2);
 assert.ok(critical>0);
 const disconnected=R.traceJuliaCollection(dynInverse,dynPotential,1,1,2,12);
 assert.ok(disconnected.every(r=>r.points.length>1&&r.points.every(p=>p.g>critical)));
 const cubic=R.traceJuliaCollection(dynInverse,dynPotential,0,0,3,12);
 assert.ok(cubic.every(r=>Math.abs(Math.hypot(r.points.at(-1).re,r.points.at(-1).im)-Math.exp(R.COLLECTION_MIN_G))<1e-12));
 assert.equal(R.supportsConfig({fractal:'julia',juliaPower:2,returnMap:{}}),false);
});

test('Cartesian Julia and Mandelbrot equipotential rendering records the exact drawn segments for picking',()=>{
 const cfg={contours:true,contourColor:'green',contourOpacity:70,contourLevels:4};
 const draw=new Function('cfg','greenLogAt',s.slice(s.indexOf('function gridLayerAvailable'),s.indexOf('const shown='))+';return drawGreenContours')(cfg,(L,i)=>L.G[i]);
 const W=10,H=10,G=Float64Array.from({length:W*H},(_,i)=>Math.log(1+i%W));
 let rendered=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){this.start=[x,y]},lineTo(x,y){rendered.push([...this.start,x,y])},stroke(){}};
 const canvas={getContext:()=>ctx};
 for(const meta of [{kind:0,pw:2},{kind:1,pw:2,juliaRays:true},{kind:1,pw:4,juliaRays:true},{kind:1,pw:2,juliaRays:false},{kind:1,pw:2,juliaRays:true,ring:true}]){
  const L={W,H,G,...meta};rendered=[];draw(canvas,L);
  assert.ok(rendered.length>0);
  if(!meta.ring&&(meta.kind===0||meta.juliaRays)){
   assert.deepEqual(L.contourSegments.map(p=>p.slice(0,4)),rendered);
   assert.ok(L.contourSegments.every(p=>Number.isFinite(p[4])));
  }else assert.equal(L.contourSegments.length,0);
 }
});

test('adaptive Green contours keep common world-valued levels across pans and density changes',()=>{
 const levels=new Function(s.slice(s.indexOf('function greenContourLevels'),s.indexOf('function drawGreenContours'))+';return greenContourLevels')();
 const a=levels(-9,-1,8),b=levels(-8.8,-.8,8),finer=levels(-9,-1,16);
 assert.ok(a.length>=4);
 assert.deepEqual(a.filter(x=>x> -8.8&&x<-.8), b.filter(x=>x> -9&&x< -1));
 assert.ok(a.every(x=>finer.includes(x)));
 assert.deepEqual(levels(1,1,8),[]);
 // Precision-limited data must not create a huge integer loop or nonfinite levels.
 assert.ok(levels(-10000,-10000+1e-10,20).every(Number.isFinite));
});

test('camera gesture handlers ignore cancelled taps and stationary pinches even when input delivery is batched',()=>{
 const lab=fs.readFileSync(require('node:path').join(__dirname,'lab.js'),'utf8');
 const gestures=lab.slice(lab.indexOf('let gOrigin='),lab.indexOf('const anySheet='));
 const harness=new Function(`
  const window={},cfg={clean:false,polar:false},Wd=390,Hd=844,DPR=1,cmp=()=>false;
  const view={cx:.5,cy:.35,w:3.8,a:0},handlers={},back=null,performance={now:()=>5000};
  let rotAnim=null,pin=null,secTool=false,labelBox=null,tagBoxes=[],pinned=0;
  const cv={getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){},classList:{add(){},remove(){}},addEventListener:(name,fn)=>handlers[name]=fn};
  const circularLog=()=>false,closePop=()=>{},snapCameraCenter=()=>{},snapNorth=()=>{},compassPos=()=>[-100,-100],COMPASS_R=10,wrap=x=>x;
  const panGesture=(a,b)=>{view.cx-=(b[0]-a[0])*view.w/Wd;view.cy+=(b[1]-a[1])*view.w/Wd;};
  const zoomAt=(x,y,f)=>{const old=view.w;view.w/=f;view.cx+=(x-Wd/2)*(old-view.w)/Wd;view.cy-=(y-Hd/2)*(old-view.w)/Wd;};
  const rotateAt=()=>{},placePin=()=>pinned++,setClean=()=>{},toast=()=>{};
  let seq=0;const pending=new Map(),setTimeout=fn=>{pending.set(++seq,fn);return seq;},clearTimeout=id=>pending.delete(id);
  ${gestures}
  function event(type,pointerId,x,y,timeStamp){handlers[type]({type,pointerId,pointerType:'touch',button:0,clientX:x,clientY:y,timeStamp,preventDefault(){}});}
  return {event,view,state:()=>({tapT,glide:!!glide,velocity:Math.hypot(vel.x,vel.y),pending:pending.size,pinned}),wheel:()=>handlers.wheel({deltaY:-120,deltaMode:0,clientX:160,clientY:200,preventDefault(){}})};
 `)();
 const {event,view,state,wheel}=harness,initial={...view};
 event('pointerdown',1,160,200,100);
 event('pointercancel',1,160,200,120);
 event('pointerdown',1,160,200,140);
 event('pointerdown',2,180,200,150);
 event('pointerup',2,180,200,160);
 event('pointerup',1,160,200,170);
 assert.deepEqual(view,initial);
 assert.deepEqual(state(),{tapT:0,glide:false,velocity:0,pending:0,pinned:0});
 event('pointerdown',1,160,200,180);event('pointermove',1,162,200,190);
 assert.deepEqual(view,initial,'tap jitter must not pan');
 event('pointercancel',1,162,200,195);
 event('pointerdown',1,160,200,200);
 event('pointermove',1,180,212,300);
 assert.ok(state().velocity<.2,'velocity must use event time, not handler delivery time');
 const panned={...view};event('pointerup',1,180,212,450);
 assert.deepEqual(view,panned);assert.equal(state().glide,false);
 event('pointerdown',1,160,200,500);event('pointerdown',2,163,200,510);
 event('pointermove',2,260,200,520);
 assert.equal(view.w,panned.w,'nearly coincident fingers must not magnify');
 event('pointerup',2,260,200,530);event('pointerup',1,160,200,540);
 event('pointerdown',1,160,200,600);event('pointerup',1,160,200,610);
 assert.equal(state().pending,1);
 wheel();
 assert.equal(state().tapT,0);assert.equal(state().pending,0);
 assert.ok(Math.abs(view.w-panned.w/Math.exp(.216))<1e-12);
 // Genuine two taps still opt in to the intentional zoom animation.
 event('pointerdown',1,160,200,700);event('pointerup',1,160,200,710);
 event('pointerdown',1,160,200,800);event('pointerup',1,160,200,810);
 assert.equal(state().glide,true);assert.equal(state().pending,0);
});

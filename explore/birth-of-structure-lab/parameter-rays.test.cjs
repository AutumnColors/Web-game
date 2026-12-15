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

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

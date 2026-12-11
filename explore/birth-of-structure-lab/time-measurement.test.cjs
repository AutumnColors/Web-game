const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const {supported,zeroStrip}=require('./time-measurement.js');
const source=fs.readFileSync(process.env.LAB_ENGINE||__dirname+'/engine.js','utf8');
const worker=source.split('const WORKER_SRC=\x60')[1].split('\x60;')[0];
function run(m){let result;const ctx={postMessage:r=>result=r};vm.createContext(ctx);const X=require('./exponential-math.js');vm.runInContext([X.sampleExponential,X.sampleExponentialParameter,X.exponentialLift].map(f=>f.toString()).join('\n')+'\n'+worker,ctx);ctx.onmessage({data:m});return result;}
const fixture=(kind,maxIt)=>({W:32,y0row:0,rows:24,or:-2.4,oi:1.6,exr:.15,exi:0,eyr:0,eyi:-.15,maxIt,kind,pw:2,kr:kind?-1:0,ki:0,R2:4,stopMode:'outward',needD:false});
const hashes=[
['838f55d9995d5c9b0cbdcdd7fe323a6d55fa544fade4544aa6a7e860815b099b','0fa3c336ecd3067cf7275fda1e8154df8336d8366aebc28f6ad5a9fcc2635a48','93c5c9fb2eede9a6c3ee1972d4e8e9275ddd130ecb340f29d54ebec2291fc69d','6976c1218836acf9548c0d50f13f677abb3ccf67a28f23ff78796c73475aec96'],
['840371c800e49e370f4909119421e14311fa05a16c55485087553874fd3ab111','f481758fb3b184a2e09afa1a6396aac7aeb74da9fa5af847bbfc0f2c5908fe73','0837547992d76ffe53991f17ff71704d8ef91f4660a78c26c1969032c256633e','0837547992d76ffe53991f17ff71704d8ef91f4660a78c26c1969032c256633e']];
test('pre-change main worker raw T/F baselines',()=>{
 for(const kind of [0,1])for(const [i,t] of [1,2,64,400].entries()){
  const r=run(fixture(kind,t)),hash=crypto.createHash('sha256').update(Buffer.from(r.T.buffer)).update(Buffer.from(r.F.buffer)).digest('hex');
  assert.equal(hash,hashes[kind][i]);
 }
});
test('zero does not call worker; only initially outside Julia points are marked',()=>{
 const p=zeroStrip(fixture(0,0));assert.ok(p.T.every(t=>t===65535));
 const j=zeroStrip({...fixture(1,0),W:3,rows:1,or:0,oi:0,exr:2,exi:0});
 assert.deepEqual([...j.T],[65535,65535,0]);
});
test('native horizon includes escape on exactly the final application',()=>{
 const m={...fixture(0,1),W:1,rows:1,or:2,oi:0};
 assert.equal(run(m).T[0],65535);assert.equal(run({...m,maxIt:2}).T[0],2);
});
test('capability allowlist fails closed for unaudited contexts',()=>{
 const c={fractal:'julia',mode:'escape',stopMode:'outward'},e={kind:1,pw:2};
 assert.equal(supported(c,e),true);
 for(const x of [{polar:true},{bottcher:true},{mode:'sens'},{stopMode:'fixed'},{fractal:'exponential'},{returnMap:{}}])assert.equal(supported({...c,...x},e),false);
 for(const x of [{locked:true},{preview:true},{expedition:true},{needD:true}])assert.equal(supported(c,e,x),false);
 assert.equal(supported(c,{...e,pw:3}),false);
});

test('zero helper matches legacy worker zero budget on rotated strips and large seeds',()=>{
 for(const kind of [0,1])for(const kr of [-1,-2.3,3]){
  const m={...fixture(kind,0),kr,ki:.4,exr:.12,exi:.04,eyr:.04,eyi:-.12};
  const a=zeroStrip(m),b=run(m);
  assert.deepEqual([...a.T],[...b.T]);assert.deepEqual([...a.F],[...b.F]);
 }
});

test('exponential allowlist excludes derived fields and alternate coordinates',()=>{
 const c={fractal:'exponential',expFamily:'classical',mode:'xclass',stopMode:'outward'}, e={kind:3,expo:true,pw:2};
 assert.equal(supported(c,e),true);
 assert.equal(supported({...c,mode:'xexplore'},{...e,explore:true}),true);
 assert.equal(supported({...c,expFamily:'centered'},e),true);
 for(const x of [{expFamily:'bridge'},{expFamily:'poly'},{expCoord:true},{mode:'xdrift'}])assert.equal(supported({...c,...x},e),false);
 assert.equal(supported({...c,fractal:'expparam',mode:'xperiodic'},{kind:0,expparam:{coord:1}}),true);
});
test('exponential native worker zero and exact cutoff preserve classification buffers',()=>{
 const X=require('./exponential-math.js');
 for(const family of ['classical','centered']){
  const p=X.workerParams({family,lambda:{re:1,im:0}});
  const m={...fixture(3,0),W:1,rows:1,or:7,oi:0,expo:p};
  const z=run(m),one=run({...m,maxIt:1});
  assert.equal(z.T[0],65535);assert.equal(z.K[0],5);assert.equal(z.X[0],7);
  assert.equal(one.T[0],1);assert.equal(one.K[0],2);
 }
 for(const coord of [0,1]){
  const m={...fixture(0,0),W:1,rows:1,or:7,oi:0,expparam:X.parameterParams({coord})};
  const z=run(m);assert.equal(z.T[0],65535);assert.equal(z.K[0],5);
  const one=run({...m,maxIt:1});assert.equal(one.T[0],coord?1:65535);
 }
});

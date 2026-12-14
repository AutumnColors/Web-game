const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'engine.js'),'utf8');
const worker=source.split('const WORKER_SRC=`')[1].split('`;')[0];
const context=vm.createContext({postMessage(){}});
vm.runInContext(fs.readFileSync(require("node:path").join(__dirname,"julia-precision.js"),"utf8"),context);
vm.runInContext(worker,context);
const C=context.monomialCoherence;
function reference(theta,d,N,sigma){
 let a=0,b=0;
 for(let n=0;n<N;n++){const k=(d-1)*d**n,w=Math.exp(-.5*(k*sigma)**2);a+=w*Math.cos(k*theta);b+=w*Math.sin(k*theta);}
 return Math.hypot(a,b)/N;
}
test('monomial pointwise limit agrees with direct angular sum, independently of radius',()=>{
 for(const d of [2,3,7,17])for(const r of [.01,.3,.95])for(const theta of [0,.127,.75,1.4]){
  const N=5,actual=C(r*Math.cos(theta),r*Math.sin(theta),d,N,4,'fixed',0);
  assert.ok(Math.abs(actual-reference(theta,d,N,0))<1e-10);
 }
});
test('Gaussian aperture matches the direct spectral average',()=>{
 for(const d of [2,3,7,17])for(const sigma of [.0001,.01,.1])for(const theta of [0,.127,.75]){
  const actual=C(.5*Math.cos(theta),.5*Math.sin(theta),d,12,4,'outward',sigma);
  assert.ok(Math.abs(actual-reference(theta,d,12,sigma))<1e-10);
 }
});
test('zero, stop modes and vanishing high frequencies',()=>{
 assert.ok(Number.isNaN(C(0,0,3,400,4,'outward',.01)));
 assert.ok(Number.isNaN(C(1.9,0,3,400,4,'outward',.01)));
 assert.ok(Number.isNaN(C(.5,0,3,400,4,'inward',.01)));
 assert.ok(Math.abs(C(2.1,0,3,5,4,'fixed',0)-1)<1e-12);
 assert.ok(C(.5,0,17,400,4,'outward',.01)<.02);
});
test('actual worker preserves phase through numerical underflow',()=>{
 let result;context.postMessage=m=>{result=m;};
 const theta=.37,r=.01,step=1e-6,N=400,d=17;
 context.onmessage({data:{W:1,y0row:0,rows:1,or:r*Math.cos(theta),oi:r*Math.sin(theta),exr:step,exi:0,eyr:0,eyi:step,maxIt:N,kind:1,pw:d,kr:0,ki:0,R2:4,stopMode:'outward',needD:true,coherence:true}});
 assert.equal(result.T[0],65535);
 assert.ok(Math.abs(result.C[0]-reference(theta,d,12,step/(Math.sqrt(12)*r))*12/N)<1e-8);
});

test('full orbit escapes after a false convergence near a repelling fixed point',()=>{
 let result;context.postMessage=m=>{result=m;};
 const data={W:1,y0row:0,rows:1,or:4.14e-9,oi:-5.46e-9,exr:1e-10,exi:0,eyr:0,eyi:1e-10,maxIt:400,kind:1,pw:2,kr:0.36636298342276434,ki:0.59153377326144523,R2:4,stopMode:'outward',needD:true};
 const run=extra=>{context.onmessage({data:{...data,...extra}});return result;};
 const fast=run({});assert.equal(fast.T[0],65535);assert.ok(Number.isFinite(fast.A[0]));
 const full=run({fullOrbit:true});assert.ok(full.T[0]>100&&full.T[0]<400);
 assert.ok(Number.isFinite(full.A[0])&&Number.isFinite(full.S[0]));
 const potential=run({fullOrbit:true,R2:256});assert.ok(potential.T[0]>=full.T[0]&&potential.T[0]<400);
 assert.ok(Number.isFinite(potential.F[0]));
 assert.equal(run({fullOrbit:true,maxIt:100}).T[0],65535,'iteration limit still applies');
 assert.equal(run({fullOrbit:true,kr:0,ki:0,or:0.1,oi:0}).T[0],65535,'bounded orbit remains unresolved at limit');
});


test('precision mode retains the real square hidden by binary64 near the critical point',()=>{
 const seed='-1.543689012692076361570855971801747986525203297651',kr=Number(seed);
 const a=[1e-11,2e-12],b=[2e-11,1e-12];
 assert.equal(kr+a[0]*a[0]-a[1]*a[1],kr);
 assert.equal(kr+b[0]*b[0]-b[1]*b[1],kr);
 assert.equal(2*a[0]*a[1],2*b[0]*b[1]);
 let result;context.postMessage=m=>{result=m;};
 const run=([or,oi],fullOrbit,R2=4)=>{context.onmessage({data:{W:1,y0row:0,rows:1,or,oi,exr:1e-14,exi:0,eyr:0,eyi:1e-14,maxIt:400,kind:1,pw:2,kr,ki:0,seedText:[seed,'0'],R2,stopMode:'outward',needD:true,fullOrbit}});return result;};
 // Independent 80-decimal reference: two points with the same xy, but different x²-y².
 const A=run(a,true),B=run(b,true);
 assert.equal(A.T[0],101);assert.equal(B.T[0],102);
 assert.ok(Math.abs(A.S[0]-28.608536723578332)<1e-6);
 assert.ok(Math.abs(B.S[0]-28.954044019205508)<1e-6);
 assert.ok(Math.abs(A.A[0]-2.444032561981221)<1e-6);
 assert.ok(Math.abs(B.A[0]+1.8268671414948077)<1e-6);
 for(const z of [a,b])assert.ok(Number.isFinite(run(z,true,256).F[0]));
});

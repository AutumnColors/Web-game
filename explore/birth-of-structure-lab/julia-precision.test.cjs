const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('./julia-precision.js'),source=fs.readFileSync(__dirname+'/engine.js','utf8'),lab=fs.readFileSync(__dirname+'/lab.js','utf8');
const worker=source.slice(source.indexOf('const WORKER_SRC=')+'const WORKER_SRC=`'.length,source.indexOf('`;\n// Principal branch:',source.indexOf('const WORKER_SRC=')));
function sample(re,im,seed=P.crossSeed,fullOrbit=true){
 let result;const context={JuliaPrecision:P,postMessage:m=>result=m};
 vm.createContext(context);vm.runInContext(worker,context);
 context.onmessage({data:{tag:'main',kind:1,pw:4,kr:Number(seed),ki:0,seedText:[seed,'0'],W:1,rows:1,y0row:0,exr:1e-12,exi:0,eyr:0,eyi:1e-12,or:re,oi:im,maxIt:180,R2:256,stopMode:'outward',needD:true,fullOrbit}});
 return {T:result.T[0],S:result.S[0],A:result.A[0],F:result.F[0]};
}
test('degree-aware precision grows with depth and supports arbitrary decimal seed tails',()=>{
 assert.ok(P.digitsFor(1e-10,4)>=50);
 assert.ok(P.digitsFor(1e-12,4)>P.digitsFor(1e-12,2));
 const engine=P.create(1e-12,4,1,0,['1.00000000000000000000000000000000000000000000000001','0']);
 const z=engine.initial(0,0);engine.step(z);
 assert.equal(engine.value(z)[0],1);
 assert.ok(z.x>0n);
 const reference=P.create(1e-12,4,1,0,['1','0']), other=reference.initial(0,0);
 reference.step(other);assert.ok(z.x>other.x,'decimal tail is retained in the orbit');
});
test('exact quartic reference stays fixed at the critical orbit without rounding drift',()=>{
 const e=P.create(1e-12,4,Number(P.crossSeed),0,[P.crossSeed,'0']),z=e.initial(0,0);
 e.step(z);assert.equal(e.value(z)[0],Number(P.crossSeed));
 for(let i=0;i<800;i++)e.step(z);
 assert.equal(z.x,0n);assert.equal(z.y,0n);assert.equal(e.value(z)[0],-Number(P.crossSeed));
});
test('actual worker resolves the quartic first shell and its fourfold field symmetry',()=>{
 const origin=sample(0,0),axis=sample(1e-10,0),diag=sample(1e-10/Math.SQRT2,1e-10/Math.SQRT2);
 assert.equal(origin.T,65535);assert.equal(axis.T,65535);assert.ok(diag.T<180);
 assert.ok(Number.isFinite(diag.S)&&Number.isFinite(diag.F));
 const rot=sample(-1e-10/Math.SQRT2,1e-10/Math.SQRT2);
 assert.equal(rot.T,diag.T);assert.ok(Math.abs(rot.S-diag.S)<1e-10);assert.ok(Math.abs(rot.F-diag.F)<1e-6);
 assert.ok(sample(1e-10,0,'-1.2599210498948732').T<180,'rounded seed intentionally remains a different parameter');
});
test('symbolic parameter entry preserves the exact decimal without silently snapping nearby numbers',()=>{
 const parse=vm.runInNewContext('('+lab.slice(lab.indexOf('function parseC('),lab.indexOf("$('cin').oninput",lab.indexOf('function parseC('))).split('\n}')[0]+'\n})',{JuliaPrecision:P});
 assert.equal(parse('-cbrt(2)').reText,P.crossSeed);
 assert.notEqual(parse('-1.2599210498948732').reText,P.crossSeed);
});

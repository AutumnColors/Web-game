const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('./ridge-colors.js'),FK=require('./family-kernels.js'),G=require('./geometry.js');
function original(L){
 const {W,H,S}=L,o=new Uint8Array(W*H),wrapped=!!L.ring&&(!L.logPolar||L.logAngleSpan>=Math.PI*2-1e-9);
 for(let y=1;y<H-1;y++)for(let x=wrapped?0:1;x<(wrapped?W:W-1);x++){
  const i=y*W+x,v=S[i];if(!Number.isFinite(v))continue;
  const l=(x+W-1)%W,r=(x+1)%W,pairs=[[y*W+l,y*W+r],[(y-1)*W+x,(y+1)*W+x],[(y-1)*W+l,(y+1)*W+r],[(y-1)*W+r,(y+1)*W+l]];
  if(pairs.some(([a,b])=>Number.isFinite(S[a])&&Number.isFinite(S[b])&&v>=S[a]&&v>=S[b]&&v-(S[a]+S[b])/2>=.02)&&(!L.bottcher||Number.isFinite(L.F[i])))o[i]=1;
 }return o;
}
test('all colors preserve the original ridge mask including angular seams and invalid Böttcher samples',()=>{
 for(const coord of [{},{ring:true},{ring:true,logPolar:true,logAngleSpan:Math.PI},{ring:true,bottcher:true}]){
  const S=Float64Array.from({length:140},(_,i)=>i%23===0?NaN:Math.sin(i*.7)**2*20);
  const L={W:14,H:10,S,A:Float64Array.from(S,(v,i)=>i%3===0?NaN:i/3),F:Float64Array.from(S,(v,i)=>i%11===0?NaN:0),g:{},...coord};
  const expected=original(L);assert.ok(expected.some(x=>x));
  for(const mode of R.modes)for(const locked of [null,[1,100]])assert.deepEqual(Uint8Array.from(R.paint(L,mode,locked).o,v=>v!==R.BLACK?1:0),expected);
 }
});
test('ridge-only robust quantiles, empty and constant ranges, locked clamps',()=>{
 const S=Float64Array.from([99999,1,2,3,4,99999]),M=Uint8Array.from([0,1,1,1,1,0]);
 const r=R.range(S,M);assert.ok(Math.abs(r[0]-1.06)<1e-12);assert.ok(Math.abs(r[1]-3.94)<1e-12);
 assert.equal(R.range(S,new Uint8Array(6)),null);
 assert.equal(R.normalize(2,[2,2]),.5);assert.equal(R.normalize(1,[2,2]),0);assert.equal(R.normalize(3,[2,2]),1);
 assert.equal(R.normalize(15,[10,20]),.5);assert.equal(R.normalize(100,[10,20]),1);
});
test('phase is cyclic, fixed and neutral when undefined; every palette entry is visible',()=>{
 assert.equal(R.phaseColor(0),R.phaseColor(2*Math.PI));
 assert.equal(R.phaseColor(-Math.PI),R.phaseColor(Math.PI));
 assert.equal(R.phaseColor(NaN),R.GRAY);assert.notEqual(R.phaseColor(0),R.phaseColor(Math.PI));
 for(const lut of [R.phase,R.magnitude])assert.ok(lut.every(c=>c!==R.BLACK));
});
test('orbit-based spaces offer ridge geometry and magnitude; complex phase only where defined',()=>{
 for(const f of ['mandelbrot','multibrot','julia','expparam','exponential',...Object.keys(FK.SPACES)])for(const m of R.modes)assert.equal(G.layerAllowed(f,m),!(FK.SPACES[f]?.family==='henon'||FK.SPACES[f]?.family==='ikeda'&&m==='ridgephase'),f+' '+m);
 for(const m of R.modes)assert.ok(!G.layerAllowed('koch',m));
});

const assert=require('node:assert/strict');
const {distanceTransform,scalarField,scalarDifferential}=require('./scalar-fields.js');
for(const geometry of [false,true])for(const [W,H] of [[1,1],[7,9],[16,13]]){
 const T=Uint16Array.from({length:W*H},(_,i)=>((i*17+3)%11<2)===geometry?1:65535),d=distanceTransform(T,W,H,.2,geometry),sites=[];
 for(let i=0;i<T.length;i++)if(geometry?T[i]!==65535:T[i]===65535)sites.push(i);
 for(let i=0;i<T.length;i++){const expected=Math.min(...sites.map(j=>Math.hypot(i%W-j%W,Math.floor(i/W)-Math.floor(j/W))))*.2;assert.ok(sites.length?Math.abs(d[i]-expected)<1e-12:Number.isNaN(d[i]));}
}
const W=11,H=11,sx=.25,L={W,H,sx,g:{},S:Float64Array.from({length:W*H},(_,i)=>((i%W-5)*sx)**2+((Math.floor(i/W)-5)*sx)**2)};
const S=scalarField(L,'sensitivity');assert.equal(S,L.S);
for(const [m,w] of [['sgrad',0],['sdiv',4],['scurl',0],['shess',Math.sqrt(8)]])assert.ok(Math.abs(scalarDifferential(L,m,S)[60]-w)<1e-12,m);
console.log('Distance transform and shared scalar derivatives passed');

const {scalarJet,valleyDirection}=require('./scalar-fields.js');
const M={W:21,H:19,ring:true,logPolar:true,logAngleSpan:2.1,logSpan:3.8,T:new Uint16Array(21*19)};
const X=i=>(i%M.W-10)*.1,Y=i=>(Math.floor(i/M.W)-9)*.2;
const V=Float64Array.from({length:M.W*M.H},(_,i)=>3*(X(i)-.5*Y(i))**2+.01*Y(i)**2+2);
const j=scalarJet(M,V,10,9);assert.ok(Math.abs(j.xx-6)<1e-10);assert.ok(Math.abs(j.xy+3)<1e-10);assert.ok(Math.abs(j.yy-1.52)<1e-10);
const v=valleyDirection(j);assert.ok(v.hi>0&&v.confidence>.9);assert.ok(Math.abs(v.tangent[0]/v.tangent[1]-.5)<.01);
assert.ok(Math.abs(scalarDifferential(M,'sdiv',V)[9*M.W+10]-7.52)<1e-10);
M.T[9*M.W+9]=65535;assert.equal(scalarJet(M,V,10,9),null);assert.ok(Number.isNaN(scalarDifferential(M,'sgrad',V)[9*M.W+10]));
console.log('Log-polar spacing, rotated valley tangent and black-mask checks passed');

const {derivativeDisplay}=require('./scalar-fields.js');const dd=derivativeDisplay(Float64Array.from([NaN,0,.001,.01,.1,1,10,100,1000,1e8]));assert.equal(dd.valid,9);assert.equal(dd.nonzero,8);assert.equal(dd.normalize(0),0);assert.ok(Number.isNaN(dd.normalize(NaN)));assert.ok(dd.normalize(.1)>.05);assert.equal(dd.normalize(-1),-dd.normalize(1));console.log('Derivative display preserves masks and zeros and reveals low values');

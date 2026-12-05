const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('./basilica-logistic-math.js'),C=require('./course-itinerary.js');
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<t,a+' != '+b);
test('Basilica fixed points and conjugacy, both parameter branches',()=>{
 near(M.parameter(-1),2*M.phi);near(M.quadraticParameter(2*M.phi),-1);
 for(let k=1;k<=400;k++){const r=k/100,c=M.quadraticParameter(r);near(M.parameter(c,r>=1?1:-1),r,1e-10);
 for(let j=0;j<=20;j++){const x=j/20,u=M.toReal(x,r);near(M.toLogistic(M.step(u,c),r),r*x*(1-x));}
 }
 assert.throws(()=>M.toLogistic(0,0));assert.deepEqual(M.orbit(0,0,2),[0,0]);
});
test('conjugate orbits and invariant real axis',()=>{
 let a=[-.42,.38],b=[-.42,-.38];
 for(let i=0;i<5;i++){a=M.complexStep(a,-1);b=M.complexStep(b,-1);near(a[0],b[0]);near(a[1],-b[1]);}
 for(let u=-M.phi;u<=M.phi;u+=.01)near(M.complexStep([u,0],-1)[1],0);
});
test('bifurcation samples are quadratic-orbit coordinates; period two at Basilica',()=>{
 const samples=M.orbit(2*M.phi,20,8);
 for(let i=0;i<samples.length;i++){near(samples[i],i%2?.5:M.phi/2);}
 assert.ok(new Set(M.orbit(4,1000,100,.371).map(x=>x.toFixed(5))).size>80);
 for(const r of [.1,.8,1,2,3,3.5,3.85,4])assert.ok(M.orbit(r).every(x=>x>=-1e-10&&x<=1+1e-10));
});
test('course routes share a canonical boundary; later part standalone',()=>{
 const c=C.logistic,a=c.route(0,false),b=c.route(1,false),all=c.route();
 assert.equal(a.at(-1).id,b[0].id);assert.deepEqual(all.map(s=>s.id),[...a,...b.slice(1)].map(s=>s.id));
 assert.throws(()=>C.create([{id:'a',steps:['a','b']},{id:'b',steps:['c','d']}]),/Incompatible/);
});

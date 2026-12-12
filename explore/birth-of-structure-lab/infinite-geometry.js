/* Numerics for Expedition II. Real quadratic doubling cascade, no image fitting. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.InfiniteGeometry=api;})(globalThis,()=>{
'use strict';
const centers=[0,-1,-1.310702641336833,-1.3815474844320614,-1.3969453597045605,-1.400253081214783];
const accumulation=-1.4011551890920506,TAU=2*Math.PI;
// Real flip parameters and cycle witnesses, also used by the two-sided cascade.
const flips=[
 [-.75,-.5],[-1.25,.2071067811865475244],
 [-1.3680989393912580257,-.0836220541723711549],
 [-1.3940461566007627126,.0334781318687044327],
 [-1.3996312388737840242,-.0133819947978831110],
 [-1.4008287423709234265,.00534710073550721450]
];
const route=[{kind:'cusp',c:.25,p:1,witness:.5,multiplier:1,title:'Birth · period 1'}];
for(let n=0;n<centers.length;n++){
 const p=2**n;
 route.push({kind:'center',c:centers[n],p,witness:0,multiplier:0,title:'Center · period '+p});
 route.push({kind:'flip',c:flips[n][0],p,witness:flips[n][1],multiplier:-1,child:2*p,title:'Bifurcation · '+p+' → '+2*p});
}
route.push({kind:'limit',c:accumulation,p:null,multiplier:null,title:'Feigenbaum accumulation'});
// Continue the primitive attracting cycle from its superstable center.
// Never infer the multiplier by interpolating its endpoint values.
function cycleAt(c,p){
 const n=Math.log2(p),center=centers[n];if(center===undefined)return null;
 if(p===1){const x=(1-Math.sqrt(1-4*c))/2;return {x,multiplier:2*x,residual:Math.abs(x*x+c-x)};}
 let x=0,r=null;
 for(let i=1;i<=64;i++){
  const at=center+(c-center)*i/64;r=periodic(at,p,x);
  if(!r)return null;x=r.x;
 }
 if(Math.abs(iterate(c,p/2,x)-x)<1e-8||Math.abs(r.multiplier)>1+1e-5)return null;
 return r;
}
function routeSample(index,t=0){
 const a=route[index],b=route[index+1];if(!a)return null;
 if(t<=0||!b||b.kind==='limit')return {...a,index,t:0};
 if(t>=1)return {...b,index:index+1,t:0};
 const p=b.p,c=a.c+(b.c-a.c)*t,r=cycleAt(c,p);
 return {kind:'interior',index,t,c,p,multiplier:r?.multiplier??null,witness:r?.x??null,title:'Inside period '+p};
}

const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],scale=(a,k)=>[a[0]*k,a[1]*k],abs=a=>Math.hypot(...a);
const div=(a,b)=>{const d=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d];};
const polar=(r,t)=>[r*Math.cos(TAU*t),r*Math.sin(TAU*t)];
const f=(z,c)=>add(mul(z,z),[c,0]);
function orbit(c,n,z=0){const out=[z];for(let i=0;i<n;i++){z=z*z+c;out.push(z);}return out;}
function iterate(c,n,z){for(let i=0;i<n;i++)z=z*z+c;return z;}
function word(n){let w='0';for(let k=0;k<n;k++)w+=w.replace(/[01]/g,m=>m==='0'?'1':'0');return w;}
function pair(n){if(!Number.isInteger(n)||n<1||n>5)throw Error('Supported generation 1–5');const a=word(n),b=a.replace(/[01]/g,m=>m==='0'?'1':'0'),den=2**a.length-1;return {n,p:2**n,words:[a,b],numerators:[parseInt(a,2),parseInt(b,2)],den,angles:[parseInt(a,2)/den,parseInt(b,2)/den]};}
function ray(c,theta,inverse,min=1e-7,samples=120){const points=[],potentials=[],state={};for(let i=0;i<=samples;i++){const g=1.4*Math.exp(Math.log(min/1.4)*i/samples),z=inverse(g,TAU*theta,c,0,2,0,state);if(!z.every(Number.isFinite))break;points.push(z);potentials.push(g);}return {theta,points,potentials};}
function periodic(c,p,x){for(let i=0;i<40;i++){let y=x,d=1;for(let j=0;j<p;j++){d*=2*y;y=y*y+c;}const error=y-x;if(Math.abs(error)<2e-13)return {x,residual:Math.abs(error),multiplier:d};if(!Number.isFinite(d)||Math.abs(d-1)<1e-12)return null;x-=error/(d-1);}return null;}
function attachment(c,n,rays){const a=rays[0]?.points.at(-1),b=rays[1]?.points.at(-1);if(!a||!b)return null;const gap=abs(sub(a,b)),p=2**(n-1),q=periodic(c,p,(a[0]+b[0])/2);const err=q?Math.max(abs(sub(a,[q.x,0])),abs(sub(b,[q.x,0]))):Infinity;
 // Report finite observations; do not equate a Newton root with a proved ray landing.
 const root=q?[q.x,0]:null,earlier=rays.map(r=>r.points[Math.max(0,r.points.length-11)]),reached=rays.every(r=>r.potentials.length>10&&r.potentials.at(-1)<=1.00001e-14),contracting=!!root&&earlier.every(Boolean)&&err<Math.max(...earlier.map(z=>abs(sub(z,root)))),primitive=!!q&&(p===1||Math.abs(iterate(c,p/2,q.x)-q.x)>1e-8);
 return {gap,p,root:q,endpointError:err,reached,contracting,primitive,matched:reached&&contracting&&primitive&&Math.abs(q.multiplier)>1&&err<Math.max(.00005,.035*Math.abs(iterate(c,p,0)))};
}
function returnData(c,n){const p=2**n,s=iterate(c,p,0);if(!Number.isFinite(s)||Math.abs(s)<1e-14)return null;const points=[];for(let i=0;i<=240;i++){const x=-1+2*i/240;const y=iterate(c,p,s*x)/s;if(!Number.isFinite(y))return null;points.push([x,y]);}return {n,p,s,points,ratio:iterate(c,2*p,0)/s};}
function mismatch(a,b){return Math.sqrt(a.points.reduce((sum,p,i)=>sum+(p[1]-b.points[i][1])**2,0)/a.points.length);}
// First return near critical center computed by difference recurrence: avoids subtracting nearly equal orbits.
function internal(c,p,theta,max=.995,samples=100){
 const o=orbit(c,p);if(Math.abs(o[p])>1e-10||o.slice(1,-1).some(x=>Math.abs(x)<1e-10))return {points:[],complete:false,reason:'Not a verified primitive center'};
 const coeff=o.slice(1,p).reduce((v,x)=>v*2*x,1);
 function evalReturn(z){let v=[0,0],d=[1,0];for(let k=0;k<p;k++){d=mul(d,scale(add([o[k],0],v),2));if(k===0){v=mul(z,z);d=scale(z,2);}else v=add(scale(v,2*o[k]),mul(v,v));}return [v,d];}
 const points=[[0,0]],radii=[0],prev=[];
 for(let i=1;i<=samples;i++){
  const r=max*(1-(1-i/samples)**3),h=-Math.log(r);let n=0;while(h*2**n<18)n++;
  let w=scale(polar(Math.exp(-h*2**n),theta*2**n),1/coeff);prev[n]=w;
  let ok=true;
  for(let j=n-1;j>=0;j--){
   const local=scale(polar(Math.exp(-h*2**j),theta*2**j),1/coeff);
   let z=prev[j]||local;
   // Previous point is on the same branch, but use the asymptote for the first very small lift.
   if(abs(z)<1e-25)z=local;
   let converged=false;
   for(let k=0;k<60;k++){
    const [v,d]=evalReturn(z),err=sub(v,w);
    if(abs(err)<Math.max(1e-28,abs(w)*2e-11)){converged=true;break;}
    const dz=div(err,d);if(!dz.every(Number.isFinite))break;
    let factor=1,candidate=sub(z,dz);
    while(factor>1/128&&abs(sub(evalReturn(candidate)[0],w))>abs(err)){factor/=2;candidate=sub(z,scale(dz,factor));}
    z=candidate;
   }
   if(!converged){ok=false;break;}
   if(prev[j]&&abs(sub(z,prev[j]))>abs(add(z,prev[j]))){ok=false;break;}
   prev[j]=z;w=z;
  }
  if(!ok)return {points,radii,complete:false,reason:'Continuation precision/branch limit'};
  points.push(w);radii.push(r);
 }
 return {points,radii,complete:true};
}
function internalCycle(c,p,theta){const a=internal(c,p,theta),rays=[a.points];for(let i=1;i<p;i++)rays.push(rays[i-1].map(z=>f(z,c)));return {...a,rays};}
return {centers,accumulation,route,routeSample,cycleAt,periodic,orbit,iterate,word,pair,ray,attachment,returnData,mismatch,internal,internalCycle,f,abs,sub};
});
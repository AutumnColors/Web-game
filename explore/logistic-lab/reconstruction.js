/* Real period-doubling reconstruction. Cycle indices preserve time parity. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LogisticReconstruction=api;})(typeof globalThis!=='undefined'?globalThis:this,function core(){
 const periods=[4,8,16,32,64,128],R=[2,3.23606797749979,3.49856169932770,3.55464086276882,3.56666737985627,3.56924353163711,3.56979529374994,3.56991346542235],B=[0,3,3.44948974278318,3.54409035955,3.5644072661,3.56875941954,3.5696916098,3.569891259],limit=3.56994567187094;
 const f=(x,r)=>r*x*(1-x),orbit=(r,n,x=.5)=>Array.from({length:n},()=>{const a=x;x=f(x,r);return a});
 const steps=[
 ['Original skeleton','Stable cycles only. The chaotic continuation is excluded.'],
 ['Accumulation coordinate','Logarithmic distance to the Feigenbaum limit reveals successive doublings.'],
 ['Finite endpoint','The selected superstable cycle supplies the joining boundary.'],
 ['Binary parity','Even and odd time indices identify complementary families.'],
 ['Spatial reflection','Reflect the whole parameter tree about the finite endpoint.'],
 ['Complementary cut','Keep even ancestry on the left, odd ancestry on the right.'],
 ['Nonlinear normalization','Apply the fixed endpoint map to the left. All paired endpoints meet.'],
 ['Connected device','The fixed fold preserves different interiors; the return advances to the next pair.']
 ];
 function solve(r,n,x){for(let k=0;k<45;k++){let z=x,m=1;for(let j=0;j<n;j++){m*=r*(1-2*z);z=f(z,r)}const e=z-x;if(Math.abs(e)<3e-15)return x;const dx=e/(m-1);if(!Number.isFinite(dx)||Math.abs(dx)>.08)break;x-=dx;}return x;}
 function build(N,samples=72){
  if(!periods.includes(N))throw Error('Unsupported period');
  const d=Math.log2(N),star=R[d],stages=[];
  for(let k=1;k<=d;k++){
   const n=2**k,a=B[k],b=k===d?star:B[k+1],center=R[k],rows=[];let x=.5;
   const lower=[];for(let j=0;j<=samples;j++){const r=center-(center-a)*j/samples;x=solve(r,n,x);lower.push({r,v:orbit(r,n,x)});}
   rows.push(...lower.reverse());x=.5;
   if(b>center)for(let j=1;j<=samples;j++){const r=center+(b-center)*j/samples;x=solve(r,n,x);rows.push({r,v:orbit(r,n,x)});}
   // At a birth, both children coincide with their parent. Use the prior
   // stable cycle exactly at the shared parameter, avoiding Newton's singularity.
   if(k===1)rows[0].v=[2/3,2/3];
   else {const prev=stages.at(-1).rows.at(-1).v;rows[0].v=Array.from({length:n},(_,j)=>prev[j%(n/2)]);}
   if(k===d)rows.at(-1).v=orbit(star,n);
   stages.push({n,rows});
  }
  const terminal=orbit(star,N),A=terminal.filter((_,j)=>!(j%2)),C=terminal.filter((_,j)=>j%2);
  const pairs=A.map((a,j)=>({a,b:C[j],next:A[(j+1)%A.length],j}));
  return {N,d,star,limit,stages,A,B:C,pairs};
 }
 function position(r,star,log){return log?Math.log((limit-3)/(limit-r))/Math.log((limit-3)/(limit-star)):(r-3)/(star-3)}
 function normalize(x,r,star,mode){return mode==='fixed'?f(x,star):mode==='dynamic'?f(x,r):x;}
 function probe(d,rule='upper',side=0,mode='fixed'){
  let j=0;const route=[];
  for(let k=1;k<=d.d;k++){
   const n=2**k,v=orbit(R[k],n),a=j,b=j+n/2;
   // first generation has exactly one representative per family.
   if(k===1){j=side;route.push(j);continue;}
   const val=i=>side===0?normalize(v[i],R[k],d.star,mode):v[i];
   const upper=rule==='upper'||(rule==='alternate'&&k%2===0);
   j=(upper?val(b)>val(a):val(b)<val(a))?b:a;route.push(j);
  }
  const target=(j+1)%d.N;return {route,entry:j,exit:target};
 }
 return {periods,R,B,limit,steps,f,orbit,build,position,normalize,probe};
});

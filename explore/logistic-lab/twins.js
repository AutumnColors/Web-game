/* Two families of critical slides. Slide m is x = f_r^m(1/2).
 * Family = parity of m: even slides descend from the left top pipe,
 * odd slides from the right one. Knot K_k is the band-merging parameter
 * M_k, where every slide m >= 2^(k+1)+1 lands exactly on an unstable
 * 2^k-cycle (a Misiurewicz point). Only K0 holds both families at once. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LogisticTwins=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const f=(x,r)=>r*x*(1-x);
 function build(R,D,S,N,end=3.99,samples=4096){
  const base=S.build(R,D,N,end,samples),gr=base.start-D.limit,tOf=r=>Math.log((r-D.limit)/gr)/base.span;
  const knots=[];
  for(let k=0;k<D.M.length;k++){
   const r=D.M[k],p=2**k,land=p*2+1;
   if(r<=base.start||land>N)continue;
   let x=.5;const xs=[];for(let s=1;s<=land+p;s++){x=f(x,r);xs.push(x)}
   const points=Array.from({length:p},(_,q)=>({x:xs[land-1+q],slides:[]}));
   for(let s=land;s<=N;s++)points[(s-land)%p].slides.push(s);
   points.sort((a,b)=>a.x-b.x);
   knots.push({k,r,t:tOf(r),p,land,points,mixed:points.some(q=>q.slides.some(s=>s%2)&&q.slides.some(s=>s%2===0))});
  }
  const ticks=[...new Set([...base.ts,...knots.map(q=>q.t)])].sort((a,b)=>a-b);
  const n=ticks.length,ts=new Float64Array(n),rs=new Float64Array(n),curves=Array.from({length:N+1},()=>new Float64Array(n));
  for(let i=0;i<n;i++){
   const t=ticks[i],kn=knots.find(q=>q.t===t),r=kn?kn.r:i===0?base.start:i===n-1?base.end:base.rAt(t);
   ts[i]=t;rs[i]=r;let x=.5;
   for(let j=0;j<=N;j++){x=f(x,r);curves[j][i]=x}
   // At a knot the exact orbit is periodic from slide `land`; double precision
   // drifts away from the unstable cycle, so continue it exactly instead.
   if(kn)for(let j=kn.land;j<=N;j++)curves[j][i]=curves[kn.land-1+((j+1-kn.land)%kn.p)][i];
  }
  let contact=null;
  for(let i=0;i<n;i++){const g=gap(curves,N,i,0);if(g.overlap>0){contact={i,r:rs[i],t:ts[i]};break}}
  return {...base,ts,rs,curves,knots,contact,tOf,...join(base)};
 }
 /* Seam join. The pipe ends (superstable cycle) and slide starts (band region)
  * differ by D_j. Split D into Haar parts by level: part k separates the two
  * children of each level-k birth. Part k is ramped in along stage k only and
  * kept below it, so every birth stays exact and every pipe end lands on its
  * slide. The slides themselves are never moved. */
 function join(base){
  const N=base.N,d=Math.log2(N),Dl=base.seam.map(s=>s.purple-s.green);
  const mean=(k,c)=>{let s=0,n=0;for(let j=c;j<N;j+=2**k){s+=Dl[j];n++}return s/n};
  const part=[[mean(0,0)]];for(let k=1;k<=d;k++){const row=[];for(let c=0;c<2**k;c++)row.push(mean(k,c)-mean(k-1,c%2**(k-1)));part.push(row)}
  const joined=base.stages.map((st,s)=>{const k=s+1;return {...st,paths:st.paths.map((p,j)=>{
   let fixed=0;for(let i=0;i<k;i++)fixed+=i===0&&k===1?0:part[i][j%2**i];
   const ramp=part[k][j]+(k===1?part[0][0]:0),t0=p[0].t,t1=p.at(-1).t;
   return p.map(q=>({t:q.t,x:q.x+fixed+ramp*(t1>t0?(q.t-t0)/(t1-t0):1)}));})}});
  const levels=part.slice(1).map((row,i)=>({k:i+1,rms:Math.sqrt(row.reduce((a,v)=>a+v*v,0)/row.length),max:Math.max(...row.map(Math.abs))}));
  return {joined,seamParts:{shift:part[0][0],levels,maxGap:Math.max(...Dl.map(Math.abs))}};
 }
 // Largest seam gap at every depth: it shrinks by Feigenbaum's alpha per level.
 function alphaCheck(R,D){
  const out=[];for(const N of R.periods){const d=Math.log2(N),g=R.orbit(R.R[d],N),r=D.anchor(N).mid;let gap=0;
   for(let j=0;j<N;j++){let x=.5;for(let s=0,m=j||N;s<m;s++)x=f(x,r);gap=Math.max(gap,Math.abs(x-g[j]))}
   out.push({N,gap,ratio:out.length?out.at(-1).gap/gap:null})}
  return out;
 }
 // Separation between families at row i: gap>0 means apart, overlap>0 means mixed.
 function gap(curves,N,i,shift){
  let maxE=-1,minE=2,maxO=-1,minO=2;
  for(let s=1;s<=N;s++){const x=curves[s-1+shift][i];if(s%2===0){maxE=Math.max(maxE,x);minE=Math.min(minE,x)}else{maxO=Math.max(maxO,x);minO=Math.min(minO,x)}}
  const left=maxE<minO,g=left?minO-maxE:maxO<minE?minE-maxO:0;
  return {gap:g,overlap:g>0?0:Math.min(maxE,maxO)-Math.max(minE,minO),evenLeft:left};
 }
 function ancestry(m,N){const j=m===N?0:m%N,out=[];for(let n=2;n<=N;n*=2)out.push(j%n);return out}
 return {f,build,gap,ancestry,alphaCheck};
});

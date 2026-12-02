/* Two-sided logistic accumulation: independent periodic and band cascades. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LogisticDirections=api;})(typeof globalThis!=='undefined'?globalThis:this,function directions(){
 // Band-merging landmarks (Baishya, Period Doubling Route in the Periodic and the Chaotic Region of the Logistic Map, Table 2).
 const M=[3.678573510428322,3.592572184106978,3.574804938759208,3.570985940341614,3.570168472496375,3.569993388559133,3.569955891325219,3.569947860564655];
 const limit=3.569945671870944,delta=4.66920160910299, f=(x,r)=>r*x*(1-x);
 const anchor=N=>{const k=Math.log2(N);if(!Number.isInteger(k)||k<1||k>7)throw Error('Unsupported depth');return {lower:M[k],upper:M[k-1],mid:(M[k]+M[k-1])/2}};
 function count(r){for(let k=1;k<=7;k++)if(r>=M[k]&&r<=M[k-1])return 2**k;return null}
 function bands(r,N){
  if(!Number.isInteger(Math.log2(N))||N<2||N>128)throw Error('Invalid band count');
  let x=.5;const v=[];for(let i=0;i<2*N;i++){x=f(x,r);v.push(x)}
  return Array.from({length:N},(_,j)=>({phase:(j+1)%N,lo:Math.min(v[j],v[j+N]),hi:Math.max(v[j],v[j+N])})).sort((a,b)=>a.phase-b.phase);
 }
 function image(b,r){const a=[f(b.lo,r),f(b.hi,r)];if(b.lo<=.5&&b.hi>=.5)a.push(r/4);return {lo:Math.min(...a),hi:Math.max(...a)}}
 function audit(bs,r){
  const sorted=[...bs].sort((a,b)=>a.lo-b.lo);let residual=0,overlap=0;
  for(let j=0;j<bs.length;j++){const a=image(bs[j],r),b=bs[(j+1)%bs.length];residual=Math.max(residual,Math.abs(a.lo-b.lo),Math.abs(a.hi-b.hi))}
  for(let j=1;j<sorted.length;j++)overlap=Math.max(overlap,sorted[j-1].hi-sorted[j].lo);
  return {residual,overlap,totalWidth:bs.reduce((s,b)=>s+b.hi-b.lo,0),valid:residual<1e-10&&overlap<1e-10};
 }
 function sample(r,N,cycles=256){
  let x=.5;const burn=Math.max(4096,128*N);for(let j=0;j<burn;j++)x=f(x,r);
  const values=new Float64Array(Math.max(4096,cycles*N));let sum=0;
  for(let j=0;j<values.length;j++){x=f(x,r);values[j]=x;sum+=Math.log(Math.abs(r*(1-2*x)))}
  return {values,lambda:sum/values.length};
 }
 function compare(real,N,mode='generation'){
  const left=real.build(N),a=anchor(N),r=mode==='distance'?2*limit-left.star:a.mid,n=count(r),bs=n?bands(r,n):[],check=n?audit(bs,r):null,orbit=sample(r,n||N);
  return {left,r,N:n,bands:bs,audit:check,orbit,mode,gapLeft:limit-left.star,gapRight:r-limit};
 }
 // Logarithmic distance is the SAME map on both sides, with a finite missing
 // central interval, rather than artificially bringing endpoints together.
 function criticalSlice(N=2048){let x=.5;return Array.from({length:N},()=>{const v=x;x=f(x,limit);return v})}
 function distanceCoordinate(r,min,max){const gap=Math.abs(r-limit);return Math.sign(r-limit)*Math.log(gap/min)/Math.log(max/min)}
 // Display-only reanchoring: each sampled endpoint is placed at zero.
 // The logarithmic slope is shared; unequal endpoints are NOT the same r.
 function joinedCoordinate(r,gapLeft,gapRight,maxLeft=limit-3,maxRight=M[0]-limit){
  const sign=Math.sign(r-limit),gap=Math.abs(r-limit),anchor=sign<0?gapLeft:gapRight;
  const span=Math.max(Math.log(maxLeft/gapLeft),Math.log(maxRight/gapRight));
  if(!sign||!(gap>0&&anchor>0&&span>0))return NaN;
  return sign*Math.log(gap/anchor)/span;
 }
 return {M,limit,delta,f,anchor,count,bands,image,audit,sample,compare,criticalSlice,distanceCoordinate,joinedCoordinate};
});

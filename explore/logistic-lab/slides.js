/* Experimental finite critical-image slides, not autonomous time trajectories.
 * Slide m is x=f_r^m(1/2), with r increasing. Phase zero uses m=N.
 * The display seam connects different finite parameters; no density is inferred. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LogisticSlides=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const f=(x,r)=>r*x*(1-x);
 function critical(r,m){let x=.5;for(let j=0;j<m;j++)x=f(x,r);return x}
 function phaseToSlide(j,N){return j===0?N:j}
 // h is a fixed parameter coordinate: one unit = one factor delta in gap.
 // Both distances are measured only on the purple curve, not the seam.
 function measure(ts,xs,heightScale){
  const a=new Float64Array(xs.length),l=new Float64Array(xs.length);
  for(let i=1;i<xs.length;i++){
   const dx=xs[i]-xs[i-1],dh=(ts[i]-ts[i-1])*heightScale;
   a[i]=a[i-1]+Math.abs(dx);l[i]=l[i-1]+Math.hypot(dx,dh);
  }
  let coarseA=0,coarseL=0,j=0;
  for(let i=2;j<xs.length-1;i+=2){const k=Math.min(i,xs.length-1),dx=xs[k]-xs[j],dh=(ts[k]-ts[j])*heightScale;coarseA+=Math.abs(dx);coarseL+=Math.hypot(dx,dh);j=k}
  const A=a.at(-1),L=l.at(-1);
  return {A,L,a,l,coarseA,coarseL,relativeA:(A-coarseA)/Math.max(A,1e-15),relativeL:(L-coarseL)/Math.max(L,1e-15)};
 }
 function accumulation(m,slide,t){
  const q=m.metrics[slide-1],ts=m.ts;
  if(t<=ts[0])return {A:0,L:0};if(t>=ts.at(-1))return {A:q.A,L:q.L};
  let a=0,b=ts.length-1;while(b-a>1){const i=(a+b)>>1;if(ts[i]<=t)a=i;else b=i}
  const f=(t-ts[a])/(ts[b]-ts[a]);return {A:q.a[a]+f*(q.a[b]-q.a[a]),L:q.l[a]+f*(q.l[b]-q.l[a])};
 }
 function build(R,D,N,end=4,samples=4096){
  if(!R.periods.includes(N)||!Number.isInteger(samples)||samples<128||!Number.isFinite(end)||end>4||end<=D.anchor(N).mid)throw Error('Invalid slide configuration');
  const left=R.build(N),start=D.anchor(N).mid,gl=D.limit-left.star,gr=start-D.limit;
  const span=Math.max(Math.log((D.limit-3)/gl),Math.log((end-D.limit)/gr));
  const t=r=>r< D.limit?-Math.log((D.limit-r)/gl)/span:Math.log((r-D.limit)/gr)/span;
  const rightEnd=t(end),leftStart=t(3),rAt=u=>D.limit+gr*Math.exp(u*span);
  const stages=left.stages.map(s=>{
   const paths=Array.from({length:s.n},(_,j)=>s.rows.map(q=>({t:t(q.r),x:q.v[j]})));
   const weights=paths.map(p=>{let len=0;for(let i=1;i<p.length;i++)len+=Math.hypot(p[i].x-p[i-1].x,(p[i].t-p[i-1].t)*span/Math.log(D.delta));return 1/Math.max(len,1e-12)});
   return {n:s.n,paths,weights};
  });
  const terminal=stages.at(-1).paths.map(p=>p.at(-1).x);
  const ts=new Float64Array(samples+1),rs=new Float64Array(samples+1),curves=Array.from({length:N},()=>new Float64Array(samples+1));
  // Hybrid parameter lattice: log samples resolve accumulation; linear samples
  // resolve the broad chaotic region, where high iterates vary very rapidly.
  const grid=new Set([0,rightEnd]);
  for(let i=1;i<samples/2;i++){const u=i/(samples/2);grid.add(rightEnd*u);grid.add(t(start+(end-start)*u))}
  const ticks=[...grid].sort((a,b)=>a-b);
  for(let i=0;i<ticks.length;i++){const u=ticks[i],r=i===0?start:i===ticks.length-1?end:rAt(u);ts[i]=u;rs[i]=r;let x=.5;for(let j=0;j<N;j++){x=f(x,r);curves[j][i]=x}}
  const seam=terminal.map((x,j)=>({phase:j,slide:phaseToSlide(j,N),green:x,purple:curves[phaseToSlide(j,N)-1][0],gap:Math.abs(x-curves[phaseToSlide(j,N)-1][0])}));
  const sampledT=ts.subarray(0,ticks.length),sampledCurves=curves.map(c=>c.subarray(0,ticks.length));
  const heightScale=span/Math.log(D.delta),metrics=sampledCurves.map(c=>measure(sampledT,c,heightScale));
  return {N,left,start,end,span,stages,terminal,seam,ts:sampledT,rs:rs.subarray(0,ticks.length),curves:sampledCurves,leftStart,rightEnd,rAt,heightScale,metrics};
 }
 function launch(m,rng=Math.random,rule='geometry'){
  let j=0;const green=[];
  for(const s of m.stages){const a=j,b=j+s.n/2,p=rule==='equal'?.5:s.weights[a]/(s.weights[a]+s.weights[b]);j=rng()<p?a:b;green.push(...s.paths[j])}
  const slide=phaseToSlide(j,m.N);
  return {phase:j,slide,green,exit:critical(m.end,slide),A:m.metrics[slide-1].A,L:m.metrics[slide-1].L};
 }
 function position(m,p,u){
  u=Math.max(0,Math.min(1,u));
  if(u<.46){const z=u/.46*(p.green.length-1),i=Math.min(p.green.length-2,Math.floor(z)),a=p.green[i],b=p.green[i+1],q=z-i;return {t:a.t+(b.t-a.t)*q,x:a.x+(b.x-a.x)*q}}
  if(u<.50){const a=m.seam[p.phase],q=(u-.46)/.04;return {t:0,x:a.green+(a.purple-a.green)*q}}
  const t=m.rightEnd*(u-.5)*2,r=u===1?m.end:m.rAt(t);
  return {t,x:critical(r,p.slide)};
 }
 return {f,critical,phaseToSlide,build,launch,position,measure,accumulation};
});

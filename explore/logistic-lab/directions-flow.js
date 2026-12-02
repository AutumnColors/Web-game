/* Stochastic transport on the measured cascade; not autonomous logistic time evolution. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LogisticPipeFlow=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function build(data,columns,D){
  if(!data.audit?.valid||!data.N)throw Error('No audited seam bands');
  const span=Math.max(Math.log((D.limit-3)/data.gapLeft),Math.log((D.M[0]-D.limit)/data.gapRight));
  const t=r=>D.joinedCoordinate(r,data.gapLeft,data.gapRight);
  const stages=data.left.stages.map(s=>{
   const paths=Array.from({length:s.n},(_,j)=>s.rows.map(q=>({t:t(q.r),x:q.v[j]})));
   // Equal pipe aperture assumed. Conductance = inverse length in fixed
   // (state x, log parameter / log delta) coordinates, not screen pixels.
   const weights=paths.map(p=>{let len=0;for(let i=1;i<p.length;i++)len+=Math.hypot(p[i].x-p[i-1].x,(p[i].t-p[i-1].t)*span/Math.log(D.delta));return 1/Math.max(len,1e-12)});
   return {n:s.n,paths,weights};
  });
  function column(c){
   const lists=Array.from({length:c.n},()=>[]);
   // D.sample burns a multiple of n and first recorded iterate is phase 1.
   for(let i=0;i<c.values.length;i++)lists[(i+1)%c.n].push(c.values[i]);
   for(const q of lists)q.sort((a,b)=>a-b);
   return {r:c.r,t:t(c.r),n:c.n,bs:c.bs,lists};
  }
  const seam=column({r:data.r,n:data.N,bs:data.bands,values:data.orbit.values});
  const right=[seam,...columns.filter(c=>c.r>data.r+1e-14&&c.bs.length===c.n&&data.N%c.n===0).sort((a,b)=>a.r-b.r).map(column)];
  const terminal=stages.at(-1).paths.map(p=>p.at(-1).x);
  const offsets=terminal.map((x,j)=>{const b=seam.bs[j%seam.n];return Math.max(b.lo-x,x-b.hi,0)});
  return {stages,right,terminal,offsets,span,N:data.left.N,bandCount:data.N};
 }
 function quantile(values,q,b){
  if(!values.length)return (b.lo+b.hi)/2;
  const i=clamp(Math.floor(q*values.length),0,values.length-1);
  return clamp(values[i],b.lo,b.hi);
 }
 function launch(model,rng=Math.random,rule='geometry'){
  let j=0;const points=[],choices=[];
  for(const s of model.stages){
   const a=j,b=j+s.n/2,p=rule==='equal'?.5:s.weights[a]/(s.weights[a]+s.weights[b]);
   j=rng()<p?a:b;choices.push({phase:j,p});
   points.push(...s.paths[j]);
  }
  const greenPhase=j,q=rng();
  // Phase ancestry survives mergers: j mod n. A single empirical quantile
  // is transported across parameter slices; the seam jump is explicit.
  for(const c of model.right){
   const phase=j%c.n,b=c.bs[phase];
   points.push({t:c.t,x:quantile(c.lists[phase],q,b),phase,n:c.n,purple:true});
  }
  return {points,greenPhase,bandPhase:j%model.bandCount,choices,q,exit:points.at(-1).x};
 }
 function at(p,u){
  // Piecewise linear animation in sample-index time, preserving seam jump.
  const i=clamp(u,0,1)*(p.length-1),j=Math.min(p.length-2,Math.floor(i)),a=p[j],b=p[j+1],f=i-j;
  return {t:a.t+(b.t-a.t)*f,x:a.x+(b.x-a.x)*f};
 }
 // Shared camera bounds include every calculated band and sample, not a
 // hardcoded x interval. Padding is display-only and never changes transport.
 function extent(data,columns){
  let lo=Infinity,hi=-Infinity;
  const take=x=>{if(Number.isFinite(x)){lo=Math.min(lo,x);hi=Math.max(hi,x)}};
  for(const stage of data.left.stages)for(const row of stage.rows)for(const x of row.v)take(x);
  for(const c of [...columns,{bs:data.bands,values:data.orbit.values}]){
   for(const b of c.bs){take(b.lo);take(b.hi)}
   for(const x of c.values)take(x);
  }
  if(!Number.isFinite(lo)||!Number.isFinite(hi))throw Error('No finite geometry');
  const pad=Math.max(.005,(hi-lo)*.035);
  return {lo:lo-pad,hi:hi+pad,dataLo:lo,dataHi:hi};
 }
 return {build,launch,at,quantile,extent};
});

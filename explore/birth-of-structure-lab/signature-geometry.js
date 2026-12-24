// Local finite-escape contours for the quadratic Julia map w -> w² + c.
// The boundary of { |P_c^m(w)| <= R } converges to the Julia boundary
// for R >= 2 and c in [-2, 0]. This is a numerical trace, not an exact J.
(function(root, factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SignatureGeometry=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 function iterate(c,p,n){
  let [x,y]=p;
  for(let j=0;j<n;j++){
   const next=x*x-y*y+c;y=2*x*y;x=next;
  }
  return [x,y];
 }
 function bounded(c,x,y,n,R2){
  for(let j=0;j<=n;j++){
   if(x*x+y*y>R2)return false;
   const next=x*x-y*y+c;y=2*x*y;x=next;
  }
  return true;
 }
 function trace({c,half,depth,returns,resolution=112,radius=2}){
  if(!Number.isFinite(c)||c< -2||c>0||!(half>0)||!Number.isInteger(returns)||returns<1||!Number.isInteger(depth)||depth<=returns||!Number.isInteger(resolution)||resolution<2||!Number.isFinite(radius)||radius<2)
   throw new RangeError('Invalid quadratic contour parameters');
  const size=resolution+1,step=2*half/resolution,R2=radius*radius;
  const coords=Array.from({length:size},(_,i)=>-half+i*step);
  const inside=new Uint8Array(size*size);
  const test=(x,y)=>bounded(c,x,y,depth,R2);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++)
   inside[j*size+i]=test(coords[i],coords[j]);
  const source=[],image=[],edges=new Map(),mapped=new Map();
  function point(id){return [coords[id%size],coords[Math.floor(id/size)]]}
  function crossing(a,b){
   const key=Math.min(a,b)*inside.length+Math.max(a,b);
   if(edges.has(key))return edges.get(key);
   let good=point(inside[a]?a:b),bad=point(inside[a]?b:a);
   // Keep the non-escaping side. The mapped sample is therefore also
   // non-escaping for the remaining depth, up to floating-point error.
   for(let k=0;k<20;k++){
    const m=[(good[0]+bad[0])/2,(good[1]+bad[1])/2];
    if(test(...m))good=m;else bad=m;
   }
   edges.set(key,good);return good;
  }
  function map(p){
   if(!mapped.has(p))mapped.set(p,iterate(c,p,returns));
   return mapped.get(p);
  }
  function add(a,b){source.push([a,b]);image.push([map(a),map(b)])}
  for(let j=0;j<resolution;j++)for(let i=0;i<resolution;i++){
   const a=j*size+i,ids=[a,a+1,a+1+size,a+size],hits=[];
   for(let k=0;k<4;k++){
    const u=ids[k],v=ids[(k+1)%4];
    if(inside[u]!==inside[v])hits.push(crossing(u,v));
   }
   if(hits.length===2)add(hits[0],hits[1]);
   else if(hits.length===4){
    // Resolve the ambiguous checkerboard using the cell center.
    const center=test(coords[i]+step/2,coords[j]+step/2);
    if(center===Boolean(inside[a])){
     add(hits[0],hits[1]);add(hits[2],hits[3]);
    }else{
     add(hits[0],hits[3]);add(hits[1],hits[2]);
    }
   }
  }
  return {source,image,depth,returns,radius};
 }
 return {trace,iterate,bounded};
});

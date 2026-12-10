'use strict';
importScripts('../../shared/universality/return-field.js','family-kernels.js','euler-geometry-math.js');
self.onmessage=({data:q})=>{
 for(const view of q.views){
  const N=view==='overview'?260:220,values=EulerGeometryMath.grid(q.family,q.row,q.center,q.radius,view,q.mode,N,q.time);
  self.postMessage({job:q.job,view,N,values},[values.buffer]);
 }
};

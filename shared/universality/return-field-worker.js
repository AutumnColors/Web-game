/* Return-field worker: computes one requested frame row by row. The page cancels a frame by terminating
   this worker; nothing here animates or rescales. Values are log10 |derivative| with explicit flags. */
'use strict';
importScripts('return-field.js'+self.location.search);
const U=self.UniversalityReturnField;
self.onmessage=e=>{
  const {job,grid,fields}=e.data,{w,h,x0,y0,dx}=grid;
  for(const f of fields){
    let pm=null;
    if(f.kind!=='native') pm={a:new Float64Array(f.model.a),d:f.model.d,T:f.model.T};
    const chunk=Math.max(1,Math.floor(6000/w));
    for(let j0=0;j0<h;j0+=chunk){
      const rows=Math.min(chunk,h-j0),values=new Float32Array(rows*w),flags=new Uint8Array(rows*w);
      for(let j=0;j<rows;j++){
        const y=y0-(j0+j+.5)*dx;
        for(let i=0;i<w;i++){
          const u={re:x0+(i+.5)*dx,im:y};
          const r=f.kind==='native'?U.sampleNative(f.c,f.d,f.N,f.Z,u,f.escape):f.kind==='model'?U.sampleModel(pm,f.N,f.S,u,f.guard):U.sampleReference(pm,u,f.guard);
          values[j*w+i]=r.v;flags[j*w+i]=r.flag;
        }
      }
      self.postMessage({job,key:f.key,j0,rows,values,flags},[values.buffer,flags.buffer]);
    }
  }
  self.postMessage({job,done:true});
};

/* One worker for the Attachment Finder. A new request replaces the one still running; its late replies are dropped by id. */
window.AttachmentClient=(()=>{
'use strict';
const PROTOCOL=2,url=new URL('../../shared/universality/attachment-worker.js?v=fibonacci-start-2',document.currentScript.src);
let worker=null,job=null,serial=0;
function cancel(){
 if(!job)return;
 const old=job;job=null;worker?.terminate();worker=null;   // the engine is synchronous inside the worker, so stopping it is the cancellation
 old.resolve({status:'cancelled',reason:'Cancelled'});
}
function run(op,input,{options={},onProgress}={}){
 cancel();
 const id=++serial;
 return new Promise(resolve=>{
  job={id,resolve,onProgress};
  const fail=(reason='The calculation could not run in this browser.')=>{if(job?.id!==id)return;job=null;worker?.terminate();worker=null;resolve({status:'unresolved',reason});};
  function launch(retry=false){
   try{
    if(retry){worker?.terminate();worker=null;}
    const src=new URL(url);if(retry)src.searchParams.set('fresh',String(Date.now()));
    worker??=new Worker(src);const active=worker;
    active.onerror=()=>{if(worker===active)fail();};
    active.onmessage=({data})=>{
     if(worker!==active||!job||data.id!==job.id)return;
     // A browser may retain an old worker during a rolling deployment.
     // Retry once using a fresh URL instead of exposing an undefined OPS entry.
     if(data.protocol!==PROTOCOL){
      if(!retry)launch(true);
      else fail('The viewer and calculation worker are different versions. Reload the page and try again.');
      return;
     }
     if(data.progress)job.onProgress?.(data.progress);
     else{const done=job;job=null;done.resolve(data.result);}
    };
    active.postMessage({id,op,input,options,protocol:PROTOCOL});
   }catch(e){fail();}
  }
  launch();
 });
}
return {run,cancel,busy:()=>!!job};
})();

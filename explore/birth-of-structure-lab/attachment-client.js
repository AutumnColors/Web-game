/* One worker for the Attachment Finder. A new request replaces the one still running; its late replies are dropped by id. */
window.AttachmentClient=(()=>{
'use strict';
const url=new URL('../../shared/universality/attachment-worker.js?v=fibonacci-1',document.currentScript.src);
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
  const fail=()=>{if(job?.id!==id)return;job=null;worker?.terminate();worker=null;resolve({status:'unresolved',reason:'The calculation could not run in this browser.'});};
  try{
   worker??=new Worker(url);
   worker.onerror=fail;
   worker.onmessage=({data})=>{
    if(!job||data.id!==job.id)return;
    if(data.progress)job.onProgress?.(data.progress);
    else{const done=job;job=null;done.resolve(data.result);}
   };
   worker.postMessage({id,op,input,options});
  }catch(e){fail();}
 });
}
return {run,cancel,busy:()=>!!job};
})();

/* Attachment Finder off the main thread. Requests {id, op, input, options}; replies {id, progress} and {id, result}. */
'use strict';
importScripts('return-field.js?v=paths-1','attachment-finder.js?v=fibonacci-1');
const OPS={
  component(input,o){try{const k=AttachmentFinder.resolveParentComponent(input,o);return {status:'verified',degree:k.degree,period:k.period,center:k.center,radius:k.radius};}catch(e){return {status:e.status||'unresolved',reason:e.message};}},
  fibonacci:(input,o)=>AttachmentFinder.discoverFibonacci(input,o),
  cascade:(input,o)=>AttachmentFinder.discoverCascade(input,o),
  attachments:(input,o)=>AttachmentFinder.findAttachments(input,o)
};
self.onmessage=({data:{id,op,input,options}})=>{
  let result;
  try{result=OPS[op](input,{...options,onProgress:progress=>self.postMessage({id,progress})});}
  catch(e){result={status:'unresolved',reason:'Calculation failed: '+e.message};}
  self.postMessage({id,result});
};

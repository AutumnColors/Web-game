/* Attachment Finder off the main thread. Requests {id, op, input, options}; replies {id, protocol, progress} and {id, protocol, result}. */
'use strict';
const mathURL=new URL('attachment-finder.js?v=satellite-1',self.location.href),fresh=new URL(self.location.href).searchParams.get('fresh');
if(fresh)mathURL.searchParams.set('fresh',fresh);
importScripts('return-field.js?v=paths-1',mathURL.href,'chaotic-bands.js?v=1','attachment-multiplier.js?v=1');
const PROTOCOL=4,OPS={
  'multiplier-component':(input,o)=>MultiplierPath.resolve(input,o),
  'multiplier-doubling':(input,o)=>MultiplierPath.discover(input,o),
  component(input,o){try{const k=AttachmentFinder.resolveParentComponent(input,o);return {status:'verified',degree:k.degree,period:k.period,center:k.center,radius:k.radius};}catch(e){return {status:e.status||'unresolved',reason:e.message};}},
  satellites:(input,o)=>AttachmentFinder.discoverSatellites(input,o),
  chaotic:(input,o)=>ChaoticBands.discover(input,o),
  golden:(input,o)=>AttachmentFinder.discoverGolden(input,o),
  fibonacci:(input,o)=>AttachmentFinder.discoverFibonacci(input,o),
  cascade:(input,o)=>AttachmentFinder.discoverCascade(input,o),
  attachments:(input,o)=>AttachmentFinder.findAttachments(input,o)
};
self.onmessage=({data:{id,op,input,options}})=>{
  if(AttachmentFinder.workerProtocol!==PROTOCOL){self.postMessage({id,protocol:0,result:{status:'unresolved',reason:'The calculation engine is from another version.'}});return;}
  let result;
  try{
    if(!Object.hasOwn(OPS,op))result={status:'unresolved',reason:'This calculation is not supported by the current worker.'};
    else result=OPS[op](input,{...options,onProgress:progress=>self.postMessage({id,progress,protocol:PROTOCOL})});
  }
  catch(e){result={status:'unresolved',reason:'Calculation failed: '+e.message};}
  self.postMessage({id,result,protocol:PROTOCOL});
};

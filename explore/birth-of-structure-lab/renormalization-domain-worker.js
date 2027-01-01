'use strict';
importScripts('renormalization-domain.js?v=1');
onmessage=({data})=>{try{const domain=DomainRenormalization.next(data.c,data.parent);postMessage({id:data.id,domain},[domain.mask.buffer]);}catch(e){postMessage({id:data.id,error:String(e.message||e)});}};

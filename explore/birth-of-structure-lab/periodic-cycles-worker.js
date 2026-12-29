'use strict';
importScripts('../../shared/universality/return-field.js?v=paths-1','../../shared/universality/attachment-finder.js?v=satellite-1','periodic-cycles-math.js?v=1');
self.onmessage=({data})=>{
 try{self.postMessage({key:data.key,rows:PeriodicCyclesMath.search(data)});}
 catch(e){self.postMessage({key:data.key,error:String(e.message||e)});}
};

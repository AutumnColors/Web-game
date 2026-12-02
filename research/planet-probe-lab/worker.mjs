import {catalog} from './catalog.mjs';
import {run,noise} from './engine.mjs';
const c=catalog();
self.onmessage=({data})=>{try{
 const p=c.planets.find(x=>x.id===data.planet), g=c.probes.find(x=>x.id===data.probe);
 if(!p||!g)throw Error('Unknown catalog ID');
 if(data.control&&(p.id!=='m11-witt'||g.id!=='m11-natural'))throw Error('Seeded controls currently support M11 planet / M11 probe only.');
 const control=data.control?noise(p,data.seed):null;
 self.postMessage({version:1,recipe:data,planet:p,probe:g,result:run(p,g),control:control?{planet:control,result:run(control,g)}:null});
}catch(e){self.postMessage({error:e.message})}};

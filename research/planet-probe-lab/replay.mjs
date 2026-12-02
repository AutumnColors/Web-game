import {catalog} from './catalog.mjs';
import {run,noise,orbit} from './engine.mjs';
const {planets,probes}=catalog();
const results=planets.flatMap(p=>probes.map(g=>run(p,g)));
const control=run(noise(planets[0],20261202),probes[0]);
const orders=probes.map(p=>orbit(Array.from({length:12},(_,i)=>i),p.generators,(v,g)=>v.map(i=>g[i]),v=>v.join(",")).length);
if(orders.join(",")!=="7920,95040"||results.map(r=>r.stabilizer).join(",")!=="7920,7920,7920,95040"||results[1].orthogonalCopies!==11||control.stabilizer!==1)throw Error("calibration failed");
console.log(JSON.stringify({version:1,orders,results,control},null,2));

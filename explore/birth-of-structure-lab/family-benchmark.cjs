'use strict';
/* Single-thread kernel throughput of the kernel families at their default view, layer and iteration budget.
   The Lab divides this work among its workers (2–8) and renders 1/64 and 1/9 previews first.
   Usage: node explore/birth-of-structure-lab/family-benchmark.cjs [width height] */
const FK=require('./family-kernels.js'), os=require('os');
const W=+process.argv[2]||390, H=+process.argv[3]||844;
console.log('CPU',os.cpus()[0]?.model,'×',os.cpus().length,'· node',process.version,'·',W+'×'+H,'pixels, one thread');
for(const id of Object.keys(FK.SPACES)){
  const fk=FK.defaults(), v=FK.homeView(id,fk), it=FK.iterations(id,1,1), t=process.hrtime.bigint();
  const r=FK.renderTile(id,fk,{...v,w:v.w*W/Math.min(W,H),a:0},W,H,FK.SPACES[id].defaultLayer,it);
  const ms=Number(process.hrtime.bigint()-t)/1e6, st={}; for(const k of r.L.K) st[FK.STATES[k].split(' (')[0]]=(st[FK.STATES[k].split(' (')[0]]||0)+1;
  console.log(id.padEnd(12),String(Math.round(ms)).padStart(7)+' ms',(1e3*ms/(W*H)).toFixed(2).padStart(7)+' µs/px','budget',it,JSON.stringify(Object.fromEntries(Object.entries(st).map(([k,n])=>[k,+(100*n/(W*H)).toFixed(1)]))));
}

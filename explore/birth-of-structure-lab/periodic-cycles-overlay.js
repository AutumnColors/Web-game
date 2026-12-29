/* Independent native Cartesian Julia annotation. No base-layer, camera,
 * important-points or Path Finder state is changed by the switches. */
(()=>{
'use strict';
const M=PeriodicCyclesMath,colors={attracting:'#4ade80',repelling:'#fb7185',neutral:'#fbbf24'};
let enabled=false,selected=0,worker=null,active=null;
const shown={attracting:true,repelling:true,neutral:true},cache=new Map();
const supported=c=>c.fractal==='julia'&&Number.isInteger(c.juliaPower)&&c.juliaPower>=2&&c.juliaPower<=M.MAX_DEGREE&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord&&!c.degreeMode&&!c.returnMap&&!c.renorm;
const available=c=>supported(c)&&!c.clean;
function query(c){
 const clock=pathClockFor(c),key=JSON.stringify([c.juliaPower,c.seed.re,c.seed.im,selected,clock?.p,clock?.m,clock?.rule]);
 return {key,c:{...c.seed},d:c.juliaPower,clock};
}
function result(c){
 if(!available(c))return {status:'unsupported'};
 if(!enabled)return {status:'off'};
 const q=query(c);
 if(cache.has(q.key))return cache.get(q.key);
 if(active)return {status:'pending'};
 // Reuse the marker/probe cache (including a known unresolved attractor).
 const attracting=juliaAttractingCycle(q.d,q.c.re,q.c.im);
 const requested=M.periods(q.clock,attracting?.period,selected);
 const request={...q,requested,attracting};
 active=q.key;
 function finish(res){
  cache.set(q.key,res);if(cache.size>24)cache.delete(cache.keys().next().value);
  active=null;needDraw=true;
 }
 try{
  if(!worker)worker=new Worker('periodic-cycles-worker.js?v=1');
  worker.onmessage=({data})=>{
   if(data.key!==q.key)return;
   finish(data.error?{status:'error',reason:data.error}:{status:'ready',rows:data.rows,requested,attractingPeriod:attracting?.period});
  };
  worker.onerror=()=>{worker.terminate();worker=null;finish({status:'error',reason:'Cycle worker unavailable'});};
  worker.postMessage(request);
 }catch(e){finish({status:'error',reason:'Cycle worker unavailable'});}
 return {status:'pending'};
}
function groups(c){return (result(c).rows||[]).flatMap(r=>r.cycles).filter(q=>shown[q.kind]);}
function description(r){
 if(r.status==='off')return 'Off';
 if(r.status==='unsupported')return 'Native Cartesian zᵈ+c only (integer degree 2–64); raw coordinates required.';
 if(r.status==='pending')return 'Searching current parameter…';
 if(r.status==='error')return r.reason;
 const counts=r.rows.flatMap(q=>q.cycles).reduce((a,q)=>(a[q.kind]++,a),{attracting:0,repelling:0,neutral:0});
 const missing=r.rows.filter(q=>!q.cycles.length).map(q=>'P'+q.period);
 return counts.attracting+' attracting · '+counts.repelling+' repelling · '+counts.neutral+' near-neutral'+(missing.length?' · unresolved '+missing.join(', '):'')+(r.attractingPeriod>M.MAX_PERIOD?' · P'+r.attractingPeriod+' exceeds search limit':'');
}
const format=x=>Number(x.toPrecision(5)).toString();
function updateControls(c,r=result(c)){
 for(const panel of document.querySelectorAll('[data-periodic-cycles-controls]')){
  if(panel.dataset.periodicCyclesControls==='path')panel.style.display=c.fractal==='julia'?'grid':'none';
  const toggle=panel.querySelector('input[data-toggle]');toggle.checked=enabled;toggle.disabled=!supported(c);
  const details=panel.querySelector('[data-options]');if(details)details.hidden=!enabled;
  const status=panel.querySelector('[data-status]'),text=description(r);
  if(status.textContent!==text)status.textContent=text;
  status.hidden=!enabled&&supported(c);
  const list=panel.querySelector('[data-list]');
  if(list){
   const lines=r.rows?.map(row=>'P'+row.period+': '+(row.cycles.length?row.cycles.map(q=>q.kind+' λ='+format(q.multiplier.re)+(q.multiplier.im<0?' − ':' + ')+format(Math.abs(q.multiplier.im))+'i (|λ| '+format(q.modulus)+')').join('; '):'no resolved primitive cycle')+' · '+row.method).join('\n')||'';
   if(list.textContent!==lines)list.textContent=lines;
  }
 }
}
function redraw(){needDraw=true;updateControls(cfg);}
function toggle(v){enabled=!!v;redraw();}
function mount(root,{path=false}={}){
 if(!path&&cfg.fractal!=='julia')return;
 const panel=document.createElement('div');panel.dataset.periodicCyclesControls=path?'path':'layers';
 panel.style.cssText='display:grid;gap:4px;min-width:0';
 const prefix=path?'path-periodic-cycles':'periodic-cycles';
 panel.innerHTML='<label><input type="checkbox" data-toggle id="'+prefix+'-toggle"> Periodic Cycles</label><small data-status id="'+prefix+'-status" role="status"></small>';
 panel.querySelector('[data-toggle]').onchange=e=>toggle(e.target.checked);
 if(!path){
  const details=document.createElement('details');details.dataset.options='';details.innerHTML='<summary>Cycle filters &amp; multipliers</summary><label>Period <select id="periodic-cycles-period" aria-label="Primitive period"><option value="0">Auto · cascade periods</option></select></label><div data-kinds style="display:flex;flex-wrap:wrap;gap:8px"></div><small>Filled green: attracting · pink rings: repelling · amber squares: near-neutral (|λ| within 10⁻⁶ of 1). Binary64 numerical samples, not exhaustive; close or ill-conditioned roots may be unresolved.</small><small data-list style="white-space:pre-wrap;overflow-wrap:anywhere"></small>';
  const sel=details.querySelector('select');
  for(let p=1;p<=M.MAX_PERIOD;p++)sel.add(new Option('P'+p,String(p)));
  sel.value=String(selected);sel.onchange=()=>{selected=+sel.value;redraw();};
  for(const kind of Object.keys(shown)){
   const label=document.createElement('label'),input=document.createElement('input');
   input.type='checkbox';input.id='periodic-cycles-'+kind;input.checked=shown[kind];
   input.onchange=()=>{shown[kind]=input.checked;redraw();};label.append(input,' '+kind);details.querySelector('[data-kinds]').append(label);
  }
  panel.append(details);
 }
 root.append(panel);updateControls(cfg);
 return panel;
}
function draw(g,c,project){
 if(!enabled||!available(c))return;
 const r=result(c);updateControls(c,r);
 if(r.status!=='ready')return;
 const occupied=[];
 // Small markers remain distinct from the important-points diamonds.
 for(const cycle of groups(c)){
  const color=colors[cycle.kind];let labelled=false;
  for(const z of cycle.points)for(const p of project(z.re,z.im)){
   if(!Number.isFinite(p.x+p.y)||p.x<p.x0||p.x>p.x0+p.w||p.y<p.y0||p.y>p.y0+p.h)continue;
   g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();
   g.beginPath();
   if(cycle.kind==='neutral')g.rect(p.x-5,p.y-5,10,10);else g.arc(p.x,p.y,6,0,Math.PI*2);
   g.strokeStyle='#101624';g.lineWidth=4;g.stroke();g.strokeStyle=color;g.lineWidth=1.8;g.stroke();
   if(cycle.kind==='attracting'){g.fillStyle=color;g.fill();}
   if(!labelled&&!occupied.some(a=>Math.hypot(p.x-a.x,p.y-a.y)<50)){
    const label='P'+cycle.period+' · |λ| '+format(cycle.modulus);
    g.font='bold 11px system-ui';g.fillStyle=color;g.strokeStyle='#101624';g.lineWidth=3;
    const x=Math.max(p.x0+2,Math.min(p.x+8,p.x0+p.w-g.measureText(label).width-2)),y=Math.max(p.y0+12,p.y-8);
    g.strokeText(label,x,y);g.fillText(label,x,y);occupied.push(p);labelled=true;
   }
   g.restore();
  }
 }
}
window.PeriodicCyclesOverlay={supported,available,result,groups,mount,draw,toggle,enabled:()=>enabled,sync:()=>updateControls(cfg)};
})();

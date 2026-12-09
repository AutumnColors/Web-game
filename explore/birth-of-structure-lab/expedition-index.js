/* Expedition preference is local to each card; display index is assigned at runtime. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ExpeditionIndex=api;})(globalThis,function factory(){
 function allocate(entries){
  const seen=new Set();const sorted=entries.map(e=>{if(typeof e.id!=='string'||!e.id||seen.has(e.id))throw Error('Missing or duplicate expedition ID: '+e.id);seen.add(e.id);return {id:e.id,added:Date.parse(e.added)||0,preferred:Number.isSafeInteger(e.preferred)&&e.preferred>0?e.preferred:0};}).sort((a,b)=>(b.added-a.added)||(a.preferred-b.preferred)|| (a.id<b.id?-1:a.id>b.id?1:0));
  return sorted.map((e,i)=>({id:e.id,index:i+1}));
 }
 function mount(root,more){
  if(!root||!more)return;
  const id=e=>e.dataset.expedition||e.id;
  const items=[...root.children],free=items.find(e=>id(e)==='birth'),ranked=items.filter(e=>e!==free);
  const byId=new Map(ranked.map(e=>[id(e),e]));
  const ranks=allocate(ranked.map(e=>({id:id(e),preferred:Number(e.dataset.preferredIndex),added:e.dataset.addedAt})));
  const ordered=ranks.map(({id,index})=>{const e=byId.get(id),label=e.querySelector('b');e.dataset.displayIndex=String(index);if(label){const name=label.dataset.expeditionTitle??label.textContent;label.dataset.expeditionTitle=name;label.textContent=String(index).padStart(2,'0')+' · '+name;}root.append(e);return e;});
  if(free)root.append(free);
  let expanded=false;
  function render(){ordered.forEach((e,i)=>{e.style.display=expanded||i<3?'block':'none';});more.setAttribute('aria-expanded',String(expanded));more.textContent=expanded?'Show top three':'All expeditions · '+Math.max(0,ordered.length-3)+' more';}
  more.onclick=()=>{expanded=!expanded;render();};render();
 }
 return {allocate,mount};
});

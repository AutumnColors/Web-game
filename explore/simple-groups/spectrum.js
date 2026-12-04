(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.CharacterSpectrum=api;})(globalThis,function(){
"use strict";
const integer=x=>typeof x==="number"||(typeof x==="string"&&/^-?\d+$/.test(x));
const round=x=>Math.round(x*1e6)/1e6||0;
function extract(d){
 const values=new Map();
 for(let r=0;r<d.chars.length;r++)for(let c=0;c<d.chars[r].length;c++){
  const x=d.chars[r][c];let re,im,label,exact=null;
  if(integer(x)){exact=BigInt(x).toString();re=Number(exact);im=0;label=exact;}
  else if(x&&typeof x==="object"&&Number.isInteger(x.zeta)&&d.cyclic){const k=x.zeta;re=Math.cos(2*Math.PI*k/d.cyclic);im=Math.sin(2*Math.PI*k/d.cyclic);label="ζ_"+d.cyclic+"^"+k;if(k===0)exact="1";else if(2*k===d.cyclic)exact="-1";}
  else {const z=d.labels?.[x];if(!Array.isArray(z)||z.length!==2||!z.every(Number.isFinite))throw Error("Missing coordinate for "+d.id+": "+x);[re,im]=z;label=String(x);}
  const key=exact!==null?"I:"+exact:"C:"+round(re)+","+round(im);
  let v=values.get(key);if(!v){v={key,re:exact!==null?re:round(re),im:round(im),integer:exact!==null,labels:new Set(),count:0,examples:[]};values.set(key,v);}
  v.labels.add(label);v.count++;if(v.examples.length<3)v.examples.push({row:r+1,cls:d.classes[c].name,label});
 }
 return {id:d.id,bases:d.bases||[],values:[...values.values()]};
}
function combine(tables,selected,showIntegers){const all=new Map();for(const d of tables)for(const v of d.values){if(v.integer&&!showIntegers)continue;let p=all.get(v.key);if(!p){p={key:v.key,re:v.re,im:v.im,integer:v.integer,sources:[],active:false};all.set(v.key,p);}p.sources.push({id:d.id,labels:[...v.labels],examples:v.examples,count:v.count,bases:d.bases});if(selected.has(d.id))p.active=true;}return [...all.values()].filter(p=>p.active);}
function mount({families,ids,load,name}){
 const F=window.SpectrumFamilies,$=id=>document.getElementById(id),dlg=$("spectrum-dialog"),canvas=$("spectrum-canvas"),ctx=canvas.getContext("2d"),chips=$("spectrum-groups"),selected=new Set(ids),tables=[],failed=[],buttons=new Map();
 let loading=false,loaded=false,points=[],pick=null,zoom=1,cx=0,cy=0,scale=1,drag=null,trigger=null,raf=0,visibleTables=[],active=new Set(),generation=1;
 const fmt=x=>Math.abs(x)>=1e8?x.toExponential(6):String(round(x));
 const coord=p=>fmt(p.re)+(p.im===0?"":(p.im<0?" − ":" + ")+fmt(Math.abs(p.im))+"i");
 const family=$("spectrum-family");
 function el(tag,txt){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;}
 for(const f of [...families,{id:"sporadic",name:"Sporadic groups + Tits"}]){const opt=el("option",f.name);opt.value=f.id;family.append(opt);}family.value="alternating";
 const names=new Map(families.flatMap(f=>f.members.map(m=>[m.id,m.name])));const groupName=id=>names.get(id)||name(id);
 for(const id of ids){const b=el("button",name(id));b.type="button";b.setAttribute("aria-pressed","true");b.onclick=()=>{if(selected.has(id))selected.delete(id);else selected.add(id);refresh(true);};chips.append(b);buttons.set(id,b);}
 function schedule(){if(!raf)raf=requestAnimationFrame(draw);}
 function generated(m){const map=new Map();for(const z of m.generate()){const re=round(z.re),im=round(z.im),key="C:"+re+","+im;let v=map.get(key);if(!v){v={key,re,im,integer:false,labels:new Set(),count:0,examples:[]};map.set(key,v);}v.labels.add(z.label);v.count++;v.examples.push({proof:z.proof,label:z.label});}return {id:m.id,bases:[],values:[...map.values()]};}
 function formula(s,l){return s.bases.length?F.symbolic(l,s.bases):l;}
 function pointFormula(p){const src=p.sources.find(s=>active.has(s.id))||p.sources[0];return formula(src,src.labels[0]);}
 function refresh(fit=false){
  const spor=family.value==="sporadic";$("spectrum-sporadic").hidden=!spor;$("spectrum-step").disabled=spor;$("spectrum-prev").disabled=spor||generation===1;$("spectrum-next").disabled=spor||generation===6;$("spectrum-history").disabled=spor;$("spectrum-step").value=generation;$("spectrum-step-value").textContent=generation;
  for(const [id,b] of buttons)b.setAttribute("aria-pressed",String(selected.has(id)));
  let status;
  if(spor){visibleTables=tables;active=selected;status=(loading?"Loading · ":"")+tables.length+"/"+ids.length+" sporadic/Tits tables"+(failed.length?" · unavailable: "+failed.join(", "):"");}
  else{const f=families.find(f=>f.id===family.value),m=f.members[generation-1],ms=$("spectrum-history").checked?f.members.slice(0,generation):[m];visibleTables=ms.filter(x=>x?.generate).map(generated);active=new Set(visibleTables.map(d=>d.id));status=m.name+" · "+(m.generate?"Complete noninteger spectrum from character formulas":"Character table not available — no spectrum calculated");}
  points=combine(visibleTables,active,false);
  if(pick&&!points.some(p=>p.key===pick.key))pick=null;else if(pick)pick=points.find(p=>p.key===pick.key);
  if(fit){zoom=1;cx=cy=0;}
  $("spectrum-status").textContent=status+" · "+points.length+" visible coordinate buckets";details();schedule();
 }
 function details(){const out=$("spectrum-detail");out.replaceChildren();if(!pick){out.append(el("p","Tap a dot for its formula and source. Zoom to reveal overlapping labels."));return;}out.append(el("strong",pointFormula(pick)));out.append(el("p","Coordinate ≈ "+coord(pick)));for(const s of pick.sources){const d=el("div");d.append(el("b",groupName(s.id)+" · "+s.labels.map(l=>formula(s,l)).join(", ")));d.append(el("small"," · "+s.examples.map(e=>e.proof||"χ"+e.row+" / "+e.cls).join("; ")));if(s.bases.length){const defs=s.bases.filter(b=>s.labels.some(l=>l.includes(b.name)));if(defs.length)d.append(el("p",defs.map(b=>b.name+" = "+b.def).join("; ")));}out.append(d);}}
 function draw(){raf=0;if(!dlg.open)return;const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,3);if(!w||!h)return;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);let extent=1.5;for(const p of points)extent=Math.max(extent,Math.abs(p.re),Math.abs(p.im));scale=Math.min(w,h)*.43/extent*zoom;const ox=w/2-cx*scale,oy=h/2+cy*scale;
 const xy=p=>[ox+p.re*scale,oy-p.im*scale];ctx.font="11px system-ui";ctx.fillStyle="#a3b4cc";ctx.strokeStyle="#40516b";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,oy);ctx.lineTo(w,oy);ctx.moveTo(ox,0);ctx.lineTo(ox,h);ctx.stroke();ctx.fillText("Re",w-25,Math.max(13,Math.min(h-4,oy-6)));ctx.fillText("Im",Math.max(4,Math.min(w-22,ox+6)),15);
 const tick=Math.pow(10,Math.ceil(Math.log10(32/scale)));ctx.strokeStyle="#243247";for(let k=Math.ceil(-ox/scale/tick);k<=Math.floor((w-ox)/scale/tick);k++){if(!k)continue;let x=ox+k*tick*scale;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();ctx.fillText(fmt(k*tick),x+2,Math.max(12,Math.min(h-4,oy+13)));}for(let k=Math.ceil((oy-h)/scale/tick);k<=Math.floor(oy/scale/tick);k++){if(!k)continue;let y=oy-k*tick*scale;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();ctx.fillText(fmt(k*tick),Math.max(2,Math.min(w-40,ox+4)),y-3);}
 const occupied=[];for(const p of points){const [x,y]=xy(p);if(x<-8||x>w+8||y<-8||y>h+8)continue;ctx.beginPath();ctx.arc(x,y,pick?.key===p.key?7:3.4,0,2*Math.PI);ctx.fillStyle=p.im===0?"#efbd62":"#b6a0ff";ctx.fill();if(pick?.key===p.key){ctx.strokeStyle="#ffffff";ctx.stroke();}}
 if($("spectrum-labels").checked){ctx.font="12px system-ui";const order=pick?[pick,...points.filter(p=>p.key!==pick.key)]:points;for(const p of order){const [x,y]=xy(p);if(x<0||x>w||y<0||y>h)continue;const t=pointFormula(p),tw=ctx.measureText(t).width;let placed=false;for(const [dx,dy] of [[8,-7],[8,15],[-tw-8,-7],[-tw-8,15]]){const a=x+dx,b=y+dy,box=[a,b-12,a+tw,b+2];if(a<2||a+tw>w-2||b<14||b>h-3||occupied.some(o=>box[0]<o[2]&&box[2]>o[0]&&box[1]<o[3]&&box[3]>o[1]))continue;ctx.fillStyle=p.im===0?"#efbd62":"#b6a0ff";ctx.fillText(t,a,b);occupied.push(box);placed=true;break;}if(!placed&&pick?.key===p.key){ctx.fillStyle="#fff";ctx.fillText(t,Math.max(4,Math.min(w-tw-4,x+8)),Math.max(14,Math.min(h-4,y-7)));}}}
 }
 async function loadSporadic(){if(loaded||loading)return;loading=true;refresh();let cursor=0;await Promise.all(Array.from({length:4},async()=>{while(cursor<ids.length){const id=ids[cursor++];try{const d=extract(await load(id));if(d.id!==id)throw Error("Unexpected table id");tables.push(d);}catch{failed.push(id);buttons.get(id).disabled=true;}if(family.value==="sporadic")refresh();}}));tables.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));loading=false;loaded=true;if(family.value==="sporadic")refresh(true);}
 function open(e){trigger=e.currentTarget;if(!dlg.open)dlg.showModal();refresh(true);if(family.value==="sporadic")loadSporadic();}
 function step(n){generation=Math.max(1,Math.min(6,n));refresh(true);}
 $("spectrum-open").onclick=open;$("spectrum-close").onclick=()=>dlg.close();dlg.addEventListener("close",()=>trigger?.focus());family.onchange=()=>{generation=1;pick=null;refresh(true);if(family.value==="sporadic")loadSporadic();};$("spectrum-step").oninput=e=>step(Number(e.target.value));$("spectrum-prev").onclick=()=>step(generation-1);$("spectrum-next").onclick=()=>step(generation+1);$("spectrum-history").onchange=()=>refresh(true);$("spectrum-labels").onchange=schedule;$("spectrum-all").onclick=()=>{ids.forEach(id=>selected.add(id));refresh(true);};$("spectrum-none").onclick=()=>{selected.clear();refresh(true);};$("spectrum-fit").onclick=()=>{zoom=1;cx=cy=0;schedule();};$("spectrum-plus").onclick=()=>{zoom=Math.min(1e6,zoom*2);schedule();};$("spectrum-minus").onclick=()=>{zoom=Math.max(.25,zoom/2);schedule();};
 canvas.addEventListener("pointerdown",e=>{canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cy,moved:false};});canvas.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5)drag.moved=true;if(drag.moved){cx=drag.cx-dx/scale;cy=drag.cy+dy/scale;schedule();}});canvas.addEventListener("pointerup",e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved){const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=15;pick=null;for(const p of points){const dist=Math.hypot(x-(r.width/2+(p.re-cx)*scale),y-(r.height/2-(p.im-cy)*scale));if(dist<best){pick=p;best=dist;}}details();schedule();}drag=null;});canvas.addEventListener("pointercancel",()=>{drag=null;});canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.25,Math.min(1e6,zoom*Math.exp(-e.deltaY*.002)));schedule();},{passive:false});new ResizeObserver(schedule).observe(canvas);
 }
 return {extract,combine,mount};
});
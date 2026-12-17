/* Universality mode of the Universal Lab: a computed return-time X-ray.
   Its own canvas and controls over the lab (the lab's renderers are untouched). State lives in the query string
   (uv=class&usp=specimen&un=level&usrc=native|fixed&utf=raw|scale|aligned&unorm=measured|reference&ucmp=…&utr=…&ucam=x,y,w),
   so reload and back navigation restore it; the lab's own #hash stays the lab's.
   Every frame is computed on demand in a worker (terminated to cancel), coloured on one fixed shared scale. */
(()=>{
'use strict';
const U=window.UniversalityReturnField;if(!U)return;
const X=U.complex,FLAG=U.FLAG;
const script=document.currentScript,version=new URL(script.src).search;
const dictURL=new URL('../../shared/universality/classes.json'+version,script.src).href;
const workerURL=new URL('../../shared/universality/return-field-worker.js'+version,script.src).href;
const KEYS=['uv','usp','un','usrc','utf','unorm','ucmp','utr','ucam','urg'];
const RANGES={'2':[-2,2],'6':[-3,6],'12':[-3,12]};
let registry=null,loading=null,root=null,active=false,st=null,worker=null,job=0,frame=null,prev=null,playing=false,playTimer=0,computeTimer=0,deltaCache=new Map(),conventionCache=new Map(),residualCache=new Map(),drag=null;
const ptrs=new Map();

/* ---------- data ---------- */
function load(){
  if(!loading) loading=fetch(dictURL).then(r=>{if(!r.ok)throw Error('Dictionary HTTP '+r.status);return r.json();}).then(d=>registry=U.buildRegistry(d)).catch(e=>{loading=null;throw e;});
  return loading;
}
const defaults=cls=>({cls:cls.id,sp:cls.specimens[0]?.id||null,n:cls.levels.default,src:'native',tf:'aligned',norm:'measured',cmp:'actual',T:cls.model.truncations[cls.model.truncations.length-1],cam:{native:{x:0,y:0,w:3},fixed:{x:0,y:0,w:3}},range:'2'});
function fromQuery(search=location.search){
  const q=new URLSearchParams(search);if(!q.has('uv'))return null;
  const cls=registry.get(q.get('uv'))||registry.classes[0],s=defaults(cls);
  const sp=cls.specimens.find(x=>x.id===q.get('usp'));if(sp)s.sp=sp.id;
  const n=+q.get('un');if(q.has('un')&&Number.isInteger(n))s.n=Math.max(0,Math.min(cls.levels.max,n));
  if(['native','fixed'].includes(q.get('usrc')))s.src=q.get('usrc');
  if(['raw','scale','aligned'].includes(q.get('utf')))s.tf=q.get('utf');
  if(['measured','reference'].includes(q.get('unorm')))s.norm=q.get('unorm');
  if(['actual','reference','split','diff'].includes(q.get('ucmp')))s.cmp=q.get('ucmp');
  if(cls.model.truncations.includes(+q.get('utr')))s.T=+q.get('utr');
  if(RANGES[q.get('urg')])s.range=q.get('urg');
  const cam=(q.get('ucam')||'').split(',').map(Number);
  if(cam.length===3&&cam.every(Number.isFinite)&&cam[2]>1e-9&&cam[2]<1e3)s.cam[s.src]={x:cam[0],y:cam[1],w:cam[2]};
  return s;
}
function query(s){
  const c=s.cam[s.src];
  return {uv:s.cls,usp:s.sp,un:s.n,usrc:s.src,utf:s.tf,unorm:s.norm,ucmp:s.cmp,utr:s.T,ucam:[+c.x.toPrecision(10),+c.y.toPrecision(10),+c.w.toPrecision(8)].join(','),urg:s.range};
}
/* The universal fixed point of this class as a dynamical system of its own (Universal Fixed Points family), when one is registered.
   In the fixed-point model with the raw frame the camera coordinate u is the argument of g, so the camera carries over. */
function dynamicsLink(){
  const a=$('uvDynamics');if(!a)return;const FKs=window.FamilyKernels,m=FKs?.UFP_MODELS?.find(x=>x.visualizerClass===st?.cls);
  a.hidden=!m;if(!m)return;
  const c=st.cam[st.src],same=st.src==='fixed'&&st.tf==='raw',fam=FKs.FAMILIES[m.family],view=same?{cx:c.x,cy:c.y,w:c.w}:undefined;
  a.href=location.pathname+'#'+FKs.hashFor(fam.spaces.dynamical.id,{mode:'native'},view?{view}:{});
  a.title=same?'Same coordinates (fixed-point model, raw frame)':'Opens at the home view: only the raw fixed-point frame shares coordinates with g';
}
function writeURL(push){
  dynamicsLink();
  const url=new URL(location.href);for(const k of KEYS)url.searchParams.delete(k);
  if(active)for(const [k,v] of Object.entries(query(st)))if(v!==null&&v!==undefined)url.searchParams.set(k,String(v));
  try{history[push?'pushState':'replaceState'](history.state,'',url);}catch(_){}
}
/* Build a link (used by the album): class, specimen, level and coordinate mode. */
function link(base,o){const q=new URLSearchParams({uv:o.cls});if(o.sp)q.set('usp',o.sp);if(o.n!==undefined)q.set('un',o.n);if(o.src)q.set('usrc',o.src);if(o.tf)q.set('utf',o.tf);return base+'?'+q+(o.hash?'#'+o.hash:'');}

/* ---------- DOM ---------- */
const css=`
#uvView{position:fixed;left:0;right:0;bottom:0;top:var(--viewer-top,0px);z-index:2250;background:#05070b;color:#fff;display:flex;flex-direction:column;font:13px system-ui,-apple-system,Segoe UI,Arial,sans-serif;touch-action:none}
#uvView[hidden]{display:none}
body.universality-view #tools,body.universality-view #chip,body.universality-view #pop,body.universality-view .tutorial-dock{visibility:hidden}
#uvView *{box-sizing:border-box}
#uvTop{display:flex;align-items:center;gap:8px;padding:6px calc(10px + env(safe-area-inset-right)) 6px calc(10px + env(safe-area-inset-left));border-bottom:1px solid #ffffff22;min-width:0}
#uvTop b{flex:1;min-width:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#uvTop button{flex:none}
#uvTop a{flex:none;color:#bfe3ff;font-size:12px;white-space:nowrap}
#uvTop a[hidden]{display:none}
#uvStage{position:relative;flex:1;min-height:120px;overflow:hidden}
#uvCanvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none}
#uvStage .uv-label{position:absolute;padding:2px 6px;border-radius:6px;background:#000a;font-size:11px;pointer-events:none;color:#dfe8f3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#uvState{position:absolute;left:8px;bottom:8px;right:calc(min(46%,190px) + 16px);pointer-events:none;font-size:11px;color:#c8d4df;text-shadow:0 1px 2px #000}
#uvBlocked{position:absolute;inset:0;display:grid;place-content:center;padding:20px;text-align:center;color:#f3c9a6;line-height:1.45;background:#05070b}
#uvBlocked[hidden]{display:none}
#uvLegend{position:absolute;right:8px;bottom:6px;padding:3px 5px;border-radius:6px;background:#000a;width:min(46%,190px);font-size:10.5px;color:#c8d4df;pointer-events:none}
#uvLegend canvas{display:block;width:100%;height:9px;border-radius:4px}
#uvLegend div{display:flex;justify-content:space-between}
#uvDock{flex:none;max-height:46dvh;overflow:auto;overscroll-behavior:contain;background:#101624;border-top:1px solid #ffffff35;padding:6px 10px calc(6px + env(safe-area-inset-bottom));touch-action:pan-y}
#uvDock .row{display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin:3px 0;min-width:0}
#uvDock label{display:flex;align-items:center;gap:5px;min-width:0;flex:1 1 140px}
#uvDock select{min-width:0;flex:1;max-width:100%}
#uvView button,#uvView select{font:inherit;color:#fff;background:#223047;border:1px solid #506176;border-radius:7px;padding:5px 7px;min-height:34px}
#uvView button:disabled{opacity:.4}
#uvView .seg{display:flex;gap:3px;flex-wrap:wrap;flex:1 1 100%}
#uvView .seg button{flex:1 1 auto;min-width:0}
#uvView .seg button[aria-pressed=true]{background:#e8edf5;color:#000;border-color:#e8edf5}
#uvLevel{flex:1 1 120px;min-width:90px}
#uvDock details{margin-top:4px}
#uvDock summary{cursor:pointer;font-weight:650;padding:4px 0}
#uvDiag{width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed}
#uvDiag td{padding:3px 4px;border-bottom:1px solid #ffffff14;vertical-align:top;overflow-wrap:anywhere}
#uvDiag td:first-child{color:#9fb0c3;width:34%}
#uvDiag .warn{color:#f3c9a6}
#uvDelta{font-size:12px;overflow-wrap:anywhere}
#uvDelta table{width:100%;border-collapse:collapse;table-layout:fixed}#uvDelta td{padding:2px 3px;border-bottom:1px solid #ffffff14;font-family:ui-monospace,Menlo,monospace;font-size:11px;overflow-wrap:anywhere}
.uv-note{color:#9fb0c3;font-size:11.5px;line-height:1.35;margin:3px 0}
@media(max-height:560px){#uvDock{max-height:52dvh}}
`;
function el(tag,attrs={},...kids){const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='text')e.textContent=v;else if(k.startsWith('on'))e[k]=v;else e.setAttribute(k,v);}e.append(...kids);return e;}
function seg(id,label,options){const box=el('div',{class:'seg',id,role:'group','aria-label':label});for(const [v,t] of options)box.append(el('button',{type:'button','data-v':v,'aria-pressed':'false',text:t}));return box;}
function build(){
  if(root)return;
  document.head.append(el('style',{text:css}));
  root=el('section',{id:'uvView','aria-label':'Universality view',hidden:''});
  const top=el('div',{id:'uvTop'},el('b',{id:'uvTitle',text:'Universality'}),el('a',{id:'uvDynamics',href:'#',hidden:'',text:'Fixed-point dynamics →'}),el('button',{type:'button',id:'uvExit','aria-label':'Leave Universality view',text:'Exit ×'}));
  const stage=el('div',{id:'uvStage'},el('canvas',{id:'uvCanvas','aria-label':'Return-time field'}),el('div',{id:'uvLegend'}),el('div',{id:'uvState','aria-live':'polite'}),el('div',{id:'uvBlocked',hidden:''}));
  const dock=el('div',{id:'uvDock'});
  dock.append(
    el('div',{class:'row'},el('label',{},'Class',el('select',{id:'uvClass','aria-label':'Universality class'})),el('label',{},'Specimen',el('select',{id:'uvSpec','aria-label':'Specimen'}))),
    el('div',{class:'row'},seg('uvSrc','Data source',[['native','Native specimen'],['fixed','Fixed-point model']])),
    el('div',{class:'row'},seg('uvTf','Coordinate frame',[['raw','Raw'],['scale','Scale only'],['aligned','Aligned']])),
    el('div',{class:'row'},seg('uvNorm','Normalization',[['measured','Measured'],['reference','Reference α']])),
    el('div',{class:'row'},el('button',{type:'button',id:'uvBack','aria-label':'Previous level',text:'◀'}),el('button',{type:'button',id:'uvPlay','aria-label':'Play',text:'▶ Play'}),el('button',{type:'button',id:'uvStep','aria-label':'Next level',text:'▶|'}),
      el('input',{type:'range',id:'uvLevel',min:'0',max:'4',step:'1','aria-label':'Return level n'}),el('span',{id:'uvLevelOut',class:'mono'}),el('button',{type:'button',id:'uvReset',text:'Reset'})),
    el('div',{class:'row'},seg('uvCmp','Comparison',[['actual','Actual'],['reference','Reference g′'],['split','Side by side'],['diff','Difference']])),
    el('div',{class:'row'},el('label',{},'Model terms',el('select',{id:'uvTrunc','aria-label':'Model truncation degree'})),el('label',{},'Colour range',el('select',{id:'uvRange','aria-label':'Shared colour range'},...Object.entries(RANGES).map(([k,r])=>el('option',{value:k,text:'log₁₀ '+r[0]+' … '+r[1]}))))),
    el('details',{open:''},el('summary',{text:'Diagnostics'}),el('table',{id:'uvDiag'})),
    el('details',{},el('summary',{text:'Parameter scaling δ'}),el('div',{id:'uvDelta'})),
    el('p',{class:'uv-note',id:'uvNote'})
  );
  root.append(top,stage,dock);document.body.append(root);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();exit(true);}e.stopPropagation();});
  $('uvExit').onclick=()=>exit(true);
  $('uvClass').onchange=()=>{const cls=registry.get($('uvClass').value);const keepCmp=st.cmp,keepRange=st.range;st={...defaults(cls),cmp:keepCmp,range:keepRange};apply();};
  $('uvSpec').onchange=()=>{st.sp=$('uvSpec').value;apply();};
  bindSeg('uvSrc',v=>{st.src=v;});bindSeg('uvTf',v=>{st.tf=v;});bindSeg('uvNorm',v=>{st.norm=v;});bindSeg('uvCmp',v=>{st.cmp=v;});
  $('uvLevel').oninput=()=>{pause();st.n=+$('uvLevel').value;apply();};
  $('uvBack').onclick=()=>{pause();step(-1);};$('uvStep').onclick=()=>{pause();step(1);};
  $('uvPlay').onclick=()=>playing?pause():play();
  $('uvReset').onclick=()=>{pause();const cls=registry.get(st.cls);st.n=cls.levels.default;st.cam[st.src]={x:0,y:0,w:3};apply();};
  $('uvTrunc').onchange=()=>{st.T=+$('uvTrunc').value;apply();};
  $('uvRange').onchange=()=>{st.range=$('uvRange').value;writeURL(false);paint();legend();};
  const cv=$('uvCanvas');
  cv.addEventListener('pointerdown',down);cv.addEventListener('pointermove',move);cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();const p=panelAt(e.offsetX,e.offsetY);if(!p)return;zoomAt(p,e.offsetX,e.offsetY,Math.exp(e.deltaY*.0015));},{passive:false});
  new ResizeObserver(()=>{if(active){paint();schedule(120);}}).observe(stage);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
}
const $=id=>document.getElementById(id);
function bindSeg(id,set){$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;pause();set(b.dataset.v);apply();});}
function paintSeg(id,v,disabled=()=>false){for(const b of $(id).querySelectorAll('button')){b.setAttribute('aria-pressed',String(b.dataset.v===v));b.disabled=disabled(b.dataset.v);}}

/* ---------- open / close ---------- */
async function enter(state,{push=true}={}){
  build();await load();
  st=state||defaults(registry.classes[0]);active=true;root.hidden=false;document.body.classList.add('universality-view');
  writeURL(push);apply({url:false});
}
function exit(push){
  if(!active)return;pause();cancel();active=false;root.hidden=true;document.body.classList.remove('universality-view');frame=null;prev=null;
  if(push!==null)writeURL(push);
}
async function syncFromURL(){
  const q=new URLSearchParams(location.search);
  if(!q.has('uv')){exit(null);return;}
  build();await load();
  const s=fromQuery();
  if(!active){st=s;active=true;root.hidden=false;document.body.classList.add('universality-view');}
  else{pause();st=s;}
  apply({url:false});
}

/* ---------- derived quantities ---------- */
const clsOf=()=>registry.get(st.cls);
const spOf=()=>registry.specimen(st.cls,st.sp);
function scales(cls,sp){const key=cls.id+'|'+sp.id;if(!conventionCache.has(key)){conventionCache.set(key,{rows:U.nativeScales(cls,sp.c.value,cls.levels.max),check:U.conventionCheck(cls,sp.c.value)});}return conventionCache.get(key);}
function residual(cls,T){const key=cls.id+'|'+T;if(!residualCache.has(key))residualCache.set(key,U.fixedPointResidual(cls,T,cls.alpha.value));return residualCache.get(key);}
function plan(){
  const cls=clsOf(),sp=spOf(),N=U.returnTime(cls,st.n),pm=U.packModel(cls.model,st.T,cls.criticalDegree),guard=cls.model.guardRadius;
  const model={a:Array.from(pm.a),d:pm.d,T:pm.T},reference={kind:'reference',model,guard};
  let actual,S,label,Zinfo=null,alphaUsed,alphaLabel;
  if(st.src==='native'){
    const {rows}=scales(cls,sp),D0=rows[0].D,Dn=rows[st.n].D;
    const Z=U.nativeFrame(st.tf,st.norm,{D0,Dn,alphaRef:cls.alpha.value,n:st.n});
    actual={kind:'native',c:X.toJSON(sp.c.value),d:cls.criticalDegree,N,Z:X.toJSON(Z),escape:Math.max(2,X.abs(sp.c.value))};
    S=X.div(Z,D0);Zinfo={Z,D0,Dn,ok:rows[st.n].ok};
    label='Native f(z) = z'+sup(cls.criticalDegree)+' + c · z = Z·u';
    alphaLabel=st.norm==='measured'?'measured Dₙ/D₀':'reference α';
  }else{
    alphaUsed=st.norm==='measured'?U.impliedAlpha(cls,st.T):cls.alpha.value;
    alphaLabel=st.norm==='measured'?'α implied by the seeded coefficients (not independent)':'reference α';
    S=U.frameScale(st.tf,alphaUsed,st.n);
    actual={kind:'model',model,N,S:X.toJSON(S),guard};
    label='Fixed-point model g, degree '+st.T+' · w = S·u';
  }
  return {cls,sp,N,actual,reference,S,label,Zinfo,alphaUsed,alphaLabel};
}
const sup=d=>({2:'²',3:'³',4:'⁴',5:'⁵',6:'⁶'})[d]||'^'+d;

/* ---------- geometry of panels ---------- */
function panels(){
  const cv=$('uvCanvas'),W=cv.clientWidth,H=cv.clientHeight;
  if(st.cmp!=='split')return [{key:st.cmp==='reference'?'reference':st.cmp==='diff'?'diff':'actual',x:0,y:0,w:W,h:H}];
  return W>=H?[{key:'actual',x:0,y:0,w:W/2-1,h:H},{key:'reference',x:W/2+1,y:0,w:W/2-1,h:H}]:[{key:'actual',x:0,y:0,w:W,h:H/2-1},{key:'reference',x:0,y:H/2+1,w:W,h:H/2-1}];
}
function panelAt(x,y){return panels().find(p=>x>=p.x&&x<p.x+p.w&&y>=p.y&&y<p.y+p.h)||null;}
function gridFor(p,cam){
  const target=Math.min(360,Math.max(80,Math.round(p.w))),gw=target,gh=Math.max(1,Math.round(p.h*gw/p.w)),dx=cam.w/gw;
  return {w:gw,h:gh,dx,x0:cam.x-cam.w/2,y0:cam.y+gh*dx/2};
}

/* ---------- compute ---------- */
function cancel(){clearTimeout(computeTimer);if(worker){worker.terminate();worker=null;}job++;}
function schedule(ms=0){clearTimeout(computeTimer);computeTimer=setTimeout(compute,ms);}
function compute(){
  cancel();
  const cls=clsOf();if(!active||cls.readiness!=='supported'||!spOf())return;
  const pl=plan(),cam=st.cam[st.src],ps=panels(),geom=ps[0],grid=gridFor(geom,cam);
  const need=st.cmp==='actual'?['actual']:st.cmp==='reference'?['reference']:['actual','reference'];
  const fields=need.map(k=>({key:k,...(k==='actual'?pl.actual:pl.reference)}));
  const id=++job,started=performance.now();
  frame={id,grid,cam:{...cam},plan:pl,fields:{},done:false,started,ms:0,valid:{}};
  for(const k of need)frame.fields[k]={values:new Float32Array(grid.w*grid.h).fill(NaN),flags:new Uint8Array(grid.w*grid.h).fill(255),rows:0};
  status('Computing '+grid.w+'×'+grid.h+' · N = '+pl.N+'…');
  const onChunk=m=>{
    if(m.job!==id||!frame||frame.id!==id)return;
    if(m.done){frame.done=true;frame.ms=performance.now()-started;finish();return;}
    const f=frame.fields[m.key];f.values.set(m.values,m.j0*grid.w);f.flags.set(m.flags,m.j0*grid.w);f.rows+=m.rows;paintSoon();
  };
  try{worker=new Worker(workerURL);worker.onmessage=e=>onChunk(e.data);worker.onerror=e=>{e.preventDefault();worker=null;fallback(id,grid,fields,onChunk);};worker.postMessage({job:id,grid,fields});}
  catch(_){fallback(id,grid,fields,onChunk);}
}
/* Main-thread fallback: cancelable row chunks. */
function fallback(id,grid,fields,onChunk){
  let fi=0,j0=0;const pms=fields.map(f=>f.kind==='native'?null:{a:new Float64Array(f.model.a),d:f.model.d,T:f.model.T});
  const tick=()=>{
    if(id!==job)return;
    const t=performance.now();
    while(fi<fields.length&&performance.now()-t<12){
      const f=fields[fi],rows=Math.min(4,grid.h-j0),values=new Float32Array(rows*grid.w),flags=new Uint8Array(rows*grid.w);
      for(let j=0;j<rows;j++){const y=grid.y0-(j0+j+.5)*grid.dx;for(let i=0;i<grid.w;i++){const u={re:grid.x0+(i+.5)*grid.dx,im:y};const r=f.kind==='native'?U.sampleNative(f.c,f.d,f.N,f.Z,u,f.escape):f.kind==='model'?U.sampleModel(pms[fi],f.N,f.S,u,f.guard):U.sampleReference(pms[fi],u,f.guard);values[j*grid.w+i]=r.v;flags[j*grid.w+i]=r.flag;}}
      onChunk({job:id,key:f.key,j0,rows,values,flags});j0+=rows;if(j0>=grid.h){fi++;j0=0;}
    }
    if(fi<fields.length)setTimeout(tick,0);else onChunk({job:id,done:true});
  };
  setTimeout(tick,0);
}
function finish(){
  if(worker){worker.terminate();worker=null;}
  const f=frame.fields;
  if(f.actual&&f.reference)frame.compare=U.compareFields(f.actual.values,f.actual.flags,f.reference.values,f.reference.flags);
  for(const [k,v] of Object.entries(f)){const c=[0,0,0,0];for(const x of v.flags)if(x<4)c[x]++;frame.valid[k]=c;}
  paint();diagnostics();
  prev={cam:{...frame.cam},grid:frame.grid,src:st.src,cls:st.cls,imgs:Object.fromEntries(panels().map(p=>{const c=document.createElement('canvas'),o=offs.get(p.key);if(o){c.width=o.width;c.height=o.height;c.getContext('2d').drawImage(o,0,0);}return [p.key,c];}))};
  status((st.src==='native'?'Native':'Model')+' · n = '+st.n+' · N = '+frame.plan.N+' · '+frame.grid.w+'×'+frame.grid.h+' · '+Math.round(frame.ms)+' ms');
  root.dataset.frame=String(frame.id);root.dataset.ready='1';
  if(playing){clearTimeout(playTimer);playTimer=setTimeout(()=>{if(!playing)return;if(st.n>=clsOf().levels.max){pause();return;}st.n++;apply();},800);}
}
function status(t){$('uvState').textContent=t;}

/* ---------- colour: one fixed scale for every frame and both panels ---------- */
const GRAY=[86,88,94];
function color(v,lo,hi,out,o){
  // dark at log₁₀|derivative| = 0 (|·| = 1); blue for contraction, orange→yellow for expansion
  let t=(v-lo)/(hi-lo);t=t<0?0:t>1?1:t;const z=(0-lo)/(hi-lo);
  if(t<z){const a=z>0?(z-t)/z:1;out[o]=12+40*a;out[o+1]=14+120*a;out[o+2]=20+220*a;}
  else{const b=z<1?(t-z)/(1-z):1;out[o]=12+243*Math.min(1,b*1.5);out[o+1]=14+226*b*b;out[o+2]=20+150*Math.max(0,b-.65)*2.8;}
  out[o+3]=255;
}
function diffColor(v,out,o){let t=Math.max(-1,Math.min(1,v/1));const a=Math.abs(t);if(t<0){out[o]=40+60*a;out[o+1]=40+150*a;out[o+2]=60+80*a;}else{out[o]=40+180*a;out[o+1]=40+40*a;out[o+2]=60+160*a;}out[o+3]=255;}
let paintFrame=0;function paintSoon(){if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;paint();});}
const offs=new Map();
function image(key){
  const g=frame.grid,f=key==='diff'?null:frame.fields[key];
  let c=offs.get(key);if(!c){c=document.createElement('canvas');offs.set(key,c);}
  c.width=g.w;c.height=g.h;const ctx=c.getContext('2d'),img=ctx.createImageData(g.w,g.h),d=img.data,[lo,hi]=RANGES[st.range];
  for(let i=0;i<g.w*g.h;i++){
    const o=4*i;
    if(key==='diff'){const a=frame.fields.actual,b=frame.fields.reference;if(a.flags[i]===FLAG.VALID&&b.flags[i]===FLAG.VALID)diffColor(a.values[i]-b.values[i],d,o);else if(a.flags[i]===255||b.flags[i]===255){d[o+3]=0;}else{d[o]=GRAY[0];d[o+1]=GRAY[1];d[o+2]=GRAY[2];d[o+3]=255;}continue;}
    const fl=f.flags[i];
    if(fl===255){d[o+3]=0;continue;}
    if(fl===FLAG.VALID||fl===FLAG.CRITICAL)color(f.values[i],lo,hi,d,o);
    else{d[o]=GRAY[0];d[o+1]=GRAY[1];d[o+2]=GRAY[2];d[o+3]=255;}
  }
  ctx.putImageData(img,0,0);return c;
}
function paint(){
  const cv=$('uvCanvas'),dpr=Math.min(2,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#05070b';g.fillRect(0,0,W,H);
  for(const old of $('uvStage').querySelectorAll('.uv-label'))old.remove();
  if(!frame||clsOf()?.readiness!=='supported')return;
  const cam=st.cam[st.src];
  for(const p of panels()){
    const key=p.key;if(key!=='diff'&&!frame.fields[key])continue;if(key==='diff'&&!(frame.fields.actual&&frame.fields.reference))continue;
    const k=p.w/cam.w,place=(fr,src)=>{const fw=fr.grid.w*fr.grid.dx,fh=fr.grid.h*fr.grid.dx;g.drawImage(src,p.x+(fr.cam.x-fw/2-(cam.x-cam.w/2))*k,p.y+((cam.y+p.h/k/2)-(fr.cam.y+fh/2))*k,fw*k,fh*k);};
    g.save();g.beginPath();g.rect(p.x,p.y,p.w,p.h);g.clip();g.imageSmoothingEnabled=false;
    // stored frames are shown at the live camera: the last finished frame stays under a frame still being computed
    if(!frame.done&&prev&&prev.src===st.src&&prev.cls===st.cls&&prev.imgs[key]?.width)place(prev,prev.imgs[key]);
    place(frame,image(key));
    // axes through u = 0 and the unit circle
    g.strokeStyle='#ffffff40';g.lineWidth=1;const ox=p.x+(0-(cam.x-cam.w/2))*k,oy=p.y+(cam.y+p.h/k/2)*k;g.beginPath();g.moveTo(p.x,oy);g.lineTo(p.x+p.w,oy);g.moveTo(ox,p.y);g.lineTo(ox,p.y+p.h);g.stroke();
    g.beginPath();g.arc(ox,oy,k,0,2*Math.PI);g.setLineDash([4,4]);g.stroke();g.restore();
    const name={actual:st.src==='native'?'Native · '+frameName():'Model gᴺ · '+frameName(),reference:'Reference g′(u) · model, degree '+st.T,diff:'Actual − reference (log₁₀)'}[key];
    $('uvStage').append(el('span',{class:'uv-label',style:'left:'+(p.x+6)+'px;top:'+(p.y+6)+'px;max-width:'+Math.max(40,p.w-12)+'px',title:name,text:name}));
  }
}
const frameName=()=>({raw:'raw (S = 1)',scale:'scale only (|S|)',aligned:'aligned (complex S)'})[st.tf];
function legend(){
  const [lo,hi]=RANGES[st.range],box=$('uvLegend');box.replaceChildren();if(clsOf()?.readiness!=='supported')return;
  const c=el('canvas',{width:'120',height:'1'}),g=c.getContext('2d'),img=g.createImageData(120,1);
  for(let i=0;i<120;i++){if(st.cmp==='diff')diffColor(-1+2*i/119,img.data,4*i);else color(lo+(hi-lo)*i/119,lo,hi,img.data,4*i);}
  g.putImageData(img,0,0);
  box.append(el('div',{},el('span',{text:st.cmp==='diff'?'−1':String(lo)}),el('span',{text:st.cmp==='diff'?'Δ log₁₀|·|':'log₁₀|derivative|'}),el('span',{text:st.cmp==='diff'?'+1':String(hi)})),c,el('div',{},el('span',{text:'gray: guard · escape · overflow'})));
}

/* ---------- interaction ---------- */
function toU(p,x,y,cam){const k=p.w/cam.w;return {x:cam.x-cam.w/2+(x-p.x)/k,y:cam.y+(p.h/2-(y-p.y))/k};}
function zoomAt(p,x,y,f){const cam=st.cam[st.src],a=toU(p,x,y,cam),w=Math.max(1e-6,Math.min(50,cam.w*f));st.cam[st.src]={x:a.x-(a.x-cam.x)*w/cam.w,y:a.y-(a.y-cam.y)*w/cam.w,w};paintSoon();writeURL(false);schedule(160);}
function down(e){const p=panelAt(e.offsetX,e.offsetY);if(!p)return;e.target.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});drag={p,cam:{...st.cam[st.src]},start:new Map([...ptrs].map(([k,v])=>[k,{...v}]))};}
function move(e){
  if(!ptrs.has(e.pointerId)||!drag)return;ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});
  const pts=[...ptrs.values()],s0=[...drag.start.values()],p=drag.p,c=drag.cam,k=p.w/c.w;
  if(pts.length===1&&s0.length>=1){const dx=pts[0].x-s0[0].x,dy=pts[0].y-s0[0].y;st.cam[st.src]={x:c.x-dx/k,y:c.y+dy/k,w:c.w};}
  else if(pts.length>=2&&s0.length>=2){const d0=Math.hypot(s0[0].x-s0[1].x,s0[0].y-s0[1].y),d1=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);if(d0>0&&d1>0){const mx=(pts[0].x+pts[1].x)/2,my=(pts[0].y+pts[1].y)/2;st.cam[st.src]=c;zoomAt(p,mx,my,d0/d1);return;}}
  paintSoon();
}
function up(e){ptrs.delete(e.pointerId);if(!ptrs.size&&drag){drag=null;writeURL(false);schedule(60);}else if(drag)drag.start=new Map([...ptrs].map(([k,v])=>[k,{...v}]));}

/* ---------- playback: one level per finished frame, stops at the last level ---------- */
function play(){if(clsOf().readiness!=='supported')return;if(st.n>=clsOf().levels.max)st.n=0;playing=true;$('uvPlay').textContent='⏸ Pause';$('uvPlay').setAttribute('aria-label','Pause');apply();}
function pause(){playing=false;clearTimeout(playTimer);if(root){$('uvPlay').textContent='▶ Play';$('uvPlay').setAttribute('aria-label','Play');}}
function step(k){const cls=clsOf(),n=Math.max(0,Math.min(cls.levels.max,st.n+k));if(n===st.n)return;st.n=n;apply();}

/* ---------- controls and diagnostics ---------- */
function apply({url=true}={}){
  const cls=clsOf(),sp=spOf();
  $('uvTitle').textContent='Universality · '+cls.name;dynamicsLink();
  const sel=$('uvClass');if(sel.options.length!==registry.classes.length){sel.replaceChildren(...registry.classes.map(c=>el('option',{value:c.id,text:c.name+(c.readiness==='supported'?'':' · browse only')})));}
  sel.value=cls.id;
  $('uvSpec').replaceChildren(...cls.specimens.map(s=>el('option',{value:s.id,text:s.name})));$('uvSpec').value=sp?.id||'';
  $('uvTrunc').replaceChildren(...cls.model.truncations.map(t=>el('option',{value:String(t),text:'degree '+t})));$('uvTrunc').value=String(st.T);
  $('uvRange').value=st.range;
  const off=cls.readiness!=='supported';
  paintSeg('uvSrc',st.src,()=>off);paintSeg('uvTf',st.tf,()=>off);paintSeg('uvNorm',st.norm,()=>off);paintSeg('uvCmp',st.cmp,()=>off);
  const L=$('uvLevel');L.max=String(cls.levels.max);L.value=String(st.n);L.disabled=off;
  $('uvLevelOut').textContent='n = '+st.n+' · N = '+U.returnTime(cls,st.n);
  for(const id of ['uvBack','uvStep','uvPlay','uvReset','uvTrunc'])$(id).disabled=off;
  $('uvBack').disabled=off||st.n<=0;$('uvStep').disabled=off||st.n>=cls.levels.max;
  $('uvNote').textContent=noteText(cls);
  const blocked=$('uvBlocked'),valid=sp?U.validateSpecimen(cls,sp):{ok:false,reason:'No specimen recorded.'};
  if(off||!valid.ok){blocked.hidden=false;blocked.replaceChildren(el('b',{text:'Not available in the viewer'}),el('p',{text:off?cls.reason:valid.reason}),el('p',{class:'uv-note',text:'Reference values below are shown with their provenance only; no field is computed, so no measured values are displayed.'}));cancel();frame=null;prev=null;root.dataset.ready='unsupported';}
  else{blocked.hidden=true;root.dataset.ready='0';}
  if(url)writeURL(false);
  legend();diagnostics();paint();deltaPanel();
  if(!off&&valid.ok)schedule(0);
}
function noteText(cls){
  return 'd = '+cls.criticalDegree+' (critical degree) · m = '+cls.repetition+' (repetition) · p = '+cls.basePeriod+' (base return period) · n = cascade level · N = p·mⁿ. '+
    'Native and fixed-point model are different data sources. Raw: S = 1; scale only: |S| = |α|⁻ⁿ (rotation kept); aligned: S = α⁻ⁿ (rotation arg S removed, never animated). '+
    'Colour: log₁₀|derivative| on one fixed shared scale; a critical zero is drawn at the floor '+U.FLOOR+' and counted; gray marks guard/escape/overflow.';
}
const deg=a=>(X.arg(a)*180/Math.PI).toFixed(3)+'°';
const fc=(a,d=9)=>a?X.format(a,d):'—';
function diagnostics(){
  const cls=clsOf(),sp=spOf(),rows=[];
  const add=(k,v,warn)=>rows.push([k,v,warn]);
  add('Class',cls.name+' · '+cls.id);
  add('d · m · p · n','d = '+cls.criticalDegree+', m = '+cls.repetition+', p = '+cls.basePeriod+', n = '+st.n);
  add('N = p·mⁿ',String(U.returnTime(cls,st.n)));
  add('Readiness',cls.readiness+(cls.reason?' — '+cls.reason:''),cls.readiness!=='supported');
  add('Reference α',fc(cls.alpha.value)+' · |α| '+X.abs(cls.alpha.value).toPrecision(8)+' · arg '+deg(cls.alpha.value));
  add('α provenance',cls.alpha.provenance+' ['+cls.alpha.source+']');
  add('Reference δ',fc(cls.delta.value)+' — display only');
  add('δ provenance',cls.delta.provenance+' ['+cls.delta.source+']');
  if(cls.derivedFrom)add('Derived',cls.derivedFrom.note);
  if(cls.readiness==='supported'&&sp){
    add('Specimen','c = '+fc(sp.c.value,14)+(sp.c.uncertainty?' (±'+sp.c.uncertainty+')':'')+' ['+sp.c.source+']');
    const sc=scales(cls,sp),row=sc.rows[st.n];
    add('Measured αₙ = Dₙ₋₁/Dₙ',st.n&&row.alpha?fc(row.alpha)+' · |α| '+X.abs(row.alpha).toPrecision(8)+' · arg '+deg(row.alpha):st.n?'not finite':'— (n = 0)');
    add('Dₙ = f^N(0)',row.ok?fc(row.D,10):'not finite / out of range',!row.ok);
    add('Convention check',sc.check.detail,sc.check.status!=='consistent');
    const ia=U.impliedAlpha(cls,st.T);
    add('Model-implied α',fc(ia)+' (= 1/g^(m−1)(1) from seeded coefficients; not an independent extraction)');
    const r=residual(cls,st.T);
    add('Fixed-point residual','sup '+r.sup.toExponential(2)+' · RMS '+r.rms.toExponential(2)+' on |u| ≤ '+r.radius+' (coverage '+(100*r.coverage).toFixed(1)+'%, guard '+cls.model.guardRadius+', degree '+r.truncation+') · g(0) = '+fc(r.g0,6));
    add('Model',cls.model.provenance+(cls.model.certified?'':' · not certified'));
    if(active){const pl=plan();add('Source',pl.label);add('Frame S',fc(pl.S,8)+' · |S| '+X.abs(pl.S).toPrecision(6)+' · rotation arg S '+deg(pl.S)+' · from '+pl.alphaLabel);}
    if(frame&&frame.done){
      const g=frame.grid;add('Resolution',g.w+'×'+g.h+' samples · Δu = '+g.dx.toPrecision(3)+' · view width '+frame.cam.w.toPrecision(4));
      for(const [k,c] of Object.entries(frame.valid)){const t=g.w*g.h;add(k==='actual'?'Actual pixels':'Reference pixels','valid '+(100*c[0]/t).toFixed(1)+'% · critical '+c[1]+' · guard '+c[2]+' · non-finite '+c[3]);}
      if(frame.compare)add('Actual vs reference','RMS '+(Number.isFinite(frame.compare.rms)?frame.compare.rms.toFixed(4):'—')+' log₁₀ units on '+frame.compare.common+' common valid pixels · common coverage '+(100*frame.compare.coverage).toFixed(1)+'%',!(frame.compare.coverage>0));
    }
  }
  $('uvDiag').replaceChildren(...rows.map(([k,v,w])=>el('tr',{},el('td',{text:k}),el('td',w?{class:'warn',text:v}:{text:v}))));
}
function deltaPanel(){
  const box=$('uvDelta'),cls=clsOf(),sp=spOf();box.replaceChildren();
  box.append(el('p',{class:'uv-note',text:'Reference δ = '+fc(cls.delta.value)+' is shown with provenance only. A numerical candidate cascade (not a topological branch certificate) uses superstable centers cₙ (f_c^(mⁿ)(0) = 0, primitive period, closer to the accumulation parameter) and the ratios (cₙ₋₁ − cₙ₋₂)/(cₙ − cₙ₋₁). δ is never derived from α. Parameter-plane coupling is a future extension.'}));
  if(cls.readiness!=='supported'||!sp)return;
  const key=cls.id+'|'+sp.id,levels=cls.repetition===2?10:6;
  const show=r=>{box.append(el('p',{class:'uv-note',text:r.method+' · '+r.seed+'.'}));
    const t=el('table');for(const q of r.rows)t.append(el('tr',{},el('td',{text:'n='+q.n+' N='+q.N}),el('td',{text:fc(q.c,13)}),el('td',{text:q.delta?fc(q.delta,8):q.failure?'✕ '+q.failure:q.n?'—':''})));
    box.append(t,el('p',{class:r.failure?'uv-note warn':'uv-note',text:'Measured δ: '+(r.measured?fc(r.measured,8):'—')+(r.failure?' · stopped: '+r.failure:'')}));};
  if(deltaCache.has(key))show(deltaCache.get(key));
  else box.append(el('button',{type:'button',id:'uvMeasureDelta',text:'Measure δ from cₙ (up to n = '+levels+')',onclick:()=>{const r=U.measureDelta(cls,sp.c.value,{levels});deltaCache.set(key,r);deltaPanel();}}));
}

/* ---------- entry points ---------- */
window.UniversalityView={enter:s=>enter(s),exit:()=>exit(true),link,active:()=>active,state:()=>st&&JSON.parse(JSON.stringify(st)),frame:()=>frame&&{id:frame.id,done:frame.done,grid:frame.grid,compare:frame.compare||null,valid:frame.valid,hash:frame.done?fingerprint():null},load};
function fingerprint(){let h=2166136261;for(const f of Object.values(frame.fields))for(let i=0;i<f.values.length;i++){const v=f.flags[i]===FLAG.VALID?Math.round(f.values[i]*1e4):-999999-f.flags[i];h=Math.imul(h^v,16777619)>>>0;}return h;}
document.getElementById('universality-view-entry')?.addEventListener('click',async e=>{e.preventDefault();await load();enter(defaults(registry.classes[0]),{push:true});});
addEventListener('popstate',()=>{syncFromURL().catch(e=>console.warn('Universality view:',e));});
addEventListener('pagehide',()=>{pause();cancel();});
if(new URLSearchParams(location.search).has('uv'))syncFromURL().catch(e=>{console.warn('Universality view:',e);});
})();

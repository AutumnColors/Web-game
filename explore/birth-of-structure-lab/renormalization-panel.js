/* Renormalization circle: step the dynamics f ↦ G₁ ↦ G₂ … in the main viewer, for every dynamical plane.

     time  – Return map, space + time (default): Gₙ(w) = Aₙ [f^N(q + w/Aₙ) − q], N = p·mⁿ. The renderer iterates Gₙ itself in
             the w-plane; one iteration is N native evaluations (polynomials: engine.js sampleReturnMap through cfg.returnMap,
             kernel families: family-kernels.js through cfg.renorm).
     space – Space only: Hₙ(w) = Aₙ [f(q + w/Aₙ) − q]. f's own renderer with the camera at z = q + w/Aₙ; the clock is f's.

   The screen keeps its window in w, so a step changes the map and not the framing. What a family offers (critical points,
   return maps, α classes, reasons for refusing) comes from renormalization-adapters.js; this file never names a family's
   mathematics. Scale sources: automatic (a class of shared/universality/classes.json that fits order, multiplier and symmetry
   and is checked on this orbit), a chosen class, measured Aₙ = D₀/Dₙ, or a typed α. */
(()=>{
'use strict';
const R=window.RenormalizationMath,T=window.RenormalizationAdapters,FK=window.FamilyKernels,FL=window.FractalLab,{C}=R;
const dictionaryURL=new URL('../../shared/universality/classes.json',document.currentScript.src).href;
let registry=null,saved=null,loading=null,loadError='';
function loadRegistry(){
  // the registry builder may be loaded after this file: wait for the page's scripts before giving up on it
  const ready=()=>window.UniversalityReturnField||document.readyState==='complete'?Promise.resolve():new Promise(r=>addEventListener('load',r,{once:true}));
  if(!loading)loading=fetch(dictionaryURL).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(d=>ready().then(()=>{loadError='';registry=window.UniversalityReturnField.buildRegistry(d);saved=d;choice={key:''};return registry;})).catch(e=>{loadError=e.message;loading=null;throw e;});
  return loading;
}
const fresh=()=>({n:0,p:1,path:null,raw:false,preset:null,m:2,ownM:false,source:'auto',center:null,A:C(1),map:'',layer:null});
// raw: level 0 is f itself although a base return p > 1 is selected (known cascades). It holds at every level, so Previous leads
// back to f; only choosing p explicitly turns it off, and level 0 is then the base return f^p.
const state={...fresh(),key:'',system:'',mode:'time',manual:null,countSteps:false,rings:false,diagnostics:false};
let refresh=null,playing=0,picking=null;   // refresh redraws the open panel when the viewer changes underneath it
const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
const fmt=(z,d=10)=>R.format(z,d);
const sub=k=>String(k).replace(/\d/g,x=>'₀₁₂₃₄₅₆₇₈₉'[x]);
const sup=k=>String(k).replace(/\d/g,x=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]);

/* ---------- the system on screen ---------- */
let cached={key:null,value:null};
const capability=()=>Capabilities.resolve(cfg,'tool:renormalization');
function adapter(){
  if(!supported())return null;
  const key=cfg.fractal==='julia'?JSON.stringify(['julia',cfg.juliaPower,cfg.seed.re,cfg.seed.im,cfg.degreeLens,cfg.degreeAngle]):cfg.fractal==='exponential'?JSON.stringify([cfg.expFamily,cfg.expLambda,cfg.expN,cfg.expA]):FK.SPACES[cfg.fractal]?.kind==='dynamical'?FK.returnKey(cfg)+(cfg.relativeBranch||0):'';
  const full=key+'|'+state.center;
  if(cached.key!==full)cached={key:full,value:key?T.resolveCenter(cfg,state.center):null};
  return cached.value;
}
function supported(){return Capabilities.available(cfg,'tool:renormalization');}
const center=()=>adapter()?.center(state.center)||null;
const mode=()=>adapter()?.modes.includes(state.mode)?state.mode:'space';
const composed=(n=state.n,p=state.p,how=mode())=>how==='time'&&(n>0||p>1&&!state.raw);
const fibClock=()=>{
  const k=pathClockFor(cfg);if(k)return k.rule==='fibonacci'?k:null;
  const f=saved?.mandelbrotPoints?.find(e=>e.id==='fibonacci');
  return f&&cfg.fractal==='julia'&&cfg.juliaPower===2&&cfg.seed.re===f.center.re&&cfg.seed.im===0?
    {rule:'fibonacci',p:1,q:2,maxLevel:f.action.periods.length+1,degree:2,re:cfg.seed.re,im:0}:null;
};
const activeMap=()=>cfg.fractal==='julia'?cfg.returnMap:FK.returnOf(cfg);

/* ---------- recursive domains (quadratic Cartesian Julia) ---------- */
let domainSession=null;
const domainSupported=()=>cfg.fractal==='julia'&&cfg.juliaPower===2&&(!cfg.degreeLens||cfg.degreeLens==='complex')&&coordOf(cfg)==='cartesian'&&cfg.mode!=='compare'&&pathClockFor(cfg)?.rule!=='golden';
const domainCurrent=()=>domainSession?.levels[domainSession.index];
const domainBoundarySupported=c=>c.im===0&&c.re>-2&&c.re<-1;
function domainMatches(){
  const d=domainCurrent(),r=cfg.returnMap,k=domainSession?.seed;
  return !!d&&domainSupported()&&cfg.seed.re===k.re&&cfg.seed.im===k.im&&(d.period?r?.period===d.period&&r.scale.re===d.radius&&r.scale.im===0:!r);
}
function domainCancel(){if(domainSession?.worker){domainSession.worker.terminate();domainSession.worker=null;}if(domainSession){domainSession.busy=false;domainSession.job++;}}
function domainDrop(){domainCancel();domainSession=null;needDraw=true;}
function domainApply(){
  const d=domainCurrent(),c=clone(cfg);if(!d)return;
  c.returnMap=d.period?{c:{...c.seed},degree:2,period:d.period,scale:C(d.radius)}:null;
  // The vector boundary uses higher precision than the native return map.
  // Bound the native work per pixel as the measured return time grows.
  if(domainSession.method==='boundary')c.iter=d.period?Math.min(domainSession.savedCfg.iter||400,Math.max(1,Math.floor(800/d.period))):domainSession.savedCfg.iter;
  c.renorm=null;if(!allowedFor(c,c.mode)||c.mode==='none')c.mode='escape';c.polar=c.logPolar=c.bottcher=false;
  cancelSpatialCameraMotion();
  applyConfig(c,{cx:0,cy:0,w:2.35*(d.period?1:d.radius)*Math.max(1,Wd/Hd),a:0});
  window.labEscapeTimeScale=1;needDraw=true;
}
function domainStart(){
  if(!domainSupported()||blocked())return false;
  stopPlaying();const savedCfg=clone(cfg),savedCamera={...view};
  const boundary=domainBoundarySupported(cfg.seed);
  domainSession={seed:{...cfg.seed},savedCfg,savedCamera,levels:[DomainRenormalization.disk(boundary?1:.05)],index:0,method:boundary?'boundary':'sampled',ready:!boundary,busy:false,solid:true,outline:true,dynamics:true,job:0,notice:''};
  domainApply();return true;
}
function domainExit(){
  const d=domainSession;if(!d)return;refresh=null;domainDrop();
  applyConfig(d.savedCfg,d.savedCamera);needDraw=true;sync();
}
function domainInitBoundary(render){
  const s=domainSession;if(!s||s.busy||!domainMatches()||blocked())return;
  s.busy=true;s.notice='Constructing external-ray boundary…';render();
  try{
    const w=s.worker=new Worker('renormalization-domain-worker.js?v=2'),id=++s.job;
    const finish=error=>{if(domainSession!==s)return;domainCancel();s.notice=error||'';render();};
    w.onerror=()=>finish('Boundary worker failed; no domain accepted. Reset to retry.');
    w.onmessage=({data})=>{
      if(domainSession!==s||data.id!==id)return;
      if(!domainMatches()){domainDrop();render();return;}
      if(data.error){finish(data.error);return;}
      domainCancel();Object.assign(s,{levels:[data.domain],index:0,ready:true,notice:''});
      domainApply();render();
    };
    w.postMessage({id,c:s.seed,method:'boundary',init:true});
  }catch(e){domainCancel();s.notice=String(e.message||e);render();}
}
function domainStep(render){
  const s=domainSession;if(!s||!s.ready||s.busy||!domainMatches()||blocked())return;
  if(s.index+1<s.levels.length){s.index++;domainApply();render();return;}
  if(s.levels.length>=16){s.notice='Session depth limit reached.';render();return;}
  s.busy=true;s.notice='Calculating first-return component…';render();
  try{
    const w=s.worker=new Worker('renormalization-domain-worker.js?v=2'),id=++s.job;
    const finish=error=>{if(domainSession!==s)return;domainCancel();s.notice=error||'';render();};
    w.onerror=()=>finish('Domain worker failed; no new level accepted.');
    w.onmessage=({data})=>{
      if(domainSession!==s||data.id!==id)return;
      if(!domainMatches()){domainDrop();render();return;}
      if(data.error){finish(data.error);return;}
      s.levels.push(data.domain);s.index++;domainCancel();s.notice='';domainApply();render();
    };
    const {image,imageSolid,...parent}=domainCurrent();w.postMessage({id,c:s.seed,parent,method:s.method});
  }catch(e){domainCancel();s.notice=String(e.message||e);render();}
}
function domainDraw(){
  if(!domainMatches())return;const d=domainCurrent(),s=domainSession,h=d.period?1:d.radius;
  ctx.save();
  // Hide only the dynamics when requested; never mask the exterior merely
  // because a boundary or fill is enabled.
  if(!s.dynamics){ctx.fillStyle='#0c141d';ctx.fillRect(0,0,Wd,Hd);}
  if(!s.ready||(!s.solid&&!s.outline)){ctx.restore();return;}
  if(d.method==='boundary'){
    ctx.beginPath();for(let i=0;i<d.vertices.length;i++){
      const p=toScreen(d.vertices[i][0]*h,d.vertices[i][1]*h);
      if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p);
    }
    ctx.closePath();
    if(s.solid){ctx.fillStyle=s.dynamics?'rgba(80,220,190,0.32)':'#50dcbe';ctx.fill();}
    if(s.outline){ctx.strokeStyle='#76f2d5';ctx.lineWidth=1.5*DPR;ctx.stroke();}
    ctx.restore();return;
  }
  const style=[s.solid,s.outline,s.dynamics].join('/');
  if(!d.image||d.imageSolid!==style){
    const cv=document.createElement('canvas'),n=d.size||257;cv.width=cv.height=n;const g=cv.getContext('2d'),im=g.createImageData(n,n);
    const on=(i,j)=>i>=0&&i<n&&j>=0&&j<n&&(d.mask?d.mask[j*n+i]:DomainRenormalization.inside(d,d.radius*(2*i/(n-1)-1),d.radius*(1-2*j/(n-1))));
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      if(!on(i,j))continue;
      const edge=s.outline&&(!on(i-1,j)||!on(i+1,j)||!on(i,j-1)||!on(i,j+1));
      if(edge)im.data.set([118,242,213,255],4*(j*n+i));
      else if(s.solid)im.data.set([80,220,190,s.dynamics?82:255],4*(j*n+i));
    }
    g.putImageData(im,0,0);d.image=cv;d.imageSolid=style;
  }
  const a=toScreen(-h,h),b=toScreen(h,h),c=toScreen(-h,-h),x=b[0]-a[0],y=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1];
  if([...a,x,y,u,v].every(Number.isFinite)){
    ctx.transform(x/d.image.width,y/d.image.width,u/d.image.height,v/d.image.height,a[0],a[1]);ctx.imageSmoothingEnabled=false;ctx.drawImage(d.image,0,0);
  }
  ctx.restore();
}
function mountDomain(root,options){
  const box=el('section');box.id='renormalization-panel';root.append(box);
  const add=(tag,id,text,parent=box)=>{const x=el(tag,text);if(id)x.id=id;parent.append(x);return x;};
  const button=(label,id,fn,parent=box)=>{const b=add('button',id,label,parent);b.type='button';b.className='opt';b.onclick=fn;return b;};
  const modeRow=add('div','renorm-mode');modeRow.setAttribute('role','group');modeRow.setAttribute('aria-label','Renormalization mode');
  const exit=how=>{domainExit();box.remove();if(how!==mode())change({mode:how});mount(root,options);};
  button('Space + Time','renorm-mode-time',()=>exit('time'),modeRow);button('Space only','renorm-mode-space',()=>exit('space'),modeRow);
  const selected=button('Domain + Time','renorm-mode-domain',()=>{},modeRow);selected.disabled=true;selected.classList.add('on');selected.setAttribute('aria-pressed','true');
  const help=add('small','renorm-domain-help');
  // A ray-defined boundary is automatic where supported. Other quadratic
  // parameters retain the sampled solver without a method picker.
  let radius=null,init=null;
  if(domainSession.method==='sampled'){
    const lbl=add('label','');lbl.append('Initial radius ');radius=add('input','renorm-domain-radius','',lbl);radius.type='number';radius.min='0.000000000001';radius.max='4';radius.step='any';radius.value=String(domainSession.levels[0].radius);
    init=button('New initial domain','renorm-domain-start',()=>{try{const d=DomainRenormalization.disk(Number(radius.value));domainCancel();Object.assign(domainSession,{levels:[d],index:0,notice:''});domainApply();render();}catch(e){domainSession.notice=e.message;render();}});
  }
  const read=add('small','renorm-domain-readout');read.setAttribute('aria-live','polite');
  const controls=add('div','renorm-controls');
  const prev=button('← Previous','renorm-domain-prev',()=>{const s=domainSession;if(!s||s.busy||!s.index)return;s.index--;s.notice='';domainApply();render();},controls);
  const next=button('Next level →','renorm-domain-next',()=>domainStep(render),controls);next.className='pill main';
  const reset=button('Reset domain','renorm-domain-reset',()=>{const s=domainSession;if(!s)return;domainCancel();s.index=0;s.notice='';if(!s.ready){domainInitBoundary(render);return;}domainApply();render();},controls);
  const vis=add('div','renorm-domain-visibility');vis.setAttribute('role','group');vis.setAttribute('aria-label','Domain visibility');
  function toggle(id,label,key){
    const wrapper=add('label','',undefined,vis),input=add('input',id,'',wrapper);input.type='checkbox';input.checked=domainSession[key];wrapper.append(' '+label);
    input.onchange=()=>{if(domainSession){domainSession[key]=input.checked;needDraw=true;render();}};return input;
  }
  const silhouette=toggle('renorm-domain-silhouette','Domain silhouette','solid');
  const outline=toggle('renorm-domain-outline','Domain boundary','outline');
  const dynamics=toggle('renorm-domain-dynamics','Julia dynamics','dynamics');
  const status=add('small','renorm-domain-status');status.setAttribute('role','status');
  function render(){
    if(!box.isConnected)return;const s=domainSession,d=domainCurrent();
    if(!s||!d){box.remove();mount(root,options);return;}
    read.textContent='Level '+d.level+' · '+(d.period?'Return '+d.period+' native steps · ':'Initial domain · ')+'radius '+d.radius.toExponential(5)+(d.ratio?' · window scale ×'+d.ratio.toPrecision(5):'')+' · '+s.levels.slice(1,s.index+1).map(x=>x.period).join(' → ');
    const boundary=s.method==='boundary';
    if(radius)radius.disabled=s.busy;
    silhouette.checked=s.solid;outline.checked=s.outline;dynamics.checked=s.dynamics;
    help.textContent=boundary?'Each step isolates the critical first-return domain. The boundary is numerical, not certified.':'Sampled first-return domains (ray boundary unavailable for this parameter).';
    if(!s.ready)read.textContent='Initial domain · '+(s.busy?'calculating…':'not yet available');
    const precision=boundary&&s.ready?(d.reference?'Refined parameter · ':'')+'76-digit arithmetic · '+d.boundarySamples+' boundary samples':'';
    const warning=s.dynamics&&(d.period||boundary&&s.ready)?'Julia dynamics: native double precision'+(boundary?' (may be unreliable at depth; capped iterations)':'')+'.':'';
    status.textContent=[s.notice,precision,warning].filter(Boolean).join(' · ');
    prev.disabled=s.busy||!s.index;next.disabled=s.busy||!s.ready;if(init)init.disabled=s.busy;reset.disabled=false;
  }
  refresh=render;render();
  if(domainSession&&!domainSession.ready&&!domainSession.busy&&!domainSession.notice)domainInitBoundary(render);
}
/* ---------- scale ---------- */
let choice={key:''};
function choices(p=state.p,m=state.m){
  if(fibClock())return {list:[],auto:null};
  const a=adapter(),q=center(),key=JSON.stringify([a?.system,q?.id,p,m,!!registry,!!state.path]);
  if(choice.key!==key){const list=a&&q&&(registry||a.model)?T.match(a,q,p,m,registry):[];choice={key,list,auto:T.automatic(state.path?list.filter(k=>k.evidence!=='provisional'):list)};}
  return choice;
}
// the source actually used: 'class:id', 'measured' or 'manual'
function resolve(source=state.source,p=state.p,m=state.m){
  if(fibClock())return 'measured';
  if(source!=='auto')return source;
  const k=choices(p,m).auto;return k?'class:'+k.id:'measured';
}
const classOf=(source,p,m)=>{const id=resolve(source,p,m);return id.startsWith('class:')?choices(p,m).list.find(k=>k.id===id.slice(6))||null:null;};
function scaleAt(n,o={}){
  const {source=state.source,p=state.p,m=state.m}=o;if(!n)return C(1);
  const id=resolve(source,p,m),k=classOf(source,p,m);
  if(id==='measured'){const a=adapter();if(!a?.run)throw Error('Nothing can be measured in this viewer. Choose Typed α and enter a value.');return T.measuredScale(a,center(),p,m,n,fibClock());}
  if(id.startsWith('class:')&&!k)throw Error('This class does not fit the critical order, multiplier or symmetry here.');
  if(!k&&!state.manual)throw Error('Type α first.');
  return R.scale('constant',{n,alpha:k?k.alpha:state.manual});
}
function periodAt(n,p=state.p,m=state.m){return T.period(p,m,n,R.MAX_RETURN,fibClock());}

const stepsNow=()=>state.raw&&!state.n?1:periodAt(state.n);

function blocked(){
  if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()||window.MandelbrotSpatial?.locked?.()||window.labTime?.state?.()){FL.toast('Stop the current journey or time playback first.');return true;}
  return false;
}
function setTimeScale(){
  let ts=1;if(state.countSteps&&supported()&&!activeMap()&&mode()==='space'&&(state.n||state.p>1&&!state.raw))try{ts=periodAt(state.n);}catch(e){}   // a return map already counts returns: never divided again
  if(window.labEscapeTimeScale!==ts){window.labEscapeTimeScale=ts;if(typeof repaint==='function'&&typeof base!=='undefined'&&base)repaint();needDraw=true;}
}

/* ---------- link: rl = mode~n~p~m~source~centre~α, then ~f when level 0 is f itself although p > 1 ---------- */
function writeLink(){
  const k=supported()&&!state.n&&state.preset?recognised():null,own=k?.id===state.preset&&k?k:null;   // the parameter itself selects these again
  const on=supported()&&(state.n||(own?state.p!==own.p||state.raw!==own.p>1||state.m!==own.m||state.center!==centreFor(own):state.p!==1||state.ownM||state.center)||state.source!=='auto'||state.mode!=='time');
  const text=on?[state.mode==='time'?'t':'s',state.n,state.p,state.m,state.source,state.center||'',state.source==='manual'?state.manual.re+','+state.manual.im:'',...(state.raw&&state.p>1?['f']:[])].join('~'):'';
  if((FL.hashParts.rl||'')!==text){FL.hashParts.rl=text;FL.writeHash();}
}
function parseLink(text){
  const v=String(text||'').split('~');if(!(v.length===7||v.length===8&&v[7]==='f')||!['t','s'].includes(v[0]))return null;
  const [n,p,m]=v.slice(1,4).map(Number),z=v[6]?FK.parseComplex(v[6]):null;
  if(![n,p,m].every(Number.isInteger)||n<0||p<1||p>R.MAX_RETURN||m<2||m>4096||!/^(auto|measured|manual|class:[a-z0-9:-]+)$/.test(v[4])||v[4]==='manual'&&!(z&&R.abs(z)>1)||!/^[\w.,+-]*$/.test(v[5]))return null;
  return {mode:v[0]==='t'?'time':'space',n,p,m,raw:v.length===8&&p>1,ownM:true,source:v[4],center:v[5]||null,...(z?{manual:C(z.re,z.im)}:{})};
}
let initial=parseLink(decodeURIComponent((location.hash.match(/(?:^#|&)rl=([^&]*)/)||[])[1]||''));
/* ---------- known accumulation points: exactly at one of them, q, p, m (and with them the class) are already selected ---------- */
let found={key:null,value:null};
function recognised(){const a=adapter(),key=a?a.system+!!registry:null;if(found.key!==key)found={key,value:T.recognised(a,registry,saved)};return found.value;}
const centreFor=k=>{const a=adapter();return !k.center||a.center(null)?.id===k.center?null:k.center;};
function applyPreset(){
  if(state.path)return;
  const k=recognised();
  if((k?.id||null)===state.preset||state.n||activeMap()||state.p>1&&!state.raw)return;
  if(k)Object.assign(state,{preset:k.id,p:k.p,raw:k.p>1,m:k.m,ownM:false,center:centreFor(k),source:'auto'});
  else Object.assign(state,{preset:null,p:1,raw:false,m:2,ownM:false,center:null,suggested:null});
}
const mapKey=r=>r?JSON.stringify([r.period,r.scale.re,r.scale.im,r.q?.re||0,r.q?.im||0]):'';
const near=(a,b)=>R.finite(a)&&R.abs(R.sub(a,b))<=1e-9*R.abs(b);
function adoptLink(l){
  const before={...state},r=activeMap();
  if(fibClock()&&(l.p!==fibClock().p||l.m!==2||l.source!=='measured'&&l.source!=='auto'))return false;
  Object.assign(state,l,{preset:recognised()?.id||null});
  const a=adapter();
  try{
    if(l.center&&!a?.centers.some(q=>q.id===l.center))throw Error();
    state.A=scaleAt(l.n);
    // the picture must be the one the link describes
    if(r?!(composed()&&periodAt(l.n)===r.period&&near(state.A,R.div(C(1),r.scale))):composed())throw Error();
    state.map=mapKey(r);return true;
  }catch(e){Object.assign(state,before);return false;}
}
/* A return map this panel did not set (older link, capture, history): find its level. */
function adoptMap(r){
  const N=r.period,A=R.div(C(1),r.scale),q=r.q||C(0);
  const a0=adapter(),at=a0?.centers.find(x=>R.abs(R.sub(x,q))<1e-9*Math.max(1,R.abs(q)));
  Object.assign(state,{mode:'time',raw:false,preset:recognised()?.id||null,center:at&&at!==a0.center()?at.id:!at&&a0?.rule?.regular?'p'+q.re+','+q.im:null});
  // A history entry or capture may have a return map without the panel's rl link.
  const path=fibClock()||pathClockFor(cfg);
  if(path){
    const {p}=path,m=path.rule==='fibonacci'?2:path.m;
    for(let n=0;n<=(path.maxLevel??14);n++){
      let t;try{t=periodAt(n,p,m);}catch(e){break;}if(t>N)break;if(t!==N)continue;
      for(const source of ['auto','measured'])try{
        if(near(scaleAt(n,{source,p,m}),A))return Object.assign(state,{p,m,n,source,A,ownM:true});
      }catch(e){ /* A measurement may be unavailable at a center. */ }
    }
  }
  if(fibClock())return Object.assign(state,{p:fibClock().p,m:2,raw:fibClock().p>1,n:0,source:'measured',A:C(1)});
  for(let p=1;p<=Math.min(64,N);p++)if(N%p===0)for(let m=2;m<=9;m++){
    let n=0,k=p;while(k<N){k*=m;n++;}if(k!==N||!n)continue;
    for(const source of ['auto','measured'])try{if(near(scaleAt(n,{source,p,m}),A))return Object.assign(state,{p,m,n,source,A,raw:p>1&&recognised()?.p===p});}catch(e){}
  }
  if(N<=64&&near(C(1),A))return Object.assign(state,{p:N,n:0,A});
  if(N>1&&N<=64&&R.abs(A)>1)return Object.assign(state,{p:1,m:N,n:1,source:'manual',manual:A,A});   // one step with α = 1/s
  Object.assign(state,{n:0,p:1,A:C(1)});
}

/* Keep the module consistent with the viewer: another system resets to f. */
function sync(){
  if(domainSession){if(domainMatches())return;domainDrop();refresh?.();}
  if(pathClockFor(cfg)?.rule==='golden'){
    if(state.path!=='golden'){stopPlaying();Object.assign(state,fresh(),{path:'golden',key:'',system:'',mode:'time',rings:false});initial=null;FL.hashParts.rl='';FL.writeHash();}
    setTimeScale();return;
  }
  const a=supported()?adapter():null,before=JSON.stringify([state.key,state.system,state.path,state.n,state.p,state.m,state.source,state.mode,state.A,state.center]);
  if(!a){cached={key:null,value:null};if(state.key||initial){initial=null;picking=null;Object.assign(state,fresh(),{key:'',system:'',mode:'time',rings:false});stopPlaying();writeLink();refresh?.();}setTimeScale();return;}
  if(a.key!==state.key){const linked=initial&&state.key===''; Object.assign(state,fresh(),{key:a.key,system:a.system});if(!linked)initial=null;stopPlaying();}
  const path=fibClock()||pathClockFor(cfg),pathKey=path?JSON.stringify(path):null;
  if(pathKey!==state.path){
    stopPlaying();
    Object.assign(state,fresh(),{system:a.system,path:pathKey});
    if(path)Object.assign(state,{p:path.p,m:path.rule==='fibonacci'?2:path.m,ownM:true,raw:path.p>1,mode:'time',...(path.rule==='fibonacci'?{source:'measured'}:{})});
  }
  const r=activeMap(),known=registry||loadError;
  if(initial&&known){const l=initial;initial=null;if(!adoptLink(l)&&r){adoptMap(r);state.map=mapKey(r);}}
  if(!initial){
    if(known)applyPreset();
    if(known&&!state.preset&&!state.ownM&&!state.n&&state.p===1&&!r&&state.suggested!==a.system+state.center){state.suggested=a.system+state.center;const q=center();state.m=q&&a.run?T.multiplier(a,q,registry):2;}
    if(composed()&&!r&&state.map){state.n=0;state.p=fibClock()?.p||1;state.raw=state.p>1&&!!fibClock();if(state.preset!==null)state.preset='';   // '': select again for the system now on screen
      state.A=C(1);stopPlaying();}   // the return map was dropped with its system
    if(a.system!==state.system){
      state.system=a.system;if(state.center&&!a.centers.some(q=>q.id===state.center))state.center=null;
      if(state.n&&mode()==='space')try{state.A=scaleAt(state.n);}catch(e){state.n=0;state.A=C(1);}   // a new parameter: same level, same camera
    }
    if(r&&mapKey(r)!==state.map&&known){adoptMap(r);state.map=mapKey(r);}
    if(!r){state.map='';state.layer=null;}
    writeLink();
  }
  setTimeScale();pick();
  if(JSON.stringify([state.key,state.system,state.path,state.n,state.p,state.m,state.source,state.mode,state.A,state.center])!==before)refresh?.();
}

/* ---------- coordinates ----------
   A frame is what the screen's coordinates v mean: v = w under a return map, v = z = q + w/A otherwise. */
const frame=()=>{const r=activeMap();return r?{map:true,q:r.q||C(0),A:R.div(C(1),r.scale)}:{map:false,q:center()||C(0),A:state.n?state.A:C(1)};};
const nativeOf=(f,v)=>f.map?R.C(f.q.re+R.div(v,f.A).re,f.q.im+R.div(v,f.A).im):C(v.re,v.im);
function nativePoint(v){return v?{...v,...nativeOf(frame(),v)}:v;}
function cameraBetween(cam,from,to){
  const same=(a,b)=>a.re===b.re&&a.im===b.im;
  if(from.map===to.map&&(from.map||same(from.q,to.q)&&same(from.A,to.A)))return {...cam};
  let c={...cam};
  if(!from.map){c.cx-=from.q.re;c.cy-=from.q.im;if(!same(from.A,C(1)))c=R.rescaleCamera(c,from.A,C(1));}   // z → w
  if(!to.map){if(!same(to.A,C(1)))c=R.rescaleCamera(c,C(1),to.A);c.cx+=to.q.re;c.cy+=to.q.im;}               // w → z
  return c;
}

/* One transition for steps, previous, reset, a new α, mode, centre, base period or multiplier. */
function change(patch){
  if(domainSession)return 'Exit Domain + Time before changing the ordinary renormalizer.';
  if(pathClockFor(cfg)?.rule==='golden')return 'Use the paired Siegel controls for this golden parameter.';
  if(!supported())return capability().reason;
  if(blocked())return 'blocked';
  sync();
  const a=adapter();if(!a)return capability().reason||'No dynamics to renormalize in this plane.';
  const fib=fibClock();
  if(fib&&(('p' in patch&&patch.p!==fib.p)||('m' in patch&&patch.m!==2)||('source' in patch&&!['auto','measured'].includes(patch.source))))return 'This Julia set carries the Fibonacci clock from Path Finder; scaling is measured.';
  const next={n:state.n,p:state.p,m:state.m,source:state.source,center:state.center,mode:state.mode,manual:state.manual,...patch,ownM:state.ownM||'m' in patch,raw:'raw' in patch?patch.raw:!('p' in patch)&&state.raw},keep={...state};
  const from=frame(),f0=!from.map&&!state.n;
  Object.assign(state,{center:next.center,manual:next.manual});   // the adapter and the typed α are read from the state below
  const fail=t=>{Object.assign(state,keep);return t;};
  const now=adapter(),q=center(),how=now.modes.includes(next.mode)?next.mode:'space';
  const active=next.n>0||how==='time'&&next.p>1&&!next.raw;
  let B,N;
  try{
    if(active&&!q)throw Error(now.reason||'Choose a centre first.');
    N=periodAt(next.n,next.p,next.m);B=scaleAt(next.n,next);
  }catch(e){return fail(e.message);}
  const maps=how==='time'&&active;
  if(maps&&N>now.maxPeriod)return fail('The return map is limited to '+now.maxPeriod+' iterations per step here; this level needs '+N+'.');
  const cartesian=coordOf(cfg)==='cartesian';
  if(!cartesian&&(active||from.map||state.n))if(!(cfg.fractal==='julia'&&maps&&!state.n))return fail('Renormalization uses Cartesian coordinates. Switch the coordinate system in Layers first.');
  const to={map:maps,q:q||C(0),A:next.n?B:C(1)};
  const cam=!cartesian?{cx:0,cy:0,w:3.6,a:0}:f0&&!maps&&!next.n?{...view}:cameraBetween(view,from,to);
  if(!(cam.w>0)||!Number.isFinite(cam.cx+cam.cy+cam.w))return fail('The renormalized camera is not finite.');
  if(!maps&&active&&cam.w<precisionWidth(cam))return fail('Space only would magnify f beyond double precision here.');
  const c=clone(cfg);if(fib)c.pathClock=fib;c.returnMap=null;c.renorm=null;
  if(maps&&cfg.fractal==='julia')c.returnMap={c:{...cfg.seed},degree:cfg.juliaPower,period:N,scale:R.div(C(1),B)};
  else if(maps)c.renorm={key:FK.returnKey(cfg),period:N,q:C(q.re,q.im),scale:R.div(C(1),B)};
  // refuse a window the target plane cannot hold: clamping it would lose the position
  const e=engineOf(c),wide=Math.max(1,Wd/Hd),most=Math.max(2.2*(e.span||4)*wide,(e.maxW||0)*(maps?wide:1));
  if(active&&(cam.w>most*(1+1e-9)||Math.abs(cam.cx-e.hx)>e.bx||Math.abs(cam.cy-e.hy)>e.by))return fail('This window lies outside the plane of '+(maps?'the return map':'f')+'. Zoom in or move closer to q first.');
  // Layers with no return-map definition (distance, coherence, …) fall back, then restore when returning to f.
  let note='',layer=state.layer;
  const allowed=v=>cfg.fractal==='julia'?RETURN_MAP_LAYERS.includes(v):FK.RETURN_LAYERS.has(v);
  if(cfg.mode==='firstReturn'&&!FibonacciReturn.spec(c)){c.mode='escape';layer=null;}
  else if(maps&&cfg.mode!=='firstReturn'&&!allowed(cfg.mode)){layer=cfg.mode;c.mode=cfg.fractal==='julia'?'escape':FK.returnLayer(cfg.fractal);note='The '+modeOf(cfg.mode).t+' layer describes f itself, not its return map; showing '+modeOf(c.mode).t+'.';}
  else if(!maps&&layer){if(from.map)c.mode=layer;layer=null;}
  const point=pin?nativeOf(from,pin):null,digits=pin?.d;
  cancelSpatialCameraMotion();
  Object.assign(state,{...next,A:to.A,layer});
  const same=JSON.stringify([c.returnMap,c.renorm])===JSON.stringify([cfg.returnMap||null,cfg.renorm||null])&&JSON.stringify(cam)===JSON.stringify({...view});
  if(!same){
    applyConfig(c,cam);
    if(point){const w=to.map?R.mul(R.sub(point,to.q),to.A):point;if(R.finite(w)&&R.abs(w)<1e6*view.w)pin={re:w.re,im:w.im,d:digits,r:classify(w.re,w.im,eng)};}   // the pin stays on the same point of the native plane
    if(Math.abs(view.w/cam.w-1)>1e-9||Math.hypot(view.cx-cam.cx,view.cy-cam.cy)>1e-6*cam.w)note='The camera reached the viewer’s limit, so the window changed.';
  }
  state.map=mapKey(activeMap());setTimeScale();writeLink();needDraw=true;
  return note;
}
// a documented accumulation point: only on request
function openKnown(k){
  if(blocked())return 'blocked';
  const c=clone(cfg);c.pathClock=null;c.returnMap=null;c.renorm=null;c.polar=c.logPolar=c.bottcher=false;c.relativeBranch=0;
  if(k.seed)c.seed={re:k.seed.re,im:k.seed.im};
  else{const f=FK.SPACES[cfg.fractal].family;c.fk[f]=FK.normalized(f,{...c.fk[f],...k.params});}
  cancelSpatialCameraMotion();applyConfig(c,{cx:0,cy:0,w:k.w,a:0});
  Object.assign(state,fresh(),{center:k.center||null,p:1,m:k.m,ownM:k.m!==2});sync();
  const q=center();if(q)Object.assign(view,{cx:q.re,cy:q.im,w:k.w,a:0});
  dirty=true;needDraw=true;
  return k.p>1?change({p:k.p}):(writeLink(),'');
}

/* ---------- playback: next level once the current picture has settled ---------- */
function stopPlaying(){if(playing){clearTimeout(playing);playing=0;refresh?.();}}
function play(say=()=>{}){
  if(playing){stopPlaying();return;}
  if(!supported()){const why=capability().reason;say(why);return why;}
  let shown=0;
  const step=()=>{
    if(!settled()){shown=0;playing=setTimeout(step,150);return;}
    if(!shown){shown=1;playing=setTimeout(step,1300);return;}
    shown=0;const n=state.n,r=change({n:n+1});
    if(r==='blocked'||state.n===n){playing=0;if(r!=='blocked'){say(r);FL.toast('Playback stopped at level '+n+'. '+r,3600);}refresh?.();return;}
    refresh?.();playing=setTimeout(step,150);
  };
  playing=setTimeout(step,10);
  refresh?.();   // the button turns into Pause at once
}

/* ---------- centre from the picture ---------- */
function startPick(close){
  picking={pin};close?.();needDraw=true;
  FL.toast(adapter()?.rule?.regular||cfg.fractal==='exponential'?'Tap the point to renormalize about.':'Tap near a critical point.',4000);
}
function pick(){
  if(!picking||pin===picking.pin)return;
  const at=pin;picking=null;needDraw=true;if(!at)return;
  const z=nativePoint(at),a=adapter();let id;
  if(a.rule?.regular||cfg.fractal==='exponential')id='p'+z.re+','+z.im;
  else{const b=T.adapter(cfg,{near:C(z.re,z.im)}),q=b?.nearest(C(z.re,z.im));if(!q){FL.toast('No finite critical point here.');return;}id=q.id;}
  const r=change({center:id});if(r!=='blocked')FL.toast(r||'Centre q = '+fmt(center(),8),3000);refresh?.();
}
// return radii |Dₖ| about the centre, and the critical points while one is being chosen
function draw(){
  if(domainSession){domainDraw();return;}
  if(pathClockFor(cfg)?.rule==='golden')return;
  if(!supported()||coordOf(cfg)!=='cartesian'||!picking&&!state.rings)return;
  const a=adapter(),q=center(),f=frame(),place=z=>{const v=f.map?R.mul(R.sub(z,f.q),f.A):z;return toScreen(v.re,v.im);};
  ctx.save();ctx.lineWidth=DPR;
  if(state.rings&&q&&a.run){
    const [x,y]=place(q);ctx.strokeStyle='#ffe597cc';ctx.setLineDash([4*DPR,3*DPR]);
    for(const r of rows()){if(!r.D)continue;const px=R.abs(r.D)*(f.map?R.abs(f.A):1)*Wd/view.w;if(px<3||px>Math.hypot(Wd,Hd)+Math.hypot(x,y))continue;ctx.beginPath();ctx.arc(x,y,px,0,2*Math.PI);ctx.stroke();}
    ctx.setLineDash([]);
  }
  if(picking)for(const c of a.centers){const [x,y]=place(c);ctx.strokeStyle='#000';ctx.lineWidth=4*DPR;for(const pass of [0,1]){ctx.beginPath();ctx.arc(x,y,9*DPR,0,2*Math.PI);ctx.moveTo(x-4*DPR,y);ctx.lineTo(x+4*DPR,y);ctx.moveTo(x,y-4*DPR);ctx.lineTo(x,y+4*DPR);ctx.stroke();ctx.strokeStyle=c.id===q?.id?'#ffe597':'#7fe0ff';ctx.lineWidth=1.6*DPR;}}
  ctx.restore();
}
let measured={key:''};
function rows(){
  const a=adapter(),q=center();if(!a?.run||!q)return [];
  const key=JSON.stringify([a.system,q.id,state.p,state.m,fibClock()]);
  if(measured.key!==key){const fib=fibClock(),top=fib?fib.maxLevel:Math.floor(Math.log(Math.min(R.MAX_RETURN,4*a.maxPeriod)/state.p)/Math.log(state.m)+1e-9);measured={key,rows:T.displacements(a,q,state.p,state.m,Math.max(0,Math.min(14,top)),fib)};}
  return measured.rows;
}

/* ---------- pictures ---------- */
/* Left: phase of one step of the selected map on |Re w|, |Im w| ≤ 2r. Right, in both modes: points whose Gₙ-orbit stays in
   |w| ≤ 2r for 24 returns, the finite numerical restriction near q. r = 1 for polynomials, the size |D₀| of the critical value
   elsewhere. Work is sliced into short chunks and abandoned as soon as the state changes. */
function pictures(phase,small,active,done){
  const a=adapter(),q=center(),A=state.n?state.A:C(1),N=stepsNow(),steps=mode()==='time'?N:1,D=rows()[0]?.D,r=a.family==='polynomial'||!D||R.abs(D)<1e-9?1:R.abs(D);
  const S=Math.max(28,Math.min(112,Math.floor(1400/Math.sqrt(N)))),s=R.div(C(1),A),out=new Float64Array(4),limit=4*r*r;
  const [pg,sg]=[phase,small].map(c=>{c.width=c.height=S;const g=c.getContext('2d');g.fillStyle='#101624';g.fillRect(0,0,S,S);return g;}),pi=pg.createImageData(S,S),si=sg.createImageData(S,S);
  let i=0;
  const at=(img,k,x,y,z)=>{img.data[4*k]=x;img.data[4*k+1]=y;img.data[4*k+2]=z;img.data[4*k+3]=255;};
  function chunk(){
    if(!active())return;
    const end=performance.now()+8;
    for(;i<S*S&&performance.now()<end;i++){
      const wx=4*r*((i%S+.5)/S-.5),wy=4*r*(.5-(Math.floor(i/S)+.5)/S);let x=q.re+s.re*wx-s.im*wy,y=q.im+s.re*wy+s.im*wx;
      if(a.run(steps,x,y,out))at(pi,i,0,0,0);
      else{const v=R.mul(A,C(out[0]-q.re,out[1]-q.im)),m=R.abs(v)/r;if(!(m<1e6))at(pi,i,0,0,0);else{const h=(R.arg(v)/(2*Math.PI)+1)%1,b=Math.log2(Math.max(1e-300,m)),l=.38+.22*(b-Math.floor(b)),k=n=>{const t=(n+h*12)%12;return 255*(l-.9*Math.min(l,1-l)*Math.max(-1,Math.min(t-3,9-t,1)));};at(pi,i,k(0),k(8),k(4));}}
      let k=0,alive=wx*wx+wy*wy<=limit;
      for(;k<24&&alive;k++){if(a.run(N,x,y,out)){alive=false;break;}x=out[0];y=out[1];const v=R.mul(A,C(x-q.re,y-q.im));alive=v.re*v.re+v.im*v.im<=limit;}
      if(alive)at(si,i,250,214,120);else{const t=Math.sqrt(Math.min(1,k/24));at(si,i,10+90*t,18+130*t,40+190*t);}
    }
    pg.putImageData(pi,0,0);sg.putImageData(si,0,0);
    if(i<S*S){requestAnimationFrame(chunk);return;}
    pg.strokeStyle='#ffffff90';pg.setLineDash([3,3]);pg.beginPath();pg.arc(S/2,S/2,S/4,0,2*Math.PI);pg.stroke();pg.setLineDash([]);
    done?.();
  }
  requestAnimationFrame(chunk);
}
function graph(cv,data){
  const g=cv.getContext('2d');g.clearRect(0,0,cv.width,cv.height);if(!data?.points.length)return;
  for(const [column,color] of [[1,'#ffc961'],[2,'#5fede6']]){g.beginPath();g.strokeStyle=color;g.lineWidth=3;g.setLineDash(column===1?[7,5]:[]);for(const p of data.points)g.lineTo(200+190*p[0],108-84*Math.max(-1.3,Math.min(1.3,p[column])));g.stroke();}
}

/* ---------- panel ---------- */
const CSS='#renormalization-panel{display:grid;gap:9px}#renormalization-panel [hidden]{display:none!important}#renormalization-panel .renorm-row{display:grid;gap:5px;font-size:13px}#renormalization-panel select,#renormalization-panel input:not([type=checkbox]){width:100%;box-sizing:border-box;min-height:40px;padding:8px;background:#18232d;color:white;border:1px solid #ffffff30;border-radius:8px;font:inherit}'
  +'#renorm-mode{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:12px;background:#18232d}#renorm-mode button{min-height:44px;width:100%;margin:0;text-align:center}#renormalization-panel button:disabled{opacity:.45}'
  +'#renorm-readout{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0;font-size:13px}#renorm-readout dd{margin:0;text-align:right;font-variant-numeric:tabular-nums;font-weight:600;overflow-wrap:anywhere}'
  +'#renorm-domain-visibility{display:flex;flex-wrap:wrap;gap:2px 12px;font-size:13px}#renorm-domain-visibility label{display:flex;align-items:center;gap:4px;min-height:32px;white-space:nowrap}'
  +'#renorm-controls{display:grid;grid-template-columns:1fr 1fr;gap:6px}#renorm-controls button{min-height:44px;margin:0;text-align:center}#renormalization-panel details{border-top:1px solid #ffffff28;padding-top:7px}#renormalization-panel summary{cursor:pointer;min-height:28px}#renormalization-panel details>div{display:grid;gap:8px;padding-top:6px}#renormalization-panel table{width:100%;font-size:12px;border-collapse:collapse;font-variant-numeric:tabular-nums}#renormalization-panel :is(td,th){text-align:right;padding:2px 0 2px 8px;font-weight:400}#renormalization-panel :is(td,th):first-child{text-align:left;padding-left:0}#renormalization-panel th{opacity:.7}';
function mount(root,{close,alphaGrid}={}){
  refresh=null;sync();
  if(!document.getElementById('renorm-style')){const st=el('style',CSS);st.id='renorm-style';document.head.append(st);}
  if(pathClockFor(cfg)?.rule==='golden'){SiegelPanel.mount(root);return;}
  if(domainMatches()){mountDomain(root,{close,alphaGrid});return;}
  const box=el('section');box.id='renormalization-panel';root.append(box);
  const first=adapter();if(!first){box.append(el('small',capability().reason||'Renormalization is unavailable in this plane.'));return;}
  const add=(tag,id,text,parent=box)=>{const x=el(tag,text);if(id)x.id=id;parent.append(x);return x;};
  const button=(label,id,fn,parent,cls='opt')=>{const b=add('button',id,label,parent);b.type='button';b.className=cls;b.onclick=fn;return b;};
  const fold=(id,title)=>{const d=add('details',id),s=el('summary',title),body=el('div');d.append(s,body);return {d,body,s};};
  const status=el('small');status.id='renorm-status';status.setAttribute('role','status');
  const say=r=>{if(r!=='blocked')status.textContent=r||'';render();},run=patch=>say(change(patch));

  const head=add('small','renorm-map');
  const at=add('small','renorm-at-known');at.hidden=true;
  // mode
  const modeBox=add('div');modeBox.className='renorm-row';const title=add('span','renorm-mode-title','Renormalization mode',modeBox),modeRow=add('div','renorm-mode','',modeBox);modeRow.setAttribute('role','group');modeRow.setAttribute('aria-labelledby',title.id);
  const modeHelp=add('small','renorm-mode-help','',modeBox),reason=add('small','renorm-reason','',modeBox);
  const modes=[['time','Space + Time','Compose the function and rescale its geometry.'],['space','Space only','Magnify the geometry without changing the dynamical clock.']].map(([value,label,help])=>({value,help,b:button(label,'renorm-mode-'+value,()=>{if(mode()!==value)run({mode:value});},modeRow)}));
  if(domainSupported())button('Domain + Time','renorm-mode-domain',()=>{if(domainStart()){box.remove();mountDomain(root,{close,alphaGrid});}},modeRow);
  // status
  const readout=add('dl','renorm-readout'),cells={};
  for(const [key,label] of [['level','Level'],['scale','Spatial scale'],['time','Return time'],['steps','Iterations per step'],['order','Critical order'],['alpha','α'],['measured','Measured α']]){add('dt','',label,readout);const v=add('dd','','',readout);v.dataset.readout=key;cells[key]=v;}
  // levels
  const sequence=add('small','renorm-sequence');
  const baseReturn=button('Show base return','renorm-base',()=>{stopPlaying();run({n:0,raw:false});});
  const controls=add('div','renorm-controls');
  const back=button('← Previous','renorm-undo',()=>{stopPlaying();run({n:state.n-1});},controls),fwd=button('Next level →','renorm-step',()=>{stopPlaying();run({n:state.n+1});},controls,'pill main');
  const playB=button('Play','renorm-play',()=>play(say),controls),reset=button('Reset to f','renorm-reset',()=>{stopPlaying();
    const path=fibClock()||pathClockFor(cfg),k=path||state.preset&&recognised();
    run(k?{n:0,p:k.p,raw:k.p>1,...(path?{m:path.rule==='fibonacci'?2:path.m,source:path.rule==='fibonacci'?'measured':'auto'}:{})}:{n:0,p:1});
  },controls);
  back.setAttribute('aria-label','Previous level');fwd.setAttribute('aria-label','Next level');
  box.append(status);
  const firstBox=add('div','renorm-first-return'),firstButton=button('First return · show domains','renorm-first-return-open',()=>{
    stopPlaying();const d=FibonacciReturn.spec(cfg);if(!d)return;
    applyConfig({...cfg,mode:'firstReturn'},{cx:0,cy:0,w:2.12*d.uRadius*Math.max(1,Wd/Hd),a:0});close?.();
  },firstBox),firstLegend=add('small','renorm-first-return-legend','',firstBox);
  firstBox.style.cssText='gap:5px';firstBox.hidden=true;
  // centre and scale
  const centreRow=add('label');centreRow.className='renorm-row';centreRow.append('Critical centre q');const centre=add('select','renorm-center','',centreRow);centre.setAttribute('aria-label','Critical centre');
  const pickB=button('Choose on the picture','renorm-pick',()=>startPick(close));
  const srcRow=add('label');srcRow.className='renorm-row';srcRow.append('Universality class / α');const src=add('select','renorm-source','',srcRow);src.setAttribute('aria-label','Renormalization scale source');
  const manualRow=add('label');manualRow.className='renorm-row';manualRow.append('Typed α');const manual=add('input','','',manualRow);manual.type='text';manual.setAttribute('aria-label','Typed alpha');
  const source=add('small','renorm-source-note');
  const cascade=add('div');cascade.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px';
  const num=(label,name,min)=>{const l=add('label','','',cascade);l.className='renorm-row';l.append(label);const i=add('input','','',l);i.type='number';i.min=String(min);i.max=String(min===1?R.MAX_RETURN:4096);i.step='1';i.setAttribute('aria-label',name);return i;};
  const pIn=num('Base return p','Base return time p',1),mIn=num('Multiplier m','Repetition m',2),timeNote=add('small','renorm-time-note');
  const knownFold=fold('renorm-known','Known accumulation points');
  // pictures
  const pics=add('div');pics.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px';
  const pic=(id,label,text)=>{const f=add('figure','','',pics);f.style.cssText='margin:0;display:grid;gap:3px;justify-items:center';const c=add('canvas',id,'',f);c.width=c.height=112;c.setAttribute('aria-label',label);c.style.cssText='width:100%;max-width:136px;aspect-ratio:1;border-radius:8px;background:#000';return [c,add('small','',text,f)];};
  const [phase,phaseLabel]=pic('renorm-portrait','Phase portrait of one step',''),[small]=pic('renorm-small-julia','Small Julia set of the restricted return map','Small Julia set · local return');
  const pictureNote=add('small','renorm-picture-note');
  // diagnostics
  const {d:diag,body}=fold('renorm-diagnostics','Diagnostics');diag.open=state.diagnostics;diag.ontoggle=()=>{state.diagnostics=diag.open;if(diag.open)diagnose();};
  const formula=add('output','renorm-formula','',body);formula.style.cssText='font:12px ui-monospace,monospace;overflow-wrap:anywhere;white-space:pre-wrap';
  const table=add('table','renorm-returns','',body),evidence=add('small','renorm-probe','',body),plot=add('canvas','renorm-plot','',body);plot.width=400;plot.height=220;plot.style.cssText='width:100%;background:#101d2c;border-radius:10px';plot.setAttribute('aria-label','Normalized return compared with the stored universal function');
  const plotNote=add('small','','Gold dashed: stored universal function g. Turquoise: normalized return Ĝ(u) = [f^N(q + Dₙu) − q]/Dₙ, real part on −1 ≤ u ≤ 1.',body);
  const check=(id,label,text,get,set)=>{const l=add('label','','',body);l.style.cssText='display:flex;gap:8px;align-items:center;font-size:13px';const i=add('input',id,'',l);i.type='checkbox';i.checked=get();i.setAttribute('aria-label',label);i.onchange=()=>set(i.checked);l.append(text);return {l,i};};
  const rings=check('renorm-rings','Alpha Grid · critical return radii','Alpha Grid · critical return radii',()=>state.rings,v=>{state.rings=v;needDraw=true;});
  const count=check('renorm-count','Colour adjustment: divide escape time by the return time','Colour only: divide escape time by N',()=>state.countSteps,v=>{state.countSteps=v;setTimeScale();});
  const note=add('small','','',body);
  const link=add('a','','Native return field · Universality view ↗');link.className='opt';link.style.cssText='text-decoration:none;color:inherit';link.hidden=true;

  let revision=0,diagnosed='';
  const hints=new Map();
  function hint(){   // a cascade inside a periodic window: say so, never switch by itself
    const a=adapter(),q=center();if(fibClock()||!registry||!a.run||!q||q.regular||a.model||state.p!==1||a.maxPeriod<4096||choices().auto?.evidence==='confirmed')return '';
    const key=a.system+q.id+state.m;if(!hints.has(key))hints.set(key,T.baseReturn(a,q,state.m,registry));const p=hints.get(key);
    return p?' With p = '+p+' this orbit confirms a stored class.':'';
  }
  function options(){
    const a=adapter(),q=center(),list=choices().list,auto=choices().auto;
    centre.replaceChildren(...a.centers.map(x=>{const o=el('option',x.label+(x.order>1?' · order '+x.order:''));o.value=x.id;return o;}));
    if(!q){const o=el('option',a.centers.length?'Choose a centre':'No finite centre');o.value='';centre.prepend(o);}
    centre.value=q?.id??'';centre.disabled=!a.centers.length;centreRow.hidden=a.centers.length<2&&!!q;
    pickB.hidden=!a.centers.length||a.centers.length<2&&!a.rule?.search&&!a.rule?.regular&&cfg.fractal!=='exponential';
    centreRow.firstChild.textContent=q?.regular?'Regular point q':'Critical centre q';
    src.replaceChildren();const opt=(value,text,off)=>{const o=el('option',text);o.value=value;o.disabled=!!off;src.append(o);};
    opt('auto','Automatic · '+(!registry&&!a.model?(loadError?'dictionary unavailable, measured':'loading classes…'):auto?auto.name:'no matching class, measured'));
    for(const k of list)opt('class:'+k.id,k.name+' · α = '+fmt(k.alpha,7)+(k.group>1?' (α'+sup(k.group)+' for '+k.group+' levels)':''));
    opt('measured','Measured from this orbit',!a.run);opt('manual','Typed α');src.value=state.source;if(src.value!==state.source)src.value='auto';
    const here=recognised();at.hidden=!here;if(here){at.textContent='◆ '+here.label+'. The parameter equals the stored coordinate; '+(here.record?window.ImportantParameters.precision(here.record).text:'that coordinate is a numerical estimate')+'. Critical centre and return rule are selected.';at.title=here.record?.source||'';}
    const known=T.accumulations(a,registry,saved).filter(k=>!k.copy);knownFold.d.hidden=!known.length;
    knownFold.body.replaceChildren(...known.map(k=>{const b=el('button',k.label);b.type='button';b.className='opt';b.id=k.id.replace(/[^\w-]/g,'-');b.onclick=()=>{stopPlaying();say(openKnown(k));};return b;}));
  }
  function render(){
    if(!box.isConnected)return;
    options();
    const a=adapter(),q=center(),time=mode()==='time',n=state.n,A=n?state.A:C(1),id=resolve(),k=classOf(),N=(()=>{try{return stepsNow();}catch(e){return NaN;}})(),maps=!!activeMap();
    head.textContent=a.title+' · f(z): '+(cfg.fractal==='julia'?'z'+sup(cfg.juliaPower)+' + c, c = '+fmt(cfg.seed,12):eng.ret?FK.ruleText(cfg.fractal,cfg.fk):eng.rule);
    for(const {b,value,help} of modes){const on=value===mode();b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.disabled=!a.modes.includes(value);if(on)modeHelp.textContent=help;}
    reason.textContent=[a.status==='experimental'?'Experimental: no classical critical-point renormalization.':a.status==='spatial'?'Classical renormalization and return maps are unavailable.':'',a.reason||''].filter(Boolean).join(' ');reason.hidden=!reason.textContent;
    const path=fibClock()||pathClockFor(cfg),fib=fibClock();
    const origin=path&&path.p===state.p&&path.m===state.m?'Path Finder':state.preset&&!state.ownM?'Known cascade':state.ownM||state.p>1?'Manual':state.m===2?'Default':'Detected';
    const times=[];
    if(fib){for(let i=0;i<=Math.min(fib.maxLevel,5);i++)times.push(periodAt(i));}
    else for(let t=state.p;times.length<5&&Number.isSafeInteger(t);t*=state.m)times.push(t);
    const firstSpec=FibonacciReturn.spec(cfg);firstBox.hidden=!firstSpec;firstBox.style.display=firstSpec?'grid':'none';
    if(firstSpec){firstButton.textContent=cfg.mode==='firstReturn'?'Fit first-return disk':'First return · show domains';firstLegend.replaceChildren();
      for(const [kind,name] of [['previous',firstSpec.p+' steps'],['current',firstSpec.q+' steps'],['other','Other return'],['escaped','Escaped'],['unresolved','No return observed'],['outside','Outside disk']]){
        const span=el('span','● '+name+'  ');span.style.color=FibonacciReturn.colors[kind];if(kind==='outside')span.style.color='#a4aebc';firstLegend.append(span);
      }firstLegend.append(el('span',' · Native steps; disk between successive critical returns (numerical, not a certified puzzle piece).'));
    }
    sequence.textContent=fib?'Path Finder · Fibonacci · '+times.join(' → ')+(fib.maxLevel>=times.length?' → …':'') :origin+' · p = '+state.p+' · ×'+state.m+' · '+times.join(' → ')+' → …';
    pIn.disabled=mIn.disabled=src.disabled=!!fib;cascade.hidden=!!fib;srcRow.firstChild.textContent=fib?'Scale from successive Fibonacci returns':'Universality class / α';
    baseReturn.hidden=!path||!time||state.p===1||!!n||!state.raw;
    cells.level.textContent=n+(state.p>1&&(n||!state.raw)?' · of f^'+state.p:'');cells.time.textContent=String(N);cells.steps.textContent=time?String(N):'1';
    cells.scale.textContent=(n?(id==='measured'?'D₀/D'+sub(n):'α'+(n>1?sup(n):''))+' = ':'')+fmt(A,6);
    cells.order.textContent=!q?'—':q.regular?'none (regular point)':String(q.order);
    const table0=rows(),am=T.measuredAlpha(table0,Math.max(1,n));
    cells.alpha.textContent=fib?'Variable · no fixed α':k?fmt(k.alpha,k.alpha.im?7:10):id==='manual'&&state.manual?fmt(state.manual,10):am?fmt(am,7):'undefined here';
    cells.measured.textContent=am?fmt(am,8)+' (level '+Math.max(1,n)+')':a.run?'undefined at level '+Math.max(1,n):'not available';
    source.textContent=fib?'Measured Aₙ = D₀/Dₙ using inherited Fibonacci times; finite orbit precision sets the depth limit.':k?T.EVIDENCE[k.evidence].replace(/^./,x=>x.toUpperCase())+'.'+(k.error!=null?' Largest deviation '+(100*k.error).toPrecision(2)+' %.':'')+(k.specimen?' This parameter is the class specimen.':'')+(k.readiness==='browse-only'?' Dictionary estimate.':'')+' Source: '+k.source+'.':id==='measured'?(state.source==='auto'?'No stored class fits the critical order, multiplier and symmetry here, so the scale is measured: ':'')+'Aₙ = D₀/Dₙ with Dₙ = f^N(q) − q. A measurement at this parameter, not a universal constant.':'Typed constant with |α| > 1: Aₙ = αⁿ. An experimental assignment.';
    manualRow.hidden=state.source!=='manual';manual.value=state.manual?fmt(state.manual,17).replace(/−/g,'-').replace(/\s/g,''):'';pIn.value=String(state.p);mIn.value=String(state.m);
    timeNote.textContent=fib?'N = '+N+' · next time = sum of previous two returns. '+(n===fib.maxLevel?'Precision limit.':'')+(state.raw&&!n?' Base return '+state.p+' can be shown first.':''):state.raw&&!n?'Level 0 shows f itself. Level 1 composes N = p·m = '+state.p*state.m+' iterations.':'N = p·mⁿ = '+N+(state.p>1?state.raw?'. Level 0 is f itself.':'. Level 0 is the base return f^'+state.p+', not f itself.':'.')+hint();
    const ready=!!q&&(a.run||a.modes[0]==='space');fwd.disabled=playB.disabled=!ready||!!fib&&n>=fib.maxLevel;back.disabled=n===0;reset.disabled=n===0&&(state.p===1||state.raw)&&!maps;playB.textContent=playing?'Pause':'Play';playB.setAttribute('aria-pressed',String(!!playing));
    count.l.hidden=time||cfg.fractal!=='julia';rings.l.hidden=!a.run;
    phaseLabel.textContent=(time?'G':'H')+sub(n)+' · phase';
    pics.hidden=!a.run||!q;const mine=++revision;
    if(!pics.hidden){
      pictureNote.textContent='Left: one step of '+(time?'G':'H')+sub(n)+' (black: escape or pole). Right, in both modes: the composed local return dynamics, points that stay near q for 24 returns. A finite numerical restriction, not a certified polynomial-like renormalization.';
      if(N<=R.MAX_RETURN)pictures(phase,small,()=>box.isConnected&&revision===mine);
    }else pictureNote.textContent='';
    note.textContent=(a.note?a.note+' ':'')+'Both modes show the same Julia set, J(Gₙ) = Aₙ(J(f) − q): composing changes the clock, not the global boundary. Convergence is a statement about the functions near q, measured above.';
    const u=k&&!k.stored&&cfg.fractal==='julia'&&k.group===1&&state.p===1?registry.get(k.id):null;link.hidden=!u;
    if(u)link.href=location.pathname+'?'+new URLSearchParams({uv:u.id,usp:u.specimens[0].id,un:String(Math.min(n,u.levels.max)),usrc:'native',utf:'aligned'})+'#f=julia&jp='+cfg.juliaPower+'&c='+cfg.seed.re+','+cfg.seed.im+'&m=escape&x=0&y=0&w=3.5';
    diagnosed='';if(diag.open)diagnose();
  }
  function diagnose(){
    const a=adapter(),q=center(),n=state.n,A=n?state.A:C(1),key=JSON.stringify([a.system,q?.id,n,state.p,state.m,A]);if(diagnosed===key)return;diagnosed=key;
    const time=mode()==='time';let N;try{N=stepsNow();}catch(e){return;}
    const about=q&&(q.re||q.im);
    formula.textContent=(time?'G'+sub(n)+'(w) = A·'+(about?'[f^'+N+'(q + w/A) − q]':'f^'+N+'(w/A)'):'H'+sub(n)+'(w) = A·'+(about?'[f(q + w/A) − q]':'f(w/A)'))+(about?'\nq = '+fmt(q,14):'')+'\nA = '+fmt(A,10)+(activeMap()?'\nscreen: w':'\nscreen: z = q + w/A');
    table.replaceChildren();plot.hidden=plotNote.hidden=true;evidence.textContent='';
    if(!a.run||!q)return;
    const list=rows(),k=classOf()||choices().auto,tr=(cells,tag='td')=>{const r=el('tr');for(const c of cells)r.append(el(tag,c));table.append(r);};
    tr(['k','N','Dₖ = f^N(q) − q','αₖ = Dₖ₋₁/Dₖ'],'th');for(const r of list.slice(0,Math.max(6,n+2)))tr([String(r.k),String(r.N),r.D?fmt(r.D,5):'—',r.k?(x=>x?fmt(x,7):'—')(T.measuredAlpha(list,r.k)):'']);
    const text=[],prec=T.precision(q,list,n,A,view.w/Math.max(1,Wd));
    try{
      const prev=n?scaleAt(n-1):null,e=T.consecutive(a,q,state.p,state.m,n,A,prev,fibClock());
      if(n)text.push('Change from level '+(n-1)+' on |w| ≤ '+(+e.radius.toPrecision(4))+': '+(e.max===null?'no common valid sample':'max '+e.max.toExponential(3)+', rms '+e.rms.toExponential(3)+' (in units of |D₀|)')+'. Valid samples: '+Math.round(100*e.fraction)+' % of '+e.samples+'.');
      else text.push('Valid samples: '+Math.round(100*e.fraction)+' % of '+e.samples+'.');
    }catch(e){text.push(e.message);}
    const u=k&&registry?.get(k.id),model=u?.model;
    if(model){const g=T.universalDistance(a,q,N,model,Math.abs(u.alpha.value.im)>1e-12);if(g){text.push('Distance of the normalized return from the stored universal function: '+g.max.toExponential(4)+' (max |Ĝ − g| over '+g.valid+' samples, no α used).');if(g.points.length){graph(plot,g);plot.hidden=plotNote.hidden=false;}}}
    text.push('Precision: '+prec.status+(prec.status==='undefined'?' (the critical return is not finite).':', '+prec.digits.toFixed(1)+' digits left in D'+sub(n)+'.'));
    const x=T.measuredAlpha(list,n);if(!fibClock()&&n>1&&x&&R.abs(x)<1.05)text.push('αₖ ≈ 1: the returns settle on an attracting cycle, so small changes here do not indicate a universal limit.');
    evidence.textContent=text.join(' ');
  }
  centre.onchange=()=>{if(centre.value)run({center:centre.value});};
  src.onchange=()=>{if(src.value==='manual'&&!state.manual){manualRow.hidden=false;manual.focus();status.textContent='Type α with |α| > 1, then press Enter.';return;}run({source:src.value});};
  manual.onchange=()=>{const z=parseC(manual.value);if(!z||!(Math.hypot(z.re,z.im)>1)){status.textContent='Typed α must be a complex number with |α| > 1.';return;}run({manual:C(z.re,z.im),source:'manual'});};
  const integer=(input,key,min)=>{input.onchange=()=>{const v=Number(input.value);if(!Number.isInteger(v)||v<min||v>+input.max){status.textContent=key+' must be an integer from '+min+' to '+input.max+'.';input.value=String(state[key]);return;}stopPlaying();run({[key]:v});};};integer(pIn,'p',1);integer(mIn,'m',2);
  refresh=()=>{if(!box.isConnected){refresh=null;return;}if(!supported()){box.replaceChildren(el('small','The system changed. Reopen this panel.'));refresh=null;return;}render();};
  render();
  if(!registry)loadRegistry().then(()=>{sync();render();}).catch(()=>render());
  if(alphaGrid&&cfg.fractal==='julia'){const g=add('details','renorm-alpha-grid');g.append(el('summary','Alpha Grid · α rings on the plane'));alphaGrid(g);}
}
function tick(){try{sync();}catch(e){console.warn('Renormalization:',e);}birthSchedulePassiveUI(tick);}
loadRegistry().catch(()=>{});tick();
window.RenormalizationPanel={supported,mount,draw,nativePoint,load:loadRegistry,
  state:()=>domainMatches()?{n:domainCurrent().level,mode:'domain',source:'measured',method:domainSession.method,ready:domainSession.ready,visibility:{silhouette:domainSession.solid,boundary:domainSession.outline,dynamics:domainSession.dynamics},returnTime:domainCurrent().period,scale:domainCurrent().radius,playing:false}:pathClockFor(cfg)?.rule==='golden'?{n:cfg.pathClock.level,p:cfg.pathClock.p,m:null,clock:{...cfg.pathClock},mode:'paired',source:'measured',playing:false}:({n:state.n,p:state.p,m:fibClock()?null:state.m,clock:fibClock(),known:supported()?recognised()?.id||null:null,armed:state.raw,mode:mode(),automatic:state.source==='auto',source:supported()?resolve():null,center:center()?{...center()}:null,A:{...state.A},playing:!!playing,timeScale:window.labEscapeTimeScale||1}),
  snapshot:()=>{if(domainMatches()&&!domainSession.ready)return null;if(domainMatches())return {mode:'domain',level:domainCurrent().level,returnTime:domainCurrent().period,scale:domainCurrent().radius,source:domainSession.method==='boundary'?'dynamical boundary first return':'sampled first return',method:domainSession.method,sessionOnly:true};if(pathClockFor(cfg)?.rule==='golden')return {mode:'paired',level:cfg.pathClock.level,basePeriod:cfg.pathClock.p,clock:{...cfg.pathClock},returnTime:cfg.returnMap?.period||1,scale:cfg.returnMap?.scale||C(1),source:'measured'};if(!supported()||!(state.n||state.p>1&&!state.raw))return null;const q=center(),r=activeMap();return {mode:mode(),level:state.n,basePeriod:state.p,multiplier:fibClock()?null:state.m,clock:fibClock(),returnTime:periodAt(state.n),scale:{...state.A},source:resolve(),center:q?{re:q.re,im:q.im,order:q.order}:null,map:r?'w ↦ A·[f^N(q + w/A) − q]':null};},
  step:n=>change({n}),set:patch=>change(patch),setMode:v=>['time','space'].includes(v)?change({mode:v}):'Unknown mode',play,open:k=>{const x=T.accumulations(adapter(),registry,saved).find(q=>q.id===k);return x?openKnown(x):'Unknown accumulation point';}};
})();

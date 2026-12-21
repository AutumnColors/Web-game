/* Renormalization circle: step the dynamics f ↦ Rf ↦ R²f … in the main viewer.
   Mathematics: renormalization-math.js. The screen keeps its window in renormalized coordinates w = Aₙ z, so a
   step changes the engine camera z only; the picture becomes the dynamical plane of Rⁿf.
   For d = 2 the main view uses the engine's normalized return map u ↦ f^N(s·u)/s with s = 1/Aₙ (engine.js
   sampleReturnMap), so the plane is drawn in w directly and escape time counts steps of Rⁿf. Higher degrees keep f's
   renderer and move the camera (z = w/Aₙ), with escape time divided by mⁿ for the escape layer.
   Supported for polynomial Julia sets zᵈ + c (integer d ≥ 2, critical point 0). α comes from the Julia Album's
   universality classes (shared/universality/classes.json → returnClasses), is measured at this c, or is typed. */
(()=>{
'use strict';
const R=window.RenormalizationMath;
const dictionaryURL=new URL('../../shared/universality/classes.json',document.currentScript.src).href;
let registry=null,loading=null,loadError='';
function loadRegistry(){
  if(!loading)loading=fetch(dictionaryURL).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(d=>registry=window.UniversalityReturnField.buildRegistry(d)).catch(e=>{loadError=e.message;loading=null;throw e;});
  return loading;
}
const state={n:0,source:null,seed:'',manual:R.C(-2.5029078750958928),m:2,countSteps:true,A:R.C(1),key:''};
const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
const fmt=(z,d=10)=>R.format(z,d);
const sup=k=>String(k).replace(/\d/g,x=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]);

function supported(c=cfg){return c?.fractal==='moonshine'||c?.fractal==='newton'||c?.fractal==='julia'&&Number.isInteger(c.juliaPower)&&c.juliaPower>=2&&c.juliaPower<=16&&!eng?.geometry;}
function system(){return {c:R.C(cfg.seed.re,cfg.seed.im),d:cfg.juliaPower};}
function classes(){return registry?R.classesFor(registry,cfg.juliaPower,system().c):[];}
function chosenClass(){if(!state.source?.startsWith('class:'))return null;return registry?.get(state.source.slice(6))||null;}
function multiplier(){return chosenClass()?.repetition??state.m;}
function alphaOf(){const k=chosenClass();return k?k.alpha.value:state.manual;}
function scaleAt(n,source=state.source){
  const {c,d}=system(),k=source?.startsWith('class:')?registry?.get(source.slice(6)):null;
  return R.scale(source==='measured'?'measured':'constant',{c,d,m:k?.repetition??state.m,n,alpha:k?k.alpha.value:state.manual});
}
function defaultSource(){
  const list=classes();
  if(list.length)return 'class:'+list[0].cls.id;
  return 'measured';
}
function blocked(){
  if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()||window.MandelbrotSpatial?.locked?.()||window.labTime?.state?.()){window.FractalLab.toast('Stop the current journey or time playback first.');return true;}
  return false;
}
function setTimeScale(){
  const ts=supported()&&cfg.juliaPower!==2&&state.n>0&&state.countSteps?multiplier()**state.n:1;
  if(window.labEscapeTimeScale!==ts){window.labEscapeTimeScale=ts;if(typeof repaint==='function'&&typeof base!=='undefined'&&base)repaint();needDraw=true;}
}
/* Keep the module consistent with the viewer: another system resets to f. */
function sync(){
  NewtonRenormPanel.sync();
  if(['newton','moonshine'].includes(cfg.fractal)){
    state.key='';state.n=0;window.labEscapeTimeScale=1;return;
  }
  const key=supported()?JSON.stringify([cfg.fractal,cfg.juliaPower]):'';
  if(key!==state.key){state.key=key;state.n=0;state.A=R.C(1);state.source=null;state.seed='';}
  const seed=supported()?cfg.seed.re+','+cfg.seed.im:'';
  if(supported()&&cfg.juliaPower===2&&state.n>0&&!cfg.returnMap){state.n=0;state.A=R.C(1);}   // the renormalized return map was replaced (another layer, system or journey)
  if(seed!==state.seed){state.seed=seed;if(state.n>0){try{state.A=scaleAt(state.n);}catch(e){state.n=0;state.A=R.C(1);}}}   // a new c: same level, same camera, scale of the new f
  if(supported()&&state.source==null&&registry)state.source=defaultSource();
  setTimeScale();
}
function move(nextN,nextSource=state.source){
  if(blocked())return 'blocked';
  if(['newton','moonshine'].includes(cfg.fractal))return NewtonRenormPanel.move(nextN);
  let B,N;try{B=scaleAt(nextN,nextSource);N=R.returnTime(nextSource?.startsWith('class:')?registry.get(nextSource.slice(6)).repetition:state.m,nextN);}catch(e){return e.message;}
  cancelSpatialCameraMotion();
  if(cfg.juliaPower===2){   // the engine renders Rⁿf itself: u = w, escape time in steps of Rⁿf
    const next=clone(cfg);next.returnMap=nextN?{c:{...cfg.seed},period:N,scale:R.div(R.C(1),B)}:null;
    const cam=coordOf(cfg)==='cartesian'||cfg.returnMap?{...view}:{cx:0,cy:0,w:3.6,a:0};
    state.n=nextN;state.source=nextSource;state.A=B;applyConfig(next,cam);setTimeScale();return '';
  }
  if(coordOf(cfg)!=='cartesian')return 'Renormalization steps use Cartesian coordinates. Switch the coordinate system in Layers first.';
  const A=state.n===0?R.C(1):state.A,cam=R.rescaleCamera(view,A,B);
  if(!(cam.w>0)||!Number.isFinite(cam.cx+cam.cy+cam.w))return 'The renormalized camera is not finite.';
  state.n=nextN;state.source=nextSource;state.A=B;
  applyConfig(clone(cfg),cam);setTimeScale();
  return '';
}
/* Small Julia set of the restricted map: w whose Rⁿf-orbit stays in |w| ≤ ρ for K returns. This is the object
   renormalization theory makes converge (to the universal fixed point's Julia set); the full plane keeps all of K(f). */
function smallJulia(canvas,rho=2,K=24){
  const g=canvas.getContext('2d'),S=canvas.width,{c,d}=system(),m=multiplier();let N;
  try{N=R.returnTime(m,state.n);}catch(e){return e.message;}
  if(N>256){g.fillStyle='#101624';g.fillRect(0,0,S,S);return 'Small Julia set drawn up to return time 256.';}
  const img=g.createImageData(S,S),A=state.n?state.A:R.C(1),inv=R.div(R.C(1),A),lim=rho*rho/(A.re*A.re+A.im*A.im);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const w=R.C(-2.2+4.4*(x+.5)/S,2.2-4.4*(y+.5)/S);let z=R.mul(w,inv),zr=z.re,zi=z.im,k=0,out=zr*zr+zi*zi>lim;
    for(;k<K&&!out;k++){
      for(let j=0;j<N;j++){if(d===2){const t=zr*zr-zi*zi+c.re;zi=2*zr*zi+c.im;zr=t;}else{const p=R.powInt(R.C(zr,zi),d);zr=p.re+c.re;zi=p.im+c.im;}if(!(zr*zr+zi*zi<1e12))break;}
      out=!(zr*zr+zi*zi<=lim);
    }
    const i=4*(y*S+x),t=out?Math.sqrt(Math.min(1,k/K)):1;
    if(!out){img.data[i]=250;img.data[i+1]=214;img.data[i+2]=120;}else{img.data[i]=10+90*t;img.data[i+1]=18+130*t;img.data[i+2]=40+190*t;}img.data[i+3]=255;
  }
  g.putImageData(img,0,0);return '';
}
/* Phase portrait of Rⁿf on |Re w|, |Im w| ≤ 2: hue = arg Rⁿf(w), bands = log₂|Rⁿf(w)|, black = escaped. */
function portrait(canvas){
  const g=canvas.getContext('2d'),S=canvas.width,{c,d}=system(),m=multiplier();let N;
  try{N=R.returnTime(m,state.n);}catch(e){g.clearRect(0,0,S,S);return e.message;}
  if(N>2048){g.fillStyle='#101624';g.fillRect(0,0,S,S);return 'Portrait drawn up to return time 2048 (here N = '+N+').';}
  const img=g.createImageData(S,S),A=state.n?state.A:R.C(1);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const w=R.C(-2+4*(x+.5)/S,2-4*(y+.5)/S),v=R.evaluate(c,d,m,state.n,A,w),i=4*(y*S+x);
    if(!v||!(R.abs(v)<1e6)){img.data[i]=img.data[i+1]=img.data[i+2]=0;img.data[i+3]=255;continue;}
    const h=(R.arg(v)/(2*Math.PI)+1)%1,band=Math.log2(Math.max(1e-300,R.abs(v))),l=.38+.22*(band-Math.floor(band));
    const k=n=>{const t=(n+h*12)%12;return l-.9*Math.min(l,1-l)*Math.max(-1,Math.min(t-3,9-t,1));};
    img.data[i]=255*k(0);img.data[i+1]=255*k(8);img.data[i+2]=255*k(4);img.data[i+3]=255;
  }
  g.putImageData(img,0,0);
  g.strokeStyle='#ffffff90';g.setLineDash([3,3]);g.beginPath();g.arc(S/2,S/2,S/4,0,2*Math.PI);g.stroke();g.setLineDash([]);   // |w| = 1, where the change is measured
  return '';
}

function mount(root,{close,alphaGrid}){
  sync();
  if(!document.getElementById('renorm-style')){const st=el('style');st.id='renorm-style';st.textContent='#renormalization-panel .renorm-row{display:grid;gap:5px;font-size:13px}#renormalization-panel [hidden]{display:none!important}';document.head.append(st);}
  const box=el('section');box.id='renormalization-panel';box.style.cssText='display:grid;gap:8px';root.append(box);
  if(!supported()){box.append(el('small','Renormalization acts on the dynamics of a polynomial Julia set zᵈ + c.'));return;}
  const {c,d}=system();
  const head=el('small','f(z) = z'+sup(d)+' + c · c = '+fmt(c,12)+' · centre: the critical point 0');box.append(head);
  const srcLabel=el('label','Scale α');srcLabel.style.cssText='display:grid;gap:5px;font-size:13px';
  const src=el('select');src.setAttribute('aria-label','Renormalization scale source');src.style.cssText='width:100%;padding:8px;background:#18232d;color:white;border-radius:8px';srcLabel.append(src);box.append(srcLabel);
  const manualRow=el('label','Typed α');manualRow.className='renorm-row';const manual=el('input');manual.type='text';manual.setAttribute('aria-label','Typed alpha');manual.value=fmt(state.manual,17).replace(/−/g,'-').replace(/\s/g,'');manualRow.append(manual);box.append(manualRow);
  const mRow=el('label','Repetition m (dynamics applied m times per step)');mRow.className='renorm-row';const mInput=el('input');mInput.type='number';mInput.min='2';mInput.max='9';mInput.step='1';mInput.value=String(state.m);mInput.setAttribute('aria-label','Repetition m');mRow.append(mInput);box.append(mRow);
  const source=el('small');source.dataset.renormSource='';box.append(source);
  const level=el('b');level.id='renorm-level';box.append(level);
  const formula=el('output');formula.id='renorm-formula';formula.style.cssText='font:12px ui-monospace,monospace;overflow-wrap:anywhere;white-space:pre-wrap';box.append(formula);
  const buttons=el('div');buttons.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px';box.append(buttons);
  const mk=(label,fn,cls='opt')=>{const b=el('button',label);b.type='button';b.className=cls;b.onclick=fn;return b;};
  const status=el('small');status.setAttribute('role','status');
  const run=(n,s)=>{const r=move(n,s);if(r==='blocked')return;status.textContent=r;render();};
  const fwd=mk('Renormalize  n → n + 1',()=>run(state.n+1),'pill main');fwd.style.gridColumn='1/-1';fwd.id='renorm-step';
  const back=mk('Undo',()=>run(state.n-1));back.id='renorm-undo';
  const reset=mk('Back to f (n = 0)',()=>run(0));reset.id='renorm-reset';
  buttons.append(fwd,back,reset);box.append(status);
  const pics=el('div');pics.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px';box.append(pics);
  const pic=(id,label,title)=>{const f=el('figure');f.style.cssText='margin:0;display:grid;gap:3px;justify-items:center';const c=el('canvas');c.width=112;c.height=112;c.id=id;c.setAttribute('aria-label',label);c.style.cssText='width:100%;max-width:136px;aspect-ratio:1;border-radius:8px;background:#000';f.append(c,el('small',title));pics.append(f);return c;};
  const canvas=pic('renorm-portrait','Phase portrait of the renormalized map','Rⁿf · phase'),small=pic('renorm-small-julia','Small Julia set of the restricted renormalized map','Small Julia set · |w| ≤ 2');
  const portraitNote=el('small');box.append(portraitNote);
  const probe=el('small');probe.id='renorm-probe';box.append(probe);
  if(['newton','moonshine'].includes(cfg.fractal))return NewtonRenormPanel.mount({el,box,head,mRow,mInput,src,manualRow,manual,level,formula,status,fwd,back,reset,canvas,small,portraitNote,probe,mk,blocked});
  const countRow=el('label');countRow.style.cssText='display:flex;gap:8px;align-items:center;font-size:13px';const count=el('input');count.type='checkbox';count.checked=state.countSteps;count.setAttribute('aria-label','Count escape time in steps of the renormalized map');countRow.append(count,document.createTextNode('Escape time in steps of Rⁿf (÷ mⁿ)'));countRow.hidden=d===2;box.append(countRow);
  const link=el('a','Native return field · Universality view ↗');link.className='opt';link.style.cssText='text-decoration:none;color:inherit';link.hidden=true;box.append(link);
  const note=el('small','The main view is the whole plane of Rⁿf = f^N conjugated by w = Aₙz, so it holds all of Aₙ·K(f) and changes with n. What renormalization makes converge, at an accumulation point of the class, is the restricted map near 0: the small Julia set on the right repeats from level to level; elsewhere it drifts or breaks up.'+(d===2?' Main view: the engine’s normalized return map, escape time in steps of Rⁿf.':' Main view: f’s renderer with the camera at z = w/Aₙ.'));note.style.opacity='.8';box.append(note);

  function options(){
    src.replaceChildren();
    for(const {cls,distance} of classes()){const o=el('option','Album class · '+cls.name+' · α = '+fmt(cls.alpha.value,7)+(cls.readiness!=='supported'?' ('+cls.readiness+')':''));o.value='class:'+cls.id;o.dataset.distance=String(distance);src.append(o);}
    if(!registry){const o=el('option',loadError?'Album classes unavailable':'Loading album classes…');o.disabled=true;o.value='';src.append(o);}
    const m=el('option','Measured at this c · αₖ = Dₖ₋₁ / Dₖ');m.value='measured';src.append(m);
    const t=el('option','Typed α');t.value='manual';src.append(t);
    if(state.source)src.value=state.source;
  }
  function render(){
    if(!box.isConnected)return;
    const k=chosenClass(),m=multiplier();let N='—';try{N=R.returnTime(m,state.n);}catch(e){}
    src.value=state.source||'';manualRow.hidden=state.source!=='manual';mRow.hidden=!!k;mInput.value=String(state.m);
    if(k){const dist=+src.selectedOptions[0]?.dataset.distance;source.textContent='α = '+fmt(k.alpha.value,12)+' · m = '+k.repetition+' · '+k.alpha.source+'. '+(k.alpha.provenance||'')+(Number.isFinite(dist)?(dist<1e-6?' · c is this class’s specimen.':' · c is '+dist.toPrecision(3)+' from the class specimen, so Rⁿf need not converge.'):'');}
    else if(state.source==='measured')source.textContent='Self-normalizing: Aₙ = D₀ / Dₙ with Dₙ = f^(mⁿ)(0), so Rⁿf(0) = c at every level. Each αₖ is a finite measurement at this c.';
    else source.textContent='Typed constant α with |α| > 1 · Aₙ = αⁿ.';
    level.textContent='Level n = '+state.n+' · return time N = mⁿ = '+N;
    const A=state.n?state.A:R.C(1);
    formula.textContent='R'+sup(state.n)+'f(w) = A'+'·f^'+N+'(w / A)\nA = '+fmt(A,10)+(state.n?'\nscreen: w = A·z (z = coordinates of f)':'');
    back.disabled=reset.disabled=state.n===0;
    const err=portrait(canvas),err2=smallJulia(small);portraitNote.textContent=[err,err2].filter(Boolean).join(' ')||'Left: phase of R'+sup(state.n)+'f on |Re w|, |Im w| ≤ 2 (dashed |w| = 1, black escapes). Right: points whose R'+sup(state.n)+'f-orbit stays in |w| ≤ 2 for 24 returns.'+(state.n>=10?' Deep levels amplify the rounding of c; expect numerical noise.':'');
    try{
      const prev=state.n>0?(state.n===1?R.C(1):scaleAt(state.n-1)):null,p=R.probe(system().c,system().d,m,state.n,A,prev);
      probe.textContent='R'+sup(state.n)+'f(0) = '+fmt(p.value,12)+(p.delta!=null?' · change from level '+(state.n-1)+': '+p.delta.toExponential(3):'')+(p.circle!=null?' · largest change on |w| = 1: '+p.circle.toExponential(3)+(p.escaped?' ('+p.escaped+'/'+p.samples+' samples escaped)':''):state.n?' · every sample on |w| = 1 escapes: not renormalizable at this scale':'');
    }catch(e){probe.textContent=e.message;}
    if(k){const sp=k.specimens[0];link.hidden=false;link.href=location.pathname+'?'+new URLSearchParams({uv:k.id,usp:sp.id,un:String(Math.min(state.n,k.levels.max)),usrc:'native',utf:'aligned'})+'#f=julia&jp='+d+'&c='+system().c.re+','+system().c.im+'&m=escape&x=0&y=0&w=3.5';}else link.hidden=true;
  }
  src.onchange=()=>{const next=src.value;if(!next)return;if(state.n===0){state.source=next;status.textContent='';render();return;}run(state.n,next);};
  manual.onchange=()=>{const z=parseC(manual.value);if(!z||Math.hypot(z.re,z.im)<=1){status.textContent='Typed α must be a complex number with |α| > 1.';return;}const old=state.source==='manual'&&state.n?state.A:null;state.manual=R.C(z.re,z.im);if(old){const r=move(state.n,'manual');status.textContent=r==='blocked'?'':r;}render();};
  mInput.onchange=()=>{const v=Number(mInput.value);if(!Number.isInteger(v)||v<2||v>9){status.textContent='m must be an integer from 2 to 9.';return;}if(state.n){status.textContent='Return to n = 0 before changing m.';mInput.value=String(state.m);return;}state.m=v;render();};
  count.onchange=()=>{state.countSteps=count.checked;setTimeScale();};
  options();render();
  if(!registry)loadRegistry().then(()=>{if(state.source==null||state.source==='measured'&&state.n===0)state.source=defaultSource();options();render();}).catch(()=>{options();render();});
  if(alphaGrid){const grid=el('details');grid.id='renorm-alpha-grid';grid.append(el('summary','Alpha Grid · α rings on the plane'));box.append(grid);alphaGrid(grid);}
}
function tick(){sync();birthSchedulePassiveUI(tick);}
loadRegistry().catch(()=>{});tick();
window.RenormalizationPanel={supported,mount,state:()=>['newton','moonshine'].includes(cfg.fractal)?NewtonRenormPanel.state():({n:state.n,source:state.source,A:{...state.A},m:multiplier(),timeScale:window.labEscapeTimeScale||1}),step:n=>move(n),load:loadRegistry};
})();

/* Manual expedition: one live Lab canvas, with a fixed camera during a λ sweep. */
(()=>{
'use strict';
const id='singularity-emergence',F=window.FamilyKernels,R=window.ResearchSlider;
const spec=R.views.find(v=>v.spec.id===id).spec;
const dock=document.createElement('section');
dock.id=id;dock.hidden=true;
dock.innerHTML=`
<div style="max-width:650px;margin:auto">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
    <strong>Singularity Emergence</strong><output aria-live="polite"></output>
    <button type="button" data-toggle aria-label="Slider options" aria-expanded="true" aria-controls="singularity-options">Hide options</button>
    <button type="button" data-reset>Reset</button>
  </div>
  <div style="display:flex;align-items:center;gap:8px">
    <span>10⁻⁴</span><input type="range" aria-label="Lambda strength" min="${spec.min}" max="${spec.max}" step="${spec.step}"
      style="flex:1;min-width:0;height:34px;accent-color:#d9ad65"><span>1</span>
  </div>
  <div id="singularity-options">
  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
    <label><input type="checkbox" aria-label="Remove pole"> λ = 0</label>
    <label>n <select aria-label="Polynomial degree"></select></label>
    <label>m <select aria-label="Pole order"></select></label>
    <select aria-label="Singularity plane">
      <option value="mcmullen">Dynamical z-plane</option>
      <option value="mcmparam">Parameter c-plane</option>
    </select>
  </div>
  <div data-offset style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
    <label>Re c <input type="number" step="any" aria-label="Real offset" style="width:70px"></label>
    <label>Im c <input type="number" step="any" aria-label="Imaginary offset" style="width:70px"></label>
  </div>
  <p data-note></p>
  </div>
</div>`;
document.body.append(dock);
// Use the existing measured workspace above the tutorial dock, not the
// lens's normal viewport-relative position. Restore it when the expedition ends.
const lens=document.getElementById('julia-lens'),workspace=document.getElementById('viewer-workspace');
const style=document.createElement('style');
style.textContent='#viewer-workspace > #julia-lens.singularity-lens{position:absolute!important;top:auto!important;bottom:8px!important;right:8px;max-height:calc(100% - 16px);overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;z-index:0}';
document.head.append(style);
function mountLens(){
 if(lens&&workspace){lens.classList.add('singularity-lens');workspace.append(lens);}
}
function restoreLens(){
 if(lens?.classList.contains('singularity-lens')){lens.classList.remove('singularity-lens');document.body.append(lens);}
}
const $=s=>dock.querySelector(s);
const slider=$('[type=range]'),zero=$('[type=checkbox]'),n=$('[aria-label="Polynomial degree"]'),
 m=$('[aria-label="Pole order"]'),plane=$('[aria-label="Singularity plane"]'),re=$('[aria-label="Real offset"]'),im=$('[aria-label="Imaginary offset"]');
for(let k=2;k<=8;k++)n.add(new Option(k,k));
for(let k=1;k<=8;k++)m.add(new Option(k,k));
const options=$('#singularity-options'),toggle=$('[data-toggle]');
function setExpanded(expanded){
 options.hidden=!expanded;
 toggle.setAttribute('aria-expanded',String(expanded));
 toggle.textContent=expanded?'Hide options':'Show options';
}
toggle.onclick=()=>{setExpanded(options.hidden);TutorialShell.flush();};
let memory=null,pending=0,cameras={};
const active=()=>R.registered(cfg)?.spec.id===id;
function stop(){
 clearTimeout(pending);pending=0;dock.hidden=true;cameras={};memory=null;restoreLens();setExpanded(true);TutorialShell.deactivate(id);
}
function sync(){
 if(!active()){if(!dock.hidden)stop();return;}
 const p=F.normalized('mcmullen',cfg.fk.mcmullen);
 if(dock.hidden){TutorialShell.activate(id);dock.hidden=false;mountLens();}
 const magnitude=Math.hypot(p.lambda.re,p.lambda.im);
 memory=R.observe(spec,p,R.viewFor(cfg));
 slider.value=memory.position;zero.checked=memory.zero;slider.disabled=zero.checked;
 n.value=p.n;m.value=p.m;plane.value=cfg.fractal;
 re.value=p.c.re;im.value=p.c.im;
 $('[data-offset]').hidden=cfg.fractal==='mcmparam';
 $('output').textContent='λ = '+(magnitude===0?'0':magnitude.toPrecision(4));
 $('[data-note]').textContent=cfg.fractal==='mcmparam'
   ? 'Fixed λ · pixel = c · principal critical orbit; not an all-critical connectivity test. Tap c, then switch to z.'
   : magnitude===0?'Pole removed · zⁿ + c':'Fixed c · pixel = z₀ · pole at zero';
 if(memory.outside)$('[data-note]').textContent+=' · Remembered λ is outside the slider range; changing other controls preserves it.';
 TutorialShell.sync();
}
function apply(p,target=cfg.fractal,camera={...view}){
 const next=clone(cfg);next.fractal=target;next.fk.mcmullen=F.normalized('mcmullen',p);
 next.researchView=R.viewFor(next,memory?{version:1,id,lastNonzero:memory.lastNonzero}:null);
 if(target!==cfg.fractal&&next.mode!=='none'&&!F.viewerLayerAllowed(target,next.mode))next.mode=F.SPACES[target].defaultLayer;
 applyConfig(next,camera);
}
function update(action){
 const hadPending=!!pending;
 clearTimeout(pending);pending=0;if(!active()||dock.hidden)return;
 if(!Number.isFinite(re.valueAsNumber)||!Number.isFinite(im.valueAsNumber)){
   FractalLab.toast('Enter finite real and imaginary offsets');sync();return;
 }
 let next={...cfg.fk.mcmullen,n:+n.value,m:+m.value,c:{re:+re.value,im:+im.value}};
 try{
  if((action==='slider'||hadPending)&&!R.observe(spec,next,memory).zero){
   next=R.setPosition(spec,next,+slider.value,memory);
   memory=R.observe(spec,next,memory);
  }
  if(action==='zero')next=R.setZero(spec,next,zero.checked,memory);
  memory=R.observe(spec,next,memory);
  apply(next);
 }catch(e){FractalLab.toast(e.message);sync();}
}
slider.oninput=()=>{
 $('output').textContent='λ = '+(10**+slider.value).toPrecision(4);
 if(!pending)pending=setTimeout(()=>update('slider'),75);
};
slider.onchange=()=>update('slider');zero.onchange=()=>update('zero');
for(const input of [n,m,re,im])input.onchange=()=>update('fixed');
plane.onchange=()=>{
 if(!active())return;
 const target=plane.value;
 if(pending)update('slider');if(target===cfg.fractal)return;
 const p=F.normalized('mcmullen',cfg.fk.mcmullen);
 cameras[cfg.fractal]={...view};
 if(cfg.fractal==='mcmparam'&&pin)p.c={re:pin.re,im:pin.im};
 window.JuliaLens?.clear();
 apply(p,target,cameras[target]||{...F.homeView(target,{mcmullen:p}),a:0});
 TutorialShell.flush();
};
function start(){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return FractalLab.toast('Stop the current expedition first');
 clearTimeout(pending);pending=0;cameras={};memory=null;
 window.birthClearInitialCheckpoint?.();
 window.closeViewerPanel?.();
 document.getElementById('cfg').classList.remove('on');
 const next=clone(DEFAULTS);next.fractal='mcmullen';next.mode='escape';next.iter=110;
 next.fk.mcmullen={slice:'c',n:3,m:2,lambda:{re:10**spec.initial,im:0},c:{re:0,im:0}};
 applyConfig(next,{cx:0,cy:0,w:3.2,a:0});
 TutorialShell.flush();window.birthCaptureEntryView?.();
}
TutorialShell.register(id,dock,stop);
window.SingularityEmergence={start,sync,stop};
document.getElementById(id+'-entry').onclick=start;
$('[data-reset]').onclick=start;
sync();
})();

/* Launcher and reciprocal navigation for the native quadratic renderer. */
(function(){
'use strict';
const R=window.ResonanceLab;
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const btn=(text,handler)=>{const b=el('button',text);b.type='button';b.className='opt';b.onclick=handler;return b;};
let lastJulia=null, lastFraction={p:5,q:8,mirror:false,mode:'resonance'};
function remember(config,camera){lastJulia={config:clone(config),camera:{...camera}};}
function blocked(){if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()||window.MandelbrotSpatial?.locked()||window.labTime?.state()){toast('Stop the current journey or time playback first.');return true;}return false;}
function cartesian(next){setCoord(next,'cartesian');next.returnMap=null;next.clean=false;return next;}
// Polynomial pair: Julia zᵈ + c ↔ its parameter plane (Mandelbrot for d = 2, Multibrot for d = 3…8).
const MULTIBROT=[3,4,5,6,7,8];
const planeDegree=()=>cfg.fractal==='mandelbrot'?2:cfg.fractal==='multibrot'?cfg.power:null;
const hasPlane=d=>d===2||MULTIBROT.includes(d);
function openMandelbrot(){
 const d=cfg.juliaPower;
 if(blocked()||cfg.fractal!=='julia'||!hasPlane(d))return;
 const c={...cfg.seed};window.LabPlaces?.leave();remember(cfg,view);cancelSpatialCameraMotion();
 if(d===2){applyConfig({...cartesian(clone(cfg)),fractal:'mandelbrot',mode:'escape',iter:1400,stopMode:'outward',radius:2},{cx:c.re,cy:c.im,w:.12,a:0});setMandelbrotPin(c);return;}
 applyConfig({...cartesian(clone(cfg)),fractal:'multibrot',power:d,mode:'escape',stopMode:'outward',radius:2},{cx:c.re,cy:c.im,w:.25,a:0});
 pin={re:c.re,im:c.im,d:12,r:classify(c.re,c.im,eng)};window.JuliaLens?.picked(pin);needDraw=true;
}
function parameter(){return pin?{re:pin.re,im:pin.im}:coordOf(cfg)==='cartesian'?{re:view.cx,im:view.cy}:null;}
function openJulia(selected){
 const d=planeDegree();
 if(blocked()||!d)return;
 const c=selected?{re:selected.re,im:selected.im}:parameter();if(!c||!parseC(c.re+','+c.im)){toast('Pin a valid parameter in Cartesian coordinates.');return;}
 window.LabPlaces?.leave(c);cancelSpatialCameraMotion();window.JuliaLens?.clear();
 const old=lastJulia, same=old&&old.config.juliaPower===d&&old.config.seed.re===c.re&&old.config.seed.im===c.im;
 const next=same?clone(old.config):{...cartesian(clone(cfg)),fractal:'julia',juliaPower:d,seed:c,mode:'escape',stopMode:'outward'};
 applyConfig(next,same?old.camera:{cx:0,cy:0,w:d===2?3.4:3,a:0});
}
function mountNavigation(root,close){
 if(cfg.fractal==='julia'&&hasPlane(cfg.juliaPower)){
  root.prepend(btn((cfg.juliaPower===2?'Open Mandelbrot':'Open Multibrot (d = '+cfg.juliaPower+')')+' at this c',()=>{close();openMandelbrot();}));
 }else if(planeDegree()){
  const b=btn(pin?'Open Julia at pinned c':'Open Julia at view center',()=>{close();openJulia();});b.disabled=!parameter();root.prepend(b);
 }else return;
}
function mount(root,launch,expanded=false){
 const box=el('details');box.className='resonance-picker';box.open=expanded;
 box.append(el('summary','Rotation resonance · p/q'));
 const form=el('div');form.className='resonance-form';box.append(form);
 form.append(el('small','Quadratic Julia · compare the exact rational rotation with our weakly expanding Golden × i resonance probe.'));
 const fields=el('div');fields.className='resonance-fields';form.append(fields);
 function number(label,value,min,max){
  const row=el('label',label),input=el('input');input.type='number';input.inputMode='numeric';input.min=min;input.max=max;input.step='1';input.value=value;input.setAttribute('aria-label',label);row.append(input);fields.append(row);return input;
 }
 const p=number('Numerator p',lastFraction.p,1,R.MAX_Q-1),q=number('Denominator q',lastFraction.q,2,R.MAX_Q);
 let mirror=lastFraction.mirror;
 const modeLabel=el('label','Rotation mode'),mode=el('select');mode.setAttribute('aria-label','Rotation mode');
 for(const [value,label] of [['resonance','Resonance · weak expansion'],['exact','Exact · parabolic root']]){const opt=el('option',label);opt.value=value;mode.append(opt);}
 mode.value=lastFraction.mode;modeLabel.append(mode);form.append(modeLabel);
 const presets=el('div');presets.className='resonance-presets';form.append(presets);
 for(const [a,b] of [[1,2],[2,3],[1,5],[3,5],[5,8],[8,13],[7,11],[2,11],[6,11],[55,89]])presets.append(btn(a+'/'+b,()=>{p.value=a;q.value=b;mirror=false;sync();}));
 const status=el('small');status.setAttribute('role','status');form.append(status);
 function select(){return R.probe(Number(p.value),Number(q.value),mirror,mode.value);}
 const conjugate=btn('Conjugate (q − p)/q',()=>{const s=select();if(!s)return;p.value=s.q-s.p;mirror=!mirror;sync();});
 form.append(conjugate);
 const links=el('div');links.className='resonance-fields';form.append(links);
 function open(plane){const s=select();if(!s)return;lastFraction={p:s.p,q:s.q,mirror:s.mirror,mode:s.mode};
  const h=readHash(R.hash(s,'julia'));remember(h.c,h.cam);
  launch(plane,null,R.hash(s,plane));
 }
 const julia=btn('Open resonance Julia →',()=>open('julia')),mandel=btn('Open resonance Mandelbrot →',()=>open('mandelbrot'));
 links.append(julia,mandel);
 function sync(){const s=select();julia.disabled=mandel.disabled=conjugate.disabled=!s;
  const exact=mode.value==='exact';julia.textContent=exact?'Open exact Julia →':'Open resonance Julia →';mandel.textContent=exact?'Open exact Mandelbrot →':'Open resonance Mandelbrot →';
  status.textContent=s?(s.primitiveQ===s.q?'Primitive order '+s.q:'Reduced rotation '+s.primitiveP+'/'+s.primitiveQ+' · primitive order '+s.primitiveQ+', not '+s.q)+(exact?' · exact rotation · |λ| = 1 · no detuning':' · '+(s.mirror?'positive':'negative')+' angular detuning'):'Enter integers 1 ≤ p < q ≤ '+R.MAX_Q+'.';
 }
 p.oninput=q.oninput=mode.onchange=sync;sync();root.append(box);return box;
}
const style=el('style');style.textContent=
 '.resonance-picker{border:1px solid #ffffff30;border-radius:9px;padding:10px}.resonance-picker summary{cursor:pointer;font-weight:650}.resonance-form{display:grid;gap:9px;margin-top:10px}.resonance-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.resonance-fields label{min-width:0;display:grid;gap:5px}.resonance-fields input,.resonance-form select{width:100%;min-width:0;box-sizing:border-box;background:#161c2d;color:white;border:1px solid #66738c;border-radius:8px;padding:9px;font:inherit}.resonance-presets{display:flex;flex-wrap:wrap;gap:5px}.resonance-presets .opt{width:auto!important;min-height:38px!important;padding:6px 9px;text-align:center!important}.resonance-fields .opt{min-width:0;overflow-wrap:anywhere}.resonance-form small{line-height:1.4}';
document.head.append(style);
window.QuadraticPair={mount,mountNavigation,openMandelbrot,openJulia};
})();

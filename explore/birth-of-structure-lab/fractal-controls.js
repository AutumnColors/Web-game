'use strict';
/* Iterations, precision mode and the system's own parameters. Hosted collapsed inside Layers (embedded) since the
   separate Fractal controls circle was removed; changing the fractal itself is the back arrow / family launcher. */
function mountFractalControls(root,close,{embedded=false}={}){
 const initial=clone(cfg),next=clone(cfg),family=cfg.fractal,geo=isGeometry(family),busy=()=>!!(window.birthExpeditionActive?.()||window.birthRecordingActive?.());
 if(!embedded){const title=document.createElement('b');title.textContent=eng.name;root.append(title);}
 const note=document.createElement('p');note.className='note';note.textContent='Change the calculation without moving the camera. Apply when ready.';root.append(note);
 const form=document.createElement('div');form.style.cssText='display:grid;gap:12px';root.append(form);
 const addRange=(label,key,min,max,step,value)=>{const row=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');row.style.cssText='display:grid;gap:5px;font-size:13px';out.style.float='right';input.type='range';input.min=min;input.max=max;input.step=step;input.value=value;input.style.cssText='width:100%;accent-color:#a0c9bd';out.textContent=key==='geometryDepth'&&value===0?'Auto':String(value);row.append(document.createTextNode(label),out,input);input.setAttribute('aria-label',label);input.oninput=()=>{next[key]=+input.value;out.textContent=key==='geometryDepth'&&+input.value===0?'Auto':input.value;};form.append(row);};
 const addSelect=(label,key,values,value)=>{const row=document.createElement('label'),input=document.createElement('select');row.style.cssText='display:grid;gap:5px;font-size:13px';input.style.cssText='width:100%;background:#18232d;color:#fff;padding:8px;border:1px solid #66738c;border-radius:8px';for(const [v,t] of values){const opt=document.createElement('option');opt.value=v;opt.textContent=t;input.append(opt);}input.value=String(value);input.setAttribute('aria-label',label);input.onchange=()=>next[key]=+input.value;row.append(label,input);form.append(row);};
 const addButton=(label,fn)=>{const b=document.createElement('button');b.className='opt';b.type='button';b.textContent=label;b.onclick=fn;root.append(b);return b;};
 let seedInput,initialSeedText,applyKernel=null;const kernelMsg={textContent:''};
 if(geo){const g=GEOMETRIC[family];addRange('Construction depth (0 = Auto)','geometryDepth',0,g.max,1,next.geometryDepth||0);for(const d of GEOMETRY_CONTROLS[family])addRange(d.label,d.key,d.min,d.max,d.step,geometryParameters(next)[d.key]);}
 else {
  if(family==='julia'){addSelect('Exponent','juliaPower',[...new Set([...JULIA_EXPONENTS,next.juliaPower])].map(v=>[v,juliaPowerLabel(v)]),next.juliaPower);const row=document.createElement('label');row.style.cssText='display:grid;gap:5px;font-size:13px';seedInput=document.createElement('input');seedInput.type='text';seedInput.setAttribute('aria-label','Julia parameter c');seedInput.value=initialSeedText=juliaSeedParts(next.seed).join(',');seedInput.style.cssText='width:100%;background:#18232d;color:#fff;padding:8px;border:1px solid #66738c;border-radius:8px';row.append('Julia parameter c',seedInput);form.append(row);}
  if(family==='multibrot')addSelect('Polynomial degree','power',[3,4,5,6,7,8].map(v=>[v,String(v)]),next.power);
  const kernel=!!SPACE_REGISTRY[family]?.kernel,history=OrbitHistory.isMode(cfg.mode);
  if(kernel){note.textContent=FamilyKernels.FAMILIES[SPACE_REGISTRY[family].family].distinguished;applyKernel=window.FamilyUI.mountControls(form,next,kernelMsg);}
  if(family==='mandelbrot')note.textContent='The quadratic Mandelbrot rule is fixed. These controls change the finite-orbit calculation, not the mathematical set.';
  const iterations=[0,100,250,500,1000,2000,4000,8000,16000,40000];if(!iterations.includes(next.iter))iterations.push(next.iter);iterations.sort((a,b)=>a-b);
  addSelect('Iteration limit','iter',iterations.map(v=>[v,v===0?'Auto':String(v)]),next.iter);
  const radii=[.5,1,2,4,8,16,32,256];if(!radii.includes(next.radius))radii.push(next.radius);radii.sort((a,b)=>a-b);
  if(history){const help=document.createElement('p');help.className='note';help.textContent='Orbit history uses native double precision and family-specific destination tests. The iteration limit is the observation horizon; stopping radius and precision mode do not apply.';form.append(help);}
  if(family==='julia'&&!next.returnMap&&!history){
   const row=document.createElement('label'),input=document.createElement('input'),help=document.createElement('small');
   row.style.cssText='display:grid;grid-template-columns:auto 1fr;gap:6px;font-size:13px;align-items:center';input.type='checkbox';input.checked=!!next.fullOrbit;input.setAttribute('aria-label','Precision mode');input.onchange=()=>{next.fullOrbit=input.checked;};
   help.className='note';help.style.gridColumn='2';help.textContent='Disable early convergence. Detailed integer-degree Julia views adapt arithmetic precision to pixel scale and degree (up to 180 digits). Coarse previews and specialized phase/coordinate kernels may use standard arithmetic. Enter full decimal digits for c, or -cbrt(2) for the exact quartic cross. May be slower.';row.append(input,document.createTextNode('Precision mode'),help);form.append(row);
  }
  if(!kernel&&!history)addSelect('Stopping radius','radius',radii.map(v=>[v,String(v)]),next.radius);   // kernel families use their own escape or cutoff rules
 }
 const msg=document.createElement('p');msg.className='note';msg.setAttribute('role','status');root.append(msg);
 const kernelMsgText=()=>kernelMsg.textContent;
 addButton('Apply changes',()=>{if(busy()){msg.textContent='Stop the active expedition or recording first.';return;}if(cfg.fractal!==family){msg.textContent='Fractal changed; reopen this panel.';return;}if(seedInput&&seedInput.value!==initialSeedText){const c=parseC(seedInput.value);if(!c){msg.textContent='Enter a valid complex parameter c.';return;}next.seed=c;}if(applyKernel&&!applyKernel()){msg.textContent=kernelMsgText();return;}if(geo)Object.assign(next,geometryParameters(next));const keep={...view};window.FractalLab.apply(mergeComputationDraft(cfg,initial,next),keep);window.birthClearInitialCheckpoint?.();close();});
 addButton(embedded?'Reset computation':'Reset fractal controls',()=>{if(busy()){msg.textContent='Stop the active expedition or recording first.';return;}if(cfg.fractal!==family){msg.textContent='Fractal changed; reopen this panel.';return;}const reset=clone(cfg);if(geo){reset.geometryDepth=0;for(const d of GEOMETRY_CONTROLS[family])reset[d.key]=d.value;}else{reset.iter=DEFAULTS.iter;reset.radius=DEFAULTS.radius;if(family==='julia'){reset.fullOrbit=DEFAULTS.fullOrbit;reset.juliaPower=DEFAULTS.juliaPower;reset.seed={...DEFAULTS.seed};}if(family==='multibrot')reset.power=DEFAULTS.power;if(SPACE_REGISTRY[family]?.kernel){const f=SPACE_REGISTRY[family].family;reset.fk=FamilyKernels.cloneParams(reset.fk);reset.fk[f]=FamilyKernels.normalized(f,FamilyKernels.FAMILIES[f].defaults);}}window.FractalLab.apply(reset,{...view});window.birthClearInitialCheckpoint?.();close();});
 if(!embedded)addButton('Choose another fractal',()=>{if(busy()){msg.textContent='Stop the active expedition or recording first.';return;}close();(window.openFamilyLanding||openCfg)();});
}


// Rebase the computation draft onto the current viewer state. Instrument, palette,
// overlay and camera choices can change while the embedded panel remains open.
function mergeComputationDraft(current,initial,draft){
 const result={...current};
 for(const key of Object.keys(draft)){
  if(JSON.stringify(draft[key])===JSON.stringify(initial[key]))continue;
  const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  result[key]=plain(draft[key])&&plain(initial[key])&&plain(current[key])
   ?mergeComputationDraft(current[key],initial[key],draft[key]):draft[key];
 }
 return result;
}

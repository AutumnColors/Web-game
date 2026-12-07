'use strict';
/* Exponential family controls. Loaded after lab-addons.js.
   Setup sheet: family, named sets, λ (complex, or modulus and angle), resonance p/q, bridge degree.
   Viewer popover (only with the exponential family): anchor, global/local view, return period, sampling radius,
   normalization, the measured signature. Everything goes through the lab's own applyConfig, link and camera. */
(()=>{
const X=window.ExponentialMath; if(!X) return;
const $=id=>document.getElementById(id), CAT=X.catalog();
const fmt=(v,d=6)=>Number.isFinite(v)?(Math.abs(v)>=1e5||(Math.abs(v)<1e-4&&v!==0)?v.toExponential(d-2):(+v.toPrecision(d)).toString()):'—';
const ctext=(z,d=6)=>z?fmt(z.re,d)+(z.im<0?' − ':' + ')+fmt(Math.abs(z.im),d)+'i':'—';
const css=document.createElement('style');
css.textContent=`#pExpo{display:none}#pExpo.on{display:block}#pExpo .chips,#expOptions .chips{display:flex;flex-wrap:wrap;gap:4px}#pExpo .chips button,#expOptions .chips button{margin:0}
#pExpo input[type=text],#pExpo input[type=number],#expOptions input,#expOptions select{width:100%;padding:9px;background:#161c2d;color:#fff;border:1px solid #66738c;border-radius:9px;font-size:15px;box-sizing:border-box}
#pExpo .row,#expOptions .row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#expOptions{display:none;padding:10px 6px;border-top:1px solid #555}#expOptions.on{display:block}
#expOptions .sig{font:12px ui-monospace,Menlo,monospace;white-space:pre-wrap;color:#cfd6e4;margin-top:6px;line-height:1.45}
#expOptions details{margin-top:8px}#expOptions summary{cursor:pointer;font-size:13px;color:#cfd6e4}
.expTag{font-size:10px;padding:1px 6px;border-radius:8px;border:1px solid #888;margin-left:4px;color:#ccc}`;
document.head.append(css);

/* ---------- setup sheet ---------- */
const sheet=document.createElement('div'); sheet.className='params'; sheet.id='pExpo';
sheet.innerHTML=`<div class="lbl">Exponential family</div><div class="seg" id="expFam"></div><div class="note" id="expFamNote"></div>
<div class="lbl" style="margin-top:10px">Named exponential sets</div><div class="chips" id="expNamed"></div>
<div class="lbl" style="margin-top:10px">Parameter λ (editable)</div><input id="expLam" type="text" autocomplete="off" spellcheck="false" aria-label="Parameter lambda">
<div class="row" style="margin-top:6px"><label class="note">|λ| <input id="expMod" type="number" step="any" min="0"></label><label class="note">arg λ (degrees) <input id="expAng" type="number" step="any"></label></div>
<details style="margin-top:8px"><summary>Resonance explorer · λ = e^{2πiθ}</summary>
<div class="chips" id="expRes"></div><input id="expRot" type="text" placeholder="p/q, golden, or a decimal" aria-label="Rotation number">
<div class="note" id="expRotNote">A rational p/q sets the return period q. Irrational and decimal rotations get no exact return period.</div></details>
<div id="expDegRow" style="margin-top:8px"><div class="lbl">Bridge degree n: <output id="expDegOut"></output></div><input id="expDeg" type="range" min="0" max="12" step="1"></div>
<div class="note" id="expSel"></div>`;
const after=$('pMulti'); if(after) after.after(sheet); else $('cfg')?.querySelector('.box')?.append(sheet);
const DEGREES=[1,2,3,4,6,8,12,16,32,64,128,512,4096];
const famItems=Object.entries(X.FAMILIES).map(([v,f])=>({v,t:f.name.replace('Polynomial-to-exponential','Bridge'),s:f.rule}));
const D=()=>window.FractalLab.draft;
function setDraft(patch){ Object.assign(D(),patch); syncSheet(); }
function lamOk(z){ return z&&Number.isFinite(z.re)&&Number.isFinite(z.im); }
function famButtons(){
  const el=$('expFam'); el.replaceChildren();
  for(const it of famItems){ const b=document.createElement('button'); b.type='button'; b.className='opt'; b.dataset.v=it.v; b.innerHTML='<b></b><small></small>'; b.firstChild.textContent=it.t; b.lastChild.textContent=it.s; b.onclick=()=>setDraft({expFamily:it.v}); el.append(b); }
}
function named(){
  const el=$('expNamed'); el.replaceChildren();
  for(const e of CAT){ const b=document.createElement('button'); b.type='button'; b.className='pill'; b.textContent=e.name; b.title=e.description;
    b.onclick=()=>applyNamed(e,true); el.append(b); }
}
function namedConfig(e,base){
  const c={...base,fractal:'exponential',expFamily:e.family,expLambda:{re:e.system.lambda.re,im:e.system.lambda.im},expAnchor:e.anchorPoint?{re:e.anchorPoint.re,im:e.anchorPoint.im}:{re:0,im:0},expPeriod:1,mode:e.layer};
  if(e.returnPeriod) c.expQ=e.returnPeriod; else if(e.q) c.expQ=e.q;
  if(expoField(e.layer)){ c.expNorm='normalized'; c.expMethod='series'; c.expExp='auto'; }
  return c;
}
function applyNamed(e,fromSheet){
  if(fromSheet){ Object.assign(D(),namedConfig(e,D())); syncSheet(); $('expSel').textContent=e.name+(e.nameKind==='descriptive'?' (descriptive catalog name)':'')+' · '+e.classification.label+' ['+e.classification.status+']'; return; }
  applyConfig(namedConfig(e,clone(cfg)),e.camera?{cx:e.camera.cx,cy:e.camera.cy,w:e.camera.w,a:0}:null);
}
const RES=['1/2','1/3','1/4','1/5','1/6','1/7','1/8','golden'];
function resChips(){
  const el=$('expRes'); el.replaceChildren();
  for(const r of RES){ const b=document.createElement('button'); b.type='button'; b.className='pill'; b.textContent=r==='golden'?'Golden mean':r; b.onclick=()=>{ $('expRot').value=r; rotation(r); }; el.append(b); }
}
function rotation(text){
  const r=X.parseRotation(text); if(!r){ $('expRotNote').textContent='Not a rotation number.'; return; }
  const lam=X.lambdaFromRotation(r.theta), patch={expLambda:{re:lam.re,im:lam.im}};
  if(D().expFamily==='classical') patch.expFamily='centered';
  if(r.rational) patch.expQ=r.q;
  setDraft(patch);
  $('expRotNote').textContent=r.rational?'θ = '+r.exact+' → λ = e^{2πi·'+r.exact+'}, return period '+r.q+' offered. The multiplicity is measured in the viewer.':'θ = '+(r.exact||fmt(r.theta,12))+': no finite return period is exact. '+(r.note||'');
}
function syncSheet(){
  const d=D(), on=d.fractal==='exponential'; sheet.classList.toggle('on',on); if(!on) return;
  for(const b of $('expFam').children) b.classList.toggle('on',b.dataset.v===d.expFamily);
  $('expFamNote').textContent={classical:'Asymptotic value 0. No finite critical points. F(z + 2πi) = F(z).',centered:'Fixed point 0 with multiplier λ; asymptotic value −λ. F(z + 2πi) = F(z).',
    bridge:'Polynomial of degree n with critical point −n and critical value −λ; approaches λ(e^z − 1) as n grows. Escape uses a certified bound.',poly:'λz + z²: the polynomial comparison system (a = 1). Escape uses a certified bound.'}[d.expFamily];
  if(document.activeElement!==$('expLam')) $('expLam').value=ctext(d.expLambda,15).replace(/−/g,'-');
  if(document.activeElement!==$('expMod')) $('expMod').value=+Math.hypot(d.expLambda.re,d.expLambda.im).toPrecision(12);
  if(document.activeElement!==$('expAng')) $('expAng').value=+(Math.atan2(d.expLambda.im,d.expLambda.re)*180/Math.PI).toPrecision(12);
  $('expDegRow').style.display=d.expFamily==='bridge'?'block':'none';
  const k=Math.max(0,DEGREES.indexOf(d.expN)); $('expDeg').value=k; $('expDegOut').textContent=d.expN;
}
$('expLam').addEventListener('input',()=>{ const z=parseC($('expLam').value); $('expLam').classList.toggle('bad',!z); if(z) setDraft({expLambda:z}); });
const polar=()=>{ const m=+$('expMod').value, a=+$('expAng').value*Math.PI/180; if(Number.isFinite(m)&&Number.isFinite(a)) setDraft({expLambda:{re:m*Math.cos(a),im:m*Math.sin(a)}}); };
$('expMod').addEventListener('input',polar); $('expAng').addEventListener('input',polar);
$('expRot').addEventListener('change',()=>rotation($('expRot').value));
$('expDeg').addEventListener('input',e=>setDraft({expN:DEGREES[+e.target.value]}));
famButtons(); named(); resChips();
const sync0=syncCfg; syncCfg=function(){ sync0(); syncSheet(); };

/* ---------- viewer popover ---------- */
const box=document.createElement('div'); box.id='expOptions';
box.innerHTML=`<div class="lbl">Exponential system</div><div class="note" id="expSys"></div>
<div class="chips" style="margin-top:6px"><button type="button" class="pill" id="expGlobal">Global view</button><button type="button" class="pill" id="expLocal">Local view · drift</button><button type="button" class="pill" id="expNonlin">Local · nonlinear</button></div>
<div class="lbl" style="margin-top:8px">Anchor (fixed point or cycle start)</div><div class="chips" id="expAnchors"></div>
<details id="expFieldBox"><summary>Local field settings</summary>
<div class="row"><label class="note">Return period q <input id="expQ" type="number" min="1" max="64" step="1"></label><label class="note">Anchor period <input id="expP" type="number" min="1" max="64" step="1"></label></div>
<label class="note">Sampling radius R = <output id="expROut"></output><input id="expR" type="range" min="-12" max="0.5" step="0.01"></label>
<div class="row"><label class="note">Normalization <select id="expNorm"><option value="normalized">÷ R^m (normalized)</option><option value="raw">original field</option><option value="coefficient">÷ A R^m (coefficient)</option></select></label>
<label class="note">Exponent <select id="expExp"><option value="auto">auto (measured)</option>${[1,2,3,4,5,6,7,8,9,10,13,17].map(k=>'<option value="'+k+'">'+k+'</option>').join('')}</select></label></div>
<div class="row"><label class="note">Evaluation <select id="expMethod"><option value="series">stable (Taylor series)</option><option value="direct">direct (shows cancellation)</option></select></label>
<label class="note">Display <select id="expShow"><option value="complex">phase + magnitude</option><option value="mag">magnitude</option><option value="phase">phase</option></select></label></div>
<div class="note">The compatibility normalization of pi-julia-expedition-v2.html (with its numerical floor) is not available: that file was not found.</div></details>
<div class="sig" id="expSig"></div>`;
const pop=$('pop'), dld=$('dldOptions'); if(dld) dld.before(box); else pop?.append(box);
let lastGlobal=null;
function go(patch,cam){ const c={...clone(cfg),...patch}; applyConfig(c,cam===undefined?{...view}:cam); syncBox(); }
$('expGlobal').onclick=()=>{ if(expoField(cfg.mode)) go({mode:'xclass'},lastGlobal); };
$('expLocal').onclick=()=>{ if(!expoField(cfg.mode)) lastGlobal={...view}; go({mode:'xdrift'},null); };
$('expNonlin').onclick=()=>{ if(!expoField(cfg.mode)) lastGlobal={...view}; go({mode:'xnonlin'},null); };
$('expQ').onchange=e=>{ const v=Math.round(+e.target.value); if(v>=1&&v<=64) go({expQ:v}); };
$('expP').onchange=e=>{ const v=Math.round(+e.target.value); if(v>=1&&v<=64) go({expPeriod:v}); };
$('expR').oninput=e=>{ $('expROut').textContent=fmt(Math.pow(10,+e.target.value),4); };
$('expR').onchange=e=>go({expR:Math.pow(10,+e.target.value)});
for(const [id,key] of [['expNorm','expNorm'],['expMethod','expMethod'],['expShow','expShow']]) $(id).onchange=e=>go({[key]:e.target.value});
$('expExp').onchange=e=>go({expExp:e.target.value==='auto'?'auto':+e.target.value});
function syncBox(){
  const on=cfg.fractal==='exponential'; box.classList.toggle('on',on); if(!on) return;
  const sys=X.normalize(expoSystem(cfg)), sing=X.singularValues(sys)[0];
  $('expSys').textContent=X.FAMILIES[sys.family].rule+' · λ = '+ctext(sys.lambda)+(sing?' · '+sing.kind+' '+ctext(sing.z,5):'');
  const el=$('expAnchors'); el.replaceChildren();
  for(const f of X.fixedPoints(sys,4)){ const b=document.createElement('button'); b.type='button'; b.className='pill';
    b.textContent=ctext(f.z,4)+' · '+f.type; b.classList.toggle('on',Math.abs(f.z.re-cfg.expAnchor.re)+Math.abs(f.z.im-cfg.expAnchor.im)<1e-9);
    b.onclick=()=>go({expAnchor:{re:f.z.re,im:f.z.im},expPeriod:1},expoField(cfg.mode)?null:undefined); el.append(b); }
  $('expQ').value=cfg.expQ; $('expP').value=cfg.expPeriod; $('expR').value=Math.log10(cfg.expR); $('expROut').textContent=fmt(cfg.expR,4);
  $('expNorm').value=cfg.expNorm; $('expMethod').value=cfg.expMethod; $('expShow').value=cfg.expShow; $('expExp').value=String(cfg.expExp);
  $('expFieldBox').open=expoField(cfg.mode);
  $('expSig').textContent=signatureText();
}
function signatureText(){
  try{
    const sys=X.normalize(expoSystem(cfg)), s=X.signature(sys,X.C(cfg.expAnchor.re,cfg.expAnchor.im),{q:cfg.expQ,period:cfg.expPeriod}), m=s.measured;
    const rows=m.scaleRows.filter(r=>Number.isFinite(r.slope)).map(r=>'  r='+fmt(r.r,3)+'  slope '+fmt(r.slope,4)+'  winding '+r.winding).join('\n');
    return 'MEASURED at anchor '+ctext(cfg.expAnchor,5)+(cfg.expPeriod>1?' (period '+cfg.expPeriod+')':'')+'\n'+
      'multiplier μ = '+ctext(m.multiplier,8)+' · '+m.multiplierType+(m.rotation&&m.rotation.q?' · rotation '+m.rotation.p+'/'+m.rotation.q:'')+'\n'+
      'nonlinear order '+(m.leadingNonlinearOrder??'—')+'\n'+
      'F^'+cfg.expQ+'(z) − z: order m = '+(m.leadingOrder??'—')+' · A = '+ctext(m.coefficient,8)+'\n'+
      '|A| = '+fmt(m.coefficientModulus,8)+' · arg A = '+fmt(m.coefficientPhase,6)+' rad\n'+
      'separation from lower orders '+(m.separation===Infinity?'exact zeros':fmt(m.separation,3))+' · confidence '+m.confidence+'\n'+
      (m.petals?'petals (Leau–Fatou, from m) '+m.petals.count+'\n':'')+
      'direct check (no series):\n'+rows+'\n'+
      'Winding counts every fixed point of F^q inside |w| = r; it equals m only where no other one is that close.';
  }catch(e){ return 'Anchor is not a cycle of this map ('+e.message+'). Choose a fixed point above or set the anchor period.'; }
}
window.FractalLab.onConfig.push(syncBox);
const sq=syncQuick; syncQuick=function(){ sq(); syncBox(); };
window.ExponentialUI={catalog:CAT,applyNamed,namedConfig};
syncBox();
})();

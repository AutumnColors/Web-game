'use strict';
/* A polynomial in the viewer is read-only: its formula, the way back to the Atlas (the only place where coefficients are
   edited), the other plane, and jumps to its zeros and critical points. */
(()=>{
const F=window.FamilyKernels,L=window.FractalLab;
const box=document.createElement('details');box.id='poly-panel';box.hidden=true;
box.innerHTML=`<summary>Polynomial</summary><div class="poly-body"><output id="poly-rule"></output><a id="poly-edit">Edit in the Atlas →</a><button id="poly-switch" type="button"></button><select id="poly-jump" aria-label="Jump to landmark"></select><small id="poly-hint"></small></div>`;
const css=document.createElement('style');
css.textContent=`
#poly-panel{position:fixed;z-index:9;top:calc(var(--viewer-top,60px) + 12px);left:60px;max-width:min(310px,calc(100vw - 72px));font:14px/1.4 system-ui;color:#eeffff;background:#101d2af5;border:1px solid #486174;border-radius:12px;overflow:auto;max-height:65dvh;overscroll-behavior:contain}
#poly-panel summary{cursor:pointer;padding:10px;color:#82ead4;font-weight:bold}
#poly-panel .poly-body{padding:0 10px 10px;display:grid;gap:8px;width:min(280px,calc(100vw - 96px))}
#poly-panel :is(select,button,a){font:inherit;box-sizing:border-box;width:100%;min-height:44px;background:#172d40;border:1px solid #405769;border-radius:8px;color:white;padding:10px;text-align:left;text-decoration:none}
#poly-panel #poly-edit{background:#1f5f56;border-color:#82ead4}
#poly-panel [hidden]{display:none}
#poly-rule{overflow-wrap:anywhere;max-height:7em;overflow:auto}
#poly-hint{color:#b7d0e3}
body.clean #poly-panel,body:has(#cfg.on) #poly-panel{display:none}`;
document.head.append(css);document.body.append(box);
const get=id=>box.querySelector('#poly-'+id),jump=get('jump'),dyn=()=>L.cfg.fractal==='general',fmt=x=>Number(x.toPrecision(6));
let p=null;
function landmarks(){
 jump.hidden=!dyn();if(!box.open||!dyn())return;
 jump.replaceChildren(new Option('Jump to zero or critical point…',''));
 for(const [kind,name] of [['roots','Zero '],['critical-points','Critical '],['fixed-points','Fixed '],['preimages','Preimage ']])
  for(const m of F.markers(L.cfg,kind,{target:pin})){const o=new Option(name+fmt(m.x)+(m.y?' / '+fmt(m.y)+'i':''));o.point=m;jump.add(o);}
}
function sync(){
 box.hidden=F.SPACES[L.cfg.fractal]?.family!=='general';if(box.hidden)return;
 p=F.normalized('general',L.cfg.fk?.general);
 get('rule').textContent='P(z) = '+Atlas.polynomialText(p.coeff,33);
 get('edit').href=AtlasLinks.editURL(p.coeff,p.active);
 get('switch').textContent=dyn()?'Coefficient plane of a'+p.active:'Julia set of this polynomial';
 get('hint').textContent=dyn()?'':'Each pixel is a value of a'+p.active+'. Mint: attracted, orange: mixed, blue: escapes, gray: unresolved. Tap a point to open its Julia set.';
 landmarks();
}
get('switch').onclick=()=>dyn()?window.FamilyUI.openParameter():window.FamilyUI.openDynamical(pin||p.lambda);
box.ontoggle=landmarks;
jump.onchange=()=>{const m=jump.selectedOptions[0].point;if(!m)return;const P=F.workerParams('general',L.cfg.fk),d=Math.hypot(...F.kernel.familyEval(P,m.x,m.y).d);L.apply(L.clone(L.cfg),{cx:m.x,cy:m.y,w:Math.max(1e-10,4/Math.max(1,d)),a:0});};
L.onConfig.push(sync);sync();
})();

// Native family control. Only commit through the Lab so tiles, pins and links agree.
(()=>{
'use strict';
const F=window.FamilyKernels,L=window.FractalLab;
const box=document.createElement('details');
box.id='poly-editor';box.hidden=true;
box.innerHTML=`<summary>Coefficients</summary>
<div class="poly-body">
<select aria-label="Polynomial preset" id="poly-model"></select>
<a href="../mathematical-atlas/#cat=functions" target="_blank" rel="noopener" style="color:#82ead4">Functions in the Atlas ↗</a><output id="poly-gallery-status"></output>
<details><summary>Blend two polynomials</summary>
<button id="poly-store">Store current as A</button>
<div>Load or edit B, then sweep A → B.</div>
<input aria-label="Blend A to B" type="range" id="poly-blend" min="0" max="1000" value="1000" disabled>
<output id="poly-percent"></output></details>
<div id="poly-rule"></div>
<div class="poly-line"><select id="poly-part" aria-label="Component"><option>Real</option><option>Imaginary</option></select>
<button id="poly-fine">Fine ×0.01</button><button id="poly-center">Recenter</button></div>
<input id="poly-sweep" type="range" min="-1000" max="1000" value="0" aria-label="Vary coefficient">
<output id="poly-value"></output>
<div class="poly-row"><span>Vary</span><span>Real</span><span>Imaginary</span></div>
<div id="poly-rows"></div>
<div class="poly-line"><button id="poly-add">+ Power</button><button id="poly-drop">− Power</button><button id="poly-switch"></button></div>
<select id="poly-jump" aria-label="Jump to landmark"></select>
<div id="poly-hint"></div></div>`;
const css=document.createElement('style');
css.textContent=`
#poly-editor{position:fixed;z-index:9;top:calc(var(--viewer-top,60px) + 12px);left:12px;max-width:min(310px,92vw);font:13px/1.4 system-ui;color:#eeffff;background:#101d2af5;border:1px solid #486174;border-radius:12px;overflow:auto;max-height:65dvh;overscroll-behavior:contain}
#poly-editor summary{cursor:pointer;padding:10px;color:#82ead4;font-weight:bold}
#poly-editor .poly-body{padding:0 10px 10px;display:grid;gap:7px;width:min(280px,84vw)}
#poly-editor :is(input,select,button){font:inherit;min-width:0;max-width:100%;background:#172d40;border:1px solid #405769;border-radius:6px;color:white;padding:6px;box-sizing:border-box}
#poly-editor :is(select,input){width:100%;accent-color:#72e0cf}
#poly-editor .poly-line{display:flex;gap:4px}
#poly-editor .poly-line>*{flex:auto;width:auto}
#poly-editor .poly-row{display:grid;grid-template-columns:46px 1fr 1fr;gap:4px;margin-bottom:3px}
#poly-editor [aria-pressed=true]{background:#217563}
#poly-rows{max-height:24dvh;overflow:auto}
#poly-rule{overflow-wrap:anywhere;color:#b7d0e3;max-height:4em;overflow:auto}
#poly-hint{font-size:12px;color:#b7d0e3}
body.clean #poly-editor,body:has(#cfg.on) #poly-editor{display:none}
`;
document.head.append(css);document.body.append(box);
const get=id=>box.querySelector('#poly-'+id), model=get('model'), rows=get('rows'), slide=get('sweep'),part=get('part'),jump=get('jump');
model.add(new Option('Load a polynomial…',''));
let galleryEntries=[],galleryReady;
function prepareGallery(){
 if(!galleryReady)galleryReady=import('../../shared/universality/polynomial-gallery.mjs').then(async G=>{
  galleryEntries=await G.loadGallery();G.addOptions(model,galleryEntries);get('gallery-status').textContent='';
 }).catch(e=>{galleryReady=null;get('gallery-status').textContent='Gallery unavailable: '+e.message;});
}
let p,center,width,fine=false,busy=false,delay;
const fmt=x=>Number(x.toPrecision(6));
const dyn=()=>L.cfg.fractal==='general';
function value(){
 const [r,i]=p.coeff[p.active];
 box.querySelector('summary').textContent='Coefficients · a'+p.active;
 get('value').textContent='a'+p.active+' = '+fmt(r)+' '+(i<0?'−':'+')+' '+fmt(Math.abs(i))+'i';
 get('rule').textContent='P(z) = '+(p.coeff.map(([x,y],j)=>x||y?'('+fmt(x)+(y?(y>0?'+':'')+fmt(y)+'i':'')+')'+(j?'z^'+j:''):'').filter(Boolean).reverse().join(' + ')||'0');
}
function reset(){
 center=p.coeff[p.active][part.selectedIndex];width=Math.abs(center)||.5;
 slide.value=0;value();
}
function landmarks(){
 jump.hidden=!dyn();jump.replaceChildren(new Option('Jump to zero or critical point…',''));
 if(!dyn())return;
 for(const kind of ['roots','critical-points','fixed-points','preimages']){
   for(const m of F.markers(L.cfg,kind,{target:pin})){
     const opt=new Option(({roots:'Zero ','critical-points':'Critical ','fixed-points':'Fixed ',preimages:'Preimage '})[kind]+fmt(m.x)+(m.y?' / '+fmt(m.y)+'i':''));
     opt.point=m;jump.add(opt);
   }
 }
}
function apply(home=false){
 clearTimeout(delay);delay=null;
 const next=L.clone(L.cfg);
 p.lambda=F.C(...p.coeff[p.active]);next.fk=F.cloneParams(next.fk);
 next.fk.general=F.normalized('general',p);
 next.renorm=null;
 busy=true;
 try{L.apply(next,home?{...F.homeView(next.fractal,next.fk),a:0}:{...L.view});}
 finally{busy=false}
 value();landmarks();
}
function draw(){
 rows.replaceChildren();reset();
 p.coeff.forEach((z,j)=>{
   const row=document.createElement('div'),pick=document.createElement('button');
   row.className='poly-row';pick.textContent='a'+j;pick.setAttribute('aria-pressed',j===p.active);
   pick.onclick=()=>{p.active=j;apply(!dyn());draw()};
   row.append(pick);
   z.forEach((v,k)=>{
     const input=document.createElement('input');input.type='number';input.step='any';input.value=v;
     input.setAttribute('aria-label','a'+j+(k?' imaginary':' real'));
     input.onchange=()=>{
       if(!Number.isFinite(input.valueAsNumber)){input.value=z[k];return}
       z[k]=input.valueAsNumber;apply();reset();
     };
     row.append(input);
   });
   rows.append(row);
 });
 rows.scrollTop=Math.max(0,rows.children[p.active].offsetTop-rows.offsetTop-45);
 get('switch').textContent=dyn()?'Coefficient plane':'Julia plane';
 get('hint').textContent=dyn()?'Select a power to sweep it. H and g* are finite series. Jumps use numerical roots.':'Pixel = active coefficient. Mint = attracted, orange = mixed, blue = escape, gray = unresolved. Pin any pixel to open its Julia plane.';
 landmarks();
}
function sync(){
 if(busy)return;
 clearTimeout(delay);delay=null;
 box.hidden=F.SPACES[L.cfg.fractal]?.family!=='general';
 if(box.hidden)return;
 if(document.readyState==='complete')prepareGallery();
 p=F.normalized('general',L.cfg.fk?.general);draw();
}
model.onchange=()=>{
 if(!model.value)return;
 const id=model.value;model.value='';
 const e=galleryEntries.find(x=>'gallery:'+x.id===id);if(!e)return;
 p={coeff:e.coefficients.map(c=>[...c]),active:e.active};
 apply(true);draw();
};
get('fine').onclick=()=>{fine=!fine;get('fine').setAttribute('aria-pressed',fine);reset()};
get('center').onclick=part.onchange=reset;
get('add').onclick=()=>{if(p.coeff.length<33){p.active=p.coeff.length;p.coeff.push([0,0]);apply();draw()}};
get('drop').onclick=()=>{if(p.coeff.length>3){p.coeff.pop();p.active=Math.min(p.active,p.coeff.length-1);apply();draw()}};
slide.oninput=()=>{
 const k=part.selectedIndex,v=center+width*(fine?.01:1)*slide.value/1000;
 if(!Number.isFinite(v))return;
 p.coeff[p.active][k]=v;rows.children[p.active].children[k+1].value=v;value();
 if(!delay)delay=setTimeout(()=>{delay=null;apply()},100);
};
slide.onchange=()=>apply();
get('switch').onclick=()=>{
 if(dyn())window.FamilyUI.openParameter();
 else window.FamilyUI.openDynamical(pin||p.lambda);
};
box.ontoggle=()=>{if(box.open&&!box.hidden)landmarks()};
jump.onchange=()=>{
 const m=jump.selectedOptions[0].point;if(!m)return;
 const P=F.workerParams('general',L.cfg.fk),d=Math.hypot(...F.kernel.familyEval(P,m.x,m.y).d);
 L.apply(L.clone(L.cfg),{cx:m.x,cy:m.y,w:Math.max(1e-10,4/Math.max(1,d)),a:0});
};
let source,target;
get('store').onclick=()=>{
 source=L.clone(p.coeff);target=null;
 get('blend').disabled=false;get('blend').value=1000;
 get('percent').textContent='A stored. Choose B.';
};
get('blend').oninput=()=>{
 if(!target)target=L.clone(p.coeff);
 const t=+get('blend').value/1000;
 p.coeff=Array.from({length:Math.max(source.length,target.length)},(_,i)=>
   [0,1].map(k=>(1-t)*(source[i]?.[k]||0)+t*(target[i]?.[k]||0)));
 get('percent').textContent='t = '+t;
 if(!delay)delay=setTimeout(()=>{apply();draw()},120);
};
get('blend').onchange=()=>{apply();draw()};
box.addEventListener('change',e=>{
 if(e.target!==get('blend')&&e.target!==jump){target=null;get('blend').value=1000;get('percent').textContent=''}
});
window.addEventListener('load',()=>{if(!box.hidden)prepareGallery();},{once:true});
L.onConfig.push(sync);sync();
})();

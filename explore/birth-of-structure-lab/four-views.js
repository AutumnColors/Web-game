// Two parameter charts and one real slice of the live Julia viewer.
(()=>{
'use strict';
const limit=3.569945671870945,delta=4.669201609,alpha=2.502907875;
const C=r=>r*(2-r)/4, R=c=>1+Math.sqrt(1-4*c);
const gold='#ffd26c',pink='#ff8bc2',mint='#6ae6cc',blue='#8bbfff';
const host=document.createElement('div');
host.id='four-views';
host.hidden=true;
host.innerHTML=`<style>
#four-views section{position:fixed;right:8px;z-index:101;width:min(420px,calc(100vw - 70px));padding:8px;box-sizing:border-box;border:1px solid #425370;border-radius:14px;background:#0b1424f5;color:#dbe7fc;font:12px/1.3 system-ui}
#four-views section:first-of-type{top:calc(60px + env(safe-area-inset-top))}
#four-views section:last-of-type{bottom:calc(5px + var(--step-preview-reserve,0px))}
#four-views header,#four-views nav,#four-views footer{display:flex;align-items:center;gap:4px;justify-content:space-between}
#four-views b{color:#82ead6;font-size:13px}
#four-views button{font:inherit;border:1px solid #405475;color:#e1edff;background:#18283e;border-radius:8px;min-height:30px;padding:3px 7px;cursor:pointer}
#four-views button[aria-pressed=true]{background:#184f50;color:#a9ffed;border-color:#56cdb7}
#four-views [data-cross]{display:flex;align-items:center;justify-content:space-between;gap:4px}
#four-views [data-cross][hidden],#four-views canvas[hidden]{display:none}
#four-views canvas[data-band]{height:14px;cursor:default;margin:4px 0;touch-action:auto}
#four-views main{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0}
#four-views canvas{width:100%;display:block;border-radius:6px;touch-action:none;cursor:crosshair;height:clamp(60px,10dvh,118px)}
#four-views main div{min-width:0;color:#9eb5d6;font-size:11px}
#four-views output{color:#ffda80;font:11px monospace}
#four-views article canvas{height:clamp(75px,13dvh,162px);margin:5px 0}
#four-views label{display:flex;align-items:center;min-width:0;flex:1;gap:4px}
#four-views input{width:0;flex:1;min-width:30px;accent-color:#ff96c5}
#four-views small{font:11px monospace;color:#b6cbe2}
#four-views [data-geometry]{display:flex;gap:6px;align-items:center;margin-top:5px;font-size:11px}
#four-views [data-geometry][hidden]{display:none}
#four-views [data-geometry] select{background:#132641;color:#e1edff;border:1px solid #405475;border-radius:6px;min-height:28px;max-width:45%}
#four-views [data-geometry-status]{color:#d5befa;font-size:10px;line-height:1.2}
@media(max-height:700px){#four-views section{padding:4px}#four-views section:first-of-type{top:54px}#four-views aside{display:none}}
@media(min-width:1000px){#four-views section:first-of-type{left:64px;width:32vw}#four-views section:last-of-type{width:32vw}}
#four-views summary{color:#82ead6;cursor:pointer;padding:7px 0}
#four-views details[open]~main,#four-views details[open]~aside{display:none}
#four-views details label{height:33px;touch-action:pan-y}
#four-views details input{height:30px;accent-color:#6ae6cc}
#four-views [data-scale]{display:flex;align-items:center;gap:5px}
#four-views [data-span]{flex:1}
</style>
<section><header><b></b><button data-start>Start →</button><button data-more aria-label="Zoom parameter maps">δ +</button><button data-home>Full maps</button><button data-fold aria-label="Toggle maps">−</button></header>
<div data-maps>
<details data-axis>
<summary>Real axis · <span data-coordinate></span></summary>
<label>−2 <input aria-label="Full real axis" type="range" min="-2" max="0" step=".00001"> 0</label>
<label>Fine <input aria-label="Fine real axis" type="range" min="0" max="10000" step="1"></label>
<div data-scale><small data-span></small>
<button data-out aria-label="Widen fine range">−</button>
<button data-center>Center</button>
<button data-in aria-label="Narrow fine range">+</button></div>
</details><main>
<div>Logistic tree<br><output></output><canvas width="480" height="260" aria-label="Logistic parameter"></canvas></div>
<div>Mandelbrot<br><output></output><canvas width="480" height="260" aria-label="Mandelbrot parameter"></canvas></div>
</main><div data-cross><button>Cross accumulation</button><output></output></div>
<canvas data-band width="720" height="32" aria-label="Late real orbit and sampled returns"></canvas><aside></aside></div></section>
<section><nav><button>Parabola</button><button>Cobweb</button><button>Returns</button><select aria-label="Return time" style="background:#132641;color:#ffc966;border:0;height:28px"></select><button aria-label="Toggle real graph">−</button></nav>
<article><canvas width="720" height="260" aria-label="Real dynamics"></canvas>
<footer><label>ε<input type="range" min="0" max=".1" step=".001" value="0"></label><label>n<input type="range" min="1" max="32" value="16"></label><small></small></footer>
<div data-geometry hidden><select aria-label="Return geometry"><option value="boundary">Julia boundary</option><option value="line">Straight probe</option></select><span data-geometry-status></span></div></article></section>`;
document.body.append(host);
const q=s=>host.querySelector(s),[tree,mandel,graph]=host.querySelectorAll('canvas:not([data-band])');
const [rx,cx]=host.querySelectorAll('output'),[lift,count]=host.querySelectorAll('footer input');
const [parabola,cobweb,returns,toggle]=host.querySelectorAll('nav button');
const powers=q('select'),geometry=q('[data-geometry] select');
geometry.onchange=()=>change({geometry:geometry.value});
function geometryStatus(text){
 const el=q('[data-geometry-status]');
 if(el.textContent!==text)el.textContent=text;
}
for(let k=0;k<=5;k++)powers.add(new Option('f^'+2**k,k));
powers.onchange=()=>change({zoom:+powers.value});
const start=q('[data-start]'),home=q('[data-home]');
let current,tab=1,background,frame;
const marks=()=>ScenarioEngine.scenarios.find(s=>s.id==='four-views').frames;
function bounds(level){
 if(!level)return [2,4,-2.45,1.05];
 const half=1/delta**level;
 return [limit-half,limit+half,C(limit)-1.475*half,C(limit)+1.475*half];
}
function backdrop(level){
 if(background?.level===level)return background;
 const [lo,hi,left,right]=bounds(level);
 const make=()=>{const c=document.createElement('canvas');c.width=480;c.height=260;return c};
 const a=make(),b=make(),t=a.getContext('2d'),m=b.getContext('2d');
 t.fillStyle='#07101e';t.fillRect(0,0,480,260);
 t.fillStyle='#71e4d7a0';
 for(let i=0;i<480;i++){
  const r=lo+(hi-lo)*i/479;
  let x=.341;
  for(let n=0;n<650+level*450;n++)x=r*x*(1-x);
  for(let n=0;n<170;n++){x=r*x*(1-x);t.fillRect(i,259*(1-x),1.4,1.8)}
 }
 const img=m.createImageData(480,260),max=90+level*80;
 for(let j=0;j<130;j++)for(let i=0;i<480;i++){
  const u=left+(right-left)*i/479,v=(129.5-j)*(right-left)/479;
  let x=0,y=0,n=0;
  while(n<max&&x*x+y*y<=4){const next=x*x-y*y+u;y=2*x*y+v;x=next;n++}
  const k=n===max?0:Math.min(1,Math.log(1+n)/Math.log(max));
  const color=[6+55*k,13+125*k,28+205*k,255];
  img.data.set(color,4*(480*j+i));img.data.set(color,4*(480*(259-j)+i));
 }
 m.putImageData(img,0,0);
 return background={level,a,b};
}
function stroke(g,color,w,...pts){
 g.beginPath();for(const p of pts)g.lineTo(...p);
 g.lineWidth=w;g.strokeStyle=color;g.stroke();
}
function dot(g,x,y,color,size=6){
 g.beginPath();g.arc(x,y,size,0,Math.PI*2);g.fillStyle=color;g.fill();
}
function maps(f){
 const [lo,hi,left,right]=bounds(f.level),{a,b}=backdrop(f.level);
 const t=tree.getContext('2d'),m=mandel.getContext('2d');
 const X=r=>479*(r-lo)/(hi-lo),U=c=>479*(c-left)/(right-left);
 t.drawImage(a,0,0);m.drawImage(b,0,0);
 stroke(m,'#86f9de99',3,[U(-2),130],[U(0),130]);
 for(const r of new Set(marks().map(v=>v.r))){
  dot(t,X(r),251,blue,5);dot(m,U(C(r)),130,blue,5);
 }
 const x=Math.max(4,Math.min(475,X(f.r))),u=U(C(f.r));
 stroke(t,gold,3,[x,0],[x,260]);
 let z=.341;
 for(let i=0;i<1800;i++){z=f.r*z*(1-z);if(i>=1768)dot(t,x,259*(1-z),gold,5)}
 dot(m,u,130,'#ffbc4544',22);dot(m,u,130,gold,11);dot(m,u,130,'#fff',4);
 rx.textContent='r '+f.r.toFixed(7);cx.textContent='c '+C(f.r).toFixed(7);
}
const cross=q('[data-cross]'),strip=q('[data-band]');
function compare(f){
 // At the limit choose a finite offset at the current scale. Reflect the
 // same distance on subsequent presses, without moving the parameter windows.
 const offset=f.r===limit ? .16/delta**Math.max(f.level,f.zoom):Math.abs(f.r-limit);
 const target=limit+(f.r>limit?-offset:offset);
 const [a,b,c,d]=bounds(f.level);
 cross.hidden=target<a||target>b||C(target)<c||C(target)>d||Math.abs(f.r-limit)>.18;
 strip.hidden=cross.hidden;
 if(cross.hidden)return;
 cross.querySelector('output').textContent='Δr '+(f.r===limit?'0':(f.r>limit?'+':'−')+offset.toPrecision(3));
 cross.querySelector('button').onclick=()=>{
  tab=2;
  q('article').hidden=false;toggle.textContent='−';
  change({r:target,crossed:true});
 };
 // A full-width real slice remains visible even while Julia is magnified.
 const g=strip.getContext('2d');
 g.fillStyle='#060d19';g.fillRect(0,0,720,32);
 const N=2**f.zoom;
 let x=.5;
 for(let i=1;i<=4096;i++){
  x=f.r*x*(1-x);
  if(i<=2048)continue;
  g.fillStyle=mint;g.fillRect(x*716,2,3,12);
  if(i%N===0){g.fillStyle=gold;g.fillRect(x*716,17,3,13)}
 }
}
function plot(f){
 powers.hidden=tab!==2;
 powers.value=f.zoom;
 q('[data-geometry]').hidden=!f.zoom;
 geometry.value=f.geometry==='line'?'line':'boundary';
 const g=graph.getContext('2d'),k=tab===2?f.zoom:0,N=2**k;
 const scale=alpha**k, X=x=>360+660*(x-.5)*scale,Y=y=>130-222*(y-.5)*scale;
 const iterate=x=>{for(let j=0;j<N;j++)x=f.r*x*(1-x);return x};
 g.fillStyle='#07101e';g.fillRect(0,0,720,260);
 stroke(g,'#384861',2,[360,0],[360,260]);stroke(g,'#384861',2,[0,130],[720,130]);
 stroke(g,'#879ab9',2,[30,241],[690,19]);
 const path=[];
 for(let i=0;i<=660;i++){const x=.5+(i/660-.5)/scale;path.push([X(x),Y(iterate(x))])}
 stroke(g,mint,4,...path);
 const probe=RealSignature.orbit(f.r,f.x,f.y,f.steps),last=probe.length-1;
 const real=RealSignature.orbit(f.r,f.x,0,last);
 if(tab===1){
  const web=[[X(f.x),Y(0)]];
  for(let i=1;i<=last;i++){
   const a=real[i-1][0],b=real[i][0];
   web.push([X(a),Y(b)],[X(b),Y(b)]);
   dot(g,X(a),Y(b),gold);
  }
  stroke(g,gold,2.5,...web);
 }
 if(tab===2){
  let u=.5;
  for(let j=0;j<256;j++){
   const v=iterate(u);
   if(j>=128)dot(g,X(u),Y(v),gold,3);
   u=v;
  }
 }
 dot(g,X(.5),Y(iterate(.5)),tab===2?pink:gold,7);
 if(tab!==2||f.x!==.5)dot(g,X(f.x),Y(iterate(f.x)),gold,5);
 if(f.y&&tab!==2)for(let i=1;i<=last;i++)dot(g,X(probe[i-1][0]),Y(probe[i][0]),pink,5);
 const dist=Math.hypot(probe[last][0]-real[last][0],probe[last][1]);
 g.font='22px monospace';g.fillStyle=blue;
 g.fillText(tab===2?'f^'+N+'  ×'+scale.toFixed(2):'x '+f.x.toFixed(3),12,25);
 g.fillStyle=pink;g.fillText('ε '+f.y.toFixed(3),600,25);
 q('small').textContent=last+' · Δ '+dist.toPrecision(3)+(last<f.steps?' escaped':'');
 lift.value=f.y;count.value=f.steps;
 [parabola,cobweb,returns].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
}
function fitsNextWindow(f){
 const [lo,hi,left,right]=bounds(f.level+1);
 return f.r>=lo&&f.r<=hi&&C(f.r)>=left&&C(f.r)<=right;
}
function sync(f){
 host.hidden=!f;
 if(!f){current=lastAxis=null;magnification=1;return}
 start.hidden=!!window.birthExpeditionActive?.();
 syncAxis(f);
 if(f===current)return;
 if(!current||current.label!==f.label)tab=f.zoom||f.bands||f.merger?2:1;
 if(f.zoom&&current?.zoom!==f.zoom)tab=2;
 current=f;
 q('b').textContent=f.crossed?(f.r>limit?'After accumulation':'Before accumulation'):f.custom?'Free exploration':f.label;
 q('aside').textContent=f.crossed?'Mint shows late visits. Gold samples every '+2**f.zoom+' steps. Cross again to compare at the same scale.':f.custom?'Drag either map or tap the real graph. Next restores the guided path.':f.hint;
 home.hidden=!f.level;
 q('[data-more]').hidden=f.level>=4||!fitsNextWindow(f);

 home.textContent='δ^'+f.level+' · Full';
 maps(f);compare(f);plot(f);
}
function change(patch,keepCamera=false){
 if(!current)return;
 if(Object.keys(patch).every(k=>patch[k]===current[k]))return;
 const f={...current,...patch,custom:true};
 if(patch.r!==undefined){f.bands=0;f.merger=0;}
 if(f.r!==current.r||f.zoom!==current.zoom){
  const seed={re:C(f.r),im:0};
  applyConfig({...cfg,signature:f,seed},keepCamera?{...view}:{cx:0,cy:0,w:1.38*f.r/alpha**f.zoom,a:Math.PI});
 }else{cfg.signature=f;needDraw=true}
 sync(f);
}
start.onclick=()=>birthPrepareStepPreview();
q('[data-more]').onclick=()=>change({level:current.level+1});
home.onclick=()=>change({level:0});
function fold(button,body){
 button.onclick=()=>{body.hidden=!body.hidden;button.textContent=body.hidden?'+':'−'};
}
fold(q('[data-fold]'),q('[data-maps]'));fold(toggle,q('article'));
[parabola,cobweb,returns].forEach((b,i)=>b.onclick=()=>{q('article').hidden=false;toggle.textContent='−';tab=i;plot(current)});
lift.oninput=()=>change({y:+lift.value});
count.oninput=()=>change({steps:+count.value});
// The parameter maps magnify by δ. Convert additional Julia magnification
// relative to the full portrait into the same parameter scale.
const [full,fine]=host.querySelectorAll('[data-axis] input');
let magnification=1,windowStart,span,lastAxis,sliding=false;
function syncAxis(f,reset=false){
 const c=C(f.r);
 const width=Math.max(1e-11,.2/magnification/Math.max(delta**f.level,
  (4.14/view.w)**(Math.log(delta)/Math.log(alpha))));
 if(!reset&&lastAxis===f&&(sliding||Math.abs(width-span)<span*1e-12))return;
 if(!sliding){
  span=width;
  windowStart=Math.max(-2,Math.min(-span,c-span/2));
  fine.value=10000*(c-windowStart)/span;
 }
 lastAxis=f;
 full.value=c;
 q('[data-coordinate]').textContent='c = '+c.toPrecision(16);
 fine.setAttribute('aria-valuetext',String(c));
 q('[data-span]').textContent='Δc '+span.toPrecision(3);
 q('[data-out]').disabled=magnification===1;
 q('[data-in]').disabled=span<=1e-11;
}
function resizeAxis(factor){
 magnification=Math.max(1,magnification*factor);
 syncAxis(current,true);
}
q('[data-out]').onclick=()=>resizeAxis(.1);
q('[data-in]').onclick=()=>resizeAxis(10);
q('[data-center]').onclick=()=>resizeAxis(1);
full.oninput=()=>moveAlongAxis(R(+full.value),true);
fine.oninput=()=>{
 // Freeze both endpoints until the user recenters or changes zoom.
 sliding=true;
 try{moveAlongAxis(R(Math.min(0,windowStart+span*fine.value/10000)),true)}
 finally{sliding=false}
};
function pick(canvas,event){
 const box=canvas.getBoundingClientRect(),p=Math.max(0,Math.min(1,(event.clientX-box.left)/box.width));
 const f=current;
 if(!f)return;
 if(canvas===graph)return change({x:Math.max(0,Math.min(1,.5+(720*p-360)/660/alpha**(tab===2?f.zoom:0)))});
 const [lo,hi,left,right]=bounds(f.level);
 const isTree=canvas===tree;
 const project=r=>isTree?(r-lo)/(hi-lo):(C(r)-left)/(right-left);
 let r=isTree?lo+p*(hi-lo):R(Math.min(0,Math.max(-2,left+p*(right-left))));
 let best=6/box.width;
 for(const mark of marks()){
  const gap=Math.abs(project(mark.r)-p);
  if(gap<best){best=gap;r=mark.r}
 }
 moveAlongAxis(r,false);
}
function moveAlongAxis(r,keepCamera){
 let level=current.level;
 while(level>0){
  const [a,b,c,d]=bounds(level);
  if(r>=a&&r<=b&&C(r)>=c&&C(r)<=d)break;
  level--;
 }
 change({r,level,crossed:false},keepCamera);
}
for(const canvas of [tree,mandel,graph]){
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pick(canvas,e)};
 canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>pick(canvas,e));
 };
 canvas.onpointercancel=()=>cancelAnimationFrame(frame);
 canvas.onpointerup=e=>{cancelAnimationFrame(frame);if(canvas.hasPointerCapture(e.pointerId))pick(canvas,e)};
}
window.FourViews={sync,bounds,geometryStatus};
})();


/* Fixed-center parameter-plane expedition on the shared Universal Lab renderer. */
(()=>{
'use strict';
const F=window.FractalLab,M=window.MandelbrotSpatialMath,ID='mandelbrot-spatial';
const dock=document.createElement('section');dock.id=ID+'-dock';dock.hidden=true;dock.setAttribute('aria-label','Mandelbrot spatial scaling');
dock.innerHTML=`
 <details open><summary>Mandelbrot · Spatial Scaling</summary><p>Fix a point in the parameter plane. Magnification changes only the camera width, not the selected parameter. Compare δ with other factors and other points; recurrence is a question, not an assumption.</p></details>
 <div class="tutorial-actions"><button data-act="back">← Wider</button><button data-act="next">Magnify →</button><button data-act="play">Play</button><button data-act="stop">Stop</button></div>
 <output data-read aria-live="polite" style="display:block;font:12px monospace;overflow-wrap:anywhere;margin:5px 0"></output>
 <div class="tutorial-actions"><button data-act="pick">Pick on map</button><button data-act="reset">Reset scale</button><button data-act="overview">Whole map</button></div>
 <details><summary>Center and scaling controls</summary>
 <label>Landmark <select data-preset></select></label>
 <label>Real c <input data-re type="number" step="any" style="width: min(180px,60%)"></label>
 <label>Imaginary c <input data-im type="number" step="any" style="width: min(180px,60%)"></label>
 <button data-act="center">Fix center</button>
 <label>Magnification per step <input data-factor type="number" min="1.000001" step="any" style="width:120px"></label>
 <div class="tutorial-actions"><button data-act="delta">Use δ</button><button data-act="factor">Apply factor</button><button data-act="width">Use current width</button></div>
 <p data-note></p>
 </details>
 <details><summary>Compare consecutive scales</summary><p>Matched square windows, same 2,048-iteration escape test. Black means no escape detected; white means escaped. Identical masks do not prove universality (both might be entirely black).</p>
 <button data-act="compare">Compare previous and current</button>
 <div data-comparison style="display:grid;grid-template-columns:1fr 1fr;gap:8px" hidden><div><small data-before></small><canvas data-a width="72" height="72" style="width:100%;max-width:160px;image-rendering:pixelated"></canvas></div><div><small data-after></small><canvas data-b width="72" height="72" style="width:100%;max-width:160px;image-rendering:pixelated"></canvas></div></div>
 <output data-difference aria-live="polite"></output></details>`;
document.body.append(dock);
const q=s=>dock.querySelector(s),btn=k=>q('[data-act='+k+']'),preset=q('[data-preset]'),re=q('[data-re]'),im=q('[data-im]'),factorInput=q('[data-factor]');
for(const p of M.presets)preset.add(new Option(p.label,p.id));preset.add(new Option('Custom point','custom'));
let active=false,picking=false,playing=false,timer=0,updating=false,center={re:0,im:0},baseWidth=1.2,factor=M.delta,level=0,note='';
const valid=()=>F.cfg.fractal==='mandelbrot'&&!F.cfg.polar&&!F.cfg.bottcher&&F.cfg.mode!=='compare';
const camera=(n=level)=>M.frame(center,baseWidth,factor,n);
const locked=()=>active&&!picking;
function pause(){playing=false;clearTimeout(timer);timer=0;}
function invalidate(){q('[data-comparison]').hidden=true;q('[data-difference]').textContent='';}
function sync(){
 if(!active)return;
 const c=camera(),limit=cameraLimit(c).width;
 btn('back').disabled=picking||level===0;btn('next').disabled=picking||camera(level+1).w<limit;
 btn('play').disabled=picking||btn('next').disabled&&!playing;btn('play').textContent=playing?'Pause':'Play';
 btn('pick').textContent=picking?'Cancel picking':'Pick on map';
 btn('compare').disabled=picking||level===0;
 q('[data-read]').textContent=picking?'Browse freely, then tap a point to fix it.':('Fixed c = '+center.re+' , '+center.im+'i · level '+level+' · ×'+(factor**level).toPrecision(7)+' · width '+c.w.toExponential(6));
 q('[data-note]').textContent=note+(btn('next').disabled&&!picking?' · Numerical or configured zoom limit reached.':'');
}
function applyCamera(c,configure=false){
 updating=true;
 try{
  cancelSpatialCameraMotion();
  F.apply(configure?{...F.clone(F.cfg),fractal:'mandelbrot',mode:'binary',polar:false,logPolar:false,bottcher:false,stopMode:'outward',radius:2,iter:0,depth:0,clean:false}:F.clone(F.cfg),c);
 }finally{updating=false;}
}
function show(){applyCamera(camera());invalidate();sync();}
function fix(point,width=baseWidth,id='custom'){
 if(!Number.isFinite(point.re)||!Number.isFinite(point.im)||point.re<eng.cxm-eng.bx||point.re>eng.cxm+eng.bx||Math.abs(point.im-eng.hy)>eng.by){F.toast('Choose finite coordinates within the parameter-plane browsing range');return false;}
 pause();center={re:point.re,im:point.im};baseWidth=Math.max(width,cameraLimit({cx:center.re,cy:center.im,w:width}).width);level=0;picking=false;
 preset.value=id;re.value=String(center.re);im.value=String(center.im);factorInput.value=String(factor);
 note=M.presets.find(p=>p.id===id)?.note||'Custom point · observe the result without assuming a scaling law.';
 show();return true;
}
function advance(n){
 if(!active||picking||!valid()||n<0)return false;
 const c=camera(n);
 if(c.w<cameraLimit(c).width){pause();sync();return false;}
 level=n;show();return true;
}
function tick(){
 if(!playing||!active)return;
 if(!F.settled()){timer=setTimeout(tick,150);return;}
 if(!advance(level+1)){pause();sync();return;}
 timer=setTimeout(tick,1000);
}
function start(){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return false;}
 TutorialShell.activate(ID);window.birthClearInitialCheckpoint?.();
 active=true;pause();picking=false;factor=M.delta;baseWidth=1.2;level=0;
 document.getElementById('cfg').classList.remove('on');dock.hidden=false;
 const p=M.presets[0];center={re:p.re,im:p.im};applyCamera(camera(),true);fix(p,baseWidth,p.id);TutorialShell.sync();return true;
}
function stop(){pause();active=false;picking=false;dock.hidden=true;TutorialShell.deactivate(ID);F.redraw();}
function placeTap(x,y){
 if(!active||!picking||!valid())return false;
 const [real,imag]=F.toWorld(x,y);fix({re:real,im:imag},F.view.w);return true;
}
function browse(overview=false){
 pause();picking=true;invalidate();if(overview)applyCamera({cx:-.7,cy:0,w:HOME.w,a:0});sync();F.redraw();
}
function setFactor(value){
 if(!Number.isFinite(value)||factorInput.value.trim()===''||value<1.000001||value>100){F.toast('Choose a magnification between 1.000001 and 100');return;}
 pause();factor=value;factorInput.value=String(factor);level=0;picking=false;show();
}
function paint(canvas,mask){const ctx=canvas.getContext('2d'),img=ctx.createImageData(canvas.width,canvas.height);for(let i=0;i<mask.length;i++){const v=mask[i]*255;img.data.set([v,v,v,255],4*i);}ctx.putImageData(img,0,0);}
function compare(){
 if(level===0||picking)return;
 pause();sync();const a=M.mask(camera(level-1)),b=M.mask(camera(level));
 paint(q('[data-a]'),a);paint(q('[data-b]'),b);
 q('[data-before]').textContent='Level '+(level-1);q('[data-after]').textContent='Level '+level;
 q('[data-comparison]').hidden=false;q('[data-difference]').textContent='Different samples: '+(100*M.difference(a,b)).toFixed(2)+'% · finite-resolution comparison.';
}
btn('next').onclick=()=>{pause();advance(level+1);};btn('back').onclick=()=>{pause();advance(level-1);};
btn('play').onclick=()=>{if(playing){pause();sync();}else{playing=true;sync();tick();}};
btn('stop').onclick=stop;btn('reset').onclick=()=>{pause();picking=false;level=0;show();};
btn('pick').onclick=()=>{if(picking){picking=false;show();}else browse();};btn('overview').onclick=()=>browse(true);
preset.onchange=()=>{const p=M.presets.find(p=>p.id===preset.value);if(p)fix(p,1.2,p.id);};
btn('center').onclick=()=>{if(re.value.trim()===''||im.value.trim()===''){F.toast('Enter both coordinates');return;}fix({re:Number(re.value),im:Number(im.value)},picking?F.view.w:baseWidth);};
btn('delta').onclick=()=>{factorInput.value=String(M.delta);setFactor(M.delta);};btn('factor').onclick=()=>setFactor(Number(factorInput.value));
btn('width').onclick=()=>{pause();baseWidth=F.view.w;level=0;picking=false;show();};btn('compare').onclick=compare;
function draw(ctx){
 if(!active||!valid())return;
 const [x,y]=F.toScreen(center.re,center.im),r=9*DPR;
 ctx.save();ctx.strokeStyle='#ffb84c';ctx.lineWidth=2*DPR;ctx.beginPath();ctx.moveTo(x-r*2,y);ctx.lineTo(x-r,y);ctx.moveTo(x+r,y);ctx.lineTo(x+r*2,y);ctx.moveTo(x,y-r*2);ctx.lineTo(x,y-r);ctx.moveTo(x,y+r);ctx.lineTo(x,y+r*2);ctx.stroke();ctx.restore();
}
F.onConfig.push(()=>{if(active&&!updating&&(!valid()||F.cfg.clean||locked()&&Object.keys(camera()).some(k=>F.view[k]!==camera()[k])))stop();});
window.addEventListener('resize',()=>{if(!active||picking)return;while(level>0&&camera().w<cameraLimit(camera()).width)level--;if(camera().w!==F.view.w)show();else sync();});
window.MandelbrotSpatial={start,stop,locked,placeTap,draw,status:()=>({active,picking,playing,center:{...center},baseWidth,factor,level,camera:camera()})};
TutorialShell.register(ID,dock,stop);
document.getElementById('mandelbrot-spatial-entry').onclick=start;
})();

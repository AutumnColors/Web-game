// The native Julia canvas uses w = r(½ − z). A half turn keeps logistic x increasing rightward.
(()=>{
'use strict';
const panel=document.createElement('section');
panel.id='real-signature';
panel.style.cssText='position:fixed;top:calc(env(safe-area-inset-top) + 62px);right:9px;width:min(340px,calc(100vw - 74px));max-height:40dvh;overflow:auto;z-index:100;background:#0c1524ed;color:#edf5ff;border:1px solid #465873;border-radius:14px;padding:10px;box-sizing:border-box;font:13px/1.4 system-ui';
panel.hidden=true;


panel.innerHTML=`<details open><summary style="cursor:pointer;color:#86ebdc;font-weight:650"></summary>
<div style="margin:5px 0"></div>
<output style="font:12px monospace;color:#ffda89"></output>
<details><summary style="cursor:pointer;padding:7px 0">Experiment · r, point & depth</summary>
<label>r <input type="range" min="2" max="4" step="0.000001"></label>
<label>x <input type="range" min="0" max="1" step=".01"></label>
<label>y <input type="range" min="-.4" max=".4" step=".01"></label>
<label>Steps <input type="range" min="0" max="32"></label>
<label>Depth <input type="range" min="0" max="8"></label>
<small>Blue [0,1] · gold critical orbit · teal late visits · pink probe · mint preimages. Lab pins use w = r(½ − z).</small>
</details><label data-return-geometry hidden style="margin:6px 0">Return geometry
<select aria-label="Return geometry"><option value="boundary">Julia boundary</option><option value="line">Straight probe</option></select>
<small data-geometry-status style="display:block;font-size:11px"></small></label>
<button type="button" class="pill small">Start guided steps →</button></details>`;
document.body.append(panel);
const [rate,x,y,steps,depth]=panel.querySelectorAll('input');
for(const el of [rate,x,y,steps,depth]){
 el.parentElement.style.cssText='display:grid;grid-template-columns:45px 1fr 55px;align-items:center;min-height:35px';
 el.style.cssText='width:95%;accent-color:#65ddcf';
 el.parentElement.append(document.createElement('span'));
}
const options=panel.querySelector('details details');
options.ontoggle=()=>{
 panel.querySelector('div').hidden=options.open;
 panel.style.maxHeight=options.open?'min(37dvh,310px)':'40dvh';
};
const start=panel.querySelector('button');
const geometryControl=panel.querySelector('[data-return-geometry]'),geometrySelect=geometryControl.querySelector('select');
geometrySelect.onchange=()=>{
 cfg.signature={...cfg.signature,geometry:geometrySelect.value,custom:true};
 needDraw=true;
};
function geometryStatus(text){
 const el=geometryControl.querySelector('[data-geometry-status]');
 if(el.textContent!==text)el.textContent=text;
 window.FourViews.geometryStatus(text);
}
start.onclick=()=>window.birthPrepareStepPreview();
function orbit(r,a,b,n){
 const points=[[a,b]];
 for(let j=0;j<n&&Math.hypot(a,b)<8;j++){
  [a,b]=[r*(a*(1-a)+b*b),r*b*(1-2*a)];
  points.push([a,b]);
 }
 return points;
}
// In Julia coordinates, pull the upper half of the imaginary axis back
// by both square roots of w − c. Conjugation supplies the lower half.
let cache;
function curves(c,d){
 if(cache?.c===c&&cache.d===d)return cache.paths;
 const paths=[];
 let branch=[Array.from({length:161},(_,i)=>[0,8*(i/160)**3])];
 for(let k=1;k<=d;k++){
  paths.push(...branch);
  if(k===d)break;
  branch=branch.flatMap(line=>{
   const root=line.map(([u,v],i)=>{
    // Choose the limiting side at a branch cut using the next sample.
    if(v===0&&i===0)v=line[1][1]<0?-0:0;
    const a=u-c,h=Math.hypot(a,v),s=Math.sqrt((h+Math.abs(a))/2);
    if(!s)return [0,0];
    return a>=0?[s,v/(2*s)]:[Math.abs(v)/(2*s),v<0||Object.is(v,-0)?-s:s];
   });
   return [root,root.map(([u,v])=>[-u,-v])];
  });
 }
 cache={c,d,paths};
 return paths;
}
function update(el){
 const f=cfg.signature,r=el===rate?+rate.value:f.r;
 const signature={...f,r,x:+x.value,y:+y.value,steps:+steps.value,depth:+depth.value,custom:true};
 if(el===rate)applyConfig({...cfg,signature,seed:{re:r*(2-r)/4,im:0}},{...view,w:view.w*r/f.r});
 else{cfg.signature=signature;needDraw=true;}
}
for(const el of [rate,x,y,steps,depth])el.oninput=()=>update(el);
let previous,traceCache;
function returnTrace(r,zoom,c,depth,radius){
 const key=[r,zoom,c,depth,radius].join(':');
 if(traceCache?.key===key)return traceCache.value;
 const value=SignatureGeometry.trace({c,half:.24*r/2.502907875**zoom,depth,returns:2**zoom,radius});
 traceCache={key,value};
 return value;
}
function drawTrace(ctx,segments,color,width){
 ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=width*DPR;
 ctx.beginPath();
 const isolated=[];
 for(const [p,q] of segments){
  const a=toScreen(...p),b=toScreen(...q);
  if(!a.every(Number.isFinite)||!b.every(Number.isFinite))continue;
  // Do not bridge widely separated mapped samples with a fabricated chord.
  if(Math.hypot(a[0]-b[0],a[1]-b[1])>14*DPR){isolated.push(a,b);continue;}
  ctx.moveTo(...a);ctx.lineTo(...b);
 }
 ctx.stroke();
 ctx.beginPath();
 for(const [x,y] of isolated){ctx.moveTo(x+1.25*DPR,y);ctx.arc(x,y,1.25*DPR,0,2*Math.PI);}
 ctx.fill();
}
function draw(ctx){
 const f=cfg.signature;
 const active=f&&cfg.fractal==='julia'&&cfg.juliaPower===2&&!cfg.seed.im&&cfg.seed.re===f.r*(2-f.r)/4&&!cfg.polar&&!cfg.bottcher&&!cfg.returnMap&&!cmp();
 panel.hidden=!active||document.body.classList.contains('clean-view')||document.getElementById('cfg').classList.contains('on');
 window.FourViews.sync(!panel.hidden&&f.atlas?f:null);
 if(f?.atlas)panel.hidden=true;
 if(!active)return;
 const {r,depth:d,steps:n,zoom}=f;
 geometryControl.hidden=!zoom;
 geometrySelect.value=f.geometry==='line'?'line':'boundary';
 const probe=orbit(r,f.x??(r===3?.5:.38),f.y??.12,n);
 const busy=window.birthExpeditionActive?.();
 start.hidden=!!busy;
 if(previous!==f){
  if(previous&&previous.label!==f.label)options.open=false;
  previous=f;
  panel.querySelector('summary').textContent=f.label+' · r = '+Number(r.toFixed(7));
  panel.querySelector('div').textContent=f.custom?'Explore freely. The next checkpoint restores the guided settings.':f.hint;
  for(const [el,val] of [[rate,r],[x,probe[0][0]],[y,probe[0][1]],[steps,n],[depth,d]]){
   el.value=val;el.nextElementSibling.textContent=Number(val.toFixed(5));
  }
  const [a,b]=probe.at(-1);
  panel.querySelector('output').textContent=n?'z'+(probe.length-1)+' = '+a.toFixed(4)+(b<0?' − ':' + ')+Math.abs(b).toFixed(4)+'i':zoom?'x('+2**zoom+') = '+orbit(r,.5,0,2**zoom).at(-1)[0].toFixed(8):'½ → '+(r/4).toFixed(6)+'   ·   c = '+cfg.seed.re.toFixed(6);
 }
 ctx.save();
 ctx.setTransform(1,0,0,1,0,0);
 const pos=([a,b])=>toScreen(r*(.5-a),-r*b);
 function line(points,color,width){
  ctx.beginPath();for(const p of points)ctx.lineTo(...p);
  ctx.strokeStyle=color;ctx.lineWidth=width*DPR;ctx.stroke();
 }
 function dot(p,color,size){
  ctx.beginPath();ctx.arc(...pos(p),size*DPR,0,2*Math.PI);
  ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#101827';ctx.lineWidth=DPR;ctx.stroke();
 }
 line([pos([-8,0]),pos([8,0])],'#bcd8ff80',1);
 line([pos([0,0]),pos([1,0])],'#68bbff',3);
 if(d)for(const path of curves(cfg.seed.re,d))for(const sign of [1,-1])
  line(path.map(([u,v])=>toScreen(u,v*sign)),'#63f5d2b0',1);
 const critical=orbit(r,.5,0,zoom?2**zoom:32);
 if(!zoom&&r<4){
  const late=orbit(r,.5,0,240).slice(-48);
  for(const p of late)dot(p,'#63f5d2',6);
 }
 for(const p of zoom?[critical[0]]:critical.slice(0,33))dot(p,'#ffc35e',4);
 if(zoom){
  if(f.geometry==='line'){
   // Optional analytic probe, distinct from the Julia geometry.
   const source=Array.from({length:81},(_,i)=>[.5+.065/2.502907875**zoom,(i-40)*.005/2.502907875**zoom]);
   const image=source.map(([a,b])=>orbit(r,a,b,2**zoom).at(-1));
   line(source.map(pos),'#e5d9ff',2);
   line(image.map(pos),'#c58bff',4);
   geometryStatus('White: straight probe · purple: return image');
  }else{
   // Match the escape-time view where possible, with a mobile-friendly cap.
   const N=2**zoom,depth=Math.max(N+32,Math.min(256,itFor(view.w))),radius=Math.max(2,cfg.radius||2);
   const trace=returnTrace(r,zoom,cfg.seed.re,depth,radius);
   drawTrace(ctx,trace.source,'#e5d9ff',1.7);
   drawTrace(ctx,trace.image,'#c58bff',2.3);
   geometryStatus(trace.source.length?'White: local escape contour · purple: f^'+N+' image ('+depth+' iter)':'No boundary resolved near ½ ('+depth+' iter)');
  }
  dot(critical.at(-1),'#ff82be',5);
 }
 if(f.atlas&&!zoom){
  const real=orbit(r,f.x,0,probe.length-1);
  for(const p of real)dot(p,'#ffc35e',3);
  dot(real.at(-1),'#ffc35e',5);
 }
 if(n&&(!f.atlas||f.y!==0)){
  line(probe.map(pos),'#ff94cb',1.5);
  probe.forEach((p,i)=>dot(p,'#ff82be',i===probe.length-1?5:3));
 }
 ctx.font='bold '+13*DPR+'px system-ui';ctx.textAlign='center';
 for(const a of [0,.5,1]){
  const [u,v]=pos([a,0]);
  ctx.lineWidth=3*DPR;ctx.strokeStyle='#101827';ctx.fillStyle='white';
  ctx.strokeText(a===.5?'½':a,u,v+22*DPR);ctx.fillText(a===.5?'½':a,u,v+22*DPR);
 }
 ctx.restore();
}
window.RealSignature={draw,orbit,curves,returnTrace};
})();


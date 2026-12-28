/* Minimap for every plane of the Universal Lab (the classical Julia set keeps its Feigenbaum evolution minimap too).
   Plane tab:     the engine's whole-universe backdrop (home layer) with the current viewport; tap to move there.
   Parameter tab: in a dynamical plane that has a parameter plane, that plane with the current parameter;
                  tap to change the parameter while staying in the dynamical plane (camera kept).
   Polynomial Julia zᵈ + c uses Mandelbrot (d = 2) or Multibrot (d = 3…8); kernel families use FamilyKernels. */
(()=>{
'use strict';
const FK=window.FamilyKernels;
const S=132,PS=112;   // CSS size of the map, pixels of a computed parameter overview
const box=document.createElement('section');box.id='lab-minimap';box.hidden=true;box.setAttribute('aria-label','Minimap');
box.innerHTML='<div class="mm-head"><button type="button" data-tab="plane" aria-pressed="true">Plane</button><button type="button" data-tab="parameter" aria-pressed="false">Parameter</button><button type="button" class="mm-close" aria-label="Close minimap">×</button></div><canvas width="'+2*S+'" height="'+2*S+'" aria-label="Minimap: tap to move"></canvas><small class="mm-note"></small>';
document.body.append(box);
const style=document.createElement('style');
style.textContent='#lab-minimap{position:fixed;right:calc(8px + env(safe-area-inset-right));top:calc(var(--viewer-top,60px) + 8px);z-index:8;width:'+(S+12)+'px;box-sizing:border-box;background:#101624ee;color:#eef6ff;border:1px solid #ffffff55;border-radius:12px;padding:6px;font:11px system-ui;box-shadow:0 3px 12px #0005}'+
 '#lab-minimap .mm-head{display:flex;gap:4px;margin-bottom:5px}#lab-minimap .mm-head button{flex:1;min-height:28px;background:#1d2738;color:inherit;border:1px solid #ffffff35;border-radius:7px;font:inherit;padding:0 4px}'+
 '#lab-minimap .mm-head button[aria-pressed=true]{background:#e8f2ff;color:#101624}#lab-minimap .mm-head .mm-close{flex:0 0 28px;font-size:17px}#lab-minimap .mm-head button[hidden]{display:none}'+
 '#lab-minimap canvas{display:block;width:'+S+'px;height:'+S+'px;border-radius:7px;background:#000;touch-action:none;cursor:crosshair}#lab-minimap .mm-note{display:block;margin-top:4px;line-height:1.25;overflow-wrap:anywhere}'+
 '#lab-minimap[hidden],body.clean #lab-minimap,body.clean-view #lab-minimap,body:has(#cfg.on) #lab-minimap{display:none!important}';
document.head.append(style);
const canvas=box.querySelector('canvas'),g=canvas.getContext('2d'),note=box.querySelector('.mm-note'),tabs=[...box.querySelectorAll('[data-tab]')];
let open=false,tab='plane',lastKey='',paramCache={key:'',img:null,view:null};

/* ---------- which planes ---------- */
function cartesian(){return coordOf(cfg)==='cartesian'&&!cfg.polar&&!cfg.bottcher&&!cfg.expCoord;}
// the parameter plane paired with the current dynamical plane: {kind, view, point, render(), apply(p)}
function parameterPlane(){
  if(cfg.fractal==='julia'){
    const d=cfg.juliaPower;if(!(d===2||[3,4,5,6,7,8].includes(d)))return null;
    return {key:'poly:'+d,degree:d,title:d===2?'Mandelbrot':'Multibrot d = '+d,name:'c',view:d===2?{cx:-.75,cy:0,w:3.1}:{cx:0,cy:0,w:3},point:{re:cfg.seed.re,im:cfg.seed.im},
      render:v=>polynomialPlane(d,v),apply:p=>window.FractalLab.apply({...clone(cfg),seed:{re:p.re,im:p.im}},{...view})};
  }
  const s=SPACE_REGISTRY[cfg.fractal]?.kernel?FK.SPACES[cfg.fractal]:null;
  if(!s||s.kind!=='dynamical'||!FK.otherSpace(s.id))return null;
  const pc=FK.parameterConfig(cfg);if(!pc)return null;
  const fam=s.family,k=FK.paramKey(fam),home=FK.homeView(pc.fractal,pc.fk),rest=FK.cloneParams(pc.fk);if(rest[fam])delete rest[fam][k];
  return {plane:{fractal:pc.fractal,fk:pc.fk},key:'fk:'+pc.fractal+':'+JSON.stringify(rest),title:FK.SPACES[pc.fractal].title,name:k==='c'?'c':'λ',view:{cx:home.cx,cy:home.cy,w:home.w},point:{re:pc.probe.re,im:pc.probe.im},
    render:v=>{const r=FK.renderTile(pc.fractal,pc.fk,{...v,a:0},PS,PS,FK.SPACES[pc.fractal].defaultLayer);const c=document.createElement('canvas');c.width=PS;c.height=PS;const img=c.getContext('2d').createImageData(PS,PS);new Uint32Array(img.data.buffer).set(r.colors.o);c.getContext('2d').putImageData(img,0,0);return c;},
    apply:p=>{const d=FK.dynamicalConfig({...clone(cfg),fractal:pc.fractal,fk:pc.fk},p);window.FractalLab.apply({...clone(cfg),fk:d.fk},{...view});}};
}
function polynomialPlane(d,v){
  const c=document.createElement('canvas');c.width=PS;c.height=PS;const x=c.getContext('2d'),img=x.createImageData(PS,PS),M=160;
  for(let j=0;j<PS;j++)for(let i=0;i<PS;i++){
    const cr=v.cx+(i+.5-PS/2)*v.w/PS,ci=v.cy-(j+.5-PS/2)*v.w/PS;let a=0,b=0,k=0;
    while(k<M&&a*a+b*b<=4){let pr=a,pi=b;for(let q=1;q<d;q++){const t=pr*a-pi*b;pi=pr*b+pi*a;pr=t;}a=pr+cr;b=pi+ci;k++;}
    const o=4*(j*PS+i),t=k===M?0:Math.min(1,Math.log1p(k)/Math.log(40));
    img.data[o]=k===M?0:20+90*t;img.data[o+1]=k===M?0:35+150*t;img.data[o+2]=k===M?0:70+170*t;img.data[o+3]=255;
  }
  x.putImageData(img,0,0);return c;
}
function planeAvailable(){return !!home&&cartesian();}
function available(){return !!window.modularViewer|| planeAvailable()||!!parameterPlane();}

/* ---------- drawing ---------- */
function planeWindow(){const w=.45*home.w;return {cx:home.cx,cy:home.cy,w};}
function toMap(win,x,y){return [(x-win.cx)/win.w*2*S+S,-(y-win.cy)/win.w*2*S+S];}
function fromMap(win,mx,my){return {re:win.cx+(mx-S)/(2*S)*win.w,im:win.cy-(my-S)/(2*S)*win.w};}
function drawMarker(x,y,color){const inside=x>=0&&y>=0&&x<=2*S&&y<=2*S,cx=Math.max(6,Math.min(2*S-6,x)),cy=Math.max(6,Math.min(2*S-6,y));
  g.lineWidth=3;g.strokeStyle='#000';g.beginPath();g.arc(cx,cy,inside?7:9,0,2*Math.PI);g.stroke();g.lineWidth=2;g.strokeStyle=color;g.beginPath();g.arc(cx,cy,inside?7:9,0,2*Math.PI);g.stroke();
  if(inside){g.beginPath();g.moveTo(cx-12,cy);g.lineTo(cx-4,cy);g.moveTo(cx+4,cy);g.lineTo(cx+12,cy);g.moveTo(cx,cy-12);g.lineTo(cx,cy-4);g.moveTo(cx,cy+4);g.lineTo(cx,cy+12);g.stroke();}}
function miniConfig(pp){const c={...cfg,polar:false,logPolar:false,bottcher:false,expCoord:false,renorm:null,returnMap:null};return !pp?null:pp.degree===2?{...c,fractal:'mandelbrot'}:pp.degree?{...c,fractal:'multibrot',power:pp.degree}:{...c,...pp.plane};}
function drawLandmarks(win,c){
  if(!c||!JuliaAlbumMarkers.axesEnabled(c))return;
  const [x,y]=toMap(win,0,0),limit=2*S;g.save();g.lineWidth=1.25;
  if(y>=0&&y<=limit){g.strokeStyle='#67e8f9';g.beginPath();g.moveTo(0,y);g.lineTo(limit,y);g.stroke();}
  if(x>=0&&x<=limit){g.strokeStyle='#c4b5fd';g.beginPath();g.moveTo(x,0);g.lineTo(x,limit);g.stroke();}
  const dots=[],crowd=JuliaAlbumMarkers.plane(c);   // the first of several unresolved points stands for them, accumulation points first
  for(const p of JuliaAlbumMarkers.overviewItems(c)){const [mx,my]=toMap(win,p.re,p.im);if(mx<0||mx>limit||my<0||my>limit||crowd&&dots.some(d=>Math.hypot(d[0]-mx,d[1]-my)<7))continue;dots.push([mx,my]);
    g.fillStyle=p.cycle?'#4ade80':p.accumulation?'#ff9f43':p.personal?'#66e0ff':'#ffe5a3';g.beginPath();g.arc(mx,my,2.8,0,2*Math.PI);g.fill();}
  g.restore();
}
function magneticMapPoint(win,mx,my,c){const p=fromMap(win,mx,my);return c?JuliaAlbumMarkers.snapWorld(p.re,p.im,c,canvas.getBoundingClientRect().width/win.w,6)||p:p;}
function drawPlane(){
  if(!planeAvailable()){g.fillStyle='#101624';g.fillRect(0,0,2*S,2*S);note.textContent=home?'Plane map uses Cartesian coordinates.':'Overview is still rendering…';return;}
  const win=planeWindow(),src=home.imgs?.[0];
  g.fillStyle='#000';g.fillRect(0,0,2*S,2*S);
  if(src){const sx=(win.cx-win.w/2-(home.cx-home.w/2))/home.sx,sy=((home.cy+home.w/2*home.H/home.W)-(win.cy+win.w/2))/home.sx,sw=win.w/home.sx;g.imageSmoothingEnabled=true;g.drawImage(src,sx,sy,sw,sw,0,0,2*S,2*S);}
  drawLandmarks(win,cfg);
  window.ChaoticBandOverlay?.draw(g,cfg,(re,im)=>{const [x,y]=toMap(win,re,im);return [{x,y,x0:0,y0:0,w:2*S,h:2*S}];},{mini:true});
  const corners=[[0,0],[Wd,0],[Wd,Hd],[0,Hd]].map(([x,y])=>toWorld(x,y)).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>toMap(win,p[0],p[1]));
  if(corners.length===4){
    const size=Math.max(...corners.map(p=>Math.hypot(p[0]-corners[0][0],p[1]-corners[0][1])));
    if(size<10){const [x,y]=toMap(win,view.cx,view.cy);drawMarker(x,y,'#ffd27a');}
    else{g.lineWidth=3;g.strokeStyle='#000';g.beginPath();corners.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.stroke();g.lineWidth=2;g.strokeStyle='#ffd27a';g.stroke();}
  }
  if(pin){const [x,y]=toMap(win,pin.re,pin.im);g.fillStyle='#fff';g.beginPath();g.arc(x,y,3.5,0,2*Math.PI);g.fill();}
  const zoom=HOME.w/view.w;note.textContent='Tap to move · zoom '+(zoom<1e4?zoom.toPrecision(3):zoom.toExponential(2))+'×';
}
function drawParameter(){
  const pp=parameterPlane();if(!pp){g.fillStyle='#101624';g.fillRect(0,0,2*S,2*S);note.textContent='No parameter plane for this system.';return;}
  if(paramCache.key!==pp.key){paramCache={key:pp.key,img:null,view:pp.view};try{paramCache.img=pp.render(pp.view);}catch(e){paramCache.error=e.message;}}
  g.fillStyle='#000';g.fillRect(0,0,2*S,2*S);if(paramCache.img){g.imageSmoothingEnabled=false;g.drawImage(paramCache.img,0,0,2*S,2*S);}
  drawLandmarks(pp.view,miniConfig(pp));
  const [x,y]=toMap(pp.view,pp.point.re,pp.point.im);drawMarker(x,y,'#7fe3ff');
  note.textContent=paramCache.error||pp.title+' · '+pp.name+' = '+(+pp.point.re.toPrecision(8))+(pp.point.im<0?' − ':' + ')+Math.abs(+pp.point.im.toPrecision(8))+'i · tap to change '+pp.name;
}
function draw(){
  if(window.modularViewer){
   tabs[0].hidden=false;tabs[1].hidden=true;tabs[0].setAttribute('aria-pressed','true')
   window.modularViewer.drawOverview(canvas,note)
   return
  }
  const pp=parameterPlane(),pa=planeAvailable();
  tabs[1].hidden=!pp;tabs[0].hidden=!pa&&!!pp;
  if(tab==='parameter'&&!pp)tab='plane';if(tab==='plane'&&!pa&&pp)tab='parameter';
  for(const t of tabs)t.setAttribute('aria-pressed',String(t.dataset.tab===tab));
  tab==='parameter'?drawParameter():drawPlane();
}
function key(){if(window.modularViewer)return window.modularViewer.mapKey();return JSON.stringify([tab,cfg.fractal,cfg.seed,cfg.fk,cfg.juliaPower,cfg.power,cfg.polar,cfg.bottcher,cfg.expCoord,view.cx,view.cy,view.w,view.a,Wd,Hd,pin&&[pin.re,pin.im],home?.imgs?.length,home&&home.w,JuliaAlbumMarkers.revision(),window.ChaoticBandOverlay?.revision()]);}
function tick(){if(!open)return;const k=key();if(k!==lastKey){lastKey=k;draw();}birthSchedulePassiveUI(tick);}   // stays open across systems; draw() explains when a tab is unavailable
function show(){if(!available())return false;open=true;box.hidden=false;lastKey='';tick();return true;}
function hide(){open=false;box.hidden=true;}
function busy(){if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()||window.MandelbrotSpatial?.locked?.()||window.labTime?.state?.()){window.FractalLab.toast('Stop the current journey or time playback first.');return true;}return false;}
canvas.addEventListener('click',e=>{
  const r=canvas.getBoundingClientRect(),mx=(e.clientX-r.left)/r.width*2*S,my=(e.clientY-r.top)/r.height*2*S;
  if(window.modularViewer){window.modularViewer.recenter(mx/(2*S),my/(2*S));return}
  if(busy())return;
  if(tab==='parameter'){const pp=parameterPlane();if(!pp)return;pp.apply(magneticMapPoint(pp.view,mx,my,miniConfig(pp)));}
  else if(planeAvailable()){const p=magneticMapPoint(planeWindow(),mx,my,cfg);cancelSpatialCameraMotion();window.FractalLab.apply(clone(cfg),{...view,cx:p.re,cy:p.im});}
  lastKey='';
});
for(const t of tabs)t.onclick=()=>{tab=t.dataset.tab;lastKey='';draw();};
box.querySelector('.mm-close').onclick=hide;
window.LabMinimap={available,get open(){return open;},show,hide,toggle:()=>open?(hide(),false):show(),tab:t=>{tab=t;lastKey='';if(open)draw();},state:()=>({open,tab,parameter:!!parameterPlane(),plane:planeAvailable()})};
})();

/* From Ripples to Geometry — a playable reconstruction of the research journey.
   UI only: every number comes from ripples-math.js (window.RipplesMath).
   Chapters 1 and 10 (return) use the lab's own Mandelbrot renderer; chapters 2–10 draw on an
   isolated, zoomable plotting stage laid over the viewer. Nothing here changes other expeditions. */
(()=>{
'use strict';
const F=window.FractalLab,M=window.RipplesMath,ID='ripples-geometry',TAU=Math.PI*2,DEG=180/Math.PI;
if(!F||!M||!window.TutorialShell)return;

/* ---------- preferences (persistent) ---------- */
const PREF_KEY='ripples-geometry-prefs-v1';
const DEFAULT_PREFS={chapter:0,ch1Mode:'waves',ch1Iter:30,coords:'cartesian',fixedScale:true,radius:.75,probe:3,probeView:'all',anchor:8,geometry:'pentagon',ideal:false,gallery:true,dustSource:'S',dustMode:'phase',dustOnMap:false,freeAngle:137.5,
 lamR:.9,lamDeg:72,window:0,cfg:7,sensRender:true,components:{rho:true,rot:true,time:true,beta:true}};
let prefs=(()=>{try{const p=JSON.parse(localStorage.getItem(PREF_KEY)||'{}');return {...DEFAULT_PREFS,...p,components:{...DEFAULT_PREFS.components,...(p.components||{})}};}catch(_){return {...DEFAULT_PREFS};}})();
const savePrefs=()=>{try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}catch(_){}};

/* ---------- numerical cache (shared between chapters) ---------- */
const cache=new Map();
function traj(r,theta,N){
 const key=r.toFixed(12)+'|'+M.wrap(theta).toFixed(12),hit=cache.get(key);
 if(hit&&hit.N>=N)return hit;
 const t=M.trajectory(M.polar(r,theta),Math.max(N,hit?.N||0));cache.set(key,t);return t;
}
const lazy=fn=>{let v;return ()=>v??(v=fn());};
const perfection=lazy(()=>M.configs().map(c=>M.perfectionTest(c)));
const contraction=lazy(()=>M.configs().map(c=>M.contractionTest(c)));
const unifications=lazy(()=>perfection().map(r=>M.unify(r.traj)));
let field=null,fieldBusy=false;
const ringCache=new Map();

/* ---------- formatting ---------- */
const fmt=(x,d=4)=>!Number.isFinite(x)?String(x):x===0?'0':Math.abs(x)>=1e5||Math.abs(x)<1e-3?x.toExponential(d-1):x.toFixed(d);
const fmtLP=(l,p)=>{ // value e^{l + ip} without underflow
 const ang=(M.wrap(p)*DEG).toFixed(2)+'°';
 if(prefs.coords==='polar'){const e=l/Math.LN10,ex=Math.floor(e),m=10**(e-ex);return (ex<-3||ex>4?m.toFixed(3)+'e'+ex:fmt(Math.exp(l)))+' ∠ '+ang;}
 const m=Math.exp(l);if(m===0||m<1e-290){const e=l/Math.LN10,ex=Math.floor(e),mm=10**(e-ex);return '('+(mm*Math.cos(p)).toFixed(3)+(Math.sin(p)<0?' − ':' + ')+Math.abs(mm*Math.sin(p)).toFixed(3)+'i)e'+ex;}
 const re=m*Math.cos(p),im=m*Math.sin(p);return fmt(re)+(im<0?' − ':' + ')+fmt(Math.abs(im))+'i';
};
const fmtC=z=>z.re===0&&z.im===0?'0':fmtLP(Math.log(M.cabs(z)),M.carg(z));
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const table=(head,rows)=>'<div class="rg-table"><table><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</table></div>';
const probeColor=(j,n=12,a=1)=>'hsla('+Math.round(360*j/n)+',80%,64%,'+a+')';
const geometryById=id=>M.GEOMETRIES.find(g=>g.id===id)||M.GEOMETRIES[2];
const cfgList=M.configs();

/* ---------- styles ---------- */
const style=document.createElement('style');style.textContent=`
#${ID}-dock .rg-head{display:flex;align-items:center;gap:6px}#${ID}-dock .rg-head strong{flex:1;font-size:14px}
#${ID}-dock .rg-head button{min-height:30px;padding:3px 10px}
#${ID}-dock .rg-progress{height:4px;background:#ffffff1f;border-radius:2px;margin:5px 0 3px;overflow:hidden}#${ID}-dock .rg-progress i{display:block;height:100%;background:#5ec9b7;transition:width .2s}
#${ID}-dock .rg-nav{display:flex;gap:5px;align-items:center}#${ID}-dock .rg-nav select{flex:1;min-width:0}#${ID}-dock .rg-nav button{min-width:44px}
#${ID}-dock .rg-objective{color:#fff;margin:6px 0 4px;font-weight:600}
#${ID}-dock .rg-controls{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:4px 0}
#${ID}-dock .rg-controls label{padding:0}#${ID}-dock .rg-controls input[type=range]{flex:1;min-width:110px}
#${ID}-dock .rg-controls button[aria-pressed=true]{background:#2f6b62;border-color:#5ec9b7}
#${ID}-dock .rg-time{display:flex;gap:5px;margin:5px 0}#${ID}-dock .rg-time button{flex:1;min-height:44px;font-size:17px}
#${ID}-dock output.rg-read{display:block;font:12px ui-monospace,monospace;color:#e6eef6;white-space:pre-wrap;overflow-wrap:anywhere;margin:3px 0}
#${ID}-dock details.rg-cat{border-left:3px solid;padding:0 0 0 8px;margin:6px 0}#${ID}-dock details.rg-cat>div{font-size:12.5px;color:#c8d4df;line-height:1.4}
#${ID}-dock details.rg-measured{border-color:#5ec9b7}#${ID}-dock details.rg-theory{border-color:#8fa8ff}#${ID}-dock details.rg-open{border-color:#ffb84c}
#${ID}-dock .rg-table{overflow-x:auto;margin:4px 0}#${ID}-dock table{border-collapse:collapse;font:11px ui-monospace,monospace}#${ID}-dock td,#${ID}-dock th{padding:2px 5px;border-bottom:1px solid #ffffff1a;text-align:right;white-space:nowrap}
#${ID}-dock .ok{color:#7ee2a8}#${ID}-dock .bad{color:#ff8a8a}#${ID}-dock .warn{color:#ffcf7a}
#${ID}-dock .rg-eq{font:13px 'STIX Two Math','Cambria Math',serif;color:#fff;margin:3px 0}
#${ID}-dock .rg-foot{display:flex;gap:5px;margin:6px 0 2px}#${ID}-dock .rg-foot button{flex:1}
#${ID}-stage{position:fixed;z-index:2202;background:#0b0f18;touch-action:none;display:none}#${ID}-stage canvas{width:100%;height:100%;display:block;touch-action:none}
#${ID}-restore{position:fixed;right:calc(12px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));z-index:2205;min-height:44px;padding:8px 14px;border-radius:22px;border:1px solid #5ec9b7;background:#101624e8;color:#e1fff8;font:13px system-ui;display:none}
`;document.head.append(style);

/* ---------- dock ---------- */
const dock=document.createElement('section');dock.id=ID+'-dock';dock.hidden=true;dock.setAttribute('aria-label','From Ripples to Geometry');
dock.innerHTML=`
<div class="rg-head"><strong>From Ripples to Geometry</strong><button data-act="clean" aria-label="Clean view">Clean</button><button data-act="stop" aria-label="Exit expedition">Exit</button></div>
<div class="rg-progress" aria-hidden="true"><i></i></div>
<div class="rg-nav"><button data-act="prev-ch" aria-label="Previous chapter">‹</button><select data-act="chapter" aria-label="Chapter"></select><button data-act="next-ch" aria-label="Next chapter">›</button></div>
<div class="rg-objective" data-objective></div>
<div class="rg-controls" data-controls></div>
<div class="rg-time" data-timebar><button data-act="restart" aria-label="Restart">⏮</button><button data-act="back" aria-label="Step backward">◀</button><button data-act="play" aria-label="Play">▶</button><button data-act="fwd" aria-label="Step forward">▶|</button></div>
<output class="rg-read" data-read aria-live="polite"></output>
<details class="rg-cat rg-measured" data-measured><summary>Measured</summary><div></div></details>
<details class="rg-cat rg-theory" data-theory><summary>Explanation</summary><div></div></details>
<details class="rg-cat rg-open" data-open><summary>Open hypotheses</summary><div></div></details>
<div class="rg-foot"><button data-act="csv">Export CSV</button></div>`;
document.body.append(dock);
const q=s=>dock.querySelector(s),btn=k=>q('[data-act="'+k+'"]');
const restoreBtn=document.createElement('button');restoreBtn.id=ID+'-restore';restoreBtn.type='button';restoreBtn.textContent='Show controls';document.body.append(restoreBtn);

/* ---------- stage ---------- */
const stage=document.createElement('div');stage.id=ID+'-stage';const cv=document.createElement('canvas');cv.setAttribute('aria-label','Expedition visualization');stage.append(cv);document.body.append(stage);
const ctx=cv.getContext('2d');let SW=1,SH=1,SDPR=1,dirty=true;
const views=new Map();const viewOf=id=>{const k=chapter+':'+id;if(!views.has(k))views.set(k,{zoom:1,dx:0,dy:0});return views.get(k);};
let panels=[];

function transform(p){
 const b=p.bounds(),v=viewOf(p.id),pad=p.kind==='graph'?{l:38,r:6,t:20,b:18}:{l:6,r:6,t:20,b:6};
 const ix=p.x+pad.l,iy=p.y+pad.t,iw=Math.max(10,p.w-pad.l-pad.r),ih=Math.max(10,p.h-pad.t-pad.b);
 let x0=b.x0,x1=b.x1,y0=b.y0,y1=b.y1;
 if(!(x1>x0)){const m=Math.abs(x0)||1;x0-=m*.5;x1+=m*.5;}if(!(y1>y0)){const m=Math.abs(y0)||1;y0-=m*.5;y1+=m*.5;}
 let cx=(x0+x1)/2+v.dx,cy=(y0+y1)/2+v.dy,hw=(x1-x0)/2/v.zoom,hh=(y1-y0)/2/v.zoom;
 if(p.kind!=='graph'){hw*=1.08;hh*=1.08;const ar=iw/ih;if(hw/hh<ar)hw=hh*ar;else hh=hw/ar;}
 return {ix,iy,iw,ih,cx,cy,hw,hh,sx:x=>ix+(x-(cx-hw))/(2*hw)*iw,sy:y=>iy+((cy+hh)-y)/(2*hh)*ih,inv:(px,py)=>[cx-hw+(px-ix)/iw*2*hw,cy+hh-(py-iy)/ih*2*hh]};
}
function niceTicks(a,b,n=4){const span=b-a;if(!(span>0))return [a];const step0=span/n,mag=10**Math.floor(Math.log10(step0)),s=[1,2,5,10].map(x=>x*mag).find(x=>x>=step0)||mag*10;const out=[];for(let t=Math.ceil(a/s)*s;t<=b+1e-9*s;t+=s)out.push(+t.toPrecision(12));return out;}
function drawPanel(p){
 const T=transform(p);ctx.save();
 ctx.fillStyle='#0f1522';ctx.fillRect(p.x+1,p.y+1,p.w-2,p.h-2);ctx.strokeStyle=p.selected?'#5ec9b7':'#ffffff22';ctx.lineWidth=1;ctx.strokeRect(p.x+.5,p.y+.5,p.w-1,p.h-1);
 ctx.fillStyle='#dfe8f2';ctx.font='600 11px system-ui';ctx.textBaseline='top';ctx.fillText(p.title,p.x+6,p.y+5,p.w-12);
 ctx.beginPath();ctx.rect(T.ix,T.iy,T.iw,T.ih);ctx.clip();
 if(p.kind==='graph'){
  ctx.font='10px system-ui';ctx.strokeStyle='#ffffff14';ctx.fillStyle='#9fb0c2';
  for(const t of niceTicks(T.cx-T.hw,T.cx+T.hw)){const x=T.sx(t);ctx.beginPath();ctx.moveTo(x,T.iy);ctx.lineTo(x,T.iy+T.ih);ctx.stroke();}
  for(const t of niceTicks(T.cy-T.hh,T.cy+T.hh)){const y=T.sy(t);ctx.beginPath();ctx.moveTo(T.ix,y);ctx.lineTo(T.ix+T.iw,y);ctx.stroke();}
 }else{
  ctx.strokeStyle='#ffffff18';ctx.beginPath();ctx.moveTo(T.sx(0),T.iy);ctx.lineTo(T.sx(0),T.iy+T.ih);ctx.moveTo(T.ix,T.sy(0));ctx.lineTo(T.ix+T.iw,T.sy(0));ctx.stroke();
 }
 try{p.draw(ctx,T);}catch(e){console.warn('ripples panel',e);}
 ctx.restore();
 if(p.kind==='graph'){ // tick labels outside the clip
  ctx.save();ctx.font='10px system-ui';ctx.fillStyle='#9fb0c2';ctx.textBaseline='middle';ctx.textAlign='right';
  const lab=(t,log)=>log?'1e'+(Number.isInteger(t)?t:t.toFixed(1)):Math.abs(t)>=1e4||(Math.abs(t)<1e-2&&t!==0)?t.toExponential(0):String(+t.toPrecision(4));
  for(const t of niceTicks(T.cy-T.hh,T.cy+T.hh)){const y=T.sy(t);if(y>=T.iy-1&&y<=T.iy+T.ih+1)ctx.fillText(lab(t,p.logy),T.ix-3,y);}
  ctx.textAlign='center';ctx.textBaseline='top';
  for(const t of niceTicks(T.cx-T.hw,T.cx+T.hw)){const x=T.sx(t);if(x>=T.ix-1&&x<=T.ix+T.iw+1)ctx.fillText(lab(t,p.logx),x,T.iy+T.ih+3);}
  if(p.xlabel){ctx.textAlign='right';ctx.fillText(p.xlabel,T.ix+T.iw,T.iy+T.ih+3);}
  ctx.restore();
 }
}
function line(T,xs,ys,color,width=1.4,{dash=null,from=0,to=xs.length-1,dots=false}={}){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash||[]);ctx.beginPath();let pen=false;
 for(let i=from;i<=to;i++){const x=xs[i],y=ys[i];if(!Number.isFinite(x)||!Number.isFinite(y)){pen=false;continue;}const px=T.sx(x),py=T.sy(y);if(pen)ctx.lineTo(px,py);else{ctx.moveTo(px,py);pen=true;}}
 ctx.stroke();ctx.setLineDash([]);
 if(dots){ctx.fillStyle=color;for(let i=from;i<=to;i++){if(Number.isFinite(xs[i])&&Number.isFinite(ys[i])){ctx.beginPath();ctx.arc(T.sx(xs[i]),T.sy(ys[i]),dots,0,TAU);ctx.fill();}}}
}
function dot(T,x,y,color,r=3.5){ctx.fillStyle=color;ctx.beginPath();ctx.arc(T.sx(x),T.sy(y),r,0,TAU);ctx.fill();}
function label(T,x,y,text,color='#dfe8f2'){ctx.fillStyle=color;ctx.font='10px system-ui';ctx.textBaseline='bottom';ctx.fillText(text,T.sx(x)+4,T.sy(y)-2);}
function legend(T,items){ctx.font='10px system-ui';ctx.textBaseline='top';let y=T.iy+3;for(const [c,t] of items){ctx.fillStyle=c;ctx.fillRect(T.ix+T.iw-118,y+3,10,3);ctx.fillStyle='#dfe8f2';ctx.fillText(t,T.ix+T.iw-104,y,104);y+=13;}}
const boundsOf=(xs,ys,from=0,to=xs.length-1)=>{let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(let i=from;i<=to;i++){const x=xs[i],y=ys[i];if(!Number.isFinite(x)||!Number.isFinite(y))continue;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}return x0<=x1?{x0,x1,y0,y1}:{x0:-1,x1:1,y0:-1,y1:1};};
const union=(...bs)=>({x0:Math.min(...bs.map(b=>b.x0)),x1:Math.max(...bs.map(b=>b.x1)),y0:Math.min(...bs.map(b=>b.y0)),y1:Math.max(...bs.map(b=>b.y1))});
const grid=(rows,cols,{top=0}={})=>{const out=[],gw=SW/cols,gh=(SH-top)/rows;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)out.push({x:c*gw,y:top+r*gh,w:gw,h:gh});return out;};
const portrait=()=>SH>=SW*.9;

/* Values relative to step k₀ (log/phase arrays → plain coordinates; no underflow). */
function relXY(l,p,k0,from,to){const xs=[],ys=[];for(let k=from;k<=to;k++){const m=Math.exp(l[k]-l[k0]);xs.push(m*Math.cos(p[k]));ys.push(m*Math.sin(p[k]));}return [xs,ys];}
function absXY(l,p,from,to){const xs=[],ys=[];for(let k=from;k<=to;k++){const m=Math.exp(l[k]);xs.push(m*Math.cos(p[k]));ys.push(m*Math.sin(p[k]));}return [xs,ys];}

/* ---------- state ---------- */
let active=false,chapter=0,playing=false,lastStep=0,cleanView=false,frame=0;
const times=new Array(10).fill(0),tried=new Array(10).fill(false),visited=new Set();
const geometerState={seed:1,hidden:null,response:null,result:null,revealed:false,suite:null,log:[]};

/* ---------- Mandelbrot (lab renderer) ---------- */
const labConfig=mode=>({...F.clone(F.cfg),fractal:'mandelbrot',mode,palette:'classic',polar:false,logPolar:false,bottcher:false,stopMode:'outward',radius:2,iter:0,depth:0,clean:false});
function showMandelbrot(mode,camera,iter=0){
 try{
  if(typeof cancelSpatialCameraMotion==='function')cancelSpatialCameraMotion();
  const switching=F.cfg.fractal!=='mandelbrot';
  F.apply({...labConfig(mode),iter},camera);
  if(switching){try{cur=null;base=null;under=null;hasFallback=false;vectorOverlay.enabled=false;}catch(_){}F.draw();}
 }catch(e){console.warn('ripples: Mandelbrot view',e);}
}
const wholeCamera=()=>{const ar=F.canvas.clientWidth/Math.max(1,F.canvas.clientHeight);return {cx:-.75,cy:0,w:Math.max(3.2,2.7*ar),a:0};};
const ridgeCamera=()=>{const ar=F.canvas.clientWidth/Math.max(1,F.canvas.clientHeight);return {cx:-1,cy:0,w:Math.max(.7,.7*ar),a:0};};
const bulbCamera=()=>{const ar=F.canvas.clientWidth/Math.max(1,F.canvas.clientHeight);return {cx:-1,cy:0,w:Math.max(.62,.62*ar),a:0};};
let overlayRing=false;
function draw(c){ // overlay on the lab canvas (called by overlays.js)
 if(!active||!overlayRing||F.cfg.fractal!=='mandelbrot')return;
 const d=Math.min(window.devicePixelRatio||1,2);c.save();c.lineWidth=1.4*d;
 const ring=(r,color,dash)=>{c.strokeStyle=color;c.setLineDash(dash?[5*d,4*d]:[]);c.beginPath();for(let i=0;i<=120;i++){const t=TAU*i/120,[x,y]=F.toScreen(-1+r/4*Math.cos(t),r/4*Math.sin(t));if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.stroke();};
 ring(1,'#ffffffaa',false);ring(prefs.radius,'#5ec9b7',true);
 if(chapter===5&&prefs.dustOnMap){
  const cases=geometryCases();
  const size=22*d;for(const [i,g] of cases.entries()){
   const data=dustData(g),[x,y]=F.toScreen(data.t.c.re,data.t.c.im);
   const fit=Math.max(1,...data.points.map(p=>Math.hypot(p.re,p.im)));
   c.strokeStyle=probeColor(i,cases.length);c.lineWidth=1.7*d;c.setLineDash([]);c.beginPath();
   data.points.forEach((p,j)=>{const u=x+p.re/fit*size,v=y-p.im/fit*size;if(j)c.lineTo(u,v);else c.moveTo(u,v);});c.stroke();
   c.fillStyle='#ffffff88';c.beginPath();c.arc(x,y,2*d,0,TAU);c.fill();
   const first=data.points[0];if(first){c.fillStyle='#fff';c.beginPath();c.arc(x+first.re/fit*size,y-first.im/fit*size,3*d,0,TAU);c.fill();}
   c.font=(10*d)+'px system-ui';c.fillText(g.q?'{'+g.q+'/'+g.p+'}':'free',x+size*.65,y+size+9*d);
  }c.restore();return;
 }
 for(const pr of M.probes(prefs.radius)){const [x,y]=F.toScreen(-1+pr.lambda.re/4,pr.lambda.im/4);c.fillStyle=probeColor(pr.j);c.beginPath();c.arc(x,y,4*d,0,TAU);c.fill();}
 c.restore();
}

/* ---------- chapters ---------- */
const CH=[];

/* 1 · The unexpected ripples */
const RENDER={escape:'Ordinary',waves:'Sensitivity',ridges:'Sensitivity ridges'};
const ch1Show=camera=>showMandelbrot(prefs.ch1Mode,camera||{...F.view},prefs.ch1Iter);
CH.push({title:'The unexpected ripples',lab:true,noTime:true,
 objective:'Look inside the bulbs. Change the rendering and the iteration count. Are the circular ridges artifacts or structure?',
 controls(el){
  el.append(choice('Rendering',Object.entries(RENDER),()=>prefs.ch1Mode,v=>{prefs.ch1Mode=v;ch1Show();}),
   choice('Iterations',[[30,'30'],[100,'100'],[400,'400'],[0,'Auto']],()=>prefs.ch1Iter,v=>{prefs.ch1Iter=v;ch1Show();}),
   button('Whole set',()=>ch1Show(wholeCamera())),button('Period-2 bulb',()=>ch1Show(ridgeCamera())));
 },
 enter(){overlayRing=false;ch1Show(ridgeCamera());},
 read:()=>RENDER[prefs.ch1Mode]+' · '+(prefs.ch1Iter?prefs.ch1Iter+' iterations':'automatic iterations')+'\nPinch and drag freely. Look for the ring of dark points just inside the bulb edge, then change the iterations.',
 measured:()=>'Nothing has been measured yet. This chapter is an observation made with the lab’s own layers. <b>Sensitivity</b> (“Hide Set · stability field”) is ln(1 + |dzₙ/dc|) at the step where each orbit stops, with the set not masked. <b>Sensitivity ridges</b> marks local maxima of that raw log-derivative between opposite neighbours, with a fixed minimum prominence and no smoothing. Interior orbits stop at the iteration limit when no exact cycle repeat is detected.',
 theory:'No explanation yet. That is deliberate. The question stays open while the next chapters take the period-2 bulb apart.',
 open:'Are the ridges numerical artifacts (finite iteration, stopping rule, colouring, render resolution), or evidence of underlying dynamical structure? Not answered here. Notice only what you can check: the ring inside the bulb moves when the iteration count changes, and how clearly each layer shows it depends on iterations and resolution.'});

/* 2 · The birth of geometry */
CH.push({title:'The birth of geometry',playMs:550,
 objective:'Isolate the period-2 bulb (c = −1). Step through iterations and watch where the structure forms and where it goes.',
 controls(el){el.append(toggle('Fixed colour scale',()=>prefs.fixedScale,v=>{prefs.fixedScale=v;fieldImage=null;}));},
 max:()=>M.CHECKPOINTS.length-1,
 enter(){ensureField();},
 panels(){
  const tall=portrait(),[a,b]=tall?[{x:0,y:0,w:SW,h:SH*.66},{x:0,y:SH*.66,w:SW,h:SH*.34}]:[{x:0,y:0,w:SW*.6,h:SH},{x:SW*.6,y:0,w:SW*.4,h:SH}];
  const n=M.CHECKPOINTS[times[1]];
  return [{...a,id:'field',kind:'plane',title:'ln(1 + |dzₙ/dc|) · n = '+n+(prefs.fixedScale?' · fixed scale 0–6':' · auto contrast'),bounds:()=>({x0:-1.31,x1:-.69,y0:-.31,y1:.31}),draw:drawField},
   {...b,id:'ring',kind:'graph',title:'Radius of the closest approach to dzₙ/dc = 0 (filled: ln(1+|D|) < 0.1)',logx:true,xlabel:'n',bounds:()=>({x0:0,x1:Math.log10(600),y0:.5,y1:1.02}),draw(c,T){
    const pts=ringSeries();line(T,pts.map(p=>Math.log10(p.n)),pts.map(p=>p.r),'#5ec9b766',1.2);for(const p of pts){ctx.beginPath();ctx.arc(T.sx(Math.log10(p.n)),T.sy(p.r),3,0,TAU);if(p.min<.1){ctx.fillStyle='#5ec9b7';ctx.fill();}else{ctx.strokeStyle='#5ec9b7';ctx.stroke();}}
    const cur=pts.find(p=>p.n===n);if(cur)dot(T,Math.log10(cur.n),cur.r,'#ffb84c',5);
    ctx.strokeStyle='#ffffff55';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(T.ix,T.sy(1));ctx.lineTo(T.ix+T.iw,T.sy(1));ctx.stroke();ctx.setLineDash([]);label(T,.1,1,'bulb boundary |λ| = 1','#ffffff99');}}];
 },
 read(){const n=M.CHECKPOINTS[times[1]],r=ringAt(n);return 'Checkpoint '+(times[1]+1)+'/'+M.CHECKPOINTS.length+' · iteration n = '+n+(field?'':' · computing…')+(r?'\nClosest approach to dzₙ/dc = 0 at |λ| ≈ '+r.r.toFixed(3)+' · min ln(1+|D|) = '+r.min.toFixed(3):'');},
 measured(){
  if(!field)return 'Computing the field (200 × 200 parameters, 512 iterations)…';
  return 'Grid 200 × 200 over c ∈ [−1.31, −0.69] × [−0.31, 0.31]; direct iteration of z and D = dz/dc, D₀ = 0. Inside the bulb |λ| = 4|c + 1| < 1. Colour scale '+(prefs.fixedScale?'fixed at [0, 6] for every checkpoint, so no colour change can come from contrast alone.':'stretched to each frame’s own range. Compare with the fixed scale: contrast can fake evolution.')+
   table(['n','ring |λ|','min ln(1+|D|)'],ringSeries().map(p=>[p.n,p.r.toFixed(3),p.min.toFixed(3)]))+'<small>For each n: the |λ| bin (60 bins) holding the smallest value of ln(1 + |D|), i.e. the grid point closest to a zero of dzₙ/dc. Values below 0.1 mark genuine near-zeros (the dark dots). Grid resolution limits the radius near |λ| ≈ 0.98.</small>';
 },
 theory:'Inside the bulb the even iterates z₂ₖ converge to the cycle point a(c), so dzₙ/dc converges as well. The structure you see is a <b>transient</b>: the part of the derivative that has not converged yet. It shrinks toward the boundary because convergence takes longer as |λ| → 1. Chapter 3 splits the transient into two signals.',
 open:'The dark points are numerical zeros of dzₙ/dc in this frame. Why they form a ring, and how many points it holds, is not explained yet.',
 csv(){if(!field)return null;const rows=[];for(const n of M.CHECKPOINTS){const prof=radialProfile(n);prof.forEach((b,i)=>rows.push([n,(i+.5)/prof.length,b.mean,b.min,b.count]));}
  return {name:'ripples-ch2-bulb-field-profiles.csv',text:M.csv(['iteration_n','abs_lambda_bin_center','mean_ln1p_absD','min_ln1p_absD','samples'],rows)+'\n'+M.csv(['iteration_n','ring_abs_lambda','min_ln1p_absD'],ringSeries().map(p=>[p.n,p.r,p.min]))};}});

/* 3 · The two signals */
const lam3=()=>M.polar(prefs.lamR,prefs.lamDeg/DEG);
CH.push({title:'The two signals',max:()=>160,playMs:70,
 objective:'Choose λ inside the bulb. Compare the orbit error Eₖ with the sensitivity error Sₖ as k advances.',
 controls(el){el.append(slider('|λ|',.3,.97,.01,()=>prefs.lamR,v=>prefs.lamR=v),slider('arg λ°',-180,180,1,()=>prefs.lamDeg,v=>prefs.lamDeg=v));},
 panels(){
  const t=traj(prefs.lamR,prefs.lamDeg/DEG,200),k=times[2],top=SH*.56,half=SW/2;
  const [ex,ey]=absXY(t.lE,t.pE,0,k),[sx,sy]=absXY(t.lS,t.pS,0,k);
  return [{x:0,y:0,w:half,h:top,id:'E',kind:'plane',title:'Orbit error Eₖ = z₂ₖ − a',bounds:()=>boundsOf(ex,ey),draw(c,T){line(T,ex,ey,'#8fa8ff',1.2,{dots:1.8});dot(T,ex[k],ey[k],'#ffb84c',4.5);}},
   {x:half,y:0,w:half,h:top,id:'S',kind:'plane',title:'Sensitivity error Sₖ = ∂Eₖ/∂c',bounds:()=>boundsOf(sx,sy),draw(c,T){line(T,sx,sy,'#5ec9b7',1.2,{dots:1.8});dot(T,sx[k],sy[k],'#ffb84c',4.5);}},
   {x:0,y:top,w:SW,h:SH-top,id:'amp',kind:'graph',logy:true,title:'log₁₀|Eₖ| and log₁₀|Sₖ| against k',xlabel:'k',bounds:()=>({x0:0,x1:160,y0:Math.min(...[t.lE[160],t.lS[160]].map(v=>v/Math.LN10))-1,y1:Math.max(...Array.from(t.lS.subarray(0,161)).map(v=>v/Math.LN10),t.lE[0]/Math.LN10)+.5}),draw(c,T){
    const ks=Array.from({length:161},(_,i)=>i);line(T,ks,ks.map(i=>t.lE[i]/Math.LN10),'#8fa8ff');line(T,ks,ks.map(i=>t.lS[i]/Math.LN10),'#5ec9b7');
    ctx.strokeStyle='#ffb84c';ctx.beginPath();ctx.moveTo(T.sx(k),T.iy);ctx.lineTo(T.sx(k),T.iy+T.ih);ctx.stroke();legend(T,[['#8fa8ff','|E| orbit'],['#5ec9b7','|S| sensitivity']]);}}];
 },
 read(){const t=traj(prefs.lamR,prefs.lamDeg/DEG,200),k=times[2],P=M.bulb(lam3());let peak=0;for(let i=1;i<=160;i++)if(t.lS[i]>t.lS[peak])peak=i;
  return 'λ = '+fmtC(P.lambda)+' · c = '+fmtC(P.c)+' · a = '+fmtC(P.a)+'\nk = '+k+'  E = '+fmtLP(t.lE[k],t.pE[k])+'\n        S = '+fmtLP(t.lS[k],t.pS[k])+'\n|S| peaks at k = '+peak;},
 measured(){const v=M.validate(lam3(),40);return 'Stable error recurrence vs ordinary direct iteration (z₀ = 0, D₀ = 0) at this λ. Relative differences:'+
  table(['k','|ΔE|/|E|','|ΔS|/|S|'],v.filter(x=>x.k<=12||x.k%10===0).map(x=>[x.k,x.relE.toExponential(1),x.relS.toExponential(1)]))+
  '<small>Early steps agree to rounding. Later the direct value of Eₖ = z₂ₖ − a is a difference of nearly equal numbers and loses digits, which is why every long experiment below uses the recurrence.</small><p><b>Stabilization disclosure.</b> The recurrence is centred on the exact cycle point a(λ); its linear coefficient is the multiplier λ itself. Later, recovering |λ| from these data checks the measuring machine. It is not a fully independent test.</p>';},
 theory:'<div class="rg-eq">zₙ₊₁ = zₙ² + c, Dₙ₊₁ = 2zₙDₙ + 1<br>λ = 4(c + 1), a = (−1 + √(1 − λ))/2<br>Eₖ = z₂ₖ − a, Sₖ = ∂Eₖ/∂c</div>With b = −1 − a, B = 2b + 4a², H = 4a the return map is <span class="rg-eq">Eₖ₊₁ = λEₖ + BEₖ² + HEₖ³ + Eₖ⁴</span>. Its exact c-derivative carries Sₖ. Convergence of the orbit does not force the sensitivity to shrink at first: Sₖ inherits an extra temporal factor. Chapters 8–10 measure that factor.',
 open:'Whether the transient peak of |Sₖ| is what draws the spatial ridges of Chapter 1 is not decided here.',
 csv(){const t=traj(prefs.lamR,prefs.lamDeg/DEG,200),v=M.validate(lam3(),40);
  return {name:'ripples-ch3-two-signals.csv',text:M.csv(['lambda_re','lambda_im',...M.HISTORY_HEADER],M.historyRows({...t,N:160},[t.lambda.re,t.lambda.im]))+'\n'+M.csv(['k','stable_E_re','stable_E_im','direct_E_re','direct_E_im','rel_diff_E','stable_S_re','stable_S_im','direct_S_re','direct_S_im','rel_diff_S'],v.map(x=>[x.k,x.E.re,x.E.im,x.directE.re,x.directE.im,x.relE,x.S.re,x.S.im,x.directS.re,x.directS.im,x.relS]))};}});

/* 4 · The angular expedition */
const probeTraj=(r,N=170)=>M.probes(r).map(p=>({...p,t:traj(r,p.theta,N)}));
function turning(t,k){return M.wrap(t.pS[k+1]-t.pS[k]);}
CH.push({title:'The angular expedition',max:()=>160,playMs:70,
 objective:'Twelve probes at equal angles around |λ| = r. Advance time; tap a probe to select it.',
 controls(el){el.append(slider('radius r',.3,.95,.01,()=>prefs.radius,v=>prefs.radius=v),toggle('Selected probe only',()=>prefs.probeView==='one',v=>prefs.probeView=v?'one':'all'));},
 panels(){
  const ps=probeTraj(prefs.radius),k=times[3];
  const one=p=>{const [xs,ys]=absXY(p.t.lS,p.t.pS,0,k);return {xs,ys};};
  if(prefs.probeView==='one'){const p=ps[prefs.probe],d=one(p);return [{x:0,y:0,w:SW,h:SH,id:'probe'+p.j,kind:'plane',title:'Probe '+p.j+' · arg λ = '+(p.theta*DEG).toFixed(0)+'° · Sₖ, k = 0…'+k,bounds:()=>boundsOf(d.xs,d.ys),draw(c,T){line(T,d.xs,d.ys,probeColor(p.j),1.3,{dots:2});dot(T,d.xs[k],d.ys[k],'#fff',4);}}];}
  const cols=portrait()?3:4,rows=12/cols;return grid(rows,cols).map((g,i)=>{const p=ps[i],d=one(p);return {...g,id:'probe'+i,kind:'plane',selected:i===prefs.probe,title:p.j+' · '+(p.theta*DEG).toFixed(0)+'°',bounds:()=>boundsOf(d.xs,d.ys),probe:i,draw(c,T){line(T,d.xs,d.ys,probeColor(p.j),1.1,{dots:1.3});dot(T,d.xs[k],d.ys[k],'#fff',3);}};});
 },
 tap(p){if(p.probe!==undefined){prefs.probe=p.probe;prefs.probeView='one';savePrefs();rebuildControls();}},
 read(){const ps=probeTraj(prefs.radius),p=ps[prefs.probe],k=times[3],tu=turning(p.t,k);
  return 'Probe '+p.j+' · λ = '+fmtC(p.lambda)+'\nk = '+k+' · S = '+fmtLP(p.t.lS[k],p.t.pS[k])+'\nturn arg(Sₖ₊₁/Sₖ) = '+(tu*DEG).toFixed(3)+'° vs arg λ = '+(M.wrap(p.theta)*DEG).toFixed(1)+'° (Δ '+((M.wrap(tu-p.theta))*DEG).toFixed(3)+'°)';},
 measured(){const ps=probeTraj(prefs.radius),k=times[3];return 'Per-step turning angle of each probe at k = '+k+' (computed, not assumed):'+table(['probe','arg λ','turn','Δ'],ps.map(p=>{const tu=turning(p.t,k);return [p.j,(p.theta*DEG).toFixed(0)+'°',(tu*DEG).toFixed(3)+'°',(M.wrap(tu-p.theta)*DEG).toFixed(3)+'°'];}));},
 theory:'The late dust rotates by θ = arg λ per return. Only its phase-normalized trace tends to close after q steps: 120° gives triangles, 90° squares, 150° a {12/5} star, 180° a line, 0° a ray. Every drawn point is a computed Sₖ joined in order. No ideal polygon is drawn.',
 open:'Why are the early figures distorted, and why does the distortion fade? Chapter 5 removes what can be removed trivially.',
 csv(){const ps=probeTraj(prefs.radius),rows=[];for(const p of ps)rows.push(...M.historyRows({...p.t,N:160},[p.j,p.r,p.theta*DEG],{k0:prefs.anchor}));return {name:'ripples-ch4-angular-expedition-r'+prefs.radius+'.csv',text:M.csv(['probe','radius','arg_lambda_deg',...M.HISTORY_HEADER],rows)};}});

/* 5 · Gluing the entrances */
CH.push({title:'Gluing the entrances',max:()=>160,playMs:70,
 objective:'Choose the entrance k₀. Uₖ = Sₖ/Sₖ₀ glues every probe to 1 at k₀. Compare with the originals.',
 controls(el){el.append(slider('entrance k₀',0,60,1,()=>prefs.anchor,v=>prefs.anchor=v),slider('radius r',.3,.95,.01,()=>prefs.radius,v=>prefs.radius=v));},
 panels(){
  const ps=probeTraj(prefs.radius),k=times[4],k0=prefs.anchor,tall=portrait(),[a,b]=tall?[{x:0,y:0,w:SW,h:SH/2},{x:0,y:SH/2,w:SW,h:SH/2}]:[{x:0,y:0,w:SW/2,h:SH},{x:SW/2,y:0,w:SW/2,h:SH}];
  const orig=ps.map(p=>absXY(p.t.lS,p.t.pS,0,k)),al=ps.map(p=>{const [xs,ys]=relXY(p.t.lS,p.t.pS,k0,0,k);const ph=p.t.pS[k0];return [xs.map((x,i)=>x*Math.cos(-ph)-ys[i]*Math.sin(-ph)),xs.map((x,i)=>x*Math.sin(-ph)+ys[i]*Math.cos(-ph))];});
  const from=Math.min(k0,k);
  return [{...a,id:'orig',kind:'plane',title:'Original Sₖ · 12 probes',bounds:()=>union(...orig.map(([x,y])=>boundsOf(x,y))),draw(c,T){orig.forEach(([x,y],j)=>line(T,x,y,probeColor(j,12,j===prefs.probe?1:.45),j===prefs.probe?1.8:1));const [x,y]=orig[prefs.probe];dot(T,x[Math.min(k0,k)],y[Math.min(k0,k)],'#fff',4);}},
   {...b,id:'aligned',kind:'plane',title:'Aligned Uₖ = Sₖ/Sₖ₀ · k₀ = '+k0+' (k ≥ k₀ bright)',bounds:()=>union(...al.map(([x,y])=>boundsOf(x,y,from,k))),draw(c,T){
    al.forEach(([x,y],j)=>{if(from>0)line(T,x,y,probeColor(j,12,.15),1,{to:from});line(T,x,y,probeColor(j,12,j===prefs.probe?1:.5),j===prefs.probe?1.8:1,{from});});dot(T,1,0,'#fff',4.5);label(T,1,0,'Uₖ₀ = 1');}}];
 },
 read(){const ps=probeTraj(prefs.radius),p=ps[prefs.probe],k=times[4],k0=prefs.anchor;
  return 'Probe '+p.j+' ('+(p.theta*DEG).toFixed(0)+'°) · k = '+k+' · k₀ = '+k0+'\nU = '+fmtLP(p.t.lS[k]-p.t.lS[k0],p.t.pS[k]-p.t.pS[k0])+'\nturn of U at k = turn of S at k: '+(turning(p.t,k)*DEG).toFixed(3)+'°';},
 measured(){const ps=probeTraj(prefs.radius),k0=prefs.anchor,k=Math.max(times[4],k0+1);
  return 'Turning-angle distortion survives alignment. Mean |turn − arg λ| over steps k₀…k:'+table(['probe','arg λ','mean |Δ| (S)','mean |Δ| (U)'],ps.map(p=>{let s=0;for(let i=k0;i<k;i++)s+=Math.abs(M.wrap(turning(p.t,i)-p.theta));const m=(s/Math.max(1,k-k0)*DEG).toFixed(3)+'°';return [p.j,(p.theta*DEG).toFixed(0)+'°',m,m];}))+'<small>Identical columns are the point: dividing by the constant Sₖ₀ cannot change any step-to-step turning.</small>';},
 theory:'Dividing by the complex constant Sₖ₀ removes one rotation and one scaling, the “entrance” of each trajectory. Every probe now starts at 1. Step-to-step angles arg(Uₖ₊₁/Uₖ) = arg(Sₖ₊₁/Sₖ) are untouched, so the angular distortion that remains is intrinsic to the dynamics.',
 open:'The aligned figures still contract radially. Chapter 6 asks what is left when the radius is removed too.',
 csv(){const ps=probeTraj(prefs.radius),rows=[];for(const p of ps)rows.push(...M.historyRows({...p.t,N:160},[p.j,p.r,p.theta*DEG,prefs.anchor],{k0:prefs.anchor}));return {name:'ripples-ch5-aligned-k0-'+prefs.anchor+'.csv',text:M.csv(['probe','radius','arg_lambda_deg','anchor_k0',...M.HISTORY_HEADER],rows)};}});

/* 6 · Geometric renormalization */
const N6=1100;
const geometryCases=()=>[...M.GEOMETRIES,{id:'free',name:'Free angle',theta:prefs.freeAngle/DEG}];
const caseTheta=g=>g.theta??TAU*g.p/g.q;
const caseLabel=g=>g.q?g.name+' {'+g.q+'/'+g.p+'}':g.name+' '+prefs.freeAngle.toFixed(1)+'°';
function dustData(g,k=times[5]){
 const t=traj(prefs.radius,caseTheta(g),N6);
 const points=M.radiationWindow(t,{source:prefs.dustSource,start:k,count:41,mode:prefs.dustMode});
 return {g,t,points,xs:points.map(p=>p.re),ys:points.map(p=>p.im)};
}
function galleryPanels(){
 const cases=geometryCases(),cells=portrait()?grid(3,3):grid(2,5);
 return cases.map((g,i)=>{
  const d=dustData(g),b=prefs.dustMode==='phase'?{x0:-1,x1:1,y0:-1,y1:1}:boundsOf(d.xs,d.ys);
  return {...cells[i],id:'dust-'+g.id,kind:'plane',title:caseLabel(g),selected:prefs.geometry===g.id,geometry:g.id,bounds:()=>b,
   draw(c,T){line(T,d.xs,d.ys,probeColor(i,cases.length),1.5,{dots:2});if(d.points.length)dot(T,d.xs[0],d.ys[0],'#fff',3);}};
 });
}
function dustMap(on){
 prefs.dustOnMap=on;overlayRing=on;savePrefs();
 stage.style.display=on?'none':'block';
 if(on)showMandelbrot(prefs.ch1Mode,ridgeCamera(),prefs.ch1Iter);
 F.redraw();dirty=true;
}

function sampledProbe(g){const theta=M.wrap(TAU*g.p/g.q),j=((Math.round(theta/(TAU/12))%12)+12)%12;return {j,theta:TAU*j/12};}
CH.push({title:'Geometric renormalization',max:()=>1024,playMs:40,stepSize:()=>times[5]<64?1:times[5]<256?4:16,
 objective:'Watch radiation become geometry. White = first measured sample; coloured lines join consecutive dust samples. Advance k; tap a shape to compare its raw and normalized signals.',
 controls(el){
  const sel=document.createElement('select');sel.setAttribute('aria-label','Geometry');for(const g of M.GEOMETRIES)sel.add(new Option(g.name+' {'+g.q+'/'+g.p+'}',g.id));sel.value=prefs.geometry;sel.onchange=()=>{prefs.geometry=sel.value;savePrefs();changed();};
  el.append(toggle('Gallery',()=>prefs.gallery,v=>{prefs.gallery=v;if(v===false&&prefs.geometry==='free')prefs.geometry='pentagon';if(!v&&prefs.dustOnMap)dustMap(false);rebuildControls();}),
   toggle('On Mandelbrot',()=>prefs.dustOnMap,v=>{prefs.gallery=true;dustMap(v);rebuildControls();}),
   button('k = 128',()=>setTime(128)),button('Late window k=1024',()=>setTime(1024)),
   slider('radius r',.3,.95,.01,()=>prefs.radius,v=>{prefs.radius=v;if(prefs.dustOnMap)F.redraw();}));
  if(prefs.gallery)el.append(choice('Dust',[['S','Sensitivity dust'],['E','Orbit dust']],()=>prefs.dustSource,v=>{prefs.dustSource=v;F.redraw();}),
   choice('Normalization',[['raw','Raw (uniform fit)'],['entrance','Glue entrance'],['phase','Phase only']],()=>prefs.dustMode,v=>{prefs.dustMode=v;F.redraw();}),
   slider('Free angle °',-180,180,.1,()=>prefs.freeAngle,v=>{prefs.freeAngle=v;F.redraw();}));
  else el.append(sel,toggle('Ideal overlay',()=>prefs.ideal,v=>prefs.ideal=v));

 },
 enter(){if(prefs.dustOnMap)dustMap(true);},
 leave(){overlayRing=false;F.redraw();},
 stepChanged(){if(prefs.dustOnMap)F.redraw();},
 tap(p){if(p.geometry==='free'){prefs.geometry='free';savePrefs();dirty=true;return;}if(p.geometry){prefs.geometry=p.geometry;prefs.gallery=false;savePrefs();rebuildControls();}},
 panels(){
  if(prefs.gallery)return galleryPanels();
  const g=geometryById(prefs.geometry),theta=TAU*g.p/g.q,sp=sampledProbe(g),ks=times[5],L=3*g.q;
  const tE=traj(prefs.radius,theta,N6),tS=traj(prefs.radius,sp.theta,N6),to=ks+L;
  const [ox,oy]=relXY(tS.lS,tS.pS,ks,ks,to),[ex,ey]=relXY(tE.lS,tE.pS,ks,ks,to);
  const ph=tE.pS[ks],ux=ex.map((x,i)=>x*Math.cos(-ph)-ey[i]*Math.sin(-ph)),uy=ex.map((x,i)=>x*Math.sin(-ph)+ey[i]*Math.cos(-ph));
  const wx=[],wy=[];for(let k=ks;k<=to;k++){wx.push(Math.cos(tE.pS[k]));wy.push(Math.sin(tE.pS[k]));}
  const cells=portrait()?grid(2,2):grid(1,4);
  return [
   {...cells[0],id:'sampled',kind:'plane',title:'1 · Sampled probe '+sp.j+' ('+(sp.theta*DEG).toFixed(0)+'°)',bounds:()=>boundsOf(ox,oy),draw(c,T){line(T,ox,oy,'#9fb0c2',1.1,{dots:1.6});dot(T,ox[0],oy[0],'#ffb84c',3.5);}},
   {...cells[1],id:'exact',kind:'plane',title:'2 · Exact resonance θ = 2π·'+g.p+'/'+g.q,bounds:()=>boundsOf(ex,ey),draw(c,T){line(T,ex,ey,'#8fa8ff',1.1,{dots:1.6});dot(T,ex[0],ey[0],'#ffb84c',3.5);}},
   {...cells[2],id:'aligned',kind:'plane',title:'3 · Entrance-aligned Uₖ (k₀ = '+ks+')',bounds:()=>boundsOf(ux,uy),draw(c,T){line(T,ux,uy,'#c79bff',1.1,{dots:1.6});dot(T,1,0,'#ffb84c',3.5);}},
   {...cells[3],id:'phase',kind:'plane',title:'4 · Phase only Wₖ, k = '+ks+'…'+to,bounds:()=>({x0:-1,x1:1,y0:-1,y1:1}),draw(c,T){
    ctx.strokeStyle='#ffffff22';ctx.beginPath();ctx.arc(T.sx(0),T.sy(0),T.sx(1)-T.sx(0),0,TAU);ctx.stroke();
    if(prefs.ideal){const ix=[],iy=[],a0=tE.pS[ks];for(let i=0;i<=g.q;i++){ix.push(Math.cos(a0+i*theta));iy.push(Math.sin(a0+i*theta));}line(T,ix,iy,'#ffffff66',1,{dash:[4,4]});}
    line(T,wx,wy,'#5ec9b7',1.3,{dots:2});dot(T,wx[0],wy[0],'#ffb84c',4);}}];
 },
 read(){if(prefs.gallery){const k=times[5];const g=geometryCases().find(g=>g.id===prefs.geometry)||geometryCases()[0],{t}=dustData(g);return 'Radiation window k = '+k+' · |λ| = '+prefs.radius+' · '+prefs.dustSource+' dust · '+prefs.dustMode+'\n'+caseLabel(g)+' · c = '+fmtC(t.c)+'\n41 measured samples per probe. No path is forced to close.';}
  const g=geometryById(prefs.geometry),theta=TAU*g.p/g.q,t=traj(prefs.radius,theta,N6),k=times[5],sp=sampledProbe(g),ts=traj(prefs.radius,sp.theta,N6);
  return g.name+' {'+g.q+'/'+g.p+'} · |λ| = '+prefs.radius+' · window start k = '+k+'\nclosure C_q(k) = |Wₖ₊q − Wₖ| exact: '+M.closure(t,g.q,k).toExponential(3)+' · sampled probe '+sp.j+': '+M.closure(ts,g.q,k).toExponential(3)+'\nphase step error: '+(M.wrap(t.pS[k+1]-t.pS[k]-theta)*DEG).toExponential(2)+'°';},
 measured(){const t6=times[5];if(prefs.gallery)return 'Measured phase closure after q returns (not forced; same 41 samples per glyph):'+table(['probe','c Re','c Im','closure'],geometryCases().map(g=>{const {t}=dustData(g),ph=prefs.dustSource==='E'?t.pE:t.pS;return [caseLabel(g),t.c.re.toFixed(5),t.c.im.toFixed(5),g.q?(2*Math.abs(Math.sin((ph[t6+g.q]-ph[t6])/2))).toExponential(3):'no target q'];}));
  return 'Closure error of every catalogue geometry at window start k = '+t6+' (|λ| = '+prefs.radius+'):'+table(['geometry','{q/p}','C_q exact','sampled probe','C_q sampled'],M.GEOMETRIES.map(g=>{const th=TAU*g.p/g.q,t=traj(prefs.radius,th,N6),sp=sampledProbe(g),ts=traj(prefs.radius,sp.theta,N6);return [g.name,'{'+g.q+'/'+g.p+'}',M.closure(t,g.q,t6).toExponential(2),sp.j,M.closure(ts,g.q,t6).toExponential(2)];}))+'<small>Panel 4 points are the measured phases. They are never snapped to ideal angles. The dashed overlay is optional and for comparison only.</small>';},
 theory:'Uₖ removed a constant. Wₖ = Sₖ/|Sₖ| removes the radial contraction step by step, leaving only phase. The named probes deliberately choose rational input angles θ = 2πp/q; the plotted shapes are not independent evidence of those angles. The phase figure closes ever more precisely as k grows, without snapping or adding a closing segment. The free angle lets you detune these resonances. A probe from the 12-angle grid that only approximates the resonance (pentagon, heptagram, octagram) keeps drifting.',
 open:'How fast do the exact figures become perfect, and what sets the remaining error? Test 2 measures this.',
 csv(){if(prefs.gallery){const rows=geometryCases().flatMap(g=>{const d=dustData(g);return d.points.map(p=>[g.id,d.t.c.re,d.t.c.im,prefs.dustSource,prefs.dustMode,p.k,p.re,p.im,p.lnAbs,p.phase,p.lnScale]);});const histories=geometryCases().flatMap(g=>{const d=dustData(g);return M.historyRows(d.t,[g.id,d.t.c.re,d.t.c.im],{k0:times[5]});});return {name:'ripples-ch6-radiation-window.csv',text:M.csv(['probe','c_re','c_im','source','normalization','k','plot_re','plot_im','ln_abs','phase','ln_scale'],rows)+'\n'+M.csv(['probe','c_re','c_im',...M.HISTORY_HEADER],histories)};}
  const rows=[];for(const g of M.GEOMETRIES){const th=TAU*g.p/g.q,t=traj(prefs.radius,th,N6),sp=sampledProbe(g),ts=traj(prefs.radius,sp.theta,N6);rows.push(...M.historyRows({...t,N:1040},[g.id,'exact',g.q,g.p,th*DEG]));rows.push(...M.historyRows({...ts,N:1040},[g.id,'sampled-probe-'+sp.j,g.q,g.p,sp.theta*DEG]));}
  return {name:'ripples-ch6-renormalization.csv',text:M.csv(['geometry','trajectory','q','p','arg_lambda_deg',...M.HISTORY_HEADER],rows)};}});

/* 7 · Test 1: the blind geometer */
function drawCase(){const h=M.drawHidden(geometerState.seed++),t=M.trajectory(h.lambda,M.GEOMETER_N);geometerState.hidden=h;geometerState.response={phase:t.pS,N:t.N};geometerState.result=null;geometerState.revealed=false;}
function runCase(){const g=geometerState;if(!g.response)drawCase();g.result=M.geometer(g.response);g.log.push({source:'drawn',seed:g.seed-1,hidden:g.hidden,result:g.result,verdict:M.judge(g.result,g.hidden)});}
CH.push({title:'Test 1 · The blind geometer',playMs:500,
 max:()=>geometerState.suite?geometerState.suite.length-1:0,
 objective:'A generator hides λ. The geometer sees only the response. It must recover angle, vertices, winding, orientation and closure.',
 controls(el){
  el.append(button('Draw hidden case',()=>{drawCase();geometerState.suite=null;}),button('Run geometer',()=>runCase()),
   button('Reveal hidden input',()=>{if(geometerState.result)geometerState.revealed=true;},()=>!geometerState.result),
   button('Run full suite (19)',()=>{geometerState.suite=M.geometerSuite();times[6]=0;}));
 },
 enter(){if(!geometerState.response&&!geometerState.suite)drawCase();},
 panels(){
  const g=geometerState,s=g.suite?g.suite[times[6]]:null,ph=s?M.trajectory(s.hidden.lambda,M.GEOMETER_N).pS:g.response.phase,N=s?M.GEOMETER_N:g.response.N,res=s?s.result:g.result;
  const K=N-24,wx=[],wy=[];for(let k=K-40;k<=K+24;k++){wx.push(Math.cos(ph[k]));wy.push(Math.sin(ph[k]));}
  const cl=[];for(let n=1;n<=24;n++)cl.push(2*Math.abs(Math.sin((ph[K+n]-ph[K])/2)));
  const tall=portrait(),[a,b]=tall?[{x:0,y:0,w:SW,h:SH*.58},{x:0,y:SH*.58,w:SW,h:SH*.42}]:[{x:0,y:0,w:SW/2,h:SH},{x:SW/2,y:0,w:SW/2,h:SH}];
  return [{...a,id:'resp',kind:'plane',title:'Response seen by the geometer: Wₖ, k = '+(K-40)+'…'+(K+24),bounds:()=>({x0:-1,x1:1,y0:-1,y1:1}),draw(c,T){ctx.strokeStyle='#ffffff22';ctx.beginPath();ctx.arc(T.sx(0),T.sy(0),T.sx(1)-T.sx(0),0,TAU);ctx.stroke();line(T,wx,wy,'#5ec9b7',1.1,{dots:2});}},
   {...b,id:'closures',kind:'graph',logy:true,title:'Closure C_n at k = '+K+', n = 1…24 (tolerance 1e−4 dashed)',xlabel:'n',bounds:()=>({x0:0,x1:25,y0:-9,y1:.5}),draw(c,T){
    cl.forEach((v,i)=>{const y=Math.log10(Math.max(v,1e-16)),pass=v<1e-4;ctx.fillStyle=res&&res.q===i+1?'#ffb84c':pass?'#7ee2a8':'#8fa8ff';ctx.fillRect(T.sx(i+1)-3,T.sy(y),6,T.sy(T.cy-T.hh)-T.sy(y));});
    ctx.strokeStyle='#ff8a8a';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(T.ix,T.sy(-4));ctx.lineTo(T.ix+T.iw,T.sy(-4));ctx.stroke();ctx.setLineDash([]);}}];
 },
 read(){const g=geometerState;if(g.suite){const s=g.suite[times[6]];return 'Suite case '+(times[6]+1)+'/'+g.suite.length+' · '+describeResult(s.result)+'\nhidden: '+describeHidden(s.hidden)+' · '+(s.verdict.pass?'PASS':'FAIL');}
  return (g.result?'Geometer: '+describeResult(g.result):'Response ready (only phases of Sₖ, N = '+M.GEOMETER_N+'). Press Run geometer.')+'\n'+(g.revealed?'Hidden: '+describeHidden(g.hidden)+' · '+(M.judge(g.result,g.hidden).pass?'PASS':'FAIL'):'Hidden input: sealed');},
 measured(){const g=geometerState,list=g.suite||g.log.slice(-8).reverse();if(!list.length)return 'No geometer runs yet.';
  const rows=list.map(s=>{const v=s.verdict,shown=g.suite||s===g.log[g.log.length-1]&&g.revealed||s!==g.log[g.log.length-1];
   return [shown?esc(s.hidden.name):'sealed',shown?(s.hidden.theta*DEG).toFixed(4)+'°':'—',s.result.thetaDeg.toFixed(4)+'°',s.result.finite?s.result.q:'none',s.result.finite?s.result.winding:'—',s.result.orientation||'—',s.result.closure.toExponential(1),shown?'<span class="'+(v.pass?'ok':'bad')+'">'+v.angleErrorDeg.toExponential(1)+'°</span>':'—'];});
  const pass=g.suite?g.suite.filter(s=>s.verdict.pass).length:null;
  return (pass!==null?'<b>'+pass+' / '+g.suite.length+' pass</b> · criteria: angle error < 0.01°, closure < 1e−4, correct q, winding and orientation, no false closure for irrational controls (n ≤ 24).':'Your runs (latest first). Hidden values appear only after Reveal.')+table(['hidden','θ true','θ̂','q','winding','orientation','closure','angle err'],rows);},
 theory:'Generator and geometer are separate functions; only the phase sequence crosses between them. The geometer averages the last 64 step angles to estimate θ, then looks for the smallest n ≤ 24 with |Wₖ₊ₙ − Wₖ| < 10⁻⁴. From θ and n it reads p = round(nθ/2π): winding |p|, orientation sign p. Passing shows that the response carries recoverable rotational geometry. That is recovery of the rotation e^{iθ}, not the discovery of roots of unity as new mathematics.',
 open:'The geometer uses the generator’s recurrence, whose linear coefficient is λ (see the Chapter 3 disclosure). A geometer fed with a fully independent computation is not part of this test.',
 csv(){const list=[...(geometerState.suite||[]).map(s=>({...s,source:'suite'})),...geometerState.log];if(!list.length)return null;
  return {name:'ripples-ch7-blind-geometer.csv',text:M.csv(['source','hidden_id','hidden_kind','hidden_q','hidden_p','hidden_r','hidden_theta_deg','theta_hat_deg','angle_error_deg','finite','q_hat','p_hat','winding','orientation','closure','pass',...Array.from({length:24},(_,i)=>'C_'+(i+1))],
   list.map(s=>[s.source||'suite',s.hidden.id,s.hidden.kind,s.hidden.q??'',s.hidden.p??'',s.hidden.r,s.hidden.theta*DEG,s.result.thetaDeg,s.verdict.angleErrorDeg,s.result.finite,s.result.q??'',s.result.p??'',s.result.winding??'',s.result.orientation??'',s.result.closure,s.verdict.pass,...s.result.closures]))};}});
function describeResult(r){return 'θ̂ = '+r.thetaDeg.toFixed(5)+'° · '+(r.finite?'closes after q = '+r.q+' · winding '+r.winding+' · '+r.orientation+' · closure '+r.closure.toExponential(1):'no finite closure for n ≤ 24 (min '+r.closure.toExponential(1)+')');}
function describeHidden(h){return h.name+' · θ = '+(h.theta*DEG).toFixed(5)+'° · r = '+h.r.toFixed(3);}

/* 8 · Test 2: the law of geometric perfection */
let refined=false;
CH.push({title:'Test 2 · The law of geometric perfection',max:()=>17,playMs:700,
 objective:'Measure how fast the figures close: fit C_q(k) ≈ Bk⁻ᵖ with p free, over 18 configurations.',
 controls(el){
  const sel=document.createElement('select');sel.setAttribute('aria-label','Fitting window');M.WINDOWS.forEach((w,i)=>sel.add(new Option('window '+w[0]+'–'+w[1],i)));sel.value=String(prefs.window);sel.onchange=()=>{prefs.window=+sel.value;changed();};
  el.append(sel,toggle('Refined: Bq(k) = k(k+q)C',()=>refined,v=>refined=v));
 },
 panels(){
  const r=perfection()[times[7]],w=prefs.window,f=r.fits[w],[k1,k2]=f.window,lx=r.ks.map(Math.log10),ly=r.C.map(v=>v>0?Math.log10(v):NaN);
  const tall=portrait(),[a,b]=refined?(tall?[{x:0,y:0,w:SW,h:SH/2},{x:0,y:SH/2,w:SW,h:SH/2}]:[{x:0,y:0,w:SW/2,h:SH},{x:SW/2,y:0,w:SW/2,h:SH}]):[{x:0,y:0,w:SW,h:SH}];
  const out=[{...a,id:'loglog',kind:'graph',logx:true,logy:true,title:'C_q(k), q = '+r.cfg.q+', r = '+r.cfg.r+' · fit p = '+f.power.p.toFixed(4),xlabel:'k',bounds:()=>boundsOf(lx,ly),draw(c,T){
   line(T,lx,ly,'#5ec9b7',1.2);const fx=[Math.log10(k1),Math.log10(k2)];line(T,fx,fx.map(x=>Math.log10(f.power.B)-f.power.p*x),'#ffb84c',2,{dash:[6,4]});
   const ex=[];for(let k=k1;k<=k2;k+=Math.max(1,(k2-k1)>>6))ex.push(k);line(T,ex.map(Math.log10),ex.map(k=>Math.log10(f.exponential.A)-f.exponential.rate*k/Math.LN10),'#ff8a8a',1.4,{dash:[2,3]});
   legend(T,[['#5ec9b7','measured C_q'],['#ffb84c','power fit'],['#ff8a8a','exponential fit']]);}}];
  if(refined){const ys=r.Bq;out.push({...b,id:'bq',kind:'graph',logx:true,title:'Bq(k) = k(k+q)·C_q(k) → '+r.BqEnd.toFixed(5),xlabel:'k',bounds:()=>{const bb=boundsOf(lx.slice(15),ys.slice(15));return bb;},draw(c,T){line(T,lx,ys,'#c79bff',1.3);}});}
  return out;
 },
 read(){const r=perfection()[times[7]],f=r.fits[prefs.window];return 'Configuration '+(times[7]+1)+'/18 · q = '+r.cfg.q+' · r = '+r.cfg.r+'\npower: p = '+f.power.p.toFixed(5)+' (rms '+f.power.rms.toExponential(1)+') · exponential rms '+f.exponential.rms.toExponential(1)+(f.power.zeros?' · '+f.power.zeros+' measured zeros excluded':'')+(refined?'\nBq(1024) = '+r.BqEnd.toFixed(5)+' · drift 512→1024 '+(r.BqDrift*100).toFixed(3)+'%':'');},
 measured(){const s=M.perfectionSummary(perfection()),hist=[1.972555,1.981403,1.987179];
  return 'Independently fitted exponents (p never imposed):'+table(['window','mean p','min','max','power beats exp.','historical mean'],s.map((x,i)=>[x.window.join('–'),x.mean.toFixed(6),x.min.toFixed(4),x.max.toFixed(4),x.powerWins+'/'+x.count,hist[i].toFixed(6)]))+
   table(['q','r','p 128–','p 256–','p 512–','Bq(1024)'],perfection().map(r=>[r.cfg.q,r.cfg.r,...r.fits.map(f=>f.power.p.toFixed(4)),r.BqEnd.toFixed(4)]))+'<small>Historical means are earlier results shown for comparison only; nothing here is taken from them.</small>';},
 theory:'If C_q(k) ∼ B_q/[k(k + q)], the local log-log slope is 1 + k/(k + q). That is below 2 and rises toward 2 as the window moves later, which is what the fits show. Bq(k) = k(k + q)C_q(k) tests the form directly: it settles to a constant. The exponential model fits worse in every configuration. Chapter 10 derives B_q = q|Im β|. The leading inverse-square term can vanish in degenerate cases.',
 open:'The asymptotic form is supported by these measurements and by the derivation in Chapter 10. It is not a proved theorem about all parameters.',
 csv(){const res=perfection(),rows=[];for(const r of res)r.ks.forEach((k,i)=>rows.push([r.cfg.id,r.cfg.q,r.cfg.r,k,r.C[i],r.Bq[i]]));
  const fits=[];for(const r of res)for(const f of r.fits)fits.push([r.cfg.id,r.cfg.q,r.cfg.r,f.window[0],f.window[1],f.power.p,f.power.B,f.power.rms,f.power.used,f.power.zeros,f.exponential.rate,f.exponential.rms]);
  return {name:'ripples-ch8-test2-perfection.csv',text:M.csv(['config','q','radius','k','C_q','B_q'],rows)+'\n'+M.csv(['config','q','radius','window_start','window_end','power_p','power_B','power_rms','points_used','measured_zeros_excluded','exp_rate','exp_rms'],fits)};}});

/* 9 · Test 3: the two contraction laws */
CH.push({title:'Test 3 · The two contraction laws',max:()=>17,playMs:700,
 objective:'Give the machine |Eₖ| and |Sₖ|. Fit |Xₖ| ≈ A kᵖ rᵏ with p and r free. Predicted: orbit p = 0, sensitivity p = 1, both r = |λ|.',
 controls(){},
 panels(){
  const r=contraction()[times[8]],t=r.traj,tall=portrait(),k=80;
  const [ex,ey]=absXY(t.lE,t.pE,0,k),[sx,sy]=absXY(t.lS,t.pS,0,k),ks=Array.from({length:1025},(_,i)=>i);
  const cells=tall?[{x:0,y:0,w:SW/2,h:SH*.36},{x:SW/2,y:0,w:SW/2,h:SH*.36},{x:0,y:SH*.36,w:SW,h:SH*.32},{x:0,y:SH*.68,w:SW,h:SH*.32}]:[{x:0,y:0,w:SW/4,h:SH/2},{x:SW/4,y:0,w:SW/4,h:SH/2},{x:SW/2,y:0,w:SW/2,h:SH/2},{x:0,y:SH/2,w:SW,h:SH/2}];
  const lr=Math.log(r.sens.r),lro=Math.log(r.orbit.r),lk=ks.slice(1).map(Math.log10);
  return [{...cells[0],id:'E',kind:'plane',title:'Eₖ, k ≤ 80',bounds:()=>boundsOf(ex,ey),draw(c,T){line(T,ex,ey,'#8fa8ff',1,{dots:1.4});}},
   {...cells[1],id:'S',kind:'plane',title:'Sₖ, k ≤ 80',bounds:()=>boundsOf(sx,sy),draw(c,T){line(T,sx,sy,'#5ec9b7',1,{dots:1.4});}},
   {...cells[2],id:'log',kind:'graph',logy:true,title:'log₁₀|Xₖ| (fit window 256–1024 dashed)',xlabel:'k',bounds:()=>({x0:0,x1:1024,y0:Math.min(t.lE[1024],t.lS[1024])/Math.LN10-5,y1:Math.max(t.lE[0],...Array.from(t.lS.subarray(0,60)))/Math.LN10+1}),draw(c,T){
    line(T,ks,ks.map(i=>t.lE[i]/Math.LN10),'#8fa8ff');line(T,ks,ks.map(i=>t.lS[i]/Math.LN10),'#5ec9b7');
    const fk=[256,1024];line(T,fk,fk.map(k=>(Math.log(r.orbit.A)+r.orbit.p*Math.log(k)+k*lro)/Math.LN10),'#ffb84c',1.6,{dash:[5,4]});line(T,fk,fk.map(k=>(Math.log(r.sens.A)+r.sens.p*Math.log(k)+k*lr)/Math.LN10),'#ffb84c',1.6,{dash:[5,4]});
    legend(T,[['#8fa8ff','orbit |E|'],['#5ec9b7','sensitivity |S|']]);}},
   {...cells[3],id:'resid',kind:'graph',logx:true,title:'Contraction removed: ln|Xₖ| − k ln r̂ (slope = p)',xlabel:'k',bounds:()=>{const ye=ks.slice(1).map(i=>t.lE[i]-i*lro),ys=ks.slice(1).map(i=>t.lS[i]-i*lr);return union(boundsOf(lk,ye),boundsOf(lk,ys));},draw(c,T){
    line(T,lk,ks.slice(1).map(i=>t.lE[i]-i*lro),'#8fa8ff',1.4);line(T,lk,ks.slice(1).map(i=>t.lS[i]-i*lr),'#5ec9b7',1.4);legend(T,[['#8fa8ff','orbit: flat (p = 0)'],['#5ec9b7','sensitivity: slope 1']]);}}];
 },
 read(){const r=contraction()[times[8]];return 'Configuration '+(times[8]+1)+'/18 · q = '+r.cfg.q+' · |λ| = '+r.cfg.r+'\norbit:       p = '+r.orbit.p.toExponential(2)+' · r̂ = '+r.orbit.r.toPrecision(10)+' ('+r.orbitStatus+')\nsensitivity: p = '+r.sens.p.toFixed(5)+' · r̂ = '+r.sens.r.toPrecision(10)+' ('+r.sensStatus+')';},
 measured(){const res=contraction(),bad=res.filter(r=>r.orbitStatus==='unresolved'||r.sensStatus==='unresolved'),meanS=res.reduce((a,r)=>a+r.sens.p,0)/res.length,meanO=res.reduce((a,r)=>a+r.orbit.p,0)/res.length;
  const st=s=>'<span class="'+(s==='pass'?'ok':s==='fail'?'bad':'warn')+'">'+s+'</span>';
  return 'Window 256–1024. Tolerances: exponent error < 0.05, relative r error < 0.1%. Mean sensitivity p = <b>'+meanS.toFixed(6)+'</b> (historical 0.997290) · mean orbit p = '+meanO.toExponential(2)+'.'+
   table(['q','|λ|','p orbit','r err','','p sens','r err',''],res.map(r=>[r.cfg.q,r.cfg.r,r.orbit.p.toExponential(1),r.orbitRErr.toExponential(1),st(r.orbitStatus),r.sens.p.toFixed(4),r.sensRErr.toExponential(1),st(r.sensStatus)]))+
   '<p><b>Unresolved numerical cases:</b> '+(bad.length?bad.map(r=>r.cfg.id).join(', '):'none in this run')+'.</p><p><b>Disclosure.</b> The trajectories come from the recurrence whose linear term is λ. Recovering r = |λ| confirms the machine; it is not a fully independent discovery of |λ|. The exponent p is not built into the recurrence.</p>';},
 theory:'The orbit decays like a pure geometric sequence, Eₖ ≈ w·λᵏ, so p = 0. Differentiating λᵏ with respect to c brings down a factor k: Sₖ ≈ A λᵏ (k + β), so p = 1 with the same r = |λ|. The small shortfall of the fitted sensitivity exponent below 1 is the ln|1 + β/k| ≈ Re β/k correction.',
 open:'Both laws are supported numerically for the 18 configurations, not proved for every λ.',
 csv(){const res=contraction(),rows=[];for(const r of res)for(let k=0;k<=1024;k++)rows.push([r.cfg.id,r.cfg.q,r.cfg.r,k,r.traj.lE[k],r.traj.lS[k]]);
  return {name:'ripples-ch9-test3-contraction.csv',text:M.csv(['config','q','abs_lambda','k','ln_abs_E','ln_abs_S'],rows)+'\n'+M.csv(['config','q','abs_lambda','orbit_p','orbit_r','orbit_r_rel_err','orbit_status','sens_p','sens_r','sens_r_rel_err','sens_status'],res.map(r=>[r.cfg.id,r.cfg.q,r.cfg.r,r.orbit.p,r.orbit.r,r.orbitRErr,r.orbitStatus,r.sens.p,r.sens.r,r.sensRErr,r.sensStatus]))};}});

/* 10 · Unification */
const STEPS10=['Measured Sₖ','ρᵏ · exponential contraction','e^{ikθ} · rotational geometry','k · temporal amplification','β · residual complex distortion','Degenerate case: Im β = 0','Return to the ripples'];
let degenerate=null;
function degenerateCase(){if(degenerate)return degenerate;const r=M.degenerateRadii(5,1)[0],t=traj(r,TAU/5,1100),g=traj(.75,TAU/5,1100);return degenerate={r,t,g};}
CH.push({title:'Unification',max:()=>STEPS10.length-1,playMs:1600,
 objective:'Build Sₖ ∼ Aρᵏe^{ikθ}(k + β) step by step. Each ÷ button divides one identified component out of the data; press it again to restore it.',
 controls(el){
  const sel=document.createElement('select');sel.setAttribute('aria-label','Configuration');cfgList.forEach((c,i)=>sel.add(new Option('q = '+c.q+', |λ| = '+c.r,i)));sel.value=String(prefs.cfg);sel.onchange=()=>{prefs.cfg=+sel.value;savePrefs();changed();};el.append(sel);
  for(const [k,lab] of [['rho','÷ ρᵏ'],['rot','÷ e^{ikθ}'],['time','÷ k'],['beta','÷ (1+β/k)']])el.append(toggle(lab,()=>prefs.components[k],v=>{prefs.components[k]=v;}));
 },
 stepChanged(i){const keep={rho:i>=1,rot:i>=2,time:i>=3,beta:i>=4};if(i<=4)prefs.components=keep;const lab=i===6;overlayRing=lab;
  if(lab){stage.style.display='none';showMandelbrot(prefs.ch1Mode,ridgeCamera(),prefs.ch1Iter);}else{stage.style.display='block';}rebuildControls();},
 enter(){ensureField();this.stepChanged(times[9]);},
 isLab:()=>times[9]===6,
 panels(){
  const step=times[9];if(step===6)return [];
  if(step===5){const d=degenerateCase(),sg=M.closureSeries(d.g,5,1,1024),sd=M.closureSeries(d.t,5,1,1024),lx=sg.ks.map(Math.log10);
   return [{x:0,y:0,w:SW,h:SH,id:'deg',kind:'graph',logx:true,logy:true,title:'C₅(k): generic |λ| = 0.75 vs degenerate |λ| = '+d.r.toFixed(6),xlabel:'k',bounds:()=>({x0:0,x1:3.05,y0:-17,y1:.5}),draw(c,T){
    line(T,lx,sg.C.map(v=>v>0?Math.log10(v):NaN),'#5ec9b7',1.4);line(T,lx,sd.C.map(v=>v>0?Math.log10(v):NaN),'#ff8a8a',1.4);
    const z=sd.C.filter(v=>v===0).length;legend(T,[['#5ec9b7','generic: ∼ k⁻²'],['#ff8a8a','Im β = 0'+(z?' ('+z+' exact zeros)':'')]]);}}];}
  const cfg=cfgList[prefs.cfg],t=traj(cfg.r,cfg.theta,1100),u=unifications()[prefs.cfg],C=prefs.components,k2=120,lr=Math.log(u.rho),ks=Array.from({length:k2},(_,i)=>i+1);
  // Work in log magnitude/phase, then apply ONE shared display scale. This avoids
  // overflow for r=.5 at early k relative to the late fit anchor.
  const vals=ks.map(k=>{
   const b=M.cx(k+u.beta.re,u.beta.im),betaFactor=M.cx(1+u.beta.re/k,u.beta.im/k);
   const divisorL=(C.rho?(k-u.anchor)*lr:0)+(C.time?Math.log(k):0)+(C.beta?Math.log(M.cabs(betaFactor)):0);
   const divisorP=(C.rot?(k-u.anchor)*u.theta:0)+(C.beta?M.carg(betaFactor):0);
   return {ml:t.lS[k]-t.lS[u.anchor]-divisorL,mp:t.pS[k]-t.pS[u.anchor]-divisorP,
    fl:Math.log(M.cabs(u.A))+(k-u.anchor)*lr+Math.log(M.cabs(b))-divisorL,
    fp:M.carg(u.A)+(k-u.anchor)*u.theta+M.carg(b)-divisorP};
  });
  const scale=Math.max(...vals.flatMap(v=>[v.ml,v.fl]));
  const mz=vals.map(v=>M.polar(Math.exp(v.ml-scale),v.mp)),dz=vals.map(v=>M.polar(Math.exp(v.fl-scale),v.fp));
  const mx=mz.map(z=>z.re),my=mz.map(z=>z.im),dx=dz.map(z=>z.re),dy=dz.map(z=>z.im);
  const measured=k=>M.polar(Math.exp(t.lS[k]-t.lS[u.anchor]-(k-u.anchor)*lr),t.pS[k]-t.pS[u.anchor]-(k-u.anchor)*u.theta);
  const stableModel=k=>M.cmul(u.A,M.cx(k+(C.beta?u.beta.re:0),C.beta?u.beta.im:0));
  const tall=portrait(),[a,b]=tall?[{x:0,y:0,w:SW,h:SH*.6},{x:0,y:SH*.6,w:SW,h:SH*.4}]:[{x:0,y:0,w:SW/2,h:SH},{x:SW/2,y:0,w:SW/2,h:SH}];
  const lk=[],res=[];for(let k=8;k<=1024;k+=4){lk.push(Math.log10(k));res.push(Math.log10(Math.max(1e-17,M.cabs(M.csub(M.cdiv(measured(k),stableModel(k)),M.cx(1))))));}
  return [{...a,id:'build',kind:'plane',title:componentLabel()+' · common-scale measured/model, k = 1…'+k2,bounds:()=>union(boundsOf(mx,my),boundsOf(dx,dy)),draw(c,T){line(T,dx,dy,'#ffb84c',1.2);line(T,mx,my,'#5ec9b7',.6,{dots:1.8});dot(T,mx[mx.length-1],my[my.length-1],'#fff',3.5);}},
   {...b,id:'resid',kind:'graph',logx:true,logy:true,title:'|Sₖ ÷ model − 1|, model '+(C.beta?'with β':'without β'),xlabel:'k',bounds:()=>boundsOf(lk,res),draw(c,T){line(T,lk,res,C.beta?'#7ee2a8':'#ff8a8a',1.3);}}];
 },
 read(){const step=times[9];if(step===6){const it=prefs.ch1Iter,n=it?M.CHECKPOINTS.reduce((a,b)=>Math.abs(b-it)<Math.abs(a-it)?b:a):0,r=field&&n?ringAt(n):null;return 'Back to Chapter 1: '+RENDER[prefs.ch1Mode]+', '+(it?it+' iterations':'automatic iterations')+'. White: bulb boundary |λ| = 1. Dashed: the 12-probe ring at |λ| = '+prefs.radius+'.'+(r?'\nChapter 2 (fixed n = '+n+') put the near-zeros of dzₙ/dc at |λ| ≈ '+r.r.toFixed(3)+'.':'');}
  if(step===5){const d=degenerateCase();return 'q = 5 ray, Im β changes sign at |λ| = '+d.r.toFixed(9)+'\nC₅(1024): generic '+M.closure(d.g,5,1024).toExponential(2)+' · degenerate '+M.closure(d.t,5,1024).toExponential(2);}
  const cfg=cfgList[prefs.cfg],u=unifications()[prefs.cfg],r=perfection()[prefs.cfg];
  return 'Step '+(step+1)+'/7 · '+STEPS10[step]+'\nq = '+cfg.q+' · ρ̂ = '+u.rho.toPrecision(12)+' · θ̂ = '+(u.theta*DEG).toFixed(8)+'°\nA = '+fmtC(u.A)+' · β = '+fmtC(u.beta)+'\nq|Im β| = '+(cfg.q*Math.abs(u.beta.im)).toFixed(5)+' vs measured Bq(1024) = '+r.BqEnd.toFixed(5);},
 measured(){const us=unifications(),ps=perfection();return 'ρ and θ are read from the orbit’s late ratio Eₖ₊₁/Eₖ (k = 1024); A and β are fitted to Sₖ by complex least squares over k = 256…1024. Closure constant from Test 2 compared with q|Im β|:'+
  table(['q','|λ|','β (fit)','β (Koenigs ratio)','q|Im β|','Bq(1024)','max rel. residual'],us.map((u,i)=>[cfgList[i].q,cfgList[i].r,u.beta.re.toFixed(5)+(u.beta.im<0?'−':'+')+Math.abs(u.beta.im).toFixed(5)+'i',u.betaTheory.re.toFixed(5)+(u.betaTheory.im<0?'−':'+')+Math.abs(u.betaTheory.im).toFixed(5)+'i',(cfgList[i].q*Math.abs(u.beta.im)).toFixed(4),ps[i].BqEnd.toFixed(4),u.maxRelResidual.toExponential(1)]))+
  '<small>Bq(1024) differs from q|Im β| at the 0.1–0.3% level, the size of the next 1/k correction.</small>';},
 theory:'<div class="rg-eq">Sₖ ∼ A ρᵏ e^{ikθ} (k + β)</div>Linearize the orbit near the cycle: Eₖ ≈ w(c)·λᵏ. Differentiating with respect to c gives <span class="rg-eq">∂c(Aλᵏ) = A′λᵏ + kAλᵏ⁻¹λ′</span>, with λ′ = dλ/dc = 4. The second term is the temporal amplification k; the first, measured against it, is β = λA′/(4A). Hence ρ = |λ| (Test 3), θ = arg λ (Test 1), p = 1 (Test 3). The phase of (k + β) is arg(k + β) ≈ Im β/k, so <span class="rg-eq">C_q(k) ≈ q|Im β| / [k(k + q)], B_q = q|Im β|</span>: the inverse-square law of Test 2. When Im β = 0 the leading term vanishes. In this model the whole algebraic tail vanishes, and the closure falls geometrically down to the rounding floor (step 6).',
 open:'<b>Established here:</b> the temporal sensitivity mechanism, i.e. the decomposition of Sₖ into rotation, contraction, temporal amplification and residual distortion. It is measured in Tests 1–3 and consistent with the derivation above.<br><b>Not established:</b> that this mechanism explains the spatial ripples of Chapter 1. One candidate: the lab samples dzₙ/dc at a stopping step that changes across the bulb, and the dark ring of Chapter 2 sits where Sₖ cancels the limit a′(c) (|A|k|λ|ᵏ ≈ |a′|, about k points around the ring). This hypothesis is consistent with the pictures. It has not been tested and it is not proved.',
 csv(){const cfg=cfgList[prefs.cfg],t=traj(cfg.r,cfg.theta,1100),u=unifications()[prefs.cfg],rows=[];
  for(let k=0;k<=1024;k++){const m=M.polar(Math.exp(t.lS[k]-t.lS[u.anchor]),t.pS[k]-t.pS[u.anchor]),f=M.modelPoint(u,k),f0=M.modelPoint(u,k,{beta:false});
   rows.push([cfg.id,k,t.lS[k],t.pS[k],m.re,m.im,f.re,f.im,M.cabs(M.csub(M.cdiv(m,f),M.cx(1))),M.cabs(M.csub(M.cdiv(m,f0),M.cx(1)))]);}
  const us=unifications(),ps=perfection(),d=degenerateCase();
  return {name:'ripples-ch10-unification-'+cfg.id+'.csv',text:M.csv(['config','k','ln_abs_S','arg_S','S_rel_anchor_re','S_rel_anchor_im','model_rel_anchor_re','model_rel_anchor_im','rel_residual_with_beta','rel_residual_beta_removed'],rows)+'\n'+
   M.csv(['config','q','abs_lambda','rho_hat','theta_hat_deg','A_re','A_im','beta_re','beta_im','beta_koenigs_re','beta_koenigs_im','q_abs_Im_beta','Bq_1024'],us.map((u,i)=>[cfgList[i].id,cfgList[i].q,cfgList[i].r,u.rho,u.theta*DEG,u.A.re,u.A.im,u.beta.re,u.beta.im,u.betaTheory.re,u.betaTheory.im,cfgList[i].q*Math.abs(u.beta.im),ps[i].BqEnd]))+'\n'+
   M.csv(['case','abs_lambda','k','C_5'],[...M.closureSeries(d.g,5,1,1024).C.map((v,i)=>['generic',.75,i+1,v]),...M.closureSeries(d.t,5,1,1024).C.map((v,i)=>['degenerate',d.r,i+1,v])])};}});
function componentLabel(){const C=prefs.components,on=[C.rho&&'ρᵏ',C.rot&&'e^{ikθ}',C.time&&'k',C.beta&&'(1+β/k)'].filter(Boolean);return on.length?'Sₖ ÷ '+on.join('·'):'Raw Sₖ';}

/* ---------- field (chapter 2) ---------- */
let fieldImage=null,fieldImageKey='';
function ensureField(){if(field||fieldBusy)return;fieldBusy=true;setTimeout(()=>{try{field=M.bulbField({size:200});}finally{fieldBusy=false;fieldImage=null;changed();}},30);}
function radialProfile(n){if(ringCache.has('p'+n))return ringCache.get('p'+n);const f=field.frames.get(n),S=field.size,B=60,bins=Array.from({length:B},()=>({mean:0,min:Infinity,count:0}));
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x;if(!field.inside[i]||!(f[i]===f[i]))continue;const cr=-1.31+.62*(x+.5)/S,ci=.31-.62*(y+.5)/S,b=Math.min(B-1,Math.floor(4*Math.hypot(cr+1,ci)*B));bins[b].mean+=f[i];bins[b].min=Math.min(bins[b].min,f[i]);bins[b].count++;}
 for(const b of bins)if(b.count)b.mean/=b.count;ringCache.set('p'+n,bins);return bins;}
function ringAt(n){if(!field||n<2)return null;const bins=radialProfile(n);let bi=-1;for(let b=0;b<bins.length;b++){if(bins[b].count&&(bi<0||bins[b].min<bins[bi].min))bi=b;}return bi<0?null:{n,r:(bi+.5)/bins.length,min:bins[bi].min};}
function ringSeries(){return field?M.CHECKPOINTS.map(ringAt).filter(Boolean):[];}
const CMAP=[[8,10,30],[45,20,95],[120,30,120],[205,65,85],[250,150,50],[252,250,190]];
function cmap(t){t=Math.max(0,Math.min(1,t))*(CMAP.length-1);const i=Math.min(CMAP.length-2,Math.floor(t)),f=t-i,a=CMAP[i],b=CMAP[i+1];return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];}
function drawField(c,T){
 if(!field){ctx.fillStyle='#9fb0c2';ctx.font='12px system-ui';ctx.fillText('Computing…',T.ix+10,T.iy+20);return;}
 const n=M.CHECKPOINTS[times[1]],key=n+'|'+prefs.fixedScale;
 if(!fieldImage||fieldImageKey!==key){const S=field.size,f=field.frames.get(n),img=new ImageData(S,S);let lo=0,hi=6;if(!prefs.fixedScale){lo=Infinity;hi=-Infinity;for(let i=0;i<f.length;i++)if(field.inside[i]&&f[i]===f[i]){lo=Math.min(lo,f[i]);hi=Math.max(hi,f[i]);}if(!(hi>lo))hi=lo+1;}
  for(let i=0;i<f.length;i++){const v=f[i];let rgb;if(!(v===v))rgb=[20,8,8];else{rgb=cmap((v-lo)/(hi-lo));if(!field.inside[i])rgb=rgb.map(x=>x*.35);}img.data[4*i]=rgb[0];img.data[4*i+1]=rgb[1];img.data[4*i+2]=rgb[2];img.data[4*i+3]=255;}
  fieldImage=document.createElement('canvas');fieldImage.width=fieldImage.height=S;fieldImage.getContext('2d').putImageData(img,0,0);fieldImageKey=key;}
 ctx.imageSmoothingEnabled=false;const x0=T.sx(-1.31),y0=T.sy(.31);ctx.drawImage(fieldImage,x0,y0,T.sx(-.69)-x0,T.sy(-.31)-y0);
 ctx.strokeStyle='#ffffff88';ctx.lineWidth=1;ctx.beginPath();ctx.arc(T.sx(-1),T.sy(0),T.sx(-.75)-T.sx(-1),0,TAU);ctx.stroke();
}

/* ---------- small control builders ---------- */
function button(text,fn,disabled){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{fn();tried[chapter]=true;changed();};if(disabled)b._disabled=disabled;return b;}
function choice(text,options,get,set){const box=document.createElement('div');box.setAttribute('role','group');box.setAttribute('aria-label',text);box.style.cssText='display:flex;gap:4px;flex-wrap:wrap;align-items:center;flex:1 1 100%';const lab=document.createElement('span');lab.textContent=text;lab.style.cssText='font-size:12px;color:#9fb0c2;min-width:70px';box.append(lab);
 for(const [v,t] of options){const b=document.createElement('button');b.type='button';b.textContent=t;b._sync=()=>b.setAttribute('aria-pressed',String(get()===v));b._sync();b.onclick=()=>{set(v);tried[chapter]=true;savePrefs();for(const x of box.querySelectorAll('button'))x._sync();changed();};box.append(b);}return box;}
function toggle(text,get,set){const b=document.createElement('button');b.type='button';b.textContent=text;const sync=()=>b.setAttribute('aria-pressed',String(!!get()));sync();b.onclick=()=>{set(!get());sync();tried[chapter]=true;savePrefs();changed();};b._sync=sync;return b;}
function slider(text,min,max,step,get,set){const l=document.createElement('label');l.style.flex='1 1 100%';const out=document.createElement('span');out.style.cssText='min-width:44px;text-align:right;font:12px ui-monospace,monospace';const i=document.createElement('input');i.type='range';i.min=min;i.max=max;i.step=step;i.value=get();i.setAttribute('aria-label',text);out.textContent=(+get()).toFixed(step<1?2:0);
 i.oninput=()=>{set(+i.value);out.textContent=(+i.value).toFixed(step<1?2:0);tried[chapter]=true;savePrefs();changed();};l.append(text,i,out);return l;}

/* ---------- rendering of dock + stage ---------- */
const chapterSelect=btn('chapter');CH.forEach((c,i)=>chapterSelect.add(new Option((i+1)+' · '+c.title,i)));
let lastMeasured='',lastChapterBuilt=-1;
function rebuildControls(){const el=q('[data-controls]');el.replaceChildren();CH[chapter].controls?.(el);lastChapterBuilt=chapter;}
function changed(){dirty=true;if(active&&overlayRing)F.redraw();const m=q('[data-measured]');if(!m.open)delete m.dataset.filled;if(active)renderDock();}
function maxTime(){return CH[chapter].max?CH[chapter].max():0;}
function renderDock(){
 const c=CH[chapter];
 chapterSelect.value=String(chapter);q('.rg-progress i').style.width=(100*(chapter+1)/CH.length)+'%';
 btn('prev-ch').disabled=chapter===0;btn('next-ch').disabled=chapter===CH.length-1;
 q('[data-objective]').textContent=(chapter+1)+'/10 · '+c.objective;
 const noTime=c.noTime||maxTime()===0;q('[data-timebar]').hidden=noTime;
 btn('back').disabled=times[chapter]<=0;btn('fwd').disabled=times[chapter]>=maxTime();btn('play').textContent=playing?'⏸':'▶';btn('play').setAttribute('aria-label',playing?'Pause':'Play');
 for(const b of q('[data-controls]').querySelectorAll('button')){if(b._disabled)b.disabled=b._disabled();b._sync?.();}
 let read='';try{read=c.read?.()||'';}catch(e){read='…';console.warn(e);}q('[data-read]').textContent=read;
 const measured=q('[data-measured]');if(measured.open||!measured.dataset.filled){let html='';try{html=typeof c.measured==='function'?c.measured():c.measured||'';}catch(e){html='…';console.warn(e);}if(html!==lastMeasured){measured.lastElementChild.innerHTML=html;lastMeasured=html;}measured.dataset.filled='1';}
 const th=q('[data-theory]');th.firstElementChild.textContent=tried[chapter]?'Explanation · established theory':'Explanation · try the experiment first';
 btn('csv').disabled=!c.csv;
}
function setChapter(i,{keepTime=true}={}){
 i=Math.max(0,Math.min(CH.length-1,i));if(i!==chapter)CH[chapter].leave?.();playing=false;chapter=i;prefs.chapter=i;savePrefs();visited.add(i);if(!keepTime)times[i]=0;
 const c=CH[i];rebuildControls();
 q('[data-theory]').lastElementChild.innerHTML=c.theory;q('[data-open]').lastElementChild.innerHTML=c.open;
 const m=q('[data-measured]');delete m.dataset.filled;lastMeasured='';
 overlayRing=false;const lab=!!c.lab;stage.style.display=lab?'none':'block';
 c.enter?.();if(c.stepChanged)c.stepChanged(times[i]);
 dirty=true;renderDock();TutorialShell.sync();
}
function setTime(t){const c=CH[chapter];t=Math.max(0,Math.min(maxTime(),t));if(t===times[chapter])return false;times[chapter]=t;tried[chapter]=true;c.stepChanged?.(t);changed();return true;}
const stepSize=()=>CH[chapter].stepSize?.()||1;

function syncStage(){
 if(stage.style.display==='none')return;
 const r=F.canvas.getBoundingClientRect(),top=Math.max(0,r.top),h=Math.max(2,Math.min(r.bottom,innerHeight)-top);
 const s=stage.style;if(s.left!==r.left+'px')s.left=r.left+'px';if(s.top!==top+'px')s.top=top+'px';if(s.width!==r.width+'px')s.width=r.width+'px';if(s.height!==h+'px')s.height=h+'px';
 const d=Math.min(window.devicePixelRatio||1,2),W=Math.round(r.width*d),H=Math.round(h*d);
 if(cv.width!==W||cv.height!==H||SDPR!==d){cv.width=W;cv.height=H;SDPR=d;SW=r.width;SH=h;dirty=true;}
}
function render(){
 if(stage.style.display==='none'){panels=[];return;}if(!dirty)return;dirty=false;
 ctx.setTransform(SDPR,0,0,SDPR,0,0);ctx.clearRect(0,0,SW,SH);ctx.fillStyle='#0b0f18';ctx.fillRect(0,0,SW,SH);
 try{panels=CH[chapter].panels?.()||[];}catch(e){panels=[];console.warn('ripples panels',e);}
 for(const p of panels)drawPanel(p);
}
function loop(now){
 if(!active)return;frame=requestAnimationFrame(loop);
 syncStage();
 if(playing){const c=CH[chapter],ms=c.playMs||80;if(now-lastStep>=ms){lastStep=now;if(times[chapter]>=maxTime())playing=false;else setTime(Math.min(maxTime(),times[chapter]+stepSize()));renderDock();}}
 render();
}

/* ---------- gestures on the stage ---------- */
const pts=new Map();let gesture=null,lastTap=null;
const panelAt=(x,y)=>panels.find(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h);
const local=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
function zoomAbout(p,px,py,factor){const v=viewOf(p.id),T0=transform(p),[dx0,dy0]=T0.inv(px,py);v.zoom=Math.max(.05,Math.min(1e7,v.zoom*factor));const T1=transform(p),[dx1,dy1]=T1.inv(px,py);v.dx+=dx0-dx1;v.dy+=dy0-dy1;dirty=true;}
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);const [x,y]=local(e);pts.set(e.pointerId,{x,y});
 if(pts.size===1){const p=panelAt(x,y);gesture=p?{p,x0:x,y0:y,t0:performance.now(),moved:false,last:{x,y}}:null;}
 else if(pts.size===2&&gesture){const [a,b]=[...pts.values()];gesture.pinch={d:Math.hypot(a.x-b.x,a.y-b.y),mx:(a.x+b.x)/2,my:(a.y+b.y)/2};gesture.moved=true;}});
cv.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId)||!gesture)return;const [x,y]=local(e);pts.set(e.pointerId,{x,y});
 if(gesture.pinch&&pts.size>=2){const [a,b]=[...pts.values()],d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;if(gesture.pinch.d>0)zoomAbout(gesture.p,mx,my,d/gesture.pinch.d);const T=transform(gesture.p);const v=viewOf(gesture.p.id);v.dx-=(mx-gesture.pinch.mx)/T.iw*2*T.hw;v.dy+=(my-gesture.pinch.my)/T.ih*2*T.hh;gesture.pinch={d,mx,my};dirty=true;return;}
 if(Math.hypot(x-gesture.x0,y-gesture.y0)>8)gesture.moved=true;
 if(gesture.moved){const T=transform(gesture.p),v=viewOf(gesture.p.id);v.dx-=(x-gesture.last.x)/T.iw*2*T.hw;v.dy+=(y-gesture.last.y)/T.ih*2*T.hh;dirty=true;}gesture.last={x,y};});
const endPointer=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pts.size)return;const g=gesture;gesture=null;if(!g||g.moved)return;
 const now=performance.now();if(lastTap&&lastTap.p===g.p.id&&now-lastTap.t<320){const v=viewOf(g.p.id);v.zoom=1;v.dx=0;v.dy=0;lastTap=null;dirty=true;return;}
 lastTap={p:g.p.id,t:now};CH[chapter].tap?.(g.p);changed();};
cv.addEventListener('pointerup',endPointer);cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);gesture=null;});
cv.addEventListener('wheel',e=>{e.preventDefault();const [x,y]=local(e),p=panelAt(x,y);if(p)zoomAbout(p,x,y,Math.exp(-e.deltaY*.0015));},{passive:false});

/* ---------- dock wiring ---------- */
chapterSelect.onchange=()=>setChapter(+chapterSelect.value);
btn('prev-ch').onclick=()=>setChapter(chapter-1);btn('next-ch').onclick=()=>setChapter(chapter+1);
btn('restart').onclick=()=>{playing=false;times[chapter]=-1;setTime(0);renderDock();};
btn('back').onclick=()=>{playing=false;setTime(times[chapter]-stepSize());renderDock();};
btn('fwd').onclick=()=>{playing=false;setTime(times[chapter]+stepSize());renderDock();};
btn('play').onclick=()=>{if(playing)playing=false;else{if(times[chapter]>=maxTime())setTime(0);playing=true;lastStep=0;tried[chapter]=true;}renderDock();};
btn('stop').onclick=()=>stop();
function setClean(on){cleanView=on;dock.hidden=on;restoreBtn.style.display=on?'block':'none';TutorialShell.sync();dirty=true;}
btn('clean').onclick=()=>setClean(true);restoreBtn.onclick=()=>setClean(false);
q('[data-measured]').addEventListener('toggle',()=>{if(q('[data-measured]').open){delete q('[data-measured]').dataset.filled;renderDock();}});
btn('csv').onclick=()=>{const c=CH[chapter];let out=null;try{out=c.csv?.();}catch(e){F.toast('CSV export failed: '+e.message);return;}if(!out){F.toast('Nothing to export yet in this chapter');return;}
 lastExport=out;const url=URL.createObjectURL(new Blob([out.text],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download=out.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);F.toast('Exported '+out.name);};
let lastExport=null;

/* ---------- lifecycle ---------- */
function start(){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return false;}
 TutorialShell.activate(ID);window.birthClearInitialCheckpoint?.();
 active=true;document.getElementById('cfg')?.classList.remove('on');dock.hidden=false;setClean(false);
 setChapter(Math.max(0,Math.min(CH.length-1,prefs.chapter|0)));
 cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);TutorialShell.sync();return true;
}
function stop(){if(!active)return;active=false;playing=false;overlayRing=false;cancelAnimationFrame(frame);dock.hidden=true;stage.style.display='none';restoreBtn.style.display='none';TutorialShell.deactivate(ID);F.redraw();}
window.addEventListener('resize',()=>{dirty=true;});

window.RipplesGeometry={start,stop,draw,
 status:()=>({active,chapter,time:times[chapter],maxTime:maxTime(),playing,clean:cleanView,visited:[...visited].sort((a,b)=>a-b),stageVisible:stage.style.display!=='none',panels:panels.map(p=>p.id),prefs:JSON.parse(JSON.stringify(prefs))}),
 goTo:i=>{setChapter(i);return chapter;},setTime:t=>{setTime(t);renderDock();return times[chapter];},
 exportCSV:()=>{const c=CH[chapter];return c.csv?.()||null;},lastExport:()=>lastExport,
 chapters:CH.map(c=>c.title),geometer:()=>geometerState};
TutorialShell.register(ID,dock,stop);
const entry=document.getElementById(ID+'-entry');if(entry)entry.onclick=start;
})();

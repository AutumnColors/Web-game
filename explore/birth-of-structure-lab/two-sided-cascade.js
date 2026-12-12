/* Native paired observer for The Two-Sided Cascade.
 * The large image is the actual Julia field. Render the Mandelbrot overview
 * once with the Lab's existing worker/paint pipeline; it is not a second
 * player. Both planes (and the selected exact parameter) are composited into
 * the same canvas so clean preview, screenshots and MP4 share the observer.
 */
(function(root){
'use strict';
const scene=ScenarioEngine.scenarios.find(s=>s.id==='two-sided-cascade');
const camera={cx:-.58,cy:0,w:3.4,a:0},MW=360,MH=270;
let enabled=false,mapImage=null,mapPending=false,collapsed=false;
let toggle=null;
function syncToggle(f=current(cfg)){
 if(!toggle)return;
 toggle.hidden=!f;
 const label=collapsed?'Show map':'Hide';
 if(toggle.textContent!==label){toggle.textContent=label;toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',collapsed?'Show Mandelbrot overlay':'Hide Mandelbrot overlay');}
}
function setCollapsed(value){collapsed=!!value;syncToggle();needDraw=true;}
function mountToggle(){
 if(toggle||typeof document==='undefined')return;
 toggle=document.createElement('button');toggle.type='button';toggle.id='cascade-overlay-toggle';
 toggle.style.cssText='position:fixed;top:calc(var(--viewer-top,0px) + 12px);right:12px;z-index:1100;min-height:30px;padding:4px 8px;border:1px solid #90a4b8;border-radius:6px;background:#101624;color:#fff;font:12px system-ui;cursor:pointer';
 toggle.onclick=()=>setCollapsed(!collapsed);
 const style=document.createElement('style');style.textContent='#cascade-overlay-toggle[hidden],body:has(#cfg.on) #cascade-overlay-toggle{display:none!important}';document.head.append(style);
 document.body.append(toggle);syncToggle();
}
function activate(){
 if(!enabled)collapsed=false;enabled=true;mountToggle();syncToggle();needDraw=true;
 if(mapImage||mapPending)return;
 mapPending=true;
 const mandel={...clone(DEFAULTS),fractal:'mandelbrot',mode:'escape',radius:2,stopMode:'outward',polar:false,bottcher:false,logPolar:false};
 // One-shot native Mandelbrot computation; independent of current Julia seed.
 render('cascade-map',camera,MW,MH,240,engineOf(mandel),false,L=>{
  mapPending=false;mapImage=paint(L,'escape');needDraw=true;
 });
}
function deactivate(){enabled=false;syncToggle(null);needDraw=true;}
function current(c){return enabled&&c.fractal==='julia'&&c.juliaPower===2&&!c.returnMap&&!c.polar&&!c.bottcher&&!c.logPolar
 ?scene.frames.find(f=>f.at[0]===c.seed.re&&f.at[1]===c.seed.im)||null:null;}
function ready(){return !!mapImage;}
function status(){const f=current(cfg);return {active:!!f,ready:ready(),generation:f?.generation??null,label:f?.label??null,landmark:f?.landmark??false,parameter:f?.at.slice()??null,K:f?.K??null,multiplier:f?.cycleMultiplier??null,collapsed};}
function draw(g,c,W,H,dpr){
 const f=current(c);syncToggle(f);if(!f||collapsed||W<80||H<80)return;
 g.save();
 // Work in logical pixels, responsive to both portrait and landscape cameras.
 g.scale(dpr,dpr);const w=W/dpr;
 const compact=w<560;const panelW=Math.min(compact?w*.57:w*.34,260),padding=7,inner=panelW-2*padding;
 const mapH=inner*MH/MW,header=41,footer=60,panelH=header+mapH+footer;
 const x=w-panelW-8,y=8;
 g.fillStyle='#101624ee';g.fillRect(x,y,panelW,panelH);
 g.strokeStyle='#ffffff70';g.lineWidth=1;g.strokeRect(x+.5,y+.5,panelW-1,panelH-1);
 const tx=x+padding,my=y+header;
 g.font='600 12px system-ui';g.fillStyle='#fff';
 g.fillText(f.side==='cusp'?'Cusp · period 1':f.side==='limit'?'Feigenbaum':(f.label||'Generation '+f.generation),tx,y+15,inner-50);
 g.font='11px system-ui';g.fillStyle='#c5d3e5';
 g.fillText('Mandelbrot · linked c',tx,y+31);
 if(mapImage)g.drawImage(mapImage,tx,my,inner,mapH);
 else{g.fillStyle='#080e19';g.fillRect(tx,my,inner,mapH);g.fillStyle='#ccd7e5';g.fillText('Computing…',tx+5,my+16);}
 const spot=([re,im])=>[tx+inner*(.5+(re-camera.cx)/camera.w),my+mapH/2-inner*(im-camera.cy)/camera.w];
 // All checkpoints are actual parameters, not an interpolated path.
 for(const point of scene.frames.filter(f=>f.landmark)){
  const [px,py]=spot(point.at);g.beginPath();g.arc(px,py,2.3,0,2*Math.PI);
  g.fillStyle=point.side==='angular'?'#c4a5ff':point.side==='temporal'?'#5eead4':'#fff';g.fill();
 }
 const [px,py]=spot(f.at);g.beginPath();g.arc(px,py,5,0,2*Math.PI);g.strokeStyle='#fff';g.lineWidth=1.7;g.stroke();g.beginPath();g.arc(px,py,2,0,2*Math.PI);g.fillStyle='#fff';g.fill();
 const details=f.side==='angular-transition'?'Cardioid boundary':f.side==='real-transition'?'Inside period '+f.parentPeriod:f.side==='limit-transition'?'Accumulation approach':f.side==='cusp'?'Birth · period 1':f.side==='limit'?'Infinite cascade · estimate':f.side==='center'?'Superattracting period '+f.parentPeriod:f.side==='angular'?f.petals+' petals':f.side==='junction'?'Basilica root → period 2':'Period '+f.parentPeriod+' → '+f.childPeriod;
 g.font='11px system-ui';g.fillStyle='#fff';g.fillText(details,tx,my+mapH+14);
 g.font='11px monospace';g.fillStyle='#f2cf83';const m=f.cycleMultiplier;
 const lambda=!m?(f.side==='limit'?'No finite attracting λ':'λ not resolved'):f.side.startsWith('angular')?'λ phase '+(f.angle*180/Math.PI).toFixed(3)+'°':'λ '+(m[0]>0?'+':'')+(f.side==='real-transition'?m[0].toFixed(6):m[0])+(f.side==='temporal'||f.side==='junction'?' → +1':'');
 g.fillText(lambda,tx,my+mapH+28,inner);
 if(Number.isFinite(f.K))g.fillText((f.KLimit?'K → ':'K ')+f.K.toFixed(6),tx,my+mapH+40,inner);
 g.font='10px monospace';g.fillStyle='#c5d3e5';g.fillText('c '+f.at[0].toFixed(6)+(f.at[1]>=0?'+':'')+f.at[1].toFixed(6)+'i',tx,my+mapH+53,inner);
 // For a very shallow window the inset still clips naturally to the canvas;
 // the native Julia camera remains freely navigable in manual preview.
 g.restore();
}
root.TwoSidedCascade={activate,deactivate,ready,status,draw,setCollapsed};
})(window);

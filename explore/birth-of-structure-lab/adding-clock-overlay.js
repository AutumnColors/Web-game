/* Observe the same dyadic clock as the Atlas directly on the native Julia plane.
 * A finite binary64 critical orbit is sampled; the clock itself is exact. */
(()=>{
'use strict';
const ID='adding-clock',CAP='overlay:addingClock',M=AddingMachine,COUNT=1024;
const mint='#80e2d0',orange='#ffbd59';
let enabled=false,depth=3,time=0,orbit=[],timer=null;
const dock=document.createElement('section');dock.id='adding-clock-dock';dock.hidden=true;
dock.setAttribute('aria-label','Adding machine clock');
dock.innerHTML='<div class="clock-meta"><span>Adding machine · <output id="adding-clock-time">0</output> <b class="clock-address" id="adding-clock-address"></b></span><label>Period <select id="adding-clock-depth" aria-label="Clock period"></select></label><button id="adding-clock-close" type="button" aria-label="Close adding machine">×</button></div><div class="clock-row" id="adding-clock-wheels"></div><div class="clock-legend"><span><i style="background:#ffbd59"></i>Current iterate</span><span><i style="background:#80e2d0"></i>Matching address</span><span>Finite orbit</span></div><div class="tutorial-actions"><button id="adding-clock-reset" type="button">Reset</button><button id="adding-clock-back" type="button">−1</button><button id="adding-clock-step" type="button">+1</button><button id="adding-clock-jump" type="button">+8</button><button id="adding-clock-play" type="button" aria-pressed="false">Play</button></div>';
document.body.append(dock);
const $=id=>dock.querySelector('#adding-clock-'+id);
for(let n=1;n<=5;n++)$('depth').add(new Option(String(2**n),String(n)));
$('depth').value=String(depth);
const available=c=>Capabilities.available(c,CAP);
const blocked=()=>!!window.birthExpeditionActive?.()||!!window.birthRecordingActive?.()||!!window.GroupViewer?.active()||!!window.modularViewer;
const visible=()=>enabled&&!dock.hidden&&Capabilities.drawn(cfg,CAP)&&!blocked();
function pause(){if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false');}
function update(){
 const p=2**depth,digits=M.digits(BigInt(time),2,depth);
 $('time').textContent=String(time);$('address').textContent=digits.slice().reverse().join('');
 $('jump').textContent='+'+p;$('jump').disabled=time+p>=COUNT;$('back').disabled=time===0;
 $('step').disabled=time+1>=COUNT;$('play').disabled=time+1>=COUNT;
 if(time+1>=COUNT)pause();
 $('wheels').innerHTML=digits.map((digit,j)=>{
  const n=2**(j+1),selected=M.residue(BigInt(time),2,j+1),angle=2*Math.PI*selected/n;
  const dots=Array.from({length:n},(_,k)=>{const a=2*Math.PI*k/n;return '<circle cx="'+(20+15*Math.sin(a))+'" cy="'+(20-15*Math.cos(a))+'" r="'+(k===selected?3:1.2)+'" fill="'+(k===selected?mint:'#77869a')+'"/>';}).join('');
  return '<div class="clock-wheel"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" stroke="#526176" fill="none"/><line x1="20" y1="20" x2="'+(20+15*Math.sin(angle))+'" y2="'+(20-15*Math.cos(angle))+'" stroke="'+mint+'"/>'+dots+'</svg><span>C<sub>'+n+'</sub> · '+digit+'</span></div>';
 }).join('');
 needDraw=true;
}
function step(amount){if(!visible())return;const next=time+amount;if(next<0||next>=COUNT)return;time=next;update();}
function stop(){
 if(!enabled)return;
 enabled=false;pause();dock.hidden=true;TutorialShell.deactivate(ID);TutorialShell.flush();
 const input=document.getElementById('adding-clock-toggle');if(input)input.checked=false;
 needDraw=true;syncLayerLegend();
}
function start(){
 if(!available(cfg)||blocked()||TutorialShell.activeDock()&&TutorialShell.activeDock()!==dock)return false;
 if(enabled)return true;
 enabled=true;time=0;orbit=M.quadraticOrbit(cfg.seed.re,COUNT);dock.hidden=false;
 window.closeViewerPanel?.();TutorialShell.activate(ID);TutorialShell.flush();update();syncLayerLegend();
 return true;
}
function sync(){
 if(!enabled)return;
 if(!available(cfg)||blocked()){stop();return;}
 // Clean view hides the dock/overlay without erasing the clock.
 const hide=!!cfg.clean||document.body.classList.contains('clean-view')||document.getElementById('cfg').classList.contains('on');
 if(dock.hidden!==hide){dock.hidden=hide;if(hide)pause();TutorialShell.flush();needDraw=true;syncLayerLegend();}
}
function mount(root){
 if(!Capabilities.offered(cfg,CAP))return;
 const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.id='adding-clock-toggle';input.checked=enabled;
 input.disabled=blocked()||!!(TutorialShell.activeDock()&&TutorialShell.activeDock()!==dock);
 label.append(input,' Adding machine clock');root.append(label);
 input.onchange=()=>{if(input.checked){if(!start())input.checked=false;}else stop();};
}
function draw(g,c,project){
 if(!visible()||!Capabilities.drawn(c,CAP))return;
 const p=2**depth,address=M.residue(BigInt(time),2,depth);
 const points=orbit.map(x=>project(x,0)[0]);
 const bounds=points[0];if(!bounds)return;
 const on=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&q.x>=q.x0-8&&q.x<=q.x0+q.w+8&&q.y>=q.y0-8&&q.y<=q.y0+q.h+8;
 g.save();g.beginPath();g.rect(bounds.x0,bounds.y0,bounds.w,bounds.h);g.clip();
 for(const selected of [false,true]){
  g.beginPath();
  const r=selected?2.8:1.5;
  points.forEach((pt,i)=>{if((i%p===address)!==selected||!on(pt))return;g.moveTo(pt.x+r,pt.y);g.arc(pt.x,pt.y,r,0,Math.PI*2);});
  g.fillStyle=selected?mint:'#b5c3d4';g.globalAlpha=selected?.9:.38;g.fill();
 }
 const current=points[time];if(on(current)){
  g.globalAlpha=1;g.beginPath();g.arc(current.x,current.y,8,0,Math.PI*2);g.strokeStyle='#101624';g.lineWidth=4;g.stroke();g.strokeStyle=orange;g.lineWidth=2;g.stroke();g.beginPath();g.arc(current.x,current.y,3.8,0,Math.PI*2);g.fillStyle=orange;g.fill();
 }
 g.restore();
}
$('close').onclick=stop;$('reset').onclick=()=>{pause();time=0;update();};
$('back').onclick=()=>step(-1);$('step').onclick=()=>step(1);$('jump').onclick=()=>step(2**depth);
$('depth').onchange=()=>{depth=+$('depth').value;update();};
$('play').onclick=()=>{if(timer!==null){pause();return;}if(!visible())return;$('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');timer=setInterval(()=>step(1),250);};
TutorialShell.register(ID,dock,stop);
window.AddingClockOverlay={mount,draw,sync,visible,enabled:()=>enabled,state:()=>({enabled,depth,time,address:M.residue(BigInt(time),2,depth),position:orbit[time]??null})};
})();

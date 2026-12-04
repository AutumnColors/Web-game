/* Manual tutorial on the live Universal Lab canvas. No new fractal renderer. */
(()=>{
'use strict';
const F=window.FractalLab,A=window.BasilicaRays,TAU=2*Math.PI;
const stages=[
 ['Return to the potential','Green contours are levels of the escape potential G. Look at the antennas. Their geometry changes as G decreases.', ['boundary','potential']],
 ['One external ray','The blue curve has a constant Böttcher angle. Slide its angle and follow it across the green contours. It meets equipotentials orthogonally.', ['boundary','potential','external']],
 ['Two paths, one destination','Angles 1/3 and 2/3 land at the same repelling fixed point α ≈ −0.618. Doubling swaps the angles.', ['boundary','potential','external','anchors']],
 ['Birth of the hierarchy','Increase the inverse generation. Each marked point is a preimage of α. Only numerically matched ray pairs are marked.', ['boundary','potential','external','anchors']],
 ['Investigate an antenna','A narrow bundle of neighboring angles probes the neck near α. Compare ray spacing, turning and the estimated magnitude of ∇G. These measurements need not identify every antenna.', ['boundary','potential','external','anchors']],
 ['Enter the Basilica','The centers 0 and −1 form a superattracting period-two cycle. The exterior potential is zero throughout the filled set.', ['boundary','centers']],
 ['Internal rays','Orange curves follow constant internal angle in the basin of 0 and the basin of −1. Increase the count to reveal their grids. The first return f² doubles the internal angle.', ['boundary','centers','internal','levels']],
 ['Two worlds meet','Two exterior rays and two interior rays approach the same attachment point. Endpoints are finite numerical approximations; the gold dot is exact.', ['boundary','external','internal','anchors','centers']],
 ['Reveal the skeleton','Pull back the two internal rays that approach α. The resulting finite network connects basin centers through shared boundary points. Turn the boundary off to isolate it.', ['boundary','skeleton','anchors','centers']],
 ['Change the description','The circular lamination connects pairs of exterior angles with the same landing point. Switch to the exterior Böttcher view to see constant-angle rays become straight; internal rays have no exterior coordinate.', ['boundary','potential','external','anchors','internal','skeleton','centers','lamination']]
];
const layers={boundary:'Julia set',potential:'Green potential',external:'External rays',internal:'Internal rays',anchors:'Attachment points',centers:'Attracting centers',levels:'Internal equipotentials',skeleton:'Skeleton',lamination:'Circular lamination'};
let active=false,index=0,flags={},angle=1/3,depth=2,count=4,selected=null,cache=new Map(),internalCache=new Map(),levelCache=null,edgeCache=new Map(),rays=[],groups=[],startedView=null;
const dock=document.createElement('section');dock.id='basilica-tutorial-dock';dock.hidden=true;dock.setAttribute('aria-label','Basilica ray tutorial');
dock.innerHTML='<details id="basilica-lesson" open><summary></summary><p></p></details><div class="basilica-actions"><button data-act="prev">← Back</button><button data-act="restore">Restore step</button><button data-act="next">Next →</button><button data-act="stop">Stop</button></div><details id="basilica-controls"><summary>Explore · layers and coordinates</summary><div class="basilica-layers"></div><label>External angle <output id="basilica-angle-out"></output><input id="basilica-angle" type="range" min="0" max="0.999" step="0.001"></label><label>Inverse generation <select id="basilica-depth"><option>0</option><option>1</option><option>2</option><option>3</option><option>4</option></select></label><label>Internal ray count <select id="basilica-count"><option>1</option><option>2</option><option>4</option><option>8</option><option>16</option></select></label><div class="basilica-actions"><button data-act="cart">Cartesian</button><button data-act="bottcher">Böttcher exterior</button></div><small id="basilica-measure" aria-live="polite"></small><canvas id="basilica-circle" width="300" height="190" hidden aria-label="Computed angular lamination"></canvas></details>';
document.body.append(dock);
const style=document.createElement('style');style.textContent='#basilica-tutorial-dock{position:fixed;bottom:0;left:0;right:0;z-index:2203;max-height:40dvh;overflow:auto;overscroll-behavior:contain;background:#101624;color:#fff;border-top:1px solid #ffffff35;padding:6px 10px calc(6px + env(safe-area-inset-bottom));font:13px system-ui;touch-action:pan-y}#basilica-tutorial-dock[hidden],body.clean-view #basilica-tutorial-dock,body:has(#cfg.on) #basilica-tutorial-dock{display:none!important}#basilica-tutorial-dock summary{cursor:pointer;font-weight:650;padding:4px 0}#basilica-tutorial-dock p{margin:4px 0 8px;line-height:1.35;color:#c8d4df}#basilica-tutorial-dock button,#basilica-tutorial-dock select{font:inherit;color:white;background:#223047;border:1px solid #506176;border-radius:7px;padding:7px;min-height:32px}#basilica-tutorial-dock button:disabled{opacity:.4}.basilica-actions{display:flex;gap:5px;justify-content:center}.basilica-actions button{flex:1;max-width:155px}#basilica-controls label{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:3px 0}#basilica-angle{flex:1;min-width:90px}.basilica-layers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 6px}#basilica-measure{display:block;color:#a8cfda;margin:5px 0;white-space:pre-wrap}#basilica-circle{display:block;width:min(100%,300px);height:auto;margin:auto}#basilica-circle[hidden]{display:none}body.basilica-tutorial:not(.clean-view):not(:has(#cfg.on)) #c{height:calc(100dvh - var(--basilica-dock-height,0px))}';
document.head.append(style);
const q=s=>dock.querySelector(s),lesson=q('#basilica-lesson'),controls=q('#basilica-controls'),layerBox=q('.basilica-layers'),circle=q('#basilica-circle'),measure=q('#basilica-measure');
for(const [id,label] of Object.entries(layers)){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.dataset.layer=id;l.append(c,document.createTextNode(label));layerBox.append(l);c.onchange=()=>{flags[id]=c.checked;if(id==='potential'||id==='boundary')applyBase();refresh();};}
function external(t){const key=t.toFixed(12);if(!cache.has(key)){if(cache.size>160)cache.clear();cache.set(key,A.external(t,bottcherInverse));}return cache.get(key);}
function inside(t){const key=t.toFixed(12);if(!internalCache.has(key)){const a=A.internal(t);internalCache.set(key,[a,A.other(a)]);}return internalCache.get(key);}
function edges(){if(!edgeCache.has(depth))edgeCache.set(depth,A.skeleton(depth));return edgeCache.get(depth);}
function levels(){if(!levelCache){levelCache=[];for(const r of [.25,.5,.75,.9]){const p=[],b=[];for(let i=0;i<=96;i++){const a=A.internal(i/96,28,r);p.push(a.points.at(-1));b.push(A.other(a).points.at(-1));}levelCache.push(p,b);}}return levelCache;}
function valid(){return F.cfg.fractal==='julia'&&F.cfg.juliaPower===2&&F.cfg.seed.re===-1&&F.cfg.seed.im===0;}
function applyBase(){if(!valid())return;const c=F.clone(F.cfg),mode=flags.potential?'potential':'binary';if(c.mode===mode&&c.contours===!!flags.potential)return;F.apply({...c,mode,contours:!!flags.potential,contourColor:'green'},{...F.view});}
function restore(resetCamera=true){
 const s=stages[index];flags=Object.fromEntries(Object.keys(layers).map(k=>[k,s[2].includes(k)]));
 angle=1/3;depth=index===3?2:index>=8?3:0;count=index===6?4:1;selected=null;
 const c=F.clone(F.cfg),v=resetCamera?(index===4?{cx:A.alpha,cy:0,w:.62,a:0}:{...startedView}):{...F.view};
 F.apply({...c,fractal:'julia',juliaPower:2,seed:{re:-1,im:0},mode:flags.potential?'potential':'binary',contours:!!flags.potential,contourColor:'green',iter:0,radius:16,stopMode:'outward',clean:false,...(resetCamera?{polar:false,logPolar:false,bottcher:false}:{} )},v);
 refresh();
}
function setStep(i){if(i<0||i>=stages.length)return;const old=index;index=i;if(i===9)controls.open=true;restore(i===4||old===4);}
function syncDock(){const h=active&&!dock.hidden?Math.ceil(dock.getBoundingClientRect().height):0;const root=document.documentElement;if(root.style.getPropertyValue('--basilica-dock-height')!==h+'px'){root.style.setProperty('--basilica-dock-height',h+'px');resize();}window.birthSyncViewerWorkspace?.();}
new ResizeObserver(syncDock).observe(dock);
function start(){if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return;}window.UniversalityTutorial?.stop();window.InfiniteTutorial?.stop();window.birthClearInitialCheckpoint?.();active=true;index=0;selected=null;startedView={cx:-.25,cy:0,w:3.6,a:0};document.body.classList.add('basilica-tutorial');document.getElementById('cfg').classList.remove('on');dock.hidden=false;lesson.open=true;controls.open=false;restore();syncDock();}
function stop(){active=false;dock.hidden=true;document.body.classList.remove('basilica-tutorial');syncDock();F.redraw();}
function coord(exterior){if(!valid())return;F.apply({...F.cfg,polar:exterior,logPolar:false,bottcher:exterior,bottcherGMin:1e-5,bottcherGMax:1.2},{...F.view,a:0});refresh();}
function refresh(){
 if(!active)return;
 const s=stages[index];lesson.querySelector('summary').textContent=(index+1)+' / '+stages.length+' · '+s[0];lesson.querySelector('p').textContent=s[1];
 q('[data-act=prev]').disabled=index===0;q('[data-act=next]').disabled=index===stages.length-1;
 for(const c of layerBox.querySelectorAll('input'))c.checked=!!flags[c.dataset.layer];
 q('#basilica-angle').value=angle;q('#basilica-angle-out').textContent=angle.toFixed(4);q('#basilica-depth').value=depth;q('#basilica-count').value=count;
 const family=A.angles(depth);
 let ts=index===1?[angle]:index===2||index===7?[1/3,2/3]:index===4?[-.006,-.003,0,.003,.006].map(t=>(angle+t+1)%1):family;
 if(index!==1&&index!==4&&!ts.some(t=>Math.abs(t-angle)<1e-10))ts=[...ts,angle];
 rays=flags.external?ts.map(external):[];
 groups=flags.anchors||flags.lamination?A.match(family.map(external),depth):[];
 circle.hidden=!flags.lamination;drawCircle();
 const main=flags.external?external(angle):{points:[],potentials:[]},i=Math.min(main.points.length-2,Math.round(main.points.length*.65)),p=main.points[i],u=main.points[i-1],v=main.points[i+1];
 let note=groups.length?'Matched landing pairs: '+groups.length+' / '+A.anchors(depth).length+'. ':'';
 if(index===4&&u&&p&&v){const neighbor=external((angle+.003)%1).points[i];const grad=Math.abs(main.potentials[i-1]-main.potentials[i+1])/A.dist(u,v),turn=Math.atan2(v[1]-p[1],v[0]-p[0])-Math.atan2(p[1]-u[1],p[0]-u[0]);note+='G ≈ '+main.potentials[i].toExponential(2)+' · |∇G| ≈ '+grad.toPrecision(3)+' · turn ≈ '+(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))*180/Math.PI).toFixed(2)+'°'+(neighbor?' · Δz ≈ '+A.dist(p,neighbor).toExponential(2):'');}
 if(selected){const g=groups.find(g=>g.rays.some(t=>Math.abs(t-selected.theta)<1e-10));note+=' Selected θ = '+selected.theta.toFixed(6)+' → '+((2*selected.theta)%1).toFixed(6)+(g?'; matched landing '+g.point.map(x=>x.toFixed(6)).join(', '):'; last sample '+selected.points.at(-1)?.map(x=>x.toFixed(6)).join(', '))+'.';}
 if(F.cfg.bottcher)note+=' Exterior chart: internal layers and landing points are outside this coordinate domain.';
 measure.textContent=note;F.redraw();syncDock();
}
function drawCircle(){if(circle.hidden)return;const c=circle.getContext('2d'),w=circle.width,h=circle.height,R=78,x=w/2,y=h/2;c.clearRect(0,0,w,h);c.strokeStyle='#718396';c.beginPath();c.arc(x,y,R,0,TAU);c.stroke();const pt=t=>[x+R*Math.cos(TAU*t),y-R*Math.sin(TAU*t)];for(const g of groups){c.strokeStyle='#60a5fa';c.beginPath();c.moveTo(...pt(g.rays[0]));c.lineTo(...pt(g.rays[1]));c.stroke();}c.fillStyle='#f5bc53';for(const t of [0,1/3,2/3]){c.beginPath();c.arc(...pt(t),3,0,TAU);c.fill();}}
q('#basilica-angle').oninput=e=>{angle=Number(e.target.value);selected=null;refresh();};q('#basilica-depth').onchange=e=>{depth=Number(e.target.value);refresh();};q('#basilica-count').onchange=e=>{count=Number(e.target.value);refresh();};
for(const b of dock.querySelectorAll('[data-act]'))b.onclick=()=>({prev:()=>setStep(index-1),next:()=>setStep(index+1),restore:()=>restore(),stop,cart:()=>coord(false),bottcher:()=>coord(true)}[b.dataset.act]());
function path(c,points,color,width=1.5){c.strokeStyle=color;c.lineWidth=width*DPR;c.beginPath();let old=null;for(const p of points){if(!p.every(Number.isFinite)){old=null;continue;}if(!old||Math.abs(p[0]-old[0])>Wd*.8)c.moveTo(...p);else c.lineTo(...p);old=p;}c.stroke();}
function rayScreen(r){if(!F.cfg.bottcher)return r.points.map(p=>F.toScreen(...p));return r.potentials.map(g=>[Wd*(wrap(TAU*r.theta-F.view.a)/TAU+.5),Hd*Math.log(F.cfg.bottcherGMax/g)/Math.log(F.cfg.bottcherGMax/F.cfg.bottcherGMin)]);}
function dot(c,p,color){const xy=F.toScreen(...p);if(!xy.every(Number.isFinite))return;c.fillStyle=color;c.beginPath();c.arc(...xy,3*DPR,0,TAU);c.fill();}
function draw(c){
 if(!active||!valid()||cmp())return;
 c.save();c.setTransform(1,0,0,1,0,0);
 if(!flags.boundary&&!flags.potential){c.fillStyle='#060b10';c.fillRect(0,0,Wd,Hd);}
 for(const r of rays)path(c,rayScreen(r),r===selected?'#fff':'#60a5fa',r===selected?2.5:1.4);
 if(!F.cfg.bottcher){
  if(flags.levels)for(const p of levels())path(c,p.map(z=>F.toScreen(...z)),'#2dd4bf',.8);
  if(flags.internal)for(let i=0;i<count;i++)for(const r of inside(i/count))path(c,r.points.map(z=>F.toScreen(...z)),'#fb923c');
  if(flags.skeleton)for(const p of edges())path(c,p.map(z=>F.toScreen(...z)),'#f472b6',1.8);
  if(flags.anchors)for(const g of groups)dot(c,g.point,'#f5bc53');
  if(flags.centers){dot(c,[0,0],'#c084fc');dot(c,[-1,0],'#c084fc');}
 }
 c.restore();
}
let down=null;F.canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});F.canvas.addEventListener('pointerup',e=>{if(!active||!valid()||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=F.canvas.getBoundingClientRect(),p=[(e.clientX-r.left)*DPR,(e.clientY-r.top)*DPR];let best=10*DPR,pick=null;for(const ray of rays)for(const z of rayScreen(ray)){const d=A.dist(z,p);if(d<best){best=d;pick=ray;}}if(pick){selected=pick;controls.open=true;refresh();}});
F.onConfig.push(()=>{if(active&&!valid())stop();else if(active)F.redraw();});
window.BasilicaTutorial={start,stop,draw,active:()=>active,dock};
document.getElementById('basilica-ray-entry')?.addEventListener('click',start);
})();
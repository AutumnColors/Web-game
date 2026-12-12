/* Expedition II: teaching controller for the live Universal Lab canvas. */
(()=>{
'use strict';
const F=window.FractalLab,A=window.InfiniteGeometry,TAU=2*Math.PI;
const colors=['','#60a5fa','#ff9d52','#4ade80','#e879f9','#facc15'];
const lessons=[
 {title:'The living Basilica',why:'The critical orbit 0 → −1 → 0 has period two. The two orange internal grids belong to the attracting cycle; the blue pair approaches a repelling attachment point.',try:'Hide the external rays, then restore them. Compare the inside and outside.',n:1,layers:['potential','external','internal','centers','anchors']},
 {title:'The first doubling',why:'At period four the old repelling attachment survives and a new characteristic pair appears. The attracting cycle has twice as many centers. Internal Böttcher coordinates used here require a superattracting center.',try:'Switch between periods 2 and 4; optionally move the parameter between them. Watch the old blue and new orange pairs.',n:2,layers:['potential','external','internal','centers','anchors']},
 {title:'The genealogy',why:'Each doubling adds a characteristic pair and doubles the number of attracting centers. Older ray angles remain meaningful, but their geometric paths move with c.',try:'Choose 8, 16 and 32. Compare the colors and the actual critical orbit points.',n:3,layers:['external','internal','centers','anchors']},
 {title:'The binary language',why:'Start with 0; append the bitwise complement at every doubling. Repeat the resulting word forever to obtain one characteristic angle, and complement it for the other. The circle displays these finite angular pairings, not physical distances.',try:'Change generation and read the binary words. Toggle the physical rays to compare the two descriptions.',n:4,layers:['external','anchors','circle']},
 {title:'The end of the attracting cycle',why:'At the exact Feigenbaum parameter there is no finite attracting cycle of this cascade. A finite decimal is only an approximation. Internal attracting-center rays are therefore not displayed at this checkpoint; external rays still have a meaning.',try:'Switch from period 32 to accumulation. Notice that the external angular hierarchy persists.',n:0,layers:['potential','external','anchors','internal','centers']},
 {title:'Universes within the universe',why:'Near 0 the dynamics returns after 2ⁿ steps. The signed displacement sₙ=f^(2ⁿ)(0) gives a natural spatial unit. These scales locate the nested renormalization neighborhoods; the displayed real intervals are scale guides, not certified little Julia boundaries.',try:'Increase the return level one step at a time. Toggle the return graph to distinguish zoom from iterating the map.',n:0,layers:['external','anchors','scales']},
 {title:'Meet the antennas again',why:'The potential and sensitivity are different observables of the same map. Ray angles are assigned independently of the pixel geometry. No correspondence between a ridge and a ray is assumed.',try:'Switch between potential, sensitivity and binary layers; choose Cartesian or log-polar. Look for agreement and disagreement.',n:0,layers:['potential','external','anchors','scales']},
 {title:'The repeating object',why:'For each return level compute gₙ(x)=f^(2ⁿ)(sₙx)/sₙ, with gₙ(0)=1. Overlay the successive maps and measure their RMS difference on [−1,1]. This is a comparison of functions, not fitted pictures.',try:'Increase the level, switch normalized/raw, and return to the physical map. Smaller residuals are numerical evidence of convergence, not a proof.',n:0,layers:['graph']}
];
const names={external:'External ray families',internal:'Internal rays',centers:'Critical cycle centers',anchors:'Repelling attachment checks',potential:'Green potential',scales:'Critical return scales',circle:'Angular pairings',graph:'Return-map graph'};
let active=false,stage=0,n=1,level=2,c=A.centers[1],mode='potential',flags={},rays=[],checks=[],inside=[],returns=[],orbit=[],normalized=true,updating=false,cache=new Map(),selected=1;
let routeState=A.routeSample(0),mapImage=null,mapCamera=null,mapKey='',mapJob=0;
const MW=320,MH=180;
const dock=document.createElement('section');dock.id='infinite-tutorial-dock';dock.hidden=true;dock.setAttribute('aria-label','Birth of Infinite Geometry tutorial');
dock.innerHTML='<details id="infinite-lesson" open><summary></summary><p data-why></p><p data-try></p><div id="inf-route-tools" hidden><label>Journey checkpoint <select id="inf-route"></select></label><label id="inf-route-between">Between checkpoints <input type="range" min="0" max="99" step="1" value="0" id="inf-route-slide"></label><small id="inf-route-read" role="status"></small></div></details><div class="inf-actions"><button data-action="prev">← Back</button><button data-action="restore">Restore step</button><button data-action="next">Next →</button><button data-action="stop">Stop</button></div><details id="infinite-controls"><summary>Explore · layers and measurements</summary><div class="inf-layers"></div><label>Parameter checkpoint <select id="inf-period"><option value="1">Period 2</option><option value="2">Period 4</option><option value="3">Period 8</option><option value="4">Period 16</option><option value="5">Period 32</option><option value="0">Accumulation estimate</option></select></label><label id="inf-transition">Between period 2 and 4 <input type="range" min="0" max="100" step="1" value="100" id="inf-slide"></label><label>Return level <select id="inf-level"></select></label><label>Ray family to inspect <select id="inf-family"></select></label><label>Background <select id="inf-mode"><option value="potential">Green potential</option><option value="sens">Orbit sensitivity</option><option value="binary">Escape / no escape</option></select></label><div class="inf-actions"><button data-action="cart">Cartesian</button><button data-action="log">Log-polar</button><button data-action="bottcher">Böttcher</button><button data-action="zoom">Fit scale</button></div><label><input type="checkbox" id="inf-normalized" checked> Normalize return graphs</label><small id="inf-read" aria-live="polite"></small><canvas id="inf-circle" width="300" height="190" hidden aria-label="Characteristic angle pairings"></canvas></details>';
document.body.append(dock);
const style=document.createElement('style');style.textContent='.inf-layers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 6px}#inf-read{display:block;color:#a8cfda;white-space:pre-wrap;margin:5px 0}#inf-circle{display:block;width:min(100%,300px);height:auto;margin:auto}#inf-slide,#inf-route-slide{flex:1;min-width:70px}#inf-route{max-width:100%}#inf-route-read{display:block;color:#f5d28b;font-weight:600;margin:5px 0}#universality-tutorial-dock input[type=number]{width:106px}';document.head.append(style);
const q=s=>dock.querySelector(s),lesson=q('#infinite-lesson'),controls=q('#infinite-controls'),circle=q('#inf-circle'),read=q('#inf-read');
for(const [key,label] of Object.entries(names)){const l=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.dataset.layer=key;l.append(input,document.createTextNode(label));q('.inf-layers').append(l);input.onchange=()=>{flags[key]=input.checked;if(key==='potential'){mode=input.checked?'potential':'binary';apply(false);}refresh();};}
for(let k=0;k<=7;k++)q('#inf-level').add(new Option('n='+k+' · '+2**k+' iterations',k));
for(let k=1;k<=5;k++)q('#inf-family').add(new Option('Period '+2**k,k));
A.route.forEach((r,i)=>q('#inf-route').add(new Option((i+1)+' · '+r.title,i)));
const maxFamily=()=>stage===-1?(routeState.kind==='limit'?5:Math.max(0,Math.min(5,Math.log2(routeState.p)+(routeState.kind==='flip'?1:0)))):n===0?5:n<0?c< -1.25?2:1:n;
const centerPeriod=()=>stage===-1?(routeState.kind==='center'?routeState.p:0):n>0?2**n:0;
const verifiedCenter=()=>!!centerPeriod()&&Math.abs(A.iterate(c,centerPeriod(),0))<1e-10;
const valid=()=>F.cfg.fractal==='julia'&&F.cfg.juliaPower===2&&F.cfg.seed.re===c&&F.cfg.seed.im===0;
function syncDock(){window.TutorialShell.sync();}
function camera(){if(stage>=5&&stage<=6){const r=A.returnData(c,level);return {cx:0,cy:0,w:Math.max(.002,5*Math.abs(r?.s??.5)),a:0};}return {cx:-.35,cy:0,w:3.7,a:0};}
function apply(reset=false,coord=null){
 updating=true;
 try{let next={...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:c,im:0},mode,contours:mode==='potential',contourColor:'green',palette:'gray',iter:0,radius:16,stopMode:'outward',clean:false};
 const cam=reset?camera():{...F.view};
 if(reset||coord==='cart')Object.assign(next,{polar:false,logPolar:false,bottcher:false});
 if(coord==='log'){Object.assign(next,{polar:true,logPolar:true,bottcher:false,logDomain:'full',logAngleSpan:TAU,logOuter:Math.log(Math.max(.002,cam.w/2)),logSpan:Math.log(1e4)});Object.assign(cam,{cx:0,cy:0,a:0});}
 if(coord==='bottcher')Object.assign(next,{polar:true,logPolar:false,bottcher:true,bottcherGMin:1e-5,bottcherGMax:1.2});
 F.apply(next,cam);
 }finally{updating=false;}
}
function setRoute(index,t=0,resetCamera=false){
 const r=A.routeSample(index,t);if(!r)return;
 routeState=r;c=r.c;n=r.kind==='limit'?0:r.kind==='center'&&r.p>1?Math.log2(r.p):-1;
 selected=Math.max(1,maxFamily());apply(resetCamera);refresh();
}
function restore(resetCamera=true){if(stage===-1){level=1;flags=Object.fromEntries(Object.keys(names).map(k=>[k,k==='potential']));mode='potential';normalized=true;setRoute(0,0,resetCamera);return;}const s=lessons[stage];n=s.n;c=n?A.centers[n]:A.accumulation;level=stage===5?2:stage===6?3:stage===7?5:1;selected=maxFamily();flags=Object.fromEntries(Object.keys(names).map(k=>[k,s.layers.includes(k)]));mode=flags.potential?'potential':'binary';normalized=true;apply(resetCamera);refresh();}
function setStage(i){if(i< -1||i>=lessons.length)return;const old=stage;stage=i;if(i===3||i>=5)controls.open=true;restore(i===-1||i===0||i===5||old===5||old===6&&i<5);}
function start(){if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return;}window.TutorialShell.activate('infinite');window.birthClearInitialCheckpoint?.();active=true;stage=-1;document.body.classList.add('infinite-tutorial');document.getElementById('cfg').classList.remove('on');dock.hidden=false;lesson.open=true;controls.open=false;restore();syncDock();}
function stop(){active=false;if(mapJob)cancel(mapJob);mapJob=0;if(!mapImage)mapKey='';dock.hidden=true;document.body.classList.remove('infinite-tutorial');window.TutorialShell.deactivate('infinite');syncDock();F.redraw();}
function getRay(t){const key=c+':'+t.toPrecision(16);if(!cache.has(key)){if(cache.size>=180)cache.clear();cache.set(key,A.ray(c,t,bottcherInverse,1e-14));}return cache.get(key);}
function compute(){
 rays=[];checks=[];inside=[];returns=[];orbit=[];
 if(flags.external||flags.anchors){
  for(let k=1;k<=maxFamily();k++){
   const pair=A.pair(k),rr=pair.angles.map(getRay),check=A.attachment(c,k,rr);checks.push({k,check});
   if(flags.external)rays.push(...rr.map(r=>({...r,k})));
   // Directly calculate the forward-image angles at the orbit point nearest the critical point.
   if(check?.root&&stage>=5){let x=check.root.x,best=Math.abs(x),jBest=0;for(let j=1;j<check.p;j++){x=x*x+c;if(Math.abs(x)<best){best=Math.abs(x);jBest=j;}}
    if(jBest&&flags.external){const ts=pair.angles.map(t=>(t*2**jBest)%1);rays.push(...ts.map(t=>({...getRay(t),k,central:true})));}}
  }
 }
 if(verifiedCenter()&&(flags.centers||flags.internal)){orbit=A.orbit(c,centerPeriod()).slice(0,-1);if(flags.internal){for(const t of [0,.25,.5,.75]){const r=A.internalCycle(c,centerPeriod(),t);inside.push(r);}}}
 if(flags.scales||flags.graph){for(let k=0;k<=Math.min(7,level);k++){const r=A.returnData(c,k);if(r)returns.push(r);}}
}
function refresh(){
 if(!active)return;compute();jump(stage+1);requestMap();
 const routeMode=stage===-1;
 const s=routeMode?{title:'Cusp to Feigenbaum',why:'Follow each attracting cycle from birth (+1) through its superattracting center (0) to its flip (−1). At a flip the doubled cycle begins with multiplier +1.',try:'Advance checkpoint by checkpoint or slide between them. The final step represents the remaining infinite cascade.'}:lessons[stage];const experiments=[['Toggle internal rays',()=>{flags.internal=!flags.internal;refresh();}],['Switch period 2 ↔ 4',()=>{n=n===2?1:2;c=A.centers[n];selected=maxFamily();apply(false);refresh();}],['Double the period',()=>{n=n>=5?3:Math.max(1,n+1);c=A.centers[n];selected=maxFamily();apply(false);refresh();}],['Select next angular pair',()=>{selected=selected>=maxFamily()?1:selected+1;refresh();}],['Compare period 32 ↔ accumulation',()=>{n=n===0?5:0;c=n?A.centers[n]:A.accumulation;selected=maxFamily();apply(false);refresh();}],['Advance one return scale',()=>{level=(level+1)%8;apply(true);refresh();}],['Switch potential / sensitivity',()=>{mode=mode==='potential'?'sens':'potential';flags.potential=mode==='potential';apply(false);refresh();}],['Toggle normalized / raw',()=>{normalized=!normalized;refresh();}]];if(routeMode)tryAction('',null);else tryAction(experiments[stage][0],experiments[stage][1]);lesson.querySelector('summary').textContent=(stage+2)+' / 9 · '+s.title;lesson.querySelector('[data-why]').textContent=s.why;lesson.querySelector('[data-try]').textContent='Try it: '+s.try;
 q('#inf-route-tools').hidden=!routeMode;
 q('[data-action=prev]').disabled=routeMode&&routeState.index===0&&routeState.t===0;
 q('[data-action=next]').disabled=stage===7;
 q('[data-action=next]').textContent=routeMode?(routeState.kind==='limit'?'Explore measurements →':'Next checkpoint →'):'Next →';
 if(routeMode){
  q('#inf-route').value=routeState.index;q('#inf-route-slide').value=Math.round(routeState.t*100);
  q('#inf-route-between').hidden=routeState.index>=A.route.length-2;
  q('#inf-route-read').textContent=routeText(routeState);
 }
 for(const el of dock.querySelectorAll('[data-layer]')){el.disabled=['internal','centers'].includes(el.dataset.layer)&&!verifiedCenter();el.checked=!!flags[el.dataset.layer]&&!el.disabled;}
 q('#inf-period').value=n<0?'':String(n);q('#inf-level').value=level;q('#inf-mode').value=mode;for(const o of q('#inf-family').options)o.disabled=Number(o.value)>maxFamily();q('#inf-family').value=maxFamily()?Math.min(selected,maxFamily()):'';q('#inf-normalized').checked=normalized;
 q('#inf-transition').hidden=stage!==1;q('#inf-slide').value=Math.max(0,Math.min(100,100*(c-A.centers[1])/(A.centers[2]-A.centers[1])));
 circle.hidden=!flags.circle;drawCircle();
 const lines=[routeMode?routeText(routeState):'c = '+c.toPrecision(16)+(n===0?' · finite estimate':verifiedCenter()?' · period '+2**n:' · intermediate parameter')];
 if(maxFamily()){const p=A.pair(Math.min(selected,maxFamily()));lines.push('Period '+p.p+': '+p.numerators.join(' / '+p.den+' , ')+' / '+p.den+' · '+p.words.map(w=>'0.('+w+')₂').join(' , '));}
 for(const {k,check} of checks){if(!check)continue;lines.push('P'+2**k+' pair: gap '+check.gap.toExponential(2)+(check.matched?' · near repelling root':' · landing unresolved'));}
 if(inside.length)lines.push('Internal continuation: '+inside.filter(r=>r.complete).length+'/'+inside.length+' angular families complete to r=.995; finite ray segments.');
 if((flags.scales||flags.graph)&&!returns.some(r=>r.n===level))lines.push('Requested return level is undefined or unresolved: its signed displacement is zero at a superattracting center. Select accumulation or a lower level.');
 if(returns.length){const r=returns.at(-1);lines.push('s'+r.n+' = '+r.s.toExponential(5)+' · s(n+1)/s(n) = '+r.ratio.toPrecision(5));if(returns.length>1)lines.push('Normalized RMS vs preceding available level: '+A.mismatch(r,returns.at(-2)).toExponential(4));}
 if(F.cfg.bottcher)lines.push('Exterior coordinates: internal points have no location here.');
 read.textContent=lines.join('\n');F.redraw();syncDock();
}
function drawCircle(){if(circle.hidden)return;const g=circle.getContext('2d'),w=circle.width,h=circle.height,R=76,x=w/2,y=h/2,pt=t=>[x+R*Math.cos(TAU*t),y-R*Math.sin(TAU*t)];g.clearRect(0,0,w,h);g.strokeStyle='#91a1ac';g.beginPath();g.arc(x,y,R,0,TAU);g.stroke();for(let k=1;k<=maxFamily();k++){const p=A.pair(k);g.strokeStyle=colors[k];g.lineWidth=k===selected?3:1.5;g.beginPath();g.moveTo(...pt(p.angles[0]));g.lineTo(...pt(p.angles[1]));g.stroke();for(const t of p.angles){g.fillStyle=colors[k];g.beginPath();g.arc(...pt(t),3,0,TAU);g.fill();}}}
q('#inf-route').onchange=e=>setRoute(Number(e.target.value));
q('#inf-route-slide').oninput=e=>setRoute(routeState.index,Number(e.target.value)/100);
function stepNext(){if(stage===-1&&routeState.index<A.route.length-1)setRoute(routeState.index+1);else setStage(stage+1);}
function stepPrev(){if(stage===-1){if(routeState.t>0)setRoute(routeState.index);else if(routeState.index>0)setRoute(routeState.index-1);}else if(stage===0){stage=-1;flags=Object.fromEntries(Object.keys(names).map(k=>[k,k==='potential']));mode='potential';setRoute(A.route.length-1,0,true);}else setStage(stage-1);}
q('#inf-period').onchange=e=>{if(stage===-1){const k=Number(e.target.value);setRoute(k?2*k+1:A.route.length-1);return;}n=Number(e.target.value);c=n?A.centers[n]:A.accumulation;selected=maxFamily();apply(false);refresh();};
q('#inf-slide').onchange=e=>{const t=Number(e.target.value)/100;n=t===0?1:t===1?2:-1;c=n>0?A.centers[n]:A.centers[1]+t*(A.centers[2]-A.centers[1]);selected=maxFamily();apply(false);refresh();};
q('#inf-level').onchange=e=>{level=Number(e.target.value);if(stage===5||stage===6)apply(true);refresh();};
q('#inf-family').onchange=e=>{selected=Number(e.target.value);refresh();};
q('#inf-mode').onchange=e=>{mode=e.target.value;flags.potential=mode==='potential';apply(false);refresh();};
q('#inf-normalized').onchange=e=>{normalized=e.target.checked;refresh();};
for(const b of dock.querySelectorAll('[data-action]'))b.onclick=()=>({prev:stepPrev,next:stepNext,restore,stop,cart:()=>{apply(false,'cart');refresh();},log:()=>{apply(false,'log');refresh();},bottcher:()=>{apply(false,'bottcher');refresh();},zoom:()=>{apply(true);refresh();}}[b.dataset.action]());
function path(g,pts,col,width=1.5){g.strokeStyle=col;g.lineWidth=width*DPR;g.beginPath();let old=null;for(const p of pts){if(!p.every(Number.isFinite)){old=null;continue;}if(!old||Math.abs(old[0]-p[0])>Wd*.8)g.moveTo(...p);else g.lineTo(...p);old=p;}g.stroke();}
function dot(g,p,col){if(!p.every(Number.isFinite))return;g.fillStyle=col;g.beginPath();g.arc(...p,3*DPR,0,TAU);g.fill();}
function rayScreen(r){return F.cfg.bottcher?r.potentials.map(v=>[Wd*(wrap(TAU*r.theta-F.view.a)/TAU+.5),Hd*Math.log(F.cfg.bottcherGMax/v)/Math.log(F.cfg.bottcherGMax/F.cfg.bottcherGMin)]):r.points.map(p=>F.toScreen(...p));}
function graph(g){g.fillStyle='#0b1118';g.fillRect(0,0,Wd,Hd);if(!returns.length)return;const pad=34*DPR,w=Wd-2*pad,h=Hd-2*pad;if(w<=0||h<=0)return;
 const series=returns.map(r=>({r,pts:normalized?r.points:r.points.map(([x,y])=>[x*r.s,y*r.s])}));let xmax=0,ymax=0;for(const s of series)for(const [x,y] of s.pts){xmax=Math.max(xmax,Math.abs(x));ymax=Math.max(ymax,Math.abs(y));}xmax=Math.max(xmax,1e-12);ymax=Math.max(ymax,1e-12);const xy=([x,y])=>[Wd/2+x*w/(2*xmax),Hd/2-y*h/(2*ymax)];
 path(g,[xy([-xmax,0]),xy([xmax,0])],'#82909d',.8);path(g,[xy([0,-ymax]),xy([0,ymax])],'#82909d',.8);
 for(const {r,pts} of series)path(g,pts.map(xy),colors[1+r.n%5],r===returns.at(-1)?2:1);
 g.font=12*DPR+'px system-ui';g.fillStyle='#dbe8f1';g.fillText(normalized?'Normalized returns · gₙ(0)=1':'Raw returns · physical coordinates',pad,18*DPR);g.fillText('x: ±'+xmax.toPrecision(3)+' · y: ±'+ymax.toPrecision(3),pad,Hd-10*DPR);
}
function routeText(r){
 if(r.kind==='limit')return 'c = '+r.c.toPrecision(14)+' · Feigenbaum estimate · no finite attracting period or multiplier';
 const lambda=r.multiplier===null?'unresolved':r.multiplier===0?'0':(r.multiplier>0?'+':'')+r.multiplier.toPrecision(6);
 return 'c = '+r.c.toPrecision(14)+' · P = '+r.p+' · λ = '+lambda+(r.kind==='flip'?' → P = '+r.child+' · λ(new) = +1':'');
}
function mapView(){
 const p=stage===-1?(routeState.p||32):n>0?2**n:n===0?32:c>=-.75?1:c>=-1.25?2:4;
 const k=Math.min(5,Math.max(0,Math.log2(p)));
 if(!k)return {cx:-.65,cy:0,w:3.3,a:0};
 const birth=A.route[2*k].c,flip=A.route[2*k+2].c;
 return {cx:(birth+flip)/2,cy:0,w:Math.max(.0015,3.3*(birth-flip)),a:0};
}
function requestMap(){
 const v=mapView(),key=[v.cx,v.w].join(':');if(key===mapKey)return;
 if(mapJob)cancel(mapJob);mapKey=key;mapCamera=v;mapImage=null;
 const mandel={...F.clone(F.cfg),fractal:'mandelbrot',mode:'escape',radius:2,stopMode:'outward',polar:false,bottcher:false,logPolar:false,returnMap:null};
 mapJob=render('infinite-map',v,MW,MH,v.w<.02?1200:420,engineOf(mandel),false,L=>{
  if(key!==mapKey)return;mapJob=0;mapImage=paint(L,'binary');F.redraw();
 });
}
function drawMap(g){
 if(!mapCamera||Wd<100||Hd<100)return;
 g.save();g.scale(DPR,DPR);const w=Wd/DPR,h=Hd/DPR,boxW=Math.min(250,w*.48),pad=5,mapW=boxW-2*pad,mapH=mapW*MH/MW;
 if(h<mapH+45){g.restore();return;}
 const x=w-boxW-8,y=8,mx=x+pad,my=y+22;
 g.fillStyle='#101624ef';g.fillRect(x,y,boxW,mapH+44);g.strokeStyle='#90a4b8';g.strokeRect(x+.5,y+.5,boxW-1,mapH+43);
 g.font='11px system-ui';g.fillStyle='#e4edf5';g.fillText(stage===-1&&routeState.p?'Mandelbrot · P'+routeState.p+' · λ '+(routeState.multiplier===null?'?':routeState.multiplier.toFixed(4)):'Mandelbrot · linked c',mx,y+14,mapW);
 if(mapImage)g.drawImage(mapImage,mx,my,mapW,mapH);else{g.fillStyle='#172334';g.fillRect(mx,my,mapW,mapH);g.fillStyle='#fff';g.fillText('Computing…',mx+5,my+15);}
 const px=cr=>mx+mapW*(.5+(cr-mapCamera.cx)/mapCamera.w);
 g.save();g.beginPath();g.rect(mx,my,mapW,mapH);g.clip();
 for(const r of A.route){const xx=px(r.c);g.fillStyle=r.kind==='center'?'#69b4ff':r.kind==='limit'?'#ff79d1':'#eaa74c';g.beginPath();g.arc(xx,my+mapH/2,2,0,TAU);g.fill();}
 g.strokeStyle='#eaa74c';g.lineWidth=2;g.beginPath();g.arc(px(c),my+mapH/2,5,0,TAU);g.stroke();g.restore();
 g.fillStyle='#f5d28b';g.font='10px monospace';g.fillText('c '+c.toFixed(9),mx,my+mapH+14,mapW);g.restore();
}
function draw(g){if(!active||!valid()||cmp())return;g.save();g.setTransform(1,0,0,1,0,0);
 if(flags.graph){graph(g);g.restore();return;}
 for(const r of rays)path(g,rayScreen(r),colors[r.k],r.k===selected?2:1.1);
 if(!F.cfg.bottcher){
  if(flags.internal)for(const a of inside)for(const p of a.rays)path(g,p.map(z=>F.toScreen(...z)),'#f6a86c',1.25);
  if(flags.centers)for(const x of orbit)dot(g,F.toScreen(x,0),'#c084fc');
  if(flags.anchors)for(const {k,check} of checks)if(check?.matched)dot(g,F.toScreen(check.root.x,0),colors[k]);
  if(flags.scales)for(const r of returns){const s=Math.abs(r.s),a=F.toScreen(-s,0),b=F.toScreen(s,0);if(!F.cfg.polar){path(g,[a,b],colors[1+r.n%5],1.25);dot(g,F.toScreen(r.s,0),colors[1+r.n%5]);}else dot(g,F.toScreen(r.s,0),colors[1+r.n%5]);}
 }
 g.restore();drawMap(g);}
F.onConfig.push(()=>{if(!active||updating)return;if(!valid())stop();else F.redraw();});
window.InfiniteTutorial={start,stop,draw,dock,active:()=>active,graphActive:()=>active&&!!flags.graph&&valid()&&!cmp(),status:()=>({stage:stage+1,n,c,level,route:stage===-1?{...routeState}:null,mapReady:!!mapImage,mapParameter:c,flags:{...flags},checks:checks.map(x=>({k:x.k,...x.check})),internalFamilies:inside.length,returnCount:returns.length})};
window.TutorialShell.register('infinite',dock,stop);
const jump=window.TutorialShell.navigation(dock,['Cusp to Feigenbaum',...lessons.map(s=>s.title)],i=>setStage(i-1));
const tryAction=window.TutorialShell.experiment(lesson);
document.getElementById('infinite-geometry-entry')?.addEventListener('click',start);
})();
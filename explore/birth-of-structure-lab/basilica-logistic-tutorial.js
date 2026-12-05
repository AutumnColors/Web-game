/* Course on the existing live Universal Lab canvas and TutorialShell. */
(()=>{
'use strict';
const F=window.FractalLab,M=window.BasilicaLogisticMath,C=window.CourseItinerary.logistic;
const phi=M.phi,r0=2*phi;
const lessons={
 basilica:['The complete Basilica','Start in the complex dynamical plane: z → z² − 1. The critical orbit is 0 → −1 → 0.'],
 conjugation:['Conjugate trajectories','Reflect a starting point across the real axis. The two trajectories remain conjugates after every iteration.'],
 restriction:['Remove the imaginary direction','Reduce the imaginary part of the initial conditions. Only at ε = 0 do we have the exact invariant real restriction, u → u² − 1.'],
 'fixed-points':['Discover φ','Solve u² − 1 = u. The roots are φ and 1 − φ; the bounded real interval is [−φ, φ]. Both fixed points repel.'],
 coordinates:['Normalize the interval','x = (φ − u)/(2φ). The same orbit now lives in [0,1], with reversed orientation. The critical point becomes x = 1/2.'],
 instance:['The hidden logistic map','Substitution gives x′ = 2φ x(1−x), r = 1+√5. Compare both coordinates of the same orbit. This is the shared checkpoint.'],
 'parameter-plane':['From Julia to Mandelbrot','Release c. Each point of the parameter plane selects a different quadratic dynamical system. The real axis is our parameter path; the Basilica is c = −1.'],
 'fixed-family':['The moving fixed points','u± = (1 ± √(1−4c))/2. The upper branch gives r = 2u+; r is also the multiplier at that fixed point.'],
 branches:['Two branches of the bridge','c = r(2−r)/4. The upper branch covers 1 ≤ r ≤ 4, the lower covers 0 < r < 1 for 0 < c < 1/4. r = 0 is a singular limit, not a conjugacy.'],
 sweep:['Build the bifurcation diagram','Sweep r, compute c, iterate u → u² + c from a matched generic starting point, then transform each sampled iterate to x. No independently plotted logistic orbit.'],
 universe:['The logistic family recovered','The full 0 ≤ r ≤ 4 diagram includes fixed points, doubling, accumulation and periodic windows. Finite samples approximate long-term behavior.']
};
let route=[],position=0,active=false,epsilon=1,iteration=0,r=r0,coverage=0,playing=false,timer=0,captureTimer=0,recording=false,action=0,updating=false;
const dock=document.createElement('section');dock.id='basilica-logistic-dock';dock.hidden=true;dock.setAttribute('aria-label','Basilica logistic course');
dock.innerHTML='<details open><summary></summary><p></p><output></output></details><div class="tutorial-actions"><button data-act="back">← Back</button><button data-act="reset">Reset step</button><button data-act="next">Next →</button><button data-act="stop">Stop</button></div><details open><summary>Explore and play</summary><div class="tutorial-actions"><button data-act="play">Play</button><button data-act="record">Record</button><button data-act="restart">Restart</button></div><label data-control="epsilon">Imaginary amplitude ε <input type="range" min="0" max="1" step=".01" value="1"><output></output></label><label data-control="c">Quadratic parameter c <input type="range" min="-2" max=".25" step=".0001"><output></output></label><label data-control="r">Logistic parameter r <input type="range" min="0" max="4" step=".0001"><output></output></label><label data-control="coverage">Build diagram <input type="range" min="0" max="1" step=".01"><output></output></label><button data-act="iterate">Iterate orbit</button></details>';
document.body.append(dock);
const q=s=>dock.querySelector(s),btn=k=>q('[data-act='+k+']'),control=k=>q('[data-control='+k+']'),input=k=>control(k).querySelector('input');
const title=q('details summary'),description=q('details p'),readout=q('details output');
const jump=document.createElement('select');jump.className='tutorial-jump';jump.setAttribute('aria-label','Course checkpoint');q('details:nth-of-type(2)').append(jump);
const id=()=>route[position]?.id;
const graph=()=>['coordinates','instance','fixed-family','branches','sweep','universe'].includes(id());
const paramPlane=()=>id()==='parameter-plane';
function setBase(force=false){
 const c=paramPlane()?0:-1;
 // Only the complex-plane lessons require Cartesian coordinates; keep the current
 // camera during steps on the same plane. Graphs are independent of the camera.
 const plane=paramPlane()?'mandelbrot':'julia',cfg=F.cfg;
 const changed=cfg.fractal!==plane||cfg.juliaPower!==2||cfg.seed.re!==c||cfg.seed.im!==0;
 if(!force&&!changed&&!cfg.polar&&!cfg.bottcher&&cfg.mode==='binary')return;
 updating=true;
 try{F.apply({...F.clone(cfg),fractal:plane,juliaPower:2,seed:{re:c,im:0},mode:'binary',iter:0,radius:16,stopMode:'outward',polar:false,logPolar:false,bottcher:false,contours:false,clean:false},(force||changed)?{cx:paramPlane()?-.7:-.2,cy:0,w:paramPlane()?3.3:3.8,a:0}:{...F.view});}finally{updating=false;}
}
function restore(force=false){epsilon=1;iteration=0;r=r0;coverage=id()==='universe'?1:0;setBase(force);refresh();}
function refresh(){
 if(!active)return;
 if(recording&&!window.birthRecordingActive?.())recording=false;
 const s=route[position],part=C.parts[s.part],lesson=lessons[s.id];
 title.textContent='Expedition '+(s.part+1)+' / 2 · '+(s.step+1)+' / '+part.steps.length+' · '+lesson[0];
 description.textContent=lesson[1];jump.value=String(position);
 const c=M.quadraticParameter(r),roots=M.fixed(c);
 readout.textContent=['basilica','conjugation','restriction'].includes(s.id)?'c = −1 · z′ = z² − 1':s.id==='fixed-points'?'u± = '+roots.map(v=>v.toFixed(6)).join(', '):'c = '+c.toFixed(6)+' · r = '+r.toFixed(6)+' · u± = '+roots.map(v=>v.toFixed(6)).join(', ');
 btn('back').disabled=position===0;btn('next').disabled=position===route.length-1;
 btn('play').textContent=playing?'Pause':'Play';btn('record').textContent=recording?'Stop recording':'Record';btn('iterate').hidden=!['conjugation','restriction','coordinates','instance'].includes(id());
 for(const [k,value,visible] of [['epsilon',epsilon,id()==='restriction'],['c',c,['parameter-plane','fixed-family','branches'].includes(id())],['r',r,['parameter-plane','fixed-family','branches','sweep','universe'].includes(id())],['coverage',coverage,id()==='sweep']]){
  control(k).hidden=!visible;input(k).value=value;control(k).querySelector('output').textContent=value.toFixed(3);
 }
 F.redraw();TutorialShell.sync();
}
function capture(){
 clearTimeout(captureTimer);if(!recording)return;
 const token=++action;let tries=0;
 const take=()=>{if(!recording||token!==action)return;if(F.settled()){window.birthSetFrameMetadata?.({action:token,course:'basilica-logistic',checkpoint:id(),part:route[position].part});window.birthCaptureSlot?.();}else if(++tries<120)captureTimer=setTimeout(take,50);};
 take();
}
function go(i){if(i<0||i>=route.length)return false;position=i;restore();capture();return true;}
function pause(){playing=false;clearTimeout(timer);if(active)refresh();}
function play(){if(playing){pause();return;}if(position===route.length-1)go(0);playing=true;refresh();const advance=()=>{if(!playing)return;if(!F.settled()){timer=setTimeout(advance,200);return;}if(id()==='restriction'&&epsilon>0){epsilon=Math.max(0,Math.round((epsilon-.2)*10)/10);refresh();capture();}else if(id()==='sweep'&&coverage<1){coverage=Math.min(1,coverage+.2);refresh();capture();}else if(!go(position+1)){pause();return;}timer=setTimeout(advance,2200);};timer=setTimeout(advance,2200);}
function toggleRecord(){if(recording){recording=false;clearTimeout(captureTimer);window.birthStopRecord?.('user-stop');refresh();return;}if(window.birthRecordingActive?.())return;window.birthStartRecord?.(true,{course:'basilica-logistic',intervalMs:2200});recording=!!window.birthRecordingActive?.();capture();refresh();}
function start(part=0,continuous=true){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition or recording first');return false;}
 if(active)stop();TutorialShell.activate('basilica-logistic');window.birthClearInitialCheckpoint?.();active=true;route=C.route(part,continuous);position=0;
 jump.replaceChildren(...route.map((s,i)=>new Option((s.part+1)+'.'+(s.step+1)+' · '+lessons[s.id][0],i)));
 document.getElementById('cfg').classList.remove('on');dock.hidden=false;restore(true);return true;
}
function stop(){pause();if(recording){recording=false;window.birthStopRecord?.('user-stop');}clearTimeout(captureTimer);active=false;dock.hidden=true;TutorialShell.deactivate('basilica-logistic');F.redraw();}
jump.onchange=()=>{const target=+jump.value;pause();go(target);};
for(const [k,fn] of Object.entries({back:()=>{pause();go(position-1);},next:()=>{pause();if(id()==='restriction'&&epsilon!==0){epsilon=0;refresh();capture();return;}go(position+1);},reset:()=>{pause();restore();capture();},stop,play,record:toggleRecord,restart:()=>{pause();go(0);},iterate:()=>{iteration=(iteration+1)%13;refresh();capture();}}))btn(k).onclick=fn;
input('epsilon').oninput=()=>{epsilon=+input('epsilon').value;iteration=0;refresh();};
input('c').oninput=()=>{const c=+input('c').value;r=M.parameter(c,r<1&&c>=0?-1:1);refresh();};
input('r').oninput=()=>{r=+input('r').value;if(paramPlane())F.redraw();refresh();};
input('coverage').oninput=()=>{coverage=+input('coverage').value;refresh();};
function path(g,ps,color,width=1.5){g.strokeStyle=color;g.lineWidth=width*DPR;g.beginPath();ps.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();}
function dot(g,p,color,radius=4){g.fillStyle=color;g.beginPath();g.arc(...p,radius*DPR,0,Math.PI*2);g.fill();}
function label(g,t,p,color='#dceaf0'){g.fillStyle=color;g.font=12*DPR+'px system-ui';g.fillText(t,p[0]+5*DPR,p[1]-6*DPR);}
function axes(g,x0,x1,y0,y1){const l=40*DPR,t=30*DPR,b=Hd-32*DPR,w=Wd-l-18*DPR;const X=x=>l+(x-x0)/(x1-x0)*w,Y=y=>b-(y-y0)/(y1-y0)*(b-t);g.fillStyle='#101624';g.fillRect(0,0,Wd,Hd);for(let i=0;i<=4;i++){const x=x0+(x1-x0)*i/4,y=y0+(y1-y0)*i/4;path(g,[[X(x),t],[X(x),b]],'#334155',.7);path(g,[[l,Y(y)],[l+w,Y(y)]],'#334155',.7);label(g,x.toFixed(2),[X(x)-15*DPR,b+22*DPR]);label(g,y.toFixed(2),[0,Y(y)+5*DPR]);}return {X,Y};}
let bif=null;
function bifurcation(){if(!bif)bif=Array.from({length:641},(_,i)=>{const r=4*i/640;return {r,x:M.orbit(r,1000,100,.371)};});return bif;}
function draw(g){
 if(!active||cmp())return;g.save();g.setTransform(1,0,0,1,0,0);
 const k=id();
 if(k==='sweep'||k==='universe'){
  const {X,Y}=axes(g,0,4,0,1),range=coverage*4;
  g.fillStyle='#51c6c3';for(const p of bifurcation()){if(k==='sweep'&&Math.abs(p.r-r0)>range)continue;for(const x of p.x)g.fillRect(X(p.r),Y(x),Math.max(1,DPR),Math.max(1,DPR));}
  path(g,[[X(r0),Y(0)],[X(r0),Y(1)]],'#f7bf55');label(g,'2φ',[X(r0)-22*DPR,Y(1)+12*DPR],'#f7bf55');
  path(g,[[X(r),Y(0)],[X(r),Y(1)]],'#fff',.8);
 }else if(k==='coordinates'||k==='instance'){
  if(k==='coordinates'){
  g.fillStyle='#101624';g.fillRect(0,0,Wd,Hd);
  const left=35*DPR,right=Wd-35*DPR,T=Hd*.25,B=Hd*.72,U=u=>left+(u+phi)/(2*phi)*(right-left),X=x=>left+x*(right-left);
  path(g,[[left,T],[right,T]],'#5dbdf9',2);path(g,[[left,B],[right,B]],'#f7bf55',2);
  for(const u of [-phi,-1,0,phi]){const x=M.toLogistic(u,r0);path(g,[[U(u),T],[X(x),B]],'#586879');dot(g,[U(u),T],'#5dbdf9');dot(g,[X(x),B],'#f7bf55');label(g,u.toFixed(2),[U(u)-12*DPR,T-10*DPR]);label(g,x.toFixed(2),[X(x)-12*DPR,B+20*DPR]);}
  let u=0;for(let i=0;i<iteration;i++)u=M.step(u,-1);dot(g,[U(u),T],'#fff',6);dot(g,[X(M.toLogistic(u,r0)),B],'#fff',6);
  label(g,'Real Basilica coordinates',[left,T-45*DPR]);label(g,'Logistic coordinates',[left,B-20*DPR]);
  g.restore();return;
  }
  const {X,Y}=axes(g,0,1,0,1);const pts=Array.from({length:151},(_,i)=>{const x=i/150,u=M.toReal(x,r0);return [X(x),Y(M.toLogistic(M.step(u,-1),r0))];});
  path(g,[[X(0),Y(0)],[X(1),Y(1)]],'#667788');path(g,pts,'#52c8c4',2.4);
  let u=0;for(let i=0;i<iteration;i++)u=M.step(u,-1);const x=M.toLogistic(u,r0),y=M.toLogistic(M.step(u,-1),r0);dot(g,[X(x),Y(y)],'#f7bf55');label(g,'u='+u.toFixed(3)+' · x='+x.toFixed(3),[X(0),Y(1)+5*DPR]);
  label(g,'r = 2φ',[X(.1),Y(.9)],'#f7bf55');
 }else if(k==='fixed-family'||k==='branches'){
  const {X,Y}=axes(g,-2,.25,-2,4);for(const sign of [1,-1])path(g,Array.from({length:161},(_,i)=>{const c=-2+2.25*i/160;return [X(c),Y(M.parameter(c,sign))];}),sign===1?'#52c8c4':'#d98bd1',2);
  const c=M.quadraticParameter(r);dot(g,[X(c),Y(r)],'#f7bf55');label(g,'r = 2u±',[X(-2),Y(4)+4*DPR]);
 }else if(paramPlane()){
  path(g,[F.toScreen(-2,0),F.toScreen(.25,0)],'#f7bf55',2);
  dot(g,F.toScreen(-1,0),'#f7bf55');label(g,'Basilica',F.toScreen(-1,0));dot(g,F.toScreen(M.quadraticParameter(r),0),'#fff');
 }else{
  if(k!=='basilica')path(g,[F.toScreen(-phi,0),F.toScreen(phi,0)],'#f7bf55',2);
  if(k==='fixed-points'){for(const [u,t] of [[phi,'φ'],[1-phi,'1−φ']]){dot(g,F.toScreen(u,0),'#f7bf55');label(g,t,F.toScreen(u,0));}}
  if(k==='conjugation'||k==='restriction'){
   for(const sign of [1,-1]){let z=[-.42,sign*.38*epsilon],ps=[F.toScreen(...z)];for(let i=0;i<iteration;i++){z=M.complexStep(z,-1);if(Math.hypot(...z)>4)break;ps.push(F.toScreen(...z));}path(g,ps,sign===1?'#5dbdf9':'#e99dd2');dot(g,ps.at(-1),sign===1?'#5dbdf9':'#e99dd2');}
  }
 }
 g.restore();
}
F.onConfig.push(()=>{if(active&&!updating){if(F.cfg.fractal!==(paramPlane()?'mandelbrot':'julia')||F.cfg.juliaPower!==2||(!paramPlane()&&(F.cfg.seed.re!==-1||F.cfg.seed.im!==0))||F.cfg.polar||F.cfg.bottcher)stop();else F.redraw();}});
window.BasilicaLogisticTutorial={start,stop,draw,graphActive:()=>active&&graph(),active:()=>active,status:()=>({id:id(),position,route:route.slice(),r,epsilon,iteration,coverage,playing,recording})};
TutorialShell.register('basilica-logistic',dock,stop);
})();

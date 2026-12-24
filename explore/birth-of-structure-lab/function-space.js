// Even collocation at x_j = sin(jπ/14), f(0)=1. Solve R(g)=g, diagonalize
// DR(g) in nodal coordinates. V columns have unit max norm, P are dual rows.
(()=>{
'use strict';
const [X,D,G,V,P]=[
 [
  0.2225209339563144,
  0.4338837391175581,
  0.6234898018587335,
  0.7818314824680298,
  0.9009688679024191,
  0.9749279121818236,
  1.0
 ],
 [
  [
   40.39133871617753,
   -10.623882220843598,
   5.144833056861671,
   -3.2719276119507725,
   2.4638282269591656,
   -2.1041901672025176,
   0.9999999999996305
  ],
  [
   -517.1840559913527,
   294.154676566686,
   -156.54483728494733,
   102.6208560454463,
   -78.27110672365446,
   67.22446738781136,
   -31.999999999989058
  ],
  [
   2480.350197100007,
   -1837.1099913926741,
   1243.6480513233907,
   -879.1328295955977,
   692.0017515762102,
   -602.6143218684094,
   287.999999999906
  ],
  [
   -5855.441840247471,
   4956.97448568302,
   -3927.147957128898,
   3093.857670918443,
   -2560.267345479276,
   2280.5964148253706,
   -1097.142857142507
  ],
  [
   7304.794143697797,
   -6693.940178409078,
   5890.820730816581,
   -5109.581520400646,
   4504.956554054266,
   -4141.621158329932,
   2011.4285714279367
  ],
  [
   -4623.195497560698,
   4460.830604058364,
   -4226.206535068396,
   3965.793464929671,
   -3731.169395939854,
   3568.8045024377084,
   -1755.4285714280202
  ],
  [
   1170.2857142855398,
   -1170.2857142854746,
   1170.2857142854077,
   -1170.2857142853659,
   1170.285714285349,
   -1170.2857142853466,
   585.1428571426738
  ]
 ],
 [
  0.9246185933502377,
  0.7163037111946484,
  0.4234772661883022,
  0.11099650745374852,
  -0.15819420972253495,
  -0.3371662067973175,
  -0.39953528052151943
 ],
 [
  [
   0.06214367086943438,
   -0.26902240209468853,
   0.21871899415949797
  ],
  [
   0.2309588309145582,
   -0.7798104874265033,
   0.6852699578560493
  ],
  [
   0.4586979970312469,
   -1.0,
   1.0
  ],
  [
   0.6848089380807507,
   -0.7402107632446497,
   0.904694646114746
  ],
  [
   0.8609249240370507,
   -0.23969410878745973,
   0.4806883634101925
  ],
  [
   0.9659988022144874,
   0.17438058656980404,
   0.03405857011179263
  ],
  [
   1.0,
   0.3261577770988876,
   -0.1507638651832316
  ]
 ],
 [
  [
   0.7507610993263512,
   0.8258262223783793,
   -0.1569170452194129,
   -0.437836145668703,
   0.23036422093975384,
   -0.816367099959769,
   1.72470807210879
  ],
  [
   -85.98936552430001,
   69.76641701562332,
   -53.08990423373907,
   41.45060422941496,
   -57.473759407211936,
   108.20223532164137,
   -69.84562457802471
  ],
  [
   -41.20825139918041,
   83.10689407722948,
   -160.33058322115963,
   191.16279236326548,
   -86.27300631179158,
   -100.38711564127972,
   97.2483043352674
  ]
 ]
];
const mul=(A,x)=>A.map(row=>row.reduce((s,v,i)=>s+v*x[i],0));
const coefficients=y=>[1,...mul(D,y.map(v=>v-1))];
const value=(b,x)=>b.reduceRight((s,v)=>s*x*x+v,0);
function model([t,u,v,n]){
  let y=mul(V,[t,u,v]).map((d,i)=>G[i]+d);
  const trail=[];
  for(let j=0;j<=n;j++){
    const point=mul(P,y.map((z,i)=>z-G[i]));
    if(!point.every(z=>Math.abs(z)<.14))return null;
    trail.push(point);
    const b=coefficients(y),a=y.at(-1);
    if(j===n)return {b,trail};
    y=X.map(x=>value(b,value(b,a*x))/a);
  }
}
if(typeof module!=='undefined'){module.exports=model;return;}
const id='function-space',dock=document.createElement('section');
dock.id=id;dock.hidden=true;
dock.innerHTML=`
<div style="max-width:620px;margin:auto">
<div style="display:flex;justify-content:space-between;align-items:center">
<strong>Function space · <output></output></strong>
<button data-gap aria-pressed="false">Gap</button><select aria-label="Dynamics view"><option>Local disk</option><option>Polynomial Julia</option></select></div>
<canvas width="680" height="174" style="width:100%;height:87px;display:block;touch-action:none" aria-label="Tap a function on the left or drag to rotate. Its real curve appears on the right."></canvas>
<div style="display:flex;align-items:center;gap:7px">
<button data-flip>± Flip</button>
<input aria-label="Initial unstable displacement" style="flex:1;min-width:0;accent-color:#ffc271;height:32px" type="range" min="-1000" max="1000" step="1">
<button data-center>g★</button></div>
<div class="tutorial-actions"><button data-back>← Back</button><button data-step>Renormalize</button><button data-reset>Reset</button></div>
<p></p>
<details><summary>How to read the two pictures</summary>
<p>Tap a mint dot to pick a curve or drag the cloud to rotate. The ring marks your current map. Gold is the expanding direction. The slider starts a new walk on that line, with finer steps near g★. Flip mirrors the starting gold coordinate at the same depth.</p>
<p>Gap magnifies f − g★ automatically. The orange graph is f on [−1, 1]. White dashes show g★. Each main pixel starts a separate orbit z → f(z). Brighter bands take longer to leave. Black means no exit in 96 iterations.</p>
<p>Renormalize computes f(f(az))/a with a = f(1), then fits an even degree-14 polynomial at eight nodes. One step doubles the time represented. The walk stops outside the local chart. Only three coordinates are shown. The local cutoff is exploratory. The global view uses a conservative escape radius for the fitted polynomial. Neither certifies the Julia set of the exact universal function.</p></details></div>`;
document.body.append(dock);
const el=s=>dock.querySelector(s),canvas=el('canvas'),ctx=canvas.getContext('2d'),slider=el('input'),lens=el('select');
let gap=false,state,angle=.6,hits=[],pending;
const cloud=Array.from({length:65},(_,i)=>{
  const r=.034*Math.sqrt(i/65);
  return [.0007*Math.sin(i*13),r*Math.cos(i*2.4),r*Math.sin(i*2.4)];
});
function draw({b,trail}){
  const c=ctx,gold='#ffbc67',mint='#69e0ce';
  c.clearRect(0,0,680,174);
  function line([x,y],[a,d],color,width=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,d);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function project([x,y,z]){
    const u=y*Math.cos(angle)-z*Math.sin(angle),v=y*Math.sin(angle)+z*Math.cos(angle);
    return [168+750*u+146*Math.asinh(200*x)/4.1,87+1850*v-30*Math.asinh(200*x)/4.1];
  }
  function dot([x,y],r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill();
  }
  hits=cloud.map(project);
  for(const p of hits)dot(p,4,mint);
  line(project([-.14,0,0]),project([.14,0,0]),gold);
  dot([168,87],6,'white');
  c.font='21px system-ui';c.fillStyle='white';c.fillText('g★',150,20);
  const track=trail.map(project);
  track.forEach((p,i)=>{if(i)line(track[i-1],p,'white');});
  const [x,y]=track.at(-1);
  c.beginPath();c.arc(x,y,11,0,7);c.strokeStyle=gold;c.lineWidth=4;c.stroke();
  line([360,gap?87:105],[670,gap?87:105],'#405572');
  const ref=coefficients(G),delta=b.map((x,i)=>x-ref[i]);
  const scale=Math.max(1e-10,...X.map(x=>Math.abs(value(delta,x))));
  const curves=gap?[[delta.map(x=>x/scale),mint]]:[[b,gold],[ref,'white']];
  for(const [a,color] of curves){
    c.beginPath();
    for(let i=-150;i<=150;i++)c.lineTo(514+i,gap?87-64*value(a,i/150):105-88*value(a,i/150));
    c.lineWidth=a!==ref?5:2;c.setLineDash(a!==ref?[]:[8,7]);c.strokeStyle=color;c.stroke();
  }
  c.setLineDash([]);
  if(gap){c.fillStyle=mint;c.fillText('f − g★ · auto',370,169);}
}
function stop(){clearTimeout(pending);pending=null;dock.hidden=true;TutorialShell.deactivate(id);}
function sync(){
  const w=cfg.fractal==='universality'&&cfg.fk.universality.imported?.walk;
  if(!w||!model(w)){if(!dock.hidden)stop();return;}
  if(dock.hidden){TutorialShell.activate(id);dock.hidden=false;}
  state=w.slice();
  const [t,u,v,n,l]=w,m=model(w);
  lens.selectedIndex=l;
  slider.value=Math.round(1000*Math.cbrt(t/.08));
  el('output').textContent='R'+n+' · ×'+2**n;
  el('[data-back]').disabled=!n;
  el('[data-step]').disabled=n>=8||!model([t,u,v,n+1]);
  el('[data-flip]').disabled=!t||!model([-t,u,v,n]);
  el('p').textContent='t₀ '+t.toPrecision(3)+' → '+m.trail.at(-1)[0].toPrecision(3)+' · '+
    (cfg.mode!=='ugeometry'?'Select Universal geometry for exit bands.':l?'Experimental polynomial escape bands':'Exit from |z| ≤ 1.2 · not proof of escape');
  draw(m);TutorialShell.sync();
}
function set(w,start=false){
  clearTimeout(pending);pending=null;
  const m=model(w);
  if(!m)return;
  const next=clone(start?DEFAULTS:cfg);
  next.fractal='universality';next.mode='ugeometry';
  next.fk.universality={model:'quadratic-doubling',imported:{kind:'series',d:2,radius:1.2,b:m.b.map(x=>[x,0]),walk:w}};
  applyConfig(next,start?{cx:0,cy:0,w:2.65,a:0}:{...view});
}
function start(){
  if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return FractalLab.toast('Stop the current expedition first');
  window.birthClearInitialCheckpoint?.();
  document.getElementById('cfg').classList.remove('on');
  gap=false;el('[data-gap]').setAttribute('aria-pressed','false');angle=.6;set([0,0,0,0,0],true);window.birthCaptureEntryView?.();
}
function change(i,v){const w=state.slice();w[i]=v;set(w);}
el('[data-step]').onclick=()=>change(3,state[3]+1);
el('[data-back]').onclick=()=>change(3,state[3]-1);
el('[data-flip]').onclick=()=>change(0,-state[0]);
el('[data-gap]').onclick=()=>{
  gap=!gap;el('[data-gap]').setAttribute('aria-pressed',String(gap));draw(model(state));
};
el('[data-reset]').onclick=start;
el('[data-center]').onclick=()=>set([0,0,0,0,state[4]]);
lens.onchange=()=>change(4,lens.selectedIndex);
function slide(){set([.08*(slider.value/1000)**3,0,0,0,state[4]]);}
slider.oninput=()=>{if(!pending)pending=setTimeout(slide,70);};
slider.onchange=slide;
let drag;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,angle];};
canvas.onpointermove=e=>{
  if(!drag)return;
  angle=drag[1]+(e.clientX-drag[0])*.018;draw(model(state));
};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{
  const tap=drag&&Math.abs(e.clientX-drag[0])<5;drag=null;
  if(!tap)return;
  const dist=hits.map(([x,y])=>Math.hypot(x-e.offsetX*680/canvas.clientWidth,y-2*e.offsetY));
  const d=Math.min(...dist);
  if(d<25)set([...cloud[dist.indexOf(d)],0,state[4]]);
};
TutorialShell.register(id,dock,stop);
window.FunctionSpace={sync,stop};
document.getElementById(id+'-entry').onclick=start;
sync();
})();

/* Return maps about the free critical point. Camera units and g(0)=1
   normalization are deliberately independent. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./renormalization-math.js'),require('./family-kernels.js'));
  else root.NewtonReturns=factory(root.RenormalizationMath,FamilyKernels);
})(globalThis,(R,F)=>{
'use strict';
const {C,abs,div,mul,finite}=R;
const preset=C(0,.324746355369775669),alpha=C(-2.502907875095893);
// Each row follows one critical orbit. Centers solve N_C^L(a)=a.
// The limits extrapolate the final gaps and are numerical estimates.
const cascades=[
  {seed:'upper',title:'Upper',width:.12,span:540,base:2,origin:C(.5,.597031126966957),target:C(3062.712955212),
   centers:[3273.340470601937,3146.3786371746414,3084.0257994635963,3067.4528279229403,
    3063.7350565864876,3062.9321874701627,3062.759922515955,3062.7230148479284,
    3062.7151097087494,3062.7134166406295,3062.713054036139]},
  {seed:'lower',title:'Lower',width:.012,span:.32,base:4,origin:C(.5,.40404584854966634),target:C(3715.96987763026),
   centers:[3716.081844086574,3716.0006632098552,3715.9767271599103,3715.971358285082,
    3715.970195332751,3715.969945700545,3715.969892210106,3715.9698807528966,
    3715.969878299028,3715.969877773512]}
];
function cascade(seed,c){
  const known=c?.im===0&&cascades.find(q=>Math.abs(c.re-q.target.re)<1e-8||q.centers.includes(c.re));
  return known||cascades.find(q=>q.seed===seed)||cascades[0];
}
function model(lambda,base,n,branch=null){
  if(!Number.isInteger(base)||base<1||base>64)throw Error('Choose a base period from 1 to 64.');
  const N=base*R.returnTime(2,n);
  if(N>R.MAX_RETURN)throw Error('Maximum return length is '+R.MAX_RETURN+'.');
  const origin=branch?.origin||C(0);
  const p=branch?F.workerParams('moonshine',{moonshine:{c:lambda,chart:'half'}}):F.workerParams('newton',{newton:{lambda}});
  function iterate(z,count=N){
    let x=z.re+origin.re,y=z.im+origin.im;
    for(let i=0;i<count;i++){
      const q=F.kernel.familyEval(p,x,y);
      if(q.status||!Number.isFinite(q.f[0]+q.f[1]))return null;
      [x,y]=q.f;
    }
    return C(x-origin.re,y-origin.im);
  }
  const D=iterate(C(0)),first=iterate(C(0),base),prev=n&&iterate(C(0),N/2);
  const usable=z=>finite(z)&&abs(z)>1e-13;
  const measured=usable(D)&&usable(prev)?div(prev,D):null;
  function scale(mode,manual){
    if(!n)return C(1);
    if(mode==='measured'){
      if(!measured||!usable(first)||abs(measured)===0)throw Error('Undefined critical return. Check λ or use a fixed α.');
      return div(first,D);
    }
    return R.powInt(mode==='manual'?manual:alpha,n);
  }
  function normalized(w){
    if(!usable(D))return null;
    const v=iterate(mul(D,w));
    return v&&div(v,D);
  }
  return {N,D,measured,scale,normalized};
}
function comparison(m){
  const p=F.workerParams('feigenbaumfp',{}),points=[];
  let error=0;
  for(let i=-40;i<=40;i++){
    const x=i/40,v=m.normalized(C(x)),g=F.kernel.ufpEvaluate(p,x,0).value[0];
    if(!finite(v))return null;
    error=Math.max(error,Math.hypot(v.re-g,v.im));
    points.push([x,g,v.re]);
  }
  return {points,error};
}
return {model,comparison,preset,alpha,cascades,cascade};
});

if(typeof window!=='undefined')(()=>{
const R=window.RenormalizationMath,T=window.NewtonReturns;
const fresh=()=>({n:0,base:2,A:R.C(1),source:'universal',manual:T.alpha,rings:false});
let state=fresh(),key='',refresh;
const moon=()=>cfg.fractal==='moonshine';
const branch=()=>moon()?T.cascade(cfg.fk.moonshine.seed,cfg.fk.moonshine.c):null;
const lambda=()=>moon()?cfg.fk.moonshine.c:cfg.fk.newton.lambda;
const systemKey=c=>c.fractal==='moonshine'?JSON.stringify(['moon',c.fk.moonshine]):c.fractal==='newton'?JSON.stringify(c.fk.newton.lambda):'';
const currentKey=()=>systemKey(cfg);
function sync(){
  if(key===currentKey())return;
  key=currentKey();state=fresh();state.base=branch()?.base||2;
  if(key)refresh?.();
}
function move(n,patch={},preset=false){
  if(!moon()&&cfg.fractal!=='newton')return 'Open Newton first.';
  if(!preset&&coordOf(cfg)!=='cartesian')return 'Switch to Cartesian coordinates first.';
  if(!preset&&moon()&&cfg.fk.moonshine.chart==='disk')return 'Use a preset or switch to the upper half-plane.';
  const next={...state,...patch,n};
  try{
    const q=moon()?(preset||branch()):null;
    const a=q?.origin||R.C(0);
    const m=T.model(preset?(q?.target||T.preset):lambda(),next.base,n,q);
    next.A=m.scale(next.source,next.manual);
    const cam=preset?{cx:0,cy:0,w:q?.width??.36,a:0}:
      R.rescaleCamera({...view,cx:view.cx-a.re,cy:view.cy-a.im},state.A,next.A);
    cam.cx+=a.re;cam.cy+=a.im;
    if(!(cam.w>0)||!Number.isFinite(cam.cx+cam.cy+cam.w+cam.a))return 'Invalid scale.';
    const c=clone(cfg);
    if(preset){
      if(q)Object.assign(c.fk.moonshine,{c:{...q.target},seed:q.seed,chart:'half'});
      else c.fk.newton.lambda={...T.preset};
      c.polar=c.logPolar=c.bottcher=false;
    }
    cancelSpatialCameraMotion();
    state=next;key=systemKey(c);
    applyConfig(c,cam);
    return '';
  }catch(e){return e.message;}
}
function draw(){
  if(!state.rings||!key||key!==currentKey()||coordOf(cfg)!=='cartesian')return;
  if(moon()&&cfg.fk.moonshine.chart==='disk')return;
  const a=branch()?.origin||R.C(0);
  const [x,y]=toScreen(a.re,a.im);
  ctx.save();ctx.strokeStyle='#ffe597cc';ctx.lineWidth=DPR;ctx.setLineDash([4*DPR,3*DPR]);
  for(const r of state.radii||[]){
    const px=r*Wd/view.w;
    if(px<3||px>Math.hypot(Wd,Hd)+Math.hypot(x,y))continue;
    ctx.beginPath();ctx.arc(x,y,px,0,2*Math.PI);ctx.stroke();
  }
  ctx.restore();
}
function graph(cv,data){
  const g=cv.getContext('2d');
  g.clearRect(0,0,cv.width,cv.height);
  if(!data)return;
  for(const [column,color] of [[1,'#ffc961'],[2,'#5fede6']]){
    g.beginPath();g.strokeStyle=color;g.lineWidth=3;g.setLineDash(column===1?[7,5]:[]);
    for(const p of data.points)g.lineTo(200+190*p[0],108-84*p[column]);
    g.stroke();
  }
}
// Limit work per frame and discard obsolete renders when stepping rapidly.
function previews(m,canvas,small,active){
  const size=Math.max(16,Math.min(moon()?80:112,Math.floor((moon()?340:950)/Math.sqrt(m.N))));
  const [phase,local]=[canvas,small].map(c=>{c.width=c.height=size;return c.getContext('2d');});
  let i=0;
  function chunk(){
    if(!active())return;
    const end=performance.now()+7;
    while(i<size*size&&performance.now()<end){
      const x=i%size,y=Math.floor(i/size);
      let z=R.C(4.4*((x+.5)/size-.5),4.4*(.5-(y+.5)/size)),k=0;
      const first=m.normalized(z);
      if(first){
        phase.fillStyle='hsl('+R.arg(first)*180/Math.PI+' 78% 54%)';
        phase.fillRect(x,y,1,1);
      }
      while(k<12&&R.finite(z)&&R.abs(z)<=2){z=k?m.normalized(z):first;k++;}
      if(R.finite(z)&&R.abs(z)<=2)local.fillStyle='#72eee4';
      else local.fillStyle='hsl(254 60% '+(k*4)+'%)';
      local.fillRect(x,y,1,1);i++;
    }
    if(i<size*size)requestAnimationFrame(chunk);
  }
  requestAnimationFrame(chunk);
}
function mount(ui){
  const {el,box,head,mRow,mInput,src,manualRow,manual,level,formula,status,fwd,back,reset,canvas,small,portraitNote,probe,mk,blocked}=ui;
  if(moon()){
    box.insertBefore(mk('Real dynamics · Lattice orbit',()=>window.MoonOrbit.open(cfg,pin)),mRow);
    for(const q of T.cascades){
      const b=mk(q.title+' · P'+q.base+' · C ≈ '+q.target.re,()=>run(0,{...fresh(),base:q.base},q));
      b.id='moon-feigenbaum-'+q.seed;
      box.insertBefore(b,mRow);
    }
  }else{
    const preset=mk('Newton Feigenbaum · λ ≈ 0.3247463553697757i',()=>run(0,fresh(),true));
    preset.id='newton-feigenbaum';head.after(preset);
  }
  mRow.firstChild.textContent='Base period';mInput.min='1';mInput.max='64';mInput.setAttribute('aria-label','Base period');
  for(const [value,label] of [['universal','Universal α · −2.502907875'],['measured','Measured α · successive returns'],['manual','Typed α']])src.add(new Option(label,value));
  const rings=el('input');rings.type='checkbox';
  const label=el('label');label.append(rings,' Alpha Grid · critical return radii');
  const plot=el('canvas');plot.width=400;plot.height=220;plot.style.cssText='width:100%;background:#101d2c;border-radius:10px';
  plot.setAttribute('aria-label','Newton return compared to the universal fixed point');
  box.append(label,el('small','Gold dashed · g*   /   Turquoise · real part of the normalized return'),plot,probe,
    el('small',moon()?'The camera scales about the selected critical point a in the upper half-plane. D = Nᴸ(a) − a. Previews use G(w) = (Nᴸ(a + Dw) − a)/D and test 12 returns. The two targets are numerical estimates.':'The main plane keeps your Newton layer. Each step rescales the camera about zero. Previews use G(w) = Nᴸ(Dw)/D with D = Nᴸ(0). Small Julia estimates survival for 12 returns. Deep levels lose precision.'));
  function run(n,patch,preset){
    if(blocked())return;
    status.textContent=move(n,patch,preset);render();
  }
  fwd.onclick=()=>run(state.n+1);back.onclick=()=>run(state.n-1);reset.onclick=()=>run(0);
  mInput.onchange=()=>run(0,{base:Number(mInput.value)});
  src.onchange=()=>run(state.n,{source:src.value});
  manual.onchange=()=>{
    const a=parseC(manual.value);
    if(!R.finite(a)||R.abs(a)<=1){status.textContent='Enter |α| greater than 1.';return;}
    run(state.n,{manual:a});
  };
  rings.onchange=()=>{state.rings=rings.checked;needDraw=true;};
  let revision=0;
  function render(){
    const id=++revision,s=state,m=T.model(lambda(),s.base,s.n,branch());
    head.textContent=moon()?'Moonshine · C = '+R.format(lambda(),16)+' · '+branch().title+' critical point '+R.format(branch().origin,10):'Newton · λ = '+R.format(lambda(),16);
    mInput.value=s.base;src.value=s.source;manualRow.hidden=s.source!=='manual';
    manual.value=R.format(s.manual,16).replace(/−/g,'-').replace(/\s/g,'');
    level.textContent='Level '+s.n+' · L = '+m.N+' Newton steps';
    formula.textContent='D = '+R.format(m.D)+' · measured α = '+(s.n?R.format(m.measured):'step once');
    back.disabled=reset.disabled=!s.n;fwd.disabled=2*m.N>R.MAX_RETURN;
    rings.checked=s.rings;s.radii=[];
    for(let n=0;n<=Math.min(s.n+3,Math.floor(Math.log2(R.MAX_RETURN/s.base)));n++){
      const d=T.model(lambda(),s.base,n,branch()).D;
      if(R.finite(d))s.radii.push(R.abs(d));
    }
    needDraw=true;
    const data=T.comparison(m);
    graph(plot,data);
    probe.textContent=data?'Max |G − g*| · 81 samples on [−1, 1] · '+data.error.toExponential(4):'Comparison undefined at a pole or vanishing return.';
    portraitNote.textContent=moon()&&cfg.fk.moonshine.chart==='disk'?'Previews use the upper half-plane. Choose a preset to switch.':s.n>=(moon()?7:10)?'Double precision can distort high returns.':'';
    canvas.hidden=small.hidden=!data;
    if(data)previews(m,canvas,small,()=>box.isConnected&&revision===id&&state===s);
  }
  refresh=()=>{if(box.isConnected)render();};
  render();
}
window.NewtonRenormPanel={mount,sync,move,draw,state:()=>({...state,m:2,timeScale:1})};
})();

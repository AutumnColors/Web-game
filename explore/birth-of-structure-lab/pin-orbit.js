'use strict';
/* Pin orbit: tap a point and see the orbit it generates, in every plane where an orbit is defined.

   One rule per plane, never mixed silently:
   - dynamical plane (Julia, exponential, kernel families, universal fixed points): the orbit of the pinned point z₀;
   - parameter plane (Mandelbrot, Multibrot, exponential parameter plane, kernel parameter planes): the orbit of the
     plane's distinguished point (critical point, critical/asymptotic value, fixed probe) for the pinned parameter. Its
     values live in that parameter's dynamical plane and are drawn in the same complex coordinates.
   Planes without an orbit (geometric constructions, finite return maps, polar / log-polar / Böttcher views, the exponential
   coordinate lift, derived fields) report why and draw nothing.

   trace() is pure (Node-testable); the rest is the Lab's panel switch, drawing and link key `po=1`. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports) module.exports=api; else root.PinOrbit=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){

const SUB='₀₁₂₃₄₅₆₇₈₉', sub=n=>String(n).split('').map(d=>SUB[+d]).join('');
const BIG=1e8;
// z^p: exact products for small positive integers, otherwise the principal branch (as the Lab's renderer)
function cpow(x,y,p){
  if(Number.isInteger(p)&&p>=1&&p<=16){ let r=x,i=y; for(let k=1;k<p;k++){ const t=r*x-i*y; i=r*y+i*x; r=t; } return [r,i]; }
  const m=Math.hypot(x,y); if(m===0) return p>0?[0,0]:[NaN,NaN];
  const a=p*Math.atan2(y,x), r=Math.pow(m,p); return [r*Math.cos(a),r*Math.sin(a)];
}
// iterate z → z^p + c from z0; stops after the first point beyond the escape radius (it is drawn, so the exit is visible)
function polynomial(z0,c,p,R2,count,even,angle){
  const pts=[z0[0],z0[1]]; let [x,y]=z0, stop='count';
  for(let k=0;k<count;k++){
    if(p>1&&x*x+y*y>R2){ stop='escape'; break; }
    const scale=even?(x*x+y*y)**((p-2)/2):1;
    const t=angle*Math.atan2(y,x),radius=angle?(x*x+y*y)**(p/2):0;
    const q=angle&&!even&&angle!==p?[radius*Math.cos(t),radius*Math.sin(t)]:even?[(x*x-y*y)*scale,2*x*y*scale]:cpow(x,y,p); x=q[0]+c[0]; y=q[1]+c[1];
    if(!Number.isFinite(x)||!Number.isFinite(y)){ stop='nonfinite'; break; }
    pts.push(x,y);
    if(Math.abs(x)>BIG||Math.abs(y)>BIG){ stop='large'; break; }
  }
  return {pts,stop};
}

/* state: {fractal, space (kernel space or null), juliaPower, seed, power, R2, returnMap, expCoord, polar, logPolar, bottcher,
           expSystem, expField, expParamCoord, fk, relativeBranch}; deps: {FamilyKernels, ExponentialMath} */
function trace(state,re,im,count=200,deps={}){
  const FK=deps.FamilyKernels, X=deps.ExponentialMath, f=state.fractal;
  const none=reason=>({supported:false,reason,points:[],role:null});
  if(state.polar||state.logPolar||state.bottcher) return none('Orbits are drawn in Cartesian coordinates only');
  if(!Number.isFinite(re)||!Number.isFinite(im)) return none('No finite point selected');
  const R2=Math.max(4,state.R2||4);
  if(f==='julia'){
    if(state.returnMap) return none('The finite return map has its own normalized orbit; not drawn here');
    const p=state.juliaPower, c=[state.seed.re,state.seed.im], r=polynomial([re,im],c,p,Math.max(R2,(Math.hypot(...c)+2)**2),count,state.even,state.angle);
    return {supported:true,role:'point',label:state.angle?'orbit under radial '+p+' and angular '+state.angle:state.even?'orbit of z₀ under |z|^(d−2) z² + c':'orbit of z₀ under z^'+(+p.toPrecision(6))+' + c',points:r.pts,stop:r.stop};
  }
  if(f==='mandelbrot'||f==='multibrot'){
    const p=f==='mandelbrot'?2:state.power, r=polynomial([0,0],[re,im],p,Math.max(R2,(Math.hypot(re,im)+2)**2),count);
    return {supported:true,role:'critical',label:'critical orbit of 0 for c = the pin (dynamical values, same coordinates)',points:r.pts,stop:r.stop};
  }
  if(f==='exponential'||f==='expparam'){
    if(!X) return none('Exponential mathematics not loaded');
    if(state.expCoord) return none('The exponential coordinate lift is not the dynamical plane');
    if(f==='exponential'){
      if(state.expField) return none('Derived field: not an orbit');
      const sys=X.normalize(state.expSystem||{}), z=X.orbit(sys,X.C(re,im),count), pts=z.flatMap(w=>[w.re,w.im]);
      return {supported:true,role:'point',label:'orbit of z₀',points:pts,stop:pts.length/2<=count?'escape-or-nonfinite':'count'};
    }
    const add=state.expParamCoord==='additive', pts=[add?re:0,add?im:0]; let x=pts[0],y=pts[1],stop='count';
    for(let k=0;k<count;k++){
      if(x>700){ stop='escape'; break; }
      const m=Math.exp(x), er=m*Math.cos(y), ei=m*Math.sin(y);
      if(add){ x=er+re; y=ei+im; } else { x=re*er-im*ei; y=re*ei+im*er; }
      if(!Number.isFinite(x)||!Number.isFinite(y)){ stop='nonfinite'; break; }
      pts.push(x,y);
    }
    return {supported:true,role:'critical',label:add?'orbit of the singular value c under eᶻ + c':'orbit of the singular value 0 under λeᶻ',points:pts,stop};
  }
  if(FK&&FK.SPACES[f]){
    const s=FK.SPACES[f], c={fractal:f,fk:state.fk,renorm:state.renorm,relativeBranch:state.relativeBranch||0};
    if(s.kind==='dynamical'){ const pts=FK.orbit(c,re,im,count); return {supported:true,role:'point',label:(FK.returnOf(c)?'orbit of w₀ under the return map':'orbit of z₀')+(s.family==='henon'?' (z coordinate of the 4D state)':''),points:pts,stop:pts.length/2<=count?'stopped':'count'}; }
    const d=FK.distinguishedOrbit?.(c,re,im,count);
    if(!d) return none('This parameter plane has several distinguished orbits; open the dynamical plane of the pin');
    return {supported:true,role:'critical',label:d.label+' (dynamical values, same coordinates)',points:d.points,stop:d.points.length/2<=count?'stopped':'count'};
  }
  return none('This construction has no orbit');
}

/* ---------------- browser: switch, link key, drawing, pin lines ---------------- */
let enabled=false;
if(root&&root.document&&typeof location!=='undefined') enabled=/(?:^#|&)po=1(?:&|$)/.test(location.hash);
function lab(){ return typeof cfg!=='undefined'?cfg:null; }
function stateNow(){
  const c=lab(); if(!c) return null;
  const e=typeof eng!=='undefined'?eng:{};
  const expField=typeof expoField==='function'?!!expoField(c.mode):false;
  return {angle:e.angle,even:e.even,fractal:c.fractal,juliaPower:e.angle?e.pw:c.juliaPower,seed:c.seed,power:c.power,R2:e.R2,returnMap:c.returnMap||e.returnMap,expCoord:!!c.expCoord,polar:!!c.polar,logPolar:!!c.logPolar,bottcher:!!c.bottcher,
    expSystem:typeof expoSystem==='function'?expoSystem(c):null,expField,expParamCoord:c.expParamCoord,fk:c.fk,renorm:c.renorm,relativeBranch:c.relativeBranch,geometry:!!e.geometry};
}
let cache={key:'',value:null};
function current(){
  if(typeof pin==='undefined'||!pin) return null;
  const st=stateNow(); if(!st) return null;
  const key=JSON.stringify([st,pin.re,pin.im]);
  if(cache.key!==key) cache={key,value:trace(st,pin.re,pin.im,200,{FamilyKernels:root.FamilyKernels,ExponentialMath:root.ExponentialMath})};
  return cache.value;
}
function setEnabled(on){
  enabled=!!on; cache={key:'',value:null};
  const FL=root.FractalLab; if(FL){ FL.hashParts.po=enabled?'1':''; FL.writeHash(); }
  if(typeof needDraw!=='undefined') needDraw=true;
}
// a link with po=1: keep the key when the Lab rewrites its link right after start (it wrote before this file was loaded)
if(enabled&&root.FractalLab){ root.FractalLab.hashParts.po='1'; root.FractalLab.writeHash(); }
// Layers panel: one switch for every plane; the note says which orbit it is (or why there is none)
function mount(box){
  const st=stateNow(); if(!st) return;
  const probe=trace(st,0.1,0.1,1,{FamilyKernels:root.FamilyKernels,ExponentialMath:root.ExponentialMath});
  const sec=document.createElement('section');sec.id='pin-orbit-panel';sec.style.cssText='display:grid;gap:4px;border-top:1px solid #ffffff35;padding-top:8px;margin-top:4px';
  const label=document.createElement('label'),input=document.createElement('input');label.style.cssText='display:flex;align-items:center;gap:9px;padding:6px 0';
  input.type='checkbox';input.id='pinOrbitToggle';input.checked=enabled;input.disabled=!probe.supported;input.setAttribute('aria-label','Orbit of the pin');
  input.onchange=()=>setEnabled(input.checked);
  label.append(input,document.createTextNode('Orbit of the pin (tap to pin)'));
  const note=document.createElement('small');note.style.opacity='.75';
  note.textContent=probe.supported?(probe.role==='critical'?'Parameter plane: the '+probe.label.replace(/ \(dynamical values, same coordinates\)$/,'')+', drawn in the same complex coordinates':'Dynamical plane: the '+probe.label):probe.reason;
  sec.append(label,note);box.append(sec);
}
const fmt=(x,y)=>{ const r=v=>+v.toPrecision(6); return r(x)+(y<0?' − ':' + ')+Math.abs(r(y))+'i'; };
// first values for the pin's label
function lines(n=3){
  if(!enabled) return [];
  const t=current(); if(!t?.supported) return [];
  const out=[]; for(let k=1;k<=n&&2*k+1<t.points.length;k++) out.push('z'+sub(k)+' = '+fmt(t.points[2*k],t.points[2*k+1]));
  const steps=t.points.length/2-1; if(steps>n) out.push(steps+' steps drawn'+(t.stop==='escape'?' · left the escape radius':t.stop==='large'?' · |z| > 10⁸':''));
  return out;
}
function draw(g,project){
  if(!enabled) return;
  const t=current(); if(!t?.supported||t.points.length<4) return;
  const P=t.points, n=P.length/2;
  g.save(); g.lineWidth=1.2;
  for(let frame=0;frame<project(P[0],P[1]).length;frame++){
    const at=k=>project(P[2*k],P[2*k+1])[frame];
    for(let k=1;k<n;k++){ const a=at(k-1), b=at(k); if(!Number.isFinite(a.x+b.x+a.y+b.y)) continue;
      g.globalAlpha=Math.max(.18,.9*Math.pow(.97,k)); g.strokeStyle=t.role==='critical'?'#ffd27a':'#ffffff'; g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y); g.stroke(); }
    g.font='10px system-ui,sans-serif';
    for(let k=0;k<n;k++){ const p=at(k); if(!Number.isFinite(p.x+p.y)) continue;
      g.globalAlpha=k<4?1:Math.max(.25,.85*Math.pow(.97,k)); g.fillStyle=k?(t.role==='critical'?'#ffd27a':'#ffffff'):'#7fe0ff';
      g.beginPath(); g.arc(p.x,p.y,k?2:3.2,0,2*Math.PI); g.fill();
      if(k&&k<=3){ g.fillStyle='#fff'; g.fillText('z'+sub(k),p.x+4,p.y-4); } }
  }
  g.restore();
}
return {trace,cpow,mount,draw,lines,setEnabled,get enabled(){ return enabled; }};
});

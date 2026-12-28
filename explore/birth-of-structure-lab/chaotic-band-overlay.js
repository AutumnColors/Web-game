/* Independent Cartesian overlay: physical intervals transform by z=s*u
 * in a normalized return map. Neither the base layer nor the cycle toggle
 * is changed. Complex points are finite postcritical samples, not bands. */
(() => {
'use strict';
const M=ChaoticBands,Z=UniversalityReturnField.complex;
let enabled=true,revision=0,selected=-1,selectedKey=null;
const cache=new Map(),limits=new Set(),key=c=>c.re+','+c.im;
const colors=['#fbbf24','#fb7185','#22d3ee','#a78bfa','#34d399','#f97316','#60a5fa','#e879f9'];
const available=c=>c.fractal==='julia'&&c.juliaPower===2&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord&&!c.clean&&!c.degreeMode;
function put(k,r){cache.delete(k);cache.set(k,r);if(cache.size>64)cache.delete(cache.keys().next().value);return r;}
function remember(point){
 const k=key(point.c);
 if(point.kind==='limit'){limits.add(k);if(limits.size>32)limits.delete(limits.values().next().value);cache.delete(k);}
 else if(point.landing&&point.c.im!==0){const v=M.verify(point.c,point.landing.period,point.landing.preperiod);if(v)put(k,M.phases(v));}
}
function result(c){
 if(!available(c))return {status:'unsupported',reason:'Quadratic Cartesian Julia views only.'};
 const k=key(c.seed);
 if(limits.has(k)||isJuliaAccumulation(2,c.seed.re,c.seed.im))return {status:'unresolved',reason:'Accumulation · no finite chaotic band count assigned.'};
 return cache.get(k)||put(k,M.inspect(c.seed));
}
function text(r){
 if(r.status==='intervals')return r.period+' chaotic band'+(r.period===1?'':'s')+' · numerical intervals · Lyapunov ≈ '+r.lyapunov.toPrecision(3);
 if(r.status==='postcritical')return r.period+' postcritical phases · finite samples (not intervals)';
 return r.reason||'No bands resolved.';
}
function transformed(c,z){return c.returnMap?Z.div(z,c.returnMap.scale):z;}
function groups(c){const r=result(c);return (r.bands||[]).map(b=>({...b,points:b.points.map(z=>transformed(c,z))}));}
function color(i){return i<8?colors[i]:'hsl('+((i*137.508)%360)+' 85% 66%)';}
function draw(g,c,project,{mini=false}={}){
 if(!enabled||!available(c))return;
 const r=result(c);if(!r.bands)return;
 const all=groups(c);g.save();g.lineCap='round';
 for(const b of all){
  const col=color(b.phase),ps=b.points.map(z=>project(z.re,z.im));
  if(!ps.length)continue;
  // Same phase colours on raw and normalized coordinates, on every panel.
  for(let pane=0;pane<ps[0].length;pane++){
   const p=ps[0][pane];if(!p)continue;
   g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();
   g.globalAlpha=selectedKey!==key(c.seed)||selected<0||selected===b.phase?1:.45;
   const dots=ps.map(a=>a[pane]).filter(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y));
   if(r.status==='intervals'&&dots.length===2){
    const [a,z]=dots;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(z.x,z.y);g.strokeStyle='#0c1724';g.lineWidth=mini?5:9;g.stroke();g.strokeStyle=col;g.lineWidth=mini?3:5;g.stroke();
    for(const q of dots){g.beginPath();g.arc(q.x,q.y,mini?1.9:3,0,Math.PI*2);g.fillStyle=col;g.fill();}
    if(!mini&&Math.hypot(a.x-z.x,a.y-z.y)>32){g.font='bold 11px system-ui';g.fillStyle=col;g.strokeStyle='#0c1724';g.lineWidth=3;const x=(a.x+z.x)/2,y=(a.y+z.y)/2-9;g.strokeText('B'+(b.phase+1),x,y);g.fillText('B'+(b.phase+1),x,y);}
   }else{
    for(const q of dots){g.beginPath();g.arc(q.x,q.y,mini?2:3.25,0,Math.PI*2);g.fillStyle=col;g.fill();g.strokeStyle='#101624';g.lineWidth=.8;g.stroke();}
   }
   g.restore();
  }
 }
 if(!mini){const p=project(0,0)[0];if(p){g.font='bold 11px system-ui';g.fillStyle='#f8fafc';g.strokeStyle='#0c1724';g.lineWidth=3;const label=r.status==='intervals'?r.period+' chaotic band'+(r.period===1?'':'s'):r.period+' postcritical phases · samples';g.strokeText(label,p.x0+10,p.y0+18);g.fillText(label,p.x0+10,p.y0+18);}}
 g.restore();
}
function toggle(v){enabled=!!v;selected=-1;revision++;needDraw=true;}
function mount(root){
 if(cfg.fractal!=='julia'||cfg.juliaPower!==2)return;
 const label=document.createElement('label'),input=document.createElement('input'),hint=document.createElement('small'),select=document.createElement('select'),focus=document.createElement('button');
 input.type='checkbox';input.id='chaotic-band-toggle';input.checked=enabled;
 label.append(input,' Chaotic bands / complex phases');hint.id='chaotic-band-status';hint.setAttribute('role','status');
 select.id='chaotic-band-select';select.setAttribute('aria-label','Select chaotic band or phase');
 focus.textContent='Focus selected band / phase';focus.id='chaotic-band-focus';focus.type='button';
 root.append(label,hint,select,focus);
 const refresh=()=>{
  const r=result(cfg);hint.textContent=text(r);select.replaceChildren(new Option('All bands / phases','-1'));
  for(const b of r.bands||[])select.add(new Option((r.status==='intervals'?'Band B':'Phase ')+(b.phase+1)+(r.status==='intervals'?' · width '+(b.hi-b.lo).toPrecision(4):''),String(b.phase)));
  if(selectedKey!==key(cfg.seed)||!r.bands?.some(b=>b.phase===selected))selected=-1;
  select.value=String(selected);select.hidden=!enabled||!r.bands;focus.hidden=select.hidden;focus.disabled=selected<0;
 };
 input.onchange=()=>{toggle(input.checked);refresh();};select.onchange=()=>{selected=+select.value;selectedKey=key(cfg.seed);revision++;needDraw=true;focus.disabled=selected<0;};
 focus.onclick=()=>{
  const b=groups(cfg).find(b=>b.phase===selected);if(!b?.points.length)return;
  const xx=b.points.map(z=>z.re),yy=b.points.map(z=>z.im),lo=Math.min(...xx),hi=Math.max(...xx),bot=Math.min(...yy),top=Math.max(...yy);
  const span=Math.max(hi-lo,(top-bot)*Wd/Hd,view.w*1e-5,1e-12);
  window.closeViewerPanel();cancelSpatialCameraMotion();applyConfig(clone(cfg),{...view,cx:(lo+hi)/2,cy:(bot+top)/2,w:2.4*span});
 };
 refresh();
}
window.ChaoticBandOverlay={available,result,groups,draw,mount,toggle,remember,revision:()=>revision,enabled:()=>enabled};
})();

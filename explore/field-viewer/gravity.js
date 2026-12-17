(function(){'use strict';
// Gravitational field mode of the Field Viewer (Newtonian, phase 1). Physics lives in gravity-engine.js.
const $=id=>document.getElementById(id),M=GravityField,N=240;
const canvas=$('field'),overlay=$('overlay');
let camera={cx:0,cy:0,w:8},sim=null,snapshot=null,selected=-1,playing=false,lastFrame=0,probe=null,lineCache={key:'',lines:[],at:0},equipCache={key:'',segs:[]};
let throwDrag=null,velDrag=false,drag=null,pinch=null;const pointers=new Map();
const SPEED={sun:.25,earth:.25,binary:.25,unequal:.5,trojans:2,figure8:.1,dust:.4,collapse:.3,empty:.25};

// ---- world state ----
function load(id){
 const P=M.preset(id)||M.preset('empty');sim=M.create(P.bodies,P.particles);snapshot=clone(sim);camera={cx:0,cy:0,w:P.width};selected=sim.b.length?0:-1;
 $('speed').value=Math.log10(SPEED[id]||.25).toFixed(2);probe=null;stop();invalidate();refreshUI();draw();
}
function clone(s){return {bodies:s.b.map(b=>({x:b.x,y:b.y,m:b.m,radius:b.radius,vx:b.vx,vy:b.vy,pinned:b.pinned,name:b.name})),particles:s.p.map(p=>({x:p.x,y:p.y,vx:p.vx,vy:p.vy}))}}
// Rebuild after an edit: keeps positions and velocities, restarts the energy reference.
function rebuild(){const c=clone(sim),t=sim.t;sim=M.create(c.bodies,c.particles);sim.t=t;invalidate()}
function invalidate(){lineCache.key='';equipCache.key=''}
function stop(){playing=false;$('motionPlay').textContent='▶ Release'}

// ---- UI ----
function label(b,i){return (b.name||'Mass '+(i+1))+' · '+fmtMass(b.m)}
function fmtMass(m){return (m>=.01?m.toPrecision(3):m.toExponential(2))+' M☉'}
function refreshUI(){
 const sel=$('bodySelect');sel.innerHTML='';sim.b.forEach((b,i)=>{const o=document.createElement('option');o.value=i;o.textContent=label(b,i);sel.appendChild(o)});
 if(selected>=sim.b.length)selected=sim.b.length-1;sel.value=selected;
 const b=sim.b[selected],dis=!b;for(const id of ['bodyMass','bodyRadius','bodyX','bodyY','bodyPinned','removeBody'])$(id).disabled=dis;
 if(b){$('bodyMass').value=+b.m.toPrecision(6);$('bodyRadius').value=+b.radius.toPrecision(4);$('bodyX').value=+b.x.toFixed(3);$('bodyY').value=+b.y.toFixed(3);$('bodyPinned').checked=b.pinned}
 updateSpeed();updateReadouts();
}
function updateReadouts(){
 const b=sim.b[selected];
 if(b){const v=Math.hypot(b.vx,b.vy),f=M.sample(sim.b,b.x,b.y,selected);
  $('bodyVel').textContent='v = '+v.toFixed(3)+' AU/yr ('+(v*M.AU/M.YEAR/1e3).toFixed(2)+' km/s)';
  $('bodyReadout').textContent=label(b,selected)+' = '+(b.m*M.MSUN).toExponential(3)+' kg\nPull of the others at its centre: |g| = '+(f.g*M.ACC_SI).toExponential(3)+' m/s²'+(sim.b.length>1?'\nEscape speed from the others here: '+(Math.sqrt(-2*f.phi)).toFixed(3)+' AU/yr':'');}
 else{$('bodyVel').textContent='v = 0';$('bodyReadout').textContent=sim.b.length?'':'No masses. Choose “Place mass” and tap the map.'}
 const movers=sim.b.filter(b=>!b.pinned).length,e=M.energy(sim),lines=[];
 if(sim.t===0&&!playing)lines.push('Not moving yet · press Release');else lines.push((playing?'Moving':'Paused')+' · t = '+sim.t.toFixed(3)+' yr');
 if(movers>0&&sim.b.length>1&&e.E0!==0)lines.push('Energy drift (E − E₀)/|E₀| = '+((e.E-sim.E0)/Math.abs(sim.E0)).toExponential(2));
 if(movers>0)lines.push('Momentum ('+e.px.toExponential(2)+', '+e.py.toExponential(2)+') M☉·AU/yr');
 lines.push(sim.b.length+' masses · '+sim.p.length+' test particles'+(sim.absorbed?' · '+sim.absorbed+' absorbed':'')+(sim.merges?' · '+sim.merges+' mergers':''));
 $('motionReadout').textContent=lines.join('\n');$('motionTime').textContent='t = '+(sim.t<10?sim.t.toFixed(3):sim.t.toFixed(1))+' yr';
}
function updateSpeed(){const v=10**+$('speed').value;$('speedValue').textContent='Speed: '+(v<1?v.toFixed(2):v.toFixed(1))+' yr per second'}

document.querySelectorAll('nav [data-panel]').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('nav [data-panel]').forEach(b=>{const on=b===btn&&$(b.dataset.panel).hidden;$(b.dataset.panel).hidden=!on;b.classList.toggle('active',on)})});
$('preset').onchange=()=>load($('preset').value);
$('bodySelect').onchange=()=>{selected=+$('bodySelect').value;refreshUI();draw()};
function editSelected(fn){const b=sim.b[selected];if(!b)return;stop();fn(b);rebuild();refreshUI();draw()}
$('bodyMass').onchange=()=>{const m=+$('bodyMass').value;if(m>0)editSelected(b=>b.m=m);else refreshUI()};
$('bodyRadius').onchange=()=>{const r=+$('bodyRadius').value;if(r>0)editSelected(b=>b.radius=r);else refreshUI()};
$('bodyX').onchange=()=>editSelected(b=>b.x=+$('bodyX').value||0);$('bodyY').onchange=()=>editSelected(b=>b.y=+$('bodyY').value||0);
$('bodyPinned').onchange=()=>editSelected(b=>{b.pinned=$('bodyPinned').checked;if(b.pinned)b.vx=b.vy=0});
$('removeBody').onclick=()=>{if(selected<0)return;stop();sim.b.splice(selected,1);selected=Math.min(selected,sim.b.length-1);rebuild();refreshUI();draw()};
$('clearParticles').onclick=()=>{sim.p=[];updateReadouts();draw()};
for(const id of ['layer','palette','gain'])$(id).oninput=()=>draw();
for(const id of ['lines','linesPer','equip','arrows','trails'])$(id).onchange=()=>{invalidate();draw()};
$('speed').oninput=updateSpeed;
$('clean').onclick=()=>document.body.classList.toggle('clean');
$('home').onclick=()=>{camera={cx:0,cy:0,w:(M.preset($('preset').value)||{width:8}).width};cameraChanged()};
function zoom(f,ax,ay){const nw=Math.max(.02,Math.min(400,camera.w*f));if(ax!==undefined){camera.cx=ax+(camera.cx-ax)*nw/camera.w;camera.cy=ay+(camera.cy-ay)*nw/camera.w}camera.w=nw;cameraChanged()}
$('zoomIn').onclick=()=>zoom(.7);$('zoomOut').onclick=()=>zoom(1/.7);
canvas.onwheel=e=>{e.preventDefault();const [x,y]=worldAt(e);zoom(Math.exp(e.deltaY*.001),x,y)};
function cameraChanged(){invalidate();draw()}

// ---- motion ----
$('motionPlay').onclick=()=>{if(playing){stop();updateReadouts();return}if(sim.t===0)snapshot=clone(sim);playing=true;$('motionPlay').textContent='❚❚ Pause';lastFrame=performance.now();requestAnimationFrame(loop)};
$('motionStep').onclick=()=>{if(sim.t===0)snapshot=clone(sim);stop();advance(Math.max(.02,10**+$('speed').value/30));draw();refreshUI()};
$('motionReset').onclick=()=>{stop();if(snapshot){sim=M.create(snapshot.bodies,snapshot.particles)}selected=Math.min(Math.max(selected,0),sim.b.length-1);invalidate();refreshUI();draw()};
function advance(T){const nb=sim.b.length;M.advance(sim,T,{maxSteps:3000});
 for(const o of [...sim.b,...sim.p]){const t=o.trail||(o.trail=[[o.x,o.y]]),q=t[t.length-1];if(Math.hypot(o.x-q[0],o.y-q[1])>camera.w/400){t.push([o.x,o.y]);if(t.length>600)t.shift()}}
 if(sim.b.length!==nb){selected=Math.min(selected,sim.b.length-1);refreshUI()}equipCache.key='';}
function loop(now){if(!playing)return;const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;advance(dt*10**+$('speed').value);draw();updateReadouts();requestAnimationFrame(loop)}

// ---- pointer: tap, drag, pinch ----
function contentRect(){const r=canvas.getBoundingClientRect(),s=Math.min(r.width,r.height);return {left:r.left+(r.width-s)/2,top:r.top+(r.height-s)/2,s}}
function worldAt(e){const r=contentRect();return [camera.cx+((e.clientX-r.left)/r.s-.5)*camera.w,camera.cy-((e.clientY-r.top)/r.s-.5)*camera.w]}
function pickBody(x,y){let best=-1,bd=Infinity;sim.b.forEach((b,i)=>{const d=Math.hypot(b.x-x,b.y-y)-b.radius;if(d<bd){bd=d;best=i}});return bd<camera.w/25?best:-1}
const velScale=()=>6*Math.PI/camera.w;   // drag length (AU) → speed (AU/yr): a third of the view ≈ Earth's orbital speed
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)};drag=throwDrag=null;velDrag=false;return}
 const [x,y]=worldAt(e),act=$('action').value;
 if(act==='addMass'){const m=+$('newMass').value;if(!(m>0)||sim.b.length>=60)return;stop();sim.b.push({x,y,m,radius:M.defaultRadius(m),vx:0,vy:0,pinned:false,trail:[[x,y]]});selected=sim.b.length-1;rebuild();refreshUI();draw();return}
 if(act==='move'){const i=pickBody(x,y);if(i<0)return;stop();selected=i;drag={move:true};refreshUI();return}
 if(act==='throw'){throwDrag={x0:x,y0:y,x1:x,y1:y};draw();return}
 if(act==='velocity'){if(selected<0)return;stop();velDrag=true;setVelocity(x,y);return}
 drag={x:e.clientX,y:e.clientY,cx:camera.cx,cy:camera.cy,moved:false};
};
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch&&pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(d>0&&pinch.d>0){const [mx,my]=worldAt({clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2});zoom(pinch.d/d,mx,my)}pinch.d=d;return}
 const [x,y]=worldAt(e);
 if(throwDrag){throwDrag.x1=x;throwDrag.y1=y;draw();return}
 if(velDrag){setVelocity(x,y);return}
 if(drag&&drag.move){const b=sim.b[selected];if(b){b.x=x;b.y=y;b.trail=[[x,y]];rebuild();refreshUI();draw()}return}
 if(drag){const r=contentRect(),dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>6)drag.moved=true;if(drag.moved){camera.cx=drag.cx-dx/r.s*camera.w;camera.cy=drag.cy+dy/r.s*camera.w;cameraChanged()}}
};
canvas.onpointerup=canvas.onpointercancel=e=>{
 pointers.delete(e.pointerId);if(pinch){if(pointers.size<2)pinch=null;drag=null;return}
 if(throwDrag){const t=throwDrag,k=velScale();throwDrag=null;if(sim.p.length<400){sim.p.push({x:t.x0,y:t.y0,vx:(t.x1-t.x0)*k,vy:(t.y1-t.y0)*k,trail:[[t.x0,t.y0]]});M.accel(sim);updateReadouts()}draw();return}
 if(velDrag){velDrag=false;refreshUI();return}
 if(drag&&!drag.move&&!drag.moved){const [x,y]=worldAt(e),i=pickBody(x,y);if(i>=0){selected=i;probe=null;refreshUI()}else probe=[x,y];draw()}
 drag=null;
};
function setVelocity(x,y){const b=sim.b[selected];if(!b)return;const k=velScale();b.vx=(x-b.x)*k;b.vy=(y-b.y)*k;b.pinned=false;rebuild();updateReadouts();draw()}

// ---- drawing ----
function draw(){
 const layer=$('layer').value,palette=$('palette').value,gain=10**+$('gain').value,signed=layer==='gx'||layer==='gy';
 const style=palette==='auto'?(signed?'signed':layer==='g'?'cyan':'gold'):palette,values=new Float32Array(N*N),B=sim.b;
 const scale=layer==='depth'?24*M.PHI1:8*M.G;   // fixed physical scales (24 φ₁ and 8 G·M☉/AU²); the gain slider adjusts
 for(let j=0;j<N;j++){const y=camera.cy+(N/2-j-.5)*camera.w/N;for(let i=0;i<N;i++){const x=camera.cx+(i+.5-N/2)*camera.w/N,s=M.sample(B,x,y);values[j*N+i]=(layer==='depth'?-s.phi:layer==='gx'?s.gx:layer==='gy'?s.gy:s.g)/scale}}
 FieldRaster.paint(canvas,values,{style,gain});
 drawOverlay();
 const p=probe||[camera.cx,camera.cy],c=M.sample(B,p[0],p[1]);
 $('readout').textContent=(probe?'Point ('+p[0].toFixed(2)+', '+p[1].toFixed(2)+') AU':'Centre')+' · |g| '+(c.g*M.ACC_SI).toExponential(2)+' m/s² · φ '+(c.phi*M.PHI_SI).toExponential(2)+' J/kg · width '+camera.w.toFixed(2)+' AU'+(sim.b.length>12&&$('lines').checked?' · field lines shown for ≤ 12 masses':'');
}
function drawOverlay(){
 const r=contentRect(),st=canvas.parentElement.getBoundingClientRect(),dpr=Math.min(3,devicePixelRatio||1),S=Math.max(1,Math.round(r.s*dpr));
 Object.assign(overlay.style,{left:(r.left-st.left)+'px',top:(r.top-st.top)+'px',width:r.s+'px',height:r.s+'px'});
 if(overlay.width!==S){overlay.width=S;overlay.height=S}
 const ctx=overlay.getContext('2d'),u=S/240,px=(x,y)=>[(x-camera.cx)*S/camera.w+S/2,S/2-(y-camera.cy)*S/camera.w],B=sim.b;
 ctx.clearRect(0,0,S,S);ctx.lineCap='round';ctx.lineJoin='round';
 const view={x0:camera.cx-camera.w/2,x1:camera.cx+camera.w/2,y0:camera.cy-camera.w/2,y1:camera.cy+camera.w/2};
 if($('equip').checked&&B.length){
  const G=120,key=JSON.stringify([camera,B.map(b=>[b.x,b.y,b.m,b.radius])]);
  if(equipCache.key!==key){const W=G+1,g=new Float64Array(W*W);for(let j=0;j<=G;j++)for(let i=0;i<=G;i++)g[j*W+i]=M.sample(B,view.x0+i*camera.w/G,view.y1-j*camera.w/G).phi;
   equipCache={key,segs:M.potentialLevels(-8,6).map(lv=>M.contour(g,G,G,lv))}}
  ctx.strokeStyle='#8fb0ff80';ctx.lineWidth=.8*u;ctx.beginPath();
  for(const segs of equipCache.segs)for(const [a,b,c,d] of segs){ctx.moveTo(a*S/G,b*S/G);ctx.lineTo(c*S/G,d*S/G)}ctx.stroke();
 }
 if($('lines').checked&&B.length&&B.length<=12){
  const key=JSON.stringify([camera,$('linesPer').value,B.map(b=>[b.x,b.y,b.m,b.radius])]),now=performance.now();
  if(lineCache.key!==key&&(!playing||now-lineCache.at>150)){const pad=camera.w*.75;
   lineCache={key,at:now,lines:M.fieldLines(B,{perUnit:+$('linesPer').value,bounds:{x0:view.x0-pad,x1:view.x1+pad,y0:view.y0-pad,y1:view.y1+pad},maxLength:4*camera.w,hMax:camera.w/120})}}
  ctx.strokeStyle='#ffd27ab0';ctx.lineWidth=1*u;
  for(const l of lineCache.lines){ctx.beginPath();l.points.forEach(([x,y],k)=>{const [a,b]=px(x,y);k?ctx.lineTo(a,b):ctx.moveTo(a,b)});ctx.stroke();
   // Arrowhead halfway along: field lines point the way g points, into the mass.
   const pts=l.points,m=Math.floor(pts.length/2);if(pts.length>4){const [a,b]=px(...pts[m]),[c,d]=px(...pts[m+1]),ang=Math.atan2(d-b,c-a);ctx.beginPath();ctx.moveTo(a+5*u*Math.cos(ang),b+5*u*Math.sin(ang));ctx.lineTo(a+5*u*Math.cos(ang+2.5),b+5*u*Math.sin(ang+2.5));ctx.lineTo(a+5*u*Math.cos(ang-2.5),b+5*u*Math.sin(ang-2.5));ctx.closePath();ctx.fillStyle='#ffd27ad0';ctx.fill()}}
 }
 if($('arrows').checked&&B.length){
  const n=15,cell=S/n,gs=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=view.x0+(i+.5)*camera.w/n,y=view.y1-(j+.5)*camera.w/n,s=M.sample(B,x,y);gs.push([i,j,s])}
  const med=gs.map(q=>q[2].g).sort((a,b)=>a-b)[Math.floor(gs.length/2)]||1;
  ctx.strokeStyle='#eef3fac0';ctx.lineWidth=1*u;
  for(const [i,j,s] of gs){if(!(s.g>0))continue;const L=cell*.42*Math.min(1,Math.log1p(s.g/med)/Math.log1p(8)),cx=(i+.5)*cell,cy=(j+.5)*cell,ux=s.gx/s.g,uy=-s.gy/s.g;
   ctx.beginPath();ctx.moveTo(cx-ux*L,cy-uy*L);ctx.lineTo(cx+ux*L,cy+uy*L);ctx.moveTo(cx+ux*L,cy+uy*L);ctx.lineTo(cx+ux*L-3*u*(ux+uy*.6),cy+uy*L-3*u*(uy-ux*.6));ctx.moveTo(cx+ux*L,cy+uy*L);ctx.lineTo(cx+ux*L-3*u*(ux-uy*.6),cy+uy*L-3*u*(uy+ux*.6));ctx.stroke()}
 }
 if($('trails').checked){
  for(const [list,col] of [[B,'#ffd27a60'],[sim.p,'#79d4ff50']])for(const o of list){const t=o.trail;if(!t||t.length<2)continue;ctx.strokeStyle=col;ctx.lineWidth=1*u;ctx.beginPath();t.forEach(([x,y],k)=>{const [a,b]=px(x,y);k?ctx.lineTo(a,b):ctx.moveTo(a,b)});const [a,b]=px(o.x,o.y);ctx.lineTo(a,b);ctx.stroke()}
 }
 ctx.fillStyle='#79d4ff';for(const p of sim.p){const [a,b]=px(p.x,p.y);ctx.beginPath();ctx.arc(a,b,1.6*u,0,2*Math.PI);ctx.fill()}
 B.forEach((b,i)=>{const [a,c]=px(b.x,b.y),R=Math.max(b.radius*S/camera.w,(2.5+Math.max(0,Math.log10(b.m*1e6))*.6)*u);
  ctx.beginPath();ctx.arc(a,c,R,0,2*Math.PI);ctx.fillStyle=b.pinned?'#ffb35c':'#ffe7a8';ctx.fill();
  if(i===selected){ctx.strokeStyle='#79d4ff';ctx.lineWidth=1.5*u;ctx.beginPath();ctx.arc(a,c,R+3*u,0,2*Math.PI);ctx.stroke()}
  if(b.vx||b.vy){const k=1/velScale(),[e,f]=px(b.x+b.vx*k,b.y+b.vy*k);ctx.strokeStyle='#79d4ff90';ctx.lineWidth=1*u;ctx.beginPath();ctx.moveTo(a,c);ctx.lineTo(e,f);ctx.stroke()}});
 if(throwDrag){const [a,b]=px(throwDrag.x0,throwDrag.y0),[c,d]=px(throwDrag.x1,throwDrag.y1),v=Math.hypot(throwDrag.x1-throwDrag.x0,throwDrag.y1-throwDrag.y0)*velScale();
  ctx.strokeStyle='#79d4ff';ctx.lineWidth=1.5*u;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();ctx.fillStyle='#79d4ff';ctx.font=(11*u)+'px system-ui';ctx.fillText(v.toFixed(2)+' AU/yr',c+4*u,d-4*u)}
 if(probe){const [a,b]=px(...probe);ctx.strokeStyle='#ffffffc0';ctx.lineWidth=1*u;ctx.beginPath();ctx.moveTo(a-6*u,b);ctx.lineTo(a+6*u,b);ctx.moveTo(a,b-6*u);ctx.lineTo(a,b+6*u);ctx.stroke()}
}
addEventListener('resize',()=>drawOverlay());
load($('preset').value);
})();

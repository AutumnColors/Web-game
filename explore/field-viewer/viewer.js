'use strict';
(()=>{
const $=id=>document.getElementById(id),canvas=$('field'),N=canvas.width;
const overlay=$('overlay'),overlayCache={};let probe=[],probing=false,probeResult=null;
let conductors=[],condSys=null,condSol=null,condSel=-1,world=0,gauss=null,gaussing=false,gaussResult=null,platePending=null;
const src=()=>condSol?condSol.sources:charges;let fastField=null;const fast=(x,y)=>fastField?fastField(x,y):ElectrostaticField.sample(charges,x,y);
function solveWorld(rebuild){
 if(rebuild)condSys=conductors.length?ConductorField.build(conductors,{fine:$('conductorFine').checked}):null;
 condSol=condSys?ConductorField.solve(condSys,charges):null;fastField=condSol?ConductorField.fastSampler(charges,condSol):null;world++;probeResult=null;gaussResult=null;
 if(condSol)condSol.error=ConductorField.surfaceError(condSys,condSol);
}
let drawPending=false;function requestDraw(){if(drawPending)return;drawPending=true;requestAnimationFrame(()=>{drawPending=false;draw()})}
let radMode=false,rad=null,handTarget=null,handDown=false;
let camera={cx:0,cy:0,w:16},model,t=0,playing=false,last=0,optical=false,optics=null,cache=null,chargeMode=false,charges=[],selected=-1;
function stop(){playing=false;$('play').textContent='▶ Play'}
function setup(){
 if(radMode){setupRadiation();return}
 if(chargeMode){setupCharges();return}
 $('timeControls').hidden=false;$('motionControls').hidden=true;pauseMotion(true);$('chargeButton').hidden=true;$('currentButton').hidden=true;$('radButton').hidden=true;$('time').hidden=false;$('coord').disabled=false;$('playbackSettings').hidden=false;stop();t=0;let mode=$('seed').value;
 camera={cx:0,cy:0,w:optical?25:16};cache=null;
 if(optical){$('gain').value='.8';$('layer').value='U';optics=OpticalField.create();$('time').max=1;$('time').step=.005;$('coord').value='cartesian';$('coord').disabled=true}
 else{$('gain').value='0';let d=+$('separation').value/2,signs={two:[1,1],twoNegative:[-1,-1],opposite:[1,-1],reverse:[-1,1]};model=FieldEngine.create({seeds:mode==='one'||mode==='negative'?[{x:0,y:0,a:mode==='one'?1:-1}]:[{x:-d,y:0,a:signs[mode][0]*.5},{x:d,y:0,a:signs[mode][1]*.5}]});$('time').max=6;$('time').step=.025;$('coord').disabled=false}
 $('layer').querySelector('[value=U]').textContent=optical?'Relative intensity':'Energy density';
 for(const o of $('layer').options)o.disabled=optical?['B','S','potential','Ex','Ey','Bz','Erad'].includes(o.value):['phase','potential','Ex','Ey','Bz','Erad'].includes(o.value);$('layer').querySelector('[value=E]').textContent='Electric field';
 if($('layer').selectedOptions[0].disabled)$('layer').value='E';
 $('description').textContent=optical?'810 nm · 0.62 mm separation · 0.13 mm slit width · 1.52 m lens. Scalar paraxial Maxwell limit; detector averages over 0.70 mm. Play reveals the stationary optical field along the apparatus, not a photon trajectory. Optical phase is separately adjustable. Longitudinal axis is stretched independently; only electric amplitude, phase and relative intensity are available.':'Source-free Maxwell TE field, c = 1, periodic square of side 16. Physical time in normalized units. No renormalization.';
 $('initialOptions').hidden=optical;$('experimentOptions').hidden=!optical;$('detectorButton').hidden=!optical;$('viewerTitle').textContent=optical?'Double slit · calibrated':'Electromagnetic field · Explore';$('time').setAttribute('aria-label',optical?'Propagation distance':'Physical time');
 if(optical)drawDetector();draw();
}
function drawDetector(){
 const c=$('detectorPlot'),ctx=c.getContext('2d'),w=c.width,h=c.height,xs=Array.from({length:w},(_,i)=>(i+.5-w/2)*25/w),a=xs.map(optics.detector),b=xs.map(optics.detectorReference),ma=Math.max(...a),mb=Math.max(...b);
 ctx.fillStyle='#080c18';ctx.fillRect(0,0,w,h);
 for(const [v,m,col] of [[a,ma,'#eebd64'],[b,mb,'#79baff']]){ctx.strokeStyle=col;ctx.beginPath();v.forEach((y,i)=>i?ctx.lineTo(i,h-4-(h-8)*y/m):ctx.moveTo(i,h-4-(h-8)*y/m));ctx.stroke()}
 let rms=Math.sqrt(a.reduce((q,v,i)=>q+(v/ma-b[i]/mb)**2,0)/w);$('detectorStats').textContent='Fringe spacing 1.986 mm · numerical/reference RMS '+(rms*100).toFixed(4)+'%';
}
function opticalCache(){
 if(cache)return cache;let a=new Float32Array(N*N*3),p=optics.p;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let x=camera.cx+(i+.5-N/2)*camera.w/N,z=p.length/2-camera.cy*p.length/25+(j+.5-N/2)*camera.w/N*p.length/25;let paths=optics.paths(x,z),q=paths[0],r=paths[1]||[0,0],o=(j*N+i)*3;a[o]=q[0]+r[0];a[o+1]=q[1]+r[1];a[o+2]=optics.intensity(paths)}
 return cache=a;
}
function vacuumTile(f){
 let a=model.tile(f,camera,N,N),coord=$('coord').value;if(coord==='cartesian')return a;
 let b=new Float32Array(a.length);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let [x,y]=FieldRaster.coordinates(camera,N,N,i,j,coord),u=Math.max(0,Math.min(N-1,(x-camera.cx)*N/camera.w+N/2-.5)),v=Math.max(0,Math.min(N-1,N/2-.5-(y-camera.cy)*N/camera.w)),ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy;for(let k=0;k<3;k++){let at=(x,y)=>a[(y*N+x)*3+k],x1=Math.min(N-1,ix+1),y1=Math.min(N-1,iy+1);b[(j*N+i)*3+k]=(1-fy)*((1-fx)*at(ix,iy)+fx*at(x1,iy))+fy*((1-fx)*at(ix,y1)+fx*at(x1,y1))}}
 return b;
}
function draw(){
 if(radMode){drawRadiation();return}
 if(chargeMode){drawCharges();return}
 overlay.hidden=true;
 const layer=$('layer').value,palette=$('palette').value,gain=10**+$('gain').value,values=new Float32Array(N*N);let f=optical?null:model.frame(t),a=optical?opticalCache():vacuumTile(f);
 for(let i=0;i<values.length;i++){
 let e=a[3*i],bx=a[3*i+1],by=a[3*i+2];
 if(optical){let angle=2*Math.PI*(+$('opticalPhase').value);values[i]=layer==='phase'?Math.atan2(bx,e)-angle:layer==='U'?by:e*Math.cos(angle)+bx*Math.sin(angle)}
 else{let b=Math.hypot(bx,by);values[i]=layer==='E'?e:layer==='B'?b:layer==='S'?Math.abs(e)*b:(e*e+b*b)/2}
 }
 FieldRaster.paint(canvas,values,{style:palette==='auto'?(layer==='E'?'signed':layer==='B'?'cyan':layer==='phase'?'phase':'gold'):palette,gain});
 if(optical){let c=canvas.getContext('2d'),p=optics.p,row=N/2+(t*p.length-p.length/2+camera.cy*p.length/25)*N/(camera.w*p.length/25),y=Math.max(0,Math.min(N,row));c.fillStyle='#080c18';c.fillRect(0,y,N,N-y);let lens=N/2+(camera.cy*p.length/25)*N/(camera.w*p.length/25);if(lens>=0&&lens<=y){c.strokeStyle='#a7b5ce';c.setLineDash([4,4]);c.beginPath();c.moveTo(0,lens);c.lineTo(N,lens);c.stroke();c.setLineDash([])}let slitRow=N/2+(-p.length/2+camera.cy*p.length/25)*N/(camera.w*p.length/25);if(slitRow>=-1&&slitRow<=N){c.fillStyle='#a7b5ce';for(let i=0;i<N;i++){let x=camera.cx+(i+.5-N/2)*camera.w/N;if(Math.abs(x-p.d/2)>p.b/2&&Math.abs(x+p.d/2)>p.b/2)c.fillRect(i,slitRow,1,3)}}c.strokeStyle='#fff';c.beginPath();c.moveTo(0,y);c.lineTo(N,y);c.stroke()}
 $('timeValue').textContent=optical?(t*optics.p.length/1000).toFixed(3)+' m':t.toFixed(2);$('time').value=t;
 $('readout').textContent=optical?'Paraxial field · x span '+camera.w.toFixed(2)+' mm · envelope phase (carrier omitted)':'Maxwell TE · Energy '+model.energy(f).toFixed(6)+' · Width '+camera.w.toFixed(2);
}
function time(v){let nt=Math.max(0,Math.min(+$('time').max,v));if(radMode&&rad&&rad.hand)advanceHand(t,nt);t=nt;draw()}
$('chooseEM').onclick=()=>{$('chooser').hidden=true;$('fieldMenu').hidden=false};$('menuBack').onclick=()=>{$('fieldMenu').hidden=true;$('chooser').hidden=false};
function open(isExperiment){chargeMode=false;radMode=false;optical=isExperiment;if(!optical){$('seed').value=$('startingField').value;$('layer').value='E';}$('fieldMenu').hidden=true;$('viewer').hidden=false;for(const q of document.querySelectorAll('.options'))q.hidden=true;setup()}
$('openCharges').onclick=()=>{chargeMode=true;radMode=false;$('radButton').hidden=true;$('time').hidden=false;optical=false;$('fieldMenu').hidden=true;$('viewer').hidden=false;for(const q of document.querySelectorAll('.options'))q.hidden=true;setupCharges();$('chargePanel').hidden=false};$('openExplore').onclick=()=>open(false);$('openDoubleSlit').onclick=()=>open(true);$('back').onclick=()=>{stop();pauseMotion(true);$('viewer').hidden=true;$('fieldMenu').hidden=false;document.body.classList.remove('clean')};
$('play').onclick=()=>{if(playing){stop();if(radMode)draw();return}if(t>=+$('time').max)t=0;playing=true;last=0;$('play').textContent='Ⅱ Pause';requestAnimationFrame(loop)};
function loop(now){if(!playing)return;if(!last||now-last>65){last=now;time(t+(optical?.015:radMode?.2:.05)*+$('speed').value)}if(t>=+$('time').max)stop();else requestAnimationFrame(loop)}
$('step').onclick=()=>{stop();time(t+(optical?.025:radMode?.25:.1))};$('reset').onclick=()=>{stop();if(radMode&&rad&&rad.hand){setupRadiation();return}time(0)};$('time').oninput=()=>{stop();time(+$('time').value)};$('seed').onchange=()=>{$('startingField').value=$('seed').value;setup()};$('separation').onchange=setup;$('opticalPhase').oninput=draw;
for(let id of ['layer','palette','coord','gain'])$(id).oninput=draw;
for(let b of document.querySelectorAll('[data-panel]'))b.onclick=()=>{let panel=$(b.dataset.panel),show=panel.hidden;for(let q of document.querySelectorAll('.options'))q.hidden=true;panel.hidden=!show};
function cameraChanged(){cache=null;chargeMode?requestDraw():draw()}
$('home').onclick=()=>{camera={cx:0,cy:0,w:radMode?10:chargeMode?8:optical?25:16};cameraChanged()};function zoom(f){camera.w=Math.max(.1,Math.min(optical?50:32,camera.w*f));cameraChanged()}$('zoomIn').onclick=()=>zoom(.7);$('zoomOut').onclick=()=>zoom(1/.7);canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
let drag=null,velDrag=false;canvas.onpointerdown=e=>{if(radMode&&rad&&rad.hand){canvas.setPointerCapture(e.pointerId);handDown=true;handTarget=worldAt(e);if(!playing)$('play').click();return}const act=chargeMode?$('chargeAction').value:'';if(act==='ampere'){canvas.setPointerCapture(e.pointerId);amping=true;ampPath=[worldAt(e)];ampResult=null;drawOverlay();return}if(act==='velocity'){if(selected<0)return;pauseMotion();canvas.setPointerCapture(e.pointerId);velDrag=true;setVelocity(e);return}if(act==='gauss'||act==='addPlate'){canvas.setPointerCapture(e.pointerId);let p=worldAt(e);if(act==='gauss'){gaussing=true;gauss={x:p[0],y:p[1],r:camera.w/40};gaussResult=null}else platePending={x0:p[0],y0:p[1],x1:p[0],y1:p[1]};drawOverlay();return}if(chargeMode&&$('chargeAction').value==='probe'){canvas.setPointerCapture(e.pointerId);probing=true;probe=[worldAt(e)];probeResult=null;drawCharges();return}if(chargeMode&&$('chargeAction').value!=='pan'){chargeTap(e);return}canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};canvas.onpointermove=e=>{if(handDown){handTarget=worldAt(e);return}if(amping){let p=worldAt(e),q=ampPath[ampPath.length-1];if(Math.hypot(p[0]-q[0],p[1]-q[1])>camera.w/300){ampPath.push(p);ampResult=null;drawOverlay();updateMagnetReadout()}return}if(velDrag){setVelocity(e);return}if(gaussing){let p=worldAt(e);gauss.r=Math.max(camera.w/80,Math.hypot(p[0]-gauss.x,p[1]-gauss.y));gaussResult=ElectrostaticField.gaussFlux(src(),gauss.x,gauss.y,gauss.r,{n:24});drawOverlay();updateGauss(true);return}if(platePending){let p=worldAt(e);platePending.x1=p[0];platePending.y1=p[1];drawOverlay();return}if(probing){let p=worldAt(e),q=probe[probe.length-1];if(Math.hypot(p[0]-q[0],p[1]-q[1])>camera.w/300){probe.push(p);probeResult=null;drawOverlay();updateProbe()}return}if(!drag)return;let s=camera.w/contentRect().s;camera.cx-=(e.clientX-drag.x)*s;camera.cy+=(e.clientY-drag.y)*s;drag={x:e.clientX,y:e.clientY};cameraChanged()};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;handDown=false;if(amping){amping=false;let a=ampPath[0],b=ampPath[ampPath.length-1],len=ampPath.reduce((t,p,i)=>i?t+Math.hypot(p[0]-ampPath[i-1][0],p[1]-ampPath[i-1][1]):0,0);if(ampPath.length>8&&Math.hypot(a[0]-b[0],a[1]-b[1])<camera.w/25&&len>camera.w/8)ampPath.push([a[0],a[1]]);ampResult=null;drawOverlay();updateMagnetReadout();return}if(velDrag){velDrag=false;refreshCharges();return}if(gaussing){gaussing=false;gaussResult=null;drawOverlay();updateGauss();return}if(platePending){let c=platePending,L=Math.hypot(c.x1-c.x0,c.y1-c.y0);platePending=null;if(L>=.3&&conductors.length<4){conductors.push({type:'plate',...c,h:L,mode:'grounded'});condSel=conductors.length-1;solveWorld(true);refreshConductorUI()}drawCharges();return}if(!probing)return;probing=false;let a=probe[0],b=probe[probe.length-1],len=probe.reduce((t,p,i)=>i?t+Math.hypot(p[0]-probe[i-1][0],p[1]-probe[i-1][1]):0,0);if(probe.length>8&&Math.hypot(a[0]-b[0],a[1]-b[1])<camera.w/25&&len>camera.w/8)probe.push([a[0],a[1]]);probeResult=null;drawCharges()};
$('capture').onclick=()=>{let a=document.createElement('a'),src=canvas;if(chargeMode&&!overlay.hidden){src=document.createElement('canvas');src.width=src.height=overlay.width;let x=src.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(canvas,0,0,src.width,src.height);x.drawImage(overlay,0,0)}a.download=chargeMode?'charge-world.png':'field-t'+t.toFixed(2)+'.png';a.href=src.toDataURL();a.click()};$('clean').onclick=()=>document.body.classList.add('clean');canvas.ondblclick=()=>document.body.classList.remove('clean');
function setupCharges(){
 stop();camera={cx:0,cy:0,w:8};$('coord').disabled=false;$('coord').value='cartesian';$('gain').value=0;$('palette').value='auto';$('layer').value='E';$('layer').querySelector('[value=E]').textContent='Electric field magnitude';$('layer').querySelector('[value=U]').textContent='Energy density';
 for(const o of $('layer').options)o.disabled=!['E','potential','Ex','Ey','U','B','Bz'].includes(o.value);
 $('timeControls').hidden=true;$('motionControls').hidden=false;$('chargeButton').hidden=false;$('currentButton').hidden=false;$('radButton').hidden=true;$('playbackSettings').hidden=true;$('detectorButton').hidden=true;$('initialOptions').hidden=true;$('experimentOptions').hidden=true;
 $('viewerTitle').textContent='Charge World';$('description').textContent='Electrostatics: exact Coulomb superposition of stationary, uniformly charged spheres (radius 0.1 cm). A 2D slice of a 3D field; positions in cm, charges fixed at ±e (1.602176634 × 10⁻¹⁹ C). The finite sphere is a visualization model, not the physical size of an elementary particle. Editing sources recomputes a static equilibrium, not causal time evolution. Field lines are exact 3D lines (every source lies in this plane, so E has no z-part here), traced with RK4; their spacing in a slice does not show |E|. Equipotentials: 0 and ±2ᵏ V₁ for k = −3…3, where V₁ = 1.44 × 10⁻⁷ V is the potential of one e at 1 cm. The work meter integrates E·dl with Simpson’s rule and compares it with V(a) − V(b). Gauss sphere: the flux of E through a 3D sphere (Gauss–Legendre quadrature) against the exactly enclosed charge over ε₀. Conductors: thin metal shells and plates solved as 3D surfaces with the boundary-element method; each surface is split into small patches whose charges make it one equipotential. Outline colour shows surface charge (gold +, blue −); its measured equipotential error is shown. Motion: Newtonian, Coulomb force only (quasi-static limit), velocity-Verlet with an adaptive step. Magnetic forces between moving charges, radiation and relativity are neglected; their size, about (v/c)², is shown live and is near 10⁻¹² here. Overlapping charge spheres pass through each other (a model artifact). A charge touching a conductor is absorbed. Currents: exact Biot–Savart fields of straight wires through the plane and of loops lying in it (elliptic integrals); wire field lines are contours of the vector potential A_z, so their density shows |B|. Moving charges feel q v × B; the step splits off an exact rotation so magnetic forces do no work.';
 probe=[];probeResult=null;gauss=null;gaussResult=null;invalidateMotion();snapshot=null;{let id=$('chargePreset').value,MV=ChargeMotion.presets(ElectrostaticField.V1)[id],P=ConductorField.presets(ElectrostaticField.V1)[id];magnet={wires:[],loops:[],bUniform:0};ampPath=null;ampResult=null;curSel=-1;let MG=MagnetField.presets()[id];if(MV){let w=MV.make();charges=w.charges.map(c=>({vx:0,vy:0,pinned:false,...c}));conductors=w.conductors;if(w.magnet)magnet=structuredClone(w.magnet);camera={...MV.view};$('motionSpeed').value=MV.speed}else if(MG){charges=[];conductors=[];magnet=structuredClone({wires:MG.wires,loops:MG.loops,bUniform:MG.bUniform});ampPath=MG.ampere?MG.ampere.map(q=>q.slice()):null;$('layer').value=MG.loops.length?'Bz':'B'}else if(P){charges=P.charges.map(c=>({x:c.x,y:c.y,q:c.s*ElectrostaticField.UNIT_NC}));conductors=structuredClone(P.conductors)}else{charges=ElectrostaticField.elementaryPreset($('chargePreset').value);conductors=[]}}condSel=conductors.length?0:-1;curSel=magnet.wires.length+magnet.loops.length?0:-1;solveWorld(true);refreshConductorUI();refreshCurrentUI();selected=charges.length?0:-1;refreshCharges();
}
function refreshCharges(keepMotion){if(!keepMotion)invalidateMotion();probeResult=null;if(conductors.length)solveWorld(false);else{condSys=condSol=fastField=null;world++;gaussResult=null}
 let s=$('chargeSelect');s.replaceChildren();charges.forEach((c,i)=>{let o=document.createElement('option');o.value=i;o.textContent=(i+1)+' · '+(c.q>0?'+e':'−e')+' @ '+c.x.toFixed(2)+', '+c.y.toFixed(2)+(c.pinned?' · pinned':'');s.append(o)});
 if(charges.length){selected=Math.max(0,Math.min(charges.length-1,selected));s.value=selected;$('chargeValue').textContent=charges[selected].q>0?'+e':'−e';$('chargeX').value=charges[selected].x.toFixed(3);$('chargeY').value=charges[selected].y.toFixed(3);let fs=ElectrostaticField.sample(src(),charges[selected].x,charges[selected].y,0,selected),qq=charges[selected].q*1e-9,f={x:qq*fs.ex,y:qq*fs.ey};$('forceReadout').textContent='Center probe force: ('+f.x.toExponential(3)+', '+f.y.toExponential(3)+') N'}
 else{selected=-1;$('forceReadout').textContent='No charges'}
 if(selected<0)$('chargeValue').textContent='—';$('chargeX').disabled=selected<0;$('chargeY').disabled=selected<0;$('removeCharge').disabled=selected<0;$('chargePinned').disabled=selected<0;$('chargePinned').checked=selected>=0&&!!charges[selected].pinned;$('chargeVel').textContent=selected<0?'':velText(charges[selected]);draw();
}
function drawCharges(){
 let M=ElectrostaticField,layer=$('layer').value,coord=$('coord').value,values=new Float32Array(N*N),gain=10**+$('gain').value,palette=$('palette').value,style=palette==='auto'?(['potential','Ex','Ey'].includes(layer)?'signed':'gold'):palette;
 const S=src();let scale=layer==='potential'?M.V0*M.UNIT_NC:layer==='U'?M.U0*M.UNIT_NC**2:M.E0*M.UNIT_NC;
 const mag=layer==='B'||layer==='Bz';if(mag){scale=MagnetField.B1;style=palette==='auto'?(layer==='Bz'?'signed':'cyan'):palette}
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let [x,y]=FieldRaster.coordinates(camera,N,N,i,j,coord);if(mag){let b=MagnetField.field(magnet,x,y);values[j*N+i]=(layer==='Bz'?b.bz:b.B)/scale;continue}let s=fast(x,y);values[j*N+i]=(layer==='potential'?s.V:layer==='Ex'?s.ex:layer==='Ey'?s.ey:layer==='U'?s.U:s.E)/scale}
 FieldRaster.paint(canvas,values,{style,gain});
 drawOverlay();updateProbe();
 let c=M.sample(S,camera.cx,camera.cy);$('readout').textContent=(motion?'Moving · t '+fmtTime(motion.t)+' · ':'Static · ')+(mag?'center |B| '+MagnetField.field(magnet,camera.cx,camera.cy).B.toExponential(2)+' T':'center |E| '+c.E.toExponential(2)+' V/m · V '+c.V.toExponential(2)+' V')+' · width '+camera.w.toFixed(2)+' cm';
}
function chargeTap(e){let [x,y]=worldAt(e),a=$('chargeAction').value;
 if(a==='wireOut'||a==='wireIn'||a==='loopAdd'){if(magnet.wires.length+magnet.loops.length>=12)return;if(a==='loopAdd'){magnet.loops.push({x,y,R:Math.max(.3,+$('loopR').value||2),I:1});curSel=magnet.wires.length+magnet.loops.length-1}else{magnet.wires.push({x,y,I:a==='wireOut'?1:-1});curSel=magnet.wires.length-1}magnetChanged();return}
 if(a==='addSphere'){if(conductors.length>=4)return;conductors.push({type:'sphere',x,y,r:Math.max(.2,+$('newConductorSize').value||1),mode:'grounded'});condSel=conductors.length-1;solveWorld(true);refreshConductorUI();drawCharges();return}
 if(a==='move'){if(selected<0)return;charges[selected].x=x;charges[selected].y=y}
 else {if(charges.length>=32)return;charges.push({x,y,q:(a==='addPositive'?1:-1)*ElectrostaticField.UNIT_NC,vx:0,vy:0,pinned:false});selected=charges.length-1}
 refreshCharges();
}
$('chargePreset').onchange=setupCharges;$('resetCharges').onclick=setupCharges;$('chargeSelect').onchange=()=>{selected=+$('chargeSelect').value;refreshCharges(true)};

for(const [id,axis] of [['chargeX','x'],['chargeY','y']])$(id).onchange=()=>{if(selected<0)return;let v=+$(id).value;if(Number.isFinite(v)){charges[selected][axis]=v;refreshCharges()}};
$('removeCharge').onclick=()=>{if(selected>=0){charges.splice(selected,1);refreshCharges()}};
$('chargeArrows').onchange=draw;$('chargeLines').onchange=draw;$('linesPerCharge').onchange=draw;$('chargeEquip').onchange=draw;
function updateGauss(rough){
 const M=ElectrostaticField,out=$('gaussReadout');if(!gauss){out.textContent='No Gauss sphere yet';return}
 if(!gaussResult)gaussResult=M.gaussFlux(src(),gauss.x,gauss.y,gauss.r);let g=gaussResult,qe=g.enclosed/M.UNIT_NC,diff=Math.abs(g.flux-g.expected),scale=Math.max(Math.abs(g.expected),1e-3*M.UNIT_NC*1e-9/M.EPS0);
 out.textContent=['Centre ('+gauss.x.toFixed(2)+', '+gauss.y.toFixed(2)+') cm · radius '+gauss.r.toFixed(3)+' cm','Flux Φ = ∮E·dA = '+fmt(g.flux,'V·m'),'Q_enc/ε₀ = '+fmt(g.expected,'V·m'),'Enclosed charge '+(Math.abs(qe)<5e-4?'0':qe.toFixed(3))+' e'+(conductors.length?' (free + induced)':''),(rough?'Dragging: coarse quadrature':'Agreement '+(diff/scale).toExponential(1)+' relative · '+g.nTheta+'×'+2*g.nTheta+' points')].join('\n');
}
function refreshConductorUI(){
 const sel=$('conductorSelect');sel.replaceChildren();const names={grounded:'grounded',voltage:'held at V',floating:'isolated'};
 conductors.forEach((c,i)=>{let o=document.createElement('option');o.value=i;o.textContent=(i+1)+' · '+(c.type==='sphere'?'shell r '+c.r.toFixed(2):'plate '+Math.hypot(c.x1-c.x0,c.y1-c.y0).toFixed(2))+' cm · '+names[c.mode];sel.append(o)});
 const has=condSel>=0&&condSel<conductors.length;if(!has)condSel=conductors.length?0:-1;
 for(const id of ['conductorMode','conductorV','conductorQ','conductorSize','removeConductor'])$(id).disabled=condSel<0;
 if(condSel<0)return;sel.value=condSel;const c=conductors[condSel];$('conductorMode').value=c.mode;
 $('conductorV').value=c.mode==='voltage'?+(c.V/ElectrostaticField.V1).toFixed(3):0;$('conductorV').disabled=c.mode!=='voltage';
 $('conductorQ').value=c.mode==='floating'?+((c.Q||0)/ElectrostaticField.UNIT_NC).toFixed(3):0;$('conductorQ').disabled=c.mode!=='floating';
 $('conductorSize').value=(c.type==='sphere'?c.r:c.h).toFixed(2);
}
function updateConductorReadout(){
 const M=ElectrostaticField,out=$('conductorReadout');if(!condSol){out.textContent='No conductors';return}
 const L=condSol.conductors.map((r,k)=>(k+1)+': Q = '+(r.Q/M.UNIT_NC).toFixed(3)+' e · V = '+(r.V/M.V1).toFixed(3)+' V₁ ('+fmt(r.V,'V')+')');
 const v=conductors.filter(c=>c.mode==='voltage');if(conductors.length===2&&v.length===2&&v[0].V!==v[1].V&&!charges.length){let a=condSol.conductors[0],b=condSol.conductors[1];L.push('Capacitance C = Q/ΔV = '+fmt(ConductorField.capacitance(a.Q,a.V-b.V)*1e12,'pF'))}
 L.push('Surface equipotential error '+(condSol.error*100).toFixed(1)+'% of the potential scale ('+condSys.patches.length+' patches'+(condSys.fine?', high accuracy':'')+'). Fields closer than about one patch to a surface are not resolved.');
 out.textContent=L.join('\n');
}
let magnet={wires:[],loops:[],bUniform:0},curSel=-1,ampPath=null,amping=false,ampResult=null;
let motion=null,motionPlaying=false,motionLast=0,snapshot=null,lastFull=0;
const species=()=>$('species').value;
function vRef(c){return Math.sqrt(ElectrostaticField.K*ElectrostaticField.ELEMENTARY_CHARGE**2/(ChargeMotion.massOf(c,species())*.01))}
function velText(c){let v=Math.hypot(c.vx||0,c.vy||0);return c.pinned?'pinned':'v = '+(v<1e-9?'0':v.toPrecision(3)+' m/s')}
function fmtTime(t){return t===0?'0':t<1e-6?(t*1e9).toPrecision(3)+' ns':t<1e-3?(t*1e6).toPrecision(3)+' µs':t<1?(t*1e3).toPrecision(3)+' ms':t.toPrecision(3)+' s'}
function rate(){let free=charges.filter(c=>!c.pinned),m=free.length?Math.min(...free.map(c=>ChargeMotion.massOf(c,species()))):ChargeMotion.MP;return 6*ChargeMotion.tau(m)*10**+$("motionSpeed").value}
function updateRate(){$('motionRate').textContent='1 s on screen = '+fmtTime(rate())+' of physical time'}
function invalidateMotion(){if(!motion&&!motionPlaying)return;motionPlaying=false;motion=null;$('motionPlay').textContent='▶ Release';$('motionTime').textContent='t = 0'}
function pauseMotion(silent){if(!motionPlaying)return;motionPlaying=false;$('motionPlay').textContent='▶ Release';if(!silent&&chargeMode){refreshCharges(true)}}
function ensureMotion(){if(motion)return;snapshot=structuredClone({charges,conductors,magnet,preset:$('chargePreset').value});motion=ChargeMotion.create(charges,{conductors,sys:condSys,species:species(),bz:(magnet.bUniform||magnet.loops.length)?(x,y)=>magnet.bUniform+MagnetField.loopBz(magnet.loops,x,y):null})}
function syncFromMotion(){charges=motion.p.map(p=>({x:p.x,y:p.y,q:p.q,vx:p.vx,vy:p.vy,pinned:p.pinned}));if(selected>=charges.length)selected=charges.length-1;condSol=motion.sol;fastField=condSol?ConductorField.fastSampler(charges,condSol):null;probeResult=null;gaussResult=null;$('motionTime').textContent='t = '+fmtTime(motion.t)}
function motionFrame(now){
 if(!motionPlaying)return;const wall=Math.min(.05,motionLast?(now-motionLast)/1000:1/60);motionLast=now;
 const t0=performance.now(),n=ChargeMotion.advance(motion,wall*rate(),{maxSteps:2500});motion.lastSteps=n;motion.lagging=n>=2500;
 syncFromMotion();
 const heavy=conductors.length>0;if(!heavy||now-lastFull>450){lastFull=now;world++;drawCharges()}else{drawOverlay();updateMotionReadout()}
 if(!motion.p.some(p=>!p.pinned)){pauseMotion();return}
 requestAnimationFrame(motionFrame);
}
function updateMotionReadout(){
 updateRate();const out=$('motionReadout');if(!motion){out.textContent='Not moving yet. Press Release.';return}
 const st=ChargeMotion.stats(motion),q=ElectrostaticField.ELEMENTARY_CHARGE,L=['t = '+fmtTime(motion.t)+(motion.lagging?' (simulation slower than chosen speed)':''),'Kinetic '+fmt(st.KE/q,'eV')+' · potential '+fmt(st.U/q,'eV'),'Total '+fmt(st.conserved/q,'eV')+' · drift '+st.drift.toExponential(1)+' relative'+(conductors.some(c=>c.mode==='voltage')?' (includes battery work)':''),'Fastest '+(st.vmax<1e-9?'0':st.vmax.toPrecision(3))+' m/s · (v/c)² = '+st.beta2.toExponential(1)+' ≈ neglected magnetic/electric force ratio'];
 if(magnet.wires.length){let fz=0;for(const p of motion.p){if(p.pinned)continue;let b=MagnetField.wireB(magnet.wires,p.x,p.y);fz=Math.max(fz,Math.abs(p.q*1e-9*(p.vx*b.by-p.vy*b.bx)))}L.push('Wires push moving charges along z (balanced, charges held in the plane): up to '+fmt(fz,'N'))}
 for(const ev of motion.events.slice(-3))L.push('t = '+fmtTime(ev.t)+': '+(ev.q>0?'+e':'−e')+' absorbed by conductor '+(ev.conductor+1)+' with '+fmt(ev.eV,'eV')+' kinetic energy');
 out.textContent=L.join('\n');
}
function setVelocity(e){let c=charges[selected];if(!c||c.pinned)return;let [x,y]=worldAt(e),r=vRef(c);c.vx=(x-c.x)*r;c.vy=(y-c.y)*r;invalidateMotion();$('chargeVel').textContent=velText(c);drawOverlay()}
$('motionPlay').onclick=()=>{if(motionPlaying){pauseMotion();return}if(!charges.some(c=>!c.pinned))return;ensureMotion();motionPlaying=true;motionLast=0;$('motionPlay').textContent='❚❚ Pause';requestAnimationFrame(motionFrame)};
$('motionStep').onclick=()=>{pauseMotion(true);if(!charges.some(c=>!c.pinned))return;ensureMotion();ChargeMotion.advance(motion,rate()/30,{maxSteps:5000});syncFromMotion();refreshCharges(true)};
$('motionReset').onclick=()=>{pauseMotion(true);if(!snapshot)return;charges=structuredClone(snapshot.charges);conductors=structuredClone(snapshot.conductors);magnet=structuredClone(snapshot.magnet);motion=null;$('motionTime').textContent='t = 0';solveWorld(true);refreshConductorUI();refreshCharges(true)};
$('species').onchange=()=>{invalidateMotion();updateRate();drawCharges()};$('motionSpeed').oninput=updateRate;$('trails').onchange=drawOverlay;
$('chargePinned').onchange=()=>{if(selected<0)return;charges[selected].pinned=$('chargePinned').checked;refreshCharges()};
function curItems(){return [...magnet.wires.map((w,i)=>({kind:'wire',i,o:w})),...magnet.loops.map((L,i)=>({kind:'loop',i,o:L}))]}
function refreshCurrentUI(){
 const sel=$('currentSelect'),items=curItems();sel.replaceChildren();items.forEach((it,k)=>{let o=document.createElement('option');o.value=k;o.textContent=(k+1)+' · '+(it.kind==='wire'?'wire '+(it.o.I>=0?'⊙':'⊗')+' '+Math.abs(it.o.I)+' A @ '+it.o.x.toFixed(2)+', '+it.o.y.toFixed(2):'loop r '+it.o.R.toFixed(2)+' cm, '+it.o.I+' A');sel.append(o)});
 if(curSel>=items.length)curSel=items.length-1;const it=items[curSel];for(const id of ['currentI','removeCurrent'])$(id).disabled=!it;$('loopR').disabled=!it||it.kind!=='loop';
 if(it){sel.value=curSel;$('currentI').value=it.o.I;if(it.kind==='loop')$('loopR').value=it.o.R}
 $('bUniform').value=+(magnet.bUniform*1e6).toFixed(4);
}
function updateMagnetReadout(){
 const G=MagnetField,W=magnet.wires,out=$('wireForces'),L=[];
 if(!W.length&&!magnet.loops.length&&!magnet.bUniform)L.push('No currents');
 const F=G.wireForces(W);W.forEach((w,k)=>L.push((k+1)+': '+Math.abs(w.I)+' A '+(w.I>=0?'⊙ out':'⊗ in')+(W.length>1?' · force per length ('+fmt(F[k].fx,'N/m')+', '+fmt(F[k].fy,'N/m')+')':'')));
 magnet.loops.forEach((Lp,k)=>L.push('Loop '+(k+1)+': B_z at centre = '+fmt(G.loopBz([Lp],Lp.x,Lp.y),'T')+' (μ₀I/2R)'));
 if(magnet.bUniform)L.push('Uniform B_z = '+fmt(magnet.bUniform,'T'));
 let c=G.field(magnet,camera.cx,camera.cy);if(L[0]!=='No currents')L.push('View centre: |B| = '+fmt(c.B,'T')+' (Earth’s field is about 5 × 10⁻⁵ T)');
 out.textContent=L.join('\n');
 const a=$('ampereReadout');if(!ampPath||ampPath.length<2){a.textContent='No Ampère loop yet';return}
 if(!ampResult)ampResult=G.ampere(W,ampPath,{maxStep:camera.w/2000});const r=ampResult;
 if(!r.closed){a.textContent='Open path: ∫B·dl = '+fmt(r.integral,'T·m')+'\nClose the path (end near the start) to test Ampère’s law.';return}
 const scale=Math.max(Math.abs(r.expected),G.MU0*1e-3);a.textContent=['∮B·dl = '+fmt(r.integral,'T·m'),'μ₀ I_enc = '+fmt(r.expected,'T·m')+' (I_enc = '+(+r.enclosed.toFixed(4))+' A, counted with direction)',r.partial?'The path runs through a wire: part of its current is inside, so the comparison does not apply.':'Agreement '+(Math.abs(r.integral-r.expected)/scale).toExponential(1)+' relative'].join('\n');
}
function magnetChanged(){invalidateMotion();ampResult=null;refreshCurrentUI();drawCharges()}
$('currentSelect').onchange=()=>{curSel=+$('currentSelect').value;refreshCurrentUI();drawOverlay()};
$('currentI').onchange=()=>{let it=curItems()[curSel],v=+$('currentI').value;if(it&&Number.isFinite(v)){it.o.I=v;magnetChanged()}};
$('loopR').onchange=()=>{let it=curItems()[curSel],v=+$('loopR').value;if(it&&it.kind==='loop'&&v>=.3){it.o.R=v;magnetChanged()}};
$('removeCurrent').onclick=()=>{let it=curItems()[curSel];if(!it)return;(it.kind==='wire'?magnet.wires:magnet.loops).splice(it.i,1);curSel=Math.min(curSel,curItems().length-1);magnetChanged()};
$('bUniform').onchange=()=>{let v=+$('bUniform').value;if(Number.isFinite(v)){magnet.bUniform=v*1e-6;magnetChanged()}};
$('magLines').onchange=drawOverlay;$('bzMarks').onchange=drawOverlay;$('clearAmpere').onclick=()=>{ampPath=null;ampResult=null;drawOverlay();updateMagnetReadout()};
function conductorChanged(rebuild){invalidateMotion();solveWorld(rebuild);refreshConductorUI();drawCharges()}
$('conductorSelect').onchange=()=>{condSel=+$('conductorSelect').value;refreshConductorUI();drawOverlay()};
$('conductorMode').onchange=()=>{let c=conductors[condSel];if(!c)return;c.mode=$('conductorMode').value;if(c.mode==='voltage'&&c.V==null)c.V=4*ElectrostaticField.V1;if(c.mode==='floating'&&c.Q==null)c.Q=0;conductorChanged(true)};
$('conductorV').onchange=()=>{let c=conductors[condSel],v=+$('conductorV').value;if(c&&Number.isFinite(v)){c.V=v*ElectrostaticField.V1;conductorChanged(false)}};
$('conductorQ').onchange=()=>{let c=conductors[condSel],v=+$('conductorQ').value;if(c&&Number.isFinite(v)){c.Q=v*ElectrostaticField.UNIT_NC;conductorChanged(false)}};
$('conductorSize').onchange=()=>{let c=conductors[condSel],v=+$('conductorSize').value;if(!c||!(v>=.2))return;if(c.type==='sphere')c.r=v;else c.h=v;conductorChanged(true)};
$('removeConductor').onclick=()=>{if(condSel<0)return;conductors.splice(condSel,1);condSel=Math.min(condSel,conductors.length-1);conductorChanged(true)};
$('conductorFine').onchange=()=>conductorChanged(true);
$('clearGauss').onclick=()=>{gauss=null;gaussResult=null;drawCharges()};
$('clearProbe').onclick=()=>{probe=[];probeResult=null;drawCharges()};
$('chargeAction').onchange=()=>{if(['probe','gauss','addSphere','addPlate','velocity','wireOut','wireIn','loopAdd','ampere'].includes($('chargeAction').value)&&$('coord').value!=='cartesian'){$('coord').value='cartesian';draw()}};
addEventListener('resize',()=>{if(chargeMode)drawCharges()});
// Opening or closing a dock panel resizes the canvas without a window resize: keep the overlay on top of it.
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(radMode&&!overlay.hidden)drawRadOverlay();else if(chargeMode&&!overlay.hidden)drawOverlay()}).observe(canvas);
function contentRect(){let r=canvas.getBoundingClientRect(),s=Math.min(r.width,r.height);return {left:r.left+(r.width-s)/2,top:r.top+(r.height-s)/2,s}}
function worldAt(e){let r=contentRect(),i=(e.clientX-r.left)/r.s*N-.5,j=(e.clientY-r.top)/r.s*N-.5;return FieldRaster.coordinates(camera,N,N,i,j,$('coord').value)}
function fmt(v,u){return (v===0?'0':v.toExponential(3))+' '+u}
function drawOverlay(){
 if($('coord').value!=='cartesian'){overlay.hidden=true;return}
 overlay.hidden=false;
 const r=contentRect(),st=canvas.parentElement.getBoundingClientRect(),dpr=Math.min(3,devicePixelRatio||1),S=Math.max(1,Math.round(r.s*dpr));
 Object.assign(overlay.style,{left:(r.left-st.left)+'px',top:(r.top-st.top)+'px',width:r.s+'px',height:r.s+'px'});
 if(overlay.width!==S){overlay.width=S;overlay.height=S}
 const M=ElectrostaticField,ctx=overlay.getContext('2d'),u=S/240,px=(x,y)=>[(x-camera.cx)*S/camera.w+S/2,S/2-(y-camera.cy)*S/camera.w];
 ctx.clearRect(0,0,S,S);ctx.lineCap='round';ctx.lineJoin='round';
 if($('chargeEquip').checked&&src().length){
  const SRC=src(),G=160,key=JSON.stringify([world,camera]);if(overlayCache.equipKey!==key){const W=G+1,g=new Float64Array(W*W);for(let j=0;j<=G;j++)for(let i=0;i<=G;i++)g[j*W+i]=fast(camera.cx-camera.w/2+i*camera.w/G,camera.cy+camera.w/2-j*camera.w/G).V;overlayCache.equipKey=key;
   // Hide contour pieces where the potential is flat (screened regions: only numerical noise there) or within a patch of a conductor surface.
   const cellW=camera.w/G,flat=.01*M.V1,pad=condSol?condSol.patches[0].radius*3:0,keep=(q)=>{let i=Math.min(G-1,Math.floor((q[0]+q[2])/2)),j=Math.min(G-1,Math.floor((q[1]+q[3])/2)),a=g[j*W+i],b=g[j*W+i+1],c=g[(j+1)*W+i],d=g[(j+1)*W+i+1];if(Math.hypot(b-a+d-c,c-a+d-b)/2<flat*cellW)return false;if(pad){let x=camera.cx-camera.w/2+(q[0]+q[2])/2*cellW,y=camera.cy+camera.w/2-(q[1]+q[3])/2*cellW;if(ConductorField.onConductor(conductors,x,y,pad))return false}return true};
   overlayCache.equip=M.potentialLevels().map(lv=>[lv,M.contour(g,G,G,lv).filter(keep)])}
  for(const [lv,segs] of overlayCache.equip){ctx.strokeStyle=lv===0?'#ffffff70':lv>0?'#ffc27aa0':'#8fb0ffa0';ctx.lineWidth=(lv===0?1.1:.9)*u;ctx.setLineDash(lv===0?[4*u,4*u]:[]);ctx.beginPath();for(const q of segs){ctx.moveTo(q[0]*S/G,q[1]*S/G);ctx.lineTo(q[2]*S/G,q[3]*S/G)}ctx.stroke()}
  ctx.setLineDash([]);
 }
 if($('chargeLines').checked&&src().length){
  const b={x0:camera.cx-1.5*camera.w,x1:camera.cx+1.5*camera.w,y0:camera.cy-1.5*camera.w,y1:camera.cy+1.5*camera.w};
  const key=JSON.stringify([world,camera,$('linesPerCharge').value]);if(overlayCache.linesKey!==key){overlayCache.linesKey=key;const per=+$('linesPerCharge').value,C=ConductorField;overlayCache.lines=M.fieldLines(src(),{perCharge:per,bounds:b,hMin:camera.w/1500,hMax:camera.w/40,maxLength:8*camera.w,seedable:i=>i<charges.length,extraSeeds:condSol?C.outlineSeeds(condSys,condSol,Math.round(per*1.5)):[],stop:condSol?(x,y)=>C.surfaceSign(condSys,condSol,x,y):null,field:fast,near:condSol?C.nearHook(charges,conductors):null})}const lines=overlayCache.lines;
  ctx.strokeStyle='#eaf3ffd0';ctx.fillStyle='#eaf3ffd0';ctx.lineWidth=.9*u;
  for(const l of lines){const p=l.points.map(q=>px(q[0],q[1]));ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.stroke();
   let cum=[0];for(let i=1;i<l.points.length;i++)cum.push(cum[i-1]+Math.hypot(l.points[i][0]-l.points[i-1][0],l.points[i][1]-l.points[i-1][1]));
   let L=cum[cum.length-1],target=l.to>=0||l.reversed?Math.min(L/2,l.reversed&&l.to<0?L-.22*camera.w:L/2):Math.min(L/2,.22*camera.w);target=Math.max(0,target);
   let k=cum.findIndex(c=>c>=target);if(k<1)continue;let [x0,y0]=p[k-1],[x1,y1]=p[k],a=Math.atan2(y1-y0,x1-x0),h=4.5*u;
   ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x1-h*Math.cos(a-.45),y1-h*Math.sin(a-.45));ctx.lineTo(x1-h*Math.cos(a+.45),y1-h*Math.sin(a+.45));ctx.closePath();ctx.fill()}
 }
 if($('chargeArrows').checked){ctx.strokeStyle='#d6f7ffb8';ctx.lineWidth=u;for(let j=12;j<N;j+=20)for(let i=12;i<N;i+=20){let [x,y]=FieldRaster.coordinates(camera,N,N,i,j),s=fast(x,y);if(s.E<1e-8*M.E0*M.UNIT_NC)continue;let len=Math.min(8,2+5*Math.sqrt(s.E/(M.E0*M.UNIT_NC)))*u,cx=(i+.5)*u,cy=(j+.5)*u,dx=s.ex/s.E*len,dy=-s.ey/s.E*len,a=Math.atan2(dy,dx);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+dx,cy+dy);ctx.lineTo(cx+dx-3*u*Math.cos(a-.5),cy+dy-3*u*Math.sin(a-.5));ctx.moveTo(cx+dx,cy+dy);ctx.lineTo(cx+dx-3*u*Math.cos(a+.5),cy+dy-3*u*Math.sin(a+.5));ctx.stroke()}}
 if(condSol){const pats=condSol.patches;let smax=.02*ElectrostaticField.UNIT_NC;for(const p of pats)smax=Math.max(smax,Math.abs(p.q/p.area));
  const sigmaAt=(x,y,k)=>{let best=null,d=Infinity;for(const p of pats){if(p.cond!==k||Math.abs(p.z)>p.radius*4)continue;let e=Math.hypot(p.x-x,p.y-y);if(e<d){d=e;best=p}}return best?best.q/best.area/(smax||1):0};
  const col=v=>{let a=Math.min(1,.25+.75*Math.sqrt(Math.abs(v)));return v>=0?`rgba(255,178,78,${a})`:`rgba(100,141,255,${a})`};
  conductors.forEach((c,k)=>{const pts=[];if(c.type==='sphere'){for(let i=0;i<=96;i++){let a=2*Math.PI*i/96;pts.push([c.x+c.r*Math.cos(a),c.y+c.r*Math.sin(a)])}}else{for(let i=0;i<=24;i++){let t=i/24;pts.push([c.x0+t*(c.x1-c.x0),c.y0+t*(c.y1-c.y0)])}}
   ctx.strokeStyle=k===condSel?'#ffffff':'#9aa8bf';ctx.lineWidth=(k===condSel?6:5)*u;ctx.beginPath();pts.forEach((q,i)=>{let [x,y]=px(q[0],q[1]);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();
   ctx.lineWidth=3.2*u;for(let i=1;i<pts.length;i++){let m=[(pts[i][0]+pts[i-1][0])/2,(pts[i][1]+pts[i-1][1])/2],[x0,y0]=px(...pts[i-1]),[x1,y1]=px(...pts[i]);ctx.strokeStyle=col(sigmaAt(m[0],m[1],k));ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke()}});
 }
 {const G=MagnetField,W=magnet.wires,Lp=magnet.loops;
  if(W.length&&$('magLines').checked){const GN=160,key=JSON.stringify([W,camera]);if(overlayCache.magKey!==key){overlayCache.magKey=key;const NW=GN+1,g=new Float64Array(NW*NW);let lo=Infinity,hi=-Infinity;for(let j=0;j<=GN;j++)for(let i=0;i<=GN;i++){let v=G.wireAz(W,camera.cx-camera.w/2+i*camera.w/GN,camera.cy+camera.w/2-j*camera.w/GN);g[j*NW+i]=v;lo=Math.min(lo,v);hi=Math.max(hi,v)}
    // Equal steps of A_z: line spacing ∝ 1/|B|, so line density shows field strength.
    let d=G.MU0/(2*Math.PI)*.35;while((hi-lo)/d>90)d*=1.5;const segs=[];for(let k=Math.ceil(lo/d);k*d<=hi;k++)segs.push(...M.contour(g,GN,GN,k*d));overlayCache.mag=segs}
   ctx.strokeStyle='#c9a6ffb0';ctx.lineWidth=.9*u;ctx.beginPath();for(const q of overlayCache.mag){ctx.moveTo(q[0]*S/160,q[1]*S/160);ctx.lineTo(q[2]*S/160,q[3]*S/160)}ctx.stroke()}
  if($('bzMarks').checked&&(magnet.bUniform||Lp.length)){const step=24,pts=[];let bmax=0;for(let j=step/2;j<N;j+=step)for(let i=step/2;i<N;i+=step){let [x,y]=FieldRaster.coordinates(camera,N,N,i,j),bz=G.field(magnet,x,y).bz;pts.push([i,j,bz]);bmax=Math.max(bmax,Math.abs(bz))}
   ctx.strokeStyle=ctx.fillStyle='#d9c2ffc0';ctx.lineWidth=1.1*u;for(const [i,j,bz] of pts){let r=(1.2+3.2*Math.sqrt(Math.abs(bz)/(bmax||1)))*u,x=(i+.5)*u,y=(j+.5)*u;if(Math.abs(bz)<1e-3*bmax)continue;if(bz>0){ctx.beginPath();ctx.arc(x,y,r*.55,0,2*Math.PI);ctx.fill()}else{ctx.beginPath();ctx.moveTo(x-r*.6,y-r*.6);ctx.lineTo(x+r*.6,y+r*.6);ctx.moveTo(x+r*.6,y-r*.6);ctx.lineTo(x-r*.6,y+r*.6);ctx.stroke()}}}
  Lp.forEach((L,k)=>{let [x,y]=px(L.x,L.y),R=L.R*S/camera.w,sel=curSel===W.length+k;ctx.strokeStyle=sel?'#ffffff':'#b48cff';ctx.lineWidth=(sel?3:2.4)*u;ctx.beginPath();ctx.arc(x,y,R,0,2*Math.PI);ctx.stroke();ctx.fillStyle='#b48cff';
   for(let a=0;a<4;a++){let t=a*Math.PI/2+.4,ax=x+R*Math.cos(t),ay=y-R*Math.sin(t),dir=L.I>=0?1:-1,tx=-Math.sin(t)*dir,ty=-Math.cos(t)*dir,h=6*u;ctx.beginPath();ctx.moveTo(ax+tx*h,ay+ty*h);ctx.lineTo(ax-tx*h*.3+ty*h*.5,ay-ty*h*.3-tx*h*.5);ctx.lineTo(ax-tx*h*.3-ty*h*.5,ay-ty*h*.3+tx*h*.5);ctx.closePath();ctx.fill()}});
  const F=G.wireForces(W);let fmax=Math.max(1e-30,...F.map(f=>Math.hypot(f.fx,f.fy)));
  W.forEach((w,k)=>{let [x,y]=px(w.x,w.y),r=Math.max(7*u,G.RADIUS*S/camera.w),sel=curSel===k;let f=F[k],fm=Math.hypot(f.fx,f.fy);if(fm>0&&W.length>1){let L=(10+16*fm/fmax)*u,ux=f.fx/fm,uy=-f.fy/fm,ex=x+ux*(r+L),ey=y+uy*(r+L),a=Math.atan2(uy,ux),h=5*u;ctx.strokeStyle=ctx.fillStyle='#ffd27a';ctx.lineWidth=1.6*u;ctx.beginPath();ctx.moveTo(x+ux*r,y+uy*r);ctx.lineTo(ex,ey);ctx.stroke();ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex-h*Math.cos(a-.45),ey-h*Math.sin(a-.45));ctx.lineTo(ex-h*Math.cos(a+.45),ey-h*Math.sin(a+.45));ctx.closePath();ctx.fill()}
   ctx.fillStyle='#8a5cf0';ctx.strokeStyle=sel?'#fff':'#e8dcff';ctx.lineWidth=(sel?2:1.2)*u;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.strokeStyle=ctx.fillStyle='#fff';ctx.lineWidth=1.4*u;
   if(w.I>=0){ctx.beginPath();ctx.arc(x,y,r*.28,0,2*Math.PI);ctx.fill()}else{let q=r*.5;ctx.beginPath();ctx.moveTo(x-q,y-q);ctx.lineTo(x+q,y+q);ctx.moveTo(x+q,y-q);ctx.lineTo(x-q,y+q);ctx.stroke()}});
  if(ampPath&&ampPath.length){ctx.strokeStyle='#e0ccff';ctx.lineWidth=1.8*u;ctx.setLineDash([5*u,3*u]);ctx.beginPath();ampPath.forEach((q,i)=>{let [x,y]=px(q[0],q[1]);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();ctx.setLineDash([])}
 }
 if(platePending){let [x0,y0]=px(platePending.x0,platePending.y0),[x1,y1]=px(platePending.x1,platePending.y1);ctx.strokeStyle='#ffffffa0';ctx.lineWidth=4*u;ctx.setLineDash([5*u,4*u]);ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();ctx.setLineDash([])}
 if($('trails').checked){
  if(motion)for(const p of motion.p){if(p.trail.length<2)continue;ctx.strokeStyle='#7dffb0c0';ctx.lineWidth=1.6*u;ctx.beginPath();p.trail.forEach((q,i)=>{let [x,y]=px(q[0],q[1]);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});let [lx,ly]=px(p.x,p.y);ctx.lineTo(lx,ly);ctx.stroke()}
  charges.forEach(c=>{let v=Math.hypot(c.vx||0,c.vy||0);if(!v||c.pinned)return;let ref=vRef(c),L=Math.min(3,v/ref),[x0,y0]=px(c.x,c.y),[x1,y1]=px(c.x+(c.vx/v)*L,c.y+(c.vy/v)*L),a=Math.atan2(y1-y0,x1-x0),h=5*u;ctx.strokeStyle='#7dffb0';ctx.fillStyle='#7dffb0';ctx.lineWidth=1.6*u;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x1-h*Math.cos(a-.45),y1-h*Math.sin(a-.45));ctx.lineTo(x1-h*Math.cos(a+.45),y1-h*Math.sin(a+.45));ctx.closePath();ctx.fill()});
 }
 charges.forEach(c=>{if(!c.pinned)return;let [x,y]=px(c.x,c.y),r=Math.max(8*u,M.RADIUS*S/camera.w*1.6);ctx.strokeStyle='#ffffffb0';ctx.lineWidth=1.2*u;ctx.strokeRect(x-r,y-r,2*r,2*r)});
 charges.forEach((c,i)=>{let [x,y]=px(c.x,c.y),rad=Math.max(5*u,M.RADIUS*S/camera.w);ctx.fillStyle=c.q>=0?'#ffb24e':'#648dff';ctx.strokeStyle=i===selected?'#fff':'#151b28';ctx.lineWidth=(i===selected?2:1)*u;ctx.beginPath();ctx.arc(x,y,rad,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font=(10*u)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(c.q>0?'+':'−',x,y+.5*u)});
 if(probe.length){const p=probe.map(q=>px(q[0],q[1]));ctx.strokeStyle='#7dffb0';ctx.lineWidth=1.8*u;ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.stroke();
  ctx.fillStyle='#7dffb0';ctx.beginPath();ctx.arc(p[0][0],p[0][1],3.5*u,0,2*Math.PI);ctx.fill();let e=p[p.length-1];ctx.strokeStyle='#7dffb0';ctx.lineWidth=1.5*u;ctx.beginPath();ctx.arc(e[0],e[1],5*u,0,2*Math.PI);ctx.stroke();
  ctx.fillStyle='#7dffb0';ctx.font=(9*u)+'px system-ui';ctx.textAlign='left';ctx.fillText('a',p[0][0]+5*u,p[0][1]-5*u);if(probe.length>1)ctx.fillText('b',e[0]+6*u,e[1]-6*u)}
 if(gauss){let [x,y]=px(gauss.x,gauss.y),R=gauss.r*S/camera.w;ctx.strokeStyle='#5ee0c8';ctx.fillStyle='#5ee0c814';ctx.lineWidth=1.8*u;ctx.setLineDash([6*u,4*u]);ctx.beginPath();ctx.arc(x,y,R,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#5ee0c8';ctx.beginPath();ctx.arc(x,y,2.5*u,0,2*Math.PI);ctx.fill()}
}
function updateProbe(){updateMagnetReadout();updateGauss();updateConductorReadout();updateMotionReadout();
 const M=ElectrostaticField,out=$('probeReadout');if(!probe.length){out.textContent='No path yet';return}
 let e=probe[probe.length-1],s=M.sample(src(),e[0],e[1]),q=M.ELEMENTARY_CHARGE,lines=['Probe at b ('+e[0].toFixed(2)+', '+e[1].toFixed(2)+') cm','|E| '+fmt(s.E,'V/m')+' · V '+fmt(s.V,'V'),'Force on +e: ('+fmt(q*s.ex,'N')+', '+fmt(q*s.ey,'N')+')'];
 if(probe.length>1){if(!probeResult)probeResult=M.lineIntegral(src(),probe,{maxStep:camera.w/2000});let r=probeResult,diff=Math.abs(r.integral-r.dV),scale=Math.max(Math.abs(r.dV),M.V1*1e-3);
  lines.push('Path length '+r.length.toFixed(3)+' cm');
  if(r.closed)lines.push('Closed loop: ∮E·dl = '+fmt(r.integral,'V')+' ('+(Math.abs(r.integral)/M.V1).toExponential(1)+' V₁) → field is conservative');
  else lines.push('∫E·dl = '+fmt(r.integral,'V'),'V(a) − V(b) = '+fmt(r.dV,'V'),'Agreement: '+(diff/scale).toExponential(1)+' relative','Work by field on +e: '+fmt(q*r.integral,'J')+' = '+fmt(r.integral,'eV'))}
 out.textContent=lines.join('\n');
}

// ---- Radiation mode (phase 5): Liénard–Wiechert fields in light units ----
$('openRadiation').onclick=()=>{radMode=true;chargeMode=false;optical=false;$('fieldMenu').hidden=true;$('viewer').hidden=false;for(const q of document.querySelectorAll('.options'))q.hidden=true;setupRadiation();$('radPanel').hidden=false};
function setupRadiation(){
 stop();pauseMotion(true);t=0;camera={cx:0,cy:0,w:10};cache=null;radCheck=null;
 $('timeControls').hidden=false;$('motionControls').hidden=true;$('chargeButton').hidden=true;$('currentButton').hidden=true;$('radButton').hidden=false;$('detectorButton').hidden=true;$('playbackSettings').hidden=false;$('initialOptions').hidden=true;$('experimentOptions').hidden=true;
 $('coord').value='cartesian';$('coord').disabled=true;$('gain').value=0;$('palette').value='auto';
 for(const o of $('layer').options)o.disabled=!['E','Erad','S','B','Bz'].includes(o.value);if($('layer').selectedOptions[0].disabled)$('layer').value='E';
 $('layer').querySelector('[value=E]').textContent='Electric field magnitude';$('layer').querySelector('[value=U]').textContent='Energy density';
 const beta=+$('radBeta').value,P=RadiationField.presets(beta)[$('radPreset').value];$('radBetaValue').textContent='β = '+beta.toFixed(2)+' (speed '+(beta*299792.458).toFixed(0)+' km/s)';
 rad={charges:P.charges.map(c=>({...c})),tMax:P.tMax,hand:!!P.hand,note:P.note||'',label:P.label};
 {const pk=P.pickup||{x:3,y:.5,r:.8};if(P.pickup)$('pickupOn').checked=true;$('pickupX').value=pk.x;$('pickupY').value=pk.y;$('pickupR').value=pk.r}if(P.view)camera.w=P.view;
 if(rad.hand){rad.rec=RadiationField.recorder(0,0);rad.charges[0].traj=rad.rec.traj;handTarget=[0,0]}
 $('time').max=rad.hand?1e9:rad.tMax;$('time').step=.05;$('time').hidden=rad.hand;$('time').setAttribute('aria-label','Time (light units)');
 $('viewerTitle').textContent='Radiation · shake a charge';
 $('description').textContent='Liénard–Wiechert: the exact solution of Maxwell’s equations for a point charge on a given path. Each point feels the charge as it was at the retarded time, when the light now arriving left it. E = velocity part (∝ 1/R², Coulomb-like, carried along) + radiation part (∝ 1/R, needs acceleration). B = n × E. Light units: c = 1, lengths in cm, 1 time unit = 33.4 ps. The force that moves the charge and radiation reaction are not modelled. Field lines are traced through E at one instant. Pickup loop: the induced EMF ∮E·dl is computed directly from E and, when paused, checked against −dΦ/dt from the magnetic flux through the loop (Faraday’s law).';
 draw();
}
function advanceHand(t0,t1){RadiationField.follow(rad.rec,handTarget,t0,t1,Math.min(.95,+$('radBeta').value))}
function radCharges(){return rad.charges.map(c=>{let w=c.traj(t);return {x:w.x,y:w.y,q:c.q,radius:.06,w}})}
function drawRadiation(){
 const layer=$('layer').value,palette=$('palette').value,gain=10**+$('gain').value,values=new Float32Array(N*N),chs=rad.charges,R=playing?2:1;
 for(let j=0;j<N;j+=R)for(let i=0;i<N;i+=R){let [x,y]=FieldRaster.coordinates(camera,N,N,i+(R-1)/2,j+(R-1)/2),f=RadiationField.field(chs,x,y,0,t),v=layer==='Erad'?f.Erad:layer==='S'?f.S*4*Math.PI:layer==='Bz'?f.bz:layer==='B'?f.B:f.E;
  for(let b=0;b<R&&j+b<N;b++)for(let a=0;a<R&&i+a<N;a++)values[(j+b)*N+i+a]=v}
 FieldRaster.paint(canvas,values,{style:palette==='auto'?(layer==='Bz'?'signed':layer==='S'||layer==='B'?'cyan':'gold'):palette,gain});
 drawRadOverlay();
 const pc=radCharges();$('timeValue').textContent='t = '+t.toFixed(2);$('time').value=Math.min(t,+$('time').max);
 $('readout').textContent='Liénard–Wiechert · c = 1 · t = '+t.toFixed(2)+' ('+(t*33.356).toFixed(0)+' ps) · width '+camera.w.toFixed(2)+' cm';
 const L=[rad.label+(rad.note?' — '+rad.note:'')];
 pc.forEach((c,k)=>{let w=c.w,b2=w.vx*w.vx+w.vy*w.vy,g2=1/(1-b2),a2=w.ax*w.ax+w.ay*w.ay,cr=w.vx*w.ay-w.vy*w.ax,P=2/3*g2**3*(a2-cr*cr);L.push((pc.length>1?(k+1)+': ':'')+(c.q>0?'+':'−')+' charge · β = '+Math.sqrt(b2).toFixed(3)+' · γ = '+Math.sqrt(g2).toFixed(3)+' · radiated power '+(P<1e-12?'0':P.toExponential(2))+' (Liénard: ⅔q²γ⁶[a² − (β×a)²])')});
 if(rad.hand)L.push(rad.rec.samples()>1?'Path recorded: '+rad.rec.samples()+' samples. Reset clears it.':'Drag on the field to move the charge.');
 $('radReadout').textContent=L.join('\n');
 updatePickup();
}
function drawRadOverlay(){
 overlay.hidden=false;
 const r=contentRect(),st=canvas.parentElement.getBoundingClientRect(),dpr=Math.min(3,devicePixelRatio||1),S=Math.max(1,Math.round(r.s*dpr));
 Object.assign(overlay.style,{left:(r.left-st.left)+'px',top:(r.top-st.top)+'px',width:r.s+'px',height:r.s+'px'});if(overlay.width!==S){overlay.width=S;overlay.height=S}
 const ctx=overlay.getContext('2d'),u=S/240,px=(x,y)=>[(x-camera.cx)*S/camera.w+S/2,S/2-(y-camera.cy)*S/camera.w];ctx.clearRect(0,0,S,S);ctx.lineCap='round';ctx.lineJoin='round';
 const pc=radCharges();
 if($('radLines').checked){const b={x0:camera.cx-.7*camera.w,x1:camera.cx+.7*camera.w,y0:camera.cy-.7*camera.w,y1:camera.cy+.7*camera.w},F=(x,y)=>{let f=RadiationField.field(rad.charges,x,y,0,t);return {ex:f.ex,ey:f.ey,E:Math.hypot(f.ex,f.ey)}};
  const lines=ElectrostaticField.fieldLines(pc,{perCharge:16,bounds:b,hMin:camera.w/900,hMax:camera.w/70,maxLength:3*camera.w,field:F});
  ctx.strokeStyle='#eaf3ffd0';ctx.lineWidth=.9*u;for(const l of lines){ctx.beginPath();l.points.forEach((q,i)=>{let [x,y]=px(q[0],q[1]);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()}}
 pc.forEach(c=>{let [x,y]=px(c.x,c.y),w=c.w,v=Math.hypot(w.vx,w.vy);if(v>1e-6){let L=v*2,[x1,y1]=px(c.x+w.vx/v*L,c.y+w.vy/v*L),a=Math.atan2(y1-y,x1-x),h=5*u;ctx.strokeStyle=ctx.fillStyle='#7dffb0';ctx.lineWidth=1.6*u;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke();ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x1-h*Math.cos(a-.45),y1-h*Math.sin(a-.45));ctx.lineTo(x1-h*Math.cos(a+.45),y1-h*Math.sin(a+.45));ctx.closePath();ctx.fill()}
  ctx.fillStyle=c.q>0?'#ffb24e':'#648dff';ctx.strokeStyle='#151b28';ctx.lineWidth=u;ctx.beginPath();ctx.arc(x,y,6*u,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font=(10*u)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(c.q>0?'+':'−',x,y+.5*u)});
 const pk=pickup();if(pk){let [x,y]=px(pk.x,pk.y);ctx.strokeStyle='#5ee0c8';ctx.lineWidth=2*u;ctx.setLineDash([6*u,4*u]);ctx.beginPath();ctx.arc(x,y,pk.r*S/camera.w,0,2*Math.PI);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#5ee0c8';ctx.font=(9*u)+'px system-ui';ctx.textAlign='center';ctx.fillText('EMF',x,y-pk.r*S/camera.w-6*u)}
 if(rad.hand&&handTarget){let [x,y]=px(handTarget[0],handTarget[1]);ctx.strokeStyle='#ffffff90';ctx.lineWidth=1.2*u;ctx.beginPath();ctx.arc(x,y,9*u,0,2*Math.PI);ctx.moveTo(x-13*u,y);ctx.lineTo(x+13*u,y);ctx.moveTo(x,y-13*u);ctx.lineTo(x,y+13*u);ctx.stroke()}
}
let radCheck=null;
function pickup(){if(!$('pickupOn').checked)return null;let x=+$('pickupX').value,y=+$('pickupY').value,r=+$('pickupR').value;return Number.isFinite(x)&&Number.isFinite(y)&&r>=.2?{x,y,r}:null}
// EMF trace: ∮E·dl around the loop over the last stretch of time (cheap, exact up to quadrature).
// Faraday check (−dΦ/dt from the B flux through the disc) only when paused: it needs a fine grid.
function updatePickup(){
 const out=$('pickupReadout'),c=$('emfPlot'),ctx=c.getContext('2d'),W=c.width,H=c.height,pk=pickup();ctx.fillStyle='#080c18';ctx.fillRect(0,0,W,H);
 if(!pk){out.textContent='Turn on the pickup loop to measure the induced EMF.';return}
 const span=Math.min(Math.max(t,1e-9),12),n=90,ts=Array.from({length:n},(_,i)=>t-span+span*i/(n-1)),vals=ts.map(s=>RadiationField.emf(rad.charges,pk,s,96));
 let m=Math.max(1e-9,...vals.map(Math.abs));ctx.strokeStyle='#2a3a55';ctx.beginPath();ctx.moveTo(0,H/2);ctx.lineTo(W,H/2);ctx.stroke();
 ctx.strokeStyle='#5ee0c8';ctx.lineWidth=1.5;ctx.beginPath();vals.forEach((v,i)=>{let x=i/(n-1)*W,y=H/2-(H/2-6)*v/m;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();
 ctx.fillStyle='#93a4bd';ctx.font='10px system-ui';ctx.fillText('EMF over the last '+span.toFixed(1)+' time units · max |EMF| '+m.toExponential(2),6,12);
 const now=RadiationField.induction(rad.charges,pk,t,{check:false}),L=['EMF now = ∮E·dl = '+now.emf.toExponential(3)+' (light units, q/cm)'];
 const near=rad.charges.map(ch=>{let w=ch.traj(t);return Math.hypot(w.x-pk.x,w.y-pk.y)-pk.r}),d=Math.max(0,Math.min(...near));L.push('Nearest charge is '+d.toFixed(2)+' cm from the loop: news of its motion takes at least '+d.toFixed(2)+' time units ('+(d*33.356).toFixed(0)+' ps) to arrive.');
 if(now.inside)L.push('A charge is inside the loop: the flux integral is singular, so no Faraday check.');
 else if(!playing){const key=JSON.stringify([t,pk,$('radPreset').value,$('radBeta').value,rad.hand?rad.rec.samples():0]);if(!radCheck||radCheck.key!==key){let r=RadiationField.induction(rad.charges,pk,t);radCheck={key,r}}let r=radCheck.r,scale=Math.max(Math.abs(r.emf),Math.abs(r.fromFlux),1e-2*m);
  L.push('Faraday check: −dΦ/dt from the B flux = '+r.fromFlux.toExponential(3)+' · agreement '+(Math.abs(r.emf-r.fromFlux)/scale).toExponential(1)+' relative')}
 else L.push('Faraday check (−dΦ/dt from the flux) runs when paused.');
 out.textContent=L.join('\n');
}
for(const id of ['pickupOn','pickupX','pickupY','pickupR'])$(id).onchange=()=>{radCheck=null;if(radMode)draw()};
$('radPreset').onchange=setupRadiation;$('radBeta').oninput=()=>{if(rad&&rad.hand){$('radBetaValue').textContent='β = '+(+$('radBeta').value).toFixed(2)+' (speed '+(+$('radBeta').value*299792.458).toFixed(0)+' km/s)';return}setupRadiation()};$('radLines').onchange=()=>draw();
})();

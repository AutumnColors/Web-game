'use strict';
(()=>{
const $=id=>document.getElementById(id),canvas=$('field'),N=canvas.width;
let camera={cx:0,cy:0,w:16},model,t=0,playing=false,last=0,optical=false,optics=null,cache=null,chargeMode=false,charges=[],selected=-1;
function stop(){playing=false;$('play').textContent='▶ Play'}
function setup(){
 if(chargeMode){setupCharges();return}
 $('timeControls').hidden=false;$('chargeButton').hidden=true;$('playbackSettings').hidden=false;stop();t=0;let mode=$('seed').value;
 camera={cx:0,cy:0,w:optical?25:16};cache=null;
 if(optical){$('gain').value='.8';$('layer').value='U';optics=OpticalField.create();$('time').max=1;$('time').step=.005;$('coord').value='cartesian';$('coord').disabled=true}
 else{$('gain').value='0';let d=+$('separation').value/2,signs={two:[1,1],twoNegative:[-1,-1],opposite:[1,-1],reverse:[-1,1]};model=FieldEngine.create({seeds:mode==='one'||mode==='negative'?[{x:0,y:0,a:mode==='one'?1:-1}]:[{x:-d,y:0,a:signs[mode][0]*.5},{x:d,y:0,a:signs[mode][1]*.5}]});$('time').max=6;$('time').step=.025;$('coord').disabled=false}
 $('layer').querySelector('[value=U]').textContent=optical?'Relative intensity':'Energy density';
 for(const o of $('layer').options)o.disabled=optical?['B','S','potential','Ex','Ey'].includes(o.value):['phase','potential','Ex','Ey'].includes(o.value);$('layer').querySelector('[value=E]').textContent='Electric field';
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
 if(chargeMode){drawCharges();return}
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
function time(v){t=Math.max(0,Math.min(+$('time').max,v));draw()}
$('chooseEM').onclick=()=>{$('chooser').hidden=true;$('fieldMenu').hidden=false};$('menuBack').onclick=()=>{$('fieldMenu').hidden=true;$('chooser').hidden=false};
function open(isExperiment){chargeMode=false;optical=isExperiment;if(!optical){$('seed').value=$('startingField').value;$('layer').value='E';}$('fieldMenu').hidden=true;$('viewer').hidden=false;for(const q of document.querySelectorAll('.options'))q.hidden=true;setup()}
$('openCharges').onclick=()=>{chargeMode=true;optical=false;$('fieldMenu').hidden=true;$('viewer').hidden=false;for(const q of document.querySelectorAll('.options'))q.hidden=true;setupCharges();$('chargePanel').hidden=false};$('openExplore').onclick=()=>open(false);$('openDoubleSlit').onclick=()=>open(true);$('back').onclick=()=>{stop();$('viewer').hidden=true;$('fieldMenu').hidden=false;document.body.classList.remove('clean')};
$('play').onclick=()=>{if(playing){stop();return}if(t>=+$('time').max)t=0;playing=true;last=0;$('play').textContent='Ⅱ Pause';requestAnimationFrame(loop)};
function loop(now){if(!playing)return;if(!last||now-last>65){last=now;time(t+(optical?.015:.05)*+$('speed').value)}if(t>=+$('time').max)stop();else requestAnimationFrame(loop)}
$('step').onclick=()=>{stop();time(t+(optical?.025:.1))};$('reset').onclick=()=>{stop();time(0)};$('time').oninput=()=>{stop();time(+$('time').value)};$('seed').onchange=()=>{$('startingField').value=$('seed').value;setup()};$('separation').onchange=setup;$('opticalPhase').oninput=draw;
for(let id of ['layer','palette','coord','gain'])$(id).oninput=draw;
for(let b of document.querySelectorAll('[data-panel]'))b.onclick=()=>{let panel=$(b.dataset.panel),show=panel.hidden;for(let q of document.querySelectorAll('.options'))q.hidden=true;panel.hidden=!show};
function cameraChanged(){cache=null;draw()}
$('home').onclick=()=>{camera={cx:0,cy:0,w:chargeMode?8:optical?25:16};cameraChanged()};function zoom(f){camera.w=Math.max(.1,Math.min(optical?50:32,camera.w*f));cameraChanged()}$('zoomIn').onclick=()=>zoom(.7);$('zoomOut').onclick=()=>zoom(1/.7);canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
let drag=null;canvas.onpointerdown=e=>{if(chargeMode&&$('chargeAction').value!=='pan'){chargeTap(e);return}canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};canvas.onpointermove=e=>{if(!drag)return;let s=camera.w/canvas.getBoundingClientRect().width;camera.cx-=(e.clientX-drag.x)*s;camera.cy+=(e.clientY-drag.y)*s;drag={x:e.clientX,y:e.clientY};cameraChanged()};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
$('capture').onclick=()=>{let a=document.createElement('a');a.download='field-t'+t.toFixed(2)+'.png';a.href=canvas.toDataURL();a.click()};$('clean').onclick=()=>document.body.classList.add('clean');canvas.ondblclick=()=>document.body.classList.remove('clean');
function setupCharges(){
 stop();camera={cx:0,cy:0,w:8};$('coord').disabled=false;$('coord').value='cartesian';$('gain').value=0;$('palette').value='auto';$('layer').value='E';$('layer').querySelector('[value=E]').textContent='Electric field magnitude';$('layer').querySelector('[value=U]').textContent='Energy density';
 for(const o of $('layer').options)o.disabled=!['E','potential','Ex','Ey','U'].includes(o.value);
 $('timeControls').hidden=true;$('chargeButton').hidden=false;$('playbackSettings').hidden=true;$('detectorButton').hidden=true;$('initialOptions').hidden=true;$('experimentOptions').hidden=true;
 $('viewerTitle').textContent='Charge World';$('description').textContent='Electrostatics: exact Coulomb superposition of stationary, uniformly charged spheres (radius 0.1 cm). A 2D slice of a 3D field; positions in cm, charges fixed at ±e (1.602176634 × 10⁻¹⁹ C). The finite sphere is a visualization model, not the physical size of an elementary particle. Editing sources recomputes a static equilibrium, not causal time evolution.';
 charges=ElectrostaticField.elementaryPreset($('chargePreset').value);selected=charges.length?0:-1;refreshCharges();
}
function refreshCharges(){
 let s=$('chargeSelect');s.replaceChildren();charges.forEach((c,i)=>{let o=document.createElement('option');o.value=i;o.textContent=(i+1)+' · '+(c.q>0?'+e':'−e')+' @ '+c.x.toFixed(2)+', '+c.y.toFixed(2);s.append(o)});
 if(charges.length){selected=Math.max(0,Math.min(charges.length-1,selected));s.value=selected;$('chargeValue').textContent=charges[selected].q>0?'+e':'−e';$('chargeX').value=charges[selected].x.toFixed(3);$('chargeY').value=charges[selected].y.toFixed(3);let f=ElectrostaticField.force(charges,selected);$('forceReadout').textContent='Center probe force: ('+f.x.toExponential(3)+', '+f.y.toExponential(3)+') N'}
 else{selected=-1;$('forceReadout').textContent='No charges'}
 if(selected<0)$('chargeValue').textContent='—';$('chargeX').disabled=selected<0;$('chargeY').disabled=selected<0;$('removeCharge').disabled=selected<0;draw();
}
function drawCharges(){
 let M=ElectrostaticField,layer=$('layer').value,coord=$('coord').value,values=new Float32Array(N*N),gain=10**+$('gain').value,palette=$('palette').value,style=palette==='auto'?(['potential','Ex','Ey'].includes(layer)?'signed':'gold'):palette;
 let scale=layer==='potential'?M.V0*M.UNIT_NC:layer==='U'?M.U0*M.UNIT_NC**2:M.E0*M.UNIT_NC;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let [x,y]=FieldRaster.coordinates(camera,N,N,i,j,coord),s=M.sample(charges,x,y);values[j*N+i]=(layer==='potential'?s.V:layer==='Ex'?s.ex:layer==='Ey'?s.ey:layer==='U'?s.U:s.E)/scale}
 FieldRaster.paint(canvas,values,{style,gain});
 if(coord==='cartesian'){let ctx=canvas.getContext('2d'),point=(x,y)=>[(x-camera.cx)*N/camera.w+N/2,N/2-(y-camera.cy)*N/camera.w];
 if($('chargeArrows').checked){ctx.strokeStyle='#d6f7ffb8';for(let j=12;j<N;j+=20)for(let i=12;i<N;i+=20){let [x,y]=FieldRaster.coordinates(camera,N,N,i,j),s=M.sample(charges,x,y);if(s.E<1e-8*M.E0*M.UNIT_NC)continue;let len=Math.min(8,2+5*Math.sqrt(s.E/(M.E0*M.UNIT_NC))),u=s.ex/s.E*len,v=-s.ey/s.E*len,a=Math.atan2(v,u);ctx.beginPath();ctx.moveTo(i,j);ctx.lineTo(i+u,j+v);ctx.lineTo(i+u-3*Math.cos(a-.5),j+v-3*Math.sin(a-.5));ctx.moveTo(i+u,j+v);ctx.lineTo(i+u-3*Math.cos(a+.5),j+v-3*Math.sin(a+.5));ctx.stroke()}}
 charges.forEach((c,i)=>{let [x,y]=point(c.x,c.y);ctx.fillStyle=c.q>=0?'#ffb24e':'#648dff';ctx.strokeStyle=i===selected?'#fff':'#151b28';ctx.lineWidth=i===selected?2:1;ctx.beginPath();ctx.arc(x,y,Math.max(5,M.RADIUS*N/camera.w),0,2*Math.PI);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillText(c.q===0?'0':c.q>0?'+':'−',x,y+3)});
 }
 let c=M.sample(charges,camera.cx,camera.cy);$('readout').textContent='Static · center |E| '+c.E.toExponential(2)+' V/m · V '+c.V.toExponential(2)+' V · width '+camera.w.toFixed(2)+' cm';
}
function chargeTap(e){let r=canvas.getBoundingClientRect(),i=(e.clientX-r.left)/r.width*N-.5,j=(e.clientY-r.top)/r.height*N-.5,[x,y]=FieldRaster.coordinates(camera,N,N,i,j,$('coord').value),a=$('chargeAction').value;
 if(a==='move'){if(selected<0)return;charges[selected].x=x;charges[selected].y=y}
 else {if(charges.length>=32)return;charges.push({x,y,q:(a==='addPositive'?1:-1)*ElectrostaticField.UNIT_NC});selected=charges.length-1}
 refreshCharges();
}
$('chargePreset').onchange=setupCharges;$('resetCharges').onclick=setupCharges;$('chargeSelect').onchange=()=>{selected=+$('chargeSelect').value;refreshCharges()};

for(const [id,axis] of [['chargeX','x'],['chargeY','y']])$(id).onchange=()=>{if(selected<0)return;let v=+$(id).value;if(Number.isFinite(v)){charges[selected][axis]=v;refreshCharges()}};
$('removeCharge').onclick=()=>{if(selected>=0){charges.splice(selected,1);refreshCharges()}};
$('chargeArrows').onchange=draw;
})();

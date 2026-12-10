'use strict';
(()=>{
const $=id=>document.getElementById(id),canvas=$('field'),N=canvas.width;
let camera={cx:0,cy:0,w:16},model,t=0,playing=false,last=0,optical=false,optics=null,cache=null;
function stop(){playing=false;$('play').textContent='▶ Play'}
function setup(){
 stop();t=0;let mode=$('seed').value;
 camera={cx:0,cy:0,w:optical?25:16};cache=null;
 if(optical){$('gain').value='.8';$('layer').value='U';optics=OpticalField.create();$('time').max=1;$('time').step=.005;$('coord').value='cartesian';$('coord').disabled=true}
 else{$('gain').value='0';let d=+$('separation').value/2,signs={two:[1,1],twoNegative:[-1,-1],opposite:[1,-1],reverse:[-1,1]};model=FieldEngine.create({seeds:mode==='one'||mode==='negative'?[{x:0,y:0,a:mode==='one'?1:-1}]:[{x:-d,y:0,a:signs[mode][0]*.5},{x:d,y:0,a:signs[mode][1]*.5}]});$('time').max=6;$('time').step=.025;$('coord').disabled=false}
 $('layer').querySelector('[value=U]').textContent=optical?'Relative intensity':'Energy density';
 for(const o of $('layer').options)o.disabled=optical?['B','S'].includes(o.value):o.value==='phase';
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
function open(isExperiment){optical=isExperiment;if(!optical){$('seed').value=$('startingField').value;$('layer').value='E';}$('fieldMenu').hidden=true;$('viewer').hidden=false;for(const q of document.querySelectorAll('.options'))q.hidden=true;setup()}
$('openExplore').onclick=()=>open(false);$('openDoubleSlit').onclick=()=>open(true);$('back').onclick=()=>{stop();$('viewer').hidden=true;$('fieldMenu').hidden=false;document.body.classList.remove('clean')};
$('play').onclick=()=>{if(playing){stop();return}if(t>=+$('time').max)t=0;playing=true;last=0;$('play').textContent='Ⅱ Pause';requestAnimationFrame(loop)};
function loop(now){if(!playing)return;if(!last||now-last>65){last=now;time(t+(optical?.015:.05)*+$('speed').value)}if(t>=+$('time').max)stop();else requestAnimationFrame(loop)}
$('step').onclick=()=>{stop();time(t+(optical?.025:.1))};$('reset').onclick=()=>{stop();time(0)};$('time').oninput=()=>{stop();time(+$('time').value)};$('seed').onchange=()=>{$('startingField').value=$('seed').value;setup()};$('separation').onchange=setup;$('opticalPhase').oninput=draw;
for(let id of ['layer','palette','coord','gain'])$(id).oninput=draw;
for(let b of document.querySelectorAll('[data-panel]'))b.onclick=()=>{let panel=$(b.dataset.panel),show=panel.hidden;for(let q of document.querySelectorAll('.options'))q.hidden=true;panel.hidden=!show};
function cameraChanged(){cache=null;draw()}
$('home').onclick=()=>{camera={cx:0,cy:0,w:optical?25:16};cameraChanged()};function zoom(f){camera.w=Math.max(.1,Math.min(optical?50:32,camera.w*f));cameraChanged()}$('zoomIn').onclick=()=>zoom(.7);$('zoomOut').onclick=()=>zoom(1/.7);canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
let drag=null;canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};canvas.onpointermove=e=>{if(!drag)return;let s=camera.w/canvas.getBoundingClientRect().width;camera.cx-=(e.clientX-drag.x)*s;camera.cy+=(e.clientY-drag.y)*s;drag={x:e.clientX,y:e.clientY};cameraChanged()};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
$('capture').onclick=()=>{let a=document.createElement('a');a.download='field-t'+t.toFixed(2)+'.png';a.href=canvas.toDataURL();a.click()};$('clean').onclick=()=>document.body.classList.add('clean');canvas.ondblclick=()=>document.body.classList.remove('clean');
})();

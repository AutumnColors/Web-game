'use strict';
(()=>{
const $=id=>document.getElementById(id),canvas=$('field'),N=canvas.width;
let camera={cx:0,cy:0,w:16},model,t=0,playing=false,last=0,optical=false,optics=null,cache=null;
function stop(){playing=false;$('play').textContent='▶ Play'}
function setup(){
 stop();t=0;let mode=$('seed').value;optical=mode==='slits';
 camera={cx:0,cy:0,w:optical?25:16};cache=null;
 if(optical){$('layer').value='U';optics=OpticalField.create();$('time').max=1;$('time').step=.005;$('coord').value='cartesian';$('coord').disabled=true}
 else{model=FieldEngine.create({seeds:mode==='one'?[{x:0,y:0,a:1}]:[{x:-1.25,y:0,a:.5},{x:1.25,y:0,a:mode==='two'?.5:-.5}]});$('time').max=6;$('time').step=.025;$('coord').disabled=false}
 $('layer').querySelector('[value=U]').textContent=optical?'Relative intensity':'Energy density';
 for(const o of $('layer').options)o.disabled=optical?['B','S'].includes(o.value):o.value==='phase';
 if($('layer').selectedOptions[0].disabled)$('layer').value='E';
 $('description').textContent=optical?'810 nm · 0.62 mm separation · 0.13 mm slit width · 1.52 m lens. Scalar paraxial Maxwell limit; detector averages over 0.70 mm. Time is optical cycles, not moving wavefront. Longitudinal axis is stretched independently; only electric amplitude, phase and relative intensity are available.':'Source-free Maxwell TE field, c = 1, periodic square of side 16. Physical time in normalized units. No renormalization.';
 draw();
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
 if(optical){let angle=2*Math.PI*t;values[i]=layer==='phase'?Math.atan2(bx,e)-angle:layer==='U'?by:e*Math.cos(angle)+bx*Math.sin(angle)}
 else{let b=Math.hypot(bx,by);values[i]=layer==='E'?e:layer==='B'?b:layer==='S'?Math.abs(e)*b:(e*e+b*b)/2}
 }
 FieldRaster.paint(canvas,values,{style:palette==='auto'?(layer==='E'?'signed':layer==='B'?'cyan':layer==='phase'?'phase':'gold'):palette,gain});
 $('timeValue').textContent=t.toFixed(2)+(optical?' cycles':'');$('time').value=t;
 $('readout').textContent=optical?'Paraxial field · x span '+camera.w.toFixed(2)+' mm · envelope phase (carrier omitted)':'Maxwell TE · Energy '+model.energy(f).toFixed(6)+' · Width '+camera.w.toFixed(2);
}
function time(v){t=Math.max(0,Math.min(+$('time').max,v));draw()}
$('chooseEM').onclick=()=>{$('chooser').hidden=true;$('viewer').hidden=false;setup()};$('back').onclick=()=>{stop();$('viewer').hidden=true;$('chooser').hidden=false;document.body.classList.remove('clean')};
$('play').onclick=()=>{if(playing){stop();return}if(t>=+$('time').max)t=0;playing=true;last=0;$('play').textContent='Ⅱ Pause';requestAnimationFrame(loop)};
function loop(now){if(!playing)return;if(!last||now-last>65){last=now;time(t+(optical?.015:.05)*+$('speed').value)}if(t>=+$('time').max)stop();else requestAnimationFrame(loop)}
$('step').onclick=()=>{stop();time(t+(optical?.025:.1))};$('reset').onclick=()=>{stop();time(0)};$('time').oninput=()=>{stop();time(+$('time').value)};$('seed').onchange=setup;
for(let id of ['layer','palette','coord','gain'])$(id).oninput=draw;
for(let b of document.querySelectorAll('[data-panel]'))b.onclick=()=>{let panel=$(b.dataset.panel),show=panel.hidden;for(let q of document.querySelectorAll('.options'))q.hidden=true;panel.hidden=!show};
function cameraChanged(){cache=null;draw()}
$('home').onclick=()=>{camera={cx:0,cy:0,w:optical?25:16};cameraChanged()};function zoom(f){camera.w=Math.max(.1,Math.min(optical?50:32,camera.w*f));cameraChanged()}$('zoomIn').onclick=()=>zoom(.7);$('zoomOut').onclick=()=>zoom(1/.7);canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
let drag=null;canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};canvas.onpointermove=e=>{if(!drag)return;let s=camera.w/canvas.getBoundingClientRect().width;camera.cx-=(e.clientX-drag.x)*s;camera.cy+=(e.clientY-drag.y)*s;drag={x:e.clientX,y:e.clientY};cameraChanged()};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
$('capture').onclick=()=>{let a=document.createElement('a');a.download='field-t'+t.toFixed(2)+'.png';a.href=canvas.toDataURL();a.click()};$('clean').onclick=()=>document.body.classList.add('clean');canvas.ondblclick=()=>document.body.classList.remove('clean');
})();

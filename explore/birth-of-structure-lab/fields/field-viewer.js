'use strict';
(()=>{
const $=s=>document.getElementById(s),canvas=$('field'),ctx=canvas.getContext('2d'),N=canvas.width;
let camera={cx:0,cy:0,w:16},model,t=0,playing=false,last=0;
function setup(){const v=$('seed').value;model=FieldEngine.create({seeds:v==='one'?[{x:0,y:0,a:1}]:[{x:-1.25,y:0,a:.5},{x:1.25,y:0,a:v==='two'?.5:-.5}]});draw()}
function draw(){
 const f=model.frame(t),a=model.tile(f,camera,N,N),im=ctx.createImageData(N,N),gain=10**Number($('gain').value),layer=$('layer').value;
 for(let i=0;i<N*N;i++){let e=a[3*i],bx=a[3*i+1],by=a[3*i+2],b=Math.hypot(bx,by),u=(e*e+b*b)/2,v=Math.min(1,Math.sqrt(gain*(layer==='E'?Math.abs(e):layer==='B'?b:layer==='U'?u:Math.abs(e)*b))),r=8,g=12,bl=24;
 if(layer==='E'){r+=(e>=0?247:25)*v;g+=115*v;bl+=(e>=0?30:230)*v}else if(layer==='B'){r+=25*v;g+=220*v;bl+=205*v}else if(layer==='U'){r+=247*v;g+=190*v;bl+=50*v}else{r+=40*v;g+=150*v;bl+=200*v}
 im.data.set([r,g,bl,255],4*i)}
 ctx.putImageData(im,0,0);
 if(layer==='S'){ctx.strokeStyle='#e3fbff';for(let y=8;y<N;y+=14)for(let x=8;x<N;x+=14){let i=(y*N+x)*3,e=a[i],u=-e*a[i+2],v=-e*a[i+1],m=Math.hypot(u,v);if(m<.0001)continue;let len=Math.min(10,2+25*Math.sqrt(m));u*=len/m;v*=len/m;let ang=Math.atan2(v,u);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+u,y+v);ctx.lineTo(x+u-4*Math.cos(ang-.5),y+v-4*Math.sin(ang-.5));ctx.moveTo(x+u,y+v);ctx.lineTo(x+u-4*Math.cos(ang+.5),y+v-4*Math.sin(ang+.5));ctx.stroke()}}
 $('timeValue').textContent=t.toFixed(2);$('time').value=t;$('readout').textContent='Total energy '+model.energy(f).toFixed(6)+' · camera width '+camera.w.toFixed(2);
}
function time(v){t=Math.min(6,Math.max(0,v));draw()}
function stop(){playing=false;$('play').textContent='Play'}
$('play').onclick=()=>{if(playing){stop();return}if(t>=6)t=0;playing=true;last=0;$('play').textContent='Pause';requestAnimationFrame(loop)};
function loop(now){if(!playing)return;if(!last||now-last>=75){last=now;time(t+.05)}if(t>=6)stop();else requestAnimationFrame(loop)}
$('time').oninput=()=>{stop();time(+$('time').value)};$('step').onclick=()=>{stop();time(t+.1)};$('reset').onclick=()=>{stop();time(0)};$('seed').onchange=()=>{stop();t=0;setup()};$('layer').onchange=draw;$('gain').oninput=draw;
$('home').onclick=()=>{camera={cx:0,cy:0,w:16};draw()};function zoom(f){camera.w=Math.max(.1,Math.min(32,camera.w*f));draw()}$('zoomIn').onclick=()=>zoom(.7);$('zoomOut').onclick=()=>zoom(1/.7);canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
let drag=null;canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};canvas.onpointermove=e=>{if(!drag)return;let s=camera.w/canvas.getBoundingClientRect().width;camera.cx-=(e.clientX-drag.x)*s;camera.cy+=(e.clientY-drag.y)*s;drag={x:e.clientX,y:e.clientY};draw()};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
$('capture').onclick=()=>{let a=document.createElement('a');a.download='maxwell-t'+t.toFixed(2)+'.png';a.href=canvas.toDataURL();a.click()};setup();
})();

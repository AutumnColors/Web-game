'use strict';
(() => {
 const $=id=>document.getElementById(id),api=ScaleInvariance;
 const {TAU,phase,value,cycles,detailSpan,scaleFactor}=api;
 const depthInput=$('depth'),spanInput=$('span');
 function canvas(id){
  const el=$(id),rect=el.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(el.width!==w||el.height!==h){el.width=w;el.height=h;}
  return {ctx:el.getContext('2d'),w,h,dpr};
 }
 function color(v){
  const base=[21,38,50],end=v<0?[239,151,96]:[114,232,206],t=Math.abs(v);
  return 'rgb('+base.map((c,i)=>Math.round(c+(end[i]-c)*t)).join(',')+')';
 }
 function drawRing(kind,d,s){
  const {ctx,w,h,dpr}=canvas(kind+'-ring'),r=Math.min(w,h)*.46,inner=r*.16,band=r-inner,cx=w/2,cy=h/2;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#070f17';ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fill();
  // Sample each radial pixel over its interval to avoid aliasing into fictitious rings.
  const n=Math.max(1,Math.ceil(band));
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,center=r-t*band;
   let sum=0;for(let k=0;k<8;k++)sum+=value(kind,d+s*(j+(k+.5)/8)/n);
   ctx.strokeStyle=color(sum/8);ctx.lineWidth=band/n+0.6;
   ctx.beginPath();ctx.arc(cx,cy,center,0,TAU);ctx.stroke();
  }
  ctx.strokeStyle='#617381';ctx.lineWidth=dpr*.7;
  for(const radius of [r,inner]){ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.stroke();}
  return Math.abs(phase(kind,d+s)-phase(kind,d+s-s/Math.max(1,band/dpr)))>Math.PI;
 }
 function drawWave(kind,d,s){
  const {ctx,w,h,dpr}=canvas(kind+'-wave'),left=3*dpr,right=w-left,mid=h/2,amp=h*.42;
  ctx.clearRect(0,0,w,h);ctx.strokeStyle='#364b59';ctx.lineWidth=dpr*.7;
  for(const y of [mid-amp,mid,mid+amp]){ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();}
  const n=Math.max(2,Math.ceil((right-left)*2),Math.ceil(cycles(kind,d,s)*32));
  ctx.strokeStyle=kind==='invariant'?'#79e8cb':'#ffcc87';ctx.lineWidth=dpr*1.2;ctx.beginPath();
  for(let i=0;i<=n;i++){const t=i/n,x=left+(right-left)*t,y=mid-amp*value(kind,d+s*t);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
  ctx.stroke();
 }
 function update(){
  const level=+depthInput.value,d=level*TAU,s=+spanInput.value*TAU;
  $('magnification').textContent=(level===0?'1':scaleFactor(d).toExponential(3))+'×';
  $('span-value').textContent=(s/TAU*100).toFixed(1)+'%';
  $('range').textContent='x: '+Math.exp(-d).toExponential(3)+' → '+Math.exp(-d-s).toExponential(3);
  $('previous').disabled=level<=0;$('next').disabled=level>=6;
  let unresolved=false;
  for(const kind of ['invariant','changing']){
   $(kind+'-cycles').textContent=cycles(kind,d,s).toFixed(2);
   unresolved=drawRing(kind,d,s)||unresolved;drawWave(kind,d,s);
  }
  $('resolution').textContent=unresolved?'Some rings are below 2 screen pixels. Resolve detail to see individual waves.':'';
 }
 depthInput.addEventListener('input',update);spanInput.addEventListener('input',update);
 $('previous').onclick=()=>{depthInput.value=Math.max(0,+depthInput.value-1);update();};
 $('next').onclick=()=>{depthInput.value=Math.min(6,+depthInput.value+1);update();};
 $('reset').onclick=()=>{depthInput.value=0;spanInput.value=1;update();};
 $('full-window').onclick=()=>{spanInput.value=1;update();};
 $('detail').onclick=()=>{spanInput.value=detailSpan(+depthInput.value*TAU)/TAU;update();};
 new ResizeObserver(update).observe($('invariant-ring'));
 update();
})();

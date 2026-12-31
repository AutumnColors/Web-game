'use strict';
(() => {
 const $=id=>document.getElementById(id),api=ScaleInvariance;
 const {TAU,phase,value,cycles,detailSpan,scaleFactor,mismatch,rgb}=api;
 const depthInput=$('depth'),spanInput=$('span'),field=$('field'),projection=$('projection'),layer=$('layer');
 const query=new URLSearchParams(location.search),source=query.get('from');
 if(['both','invariant','changing'].includes(query.get('field')))field.value=query.get('field');
 if(['log','cartesian'].includes(query.get('projection')))projection.value=query.get('projection');
 if(['log-wave','log-chirp'].includes(source)){$('back-link').href='../mathematical-atlas/#id=space:'+source;$('back-link').textContent='← Mathematical Atlas';}
 function canvas(id){
  const el=$(id),rect=el.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(el.width!==w||el.height!==h){el.width=w;el.height=h;}
  return {ctx:el.getContext('2d'),w,h,dpr};
 }
 const sample=(kind,s)=>layer.value==='mismatch'?mismatch(kind,s)/2:value(kind,s);
 const color=v=>'rgb('+rgb(v).join(',')+')';
 function phaseWidth(kind,a,b){return Math.abs(phase(kind,b)-phase(kind,a));}
 function drawRing(kind,d,s){
  const {ctx,w,h,dpr}=canvas(kind+'-ring'),r=Math.min(w,h)*.46,cartesian=projection.value==='cartesian',inner=cartesian?0:r*.16,band=r-inner,cx=w/2,cy=h/2;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#070f17';ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fill();
  const n=Math.max(1,Math.ceil(band)),coord=t=>cartesian?d-Math.log1p(-t):d+s*t;
  let unresolved=false;
  // In Cartesian coordinates the center is singular. Never invent aliased rings: mask intervals with > π phase change per pixel.
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,center=r-t*band,lo=coord(j/n),hi=coord((j+1)/n);
   const invariantMismatch=kind==='invariant'&&layer.value==='mismatch';
   const high=layer.value==='mismatch'&&!invariantMismatch?hi+TAU:hi;
   const low=layer.value==='mismatch'&&!invariantMismatch?lo+TAU:lo;
   const unresolvedPixel=!Number.isFinite(hi)||(!invariantMismatch&&phaseWidth(kind,low,high)>Math.PI);
   let sum=0;
   if(!unresolvedPixel)for(let k=0;k<8;k++)sum+=sample(kind,coord((j+(k+.5)/8)/n));
   ctx.strokeStyle=unresolvedPixel?'#59717e':color(sum/8);
   ctx.lineWidth=band/n+0.6;ctx.beginPath();ctx.arc(cx,cy,center,0,TAU);ctx.stroke();
   unresolved=unresolved||unresolvedPixel;
  }
  ctx.strokeStyle='#617381';ctx.lineWidth=dpr*.7;
  for(const radius of [r,inner])if(radius>0){ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.stroke();}
  if(cartesian){ctx.fillStyle='#070f17';ctx.beginPath();ctx.arc(cx,cy,Math.max(1,dpr),0,TAU);ctx.fill();}
  return unresolved;
 }
 function drawWave(kind,d,s){
  const {ctx,w,h,dpr}=canvas(kind+'-wave'),left=3*dpr,right=w-left,mid=h/2,amp=h*.42;
  ctx.clearRect(0,0,w,h);ctx.strokeStyle='#364b59';ctx.lineWidth=dpr*.7;
  for(const y of [mid-amp,mid,mid+amp]){ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();}
  const n=Math.max(2,Math.ceil((right-left)*2),Math.ceil(cycles(kind,d+(layer.value==='mismatch'?TAU:0),s)*32));
  ctx.strokeStyle=kind==='invariant'?'#79e8cb':'#ffcc87';ctx.lineWidth=dpr*1.2;ctx.beginPath();
  for(let i=0;i<=n;i++){const t=i/n,x=left+(right-left)*t,y=mid-amp*sample(kind,d+s*t);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
  ctx.stroke();
 }
 function update(){
  const level=+depthInput.value,d=level*TAU,s=+spanInput.value*TAU,cartesian=projection.value==='cartesian';
  $('magnification').textContent=(level===0?'1':scaleFactor(d).toExponential(3))+'×';
  $('span-value').textContent=(s/TAU*100).toFixed(1)+'%';
  $('range').textContent='Log trace x: '+Math.exp(-d).toExponential(3)+' → '+Math.exp(-d-s).toExponential(3);
  $('previous').disabled=level<=0;$('next').disabled=level>=6;
  $('legend-min').textContent=layer.value==='mismatch'?'−2':'−1';$('legend-max').textContent=layer.value==='mismatch'?'+2':'+1';
  $('specimens').classList.toggle('single',field.value!=='both');
  $('projection-note').textContent=cartesian?'The circular images use true Cartesian radius, from x = '+Math.exp(-d).toExponential(3)+' at the rim to zero at the center. Grey marks unresolved rings; zero itself is undefined. The lower traces retain logarithmic coordinates. Resolve detail switches to the logarithmic microscope.':'Both microscopes show the same logarithmic interval. The center is excluded (x = 0 is undefined). Each scale step multiplies magnification by e^(2π) ≈ 535.49. Resolve detail narrows the window for both.';
  let unresolved=false;
  for(const kind of ['invariant','changing']){
   const visible=field.value==='both'||field.value===kind;
   $(kind+'-specimen').hidden=!visible;
   if(!visible)continue;
   $(kind+'-cycles').textContent=cycles(kind,d,s).toFixed(2);
   unresolved=drawRing(kind,d,s)||unresolved;drawWave(kind,d,s);
  }
  $('resolution').textContent=unresolved?'Grey regions hide unresolved radial oscillations. Resolve detail to see individual waves.':'';
 }
 for(const input of [depthInput,spanInput,field,projection,layer])input.addEventListener('input',update);
 $('previous').onclick=()=>{depthInput.value=Math.max(0,+depthInput.value-1);update();};
 $('next').onclick=()=>{depthInput.value=Math.min(6,+depthInput.value+1);update();};
 $('reset').onclick=()=>{depthInput.value=0;spanInput.value=1;update();};
 $('full-window').onclick=()=>{spanInput.value=1;update();};
 $('detail').onclick=()=>{projection.value='log';spanInput.value=detailSpan(+depthInput.value*TAU)/TAU;update();};
 const observer=new ResizeObserver(update);
 for(const kind of ['invariant','changing'])observer.observe($(kind+'-ring'));
 update();
})();

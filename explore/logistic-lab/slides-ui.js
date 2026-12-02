(()=>{'use strict';
const $=id=>document.getElementById(id),R=window.LogisticReconstruction,D=window.LogisticDirections,S=window.LogisticSlides,canvas=$('plot'),ctx=canvas.getContext('2d');
const green='#35d3b1',purple='#ae9af5',gold='#efb75f',muted='#a4bcbf';
let m,built=0,particles=[],queued=0,arrived=0,launched=0,playing=false,credit=0,last=0,raf=0,cache=null,hist=new Uint32Array(80),trace=null,reference=null,tap=0;
function request(){if(!raf)raf=requestAnimationFrame(now=>{raf=0;draw(now)})}
function clear(){particles=[];queued=arrived=launched=0;playing=false;credit=last=0;hist.fill(0);trace=null;update();request()}
function update(){
 $('status').textContent=m.N+' green pipes · '+built+' / '+m.N+' purple slides · r → '+m.end;
 $('stats').textContent=arrived+' arrived · '+particles.length+' in flight · '+queued+' queued'+(built===m.N?' · seam max Δx '+Math.max(...m.seam.map(s=>s.gap)).toExponential(2):'');
 $('previous').disabled=built===0;$('next').disabled=$('all').disabled=built===m.N;
 for(const id of ['send-one','send-batch','play'])$(id).disabled=built!==m.N;
 $('play').textContent=playing?'Pause':'Play';$('play').setAttribute('aria-pressed',String(playing));
}
function compute(){m=S.build(R,D,+$('depth').value,+$('end').value,+$('resolution').value);built=0;cache=reference=null;clear()}
function setBuild(n){built=Math.min(m.N,Math.max(0,n));cache=null;clear()}
function send(n){if(built!==m.N)return;queued+=n;credit=Math.max(credit,1);last=0;update();request()}
function makeReference(){
 if(reference)return reference;const a=[];const cols=420;
 for(let i=0;i<=cols;i++){const t=m.rightEnd*i/cols,r=i===cols?m.end:m.rAt(t);let x=.5001234;for(let j=0;j<2400;j++)x=D.f(x,r);const values=[];for(let j=0;j<450;j++){x=D.f(x,r);values.push(x)}a.push({t,values})}
 return reference=a;
}
function label(s,x,y,color=muted,size=11,align='center'){ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillText(s,x,y)}
function geometry(w,h){
 const x0=24,x1=w-24,top=25,bottom=Math.max(top+20,h-55),pad=.035;
 const scale=(bottom-top)/(m.rightEnd-m.leftStart+2*pad);
 return {x0,x1,top,bottom,X:x=>x0+(x+.025)/1.05*(x1-x0),Y:t=>top+(t-m.leftStart+pad)*scale};
}
function background(w,h,dpr,g){
 const c=document.createElement('canvas');c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);const q=c.getContext('2d');q.scale(dpr,dpr);q.fillStyle='#07171e';q.fillRect(0,0,w,h);
 const {X,Y,x0,x1,top,bottom}=g;
 function path(points,color,width=1){q.strokeStyle=color;q.lineWidth=width;q.beginPath();points.forEach((p,i)=>i?q.lineTo(X(p.x),Y(p.t)):q.moveTo(X(p.x),Y(p.t)));q.stroke()}
 q.save();q.beginPath();q.rect(x0,top,x1-x0,bottom-top);q.clip();
 q.strokeStyle='rgba(164,188,191,.10)';for(let i=0;i<=10;i++){q.beginPath();q.moveTo(X(i/10),top);q.lineTo(X(i/10),bottom);q.stroke()}
 if($('reference').value==='on'){q.fillStyle='rgba(174,154,245,.12)';for(const col of makeReference())for(const x of col.values)q.fillRect(X(x),Y(col.t),.8,.8)}
 for(const stage of m.stages)for(const p of stage.paths)path(p,green,m.N<=8?1.5:1);
 q.strokeStyle='rgba(239,183,95,.65)';q.setLineDash([3,4]);q.beginPath();q.moveTo(x0,Y(0));q.lineTo(x1,Y(0));q.stroke();q.setLineDash([]);
 for(let j=0;j<built;j++){
  const c=m.curves[j];q.strokeStyle=purple;q.globalAlpha=m.N<=8?.95:m.N<=32?.65:.35;q.lineWidth=m.N<=8?1.4:1;q.beginPath();
  for(let i=0;i<c.length;i++){const x=X(c[i]),y=Y(m.ts[i]);i?q.lineTo(x,y):q.moveTo(x,y)}q.stroke();
 }
 q.globalAlpha=.8;
 for(const s of m.seam.filter(s=>s.slide<=built)){q.strokeStyle=gold;q.lineWidth=1;q.beginPath();q.moveTo(X(s.green),Y(0));q.lineTo(X(s.purple),Y(0));q.stroke()}
 q.restore();return c;
}
function draw(now){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(w<2||h<2||!m)return;
 const dpr=Math.min(2,devicePixelRatio||1),bw=Math.round(w*dpr),bh=Math.round(h*dpr);
 if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;cache=null}
 ctx.setTransform(dpr,0,0,dpr,0,0);const g=geometry(w,h),{X,Y,x0,x1,bottom}=g;
 if(!cache)cache=background(w,h,dpr,g);ctx.drawImage(cache,0,0,w,h);
 label('Green · periodic pipes',w/2,13,green);label('Phase-matched seam · approximate',w/2,Y(0)-5,gold,10);
 if(built===0)label('Build purple slides to reveal the geometry',w/2,(Y(0)+bottom)/2,purple,12);
 if(trace){const c=m.curves[trace.slide-1];ctx.strokeStyle=gold;ctx.lineWidth=1.6;ctx.beginPath();for(let i=0;i<c.length;i++){i?ctx.lineTo(X(c[i]),Y(m.ts[i])):ctx.moveTo(X(c[i]),Y(m.ts[i]))}ctx.stroke()}
 const dt=last?Math.min(.08,(now-last)/1000):0;last=now;
 if(playing||queued||particles.length){
  credit+=dt*250;
  while((playing||queued>0)&&credit>=1&&particles.length<1100){credit--;if(queued)queued--;const route=S.launch(m,Math.random,$('rule').value);particles.push({route,u:0});launched++;if(launched===1)trace=route}
  if(!queued&&!playing)credit=0;
  const alive=[];for(const p of particles){p.u+=dt/4.5;if(p.u>=1){arrived++;hist[Math.max(0,Math.min(hist.length-1,Math.floor(p.route.exit*hist.length)))]++}else alive.push(p)}particles=alive;
 }
 ctx.fillStyle='#f6df9f';for(const p of particles){const q=S.position(m,p.route,p.u);ctx.beginPath();ctx.arc(X(q.x),Y(q.t),1.9,0,Math.PI*2);ctx.fill()}
 const peak=Math.max(1,...hist),hy=bottom+34;ctx.fillStyle=purple;for(let i=0;i<hist.length;i++){const bh=hist[i]/peak*20;ctx.fillRect(X(i/hist.length),hy-bh,Math.max(.5,(X(1)-X(0))/hist.length-1),bh)}
 label('Exit counts · '+arrived+' arrivals',w/2,Math.min(h-3,hy+12),muted,10);
 label('r = '+m.end,x1,bottom+10,purple,10,'right');
 Object.assign(canvas.dataset,{period:String(m.N),built:String(built),arrived:String(arrived),launched:String(launched),queued:String(queued),inFlight:String(particles.length),histogramTotal:String(hist.reduce((a,b)=>a+b,0)),playing:String(playing),end:String(m.end),sampleCount:String(m.ts.length)});
 update();if(playing||queued||particles.length)request();else last=0;
}
$('depth').onchange=$('end').onchange=$('resolution').onchange=compute;
$('reference').onchange=()=>{cache=null;request()};$('rule').onchange=clear;
$('next').onclick=()=>setBuild(built===0?1:built*2);$('previous').onclick=()=>setBuild(built<=1?0:built/2);$('all').onclick=()=>setBuild(m.N);$('reset').onclick=()=>setBuild(0);
$('send-one').onclick=()=>send(1);$('send-batch').onclick=()=>send(1000);$('play').onclick=()=>{playing=!playing;last=0;update();request()};$('clear').onclick=clear;
$('more').onclick=()=>{const h=$('settings').hidden;$('settings').hidden=!h;$('more').setAttribute('aria-expanded',String(h))};
$('clean').onclick=()=>{$('settings').hidden=true;$('more').setAttribute('aria-expanded','false');document.body.classList.add('clean');cache=null;request()};
canvas.addEventListener('pointerup',()=>{const now=performance.now();if(now-tap<350&&document.body.classList.contains('clean')){document.body.classList.remove('clean');cache=null;request()}tap=now});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('clean');$('settings').hidden=true;$('more').setAttribute('aria-expanded','false');cache=null;request()}});
new ResizeObserver(()=>{cache=null;request()}).observe($('space'));compute();
})();
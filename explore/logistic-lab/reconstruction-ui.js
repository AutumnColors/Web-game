(()=>{
'use strict';
const M=window.LogisticReconstruction,$=id=>document.getElementById(id),canvas=$('plot'),ctx=canvas.getContext('2d'),space=$('space');
const green='#35d3b1',amber='#efb75f',purple='#ae9af5',white='#dcebea',muted='#9db6bb';
let data=M.build(128),step=0,timer=null,raf=0,lastTap=0;
const fromUniversal=new URLSearchParams(location.search).get('from')==='universal';if(fromUniversal)$('back').href='../birth-of-structure-lab/';
function text(t,x,y,size=12,align='center',color=muted,maxWidth){ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(t,x,y,Math.max(1,maxWidth??(align==='center'?2*Math.min(x,canvas.clientWidth-x):align==='right'?x-3:canvas.clientWidth-x-5)))}
function line(points,color,width=1,alpha=1,dash=[]){if(points.length<2)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.setLineDash(dash);ctx.beginPath();for(let i=0;i<points.length;i++){if(i)ctx.lineTo(...points[i]);else ctx.moveTo(...points[i]);}ctx.stroke();ctx.restore()}
function dot(x,y,color,r=2){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()}
function stop(){if(timer!==null){clearInterval(timer);timer=null;}$('play').textContent='Play'}
function setStep(k){step=Math.max(0,Math.min(7,k));if(step===7)stop();sync();requestDraw()}
function sync(){$('stage').textContent=M.steps[step][0];$('count').textContent=(step+1)+' / 8';$('description').textContent=M.steps[step][1];$('progress').value=step;$('previous').disabled=step===0;$('next').disabled=step===7;$('returnLegend').hidden=step!==7||!['return','both'].includes($('links').value);canvas.dataset.step=String(step);canvas.dataset.period=String(data.N);}
function requestDraw(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(w<2||h<2)return;
 const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle='#07171e';ctx.fillRect(0,0,w,h);
 const log=$('coordinate').value==='auto'?step>=1:$('coordinate').value==='log',mode=step>=6?$('normalization').value:'raw',linkMode=step===7?$('links').value:'none',split=step>=4,cut=step>=5,parity=step>=3,normalized=step>=6&&mode!=='raw',gap=split&&linkMode!=='none'?Math.min(78,w*.17):0;
 const x0=Math.min(35,w*.085),x1=w-x0,mid=w/2,ml=mid-gap/2,mr=mid+gap/2,y0=50,y1=Math.max(y0+10,h-55),pw=x1-x0;
 // Fixed endpoint is the finite seam, not the infinite accumulation point.
 const lo=normalized?.64:.30,hi=.94,Y=v=>y1-(v-lo)/(hi-lo)*(y1-y0),T=r=>M.position(r,data.star,log);
 const X=(r,s)=>split?s===0?x0+(ml-x0)*T(r):x1-(x1-mr)*T(r):x0+pw*T(r);
 const V=(v,r,s)=>s===0&&normalized?M.normalize(v,r,data.star,mode):v;
 for(let i=0;i<=5;i++){const v=lo+(hi-lo)*i/5;line([[x0,Y(v)],[x1,Y(v)]],'#9db6bb',.7,.12);if(w>340)text(v.toFixed(2),x0-5,Y(v)+3,9,'right')}
 if(split){line([[mid,y0-5],[mid,y1+4]],white,1,.35,[4,5]);text('Even / A',x0+(ml-x0)/2,38,11,'center',green);text('Odd / B',mr+(x1-mr)/2,38,11,'center',amber)}
 else {text('Birth',x0,y1+16,10,'left');text('Finite endpoint',x1,y1+16,10,'right');if(step>=1)line([[x1,y0],[x1,y1]],white,1,.45,[4,4]);}
 text('Period '+data.N+' · r = '+data.star.toFixed(10),w/2,17,12,'center',white);
 if(step>=1)text((log?'Log distance to ':'Linear distance toward ')+'r∞ = '+M.limit.toFixed(10),w/2,28,9);
 ctx.save();ctx.beginPath();ctx.rect(x0-1,y0-2,x1-x0+2,y1-y0+4);ctx.clip();
 for(const stage of data.stages){
  const rows=stage.rows;
  for(let j=0;j<stage.n;j++){
   const family=j%2;
   const sides=split?(cut?[family]:[0,1]):[0];
   for(const s of sides){
    const pts=rows.map(q=>[X(q.r,s),Y(V(q.v[j],q.r,s))]);
    const c=parity?(family===0?green:amber):'#b1e4d9';
    line(pts,c,data.N<=16?1.6:data.N<=64?1.15:.85,split&&!cut?.57:.92);
   }
  }
 }
 if(step>=2&&step<4)for(const v of data.A.concat(data.B))dot(x1,Y(v),white,1.7);
 if(step>=6){
  for(const p of data.pairs){
   const a=V(p.a,data.star,0),b=p.b,ret=V(p.next,data.star,0);
   if(linkMode==='forward'||linkMode==='both')line([[ml,Y(a)],[mr,Y(b)]],green,1,.55);
   if(linkMode==='return'||linkMode==='both')line([[mr,Y(b)],[mid,Y((b+ret)/2)],[ml,Y(ret)]],purple,1,.46);
   if(gap>0){dot(ml,Y(a),green,1.3);dot(mr,Y(b),amber,1.3)}
  }
 }
 if(step===7&&$('probe').value!=='none'){
  const side=+$('direction').value,p=M.probe(data,$('probe').value,side,mode),q=p.entry,other=p.exit;
  for(let k=0;k<data.stages.length;k++){
   const stage=data.stages[k],j=p.route[k],j2=other%stage.n;
   line(stage.rows.map(r=>[X(r.r,side),Y(V(r.v[j],r.r,side))]),'#fff3bd',2.6,1);
   line(stage.rows.map(r=>[X(r.r,1-side),Y(V(r.v[j2],r.r,1-side))]),'#fff3bd',2.6,1);
  }
  const a=data.pairs[Math.floor(q/2)],z=side===0?a.b:a.next;
  line([[X(data.star,side),Y(V(side===0?a.a:a.b,data.star,side))],[X(data.star,1-side),Y(V(z,data.star,1-side))]],'#fff3bd',2,1);
 }
 ctx.restore();
 if(split){text('Birth',x0,y1+16,10,'left');text('Join',mid,y1+16,10);text('Birth',x1,y1+16,10,'right');}
 const seamErr=Math.max(...data.pairs.map(p=>Math.abs(V(p.a,data.star,0)-p.b)));
 const footer=step>=6?'Seam error '+seamErr.toExponential(1)+' · '+data.N/2+' dynamical pairs':step>=4?'Reflected parameter coordinate · finite seam':'Stable period-doubling cascade · no chaotic continuation';
 text(footer,w/2,y1+31,10);
 canvas.dataset.renderedStep=String(step);canvas.dataset.renderedPeriod=String(data.N);canvas.dataset.seamError=String(seamErr);canvas.dataset.renderedNormalization=mode;canvas.dataset.renderedLinks=linkMode;
}
$('depth').onchange=()=>{stop();data=M.build(+$('depth').value);sync();requestDraw()};
$('next').onclick=()=>{stop();setStep(step+1)};$('previous').onclick=()=>{stop();setStep(step-1)};$('reset').onclick=()=>{stop();setStep(0)};
$('play').onclick=()=>{if(timer!==null){stop();return;}if(step===7)setStep(0);$('play').textContent='Pause';timer=setInterval(()=>setStep(step+1),1250)};
$('more').onclick=()=>{const h=$('settings').hidden;$('settings').hidden=!h;$('more').setAttribute('aria-expanded',String(h))};
for(const id of ['coordinate','normalization','links','probe','direction'])$(id).onchange=()=>{sync();requestDraw()};
$('clean').onclick=()=>{$('settings').hidden=true;$('more').setAttribute('aria-expanded','false');document.body.classList.add('clean');requestDraw()};
canvas.addEventListener('pointerup',()=>{const now=performance.now();if(now-lastTap<350&&document.body.classList.contains('clean')){document.body.classList.remove('clean');requestDraw()}lastTap=now});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('clean');$('settings').hidden=true;$('more').setAttribute('aria-expanded','false');requestDraw()}if(e.target.matches('button,select,input'))return;if(e.key==='ArrowRight'){stop();setStep(step+1)}if(e.key==='ArrowLeft'){stop();setStep(step-1)}});
new ResizeObserver(requestDraw).observe(space);sync();requestDraw();
})();
(()=>{
'use strict';
const R=window.LogisticReconstruction,M=window.LogisticResidual,$=id=>document.getElementById(id),canvas=$('plot'),ctx=canvas.getContext('2d'),space=$('space'),green='#35d3b1',amber='#efb75f',white='#dcebea',muted='#9db6bb',purple='#ae9af5',colors=['#35d3b1','#efb75f','#ae9af5','#63a9ef','#f58b9f','#dfdf9a','#e3f2ee'];
let data=R.build(128),audit=M.audit(data),maps=M.returns(R,128),spec=M.spectrum(maps),step=0,timer=null,raf=0,lastTap=0,all=new Map([[128,data]]);
if(new URLSearchParams(location.search).get('from')==='universal')$('back').href='../birth-of-structure-lab/';
function label(s,x,y,size=12,align='center',color=muted){ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillText(s,x,y,Math.max(1,align==='center'?2*Math.min(x,canvas.clientWidth-x):align==='right'?x-2:canvas.clientWidth-x-2))}
function line(p,c,width=1,opacity=1,dash=[]){if(p.length<2)return;ctx.save();ctx.strokeStyle=c;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.stroke();ctx.restore()}
function req(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
function stop(){if(timer!==null){clearInterval(timer);timer=null}$('play').textContent='Play'}
function sync(){$('stage').textContent=M.steps[step][0];$('count').textContent=(step+1)+' / 8';$('description').textContent=M.steps[step][1];$('progress').value=step;$('previous').disabled=step===0;$('next').disabled=step===7;$('greenLegend').textContent=step===4?'Corrected fixed law':step>=5?'Measured curves':'Fixed law';$('orangeLegend').textContent=step>=5?'':'Local law';$('orangeLegend').hidden=step>=5;}
function setStep(n){step=Math.max(0,Math.min(7,n));if(step===7)stop();sync();req()}
function load(n){if(!all.has(n))all.set(n,R.build(n));data=all.get(n);audit=M.audit(data);maps=M.returns(R,n);spec=M.spectrum(maps);req()}
function axes(w,h,lo,hi,top=54,bottom=54){const x0=Math.min(42,w*.12),x1=w-10,y0=top,y1=Math.max(y0+10,h-bottom),Y=v=>y1-(v-lo)/(hi-lo)*(y1-y0);for(let j=0;j<=4;j++){const v=lo+(hi-lo)*j/4;line([[x0,Y(v)],[x1,Y(v)]],muted,.7,.14);label(Math.abs(v)<.01&&v!==0?v.toExponential(1):v.toFixed(2),x0-4,Y(v)+3,9,'right')}return {x0,x1,y0,y1,Y}}
function device(w,h){
 const corrected=step===4,split=$('overlay').value==='separate'||($('overlay').value==='auto'&&step<2),gap=step===2,log=$('coordinate').value==='log',mid=w/2;
 // The opening frame uses the original reconstruction geometry.
 const A=axes(w,h,.64,.94),{x0,x1,y0,y1,Y}=A;
 const X=(r,side)=>{const t=R.position(r,data.star,log);return split?(side===0?x0+(mid-x0)*t:x1-(x1-mid)*t):x0+(x1-x0)*t};
 label('Period '+data.N+' · R = '+data.star.toFixed(10),w/2,16,12,'center',white);
 label(step===0?'Fixed fold and original odd family':step===1?'Green: R x(1−x) · orange: r x(1−x)':step===2?'Same input, same parameter, different laws':step===3?'Green / orange = R/r': 'Green × r/R = orange',w/2,34,11);
 ctx.save();ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();
 if(split)line([[mid,y0],[mid,y1]],white,1,.4,[3,4]);
 for(const s of data.stages)for(let j=0;j<s.n;j+=2){
  const p=s.rows.map(q=>M.paired(q.v[j],q.r,data.star));
  // In step 1 the orange path is the original odd successor branch.
  line(p.map(q=>[X(q.r,0),Y(corrected?q.corrected:q.green)]),green,1.6,.86);
  line(p.map((q,i)=>[X(q.r,1),Y(step===0?s.rows[i].v[j+1]:q.orange)]),amber,corrected?1:1.2,corrected?.95:.9,corrected?[3,3]:[]);
  if(gap)for(let i=0;i<p.length;i+=Math.max(1,Math.floor(p.length/10))){const q=p[i];line([[X(q.r,0),Y(q.green)],[X(q.r,1),Y(q.orange)]],purple,.9,.46)}
 }
 ctx.restore();
 label(split?'Birth                 Join                 Birth':'Moving parameter r → R',w/2,y1+15,10);
 const note=step===4?'Max corrected error: '+audit.maxResidual.toExponential(2):step===3?'Stretch '+(data.star/3).toFixed(5)+' → 1':step===2?'Max raw gap: '+audit.maxGap.toFixed(6):'Finite seam · '+data.N/2+' paired successors';
 label(note,w/2,y1+30,11,'center',white);
}
function generations(w,h){
 const {x0,x1,y0,y1,Y}=axes(w,h,.64,.94,44,56),max=R.limit,log=$('coordinate').value==='log',X=r=>x0+(x1-x0)*(log?Math.log((max-3)/(max-r))/Math.log((max-3)/(max-data.star)):(r-3)/(data.star-3));
 label('Fixed endpoint views · common parameter axis',w/2,16,12,'center',white);
 const ns=R.periods.filter(n=>n<=data.N);
 ctx.save();ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();
 ns.forEach((n,k)=>{if(!all.has(n))all.set(n,R.build(n));const d=all.get(n);for(const s of d.stages)for(let j=0;j<s.n;j+=2)line(s.rows.map(q=>[X(q.r),Y(M.paired(q.v[j],q.r,d.star).green)]),colors[k],1.1,.7);line([[X(d.star),y0],[X(d.star),y1]],colors[k],1,.6,[3,4])});
 ctx.restore();ns.forEach((n,k)=>label(String(n),x0+(x1-x0)*(k+.5)/ns.length,y1+17,11,'center',colors[k]));
 label('Each depth has its own R; no artificial endpoint alignment.',w/2,y1+34,10);
}
function diagnostics(w,h){
 const domain=+$('domain').value,idx=maps.x.map((x,i)=>Math.abs(x)<=domain+1e-12?i:-1).filter(i=>i>=0),isGamma=step===7;
 const vectors=isGamma?spec.diffs:maps.maps;
 const top=48,bottom=isGamma?Math.min(138,Math.max(74,h*.35)):58;
 const vals=vectors.flatMap(q=>idx.map(i=>q.y[i])),ext=Math.max(1e-15,...vals.map(Math.abs));
 const lo=isGamma?-ext:Math.min(-.1,...vals),hi=isGamma?ext:Math.max(1.05,...vals),{x0,x1,y0,y1,Y}=axes(w,h,lo,hi,top,bottom),X=x=>x0+(x1-x0)*(x+domain)/(2*domain);
 label(isGamma?'Successive differences Dₙ = gₙ − gₙ₋₁':'Normalized returns at the actual accumulation parameter',w/2,16,12,'center',white);
 label(isGamma?'Unscaled differences · no fitted gamma':'gₙ(u) = [f²ⁿ(½ + sₙu) − ½] / sₙ',w/2,33,11);
 line([[x0,Y(0)],[x1,Y(0)]],muted,.8,.5);
 vectors.forEach((q,k)=>line(idx.map(i=>[X(maps.x[i]),Y(q.y[i])]),colors[k%colors.length],1.5,.85));
 label('−'+domain,x0,y1+14,10);label('0',(x0+x1)/2,y1+14,10);label(String(domain),x1,y1+14,10);
 if(!isGamma){label('Signed sₙ = f²ⁿ(½) − ½ · gₙ(0) = 1',w/2,y1+32,10);return}
 const ratios=domain===1?spec.ratios:M.spectrum({maps:maps.maps.map(q=>({...q,y:idx.map(i=>q.y[i])}))}).ratios;
 if(!ratios.length){label('Select at least 8 branches for a signed ratio.',w/2,y1+37,11,'center',white);return}
 label('Return    signed ratio    shape error',w/2,y1+30,10,'center',white);
 const available=Math.max(1,Math.floor((h-y1-44)/15));ratios.slice(-available).forEach((q,i)=>label(q.from+' → '+q.to+'       '+(q.ratio===null?'—':q.ratio.toFixed(6))+'       '+(q.shapeError===null?'—':(100*q.shapeError).toFixed(1)+'%'),w/2,y1+45+i*15,10,'center',colors[(i+1)%colors.length]));
}
function draw(){const w=canvas.clientWidth,h=canvas.clientHeight;if(w<2||h<2)return;const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#07171e';ctx.fillRect(0,0,w,h);if(h>=125){if(step<=4)device(w,h);else if(step===5)generations(w,h);else diagnostics(w,h)}else label('Rotate for more room',w/2,h/2);Object.assign(canvas.dataset,{renderedStep:String(step),renderedPeriod:String(data.N),maxResidual:String(audit.maxResidual),rawGap:String(audit.maxGap),returnCount:String(maps.maps.length),ratioCount:String(spec.ratios.length)});}
$('depth').onchange=()=>{stop();load(+$('depth').value)};$('next').onclick=()=>{stop();setStep(step+1)};$('previous').onclick=()=>{stop();setStep(step-1)};$('reset').onclick=()=>{stop();setStep(0)};$('play').onclick=()=>{if(timer!==null){stop();return}if(step===7)setStep(0);$('play').textContent='Pause';timer=setInterval(()=>setStep(step+1),1500)};
$('more').onclick=()=>{const h=$('settings').hidden;$('settings').hidden=!h;$('more').setAttribute('aria-expanded',String(h))};for(const id of ['coordinate','overlay','domain'])$(id).onchange=req;$('clean').onclick=()=>{$('settings').hidden=true;$('more').setAttribute('aria-expanded','false');document.body.classList.add('clean');req()};canvas.addEventListener('pointerup',()=>{const now=performance.now();if(now-lastTap<350&&document.body.classList.contains('clean')){document.body.classList.remove('clean');req()}lastTap=now});document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('clean');$('settings').hidden=true;req()}});new ResizeObserver(req).observe(space);sync();req();
})();
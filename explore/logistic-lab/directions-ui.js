(()=>{
'use strict';
const R=window.LogisticReconstruction,D=window.LogisticDirections,$=id=>document.getElementById(id),canvas=$('plot'),ctx=canvas.getContext('2d'),space=$('space'),green='#35d3b1',violet='#ae9af5',gold='#efb75f',muted='#a4bcbf';
let k=0,data=null,columns=[],timer=null,raf=0,lastTap=0;const critical=D.criticalSlice();
if(new URLSearchParams(location.search).get('from')==='universal')$('back').href='../birth-of-structure-lab/';
function text(t,x,y,size=11,align='center',color=muted,max){ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(t,x,y,Math.max(1,max??(align==='center'?2*Math.min(x,canvas.clientWidth-x):align==='right'?x-3:canvas.clientWidth-x-3)))}
function line(points,color,width=1,alpha=1,dash=[]){if(points.length<2)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.setLineDash(dash);ctx.beginPath();for(let i=0;i<points.length;i++)i?ctx.lineTo(...points[i]):ctx.moveTo(...points[i]);ctx.stroke();ctx.restore()}
function dot(x,y,color,r=2){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function requestDraw(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
function stop(){if(timer!==null){clearInterval(timer);timer=null}$('play').textContent='Play inward'}
function compute(){
 data=D.compare(R,R.periods[k],$('match').value);const min=data.gapRight,max=D.M[0]-D.limit,N=180;
 columns=[];
 // Independently sample a fixed logarithmic parameter lattice on the right.
 // Draw only the observed orbit values; periodic windows are left intact.
 for(let i=0;i<=N;i++){
  const r=D.limit+max*Math.pow(min/max,i/N),n=D.count(r);
  if(!n)continue;
  const bs=D.bands(r,n),a=D.audit(bs,r),s=D.sample(r,n,8);
  columns.push({r,n,bs:a.valid?bs:[],values:s.values,lambda:s.lambda});
 }
 $('depth').value=String(data.left.N);$('stage').textContent=data.left.N+' periodic points ↔ '+(data.N??'?')+' trapping bands';$('count').textContent=(k+1)+' / '+R.periods.length;
 const lambda=data.orbit.lambda;
 $('description').textContent='Right λ ≈ '+lambda.toFixed(6)+' · '+(lambda>0?'sampled chaos':lambda<0?'sampled periodic regime':'near critical')+' · '+($('match').value==='generation'?'same generation; unequal parameter gaps':'same parameter gap; band counts can differ')+' · left/right gap ratio '+(data.gapLeft/data.gapRight).toFixed(3);
 $('previous').disabled=k===0;$('next').disabled=k===R.periods.length-1;requestDraw();
}
function change(n){k=Math.max(0,Math.min(R.periods.length-1,n));if(k===R.periods.length-1)stop();compute()}
function cascade(w,h){
 const x0=Math.min(36,w*.09),x1=w-x0,mid=w/2,y0=56,y1=Math.max(y0+15,h-65),half=(x1-x0)/2,min=Math.min(data.gapLeft,data.gapRight)/D.delta,max=D.limit-3;
 const joined=$('seam').value==='joined';
 const X=r=>mid+half*(joined?D.joinedCoordinate(r,data.gapLeft,data.gapRight,max):D.distanceCoordinate(r,min,max)),Y=v=>y1-(v-.29)/(.93-.29)*(y1-y0);
 text('Periodic cascade',x0+half/2,16,12,'center',green);text('Chaotic-band cascade',mid+half/2,16,12,'center',violet);
 text(joined?'Sampled endpoints joined · r∞ = '+D.limit.toFixed(12):'r∞ = '+D.limit.toFixed(12),mid,34,11,'center',gold);
 ctx.save();ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();
 for(let j=0;j<=6;j++){const y=Y(.30+j*.10);line([[x0,y],[x1,y]],muted,.6,.15)}
 for(const sign of [-1,1]){
  const start=joined?(sign<0?data.gapLeft:data.gapRight):min;
  const end=joined?(sign<0?max:D.M[0]-D.limit):max;
  for(let g=start;g<=end*(1+1e-12);g*=D.delta){const x=X(D.limit+sign*g);line([[x,y0],[x,y1]],gold,.7,.28,[2,4]);}
 }
 line([[mid,y0],[mid,y1]],gold,1.2,.8,[4,4]);
 if(!joined&&$('critical').value==='show'&&$('side').value==='both'){ctx.fillStyle=gold;for(const v of critical)ctx.fillRect(mid-1,Y(v),2,1);}
 if($('side').value!=='right'){
  for(const s of data.left.stages)for(let j=0;j<s.n;j++)line(s.rows.map(q=>[X(q.r),Y(q.v[j])]),green,data.left.N<=16?1.5:1,.9);
  const x=X(data.left.star);if(!joined)line([[x,y0],[x,y1]],green,1,.7);for(const z of data.left.A.concat(data.left.B))dot(x,Y(z),green,1.7);
 }
 if($('side').value!=='left'){
  const field=$('field').value;
  // Each column has independent, actual orbit samples. Envelopes are separately
  // colored and never used to manufacture samples in an empty interval.
  const dx=Math.max(.8,(x1-mid)/180);
  if(field==='both'||field==='bands')for(const c of columns){const x=X(c.r);ctx.fillStyle='rgba(174,154,245,.14)';for(const b of c.bs)ctx.fillRect(x-dx/2,Y(b.hi),dx,Math.max(.7,Y(b.lo)-Y(b.hi)))}
  if(field==='both'||field==='samples'){ctx.fillStyle='rgba(174,154,245,.20)';for(const c of columns){const x=X(c.r);for(let i=0;i<Math.min(2048,c.values.length);i++)ctx.fillRect(x,Y(c.values[i]),1,1)}}
  if(field==='edges'){
   // Same thin stroke as the periodic skeleton. Never connect different
   // band counts, failed interval audits, or across unsampled parameters.
   for(let i=1;i<columns.length;i++){
    const a=columns[i-1],b=columns[i];
    if(a.n!==b.n||a.bs.length!==a.n||b.bs.length!==b.n)continue;
    for(let j=0;j<a.n;j++)for(const edge of ['lo','hi'])line([[X(a.r),Y(a.bs[j][edge])],[X(b.r),Y(b.bs[j][edge])]],violet,1,.9);
   }
  }
  const x=X(data.r);if(!joined)line([[x,y0],[x,y1]],violet,1,.75);
  for(const b of data.bands)line([[x,Y(b.lo)],[x,Y(b.hi)]],violet,field==='edges'?1:2,1);
 }
 ctx.restore();
 for(let j=0;j<=6;j++){const v=.30+j*.10;text(v.toFixed(1),x0-4,Y(v)+3,9,'right')}
 text('Left r = '+data.left.star.toFixed(10),x0+half/2,y1+18,10,'center',green);text('Right r = '+data.r.toFixed(10),mid+half/2,y1+18,10,'center',violet);
 text((joined?'Endpoint-relative':'Shared')+' log distance · grid step δ ≈ 4.6692',mid,y1+35,10);
 text(joined?'Display seam only · omitted parameter gap is real':$('critical').value==='show'&&$('side').value==='both'?'Gold center: 2,048 critical iterates · gaps left unsampled':'Unresolved center is not filled or forced to join.',mid,y1+49,10);
}
function phase(w,h){
 const x0=Math.min(36,w*.09),x1=w-x0,y0=48,y1=Math.max(y0+20,h-66),Y=v=>y1-(v-.29)/(.93-.29)*(y1-y0),left=data.left.A.flatMap((v,i)=>[v,data.left.B[i]]),same=data.left.N===data.N;
 text(same?'Corresponding time phases · same generation':'Different band counts · compare sets, not one-to-one pairs',w/2,17,12,'center',gold);
 text('Green: superstable points · violet: right-side trapping intervals',w/2,34,10);
 for(let j=0;j<=6;j++){const v=.30+j*.10;line([[x0,Y(v)],[x1,Y(v)]],muted,.6,.15);text(v.toFixed(1),x0-4,Y(v)+3,9,'right')}
 if(same){
  const order=left.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v),X=j=>x0+(x1-x0)*(j+.5)/order.length;
  for(let j=0;j<order.length;j++){const q=order[j],b=data.bands[q.i],x=X(j);if($('side').value!=='left'&&b){line([[x,Y(b.lo)],[x,Y(b.hi)]],violet,Math.max(1,Math.min(4,(x1-x0)/order.length*.5)),.9)}if($('side').value!=='right'){dot(x,Y(q.v),green,Math.max(1,Math.min(3,(x1-x0)/order.length*.35)))}}
  text('Time phase, displayed in order of left-state value',w/2,y1+18,10);
 }else{
  const xL=x0+(x1-x0)*.3,xR=x0+(x1-x0)*.7;
  if($('side').value!=='right')for(const v of left)line([[xL-20,Y(v)],[xL+20,Y(v)]],green,1.4);
  if($('side').value!=='left')for(const b of data.bands)line([[xR,Y(b.lo)],[xR,Y(b.hi)]],violet,22,.75);
  text(left.length+' points',xL,y1+18,10,'center',green);text(data.bands.length+' bands',xR,y1+18,10,'center',violet);
 }
 const width=data.audit?.totalWidth??NaN;text('Total right interval width '+width.toFixed(8)+' · sampled λ '+data.orbit.lambda.toFixed(6),w/2,y1+36,10);
 text(data.audit?.valid?'Interval images close cyclically under the actual map':'No certified finite band-envelope match at this parameter',w/2,y1+50,10);
}
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(w<2||h<2||!data)return;const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#07171e';ctx.fillRect(0,0,w,h);
 $('critical').disabled=$('seam').value==='joined'||$('view').value!=='cascade';
 if(h>=120){if($('view').value==='cascade')cascade(w,h);else phase(w,h)}else text('Rotate for more room',w/2,h/2);
 Object.assign(canvas.dataset,{renderedPeriod:String(data.left.N),rightCount:String(data.N),renderedView:$('view').value,match:$('match').value,gapLeft:String(data.gapLeft),gapRight:String(data.gapRight),lambda:String(data.orbit.lambda),bandWidth:String(data.audit?.totalWidth??NaN),bandResidual:String(data.audit?.residual??NaN),columnCount:String(columns.length),seam:$('seam').value,field:$('field').value});
}
$('depth').onchange=()=>{stop();change(R.periods.indexOf(+$('depth').value))};$('reset').onclick=()=>{stop();change(0)};$('previous').onclick=()=>{stop();change(k-1)};$('next').onclick=()=>{stop();change(k+1)};
$('play').onclick=()=>{if(timer!==null){stop();return}if(k===R.periods.length-1)change(0);$('play').textContent='Pause';timer=setInterval(()=>change(k+1),1400)};
$('match').onchange=()=>{stop();compute()};for(const id of ['view','field','side','critical','seam'])$(id).onchange=requestDraw;
$('more').onclick=()=>{const h=$('settings').hidden;$('settings').hidden=!h;$('more').setAttribute('aria-expanded',String(h))};$('clean').onclick=()=>{$('settings').hidden=true;$('more').setAttribute('aria-expanded','false');document.body.classList.add('clean');requestDraw()};
canvas.addEventListener('pointerup',()=>{const now=performance.now();if(now-lastTap<350&&document.body.classList.contains('clean')){document.body.classList.remove('clean');requestDraw()}lastTap=now});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('clean');$('settings').hidden=true;$('more').setAttribute('aria-expanded','false');requestDraw()}});
new ResizeObserver(requestDraw).observe(space);compute();
})();
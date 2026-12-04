(()=>{'use strict';
const $=id=>document.getElementById(id),R=window.LogisticReconstruction,D=window.LogisticDirections,S=window.LogisticSlides,T=window.LogisticTwins,canvas=$('plot'),ctx=canvas.getContext('2d');
const EVEN='#6cc6ff',ODD='#ff7eb6',GOLD='#efb75f',GREEN='#35d3b1',MUTED='#a4bcbf';
const alphaRows=T.alphaCheck(R,D);let m,N=32,shift=0,anim=null,cursor=null,sel=null,cacheBase=null,cacheSlides=null,raf=0,audio=null,hear=null,sweep=null,drag=null,tap=0,flash=null;
const fam=s=>s%2?'odd':'even',col=s=>s%2?ODD:EVEN;
function request(){if(!raf)raf=requestAnimationFrame(now=>{raf=0;draw(now)})}
const joined=()=>$('seam').value==='join',pipes=()=>joined()?m.joined:m.stages;
function visible(s){const v=$('view').value;return v==='both'||v===fam(s)}
function fmtR(r){return r.toFixed(6)}
function compute(){
 N=+$('depth').value;m=T.build(R,D,S,N,+$('end').value,+$('resolution').value);
 shift=0;anim=null;sel=null;cursor=m.knots.length?m.knots[0].t:m.rightEnd/2;cacheBase=cacheSlides=null;
 retune();renderKnots();update();request();
}
function geometry(w,h){
 const x0=24,x1=w-24,top=25,bottom=Math.max(top+20,h-67),pad=.035,scale=(bottom-top)/(m.rightEnd-m.leftStart+2*pad);
 return {x0,x1,top,bottom,scale,X:x=>x0+(x+.025)/1.05*(x1-x0),Y:t=>top+(t-m.leftStart+pad)*scale,T:y=>(y-top)/scale+m.leftStart-pad,Xi:px=>(px-x0)/(x1-x0)*1.05-.025};
}
function rowAt(t){const a=m.ts;let lo=0,hi=a.length-1;if(t<=a[0])return 0;if(t>=a[hi])return hi;while(hi-lo>1){const i=(lo+hi)>>1;if(a[i]<=t)lo=i;else hi=i}return t-a[lo]<a[hi]-t?lo:hi}
function value(s,i,u){const a=m.curves[s-1+shift][i];if(!anim)return a;const b=m.curves[s-1+anim.to][i];return a+(b-a)*u}
function layer(w,h,dpr){const c=document.createElement('canvas');c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);const q=c.getContext('2d');q.scale(dpr,dpr);return q}
function drawBase(w,h,dpr,g){
 const q=layer(w,h,dpr),{X,Y,x0,x1,top,bottom}=g;q.fillStyle='#07171e';q.fillRect(0,0,w,h);
 q.save();q.beginPath();q.rect(x0,top,x1-x0,bottom-top);q.clip();
 q.strokeStyle='rgba(164,188,191,.10)';for(let i=0;i<=10;i++){q.beginPath();q.moveTo(X(i/10),top);q.lineTo(X(i/10),bottom);q.stroke()}
 // Pipes inherit the family of their phase: parity survives every doubling.
 for(const st of pipes())st.paths.forEach((p,j)=>{const on=$('view').value==='both'||(j%2?'odd':'even')===$('view').value;q.strokeStyle=j%2?ODD:EVEN;q.globalAlpha=on?.85:.12;q.lineWidth=N<=16?1.6:1.1;q.beginPath();p.forEach((a,i)=>i?q.lineTo(X(a.x),Y(a.t)):q.moveTo(X(a.x),Y(a.t)));q.stroke()});
 q.globalAlpha=1;q.strokeStyle='rgba(239,183,95,.55)';q.setLineDash([3,4]);q.beginPath();q.moveTo(x0,Y(0));q.lineTo(x1,Y(0));q.stroke();
 if(m.contact){q.strokeStyle='rgba(255,255,255,.28)';q.beginPath();q.moveTo(x0,Y(m.contact.t));q.lineTo(x1,Y(m.contact.t));q.stroke()}
 q.setLineDash([]);q.restore();return q.canvas;
}
function familyLayer(w,h,dpr,g,u,odd){
 const q=layer(w,h,dpr),{X,Y}=g,a=N<=16?.9:N<=32?.62:N<=64?.4:.24;q.lineWidth=N<=16?1.3:1;q.beginPath();q.rect(g.x0,g.top,g.x1-g.x0,g.bottom-g.top);q.clip();
 for(let s=odd?1:2;s<=N;s+=2){if(!visible(s))continue;q.strokeStyle=col(s);q.globalAlpha=a;q.beginPath();
  for(let i=0;i<m.ts.length;i++){const x=X(value(s,i,u)),y=Y(m.ts[i]);i?q.lineTo(x,y):q.moveTo(x,y)}q.stroke()}
 return q.canvas;
}
// Each family is drawn on its own layer. Where both are present the result is
// their average (lavender); where only one is present it keeps its own colour.
function slidesLayer(w,h,dpr,g,u){
 const e=familyLayer(w,h,dpr,g,u,false),o=familyLayer(w,h,dpr,g,u,true),q=layer(w,h,dpr);q.setTransform(1,0,0,1,0,0);
 q.drawImage(e,0,0);q.globalAlpha=.5;q.drawImage(o,0,0);q.globalAlpha=1;q.globalCompositeOperation='destination-over';q.drawImage(o,0,0);return q.canvas;
}
function label(s,x,y,color=MUTED,size=11,align='center'){ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillText(s,x,y)}
function draw(now){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(w<2||h<2||!m)return;
 const dpr=Math.min(2,devicePixelRatio||1),bw=Math.round(w*dpr),bh=Math.round(h*dpr);
 if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;cacheBase=cacheSlides=null}
 ctx.setTransform(dpr,0,0,dpr,0,0);const g=geometry(w,h),{X,Y,x0,x1,top,bottom}=g;
 if(!cacheBase)cacheBase=drawBase(w,h,dpr,g);ctx.drawImage(cacheBase,0,0,w,h);
 let u=0;if(anim){u=Math.min(1,(now-anim.start)/1100);u=u<.5?2*u*u:1-2*(1-u)**2}
 if(anim)ctx.drawImage(slidesLayer(w,h,dpr,g,u),0,0,w,h);
 else{if(!cacheSlides)cacheSlides=slidesLayer(w,h,dpr,g,0);ctx.drawImage(cacheSlides,0,0,w,h)}
 // Selected slide, its image under f and its pipe ancestry.
 if(sel&&!anim){
  ctx.save();ctx.beginPath();ctx.rect(x0,top,x1-x0,bottom-top);ctx.clip();
  const anc=T.ancestry(sel,N);pipes().forEach((st,k)=>{const p=st.paths[anc[k]];ctx.strokeStyle='#fff';ctx.lineWidth=2.4;ctx.beginPath();p.forEach((a,i)=>i?ctx.lineTo(X(a.x),Y(a.t)):ctx.moveTo(X(a.x),Y(a.t)));ctx.stroke()});
  for(const [s,dash] of [[sel+1,[5,4]],[sel,[]]]){if(s>N+1-shift)continue;ctx.setLineDash(dash);ctx.strokeStyle=col(s);ctx.lineWidth=dash.length?1.6:2.6;ctx.beginPath();
   for(let i=0;i<m.ts.length;i++){const x=X(m.curves[s-1+shift][i]),y=Y(m.ts[i]);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
  ctx.setLineDash([]);ctx.restore();
 }
 label('Even slides · left top',X(.25),13,EVEN);label('Odd slides · right top',X(.78),13,ODD);
 label(joined()?'Seam · pipes bent level by level to meet the slides':'Phase-matched seam · approximate',(x0+x1)/2,Y(0)-5,GOLD,10);
 if(m.contact)label('first contact r '+m.contact.r.toFixed(5),x0+4,Y(m.contact.t)+12,'rgba(255,255,255,.6)',10,'left');
 // Knots: exact landing points of the critical orbit.
 for(const k of m.knots){const y=Y(k.t),hot=flash&&flash.k===k.k&&now-flash.at<1600;
  for(const p of k.points){const shown=p.slides.some(visible);if(!shown)continue;ctx.strokeStyle=GOLD;ctx.lineWidth=hot?2.5:1.4;ctx.beginPath();ctx.arc(X(p.x),y,k.k===0?7:Math.max(3,6-k.k),0,7);ctx.stroke()}
  label('K'+k.k,x1-2,y-4,GOLD,10,'right');
 }
 // Cursor: one horizontal slice through all slides at the same r.
 if(cursor!=null){
  const i=rowAt(cursor),y=Y(m.ts[i]);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();
  for(let s=1;s<=N;s++){if(!visible(s))continue;ctx.fillStyle=col(s);ctx.beginPath();ctx.arc(X(value(s,i,u)),y,N<=32?3:2.2,0,7);ctx.fill()}
  if(hear&&audio&&hear.s<=N&&visible(hear.s)){const a=Math.max(0,1-(now-hear.at)/450);ctx.strokeStyle='rgba(255,255,255,'+(.35+.65*a)+')';ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(value(hear.s,i,u)),y,6+5*a,0,7);ctx.stroke()}
  label('r '+fmtR(m.rs[i]),x0+4,y-5,'#fff',11,'left');
  // Bottom ruler: the same slice laid flat, families on their own rows.
  const ry=bottom+16;label('slice at cursor · x from 0 to 1',(x0+x1)/2,ry-5,MUTED,10);
  ctx.fillStyle='rgba(164,188,191,.18)';ctx.fillRect(x0,ry,x1-x0,1);ctx.fillRect(x0,ry+18,x1-x0,1);
  for(let s=1;s<=N;s++){if(!visible(s))continue;const x=X(value(s,i,u)),yy=s%2?ry+20:ry+2;ctx.fillStyle=col(s);ctx.fillRect(x-1,yy,2,14)}
  label('0',X(0),ry+46,MUTED,9);label('½',X(.5),ry+46,MUTED,9);label('1',X(1),ry+46,MUTED,9);
  if(audio)voice(i,u);
 }
 if(sweep){const p=Math.min(1,(now-sweep.start)/sweep.ms);cursor=m.rightEnd*p;if(p>=1){sweep=null;stopSound()}}
 if(anim&&u>=1){shift=anim.to;anim=null;cacheSlides=null;retune()}
 Object.assign(canvas.dataset,{period:String(N),shift:String(shift),knots:String(m.knots.length),selected:String(sel||''),row:String(cursor==null?'':rowAt(cursor))});
 update();if(anim||sweep||(flash&&now-flash.at<1600)||(hear&&audio&&now-hear.at<450))request();
}
function update(){
 const i=cursor==null?0:rowAt(cursor),r=m.rs[i],gp=T.gap(m.curves,N,i,shift),bands=D.count(r);
 $('status').textContent=N+' slides · '+N/2+' even, '+N/2+' odd · '+(shift?'after one step of f · families swapped tops':'as built')+' · r → '+m.end;
 const lead=gp.evenLeft?'even on the left':'odd on the left';
 const k=m.knots.find(q=>Math.abs(q.t-m.ts[i])<1e-12);
 $('readout').textContent='r '+fmtR(r)+' · '+(k?'bands merging '+2*k.p+' → '+k.p:bands?bands+' bands':'1 band')+' · '+(gp.gap>0?'families apart, gap '+gp.gap.toFixed(4)+', '+lead:gp.overlap<1e-9?'families touch':'families mixed, overlap '+gp.overlap.toFixed(4))+(hear&&audio?' · beat repeats '+(hear.per?'every '+hear.per.p+(hear.per.kind==='bands'?' (bands)':' (cycle)'):'— no repetition'):'');
 $('pick').textContent=sel?'Slide '+sel+' · '+fam(sel)+' · pipe route '+T.ancestry(sel,N).join(' → ')+' · f sends it to slide '+(sel+1)+' ('+fam(sel+1)+', dashed)':k?'On knot K'+k.k+': '+k.points.length+(k.points.length>1?' points':' point')+', slides '+k.land+'…'+N+' pass through'+(k.mixed?' — both families meet here':' — each point belongs to one family'):'Drag on the picture to move the slice. Tap a slide to follow it.';
 if(audio&&audio.band&&audio.status)$('pick').textContent=audio.status;$('step').textContent=shift?'Undo f':'Apply f';$('listen').textContent=audio?'Stop sound':'Listen';$('listen').setAttribute('aria-pressed',String(!!audio));$('sweep').textContent=sweep&&!audio?'Stop':'Sweep';
}
function renderKnots(){
 const rows=m.knots.map(k=>{
  const ev=k.points.reduce((a,p)=>a+p.slides.filter(s=>s%2===0).length,0),od=k.points.reduce((a,p)=>a+p.slides.filter(s=>s%2).length,0);
  const pts=k.points.map(p=>'<li><b>x '+p.x.toFixed(6)+'</b> · '+(p.slides.every(s=>s%2)?'odd':p.slides.every(s=>s%2===0)?'even':'both')+' · slides '+p.slides.join(', ')+'</li>').join('');
  return '<tr data-k="'+k.k+'"><td data-l="Knot">K'+k.k+'</td><td data-l="r" class="n">'+k.r.toFixed(9)+'</td><td data-l="Bands">'+2*k.p+' → '+k.p+'</td><td data-l="Landing slide" class="n">'+k.land+'</td><td data-l="Even / odd through" class="n">'+ev+' / '+od+'</td><td data-l="Families meet">'+(k.mixed?'<b class="hot">yes</b>':'no')+'</td><td data-l="Points"><details><summary>'+k.p+(k.p>1?' points':' point')+'</summary><ul>'+pts+'</ul></details></td></tr>';
 }).join('');
 $('knot-body').innerHTML=rows;
 renderSeam();
 for(const tr of $('knot-body').rows)tr.onclick=e=>{if(e.target.closest('details'))return;const k=m.knots.find(q=>q.k===+tr.dataset.k);cursor=k.t;sel=null;sweep=null;flash={k:k.k,at:performance.now()};request()};
}
function renderSeam(){
 const s=m.seamParts,e=v=>v.toExponential(2);
 $('seam-body').innerHTML=s.levels.map(l=>'<tr><td data-l="Level">L'+l.k+'</td><td data-l="Born at r" class="n">'+R.B[l.k].toFixed(6)+'</td><td data-l="Typical part" class="n">'+e(l.rms)+'</td><td data-l="Largest part" class="n">'+e(l.max)+'</td></tr>').join('');
 $('seam-note').textContent='Whole-tree shift '+e(s.shift)+' · largest pipe bend '+e(s.maxGap)+' · the finest level carries most of the gap.';
 $('alpha-body').innerHTML=alphaRows.map(q=>'<tr'+(q.N===N?' class="on"':'')+'><td data-l="Slides" class="n">'+q.N+'</td><td data-l="Largest seam gap" class="n">'+e(q.gap)+'</td><td data-l="Shrink vs depth above" class="n">'+(q.ratio?'× '+q.ratio.toFixed(3):'—')+'</td></tr>').join('');
}
function pickAt(px,py){
 const g=geometry(canvas.clientWidth,canvas.clientHeight),t=g.T(py);if(t<0||t>m.rightEnd)return null;
 const i=rowAt(t);let best=null,d=14;
 for(let s=1;s<=N;s++){if(!visible(s))continue;const dx=Math.abs(g.X(m.curves[s-1+shift][i])-px);if(dx<d){d=dx;best=s}}
 return best;
}
function setCursorFromY(py){const g=geometry(canvas.clientWidth,canvas.clientHeight);cursor=Math.max(0,Math.min(m.rightEnd,g.T(py)));sweep=null;request()}
canvas.addEventListener('pointerdown',e=>{const b=canvas.getBoundingClientRect();drag={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);setCursorFromY(e.clientY-b.top)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const b=canvas.getBoundingClientRect();if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;setCursorFromY(e.clientY-b.top)});
canvas.addEventListener('pointerup',e=>{
 const b=canvas.getBoundingClientRect(),now=performance.now();
 if(drag&&!drag.moved){const s=pickAt(e.clientX-b.left,e.clientY-b.top);sel=s===sel?null:s;
  if(now-tap<350&&document.body.classList.contains('clean')){document.body.classList.remove('clean');cacheBase=cacheSlides=null}tap=now}
 drag=null;request();
});
// Sound: each slide is a voice. Even slides sit in the left ear, odd in the right.
// With band.js present, the same drone is joined by the repo's instruments (melody, bass, rhythm).
// The current slice is read live at every step, so dragging, Apply f and the view filter are all heard.
function slice(){
 if(cursor==null||!m)return null;const i=rowAt(cursor),xs=new Float64Array(N+1),vis=new Array(N+1).fill(false);
 let u=0;if(anim){u=Math.min(1,(performance.now()-anim.start)/1100);u=u<.5?2*u*u:1-2*(1-u)**2}
 for(let s=1;s<=N;s++){xs[s]=value(s,i,u);vis[s]=visible(s)}
 return {xs,vis,bands:D.count(m.rs[i]),family:$('view').value!=='both'};
}
function startSound(){
 if(window.RepetitionSound){
  try{audio=RepetitionSound.start({N,read:slice,onStep:(s,per)=>{hear={s,per,at:performance.now()};request()},onStatus:()=>update()});audio.band=true;return}
  catch(err){audio=null}
 }
 try{const A=window.AudioContext||window.webkitAudioContext,c=new A(),out=c.createGain();out.gain.value=0;out.gain.setTargetAtTime(.22,c.currentTime,.15);out.connect(c.destination);
  const voices=[];for(let s=1;s<=N;s++){const o=c.createOscillator(),gn=c.createGain(),p=c.createStereoPanner();o.type='sine';gn.gain.value=1/Math.sqrt(N)/2.2;p.pan.value=s%2?.85:-.85;o.connect(gn).connect(p).connect(out);o.start();voices.push(o)}
  audio={c,out,voices};}catch(err){audio=null;$('pick').textContent='Sound is not available in this browser.'}
}
function stopSound(){if(!audio)return;const a=audio;audio=null;hear=null;if(a.band)a.stop();else{a.out.gain.setTargetAtTime(0,a.c.currentTime,.08);setTimeout(()=>a.c.close(),500)}update();request()}
function voice(i,u){if(audio.band){audio.drone(s=>visible(s)?value(s,i,u):null);return}
 const t=audio.c.currentTime;audio.voices.forEach((o,j)=>{const s=j+1,x=visible(s)?value(s,i,u):.5;o.frequency.setTargetAtTime(110*4**x,t,.03)})}
function retune(){if(audio){stopSound()}}
$('listen').onclick=()=>{if(audio){sweep=null;stopSound();return}startSound();if(audio){cursor=0;sweep={start:performance.now(),ms:audio.band&&RepetitionSound.band()?60000:20000}}request()};
$('sound').onclick=()=>{const h=$('mixer').hidden;$('mixer').hidden=!h;$('settings').hidden=$('table').hidden=true;$('sound').setAttribute('aria-expanded',String(h))};
if(window.RepetitionSound)RepetitionSound.mixer($('mixer'),{onChange:()=>{if(audio&&audio.band)audio.apply()}});else $('sound').hidden=true;
$('sweep').onclick=()=>{if(sweep&&!audio){sweep=null;update();return}cursor=0;sweep={start:performance.now(),ms:14000};request()};
$('step').onclick=()=>{if(anim)return;anim={to:shift?0:1,start:performance.now()};request()};
$('knots').onclick=()=>{const h=$('table').hidden;$('table').hidden=!h;$('settings').hidden=$('mixer').hidden=true;$('knots').setAttribute('aria-expanded',String(h))};
$('more').onclick=()=>{const h=$('settings').hidden;$('settings').hidden=!h;$('table').hidden=$('mixer').hidden=true;$('more').setAttribute('aria-expanded',String(h))};
$('clear').onclick=()=>{sel=null;request()};
$('view').onchange=()=>{cacheBase=cacheSlides=null;if(sel&&!visible(sel))sel=null;request()};
$('seam').onchange=()=>{cacheBase=null;request()};
$('depth').onchange=$('end').onchange=$('resolution').onchange=()=>{stopSound();sweep=null;compute()};
$('clean').onclick=()=>{$('settings').hidden=$('table').hidden=$('mixer').hidden=true;document.body.classList.add('clean');cacheBase=cacheSlides=null;request()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('clean');$('settings').hidden=$('table').hidden=$('mixer').hidden=true;cacheBase=cacheSlides=null;request()}
 if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();const i=rowAt(cursor??0)+(e.key==='ArrowDown'?(e.shiftKey?40:4):-(e.shiftKey?40:4));cursor=m.ts[Math.max(0,Math.min(m.ts.length-1,i))];request()}
 if(e.key==='f')$('step').click()});
new ResizeObserver(()=>{cacheBase=cacheSlides=null;request()}).observe($('space'));compute();
})();

'use strict';
(()=>{
const A=BottcherRayMath,$=id=>document.getElementById(id),tau=2*Math.PI,green='#71e4b9',orange='#f4b76f';
const lessons=[
 ['Undo squaring on the real line','Start with 2 in the Basilica f(z) = z² − 1. Run the orbit one more time, then undo every squaring using ordinary square roots. Watch the recovered number stabilize.'],
 ['Choose a complex point','Pick one of the four external-ray directions. We lift its direction from far away to locate one actual point z outside the selected Julia set. Its ordinary angle is generally not the ray angle.'],
 ['Send the point forward','Apply f(z) = z² + c one step at a time. The orbit escapes. Far away, the constant c barely matters and each step acts almost like pure squaring.'],
 ['Undo only the squaring','Start at the last forward point. Take a complex square root at each step: halve the angle and square-root the radius. Follow the continuous branch fixed by the forward orbit. Do not subtract c.'],
 ['Recover the ray','Move the original point toward or away from the boundary. All these separately recovered coordinates have the same angle, despite the curved path in the native plane. The external ray is the set of points sharing that angle.'],
 ['Watch two rays meet','Compare the two characteristic rays. As G decreases toward zero, they approach the same boundary point; their coordinates approach distinct points on the unit circle. Then double the angles to watch their periodic motion.']
];
let stage=0,system=0,which=0,g=.25,n=0,k=0,iteration=0,landing=0,z,tr,cache=new Map(),background=new Map();
const sys=()=>A.systems[system],theta=()=>sys().angles[which],fmt=(x,p=6)=>Math.abs(x)>=1e6?x.toExponential(3):x.toFixed(p),
 complex=z=>fmt(z[0],5)+(z[1]<0?' − ':' + ')+fmt(Math.abs(z[1]),5)+'i',
 turns=t=>A.wrap(t).toFixed(8);
function setup(){g=10**Number($('potential').value);z=A.inverse(g,theta(),sys().c);tr=A.orbit(z,sys().c);}
function setStage(i){stage=i;n=k=iteration=landing=0;$('jump').value=String(i);update();}
lessons.forEach((s,i)=>$('jump').add(new Option((i+1)+' · '+s[0],i)));
function size(canvas){const box=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(2,Math.round(box.width*d)),h=Math.max(2,Math.round(box.height*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}return [w,h];}
function map(w,h,span,center=[0,0]){const s=Math.min(w,h)/span;return {s,xy:([x,y])=>[w/2+(x-center[0])*s,h/2-(y-center[1])*s],z:(x,y)=>[center[0]+(x-w/2)/s,center[1]-(y-h/2)/s]};}
function path(ctx,m,p,col,width=2){if(!p.length)return;ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=width;for(let i=0;i<p.length;i++){const q=m.xy(p[i]);i?ctx.lineTo(...q):ctx.moveTo(...q);}ctx.stroke();}
function dot(ctx,m,p,col,r=4){const q=m.xy(p);ctx.fillStyle=col;ctx.beginPath();ctx.arc(...q,r,0,tau);ctx.fill();}
function ring(ctx,m,r,col){ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=1;ctx.arc(...m.xy([0,0]),r*m.s,0,tau);ctx.stroke();}
function axes(ctx,m,w,h){const o=m.xy([0,0]);ctx.strokeStyle='#2c454f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,o[1]);ctx.lineTo(w,o[1]);ctx.moveTo(o[0],0);ctx.lineTo(o[0],h);ctx.stroke();}
function nativeBg(ctx,w,h,m){const key=[system,w,h].join(':');if(!background.has(key)){const b=document.createElement('canvas');const d=Math.min(1,360/Math.max(w,h));b.width=Math.round(w*d);b.height=Math.round(h*d);const c=b.getContext('2d'),im=c.createImageData(b.width,b.height);for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){let [a,v]=m.z((x+.5)/d,(y+.5)/d),i=0;for(;i<140&&a*a+v*v<4;i++){const p=a*a-v*v+sys().c;v=2*a*v;a=p;}const idx=4*(y*b.width+x);const rgb=i===140?[38,59,69]:[7,16,23];im.data.set([...rgb,255],idx);}c.putImageData(im,0,0);background.clear();background.set(key,b);}ctx.drawImage(background.get(key),0,0,w,h);}
function getRay(t){const key=system+':'+t.toFixed(10);if(!cache.has(key))cache.set(key,A.ray(sys().c,t));return cache.get(key);}
function render(){if(stage===0)return;
 const a=$('native'),b=$('chart'),[w,h]=size(a),[cw,ch]=size(b),ctx=a.getContext('2d'),c=b.getContext('2d'),m=map(w,h,6.6,[-.35,0]),cm=map(cw,ch,6.6);
 nativeBg(ctx,w,h,m);axes(ctx,m,w,h);c.fillStyle='#071017';c.fillRect(0,0,cw,ch);axes(c,cm,cw,ch);ring(c,cm,1,'#6a8791');
 if(stage<4){dot(ctx,m,z,green);if(stage===1){path(ctx,m,[[0,0],z],green,1);path(c,cm,[[0,0],A.polar(2.8,theta())],'#547b80',1);$('chartTitle').textContent='Target direction · before recovery';}
 if(stage===2||stage===3){const v=stage===2?tr[n]:A.undo(tr,tr.length-1,k);const t=stage===2?A.angle(v.z):v.t;const p=A.polar(2.15,t);ring(c,cm,2.15,'#34545d');if(stage===2||k!==tr.length-1){path(c,cm,[[0,0],p],green);dot(c,cm,p,green);if(stage===3&&k>0)dot(c,cm,A.polar(2.15,t+.5),orange);}$('chartTitle').textContent=stage===2?'Orbit angle · radius normalized':'Root angle · radius normalized';if(stage===2&&n>0&&A.abs(tr[n].z)<3)dot(ctx,m,tr[n].z,orange);if(stage===3&&k===tr.length-1){const p=A.recover(z,sys().c).z;path(c,cm,[[0,0],p],orange);dot(c,cm,p,orange);$('chartTitle').textContent='Recovered coordinate · actual radius';}}
 }else{
 $('chartTitle').textContent='Böttcher plane · w';
 const angles=stage===4?[theta()]:sys().angles.map(t=>A.wrap(t*2**iteration));
 angles.forEach((t,i)=>{const col=i?orange:green,r=getRay(t);path(ctx,m,r.map(p=>p.z),col);path(c,cm,r.map(p=>p.w),col);const h=stage===4?g:1.15*10**(-landing),p=A.inverse(h,t,sys().c),v=A.recover(p,sys().c);dot(ctx,m,p,col);dot(c,cm,v.z,col);});
 }
 $('nativeTitle').textContent=sys().name+' · native plane';
}
function table(rows,headers,active){$('table').innerHTML='<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr'+(i===active?' class="active"':'')+'>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';const el=$('table').querySelector('tr.active');if(el)$('table').scrollTop=Math.max(0,el.offsetTop-$('table').offsetTop-100);}
function frac(t){const d=system?7:3;return Math.round(A.wrap(t)*d)+'/'+d;}
function update(){
 $('title').textContent=(stage+1)+' / '+lessons.length+' · '+lessons[stage][0];$('description').textContent=lessons[stage][1];
 $('back').disabled=stage===0;$('next').textContent=stage===5?'Finish':'Next →';$('selection').hidden=stage===0;$('views').hidden=stage===0;$('potentialLabel').hidden=stage===5;$('legend').hidden=stage!==5;
 $('gVal').value=g.toFixed(3);$('table').innerHTML='';$('note').textContent='';$('action').disabled=false;$('action').hidden=false;
 if(stage===0){
  let x=2,rows=[];for(let i=0;i<=n;i++){if(i)x=x*x-1;rows.push([i,fmt(x,3),fmt(x**(1/2**i),9)]);}
  $('action').textContent='Advance + undo';$('action').disabled=n===5;
  $('read').textContent='After '+n+' steps: '+fmt(x**(1/2**n),9);
  table(rows,['n','Forward zₙ','Undo n squarings'],n);$('note').textContent='The nth estimate is zₙ raised to 1/2ⁿ. Nothing is subtracted during the return.';
 }else if(stage===1){
  $('action').hidden=true;$('read').textContent='f(z) = z² '+(sys().c<0?'− ':'+ ')+Math.abs(sys().c).toFixed(system?10:0)+'\nz = '+complex(z)+'\nOrdinary angle = '+turns(A.angle(z))+' turns';
  $('note').textContent='The selected point is located using inverse iteration from infinity, not by guessing a Cartesian angle.';
 }else if(stage===2){
  $('action').textContent='Apply f(z) once';$('action').disabled=n===tr.length-1;
  $('read').textContent='z'+n+' = '+complex(tr[n].z)+'\n|z| = '+fmt(A.abs(tr[n].z))+(n===tr.length-1?' · Far enough to undo':'');
  table(tr.slice(0,n+1).map((p,i)=>[i,fmt(A.abs(p.z),5),turns(A.angle(p.z))]),['n','Radius','Angle (turns)'],n);
  $('note').textContent='Angles on this diagram are drawn at a common radius; actual radii are in the table.';
 }else if(stage===3){
  const N=tr.length-1,v=A.undo(tr,N,k);$('action').textContent='Take square root';$('action').disabled=k===N;
  $('read').textContent=k+'/'+N+' roots taken\nRadius = '+fmt(v.r)+' · angle = '+turns(v.t)+' turns'+(k===N?'\nRecovered Φ(z) = '+complex(v.z):'');
  table(Array.from({length:k+1},(_,j)=>{const q=A.undo(tr,N,j);return [j,fmt(q.r,6),turns(q.t)];}),['Roots','Radius','Angle (turns)'],k);
  $('note').textContent='A complex number has two square roots. The continuous phase of the forward orbit identifies the correct sign. '+(k===N?'Recovered angle ≈ '+sys().labels[which]+'; the result is a numerical approximation.':'The angle is halved before reducing it modulo one turn. Orange marks the other possible root.');
 }else if(stage===4){
  $('action').hidden=true;const v=A.recover(z,sys().c);$('read').textContent='Native z = '+complex(z)+'\nRecovered Φ(z) = '+complex(v.z)+'\nAngle = '+turns(v.t)+' ≈ '+sys().labels[which]+' turns';
  $('note').textContent='G = log|Φ(z)|. The green path is computed by inverse lifting; its coordinates are then recovered by forward iteration and square roots.';
 }else{
  const h=1.15*10**(-landing),a=sys().angles.map(t=>A.wrap(t*2**iteration)),p=a.map(t=>A.inverse(h,t,sys().c)),gap=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);
  $('firstLegend').textContent='● '+frac(a[0]);$('secondLegend').textContent='● '+frac(a[1]);
  $('action').textContent=landing<6?'Approach boundary ×10':'Double both angles';
  $('read').textContent='G = '+h.toExponential(2)+' · separation = '+gap.toExponential(3)+'\nAfter '+iteration+' doublings: '+a.map(frac).join(' and ');
  const period=system?3:2;table(Array.from({length:period+1},(_,i)=>[i,...sys().angles.map(t=>frac(t*2**i))]),['Iteration','Green','Orange'],iteration%period);
  $('note').textContent=(system?'Airplane: the two angles belong to different period-three cycles. Their common landing point moves through a period-three orbit.':'Basilica: the two angles exchange; their common landing point is fixed.')+'  The pictured ends are finite-potential approximations, not exact landing points. An angle of period ' + period + ' must satisfy (2^' + period + ' − 1)θ = an integer, giving denominator ' + (2**period-1) + '. The denominator alone does not select a pair; the common landing point does.';
 }
 render();
}
$('back').onclick=()=>setStage(stage-1);$('next').onclick=()=>stage===5?leave():setStage(stage+1);$('jump').onchange=e=>setStage(+e.target.value);
$('ray').onchange=e=>{[system,which]=e.target.value.split(':').map(Number);setup();setStage(stage);};
$('potential').oninput=()=>{setup();n=k=0;update();};
$('reset').onclick=()=>setStage(stage);
$('action').onclick=()=>{if(stage===0)n=Math.min(5,n+1);if(stage===2)n=Math.min(tr.length-1,n+1);if(stage===3)k=Math.min(tr.length-1,k+1);if(stage===5){if(landing<6)landing++;else iteration=(iteration+1)%(system?3:2);}update();};
function leave(){if(parent!==window)parent.postMessage({type:'close-lab-tutorial'},location.origin);else location.href='./';}
$('leave').onclick=e=>{e.preventDefault();leave();};
new ResizeObserver(render).observe($('views'));setup();setStage(0);
})();

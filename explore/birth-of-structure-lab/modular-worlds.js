import {template} from './modular-template.js?v=deviations1'
export function start(entry){
const host=document.createElement('div')
host.id='modular-viewer'
const root=host.attachShadow({mode:'open'})
root.innerHTML=template
const preview=viewerLens('preview','Lattice')
preview.style.bottom='calc(90px + env(safe-area-inset-bottom))'
preview.style.width='min(48vw,225px)'
preview.querySelector('strong').id='pointTitle'
preview.querySelector('button').id='dismiss'
const shadow=preview.querySelector('canvas')
shadow.id='shadow';shadow.width=372;shadow.height=200
shadow.style.aspectRatio='372/200'
shadow.setAttribute('aria-label','Selected lattice basis')
preview.lastElementChild.id='values'
preview.insertAdjacentHTML('beforeend','<button id="central"></button><button id="enter">Open lattice →</button>')
root.getElementById('atlas').append(preview)

const controls=new Map([...root.querySelectorAll('#bar [id], #deform, #deform [id], #studio, #studio [id]')].map(el=>[el.id,el]))
const $=id=>controls.get(id)||root.getElementById(id),p=$('plot'),ds=[1,2,3,7,11,19,43,67,163]
let d,x,y,w,h,s,u,v,A=[0,0],B=[0,1],dots=[],drag
function button(id,name,k){let b=document.createElement('button');b.textContent=name;b.onclick=()=>choose(k);b.dataset.k=k;$(id).append(b)}
;['Square','Rectangular','Triangular'].forEach((t,i)=>button('types',t,i+1))
ds.forEach(k=>button('nums',k,k))
function choose(k){d=k;x=k<=2?0:.5;y=Math.sqrt(k)*(x?.5:1)
$('basis').textContent='1   and   τ = '+(k===1?'i':k===2?'i√2':'(1 + i√'+k+') / 2')
root.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',+b.dataset.k===k));if(atlas.hidden)fit();syncMap()}
function xy([m,n]){return [m+n*x,n*y]}
function fit(){w=p.clientWidth;h=p.clientHeight;if(painting)return paintFit();let [a,b]=xy(A),[c,e]=xy(B||A)
s=Math.max(7,Math.sqrt(w*h/(9000*y)),Math.min(w/6.5,h/5,(w-72)/(Math.abs(a-c)+1),(h-72)/(Math.abs(b-e)+1),92))
u=w/2-(a+c)*s/2;v=h/2+(b+e)*s/2;draw()}
function pos(t){let [a,b]=xy(t);return [u+s*a,v-s*b]}
function draw(){
if(painting)return renderInk()
let html='',mint='#71f2d6',gold='#ffcb79'
function line(a,b,c,l=1){html+='<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+c+'" stroke-width="'+l+'"/>'}
function dot([a,b],r,c){html+='<circle cx="'+a+'" cy="'+b+'" r="'+r+'" fill="'+c+'"/>'}
function label([a,b],t,c){html+='<text x="'+(a+10)+'" y="'+(b-10)+'" fill="'+c+'">'+t+'</text>'}
dots=[]
for(let n=Math.floor((v-h)/s/y)-1;n<=Math.ceil(v/s/y)+1;n++){
for(let m=Math.floor(-u/s-n*x)-2;m<=(w-u)/s-n*x+2;m++){
let a=pos([m,n]);dots.push([a,[m,n]])
for(let j of [[m+1,n],[m,n+1],...(d===3?[[m-1,n+1]]:[])])line(a,pos(j),'#30445a')
}}
line([0,v],[w,v],'#557088');line([u,0],[u,h],'#557088')
for(let [a] of dots)dot(a,Math.min(3.6,s*.11),'#afc7e4')
let a=pos(A),b=B&&pos(B)
if(B){line(a,b,gold,3);let m=B[0]-A[0],n=B[1]-A[1],q=Math.round((m+n*x)**2+d*n*n*(x?.25:1)),r=Math.sqrt(q)
$('result').textContent=!d?Math.hypot(m+n*x,n*y).toPrecision(6):Number.isInteger(r)?r:'√'+q+' ≈ '+r.toFixed(3)}
else $('result').textContent='—'
function mark(z,t,c){dot(z,13,c+'35');dot(z,8,'#101522');dot(z,6,c);label(z,t,c)}
mark(a,'A',mint);if(B)mark(b,'B',gold)
p.innerHTML=html
$('pts').innerHTML='<b style="color:'+mint+'">A　('+A.join(', ')+')</b><br><b style="color:'+gold+'">B　'+(B?'('+B.join(', ')+')':'…')+'</b>'
$('hint').textContent=B?'Tap any two points to measure. Switch lattices to compare the same steps.':'Tap another point to set B.'}
let painting=false,ink='#71f2d6',strokes=[],pen,frame
function paintFit(){
 s=Math.min(w/3.25,h/(2.35*y),170)
 u=w/2;v=h/2
 renderInk()
}
// Work in basis coordinates. A unit square becomes a lattice cell.
function renderInk(){
 const height=1
 let tile=''
 for(const {points,color} of strokes){
   const coords=points.map(([a,b])=>[a,-b])
   const path=coords.map(([a,b],i)=>(i?'L':'M')+a+' '+b).join('')+'l0 0'
   let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
   for(const [a,b] of coords){
     left=Math.min(left,a);right=Math.max(right,a)
     top=Math.min(top,b);bottom=Math.max(bottom,b)
   }
   // Include copies crossing the tile boundary, even for long gestures.
   for(let n=Math.ceil(-bottom-.05);n<=height-top+.05;n++){
     for(let m=Math.ceil(-right-.05 );m<=1.05-left;m++){
       tile+='<path transform="translate('+m+' '+n+')" stroke="'+color+'" d="'+path+'"/>'
     }
   }
 }
 if($('guides').checked){
   for(let n=0;n<=1;n++)for(let m=0;m<=1;m++)
     tile+='<circle cx="'+m+'" cy="'+n+'" r=".028" fill="#fff"/>'
 }
 p.innerHTML='<defs><pattern id="cloth" patternUnits="userSpaceOnUse" width="1" height="'+height+'" patternTransform="translate('+u+' '+v+') matrix('+s+' 0 '+(-s*x)+' '+(s*y)+' 0 0)"><g fill="none" stroke-width=".038" stroke-linecap="round" stroke-linejoin="round">'+tile+'</g></pattern></defs><rect width="100%" height="100%" fill="url(#cloth)"/>'
 $('undo').disabled=!strokes.length
}
function sample(e){
 const r=p.getBoundingClientRect(),b=(v+r.top-e.clientY)/s
 pen.points.push([(e.clientX-r.left-u)/s-b*x,b])
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(painting)renderInk()})
}
function finish(){pen=null;drag=null}
p.addEventListener('lostpointercapture',release)
$('mode').onclick=()=>{
 finish()
 painting=!painting
 $('mode').textContent=painting?'↩ Measure':'✧ Draw echoes'
 $('studio').hidden=!painting
 root.querySelector('footer').hidden=painting
 root.querySelectorAll('aside').forEach(el=>el.hidden=painting)
 p.setAttribute('aria-label',painting?'Draw a repeating pattern':'Lattice with selectable points')
 fit()
}
$('colors').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 ink=b.dataset.ink
 for(const el of $('colors').children)el.setAttribute('aria-pressed',el===b)
}
$('undo').onclick=()=>{strokes.pop();renderInk()}
$('clear').onclick=()=>{strokes=[];renderInk()}
$('guides').onchange=renderInk
$('bloom').onclick=()=>{
 for(let i=0;i<6;i++){
   const points=[]
   for(let j=0;j<=64;j++){
     const t=j*Math.PI/32,a=i*Math.PI/3+.55*Math.sin(t),r=.055+.25*(1-Math.cos(t))
     points.push([r*Math.cos(a)-r*Math.sin(a)/Math.sqrt(3),2*r*Math.sin(a)/Math.sqrt(3)])
   }
   strokes.push({points,color:['#71f2d6','#baa2ff','#ffcb79'][i%3]})
 }
 renderInk()
}
const pointers=new Map()
let pinch=null,moving=false
$('move').onclick=()=>{
 moving=!moving
 $('move').setAttribute('aria-pressed',moving)
 $('move').classList.toggle('active',moving)
 $('move').textContent=moving?'✎ Draw':'✥ Move'
 $('tip').textContent=moving?'Drag to move. Tap Draw to sketch again.':'Draw with one finger. Move or pinch with two.'
}
function pair(){
 const [a,b]=pointers.values(),r=p.getBoundingClientRect()
 return {cx:(a.clientX+b.clientX)/2-r.left,cy:(a.clientY+b.clientY)/2-r.top,
 distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
p.onpointerdown=e=>{
 if(pointers.size>=2)return
 p.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,e)
 if(pointers.size===2){
   // Discard the tentative mark made while placing the first finger.
   if(pen&&strokes.at(-1)===pen)strokes.pop()
   finish()
   pinch={...pair(),s,u,v}
   draw()
 }else if(painting&&!moving){
   pen={points:[],color:ink}
   strokes.push(pen)
   sample(e)
 }else drag=[e.clientX,e.clientY,u,v]
}
p.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return
 pointers.set(e.pointerId,e)
 if(pinch){
   const {cx,cy,distance}=pair()
   s=Math.min(200,Math.max(Math.min(Math.max(14,Math.sqrt(w*h/(9000*y))),pinch.s),pinch.s*(distance/pinch.distance)))
   u=cx+(pinch.u-pinch.cx)*s/pinch.s
   v=cy+(pinch.v-pinch.cy)*s/pinch.s
   draw()
 }else if(pen)sample(e)
 else if(drag){
   const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
   if(drag[4]||Math.hypot(dx,dy)>5){
     drag[4]=true;u=drag[2]+dx;v=drag[3]+dy;draw()
   }
 }
}
function release(e){
 if(!pointers.delete(e.pointerId))return
 const tap=!painting&&drag&&!drag[4]&&e.type==='pointerup'
 if(pen&&e.type==='pointerup')sample(e)
 finish()
 if(pinch&&pointers.size){
   const a=pointers.values().next().value
   drag=[a.clientX,a.clientY,u,v,true]
 }
 pinch=null
 if(!tap)return
let rect=p.getBoundingClientRect(),best=23,t
for(let [[a,b],j] of dots){let l=Math.hypot(a+rect.left-e.clientX,b+rect.top-e.clientY);if(l<best){best=l;t=j}}
if(!t)return;if(B){A=t;B=null}else if(String(A)!==String(t))B=t;draw()}
p.onpointercancel=p.onpointerup=release
function zoom(k){k=Math.min(200,Math.max(14,Math.sqrt(w*h/(9000*y)),s*k))/s;s*=k;u=w/2+(u-w/2)*k;v=h/2+(v-h/2)*k;draw()}
$('plus').onclick=()=>zoom(1.3);$('minus').onclick=()=>zoom(1/1.3);$('fit').onclick=fit


const tau=2*Math.PI, field=$('field'),lens=$('lens'),atlas=$('atlas')
const homeWidth=()=>Math.min(5,2.45*innerWidth/innerHeight)
const camera={x:0,y:1.15,width:homeWidth()}
const limit=(a,b,c)=>Math.max(b,Math.min(a,c))
const valid=(a,b)=>Math.abs(a)<=20&&b>=.04&&b<=25

// Reduce by translations and inversion. Undo the weight factors for E4,E6.
// In the reduced domain |q| <= .00434. Use the product for Delta to
// avoid subtracting nearly equal powers near the cusp.
const coeff=Array.from({length:12},(_,i)=>{
 let a=0,b=0
 for(let k=1;k<=i+1;k++)if((i+1)%k===0){a+=240*k**3;b-=504*k**5}
 return [a,b]
})
// Both translation by one and inversion swap the two tile colors.
function reduceBasis(a,b){
 let parity=0
 let scale=0,angle=0
 for(let i=0;i<32;i++){
  const shift=Math.round(a)
  a-=shift;parity^=shift&1
  const r=a*a+b*b
  if(r>=1-1e-14)break
  parity^=1
  scale-=Math.log(r)/2;angle-=Math.atan2(b,a)
  a=-a/r;b/=r
 }
 return {a,b,scale,angle,parity}
}
function forms(x,y,includeDifferences=false){
 const {a,b,scale,angle}=reduceBasis(x,y)
 const radius=Math.exp(-tau*b),qx=radius*Math.cos(tau*a),qy=radius*Math.sin(tau*a)
 let re=qx,im=qy,A=0,B=0,C=0,D=0,L=-tau*b,P=tau*a
 for(const [m,n] of coeff){
  A+=m*re;B+=m*im;C+=n*re;D+=n*im
  L+=12*Math.log1p(-2*re+re*re+im*im);P+=24*Math.atan2(-im,1-re)
  if(Math.abs(re)+Math.abs(im)<1e-22)break
  const t=re*qx-im*qy;im=re*qy+im*qx;re=t
 }
 const polar=(r,i,k)=>[Math.hypot(r,i)<1e-13?-Infinity:Math.log(Math.hypot(r,i))+k*scale,Math.atan2(i,r)+k*angle]
 // A+iB and C+iD omit the constant term. Keep them separate even
 // when adding 1 would round the entire correction away.
 const e=polar(1+A,B,4)
 const values=[[3*(e[0]-4*scale)-L,3*Math.atan2(B,1+A)-P],e,polar(1+C,D,6)]
 if(includeDifferences){
  // If reduction used inversion, undo the weight before subtracting 1.
  function difference(r,i,k){
   if(scale||angle){
    const t=k*angle,m=Math.exp(k*scale),u=m*Math.cos(t),v=m*Math.sin(t)
    const offset=Math.expm1(k*scale)-2*m*Math.sin(t/2)**2
    ;[r,i]=[offset+u*r-v*i,v+v*r+u*i]
   }
   return [Math.log(Math.hypot(r,i)),Math.atan2(i,r)]
  }
  values[4]=difference(A,B,4)
  values[5]=difference(C,D,6)
 }
 return values
}
function fmt([l,t]){
 if(l===-Infinity)return '0'
 if(l>700)return '≈ 10^'+(l/Math.LN10).toFixed(2)+' ∠ '+Math.atan2(Math.sin(t),Math.cos(t)).toFixed(2)
 const num=z=>Math.abs(z)<1e-11?0:+(Math.exp(l)*z).toPrecision(6)
 const a=num(Math.cos(t)),b=num(Math.sin(t))
 return a+(b?(b>0?' + ':' − ')+Math.abs(b)+'i':'')
}
// After reduction the shorter basis vector has unit length.
function ratio(x,y){
 const {a,b}=reduceBasis(x,y)
 return Math.max(1,Math.hypot(a,b))
}
// A primitive bottom row (c,d) fixes an image up to integer translation.
// Im(gτ) = b / |cτ+d|² bounds the search in any visible rectangle.
function equivalents(x,y,left,right,bottom,top){
 const {a,b}=reduceBasis(x,y)
 bottom=Math.max(.04,bottom);top=Math.min(25,top)
 const points=new Map()
 function row(u,v){
  if(v<bottom-1e-12||v>top+1e-12)return
  for(let n=Math.ceil(left-u);n<=right-u;n++){
   const key=(u+n).toFixed(10)+','+v.toFixed(10)
   points.set(key,[u+n,v])
  }
 }
 row(a,b)
 for(let c=1;c*c*b*bottom<=1+1e-12;c++){
  const span=Math.sqrt(Math.max(0,b/bottom-(c*b)**2))+1e-12
  for(let d=Math.ceil(-c*a-span);d<=-c*a+span;d++){
   let m=0
   while(m<c&&(m*d-1)%c!==0)m++
   if(m===c)continue
   const r=(c*a+d)**2+(c*b)**2
   row(m/c-(c*a+d)/(c*r),b/r)
  }
 }
 return [...points.values()]
}
const edge=Math.sqrt(3)/2
const landmarks=ds.map(k=>[k<=2?0:.5,Math.sqrt(k)*(k<=2?1:.5),k])
landmarks.push([-.5,edge,3])
const pointName=k=>k===1?'Square':k===3?'Triangular':'d = '+k
// The selection always lives in τ. Cameras and gestures live in the chosen chart.
let chart='half'
function project(a,b,mode=chart){
 if(mode==='half')return [a,b]
 if(mode==='inverse'){const r=a*a+b*b;return [-a/r,b/r]}
 if(mode==='q'){
  const r=Math.exp(-tau*b)
  const turn=a-Math.round(a)
  return [Math.abs(turn)===.25?0:r*Math.cos(tau*turn),Number.isInteger(2*a)?0:r*Math.sin(tau*turn)]
 }
 const r=a*a+(b+1)**2
 return [(a*a+b*b-1)/r,-2*a/r]
}
function unproject(u,v,mode=chart){
 if(mode==='half')return [u,v]
 if(mode==='inverse')return project(u,v,mode)
 if(mode==='q')return [Math.atan2(v,u)/tau,-Math.log(Math.hypot(u,v))/tau]
 const r=(1-u)**2+v*v
 return [-2*v/r,(1-u*u-v*v)/r]
}
const domainPaths=[t=>[Math.cos(t),Math.sin(t)],t=>[-.5,t],t=>[.5,t]]
function outline(ctx,screen){
 ctx.beginPath()
 domainPaths.forEach((path,i)=>{
  for(let n=0;n<=480;n++){
   const t=i?edge*(25/edge)**(n/480):tau/6*(1+n/480)
   const [u,v]=screen(...path(t))
   if(n)ctx.lineTo(u,v);else ctx.moveTo(u,v)
  }
 })
 ctx.strokeStyle='#11111199';ctx.lineWidth=3;ctx.stroke()
 ctx.strokeStyle='white';ctx.lineWidth=1.6;ctx.stroke()
}
function home(){
 if(chart==='half')return [0,1.15,homeWidth()]
 if(chart==='inverse')return [0,.64,Math.min(5,1.9*innerWidth/innerHeight)]
 return [0,0,2.15*Math.max(1,innerWidth/innerHeight)]
}
function focusAt(a,b){
 const [u,v]=project(a,b)
 camera.x=u;camera.y=v
 if(chart==='q'){
  const r=Math.hypot(u,v)
  camera.width=Math.max(1e-70,Math.min(2.15,5*r))
  if(r>=.0002&&r<.006){camera.x=0;camera.y=0;camera.width=.012}
 }
}
const cameras=new Map()
function changeChart(){
 const prior=chart,old={...camera}
 cameras.set(prior,old)
 chart=$('coordinates').value
 field.setAttribute('aria-label',$('coordinates').selectedOptions[0].text)
 const saved=cameras.get(chart)
 if(saved)view(saved.x,saved.y,saved.width)
 else view(...home())
 if(x!==undefined){
  const [u,v]=project(x,y)
  if((chart==='q'&&!saved)||Math.abs(u-camera.x)>.44*camera.width||Math.abs(v-camera.y)>.44*camera.width*innerHeight/innerWidth)focusAt(x,y)
  syncMap()
 }
 $('legend').firstChild.textContent={
  half:'Tap for lattice · drag to pan · pinch to zoom',
  inverse:'−1/τ · the cusp moves to 0',
  q:'q = exp(2πiτ) · translations coincide · Fit for disk',
  disk:'(τ − i)/(τ + i) · i at center · cusp at right'
 }[chart]
 animateChart(prior,old)
}
let animation=0
function animateChart(prior,old){
 const id=++animation,layer=$('transition')
 layer.hidden=true
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const W=layer.width=innerWidth,H=layer.height=innerHeight
 const ctx=layer.getContext('2d')
 ctx.drawImage(field,0,0,W,H)
 const before=document.createElement('canvas')
 before.width=W;before.height=H;before.getContext('2d').drawImage(layer,0,0)
 layer.hidden=false
 const start=performance.now()
 function frame(now){
  if(id!==animation)return
  const t=limit((now-start)/550,0,1),f=t*t*(3-2*t)
  if(t===1){layer.hidden=true;return}
  ctx.clearRect(0,0,W,H)
  ctx.globalAlpha=1-f;ctx.drawImage(before,0,0);ctx.globalAlpha=1
  function travel(a,b){
   const [p,q]=project(a,b,prior),[u,v]=project(a,b)
   return [W/2+W*((1-f)*(p-old.x)/old.width+f*(u-camera.x)/camera.width),
    H/2-W*((1-f)*(q-old.y)/old.width+f*(v-camera.y)/camera.width)]
  }
  if($('domain').checked)outline(ctx,travel)
  if(x!==undefined){
   ctx.beginPath();ctx.arc(...travel(x,y),8,0,tau)
   ctx.strokeStyle='#79ffdf';ctx.lineWidth=3;ctx.stroke()
  }
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
$('coordinates').onchange=changeChart
let linked=[]
function overlays(ctx,screen,W,H,k){
 const hw=W*k/2,hh=H*k/2
 linked=[]
 if($('links').checked&&x!==undefined){
  const bounds=chart==='half'?[camera.x-hw,camera.x+hw,camera.y-hh,camera.y+hh]:
   chart==='q'?[-.5,.5,.04,25]:[-20,20,.04,25]
  linked=equivalents(x,y,...bounds).filter(([a,b])=>{
   const [u,v]=project(a,b)
   return valid(a,b)&&Math.abs(u-camera.x)<=hw&&Math.abs(v-camera.y)<=hh
  })
 }
 ctx.save()
 ctx.lineWidth=1.5
 for(const [a,b] of linked){
  if(Math.hypot(a-x,b-y)<1e-10)continue
  ctx.beginPath();ctx.arc(...screen(a,b),3.5,0,tau)
  ctx.fillStyle='#76ffda';ctx.fill();ctx.strokeStyle='#0a2530';ctx.stroke()
 }
 if($('points').checked){
  const labels=[]
  ctx.font='bold 11px system-ui';ctx.lineJoin='round'
  for(const [a,b,id] of landmarks){
   const [u,v]=screen(a,b)
   if(u<0||u>W||v<0||v>H)continue
   ctx.beginPath();ctx.moveTo(u,v-5);ctx.lineTo(u+5,v);ctx.lineTo(u,v+5);ctx.lineTo(u-5,v);ctx.closePath()
   ctx.fillStyle='white';ctx.fill();ctx.strokeStyle='black';ctx.stroke()
   const name=pointName(id),width=ctx.measureText(name).width
   const l=u+width+10>W?u-width-9:u+9
   if(labels.some(([p,q,r])=>Math.abs(q-v)<15&&p<l+width&&l<r))continue
   labels.push([l,v,l+width])
   ctx.lineWidth=3;ctx.strokeText(name,l,v+4);ctx.fillText(name,l,v+4);ctx.lineWidth=1.5
  }
 }
 ctx.restore()
}
function snap(a,b,dragging=false){
 const raw=unproject(a,b)
 if(!Number.isFinite(raw[1]))return raw
 if(!$('magnet').checked)return raw
 const unit=camera.width/innerWidth
 let best=16*unit,hit
 function consider(u,v,id){
  const [p,q]=project(u,v)
  const dist=Math.hypot(a-p,b-q)
  if(dist<best&&valid(u,v)){best=dist;hit=[u,v,id]}
 }
 for(const p of saved)consider(p.re,p.im)
 if($('points').checked)for(const p of landmarks)consider(...p)
 if(!dragging&&$('links').checked)for(const p of linked)consider(...p)
 if(hit)return hit
 if($('domain').checked){
  best=10*unit
  const t=limit(Math.atan2(raw[1],raw[0]),tau/6,tau/3)
  consider(Math.cos(t),Math.sin(t))
  for(const side of [-.5,.5])consider(side,Math.max(edge,raw[1]))
 }
 return hit||raw
}
function pick(a,b,dragging=false){
 const [u,v,id]=snap(a,b,dragging)
 if(!valid(u,v))return
 if(id&&u>=0){$('preview').hidden=false;choose(id)}
 else selectPoint(u,v)
}
function render(c,mini=false,overviewMode=false){
 const W=c.width,H=c.height,k=camera.width/W*(mini&&!overviewMode?Math.max(1,innerHeight*W/(innerWidth*H)):1)
 const ctx=c.getContext('2d'),img=ctx.createImageData(W,H)
 const kind=lens.selectedIndex,mode=$('color').value
 const shape=kind===3,tiles=mode==='Tiles'
 const height=new Float32Array(W*H)
 for(let j=0;j<H;j++){
  const v=camera.y+(H/2-j)*k
  for(let i=0;i<W;i++){
   const u=camera.x+(i-W/2)*k
   const [a,b]=unproject(u,v)
   if(!valid(a,b))continue
   const n=j*W+i,off=4*n
   img.data[off+3]=255
   if(tiles){
    const shade=reduceBasis(a,b).parity?65:114
    img.data[off]=shade;img.data[off+1]=shade+23;img.data[off+2]=shade+36
    continue
   }
   const [l,t]=shape?[Math.log(ratio(a,b)),0]:forms(a,b,kind>=4)[kind]
   // Compress log magnitude before shading so even the cusp stays finite.
   const center=kind>=4?-14:kind===0?7:0,spread=kind>=4?24:kind===0?7:2
   const h=shape?Math.tanh(l):.5+.5*Math.tanh((l-center)/spread)
   height[n]=h
   if(mode==='Real'||mode==='Imaginary'){
    const component=mode==='Real'?Math.cos(t):Math.sin(t)
    const v=Math.abs(component)<1e-12?0:Math.sign(component)*(.5+.5*Math.tanh((l+Math.log(Math.abs(component))-center)/spread))
    const palette=v<0?[106,181,247]:[255,187,97]
    for(let m=0;m<3;m++)img.data[off+m]=palette[m]*Math.abs(v)
   }else if(mode==='Phase'||mode==='Phase + size'||mode==='Magnitude'){
    const light=mode==='Phase'?.69:.21+.58*h+.1*Math.cos(Number.isFinite(l)?l*3:0)
    const phase=mode==='Magnitude'?3.85:t
    for(let m=0;m<3;m++)img.data[off+m]=light*(166+104*Math.cos(phase-m*tau/3))
   }else{
    const dx=i&&img.data[off-1]?h-height[n-1]:0
    const dy=j&&img.data[off-4*W+3]?h-height[n-W]:0
    let shade=255*h
    if(mode==='Topographic'){
     const band=Math.floor(h*14)
     if(band!==Math.floor((h-dx)*14)||band!==Math.floor((h-dy)*14))shade=h>.5?45:205
    }
    if(mode==='Relief'){
     const gain=mini?14:45
     const diffuse=(1+gain*(dx+dy))/Math.sqrt(3*(1+gain*gain*(dx*dx+dy*dy)))
     shade=48+52*h+148*diffuse
    }
    img.data[off]=img.data[off+1]=img.data[off+2]=shade
   }
  }
 }
 ctx.putImageData(img,0,0)
 const X=a=>W/2+(a-camera.x)/k,Y=b=>H/2+(camera.y-b)/k
 const screen=(a,b)=>{const [u,v]=project(a,b);return [X(u),Y(v)]}
 if((chart==='disk'||chart==='q')&&1/k<1e6){
  ctx.beginPath();ctx.arc(X(0),Y(0),1/k,0,tau)
  ctx.strokeStyle='#94b0c9';ctx.lineWidth=1;ctx.stroke()
 }
 if($('domain').checked)outline(ctx,screen)
 if(!mini)overlays(ctx,screen,W,H,k)
 drawPins(ctx,screen,W,H,mini)
 if(!mini&&chart!=='half'&&$('points').checked){
  const u=X(chart==='disk'?1:0),v=Y(0)
  ctx.save();ctx.font='bold 16px system-ui';ctx.textAlign='center'
  ctx.lineWidth=3;ctx.strokeStyle='#071421';ctx.fillStyle='#ffd493'
  ctx.strokeText('∞',u,v-9);ctx.fillText('∞',u,v-9);ctx.restore()
 }
 if(x!==undefined){
  ctx.beginPath();ctx.arc(...screen(x,y),mini?4:6,0,tau)
  ctx.strokeStyle='black';ctx.lineWidth=4;ctx.stroke()
  ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
 }
}
function redraw(){
 updateScale()
 const factor=Math.min(1,530/Math.max(innerWidth,innerHeight))
 field.width=Math.round(innerWidth*factor);field.height=Math.round(innerHeight*factor)
 render(field)
}
let queued=false
function refresh(){
 if(!queued)requestAnimationFrame(()=>{queued=false;redraw()})
 queued=true
}
function syncMap(){
 if(x==null)return
 const special=landmarks.find(([a,b])=>Math.hypot(a-x,b-y)<1e-10)
 $('pointTitle').textContent=special?pointName(special[2]):'Lattice'
 const [ra,rb]=central()
 $('central').textContent='Central τ ↗\n'+formatPair(ra,rb)
 syncPin()
 const values=forms(x,y,true)
 const vals=values.map(fmt)
 vals[3]=ratio(x,y).toFixed(4)+' ×'
 const index=lens.selectedIndex
 const logLabel=index>=4?'\nlog₁₀ |'+lens.value+'| = '+(values[index][0]/Math.LN10).toFixed(4):''
 const [cx,cy]=project(x,y)
 const info='τ = '+formatPair(x,y)
 $('values').textContent=info+'\nj  '+vals[0]+'\nE₄ '+vals[1]+'\nE₆ '+vals[2]
 if(chart!=='half')$('values').textContent+='\n'+(chart==='q'?'q':'w')+' = '+(+cx.toPrecision(4))+(cy<0?' − ':' + ')+(+Math.abs(cy).toPrecision(4))+'i'
 if(index>=4)$('values').textContent+='\n'+lens.value+' = '+vals[index]+logLabel
 if(lens.selectedIndex===3)$('values').textContent+='\nShape '+vals[3]
 $('reading').textContent=info+'\nCentral τ = '+formatPair(ra,rb)+'\n'+lens.value+' = '+vals[index]+logLabel
 $('explain').textContent=index>=4?'Subtracting 1 removes the horizontal row’s contribution. Log magnitude shows how quickly the remaining sum shrinks with height.':lens.selectedIndex===3?'Shape compares the longer and shorter steps of a reduced basis. Equal lengths give 1.':lens.selectedIndex?
 lens.value+' sums inverse '+(lens.selectedIndex===1?'fourth':'sixth')+' powers of all nonzero lattice points, with normalization.':
 'j identifies the lattice shape up to rotation and scale. Changing the basis preserves j.'
 $('real').value=x;$('imag').value=y
 if(atlas.hidden){
  if(Math.abs(cx-camera.x)>.5*camera.width||Math.abs(cy-camera.y)>.5*camera.width*innerHeight/innerWidth){
   focusAt(x,y)
  }
  render($('mini'),true)
 }else{
  const g=$('shadow').getContext('2d'),k=Math.min(48,83/y,152/(1+Math.abs(x)))
  g.clearRect(0,0,372,200)
  for(let n=-Math.ceil(100/k/y);n<=100/k/y;n++)
   for(let m=Math.ceil(-186/k-n*x);m<=186/k-n*x;m++){
    g.fillStyle='#aecfe9';g.beginPath();g.arc(186+k*(m+n*x),100-k*n*y,Math.min(3,k*y*.32),0,tau);g.fill()
   }
  g.strokeStyle='#ffcb79';g.lineWidth=3;g.beginPath();g.moveTo(186+k,100);g.lineTo(186,100);g.lineTo(186+k*x,100-k*y);g.stroke()
  // Keep the selected point visible when the preview first opens.
  const px=innerWidth*(.5+(cx-camera.x)/camera.width)
  const py=innerHeight/2+(camera.y-cy)*innerWidth/camera.width
  const card=$('preview')
  const overlap=py>innerHeight-card.offsetHeight-110&&px>innerWidth-card.offsetWidth-22
  card.style.bottom=overlap?'auto':'calc(90px + env(safe-area-inset-bottom))'
  card.style.top=overlap?'calc(var(--viewer-top,60px) + 12px)':'auto'
  refresh()
 }
}
function selectPoint(a,b){
 if(!valid(a,b))return
 x=a;y=b;d=null
 root.querySelectorAll('nav button').forEach(el=>el.classList.remove('active'))
 $('basis').textContent='1 and τ = '+(+a.toFixed(4))+' + '+(+b.toFixed(4))+'i'
 if(atlas.hidden)fit()
 else $('preview').hidden=false
 syncMap()
}
$('deform').onsubmit=e=>{e.preventDefault();selectPoint(+$('real').value,+$('imag').value)}
// Both layouts use the same SVG, selected points, basis and drawing state.
let classic=false
function setClassic(on){
 window.closeViewerPanel()
 classic=on
 $('inside').classList.toggle('classic',on)
 document.body.classList.toggle('modular-classic',on)
 $('layout').textContent=on?'Full-screen lattice':'Measure & compare'
 if(on){
  $('explain').before($('deform'))
  root.querySelector('footer').after($('studio'))
 }
 host.scrollTop=0
 fit()
}
$('layout').onclick=()=>setClassic(!classic)
$('enter').onclick=()=>{
 backButton.setAttribute('aria-label','Back to Modular Worlds');atlas.hidden=true;$('inside').hidden=false;host.scrollTop=0;document.body.classList.add('modular-inside');syncPin()
 fit();render($('mini'),true)
}
$('mini').onclick=$('back').onclick=()=>{
 if(classic)setClassic(false)
 backButton.setAttribute('aria-label','Back to families');document.body.classList.remove('modular-inside');$('inside').hidden=true;atlas.hidden=false;$('preview').hidden=false;syncMap()
}
$('dismiss').onclick=()=>$('preview').hidden=true
ds.forEach(k=>$('targets').add(new Option(k===1?'Square':k===3?'Triangular':'d = '+k,k)))
$('targets').onchange=e=>{
 const k=+e.target.value;if(!k)return
 e.target.value='';$('preview').hidden=false
 focusAt(k<=2?0:.5,Math.sqrt(k)*(k<=2?1:.5))
 choose(k)
}
for(const id of ['domain','points','links'])$(id).onchange=refresh
const descriptions={
 Grayscale:'Dark → bright · increasing magnitude',
 Topographic:'Lines follow equal magnitude',
 Relief:'Magnitude lit from the upper left',
 Tiles:'Alternating domains · independent of lens',
 Real:'Real part · blue − / black 0 / amber +',
 Imaginary:'Imaginary part · blue − / black 0 / amber +',
 Phase:'Hue shows phase',
 'Phase + size':'Hue shows phase · lightness shows magnitude',
 Magnitude:'Brightness bands show magnitude'
}
function updateStyle(){
 const shape=lens.selectedIndex===3,color=$('color')
 for(const opt of color.options)opt.disabled=shape&&['Real','Imaginary','Phase','Phase + size'].includes(opt.value)
 if(color.selectedOptions[0].disabled)color.value='Grayscale'
 const label=descriptions[color.value]+(lens.selectedIndex>=4?' · logarithmic magnitude':'')
 $('legend').lastChild.textContent=shape?label.replace(/magnitude/i,'basis length ratio'):label
 refresh()
}
$('color').onchange=updateStyle
lens.onchange=()=>{updateStyle();syncMap()}
function view(a,b,width){
 Object.assign(camera,{x:limit(a,-20,20),y:limit(b,chart==='half' ? .04 : -20,25),width:limit(width,chart==='q' ? 1e-70 : .005,14)})
 refresh()
}
function world(a,b){
 const k=camera.width/innerWidth
 return [camera.x+(a-innerWidth/2)*k,camera.y-(b-innerHeight/2)*k]
}
function around([a,b],X,Y,width){
 width=limit(width,chart==='q' ? 1e-70 : .005,14)
 view(a-(X-innerWidth/2)*width/innerWidth,b+(Y-innerHeight/2)*width/innerWidth,width)
}
field.onwheel=e=>{
 e.preventDefault();around(world(e.clientX,e.clientY),e.clientX,e.clientY,camera.width*Math.exp(e.deltaY*.001))
}
const touches=new Map()
let start
function gesture(){
 const [a,b=a]=touches.values()
 return [(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))]
}
function begin(tap){
 const [a,b,r]=gesture()
 start={a,b,r,tap,width:camera.width,anchor:world(a,b),pick:!$('preview').hidden&&Math.hypot(...world(a,b).map((z,i)=>z-project(x,y)[i]))<24*camera.width/innerWidth}
}
field.onpointerdown=e=>{
 field.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);begin(touches.size===1)
}
field.onpointermove=e=>{
 if(!touches.has(e.pointerId))return
 touches.set(e.pointerId,e)
 const [a,b,r]=gesture()
 if(start.tap&&Math.hypot(a-start.a,b-start.b)<5)return
 start.tap=false
 if(start.pick&&touches.size===1)pick(...world(a,b),true)
 else around(start.anchor,a,b,start.width*start.r/r)
}
field.onpointerup=field.onpointercancel=e=>{
 if(!touches.delete(e.pointerId))return
 if(start.tap&&e.type==='pointerup')pick(...world(e.clientX,e.clientY))
 if(touches.size)begin(false)
}

// Use the left vertical edge and the left half of the unit arc on ties.
function central(){
 const {a,b}=reduceBasis(x,y)
 return [a>0&&Math.abs(a*a+b*b-1)<1e-13?-a:a,b]
}
function formatPair(a,b){return (+a.toFixed(6))+' + '+(+b.toFixed(6))+'i'}
function drawPins(ctx,screen,W,H,mini){
 ctx.save()
 for(const {re,im} of saved){
  const [u,v]=screen(re,im)
  ctx.fillStyle='#ffbb45';ctx.strokeStyle='#251900';ctx.lineWidth=1
  ctx.fillRect(u-4,v-4,8,8);ctx.strokeRect(u-4,v-4,8,8)
 }
 if(x!==undefined){
  const [u,v]=screen(...central())
  ctx.beginPath();ctx.arc(u,v,mini?7:11,0,tau)
  ctx.lineWidth=5;ctx.strokeStyle='#082522';ctx.stroke()
  ctx.lineWidth=3;ctx.strokeStyle='#84ffe2';ctx.stroke();ctx.strokeStyle='#082522'
  if(!mini&&u>0&&v>0&&u<W&&v<H){
   ctx.font='bold 11px system-ui';ctx.textAlign='center'
   ctx.strokeText('Central τ',u,v-17);ctx.fillStyle='#84ffe2';ctx.fillText('Central τ',u,v-17)
  }
 }
 ctx.restore()
}
function updateScale(){
 const width=camera.width,raw=width*100/innerWidth,step=10**Math.floor(Math.log10(raw))
 const length=step*([5,2,1].find(m=>m*step<=raw)||1)
 const bar=document.createElement('span');bar.style.width=length/width*innerWidth+'px'
 $('scale').replaceChildren('Center '+formatPair(camera.x,camera.y).replace('+ -','− '),document.createElement('br'),String(+length.toPrecision(3)),bar,'Width '+(+width.toPrecision(5)))
}
const pinKey='universal-lab-modular-pins-v1'
let saved=[]
try{
 const pins=JSON.parse(localStorage.getItem(pinKey)||'[]')
 if(Array.isArray(pins))saved=pins.filter(p=>p&&Number.isFinite(p.re)&&Number.isFinite(p.im)&&valid(p.re,p.im))
}catch{}
const pinButton=viewerPinButton('modular-pin')
pinButton.style.bottom='48px'
const same=(p,q)=>p.re===q.re&&p.im===q.im
function togglePin(point){
 const next=saved.some(p=>same(p,point))?saved.filter(p=>!same(p,point)):[...saved,point]
 try{localStorage.setItem(pinKey,JSON.stringify(next))}catch{toast('Unable to save this point');return}
 saved=next;syncPin();refresh()
}
function syncPin(){
 pinButton.hidden=atlas.hidden||x===undefined
 pinButton.textContent=saved.some(p=>same(p,{re:x,im:y}))?'Unpin point':'Pin point'
}
pinButton.onclick=()=>togglePin({re:x,im:y})
function jump(a,b){
 focusAt(a,b);selectPoint(a,b)
}
$('central').onclick=()=>{
 const [a,b]=central()

 focusAt(a,b);refresh()
}
function mount(kind,actions,action,close,mountCoordinateJump){
 function select(id,title,finish=false){
  const label=document.createElement('label'),el=$(id)
  label.textContent=title;label.append(el);actions.append(label)
  if(el._finish)el.removeEventListener('change',el._finish)
  el._finish=finish?close:null
  if(finish)el.addEventListener('change',close,{once:true})
 }
 if(atlas.hidden){
  if(kind==='layers'){
   select('lens','Measurement')
   action(painting?'Measure distance':'Draw echoes',()=>{
    $('mode').click();close();document.querySelector('#tools [aria-label=Layers]').click()
   })
   if(painting)actions.append($('studio'))
   const info=document.createElement('small');info.textContent=$('explain').textContent;actions.append(info)
  }else if(kind==='navigation'){
   action('← Modular Worlds',()=>{close();$('back').click()})
   select('targets','Known lattices',true)
   actions.append($('deform'))
   action('Minimap · '+(LabMinimap.open?'on':'off'),()=>{close();LabMinimap.toggle()})
   action('Reset camera',()=>{close();fit()})
  }else{
   action('New simulation',()=>{close();exit()})
   action('Zoom in',()=>{close();zoom(1.3)})
   action('Zoom out',()=>{close();zoom(1/1.3)})
   action('Fit',()=>{close();fit()})
  }
  return
 }
 if(kind==='layers'){
  select('lens','Measurement')
  select('color','Colour')
  const note=document.createElement('small')
  const describe=()=>note.textContent=$('legend').lastChild.textContent
  describe();actions.append(note)
  actions.onchange=describe
  select('coordinates','Coordinate system')
  for(const [id,title] of [['domain','Fundamental domain'],['points','◇ Known lattices'],['links','Equivalent points'],['magnet','Magnetic points and boundary']]){
   const label=document.createElement('label')
   label.style.padding='6px 0';label.append($(id),' '+title);actions.append(label)
  }
  mountViewerPins(actions,'personalModularPins',()=>saved,togglePin,p=>{close();jump(p.re,p.im)})
 }else if(kind==='navigation'){
  mountCoordinateJump(actions,{
   value:x===undefined?'':x+', '+y,
   help:'Enter τ in the upper half-plane. The width uses the current display coordinates.',
   go(value,width){
    const parts=value.split(',').map(t=>t.trim())
    const p=parts.length===2&&parts.every(Boolean)?{re:Number(parts[0]),im:Number(parts[1])}:parseC(value)
    if(!p||!valid(p.re,p.im))return 'Use a real part from −20 to 20 and height from 0.04 to 25.'
    if(width&&!(Number(width)>0&&Number(width)<=14))return 'Choose a positive width up to 14.'
    jump(p.re,p.im)
    if(width)view(camera.x,camera.y,Number(width))
   }
  })
  select('targets','Known lattices',true)
  select('coordinates','Coordinate system',true)
  if(x!==undefined){
   action('Show lattice',()=>{close();preview.hidden=false;syncMap()})
   action('Center on fundamental representative',()=>{close();$('central').click()})
   action('Return to selected τ',()=>{close();focusAt(x,y);refresh()})
  }
  action('Minimap · '+(LabMinimap.open?'on':'off'),()=>{close();LabMinimap.toggle()})
  action('Clean view · double tap to exit',()=>{close();birthSetFullCleanView(true)})
  action('Reset camera',()=>{close();view(...home())})
 }else if(kind==='tools'){
  action('New simulation',()=>{close();exit()})
  action('Open lattice →',()=>{close();if(x===undefined)choose(3);$('enter').click()})
  action('Zoom in',()=>{close();view(camera.x,camera.y,camera.width/1.5)})
  action('Zoom out',()=>{close();view(camera.x,camera.y,camera.width*1.5)})
  const info=document.createElement('small')
  info.textContent='White marks your τ. The mint ring marks its central representative. Tap Central τ to center the map there. Both give the same j.'
  actions.append(info)
 }
}
function picture(){
 if(atlas.hidden){
  const svg=p.cloneNode(true)
  svg.setAttribute('xmlns','http://www.w3.org/2000/svg')
  svg.setAttribute('width',w);svg.setAttribute('height',h)
  svg.style.background='#101624';svg.style.fill='white'
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([svg.outerHTML],{type:'image/svg+xml'}))
  link.download='lattice.svg';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);return
 }
 field.toBlob(blob=>{
  if(!blob)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download='modular-worlds.png';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 })
}
let overview
function drawOverview(canvas,note){
 const before={...camera}
 const [u,v]=home()
 const span=chart==='half'?3:chart==='inverse'?2.4:2.15
 overview={x:u,y:v,width:span}
 Object.assign(camera,overview)
 try{render(canvas,true,true)}finally{Object.assign(camera,before)}
 const g=canvas.getContext('2d'),scale=canvas.width/span
 g.strokeStyle='#ffcf86';g.lineWidth=2
 g.strokeRect(canvas.width/2+(camera.x-u-camera.width/2)*scale,canvas.height/2+(v-camera.y-camera.width*innerHeight/innerWidth/2)*scale,camera.width*scale,camera.width*scale*innerHeight/innerWidth)
 note.textContent=(atlas.hidden?'Tap to change τ · ':'Tap to move · ')+$('coordinates').selectedOptions[0].text
}
function recenter(u,v){
 if(!overview)return
 const a=overview.x+(u-.5)*overview.width,b=overview.y+(.5-v)*overview.width
 if(atlas.hidden)selectPoint(...unproject(a,b))
 else view(a,b,camera.width)
}
const resize=()=>atlas.hidden?fit():refresh()
const wasMapOpen=LabMinimap.open
const backButton=document.getElementById('birth-end-expedition')
const previousLabel=backButton.getAttribute('aria-label')
function exit(){
 LabMinimap.hide()
 window.removeEventListener('resize',resize)
 animation++
 document.body.classList.remove('modular-active','modular-inside','modular-classic')
 host.remove();pinButton.remove()
 backButton.setAttribute('aria-label',previousLabel);backButton.title=previousLabel
 delete window.modularViewer
 window.openFamilyLanding()
 if(wasMapOpen)LabMinimap.show()
}
window.modularViewer={
 mount,picture,drawOverview,recenter,
 mapKey:()=>JSON.stringify([atlas.hidden,camera,chart,x,y,lens.value,$('color').value,$('domain').checked,saved,innerWidth,innerHeight]),
 back:()=>classic?setClassic(false):atlas.hidden?$('back').click():exit(),
 // Geometry exposed for the shared viewer's browser checks.
 geometry:{equivalents,forms,snap,project,unproject,camera,central,get state(){return {x,y,chart,count:linked.length}}}
}
window.closeViewerPanel()
LabMinimap.hide();JuliaLens.clear()
document.body.append(host,pinButton)
document.body.classList.add('modular-active')
document.getElementById('cfg').classList.remove('on')
backButton.setAttribute('aria-label','Back to families');backButton.title='Back to families'
window.addEventListener('resize',resize)
let lastTap=0
field.addEventListener('pointerdown',e=>{
 if(!birthFullCleanView())return
 const now=performance.now()
 if(now-lastTap<350){birthSetFullCleanView(false);e.stopImmediatePropagation()}
 lastTap=now
},true)
redraw()
if(entry==='lattice'||entry==='echoes'){
 choose(3);$('enter').click()
 if(entry==='echoes')$('mode').click()
}
}

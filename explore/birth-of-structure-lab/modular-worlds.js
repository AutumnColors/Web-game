'use strict';
const tau=2*Math.PI, field=$('field'),lens=$('lens'),atlas=$('atlas')
const homeWidth=()=>Math.min(5,2.45*innerWidth/innerHeight)
const camera={x:0,y:1.15,width:homeWidth()}
const limit=(a,b,c)=>Math.max(b,Math.min(a,c))
const valid=(a,b)=>Math.abs(a)<=20&&b>=.04&&b<=20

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
function forms(x,y){
 const {a,b,scale,angle}=reduceBasis(x,y)
 const radius=Math.exp(-tau*b),qx=radius*Math.cos(tau*a),qy=radius*Math.sin(tau*a)
 let re=qx,im=qy,A=1,B=0,C=1,D=0,L=-tau*b,P=tau*a
 for(const [m,n] of coeff){
  A+=m*re;B+=m*im;C+=n*re;D+=n*im
  L+=12*Math.log1p(-2*re+re*re+im*im);P+=24*Math.atan2(-im,1-re)
  if(Math.abs(re)+Math.abs(im)<1e-22)break
  const t=re*qx-im*qy;im=re*qy+im*qx;re=t
 }
 const polar=(r,i,k)=>[Math.hypot(r,i)<1e-13?-Infinity:Math.log(Math.hypot(r,i))+k*scale,Math.atan2(i,r)+k*angle]
 const e=polar(A,B,4)
 return [[3*(e[0]-4*scale)-L,3*Math.atan2(B,A)-P],e,polar(C,D,6)]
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
 bottom=Math.max(.04,bottom);top=Math.min(20,top)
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
let linked=[]
function overlays(ctx,X,Y,W,H,k){
 const hw=W*k/2,hh=H*k/2
 linked=$('links').checked&&x!==undefined?equivalents(x,y,camera.x-hw,camera.x+hw,camera.y-hh,camera.y+hh):[]
 ctx.save()
 ctx.lineWidth=1.5
 for(const [a,b] of linked){
  if(Math.hypot(a-x,b-y)<1e-10)continue
  ctx.beginPath();ctx.arc(X(a),Y(b),3.5,0,tau)
  ctx.fillStyle='#76ffda';ctx.fill();ctx.strokeStyle='#0a2530';ctx.stroke()
 }
 if($('points').checked){
  const labels=[]
  ctx.font='bold 11px system-ui';ctx.lineJoin='round'
  for(const [a,b,id] of landmarks){
   const u=X(a),v=Y(b)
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
 if(!$('magnet').checked)return [a,b]
 const unit=camera.width/innerWidth
 let best=16*unit,hit
 function consider(u,v,id){
  const dist=Math.hypot(a-u,b-v)
  if(dist<best&&valid(u,v)){best=dist;hit=[u,v,id]}
 }
 if($('points').checked)for(const p of landmarks)consider(...p)
 if(!dragging&&$('links').checked)for(const p of linked)consider(...p)
 if(hit)return hit
 if($('domain').checked){
  best=10*unit
  const t=limit(Math.atan2(b,a),tau/6,tau/3)
  consider(Math.cos(t),Math.sin(t))
  for(const side of [-.5,.5])consider(side,Math.max(edge,b))
 }
 return hit||[a,b]
}
function pick(a,b,dragging=false){
 const [u,v,id]=snap(a,b,dragging)
 if(id&&u>=0){$('preview').hidden=false;choose(id)}
 else selectPoint(u,v)
}
function render(c,mini=false){
 const W=c.width,H=c.height,k=camera.width/W*(mini?Math.max(1,innerHeight*W/(innerWidth*H)):1)
 const ctx=c.getContext('2d'),img=ctx.createImageData(W,H)
 const kind=lens.selectedIndex,mode=$('color').value
 const shape=kind===3,tiles=mode==='Tiles'
 const height=new Float32Array(W*H)
 for(let j=0;j<H;j++){
  const b=camera.y+(H/2-j)*k
  if(b<.04||b>20)continue
  for(let i=0;i<W;i++){
   const a=camera.x+(i-W/2)*k
   if(!valid(a,b))continue
   const n=j*W+i,off=4*n
   img.data[off+3]=255
   if(tiles){
    const shade=reduceBasis(a,b).parity?65:114
    img.data[off]=shade;img.data[off+1]=shade+23;img.data[off+2]=shade+36
    continue
   }
   const [l,t]=shape?[Math.log(ratio(a,b)),0]:forms(a,b)[kind]
   // Compress log magnitude before shading so even the cusp stays finite.
   const center=kind===0?7:0,spread=kind===0?7:2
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
 if($('domain').checked){
  ctx.beginPath();ctx.moveTo(X(-.5),0)
  ctx.arc(X(0),Y(0),1/k,-tau/3,-tau/6)
  ctx.lineTo(X(.5),0);ctx.strokeStyle='#11111199';ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle='white';ctx.lineWidth=1.6;ctx.stroke()
 }
 if(!mini)overlays(ctx,X,Y,W,H,k)
 if(x!==undefined){
  ctx.beginPath();ctx.arc(X(x),Y(y),mini?4:6,0,tau)
  ctx.strokeStyle='black';ctx.lineWidth=4;ctx.stroke()
  ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
 }
}
function redraw(){
 $('legend').style.top=($('bar').offsetHeight+16)+'px'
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
 const vals=forms(x,y).map(fmt)
 vals.push(ratio(x,y).toFixed(4)+' ×')
 const info='τ = '+(+x.toFixed(5))+' + '+(+y.toFixed(5))+'i'
 $('values').textContent=info+'\nj  '+vals[0]+'\nE₄ '+vals[1]+'\nE₆ '+vals[2]
 if(lens.selectedIndex===3)$('values').textContent+='\nShape '+vals[3]
 $('reading').textContent=info+'\n'+lens.value+' = '+vals[lens.selectedIndex]
 $('explain').textContent=lens.selectedIndex===3?'Shape compares the longer and shorter steps of a reduced basis. Equal lengths give 1.':lens.selectedIndex?
 lens.value+' sums inverse '+(lens.selectedIndex===1?'fourth':'sixth')+' powers of all nonzero lattice points, with normalization.':
 'j identifies the lattice shape up to rotation and scale. Changing the basis preserves j.'
 $('real').value=x;$('imag').value=y
 if(atlas.hidden){
  if(Math.abs(x-camera.x)>.5*camera.width||Math.abs(y-camera.y)>.5*camera.width*innerHeight/innerWidth){
   camera.x=x;camera.y=y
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
  const px=innerWidth*(.5+(x-camera.x)/camera.width)
  const py=innerHeight/2+(camera.y-y)*innerWidth/camera.width
  const card=$('preview')
  card.style.left=py>innerHeight-card.offsetHeight-30&&px>innerWidth/2?'10px':'auto'
  $('tools').style.left=card.style.left==='10px'?'auto':'10px'
  $('tools').style.right=card.style.left==='10px'?'10px':'auto'
  refresh()
 }
}
function selectPoint(a,b){
 if(!valid(a,b))return
 x=a;y=b;d=null
 document.querySelectorAll('nav button').forEach(el=>el.classList.remove('active'))
 $('basis').textContent='1 and τ = '+(+a.toFixed(4))+' + '+(+b.toFixed(4))+'i'
 if(atlas.hidden)fit()
 else $('preview').hidden=false
 syncMap()
}
$('deform').onsubmit=e=>{e.preventDefault();selectPoint(+$('real').value,+$('imag').value)}
$('enter').onclick=()=>{
 atlas.hidden=true;$('inside').hidden=false;scrollTo(0,0)
 fit();render($('mini'),true)
}
$('mini').onclick=$('back').onclick=()=>{
 $('inside').hidden=true;atlas.hidden=false;$('preview').hidden=false;syncMap()
}
$('dismiss').onclick=()=>$('preview').hidden=true
ds.forEach(k=>$('targets').add(new Option(k===1?'Square':k===3?'Triangular':'d = '+k,k)))
$('targets').onchange=e=>{
 const k=+e.target.value;if(!k)return
 e.target.value='';$('preview').hidden=false
 camera.x=k<=2?0:.5;camera.y=Math.sqrt(k)*(k<=2?1:.5)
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
 const label=descriptions[color.value]
 $('legend').lastChild.textContent=shape?label.replace(/magnitude/i,'basis length ratio'):label
 refresh()
}
$('color').onchange=updateStyle
lens.onchange=()=>{updateStyle();syncMap()}
function view(a,b,width){
 Object.assign(camera,{x:limit(a,-20,20),y:limit(b,.04,20),width:limit(width,.005,14)})
 refresh()
}
$('home').onclick=()=>view(0,1.15,homeWidth())
$('zin').onclick=()=>view(camera.x,camera.y,camera.width/1.5)
$('zout').onclick=()=>view(camera.x,camera.y,camera.width*1.5)
function world(a,b){
 const k=camera.width/innerWidth
 return [camera.x+(a-innerWidth/2)*k,camera.y-(b-innerHeight/2)*k]
}
function around([a,b],X,Y,width){
 width=limit(width,.005,14)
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
 start={a,b,r,tap,width:camera.width,anchor:world(a,b),pick:!$('preview').hidden&&Math.hypot(...world(a,b).map((z,i)=>z-[x,y][i]))<24*camera.width/innerWidth}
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
window.onresize=()=>atlas.hidden?fit():refresh()
redraw()
if(['#lattice','#echoes'].includes(location.hash)){
 $('targets').value='3';$('targets').onchange({target:$('targets')});$('enter').click()
 if(location.hash==='#echoes')$('mode').click()
}

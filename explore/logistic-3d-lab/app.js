{
const $=id=>document.getElementById(id);
if(!window.THREE){$('loading').textContent='The 3D engine could not load. Check the connection and reload.'}else{
const R=window.LogisticReconstruction,D=window.LogisticDirections,S=window.LogisticSlides,T=window.LogisticTwins,f=(x,r)=>r*x*(1-x);
const EVEN=0x6cc6ff,ODD=0xff7eb6,GOLD=0xefb75f,WHITE=0xe4f1ee;
const space=$('space'),renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));renderer.setClearColor(0x07171e);space.prepend(renderer.domElement);$('loading').remove();
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.05,60);
let m,N,mode='next',world=null,slice=null,cam={az:0,el:0,dist:6.4},tween=null,spin=false,last=0,glass=true,sheet=true;
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
function rOf(t){return t>=0?m.rAt(t):D.limit-(D.limit-m.left.star)*Math.exp(-t*m.span)}
const Xw=x=>(x-.5)*2,Zw=y=>(y-.5)*2,Zs=s=>((s-.5)/N-.5)*2;
function Yw(t){return 1.3-(t-m.leftStart)/(m.rightEnd-m.leftStart)*2.6}
function line(pts,color,opacity,dashed){const g=new THREE.BufferGeometry().setFromPoints(pts);const mat=dashed?new THREE.LineDashedMaterial({color,transparent:true,opacity,dashSize:.04,gapSize:.03,depthWrite:false}):new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});const l=new THREE.Line(g,mat);if(dashed)l.computeLineDistances();return l}
function dispose(o){o.traverse(c=>{c.geometry&&c.geometry.dispose();c.material&&c.material.dispose()})}
function build(){
 N=+$('depth').value;mode=$('axis').value;m=T.build(R,D,S,N,3.99,2048);
 if(world){scene.remove(world);dispose(world)}world=new THREE.Group();scene.add(world);
 const fam={even:new THREE.Group(),odd:new THREE.Group()};world.add(fam.even,fam.odd);
 const a=N<=8?.95:N<=16?.8:N<=32?.55:.38;
 // Pipes. In stack mode a pipe's depth runs from its parent's mean layer at birth to its own mean layer.
 const meanLayer=(n,j)=>{let s=0,c=0;for(let q=j;q<N;q+=n){s+=Zs(q||N);c++}return s/c};
 m.joined.forEach((st,si)=>{const n=st.n;st.paths.forEach((p,j)=>{const nx=st.paths[(j+1)%n],t0=p[0].t,t1=p.at(-1).t,z0=si?meanLayer(n/2,j%(n/2)):meanLayer(n,j),z1=meanLayer(n,j);
  // The cycle closes (phase N wraps to phase 0); the slides do not (slide N steps to N+1, not to 1).
  // That one joint gets its own ramp along the last stage, from zero at its birth.
  const wrap=mode==='next'&&si===m.joined.length-1&&j===0?m.curves[N][0]-nx.at(-1).x:0;
  const pts=p.map((q,i)=>{const u=t1>t0?(q.t-t0)/(t1-t0):1;return new THREE.Vector3(Xw(q.x),Yw(q.t),mode==='next'?Zw(nx[i].x+wrap*u):z0+(z1-z0)*u)});
  fam[j%2?'odd':'even'].add(line(pts,j%2?ODD:EVEN,Math.min(1,a+.1)))})});
 // Slides: point i of slide s goes to (x_s, x_{s+1}, r) or (x_s, layer s, r).
 for(let s=1;s<=N;s++){const c=m.curves[s-1],nx=m.curves[s],pts=new Array(m.ts.length);
  for(let i=0;i<m.ts.length;i++)pts[i]=new THREE.Vector3(Xw(c[i]),Yw(m.ts[i]),mode==='next'?Zw(nx[i]):Zs(s));
  fam[s%2?'odd':'even'].add(line(pts,s%2?ODD:EVEN,a))}
 world.userData.fam=fam;
 // Glass plane y = x, the fixed-point line on it, and the sheet y = r x (1 - x).
 const extras=new THREE.Group();world.add(extras);world.userData.extras=extras;
 if(mode==='next'){
  const yt=Yw(m.leftStart),yb=Yw(m.rightEnd),g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,yt,-1,1,yt,1,1,yb,1,-1,yt,-1,1,yb,1,-1,yb,-1],3));
  const glassMesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:GOLD,transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false}));glassMesh.name='glass';extras.add(glassMesh);
  const fp=[];for(let i=0;i<=240;i++){const t=m.leftStart+(m.rightEnd-m.leftStart)*i/240,x=1-1/rOf(t);fp.push(new THREE.Vector3(Xw(x),Yw(t),Zw(x)))}
  const fl=line(fp,GOLD,.75,true);fl.name='glass';extras.add(fl);
  const sh=new THREE.Group();sh.name='sheet';extras.add(sh);
  for(let k=0;k<=18;k++){const t=m.leftStart+(m.rightEnd-m.leftStart)*k/18,r=rOf(t),pts=[];for(let i=0;i<=48;i++){const x=i/48;pts.push(new THREE.Vector3(Xw(x),Yw(t),Zw(f(x,r))))}sh.add(line(pts,WHITE,.09))}
  for(let k=0;k<=10;k++){const x=k/10,pts=[];for(let i=0;i<=60;i++){const t=m.leftStart+(m.rightEnd-m.leftStart)*i/60;pts.push(new THREE.Vector3(Xw(x),Yw(t),Zw(f(x,rOf(t)))))}sh.add(line(pts,WHITE,.06))}
 }else{
  for(let s=1;s<=N;s+=Math.max(1,N/16)){const z=Zs(s),pts=[new THREE.Vector3(-1,Yw(0),z),new THREE.Vector3(1,Yw(0),z)];extras.add(line(pts,WHITE,.08))}
 }
 // Knots: points in 3D, or rods through the layers that meet.
 const kg=new THREE.Group();world.add(kg);const sg=new THREE.SphereGeometry(N<=16?.028:.02,14,10);
 for(const k of m.knots)for(const p of k.points){const y=Yw(k.t);
  if(mode==='next'){const b=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:GOLD}));b.position.set(Xw(p.x),y,Zw(f(p.x,k.r)));b.userData={k,p};kg.add(b)}
  else{const z0=Zs(Math.min(...p.slides)),z1=Zs(Math.max(...p.slides));kg.add(line([new THREE.Vector3(Xw(p.x),y,z0),new THREE.Vector3(Xw(p.x),y,z1)],GOLD,.95));for(const s of p.slides){const b=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:GOLD}));b.position.set(Xw(p.x),y,Zs(s));kg.add(b)}}
 }
 world.userData.knots=kg;
 applyToggles();setSlice(+$('slice').value);
}
function sliceT(){const t=m.rightEnd*(+$('slice').value)/1000,k=m.knots.find(q=>Math.abs(q.t-t)<m.rightEnd*.0006);return k?k.t:t}
function setSlice(){
 if(slice){scene.remove(slice);dispose(slice)}slice=new THREE.Group();scene.add(slice);
 const t=sliceT(),r=rOf(t),y=Yw(t),xs=[.5];for(let s=1;s<=N+1;s++)xs.push(f(xs[s-1],r));
 const vis=s=>$('view').value==='both'||($('view').value==='odd')===!!(s%2);
 const sg=new THREE.SphereGeometry(N<=16?.022:.016,10,8);
 if(mode==='next'){
  const par=[];for(let i=0;i<=80;i++){const x=i/80;par.push(new THREE.Vector3(Xw(x),y,Zw(f(x,r))))}slice.add(line(par,WHITE,.55));
  slice.add(line([new THREE.Vector3(-1,y,-1),new THREE.Vector3(1,y,1)],GOLD,.6));
  const web=[];for(let s=1;s<=N;s++){web.push(new THREE.Vector3(Xw(xs[s]),y,Zw(xs[s])),new THREE.Vector3(Xw(xs[s]),y,Zw(xs[s+1])))}web.push(new THREE.Vector3(Xw(xs[N+1]),y,Zw(xs[N+1])));slice.add(line(web,GOLD,.45));
  for(let s=1;s<=N;s++)if(vis(s)){const b=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:s%2?ODD:EVEN}));b.position.set(Xw(xs[s]),y,Zw(xs[s+1]));slice.add(b)}
 }else{
  const ts=[];for(let s=1;s<=N;s++)ts.push(new THREE.Vector3(Xw(xs[s]),y,Zs(s)));slice.add(line(ts,GOLD,.5));
  for(let s=1;s<=N;s++)if(vis(s)){const b=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:s%2?ODD:EVEN}));b.position.copy(ts[s-1]);slice.add(b)}
  slice.add(line([new THREE.Vector3(-1,y,Zs(1)),new THREE.Vector3(-1,y,Zs(N))],WHITE,.3));
 }
 // Readout: which side of the glass each family sits on in this slice.
 let eUp=0,oDown=0;for(let s=1;s<=N;s++){if(s%2===0&&xs[s+1]>xs[s])eUp++;if(s%2&&xs[s+1]<xs[s])oDown++}
 const kn=m.knots.find(k=>k.t===t),bands=D.count(r);
 $('slice-v').textContent=r.toFixed(6);
 $('readout').textContent='r '+r.toFixed(6)+' · '+(kn?'knot K'+kn.k+' · ':'')+(bands?bands+' bands':'1 band')+(mode==='next'?' · even with next > x: '+eUp+' of '+N/2+' · odd with next < x: '+oDown+' of '+N/2:' · '+N+' layers, slide 1 at the back');
 request();
}
function applyToggles(){const fam=world.userData.fam,v=$('view').value;fam.even.visible=v!=='odd';fam.odd.visible=v!=='even';
 world.userData.extras.traverse(o=>{if(o.name==='glass')o.visible=glass;if(o.name==='sheet')o.visible=sheet});
 $('glass').setAttribute('aria-pressed',String(glass));$('sheet').setAttribute('aria-pressed',String(sheet));$('glass').disabled=$('sheet').disabled=mode!=='next';request()}
// Camera
function placeCamera(){const {az,el,dist}=cam;camera.position.set(dist*Math.sin(az)*Math.cos(el),dist*Math.sin(el),dist*Math.cos(az)*Math.cos(el));camera.lookAt(0,0,0)}
function goTo(az,el,ms=900){if(reduce||!ms){cam.az=az;cam.el=el;tween=null}else tween={from:{...cam},to:{az,el},start:performance.now(),ms};request()}
let raf=0;function request(){if(!raf)raf=requestAnimationFrame(frame)}
function frame(now){raf=0;const dt=last?(now-last)/1000:0;last=now;
 if(tween){let u=Math.min(1,(now-tween.start)/tween.ms);u=u<.5?2*u*u:1-2*(1-u)**2;cam.az=tween.from.az+(tween.to.az-tween.from.az)*u;cam.el=tween.from.el+(tween.to.el-tween.from.el)*u;if(u>=1)tween=null}
 if(spin)cam.az+=dt*.35;
 const w=space.clientWidth,h=space.clientHeight;if(renderer.domElement.width!==Math.round(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.round(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
 camera.fov=w<520?44:32;camera.updateProjectionMatrix();placeCamera();renderer.render(scene,camera);labels(w,h);
 if(tween||spin)request();else last=0;
}
function proj(v,w,h){const p=v.clone().project(camera);return {x:(p.x+1)/2*w,y:(1-p.y)/2*h,ok:p.z<1}}
function labels(w,h){
 const L=[[new THREE.Vector3(1.12,Yw(m.rightEnd)-.08,mode==='next'?-1:Zs(1)),'x →',''],[new THREE.Vector3(-1.12,Yw(m.leftStart),0),'r = 3',''],[new THREE.Vector3(-1.12,Yw(m.rightEnd),0),'r = 3.99','']];
 if(mode==='next')L.push([new THREE.Vector3(-1,Yw(m.rightEnd)-.08,1.12),'next f(x) →',''],[new THREE.Vector3(1.05,Yw(m.leftStart)+.06,1.05),'glass y = x','g']);
 else L.push([new THREE.Vector3(-1,Yw(m.rightEnd)-.08,Zs(N)+.12),'slide '+N+' (front)',''],[new THREE.Vector3(-1,Yw(m.rightEnd)-.08,Zs(1)-.12),'slide 1 (back)','']);
 for(const k of m.knots){const p=k.points[0];L.push([new THREE.Vector3(Xw(p.x)+.09,Yw(k.t),mode==='next'?Zw(f(p.x,k.r)):Zs(Math.max(...p.slides))),'K'+k.k,'g'])}
 $('labels').innerHTML=L.map(([v,s,c])=>{const p=proj(v,w,h);return p.ok&&p.x>-40&&p.x<w+40?'<div class="lab '+c+'" style="left:'+p.x.toFixed(0)+'px;top:'+p.y.toFixed(0)+'px">'+s+'</div>':''}).join('');
}
// Gestures: drag turns, pinch or wheel zooms, double tap returns to the front.
const ptr=new Map();let pinch=0,lastTap=0;
renderer.domElement.addEventListener('pointerdown',e=>{renderer.domElement.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});tween=null;
 const now=performance.now();if(now-lastTap<300&&ptr.size===1){spin=false;$('spin').setAttribute('aria-pressed','false');goTo(0,0)}lastTap=now;
 if(ptr.size===2){const [a,b]=[...ptr.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
renderer.domElement.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;
 if(ptr.size===1){cam.az-=(e.clientX-p.x)*.008;cam.el=Math.max(-1.45,Math.min(1.45,cam.el+(e.clientY-p.y)*.008))}
 p.x=e.clientX;p.y=e.clientY;
 if(ptr.size===2){const [a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)cam.dist=Math.max(2.5,Math.min(14,cam.dist*pinch/d));pinch=d}
 request()});
const up=e=>{ptr.delete(e.pointerId);if(ptr.size<2)pinch=0};renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointercancel',up);
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();cam.dist=Math.max(2.5,Math.min(14,cam.dist*Math.exp(e.deltaY*.0012)));request()},{passive:false});
$('front').onclick=()=>goTo(0,0);$('side').onclick=()=>goTo(-Math.PI/2,0);$('top').onclick=()=>goTo(0,1.45);
$('spin').onclick=()=>{spin=!spin;$('spin').setAttribute('aria-pressed',String(spin));last=0;request()};
$('glass').onclick=()=>{glass=!glass;applyToggles()};$('sheet').onclick=()=>{sheet=!sheet;applyToggles()};
$('about').onclick=()=>{const h=$('guide').hidden;$('guide').hidden=!h;$('about').setAttribute('aria-expanded',String(h))};
$('view').onchange=()=>{applyToggles();setSlice()};$('slice').oninput=()=>setSlice();
$('depth').onchange=$('axis').onchange=()=>{const k0=m&&m.knots[0];build();if(k0){$('slice').value=Math.round(m.knots[0].t/m.rightEnd*1000);setSlice()}};
new ResizeObserver(()=>request()).observe(space);
N=+$('depth').value;m=T.build(R,D,S,N,3.99,256);$('slice').value=Math.round(m.knots[0].t/m.rightEnd*1000);
build();placeCamera();request();
// One motion on arrival: start from the 2D front view and turn to show depth.
setTimeout(()=>goTo(.78,.3,1600),reduce?0:500);
}
}

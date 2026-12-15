'use strict';
/* Yoccoz puzzle layer (phase 1): quadratic Julia set c = i, Cartesian view.
   Same overlay lifecycle as the return contours: the worker never runs while the layer is off,
   and any failure here is caught so the lab keeps working. Combinatorics come from YoccozPuzzleMath (exact). */
(()=>{
const Y=window.YoccozPuzzleMath;
const workerURL=new URL('yoccoz-puzzle-worker.js?v=2',document.currentScript.src);
const LAYERS=[['puzzle','Puzzle'],['nest','Nest'],['annuli','Annuli']];
const state={enabled:false,layer:'puzzle',depth:0,t:0,G0:1,opacity:.6,point:null,status:'Off'};
let worker=null,timer=null,frame=null,requested='',busy=false,image=null,imageKey='',sideTest=null,classify=null;
const rays=new Map(),rayQueue=[];let rayTimer=null;

const criticalPoint=()=>({kind:'critical',z:{re:0,im:0},addr:Y.CRITICAL_ADDRESS,exact:true,label:'Critical point 0'});
state.point=criticalPoint();

function supported(){
 if(typeof cfg==='undefined'||cfg.fractal!=='julia'||cfg.juliaPower!==2||cfg.returnMap||cfg.polar||cfg.bottcher||cfg.logPolar)return false;
 if(typeof cmp==='function'&&cmp())return false;
 return Math.abs(cfg.seed.re-Y.C.re)<1e-12&&Math.abs(cfg.seed.im-Y.C.im)<1e-12;
}
function redraw(){if(typeof needDraw!=='undefined')needDraw=true;}
function report(text){state.status=text;const n=document.getElementById('yoccozStatus');if(n&&n.textContent!==text)n.textContent=text;}
function stop(){clearTimeout(timer);timer=null;worker?.terminate();worker=null;busy=false;requested='';}

/* ---------- nest of the selected point ----------
   Membership at depth d needs both conditions: G(z) < G0/2^d and theta(z) in the piece's angle set.
   Critical point: exact address 1/12 and G = 0. Picked exterior point: numerical theta with an uncertainty u;
   a depth whose interval [theta-u, theta+u] meets a graph angle is unresolved. Julia point: 8 samples must agree. */
function sampleLookup(d,{theta,u,G}){
 if(!(G<state.G0/2**d))return 'outside';
 return Y.confidentPiece(d,theta,u)||'unresolved';
}
function nestRows(n,point=state.point,t=0){
 const p=point;
 if(p.exact&&t===0)return Y.nest(n,p.addr);
 const rows=[];let prev=null,stop=null;
 for(let d=0;d<=n;d++){
  if(stop){rows.push({depth:d,[stop]:true});continue;}
  let piece;
  if(p.exact){const r=Y.pieceOf(d,Y.doubleAddr(p.addr,t));piece=r.onGraph?'unresolved':r.piece;}
  else{
   const samples=(p.samples||[p]).map(q=>({theta:Y.doubleAddr(q.theta,t),u:q.u*2**t,G:q.G*2**t}));
   const found=samples.map(q=>sampleLookup(d,q));
   piece=found.includes('outside')?'outside':found.some(f=>f==='unresolved'||f!==found[0])?'unresolved':found[0];
  }
  if(typeof piece==='string'){stop=piece;rows.push({depth:d,[piece]:true});prev=null;continue;}
  let annulus=null;
  if(prev){let shared=null;for(const k of piece.boundaryKeys)if(prev.boundaryKeys.has(k)){shared=k;break;}annulus={degenerate:!!shared};}
  rows.push({depth:d,pieceId:piece.id,boundary:piece.boundary,arcs:piece.arcs,annulus});prev=piece;
 }
 return rows;
}

/* ---------- picking a point ---------- */
function ensureClassifier(){if(!classify){sideTest=Y.buildSideTest();classify=Y.makeClassifier(sideTest);}return classify;}
function pickWorld(x,y){
 const cl=ensureClassifier(),r=cl(x,y),px=view.w/Wd*DPR;
 if(r.escaped&&r.de>=.5*px&&r.G>1e-12){state.point={kind:'picked',z:{re:x,im:y},theta:r.theta,u:r.uncertainty,G:r.G,exact:false,label:'Picked exterior point'};}
 else{
  const samples=[];for(let k=0;k<8;k++){const a=k*Math.PI/4,q=cl(x+2*px*Math.cos(a),y+2*px*Math.sin(a));if(!q.escaped){samples.length=0;break;}samples.push({theta:q.theta,u:q.uncertainty,G:q.G});}
  if(samples.length!==8){toast('Not every sample near this point escaped; choose another point');return;}
  state.point={kind:'julia',z:{re:x,im:y},samples,exact:false,label:'Picked Julia point (8 samples)'};
 }
 image=null;imageKey='';syncPanel();redraw();
}
let armed=false;
function block(e){if(!armed)return;if(e.target!==cv)return;e.stopImmediatePropagation();e.preventDefault();}
const BLOCKED=['pointerdown','mousedown','touchstart','click','touchend','mouseup'];
function disarm(){if(!armed)return;armed=false;for(const t of BLOCKED)window.removeEventListener(t,block,true);window.removeEventListener('pointerup',pick,true);window.removeEventListener('keydown',escape,true);}
function escape(e){if(e.key==='Escape'){disarm();syncPanel();}}
function pick(e){
 if(!armed||e.target!==cv)return;e.stopImmediatePropagation();e.preventDefault();disarm();
 const rect=cv.getBoundingClientRect(),[x,y]=toWorld((e.clientX-rect.left)*DPR,(e.clientY-rect.top)*DPR);
 if(Number.isFinite(x)&&Number.isFinite(y))pickWorld(x,y);syncPanel();
}
function arm(){
 if(armed){disarm();syncPanel();return;}            // second press cancels
 if(!state.enabled||!supported())return;
 armed=true;for(const t of BLOCKED)window.addEventListener(t,block,true);
 window.addEventListener('pointerup',pick,true);window.addEventListener('keydown',escape,true);
 toast('Tap the map to choose a point (press again to cancel)');syncPanel();
}
function toast(t){window.FractalLab?.toast?.(t);}

/* ---------- rays (traced lazily, cached) ---------- */
function wantRay(k){if(!rays.has(k)&&!rayQueue.includes(k)){rayQueue.push(k);scheduleRays();}}
function scheduleRays(){if(rayTimer||!rayQueue.length||!state.enabled)return;rayTimer=setTimeout(()=>{rayTimer=null;if(!state.enabled)return;const k=rayQueue.shift();try{rays.set(k,Y.traceRay(k/Y.D));}catch{rays.set(k,{points:[],complete:false});}redraw();scheduleRays();},0);}
function cancelRays(){clearTimeout(rayTimer);rayTimer=null;rayQueue.length=0;}
const LANDING_G=1e-6;   // a landing dot needs a complete trace that reached this potential

/* ---------- colouring ---------- */
const golden=.6180339887;
function hueRGB(h,s=.62,l=.55){const a=s*Math.min(l,1-l),f=n=>{const k=(n+h*12)%12;return l-a*Math.max(-1,Math.min(k-3,9-k,1));};return [255*f(0),255*f(8),255*f(4)];}
const NEST=[[68,1,84],[72,40,120],[62,74,137],[49,104,142],[38,130,142],[31,158,137],[53,183,121],[109,205,89],[180,222,44],[253,231,37],[255,190,40],[255,140,60],[255,90,90]];
function gapFinder(d){
 const P=Y.pieces(d),A=P.anglesFloat,m=A.length;
 const gap=th=>{if(th<A[0]||th>=A[m-1])return m-1;let lo=0,hi=m-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(A[mid]<=th)lo=mid;else hi=mid-1;}return lo;};
 // piece id when the whole interval [th-u, th+u] lies in one gap, else -1 (unresolved at this depth)
 return (th,u)=>{if(2*u>=1)return -1;const lo=th-u<0?th-u+1:th-u,hi=th+u>=1?th+u-1:th+u,g=gap(lo);return g===gap(hi)?P.gapPiece[g]:-1;};
}
function paintUnresolved(px,o){px[o]=230;px[o+1]=60;px[o+2]=200;px[o+3]=200;}
function build(){
 const {W,H,theta,G,U,kind}=frame,n=state.depth,P=Y.pieces(n),pieceAt=gapFinder(n);
 const rows=nestRows(n),label=new Int32Array(W*H).fill(-1),out=new ImageData(W,H),px=out.data,alpha=Math.round(255*state.opacity);
 const finders=[];for(let d=0;d<=n;d++)finders.push(gapFinder(d));
 // linked view: deepest piece of f^t(point) at depth n - t
 const tDepth=n-state.t,tRows=state.t>0?nestRows(tDepth,state.point,state.t):null,tLast=tRows?.[tDepth],tPiece=tLast&&tLast.pieceId!==undefined?tLast.pieceId:null;
 let unresolvedPixels=0;
 for(let k=0;k<W*H;k++){
  const o=4*k;
  if(kind[k]===1){px[o]=px[o+1]=px[o+2]=245;px[o+3]=230;label[k]=-2;continue;}
  if(kind[k]===2){paintUnresolved(px,o);label[k]=-3;unresolvedPixels++;continue;}
  const th=theta[k],g=G[k],u=U[k];
  base:{
  if(state.layer==='puzzle'){
   if(!(g<state.G0/2**n))break base;
   const pid=pieceAt(th,u);
   if(pid<0){paintUnresolved(px,o);label[k]=-3;unresolvedPixels++;break base;}
   label[k]=pid;
   const piece=P.pieces[pid],seed=(((P.angles[piece.gaps[0]]*2654435761)>>>0)/4294967296+golden*pid)%1;
   const [r,gg,b]=hueRGB(seed,.55,.5);px[o]=r;px[o+1]=gg;px[o+2]=b;px[o+3]=alpha;
  }else{
   // largest d <= n with G < G0/2^d and the pixel confidently inside P_d(point)
   let nest=-1,doubt=false;
   for(let d=0;d<=n;d++){
    const r=rows[d];if(!r||r.pieceId===undefined||!(g<state.G0/2**d))break;
    const pid=finders[d](th,u);if(pid<0){doubt=true;break;}
    if(pid!==r.pieceId)break;nest=d;
   }
   if(doubt){paintUnresolved(px,o);label[k]=-3;unresolvedPixels++;break base;}
   if(nest<0)break base;label[k]=nest;
   let rgb;
   if(state.layer==='nest')rgb=NEST[Math.min(NEST.length-1,Math.round(nest*(NEST.length-1)/Math.max(1,n)))];
   else{ // annuli: P_nest minus P_{nest+1}; innermost piece white
    if(nest===n)rgb=[255,255,255];
    else{const a=rows[nest+1]?.annulus;rgb=a&&!a.degenerate?(nest%2?[255,170,60]:[60,200,255]):[70,70,80];}
   }
   px[o]=rgb[0];px[o+1]=rgb[1];px[o+2]=rgb[2];px[o+3]=alpha;
  }
  }
  if(tPiece!==null&&g<state.G0/2**tDepth&&finders[tDepth](th,u)===tPiece){const has=px[o+3]>0;px[o]=has?Math.min(255,px[o]*.35+166):255;px[o+1]=has?Math.min(255,px[o+1]*.35+166):255;px[o+2]=has?Math.min(255,px[o+2]*.35+166):255;px[o+3]=has?Math.max(px[o+3],210):150;if(label[k]===-1)label[k]=-4;}
 }
 frame.unresolved=unresolvedPixels;
 // graph edges: label changes between neighbours (rays and the equipotential)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*W+i,l=label[k];if(l<-1)continue;
  const r=i+1<W?label[k+1]:l,d=j+1<H?label[k+W]:l;
  if((r!==l&&r>=-1)||(d!==l&&d>=-1)){const o=4*k;px[o]=10;px[o+1]=10;px[o+2]=14;px[o+3]=235;}}
 const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').putImageData(out,0,0);
 return c;
}

/* ---------- overlay lifecycle ---------- */
function draw(){
 try{
  if(!state.enabled||cfg.clean||!supported()){if(worker||timer)stop();if(armed)disarm();if(rayTimer||rayQueue.length)cancelRays();if(state.enabled&&!supported())report('Available for the quadratic Julia set c = i in the Cartesian view');return;}
  const v={cx:view.cx,cy:view.cy,w:view.w,a:view.a||0},W=Math.max(80,Math.min(560,Math.round(Wd/DPR))),H=Math.max(80,Math.min(1000,Math.round(W*Hd/Wd)));
  const key=JSON.stringify([v,W,H]);
  if(key!==requested){
   requested=key;clearTimeout(timer);worker?.terminate();worker=null;busy=true;report('Computing angles and potentials…');
   timer=setTimeout(()=>{
    timer=null;if(!state.enabled||requested!==key)return;
    const w=new Worker(workerURL);worker=w;
    w.onmessage=({data})=>{if(worker!==w||requested!==key)return;w.terminate();worker=null;busy=false;
     if(data.error){report('Puzzle calculation failed: '+data.error);return;}
     frame={...data,key,camera:v};image=null;imageKey='';report(summary());redraw();};
    w.onerror=()=>{if(worker===w){w.terminate();worker=null;busy=false;report('Puzzle calculation failed');}};
    w.postMessage({id:key,camera:v,W,H,maxIter:2000});
   },120);
  }
  if(frame&&frame.key===key){
   const ik=JSON.stringify([key,state.layer,state.depth,state.t,state.G0,state.opacity,state.point]);
   if(ik!==imageKey){image=build();imageKey=ik;report(summary());}
   ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0,Wd,Hd);ctx.restore();
  }
  drawRays();
 }catch(e){console.warn('Yoccoz puzzle:',e);report('Puzzle layer error: '+e.message);}
}
function drawRays(){
 const n=state.depth,limit=state.G0/2**n,want=new Set(Y.BASE);
 const rows=nestRows(n),last=rows[n];
 if(last&&last.boundary)for(const K of last.boundary)K.forEach(k=>want.add(k));
 ctx.save();ctx.lineWidth=1.6*DPR;ctx.lineJoin='round';
 const ends=[];
 for(const k of want){
  const ray=rays.get(k);if(!ray){wantRay(k);continue;}
  const seg=ray.points.filter(p=>p.g<=limit);if(seg.length<2)continue;
  const base=Y.BASE.includes(k);ctx.strokeStyle=base?'#ffd166':'#64e6ff';ctx.setLineDash(ray.complete?[]:[4*DPR,4*DPR]);ctx.beginPath();
  seg.forEach((p,i)=>{const [x,y]=toScreen(p.re,p.im);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
  if(ray.complete&&seg.at(-1).g<=LANDING_G)ends.push(seg.at(-1));
 }
 ctx.setLineDash([]);ctx.fillStyle='#ffffff';ctx.strokeStyle='#000';for(const e of ends){const [x,y]=toScreen(e.re,e.im);ctx.beginPath();ctx.arc(x,y,3.2*DPR,0,2*Math.PI);ctx.fill();ctx.stroke();}
 const z=state.point.z,[sx,sy]=toScreen(z.re,z.im);ctx.strokeStyle='#ff4d6d';ctx.lineWidth=2*DPR;ctx.beginPath();ctx.moveTo(sx-7*DPR,sy);ctx.lineTo(sx+7*DPR,sy);ctx.moveTo(sx,sy-7*DPR);ctx.lineTo(sx,sy+7*DPR);ctx.stroke();
 ctx.restore();
}
function summary(){
 const rows=nestRows(state.depth),good=rows.filter(r=>r.annulus&&!r.annulus.degenerate).length;
 return 'Depth '+state.depth+' · '+Y.pieces(state.depth).pieces.length+' pieces · '+good+' non-degenerate annuli around the selected point'+(frame&&frame.unresolved!==undefined?' · '+frame.unresolved+' unresolved pixels':'');
}

/* ---------- panel ---------- */
function el(tag,attrs={},...kids){const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='style')e.style.cssText=v;else if(k in e)e[k]=v;else e.setAttribute(k,v);}e.append(...kids);return e;}
function syncPanel(){
 const box=document.getElementById('yoccoz-puzzle');if(!box)return;
 const q=s=>box.querySelector(s);
 q('#yoccozOn').checked=state.enabled;q('#yoccozLayer').value=state.layer;q('#yoccozDepth').value=state.depth;q('#yoccozDepthOut').textContent=state.depth;
 const t=q('#yoccozTime');t.max=state.depth;t.value=Math.min(state.t,state.depth);q('#yoccozTimeOut').textContent=state.t;t.disabled=false;
 q('#yoccozG0').value=state.G0;q('#yoccozOpacity').value=state.opacity;
 const pt=state.point;
 q('#yoccozPoint').textContent=pt.label+' · '+fmt(pt.z)+(pt.exact?' · address 1/12, G = 0 (Exact)':pt.samples?' · 8 samples must agree at each depth (Numerical)':' · θ = '+pt.theta.toFixed(9)+' ± '+pt.u.toExponential(0)+', G = '+pt.G.toExponential(3)+' (Numerical)');
 q('#yoccozPick').textContent=armed?'Tap the map…':'Tap the map';
 const rows=nestRows(state.depth),tb=q('#yoccozNest');tb.replaceChildren(el('tr',{},el('th',{},'n'),el('th',{},'Boundary classes'),el('th',{},'n−1 → n')));
 for(const r of rows){
  const b=r.outside?'outside G₀/2ⁿ':r.unresolved?'unresolved':r.onGraph?'on the graph':r.boundary.map(K=>Y.label(K[0])).join(', ');
  const a=r.unresolved||r.onGraph||r.outside||!r.annulus?'—':r.annulus.degenerate?'touches':'annulus ✓';
  const cell='width:auto;white-space:normal;padding:5px 6px';
  tb.append(el('tr',{style:r.annulus&&!r.annulus.degenerate?'color:#9fe6a0':''},el('td',{style:cell+';width:28px'},String(r.depth)),el('td',{style:cell},b),el('td',{style:cell+';white-space:nowrap'},a)));
 }
 q('#yoccozNestLabel').textContent=state.point.exact?'Exact: rational combinatorics.':'Numerical address: a depth counts only when G < G₀/2ⁿ and the angle interval θ ± u lies inside one piece. Boundaries and degeneracy are then exact.';
 report(state.enabled?(frame?summary():state.status):'Off');
}
const fmt=z=>z.re.toFixed(6)+(z.im<0?' − ':' + ')+Math.abs(z.im).toFixed(6)+'i';
function set(patch){Object.assign(state,patch);if(state.t>state.depth)state.t=state.depth;image=null;imageKey='';syncPanel();if(state.enabled&&frame)report(summary());redraw();}
function toggle(on){state.enabled=!!on;if(!on){stop();frame=null;disarm();cancelRays();}requested='';syncPanel();redraw();}
function mount(parent){
 if(typeof cfg==='undefined'||cfg.fractal!=='julia')return;
 const ok=supported();
 const box=el('details',{id:'yoccoz-puzzle',open:state.enabled},el('summary',{},'Yoccoz puzzle · c = i'));
 if(!ok){
  box.append(el('p',{className:'note'},'Phase 1 runs on the quadratic Julia set c = i in the Cartesian view.'),
   el('button',{type:'button',className:'opt',id:'yoccozOpen',onclick:()=>{try{sessionStorage.setItem('yoccoz-open','1');}catch{}location.hash='#f=julia&jp=2&c=0,1&x=0&y=0&w=3.6';location.reload();}},'Open Julia c = i with the puzzle'));
  parent.append(box);return;
 }
 const row=(label,...k)=>el('label',{style:'display:grid;grid-template-columns:112px 1fr auto;gap:8px;align-items:center;font-size:13px;margin:6px 0'},label,...k);
 const on=el('input',{type:'checkbox',id:'yoccozOn',onchange:e=>toggle(e.target.checked)});
 const layer=el('select',{id:'yoccozLayer','aria-label':'Puzzle layer',style:'padding:7px;background:#18232d;color:white;border-radius:8px',onchange:e=>set({layer:e.target.value})},...LAYERS.map(([v,t])=>el('option',{value:v},t)));
 const depth=el('input',{type:'range',id:'yoccozDepth',min:0,max:Y.MAX_DEPTH,step:1,'aria-label':'Puzzle depth n',oninput:e=>set({depth:Number(e.target.value)})});
 const time=el('input',{type:'range',id:'yoccozTime',min:0,max:0,step:1,'aria-label':'Orbit time t',oninput:e=>set({t:Number(e.target.value)})});
 const g0=el('input',{type:'number',id:'yoccozG0',min:.05,max:2,step:.05,'aria-label':'Initial potential G0',style:'width:80px',onchange:e=>{const v=Number(e.target.value);if(v>0&&v<=2)set({G0:v});else{toast('G₀ must be in (0, 2]');syncPanel();}}});
 const opacity=el('input',{type:'range',id:'yoccozOpacity',min:.15,max:1,step:.05,'aria-label':'Puzzle opacity',oninput:e=>set({opacity:Number(e.target.value)})});
 const nestTable=el('table',{id:'yoccozNest',style:'margin-top:6px;font-size:12px'});
 box.append(
  el('label',{style:'display:block;padding:6px 2px'},on,' Show puzzle'),
  row('Layer',layer,el('span')),
  row('Depth n',depth,el('output',{id:'yoccozDepthOut'})),
  row('Orbit time t',time,el('output',{id:'yoccozTimeOut'})),
  row('G₀',g0,el('span')),
  row('Opacity',opacity,el('span')),
  el('div',{style:'display:flex;gap:6px;flex-wrap:wrap;margin:6px 0'},
   el('button',{type:'button',className:'opt',id:'yoccozCritical',style:'width:auto',onclick:()=>{state.point=criticalPoint();set({});}},'Critical point 0'),
   el('button',{type:'button',className:'opt',id:'yoccozPick',style:'width:auto',onclick:()=>arm()},'Tap the map')),
  el('small',{id:'yoccozPoint',style:'display:block;font:12px ui-monospace,monospace;overflow-wrap:anywhere'}),
  el('small',{id:'yoccozStatus',style:'display:block;margin-top:6px'}),
  el('div',{className:'lbl'},'Nest of the selected point'),nestTable,el('p',{className:'note'},'n−1 → n: “annulus ✓” = the two pieces share no landing point (non-degenerate annulus); “touches” = degenerate.'),
  el('p',{className:'note',id:'yoccozNestLabel'}),
  el('p',{className:'note'},'Depth n and orbit time t are separate axes. t > 0 highlights f^t of the deepest nest piece: P_{n−t}(f^t z). Graph: yellow rays 1/7, 2/7, 4/7 at α; cyan rays bound the selected piece. White: Julia set (distance estimate below half a pixel). Magenta: unresolved pixels, never measured. Dark lines: piece edges and the equipotential G₀/2ⁿ.')
 );
 parent.append(box);syncPanel();
}
// deep link and the "Open Julia c = i" button turn the layer on after the reload
try{if(new URLSearchParams(location.search).get('yoccoz')==='1'||sessionStorage.getItem('yoccoz-open')==='1'){sessionStorage.removeItem('yoccoz-open');state.enabled=true;}}catch{}
window.YoccozPuzzle={draw,mount,toggle,set,supported,pickWorld,arm,state:()=>({...state,ready:!!frame&&frame.key===requested,busy,armed,rays:rays.size,rayQueue:rayQueue.length,unresolved:frame?.unresolved??null}),nestRows};
})();

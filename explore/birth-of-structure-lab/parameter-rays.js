/* Parameter-plane ray probes using the native inverse Böttcher solver. */
(function(root){
'use strict';
function parse(raw){
 const value=String(raw).trim(),m=/^(\d+)\s*\/\s*(\d+)$/.exec(value);
 if(!m)throw Error('Enter a fraction, e.g. 1/7.');
 let a=Number(m[1]),b=Number(m[2]);
 if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||b<1||b>1000000||a>b)throw Error('Use 0 ≤ numerator ≤ denominator ≤ 1,000,000.');
 a%=b;const gcd=(x,y)=>y?gcd(y,x%y):x,d=gcd(a,b);
 return {label:(a/d)+'/'+(b/d),theta:2*Math.PI*a/b};
}
function reference(label){
 const rotation={'0/1':0,'1/3':.5,'2/3':.5,'1/7':1/3,'2/7':1/3,'5/7':2/3,'6/7':2/3}[label];
 if(rotation!==undefined){const a=2*Math.PI*rotation;return {re:.5*Math.cos(a)-.25*Math.cos(2*a),im:.5*Math.sin(a)-.25*Math.sin(2*a)};}
 if(label==='1/2')return {re:-2,im:0};
 if(label==='3/7'||label==='4/7')return {re:-1.75,im:0};
 return null;
}
function refine(angle,end){
 const [a,b]=angle.label.split('/').map(Number);if(b%2===0||b===1)return null;
 let p=1,r=2%b;while(r!==1&&p<64){r=2*r%b;p++;}if(r!==1)return null;
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],scale=(a,s)=>[a[0]*s,a[1]*s],abs=a=>Math.hypot(...a),div=(a,b)=>scale(mul(a,[b[0],-b[1]]),1/(b[0]*b[0]+b[1]*b[1]));
 const origin=[end.re,end.im],orbit=[[0,0]];for(let i=0;i<64;i++){const z=orbit.at(-1);if(abs(z)>2.5)break;orbit.push(add(mul(z,z),origin));}
 function jet(z,c,q){let A=[1,0],B=[0,0],C=[0,0],D=[0,0],w=z;
 for(let i=0;i<q;i++){C=scale(add(mul(A,A),mul(w,C)),2);D=scale(add(mul(B,A),mul(w,D)),2);A=scale(mul(w,A),2);B=add(scale(mul(w,B),2),[1,0]);w=add(mul(w,w),c);}return {w,A,B,C,D};}
 let best=null;
 for(let q=1;q<=p;q++){if(p%q)continue;const m=p/q;
 for(let k=0;k<m;k++){if(m>1&&(!k||gcd(k,m)!==1))continue;
 const target=[Math.cos(2*Math.PI*k/m),Math.sin(2*Math.PI*k/m)];
 const starts=orbit.map(z=>({z,j:jet(z,origin,q)})).filter(t=>Number.isFinite(abs(t.j.w))).sort((a,b)=>abs(sub(a.j.w,a.z))-abs(sub(b.j.w,b.z))).slice(0,5);
 for(const start of starts){let z=start.z,c=origin;
 for(let i=0;i<60;i++){const j=jet(z,c,q),F=sub(j.w,z),H=sub(j.A,target),err=Math.max(abs(F),abs(H));if(err<1e-12){const dist=abs(sub(c,origin));if(dist<.02&&(!best||dist<best.distance))best={re:c[0],im:c[1],distance:dist,residual:err,period:q,multiplierOrder:m};break;}
 const A=sub(j.A,[1,0]),det=sub(mul(A,j.D),mul(j.B,j.C));if(abs(det)<1e-22)break;
 const dz=div(sub(mul(F,j.D),mul(j.B,H)),det),dc=div(sub(mul(A,H),mul(F,j.C)),det);
 const step=Math.max(abs(dz),abs(dc));if(!Number.isFinite(step))break;const t=Math.min(1,.05/step);z=sub(z,scale(dz,t));c=sub(c,scale(dc,t));if(abs(sub(c,origin))>.15)break;
 }
 }}}return best;
 function gcd(a,b){return b?gcd(b,a%b):a;}
}
function trace(raw,inverse,measure){
 const angle=parse(raw),state={},points=[];
 let g=3,step=.18,reason='potential limit',attempts=0;
 while(attempts++<400){
  const trial={...state},p=inverse(g,angle.theta,trial),actual=measure&&p.every(Number.isFinite)?measure(...p)?.[2]:g;
  if(!p.every(Number.isFinite)||!Number.isFinite(actual)||Math.abs(actual/g-1)>.01){
   if(!points.length||step<.015){reason='numerical precision limit';break;}
   step/=2;g=points.at(-1).g*Math.exp(-step);continue;
  }
  Object.assign(state,trial);points.push({re:p[0],im:p[1],g,actual});
  if(g<=1e-18)break;
  g=Math.max(1e-18,g*Math.exp(-step));step=Math.min(.18,step*1.15);
 }
 const end=points.at(-1),known=reference(angle.label),candidate=!known&&end?refine(angle,end):null;
 const tail=points.length>10?Math.hypot(end.re-points.at(-11).re,end.im-points.at(-11).im):null;
 return {...angle,points,end,complete:!!end&&end.g<=1e-5,reason,tail,landing:known||candidate,known:!!known,candidate};
}
// Lightweight collection: no landing refinement, just validated exterior samples.
const COLLECTION_COUNT=64,COLLECTION_MIN_G=1e-7,MIN_RAY_COUNT=4,MAX_RAY_COUNT=2048;
function normalizeCount(count){const n=Number(count);return Number.isFinite(n)&&n>0?Math.min(MAX_RAY_COUNT,Math.max(MIN_RAY_COUNT,Math.round(n))):COLLECTION_COUNT;}
function traceCollection(inverse,measure,count=COLLECTION_COUNT,{symmetric=true,minG=COLLECTION_MIN_G}={}){
 count=normalizeCount(count);
 const rays=[];
 for(let k=0;k<(symmetric?Math.floor(count/2)+1:count);k++){
  const theta=2*Math.PI*k/count,state={},points=[];
  for(let g=Math.max(4,minG*2);;g=Math.max(minG,g*Math.exp(-.08))){
   const z=inverse(g,theta,state),actual=z.every(Number.isFinite)?measure(...z)?.[2]:NaN;
   if(!Number.isFinite(actual)||Math.abs(actual/g-1)>.01)break;
   points.push({re:z[0],im:z[1],g,actual});
   if(g===minG)break;
  }
  rays[k]={theta,points};
  // The real quadratic parameter plane is invariant under conjugation.
  if(symmetric&&k>0&&2*k<count)rays[count-k]={theta:2*Math.PI-theta,points:points.map(p=>({...p,im:-p.im}))};
 }
 return rays;
}
const collections=new Map();
function collectionFor(count=COLLECTION_COUNT){
 count=normalizeCount(count);
 let rays=collections.get(count);
 if(rays){collections.delete(count);collections.set(count,rays);return rays;}
 // Keep only two recent grids; arbitrary slider values must not accumulate indefinitely.
 if(collections.size>=2)collections.delete(collections.keys().next().value);
 rays=traceCollection(parameterInverse,parameterRaySlope,count);collections.set(count,rays);return rays;
}
// The inverse is single-valued above the critical equipotential. For disconnected
// Julia sets, stop there rather than fabricating continuations through ray collisions.
function traceJuliaCollection(inverse,potential,cr,ci,d,count=COLLECTION_COUNT){
 const critical=potential(0,0,cr,ci,d);
 if(!Number.isFinite(critical))return [];
 const minG=Math.max(COLLECTION_MIN_G,critical*(1+1e-5)+1e-10);
 return traceCollection((g,a,state)=>inverse(g,a,cr,ci,d,critical,state),
  (x,y)=>[0,0,potential(x,y,cr,ci,d)],count,{symmetric:ci===0,minG});
}
const juliaCollections=new Map();
function juliaCollectionFor(cr,ci,d,count=COLLECTION_COUNT){
 count=normalizeCount(count);
 const key=[cr,ci,d,count].join(',');
 if(juliaCollections.has(key)){const rays=juliaCollections.get(key);juliaCollections.delete(key);juliaCollections.set(key,rays);return rays;}
 if(juliaCollections.size>=2)juliaCollections.delete(juliaCollections.keys().next().value);
 const rays=traceJuliaCollection(bottcherInverse,bottcherPotential,cr,ci,d,count);
 juliaCollections.set(key,rays);return rays;
}
function supportsConfig(cfg){
 const resolver=typeof module==='object'&&module.exports?require('./capabilities.js'):root.CapabilityResolver;
 return resolver.externalRaysCapability(cfg).status==='available';
}
function paintCollection(canvas,L,count=COLLECTION_COUNT,color='#246ca0'){
 if(L.ring||L.kind!==0&&L.kind!==1)return;
 const rays=L.kind===0&&L.pw===2?collectionFor(count):L.kind===1&&L.juliaRays?juliaCollectionFor(L.kr,L.ki,L.pw,count):[];
 const ctx=canvas.getContext('2d'),c=Math.cos(L.a||0),s=Math.sin(L.a||0);
 ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.15;ctx.lineJoin='round';ctx.beginPath();
 for(const {points} of rays){
  for(let i=0;i<points.length;i++){
   const dx=points[i].re-L.cx,dy=points[i].im-L.cy;
   const x=L.W/2+(dx*c+dy*s)/L.sx,y=L.H/2+(dx*s-dy*c)/L.sx;
   if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
  }
 }
 ctx.stroke();ctx.restore();
}
let result,cacheKey;
const active=new Map();let selected=null;
function results(){const url=getResult();return [...(url&&!active.has(url.label)?[url]:[]),...active.values()];}
function send(raw){const angle=parse(raw);const r=trace(angle.label,parameterInverse,parameterRaySlope);active.set(r.label,r);selected=r.label;return r;}
function getResult(){
 const raw=new URLSearchParams(location.search).get('ray');if(raw===null)return null;
 if(cacheKey!==raw){cacheKey=raw;try{result=trace(raw,parameterInverse,parameterRaySlope);}catch{result=null;}}
 return result;
}
function closestSegment(x,y,ax,ay,bx,by){
 const dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy;
 const t=den?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/den)):0;
 const qx=ax+t*dx,qy=ay+t*dy;
 return {x:qx,y:qy,t,distance:Math.hypot(x-qx,y-qy)};
}
function pick(x,y,cfg,spots,tolerance=10){
 if(!supportsConfig(cfg)||cfg.polar||cfg.bottcher||cfg.mode==='compare')return null;
 const parameter=cfg.fractal==='mandelbrot';
 const rays=[...(parameter?results():[]),...(cfg.rayOverlay&&cfg.stopMode==='outward'?(parameter?collectionFor(cfg.rayCount):juliaCollectionFor(cfg.seed.re,cfg.seed.im,cfg.juliaPower,cfg.rayCount)):[])];
 let hit=null,d=tolerance;
 for(const r of rays){
  const pts=r.points||[];
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],p=spots(a.re,a.im)[0],q=spots(b.re,b.im)[0];
   if(![p.x,p.y,q.x,q.y].every(Number.isFinite))continue;
   const n=closestSegment(x,y,p.x,p.y,q.x,q.y);
   if(n.distance>=d)continue;
   d=n.distance;hit={re:a.re+(b.re-a.re)*n.t,im:a.im+(b.im-a.im)*n.t,label:'External ray · θ = '+(r.label||((r.theta/(2*Math.PI))%1).toFixed(6))+' turns'};
  }
 }
 return hit;
}
function pickFirst(...candidates){for(const candidate of candidates){const value=candidate();if(value)return value;}return null;}
function draw(ctx,cfg,spots){
 if(cfg.fractal!=='mandelbrot'||cfg.polar||cfg.bottcher||cfg.mode==='compare')return;
 for(const result of results()){if(!result?.end)continue;
 const pts=result.points.map(p=>spots(p.re,p.im)[0]),end=pts.at(-1);
 ctx.save();ctx.strokeStyle='#ffd166';ctx.lineWidth=result.label===selected?2.8:2.0;ctx.beginPath();
 pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
 ctx.fillStyle='#ffd166';ctx.strokeStyle='#12202e';ctx.beginPath();ctx.arc(end.x,end.y,5,0,2*Math.PI);ctx.fill();ctx.stroke();
 ctx.font='bold 13px system-ui';ctx.fillText(result.label,end.x+8,end.y-8);
 if(result.landing){const p=spots(result.landing.re,result.landing.im)[0];ctx.strokeStyle='#64e6ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x-6,p.y);ctx.lineTo(p.x,p.y-6);ctx.lineTo(p.x+6,p.y);ctx.lineTo(p.x,p.y+6);ctx.closePath();ctx.stroke();}
 ctx.restore();
 }
}
function mount(container,{redraw,focus,julia,cartesian}){
 const detail=document.createElement('details');detail.id='native-external-rays';
 const summary=document.createElement('summary');summary.textContent='External Rays';detail.append(summary);
 const form=document.createElement('form');form.style.cssText='display:flex;gap:5px;flex-wrap:wrap;margin:8px 0';
 const input=document.createElement('input');input.id='native-ray-angle';input.setAttribute('aria-label','External angle');input.placeholder='1/33';input.value=selected||'1/3';input.style.cssText='min-width:0;flex:1;width:90px';
 const submit=document.createElement('button');submit.type='submit';submit.textContent='Send ray';form.append(input,submit);detail.append(form);
 const status=document.createElement('output');status.id='native-ray-result';status.style.cssText='display:block;font:12px monospace;overflow-wrap:anywhere;margin:6px 0';status.setAttribute('aria-live','polite');detail.append(status);
 const list=document.createElement('div');list.style.cssText='display:grid;gap:5px';detail.append(list);
 const row=document.createElement('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:5px;margin-top:7px';detail.append(row);
 function button(label,fn,host=row){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;host.append(b);return b;}
 const zoom=button('Zoom to landing',()=>{const r=active.get(selected);if(r?.end)focus(r.landing||r.end);});
 const open=button('Show Julia preview',()=>{const r=active.get(selected);if(r?.end)julia(r.landing||r.end);});
 button('Clear rays',()=>{active.clear();selected=null;refresh();redraw();});
 function refresh(){list.replaceChildren();for(const [key,r] of active){const item=document.createElement('div');item.style.cssText='display:flex;gap:5px';const b=button(key,()=>{selected=key;input.value=key;refresh();},item);b.style.flex='1';b.setAttribute('aria-pressed',String(key===selected));const remove=button('×',()=>{active.delete(key);if(selected===key)selected=Array.from(active.keys()).at(-1)||null;refresh();redraw();},item);remove.setAttribute('aria-label','Remove ray '+key);list.append(item);}
 const r=active.get(selected);zoom.disabled=open.disabled=!r?.end;zoom.textContent=r?.landing?'Zoom to landing':'Zoom to endpoint';
 if(!r?.end){status.textContent=r?'No numerical endpoint available.':'Enter an external angle in turns.';return;}
 const p=r.landing||r.end;status.textContent=(r.known?'Known landing':r.candidate?'Numerical landing candidate':'Exterior endpoint')+' · '+p.re.toFixed(9)+(p.im<0?' − ':' + ')+Math.abs(p.im).toFixed(9)+'i · G='+r.end.actual.toExponential(2)+(r.candidate?' · period '+r.candidate.period+' · residual '+r.candidate.residual.toExponential(2):'');
 }
 form.onsubmit=e=>{e.preventDefault();try{parse(input.value);if(active.size>=12&&!active.has(parse(input.value).label))throw Error('Clear or remove a ray before adding more (maximum 12).');cartesian();const r=send(input.value);input.value=r.label;refresh();redraw();}catch(e){status.textContent=e.message;}};
 refresh();container.append(detail);
}

const api={send,parse,reference,trace,refine,draw,getResult,mount,results,traceCollection,traceJuliaCollection,juliaCollectionFor,supportsConfig,paintCollection,closestSegment,pick,pickFirst,normalizeCount,MIN_RAY_COUNT,MAX_RAY_COUNT,COLLECTION_COUNT,COLLECTION_MIN_G};
if(typeof module==='object'&&module.exports)module.exports=api;else root.ParameterRays=api;
})(globalThis);

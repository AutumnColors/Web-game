'use strict';
// A separate, outward-only probe. No finite nonescape is called membership.
const MANDEL_INTERIOR=[['black','Classic black'],['period','Orbit period'],['radius','Multiplier radius'],['angle','Multiplier angle'],['convergence','Convergence detection time'],['distance','Interior distance estimate'],['none','None']];
const MANDEL_EXTERIOR=[['escape','Smooth escape'],['integer','Escape time'],['potential','Escape potential'],['angle','External angle'],['distance','Exterior distance estimate'],['none','None']];
const MANDEL_COMMON=[['none','None'],['ridges','Sensitivity ridges'],['sensitivity','Full-field orbit sensitivity'],['return','Minimum return distance'],['returnTime','Closest return iteration'],['lyapunov','Finite-time Lyapunov exponent']];
const mandelLayerMode=m=>['mandelLayers','mandelPeriod','mandelMultiplier'].includes(m);
function mandelMeasurement(c){
 if(c.mode==='mandelPeriod'||c.mode==='mandelMultiplier')return {mandelInterior:c.mode==='mandelPeriod'?'period':'radius',mandelExterior:'none',mandelCommon:'none'};
 return mandelSelections(c);
}
function mandelSelections(c){
 const valid=(list,v,f)=>list.some(x=>x[0]===v)?v:f;
 return {mandelInterior:valid(MANDEL_INTERIOR,c.mandelInterior,'black'),mandelExterior:valid(MANDEL_EXTERIOR,c.mandelExterior,'escape'),mandelCommon:valid(MANDEL_COMMON,c.mandelCommon,'none')};
}
// Worker-safe; outputs status (1 escaped, 2 numerically attracting, 0 unresolved),
// interior and exterior values, and an optional common value.
// One shared primitive-cycle solution for period, multiplier and other cycle fields.
// Closed forms cover periods 1 and 2; longer returns are polished by Newton.
// This is numerical classification, not a certified membership algorithm.
function mandelProbe(cr,ci,maxIt,inside,outside,common,details=false){
 // All helpers are local: mandelProbe is serialized into the rendering worker.
 const tolerance=1e-11, margin=1e-8;
 const sqrt=(a,b)=>{const r=Math.hypot(a,b);if(r===0)return [0,0];return a>=0?[Math.sqrt((r+a)/2),b===0?0:b/(2*Math.sqrt((r+a)/2))]:[Math.abs(b)/(2*Math.sqrt((r-a)/2)),(b<0?-1:1)*Math.sqrt((r-a)/2)];};
 function evaluate(u,v,period){
  let mr=1,mi=0,ar=0,ai=0;
  for(let k=0;k<period;k++){
   if(!Number.isFinite(u+v)||Math.hypot(u,v)>8)return null;
   const a=2*(u*mr-v*mi),b=2*(u*mi+v*mr),d=2*(u*ar-v*ai)+1,e=2*(u*ai+v*ar);
   const t=u*u-v*v+cr;v=2*u*v+ci;u=t;mr=a;mi=b;ar=d;ai=e;
  }
  return {u,v,mr,mi,ar,ai};
 }
 function closedCycle(){
  const [sr,si]=sqrt(1-4*cr,-4*ci),a=1+sr,den=a*a+si*si;
  // Rationalized 1-sqrt(1-4c) avoids cancellation close to c=0.
  const mr=4*(cr*a+ci*si)/den,mi=4*(ci*a-cr*si)/den;
  // Analytic multipliers are exact formulas, subject only to rounding.
  if(Math.hypot(mr,mi)<1-margin)return {x:mr/2,y:mi/2,period:1,mr,mi};
  const lr=4*(cr+1),li=4*ci;
  if(Math.hypot(lr,li)<1-margin){const [a,b]=sqrt(-3-4*cr,-4*ci);return {x:(a-1)/2,y:b/2,period:2,mr:lr,mi:li};}
  return null;
 }
 function polish(x,y,period,steps=10){
  for(let i=0;i<=steps;i++){
   const q=evaluate(x,y,period);if(!q)return null;
   const er=q.u-x,ei=q.v-y, a=q.mr-1,b=q.mi,den=a*a+b*b;
   if(!Number.isFinite(den)||den<1e-24)return null;
   const dr=(er*a+ei*b)/den,di=(ei*a-er*b)/den;
   const step=Math.hypot(dr,di);
   if(Math.hypot(er,ei)<=tolerance&&step<1e-10)return {x,y,period,...q};
   if(i===steps||!Number.isFinite(step)||step>2)return null;
   x-=dr;y-=di;
  }
  return null;
 }
 const analytic=closedCycle();
 function primitive(x,y,period){
  let q=polish(x,y,period);
  if(!q)return null;
  // A return at p can be a repeated shorter cycle. Check every divisor,
  // then polish the shorter return and use its own multiplier, not a power.
  let u=q.x,v=q.y;
  for(let k=1;k<period;k++){
   const t=u*u-v*v+cr;v=2*u*v+ci;u=t;
   if(period%k===0&&Math.hypot(u-q.x,v-q.y)<1e-8){
    if(k<=2)return analytic&&analytic.period===k?analytic:null;
    const smaller=polish(q.x,q.y,k);if(!smaller)return null;
    q=smaller;break;
   }
  }
  if(q.period<=2)return analytic&&analytic.period===q.period?analytic:null;
  // Near a multiplier of +1 the Newton equation itself is ill-conditioned.
  // Keep those ambiguous floating-point cases unresolved.
  if(Math.hypot(q.mr,q.mi)>=1-margin||Math.hypot(1-q.mr,q.mi)<1e-6)return null;
  return q;
 }
 function interior(cycle,n){
  const {x,y,period:period,mr,mi}=cycle,mag=Math.hypot(mr,mi);
  if(inside==='period')return period;
  if(inside==='radius')return mag;
  if(inside==='angle')return mag>1e-14?(Math.atan2(mi,mr)/(2*Math.PI)+1)%1:NaN;
  if(inside==='convergence')return n;
  if(inside==='distance'){
   // dz/dc = partial_c f^p / (1-lambda); differentiate the multiplier product.
   const q=evaluate(x,y,period);if(!q)return NaN;
   const a=1-mr,b=-mi,den=a*a+b*b;let dr=(q.ar*a+q.ai*b)/den,di=(q.ai*a-q.ar*b)/den,lr=1,li=0,tr=0,ti=0,u=x,v=y;
   for(let k=0;k<period;k++){const rr=2*(tr*u-ti*v+lr*dr-li*di),ri=2*(tr*v+ti*u+lr*di+li*dr),nr=2*(lr*u-li*v),ni=2*(lr*v+li*u),er=2*(u*dr-v*di)+1,ei=2*(u*di+v*dr);const t=u*u-v*v+cr;v=2*u*v+ci;u=t;lr=nr;li=ni;tr=rr;ti=ri;dr=er;di=ei;}
   const d=Math.hypot(tr,ti);return d>0?Math.log((1-mag*mag)/d):NaN;
  }
  return NaN;
 }
 let x=0,y=0,dx=0,dy=0,qx=0,qy=0,p=0,block=1,min=Infinity,at=0,lyap=0,lnArg=Math.atan2(ci,cr),weight=1,nextTrial=0;
 let status=0,iv=NaN,ev=NaN,n=0,stopSensitivity=NaN,found=null;
 // Optional record for a single selected parameter, not per-pixel allocations.
 function result(cv,steps){
  const out=[status,iv,ev,cv,steps];
  if(details){
   let cycle=null;
   if(status===2&&found){
    let u=found.x,v=found.y;const points=[];
    for(let k=0;k<found.period;k++){points.push(u,v);const t=u*u-v*v+cr;v=2*u*v+ci;u=t;}
    cycle={period:found.period,multiplier:{re:found.mr,im:found.mi},radius:Math.hypot(found.mr,found.mi),points};
   }
   out.push(cycle);
  }
  return out;
 }
 // Convergence time still measures convergence of the actual critical orbit.
 // All other interior fields can classify the analytic bulbs immediately.
 if(analytic&&inside!=='convergence'){
  status=2;iv=interior(analytic,0);if(details)found=analytic;
  if(common==='none')return result(NaN,0);
 }
 for(n=1;n<=maxIt;n++){
  const a=2*(x*dx-y*dy)+1,b=2*(x*dy+y*dx);
  const xx=x*x-y*y+cr,yy=2*x*y+ci;
  if(outside==='angle'&&n>1){const qr=x*x-y*y,qi=2*x*y,den=qr*qr+qi*qi;if(den>0)lnArg+=weight*Math.atan2((ci*qr-cr*qi)/den,1+(cr*qr+ci*qi)/den);}
  x=xx;y=yy;dx=a;dy=b;weight*=.5;
  const r=Math.hypot(x,y);
  if(r<min){min=r;at=n;}
  if(common==='lyapunov')lyap+=Math.log(Math.max(2*r,1e-300));
  if(r>2){
   status=1;stopSensitivity=Math.log1p(Math.hypot(dx,dy));
   // A few safe extra iterates sharpen the exterior potential and angle.
   let j=n;
   for(let k=0;k<5&&Math.hypot(x,y)<1e12;k++){
    const qr=x*x-y*y,qi=2*x*y,den=qr*qr+qi*qi;
    if(outside==='angle')lnArg+=weight*Math.atan2((ci*qr-cr*qi)/den,1+(cr*qr+ci*qi)/den);
    const a=2*(x*dx-y*dy)+1,b=2*(x*dy+y*dx);x=qr+cr;y=qi+ci;dx=a;dy=b;weight*=.5;j++;
   }
   const logR=Math.log(Math.hypot(x,y));
   ev=outside==='integer'?n:outside==='escape'?j+1-Math.log2(logR):outside==='potential'?Math.log(logR)-j*Math.LN2:outside==='angle'?((lnArg/(2*Math.PI)%1)+1)%1:outside==='distance'?Math.log(Math.hypot(x,y)*logR/Math.hypot(dx,dy)):NaN;
   break;
  }
  p++;
  if(status!==2){
   const gap=Math.hypot(x-qx,y-qy);
   // Brent-style returns provide candidates, not the final classification.
   // Permit loose returns to seed Newton before asymptotic convergence;
   // throttle expensive guesses, and retain strict returns for long periods.
   const strict=gap<tolerance;
   if((strict&&p<=maxIt-n)||(inside!=='convergence'&&p>2&&p<=512&&gap<.05&&n>=nextTrial)){
    nextTrial=n+Math.max(8,Math.min(64,p));
    const cycle=primitive(x,y,p);
    if(cycle){
     status=2;iv=interior(cycle,n+p);if(details)found=cycle;
     if(common==='none')break;
    }
   }
  }
  if(p===block){qx=x;qy=y;block*=2;p=0;}
 }
 const cv=common==='return'?Math.log(Math.max(min,1e-300)):common==='returnTime'?at:common==='lyapunov'?lyap/Math.min(n,maxIt):(common==='sensitivity'||common==='ridges')?(status===1?stopSensitivity:Math.log1p(Math.hypot(dx,dy))):NaN;
 return result(cv,Math.min(n,maxIt));
}
function mountMandelLayers(root,c,change){
 const panel=document.createElement('div');panel.style.cssText='display:grid;gap:10px';root.append(panel);
 const note=document.createElement('small');note.textContent='Compose independent exterior and attracting-interior fields. Neutral gray = unresolved at the iteration limit; purple = measurement unavailable. Common measurement overlays both.';panel.append(note);
 for(const [key,title,options] of [['mandelExterior','Exterior',MANDEL_EXTERIOR],['mandelInterior','Interior',MANDEL_INTERIOR],['mandelCommon','Common overlay',MANDEL_COMMON]]){
  const label=document.createElement('label');label.style.cssText='display:grid;gap:5px';label.textContent=title;
  const input=document.createElement('select');input.setAttribute('aria-label',title+' measurement');input.style.cssText='width:100%;padding:8px;background:#18232d;color:white;border-radius:8px';
  for(const [v,t] of options){const o=document.createElement('option');o.value=v;o.textContent=t;input.append(o);}
  input.value=mandelSelections(c)[key];input.onchange=()=>change(key,input.value);label.append(input);panel.append(label);
 }
}
if(typeof module!=='undefined')module.exports={mandelProbe,mandelSelections,mandelMeasurement,mandelLayerMode};
function paintMandelLayers(L,mode='mandelLayers'){
 if(!L.M)return null;
 const {W,H,M}=L,N=W*H,s=L.mandel,P=globalThis.birthLayerPalette?.(mode)||PALETTES[cfg.palette],img=new ImageData(W,H),o=new Uint32Array(img.data.buffer);
 const range=(col,status)=>rangeOf(N,i=>(status===null||M[4*i]===status)?M[4*i+col]:NaN,.01,.99);
 const ir=range(1,2),er=range(2,1),co=range(3,null);
 const unit=(v,r)=>Math.max(0,Math.min(1,(v-r[0])/(r[1]-r[0])));
 const color=(v,mode,r,inside)=>{
  if(mode==='none'||mode==='black')return BLACK;
  if(!Number.isFinite(v))return 0xff48364e;
  if(mode==='angle')return P.cyc[Math.floor(v*1023)];
  if(mode==='period')return P.cyc[Math.floor((v*.61803398875%1)*1023)];
  if(mode==='escape')return P.cyc[Math.floor(Math.sqrt(Math.max(0,v))*90)&1023];
  return P.seq[Math.round(100+923*(mode==='radius'?Math.max(0,Math.min(1,v)):unit(v,r)))];
 };
 for(let i=0;i<N;i++){
  const j=i*4,status=M[j];o[i]=status===1?color(M[j+2],s.mandelExterior,er,false):status===2?color(M[j+1],s.mandelInterior,ir,true):0xff666666;
  const v=M[j+3];
  if(s.mandelCommon!=='none'&&s.mandelCommon!=='ridges'&&Number.isFinite(v)){
   const k=P.seq[Math.round(1023*unit(v,co))],a=o[i];o[i]=(BLACK|(((((a>>>16)&255)+((k>>>16)&255))>>1)<<16)|(((((a>>>8)&255)+((k>>>8)&255))>>1)<<8)|(((a&255)+(k&255))>>1))>>>0;
  }
 }
 if(s.mandelCommon==='ridges')for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  const i=y*W+x,v=M[4*i+3];if(!Number.isFinite(v))continue;
  for(const d of [1,W,W-1,W+1]){const a=M[4*(i-d)+3],b=M[4*(i+d)+3];if(Number.isFinite(a)&&Number.isFinite(b)&&v>=a&&v>=b&&v-(a+b)/2>=.02){o[i]=WHITE;break;}}
 }
 const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').putImageData(img,0,0);return c;
}

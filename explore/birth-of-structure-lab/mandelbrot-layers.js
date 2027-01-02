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
// The cycle test checks a return and a second complete return, with strict contraction.
function mandelProbe(cr,ci,maxIt,inside,outside,common){
 let x=0,y=0,dx=0,dy=0,qx=0,qy=0,p=0,block=1,min=Infinity,at=0,lyap=0,lnArg=Math.atan2(ci,cr),weight=1;
 let status=0,iv=NaN,ev=NaN,n=0,stopSensitivity=NaN;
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
  if(status!==2 && Math.hypot(x-qx,y-qy)<1e-11 && p<=maxIt-n){
   let u=x,v=y,mr=1,mi=0;
   // derivatives wrt starting point and parameter of the return map
   let ar=0,ai=0;
   for(let k=0;k<p;k++){const a=2*(u*mr-v*mi),b=2*(u*mi+v*mr),d=2*(u*ar-v*ai)+1,e=2*(u*ai+v*ar);const t=u*u-v*v+cr;v=2*u*v+ci;u=t;mr=a;mi=b;ar=d;ai=e;}
   const mag=Math.hypot(mr,mi);
   if(mag<1-1e-8 && Math.hypot(u-x,v-y)<1e-11){
    status=2;
    iv=inside==='period'?p:inside==='radius'?mag:inside==='angle'&&mag>1e-14?(Math.atan2(mi,mr)/(2*Math.PI)+1)%1:inside==='convergence'?n+p:NaN;
    if(inside==='distance'){
     // dz/dc = partial_c f^p / (1-lambda); differentiate the multiplier product.
     const a=1-mr,b=-mi,den=a*a+b*b;let dr=(ar*a+ai*b)/den,di=(ai*a-ar*b)/den,lr=1,li=0,tr=0,ti=0;u=x;v=y;
     for(let k=0;k<p;k++){const rr=2*(tr*u-ti*v+lr*dr-li*di),ri=2*(tr*v+ti*u+lr*di+li*dr),nr=2*(lr*u-li*v),ni=2*(lr*v+li*u),er=2*(u*dr-v*di)+1,ei=2*(u*di+v*dr);const t=u*u-v*v+cr;v=2*u*v+ci;u=t;lr=nr;li=ni;tr=rr;ti=ri;dr=er;di=ei;}
     const d=Math.hypot(tr,ti);if(d>0)iv=Math.log((1-mag*mag)/d);
    }
    // Common measurements use a fixed finite horizon (or escape), not the early cycle test.
    if(common==='none')break;
   }
  }
  if(p===block){qx=x;qy=y;block*=2;p=0;}
 }
 const cv=common==='return'?Math.log(Math.max(min,1e-300)):common==='returnTime'?at:common==='lyapunov'?lyap/Math.min(n,maxIt):(common==='sensitivity'||common==='ridges')?(status===1?stopSensitivity:Math.log1p(Math.hypot(dx,dy))):NaN;
 return [status,iv,ev,cv,Math.min(n,maxIt)];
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

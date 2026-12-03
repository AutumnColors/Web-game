'use strict';
// A source returns one scalar per grid point, in world coordinates where applicable.
// A distance is to the nearest sampled member of the finite set, not to an analytic limit.
const SCALAR_SOURCES={auto:'Default for fractal',distance:'Distance to sampled set',sensitivity:'Orbit sensitivity',escape:'Smooth escape time',construction:'Construction generation'};
const scalarSourceFor=(f,source)=>source==='auto'||!Object.hasOwn(SCALAR_SOURCES,source)?(isGeometry(f)?'distance':'sensitivity'):isGeometry(f)?(['distance','construction'].includes(source)?source:'distance'):(source==='construction'?'sensitivity':source);
const scalarSourcesFor=f=>Object.keys(SCALAR_SOURCES).filter(s=>s==='auto'||scalarSourceFor(f,s)===s);
const scalarModes=['scalar','distance','sgrad','sdiv','scurl','shess'];
const scalarMode=m=>scalarModes.includes(m);
function distanceTransform(T,W,H,sx,geometry){
 // Exact squared Euclidean distance transform on the sampled rectangular grid, O(W H).
 const N=W*H,a=new Float64Array(N),out=new Float64Array(N),n=Math.max(W,H),v=new Int32Array(n),z=new Float64Array(n+1),line=new Float64Array(n),d=new Float64Array(n);
 function edt(len){
  let k=-1;
  for(let q=0;q<len;q++){if(!Number.isFinite(line[q]))continue;let s=-Infinity;while(k>=0){const p=v[k];s=((line[q]+q*q)-(line[p]+p*p))/(2*(q-p));if(s>z[k])break;k--;}k++;v[k]=q;z[k]=k===0?-Infinity:s;z[k+1]=Infinity;}
  if(k<0){d.fill(Infinity,0,len);return;}let j=0;for(let q=0;q<len;q++){while(j<k&&z[j+1]<q)j++;d[q]=(q-v[j])**2+line[v[j]];}
 }
 for(let y=0;y<H;y++){for(let x=0;x<W;x++){const member=geometry?T[y*W+x]!==65535:T[y*W+x]===65535;line[x]=member?0:Infinity;}edt(W);for(let x=0;x<W;x++)a[y*W+x]=d[x];}
 for(let x=0;x<W;x++){for(let y=0;y<H;y++)line[y]=a[y*W+x];edt(H);for(let y=0;y<H;y++)out[y*W+x]=Number.isFinite(d[y])?Math.sqrt(d[y])*sx:NaN;}
 return out;
}
const SCALAR_PROVIDERS={
 distance:L=>L.ring?null:distanceTransform(L.T,L.W,L.H,L.sx,!!L.geometry),
 sensitivity:L=>L.S||null,
 escape:L=>Float64Array.from(L.T,(t,i)=>t===65535?NaN:t+L.F[i]),
 construction:L=>L.geometry?Float64Array.from(L.F):null,
 'renormalization-error':L=>L.errorValues||null
};
function scalarField(L,source){
 if(!L.g)L.g={};const key='scalar:'+source;
 if(Object.hasOwn(L.g,key))return L.g[key];
 return L.g[key]=SCALAR_PROVIDERS[source]?.(L)||null;
}
// Render a scalar source with an explicit, frame-independent color policy.
function paintScalarGrid(ctx,L,source,color){
 const V=scalarField(L,source),img=ctx.createImageData(L.W,L.H);
 for(let i=0;i<L.W*L.H;i++){const rgb=color(V?.[i]??NaN,L.flags?.[i]||0);img.data.set(rgb,i*4);img.data[i*4+3]=255;}
 ctx.putImageData(img,0,0);
}
// In the logarithmic chart use theta (radians) and depth -ln(r), with
// their actual sample spacing. These are chart derivatives, not physical
// Cartesian derivatives. No stencil crosses unresolved/black samples.
function scalarJet(L,S,x,y){
 const {W,H}=L,chart=L.ring&&L.logPolar&&!L.bottcher,wrap=chart&&L.logAngleSpan>=2*Math.PI-1e-9;
 const dx=chart?L.logAngleSpan/W:L.sx,dy=chart?L.logSpan/H:L.sx;
 if(!S||L.ring&&!chart||!(dx>0&&dy>0)||y<1||y>=H-1||(!wrap&&(x<1||x>=W-1)))return null;
 const val=(a,b)=>{const i=b*W+(a+W)%W;if(chart&&L.T?.[i]===65535)return NaN;return S[i];};
 const c=val(x,y),a=val(x-1,y),b=val(x+1,y),u=val(x,y-1),v=val(x,y+1),ul=val(x-1,y-1),ur=val(x+1,y-1),dl=val(x-1,y+1),dr=val(x+1,y+1);
 if(![c,a,b,u,v,ul,ur,dl,dr].every(Number.isFinite))return null;
 const gx=(b-a)/(2*dx),gy=(chart?v-u:u-v)/(2*dy),xx=(a+b-2*c)/(dx*dx),yy=(u+v-2*c)/(dy*dy),xy=(chart?1:-1)*((dr-dl)-(ur-ul))/(4*dx*dy);
 return {gx,gy,xx,yy,xy};
}
function valleyDirection(j){
 if(!j)return null;const {xx,yy,xy}=j,sep=Math.hypot(xx-yy,2*xy),hi=(xx+yy+sep)/2,lo=(xx+yy-sep)/2;
 if(!(hi>0&&sep>1e-12*Math.max(1,Math.abs(hi),Math.abs(lo))))return null;
 const a=.5*Math.atan2(2*xy,xx-yy),nx=Math.cos(a),ny=Math.sin(a);
 return {normal:[nx,ny],tangent:[-ny,nx],normalSlope:j.gx*nx+j.gy*ny,hi,lo,confidence:Math.min(1,sep/Math.max(Math.abs(hi)+Math.abs(lo),1e-12))};
}
function scalarDifferential(L,mode,S){
 const {W,H}=L,out=new Float64Array(W*H);out.fill(NaN);
 const wrap=L.ring&&L.logPolar&&!L.bottcher&&L.logAngleSpan>=2*Math.PI-1e-9;
 for(let y=1;y<H-1;y++)for(let x=wrap?0:1;x<(wrap?W:W-1);x++){
  const j=scalarJet(L,S,x,y);if(!j)continue;const {gx,gy,xx,yy,xy}=j;
  out[y*W+x]=mode==='sgrad'?Math.hypot(gx,gy):mode==='sdiv'?xx+yy:mode==='scurl'?0:Math.hypot(xx,yy,Math.SQRT2*xy);
 }
 return out;
}
// Display-only compression: retain measured derivatives and true zeros.
function derivativeDisplay(V){
 const positive=[];let valid=0;for(let i=0;i<V.length;i++){const v=V[i];if(Number.isFinite(v)){valid++;if(v!==0)positive.push(Math.abs(v));}}
 positive.sort((a,b)=>a-b);const n=positive.length,scale=n?positive[Math.floor((n-1)*.25)]:1,max=n?positive[Math.floor((n-1)*.99)]:1;
 const denom=Math.log1p(max/scale);
 return {valid,nonzero:n,scale,max,normalize:v=>Number.isFinite(v)?Math.sign(v)*Math.min(1,Math.log1p(Math.abs(v)/scale)/denom):NaN};
}
if(typeof module!=='undefined')module.exports={distanceTransform,scalarField,scalarDifferential,scalarJet,valleyDirection,derivativeDisplay,paintScalarGrid};

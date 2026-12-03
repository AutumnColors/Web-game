/* Two independent traced strips, with reversible chart transport.
 * No merging, amplitude normalization or inferred closed orbit. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornDualAxis=api;})(globalThis,function(){
'use strict';
function trace(points){return points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1).map(p=>({x:p.x,y:p.y})).sort((a,b)=>a.y-b.y).filter((p,i,a)=>i===a.length-1||p.y!==a[i+1].y);}
function axisAt(p,y){if(!p.length||y<p[0].y-1e-12||y>p.at(-1).y+1e-12)return null;if(y<=p[0].y)return p[0].x;for(let i=1;i<p.length;i++)if(y<=p[i].y){const a=p[i-1],b=p[i];return a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y)}return p.at(-1).x;}
function frame(g,points,width){const p=trace(points);if(p.length<2||!(width>0)||!(g.logSpan>0&&g.angleSpan>0))return null;const start=p[0],end=p.at(-1);return {p,start,end,length:(end.y-start.y)*g.logSpan,width,logSpan:g.logSpan,angleSpan:g.angleSpan};}
// d = logarithmic distance outward from each independently chosen inward endpoint; t = angular offset.
function inverse(f,d,t,parity=false){if(!f||d<0||d>f.length+1e-12||Math.abs(t)>f.width+1e-12)return null;const y=f.end.y-d/f.logSpan,x=axisAt(f.p,y);if(x===null)return null;const q=[x+(parity?-t:t)/f.angleSpan,y];return q.every(v=>v>=0&&v<=1)?q:null;}
function forward(f,x,y,parity=false){const a=axisAt(f.p,y);if(a===null)return null;const t=(x-a)*f.angleSpan*(parity?-1:1);if(Math.abs(t)>f.width+1e-12)return null;return {d:(f.end.y-y)*f.logSpan,t};}
function sample(g,q,field,potential){if(!q)return null;const [x,y]=q;if(!Number.isFinite(x+y)||x<0||x>1||y<0||y>1)return null;
 if(field==='potential'){if(!potential)return null;const i=Math.min(potential.W-1,Math.floor(x*potential.W))+Math.min(potential.H-1,Math.floor(y*potential.H))*potential.W,v=potential.values[i];return Number.isFinite(v)?v:null;}
 const i=Math.min(g.W-1,Math.floor(x*g.W))+Math.min(g.H-1,Math.floor(y*g.H))*g.W;
 const v=g.S?.[i];return g.T[i]!==65535&&Number.isFinite(v)?v:null;
}
function compare(g,a,b,field,potential,parity=false,N=64,ratio=1,opts={}){if(!a||!b||!(ratio>0))return null;const L=Math.min(a.length,b.length/ratio),T=Math.min(a.width,b.width),values=new Float64Array(N*N),shift=opts.shift??0;values.fill(NaN);let sum=0,energy=0,count=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const d=(i+.5)/N*L,t=opts.split?(1-(j+.5)/N)*T:(.5-(j+.5)/N)*2*T,tb=t+shift,qa=inverse(a,d,t,opts.split?!parity:false),qb=opts.split&&tb<0?null:inverse(b,d*ratio,tb,parity),v=sample(g,qa,field,potential),w=sample(g,qb,field,potential);if(v===null||w===null)continue;const e=v-w;values[j*N+i]=e;sum+=e*e;energy+=v*v+w*w;count++}
 return {values,N,L,T,coverage:count/(N*N),rms:count?Math.sqrt(sum/count):null,relative:count&&energy>0?Math.sqrt(sum/energy):null};}
// A guided, finite-resolution trough search: each segment has hard endpoints
// and a narrow corridor about the hand-drawn line. No global axis or alpha prior.
function magnetic(g,points,field='sensitivity',potential=null,opts={}){
 const p=trace(points);if(p.length<2)return p;
 const W=field==='potential'?potential?.W:g.W,H=field==='potential'?potential?.H:g.H;
 if(!(W>8&&H>8))return p;
 const radius=Math.max(2,Math.min(30,Math.round(W*(opts.radius??.035)))),flank=Math.max(2,Math.round(W*.012)),out=[p[0]];
 const value=(x,y)=>sample(g,[(x+.5)/W,y],field,potential);
 function score(x,y){
  const a=value(x-flank,y),b=value(x+flank,y),v=value(x,y);
  // Require two measured flanks. An unresolved center is a candidate gap,
  // not a zero potential or a proven interior point.
  if(a===null||b===null)return 0;
  if(v===null)return .65;
  const low=Math.min(a,b),den=Math.max(1e-9,Math.abs(a-v)+Math.abs(b-v));
  return Math.max(0,(low-v)/den)*2;
 }
 for(let k=1;k<p.length;k++){
  const a=p[k-1],b=p[k],rows=Math.max(1,Math.ceil((b.y-a.y)*H)),B=2*radius+1,back=new Int16Array((rows+1)*B);let prev=new Float64Array(B);prev.fill(-Infinity);prev[radius]=0;
  for(let j=1;j<=rows;j++){
   const t=j/rows,y=a.y+(b.y-a.y)*t,center=(a.x+(b.x-a.x)*t)*W-.5,next=new Float64Array(B);next.fill(-Infinity);
   for(let i=0;i<B;i++){
    const shift=i-radius,x=Math.round(center+shift);if(x<0||x>=W||(j===rows&&shift!==0))continue;
    const q=score(x,y)-.22*Math.pow(shift/radius,2);let best=-Infinity,bestI=radius;
    for(let l=Math.max(0,i-3);l<=Math.min(B-1,i+3);l++){const v=prev[l]-.12*Math.abs(l-i);if(v>best){best=v;bestI=l;}}
    next[i]=best+q;back[j*B+i]=bestI;
   }
   prev=next;
  }
  if(!Number.isFinite(prev[radius])){out.push(b);continue;}
  let i=radius,seg=[];for(let j=rows;j>0;j--){const t=j/rows,y=a.y+(b.y-a.y)*t,x=a.x+(b.x-a.x)*t+(i-radius)/W;seg.push(j===rows?b:{x:Math.max(0,Math.min(1,x)),y});i=back[j*B+i];}
  out.push(...seg.reverse());
 }
 return out;
}
// Display geometry: preserve unequal lengths and use explicit per-side scales,
// longitudinal gap, and transverse translations in native chart units.
function placement(f,side,adjust={}){const scale=adjust.scale??1,shift=adjust.shift??0,gap=adjust.gap??0;if(!f||!(scale>0)||!Number.isFinite(shift+gap))return null;return {side,scale,shift,gap,length:f.length*scale,width:f.width};}
function displayToSource(f,p,x,y,parity=false,halfSign=0){
 if(!p)return null;const d=((p.side?x:-x)-p.gap/2)/p.scale,t=y-p.shift;
 if(halfSign&&t*halfSign< -1e-12)return null;
 return inverse(f,d,t,parity);
}
function endpoint(g,f,chartToZ,potential){if(!f)return null;const q=[f.end.x,f.end.y];return {z:chartToZ(g,...q),sensitivity:sample(g,q,'sensitivity'),potential:sample(g,q,'potential',potential)};}
return {trace,axisAt,frame,inverse,forward,sample,compare,endpoint,magnetic,placement,displayToSource};
});

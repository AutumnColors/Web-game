/* Two independent traced strips, with reversible chart transport.
 * No merging, amplitude normalization or inferred closed orbit. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornDualAxis=api;})(globalThis,function(){
'use strict';
function trace(points){return points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1).map(p=>({x:p.x,y:p.y})).sort((a,b)=>a.y-b.y).filter((p,i,a)=>i===a.length-1||p.y!==a[i+1].y);}
function axisAt(p,y){if(!p.length||y<p[0].y-1e-12||y>p.at(-1).y+1e-12)return null;if(y<=p[0].y||p.length===1)return p[0].x;if(y>=p.at(-1).y)return p.at(-1).x;let lo=1,hi=p.length-1;while(lo<hi){const m=(lo+hi)>>1;if(y<=p[m].y)hi=m;else lo=m+1;}const a=p[lo-1],b=p[lo];return a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);}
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
// Cut-through launch is straight in the native (angle, log-radius) chart.
// The continuation moves outward (decreasing y) with bounded local turns.
// No value is invented for unresolved orbit samples.
function cutThrough(g,start,knee,opts={}){
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
 if(!valid(start)||!valid(knee)||!(start.y>knee.y)||!(g.W>8&&g.H>8&&g.angleSpan>0&&g.logSpan>0))return null;
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v)),maxTurn=limit(opts.maxTurn??3,.1,15)*Math.PI/180,ascent=limit(opts.ascent??1,0,4),curvature=limit(opts.curvature??.7,0,4);
 const baseAngle=Math.atan2((knee.x-start.x)*g.angleSpan,(start.y-knee.y)*g.logSpan),angle0=baseAngle+limit(opts.launchOffset??0,-5,5)*Math.PI/180;
 if(Math.abs(angle0)>75*Math.PI/180)return null;
 if(opts.launchOffset&&!opts.fixedJoint){knee={x:start.x+Math.tan(angle0)*(start.y-knee.y)*g.logSpan/g.angleSpan,y:knee.y};if(!valid(knee))return null;}
 const launch=[{...start},{...knee}],points=launch.slice(),angles=[],increases=[];let x=knee.x,y=knee.y,angle=angle0,reason='top of window';
 // Interpolate only measured sensitivity samples, with at least 75% of
 // interpolation weight resolved. No zero filling at the escape boundary.
 function read(x,y){
  if(x<0||x>1||y<0||y>1)return null;
  const u=Math.max(0,Math.min(g.W-1,x*g.W-.5)),v=Math.max(0,Math.min(g.H-1,y*g.H-.5)),i=Math.floor(u),j=Math.floor(v),fx=u-i,fy=v-j;let total=0,weight=0;
  for(const [dx,dy,w] of [[0,0,(1-fx)*(1-fy)],[1,0,fx*(1-fy)],[0,1,(1-fx)*fy],[1,1,fx*fy]]){if(!w)continue;const k=Math.min(g.W-1,i+dx)+Math.min(g.H-1,j+dy)*g.W,z=g.S?.[k];if(g.T[k]!==65535&&Number.isFinite(z)){total+=w*z;weight+=w;}}
  return weight>=.75?total/weight:null;
 }
 for(let step=0;step<g.H&&y>1e-10;step++){
  const dy=Math.min(y,2/g.H),ny=y-dy,old=read(x,y);let best=null;
  for(let j=-4;j<=4;j++){
   const a=angle+j*maxTurn/4;if(Math.abs(a)>75*Math.PI/180)continue;
   const nx=x+Math.tan(a)*dy*g.logSpan/g.angleSpan;if(nx<0||nx>1)continue;
   const v=read(nx,ny);if(v===null)continue;
   const look=Math.min(y,8/g.H),lx=x+Math.tan(a)*look*g.logSpan/g.angleSpan,lv=read(lx,y-look)??v;
   const baseline=old??v,change=(lv-baseline)/Math.max(1,Math.abs(lv),Math.abs(baseline));
   const score=ascent*change-curvature*.025*((a-angle)/maxTurn)**2;
   if(!best||score>best.score+1e-12||(Math.abs(score-best.score)<=1e-12&&Math.abs(a-angle)<Math.abs(best.a-angle)))best={x:nx,y:ny,a,score,change:old===null?null:v-old};
  }
  if(!best){reason='unresolved or outside window';break;}
  angles.push((best.a-angle)*180/Math.PI);increases.push(best.change);angle=best.a;x=best.x;y=best.y;points.push({x,y});
 }
 return {points,launch,angles,increases,initialAngle:angle0*180/Math.PI,reason};
}
// A common native chart scale on both screen axes avoids additional
// aspect-ratio stretching. This is not a claim of Euclidean-plane isometry.
// The Green launch is authoritative. Sensitivity can only add points on
// its outward side. The joint is stored once and never fitted or replaced.
function joinedCut(g,green,tail=[],opts={}){
 if(green.length!==2)return null;
 const start=green[0],joint=green[1],base=cutThrough(g,start,joint,{...opts,fixedJoint:true});
 if(!base)return null;
 const manual=trace(tail).filter(p=>p.y<joint.y-1e-10).reverse();
 const points=manual.length?[start,joint,...manual]:base.points;
 const slope=(joint.x-start.x)/(joint.y-start.y),distortion=points.map(p=>({y:p.y,angle:(p.x-(start.x+slope*(p.y-start.y)))*g.angleSpan}));
 const outward=distortion.slice(2),rms=outward.length?Math.sqrt(outward.reduce((s,p)=>s+p.angle*p.angle,0)/outward.length):null;
 return {...base,launch:[start,joint],points,manual:manual.length>0,distortion,rms,reason:manual.length?'manual sensitivity trace':base.reason};
}
function chartFit(minX,maxX,minY,maxY,w,h){
 const dx=maxX-minX,dy=maxY-minY;if(!(dx>0&&dy>0&&w>0&&h>0))return null;
 const scale=Math.min(w/dx,h/dy);return {scale,left:(w-dx*scale)/2,top:(h-dy*scale)/2,width:dx*scale,height:dy*scale};
}
function endpoint(g,f,chartToZ,potential){if(!f)return null;const q=[f.end.x,f.end.y];return {z:chartToZ(g,...q),sensitivity:sample(g,q,'sensitivity'),potential:sample(g,q,'potential',potential)};}
return {trace,axisAt,frame,inverse,forward,sample,compare,endpoint,magnetic,placement,displayToSource,cutThrough,joinedCut,chartFit};
});

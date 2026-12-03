/* Outer-edge Corn reconstruction. Chart coordinates (theta offset, log-depth).
 * No images, raster masks or interpolation of colors are used by this model. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornOuterFunction=api;})(globalThis,function(){
'use strict';
const labels=['Four anchors','Trace dark-green valleys','Extract seed','Exchange sides','Join outer edges','Reflect across bottom','Uniform rescale','Attach along LR','Evaluate reconstructed function'];
const keys=['anchor','unwrap','families','reflect','conjugate','normalize','connect','residual','gamma'];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],norm=a=>Math.hypot(...a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const valid=(d,i)=>i>=0&&i<d.W*d.H&&d.T[i]!==65535&&Number.isFinite(d.S[i])&&d.S[i]>0;
function defaults(d){
 const p=(theta,r)=>[(theta*Math.PI/180-d.a)/d.angleSpan+.5,(d.logOuter-Math.log(r))/d.logSpan],A={U:p(51.0,.035),T:p(52.2,.0028),L:p(36.2,.00165),R:p(60.2,.00162)};
 const fallback={U:[.56,.025],T:[.58,.73],L:[.40,.94],R:[.67,.95]};
 return Object.fromEntries(Object.keys(A).map(k=>[k,A[k].every(v=>v>=0&&v<=1)?A[k]:fallback[k]]));
}
function snap(d,p,rad=9){
 const x=Math.round(p[0]*(d.W-1)),y=Math.round(p[1]*(d.H-1));let best=null,c=Infinity;
 for(let j=Math.max(0,y-rad);j<=Math.min(d.H-1,y+rad);j++)for(let i=Math.max(0,x-rad);i<=Math.min(d.W-1,x+rad);i++){const q=(i-x)**2+(j-y)**2;if(q<c&&valid(d,j*d.W+i)){best=[i,j];c=q;}}
 return best;
}
// Monotone outward/depth paths. Every visited sample, including intermediate
// horizontal steps, must be escaped and have positive finite sensitivity.
function trace(d,a,b,width=.13){
 if(!a||!b)return null;const {W,H}=d,dir=Math.sign(b[1]-a[1]),rows=Math.abs(b[1]-a[1]);if(!rows)return null;
 const r=Math.max(5,Math.min(360,Math.round(W*width))),N=2*r+1,back=new Int16Array((rows+1)*N);back.fill(-1);
 const center=j=>Math.round(a[0]+(b[0]-a[0])*j/rows);
 let prev=new Float64Array(N);prev.fill(Infinity);prev[r]=0;
 let max=1;for(let i=0;i<d.S.length;i+=Math.max(1,Math.floor(d.S.length/4000)))if(valid(d,i))max=Math.max(max,d.S[i]);
 for(let j=1;j<=rows;j++){const y=a[1]+dir*j,c=center(j),pc=center(j-1),next=new Float64Array(N);next.fill(Infinity);
 for(let i=0;i<N;i++){if(j===rows&&i!==r)continue;const x=c+i-r,idx=y*W+x;if(x<0||x>=W||!valid(d,idx))continue;const v=d.S[idx]/max;let sum=0,n=0;for(let k=-3;k<=3;k++)if(k&&x+k>=0&&x+k<W&&valid(d,idx+k)){sum+=d.S[idx+k]/max;n++;}
 const dark=1+7*v-3*Math.max(0,(n?sum/n:v)-v)+.015*((i-r)/r)**2;
 for(let k=Math.max(0,i+c-pc-5);k<=Math.min(N-1,i+c-pc+5);k++){if(!Number.isFinite(prev[k]))continue;const px=pc+k-r,dx=x-px;if(px<0||px>=W)continue;let ok=true;for(let xx=Math.min(x,px);xx<=Math.max(x,px);xx++)if(!valid(d,y*W+xx)||!valid(d,(y-dir)*W+xx)){ok=false;break;}if(!ok)continue;
 const q=prev[k]+Math.max(.05,dark)*Math.hypot(1,dx*H/W)+.012*dx*dx;if(q<next[i]){next[i]=q;back[j*N+i]=k;}}
 }prev=next;}
 if(!Number.isFinite(prev[r]))return null;const pts=[];let i=r;for(let j=rows;j>=0;j--){pts.push([(center(j)+i-r+.5)/W,(a[1]+dir*j+.5)/H]);if(j)i=back[j*N+i];}return pts.reverse();
}
// Snap in a bounded chart-relative neighborhood, not a fixed pixel count.
function tracePartial(d,A,width=.13,onProgress=()=>{}){
 const p={},curves={},errors={},anchors={},widths=[...new Set([width,Math.max(width,.22),Math.max(width,.32)])];
 const radius=Math.max(9,Math.ceil(Math.max(d.W,d.H)*.04));
 for(const k of ['T','L','R','U']){
  p[k]=snap(d,A[k],radius);
  if(p[k])anchors[k]=[(p[k][0]+.5)/d.W,(p[k][1]+.5)/d.H];
  else errors[k]='no resolved green sample near '+k;
 }
 for(const k of ['L','R','U']){
  if(!p.T||!p[k]){errors[k]=errors[k]||'T is not resolved';onProgress(k);continue;}
  for(const w of widths){const q=trace(d,p.T,p[k],w);if(q){curves[k]=q;break;}}
  if(!curves[k])errors[k]='no green-only route T–'+k;
  onProgress(k);
 }
 return {anchors,curves,errors,complete:['L','R','U'].every(k=>!!curves[k]),snapRadius:radius};
}
function paths(d,A,width){const tr=tracePartial(d,A,width);if(!tr.complete)throw Error(Object.values(tr.errors).join('; '));return tr;}

// Direction-guided continuation in (theta, -ln r). The old endpoint solver
// remains available for comparison, but is not used by the live expedition.
function valleyField(d){
 const {W,H}=d,dx=(d.angleSpan||1)/W,dy=(d.logSpan||1)/H,h=10*Math.max(dx,dy);
 // Separable local averaging, stopping at the first masked sample.
 // Never import black (unresolved) values into the sensitivity landscape.
 function smooth(src,rx,ry){const tmp=new Float64Array(W*H),out=new Float64Array(W*H);tmp.fill(NaN);out.fill(NaN);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!valid(d,i))continue;let sum=src[i],n=1;for(const s of [-1,1])for(let k=1;k<=rx;k++){const xx=x+s*k;if(xx<0||xx>=W||!valid(d,y*W+xx))break;const w=1-k/(rx+1);sum+=w*src[y*W+xx];n+=w;}tmp[i]=sum/n;}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!valid(d,i))continue;let sum=tmp[i],n=1;for(const s of [-1,1])for(let k=1;k<=ry;k++){const yy=y+s*k;if(yy<0||yy>=H||!valid(d,yy*W+x))break;const w=1-k/(ry+1);sum+=w*tmp[yy*W+x];n+=w;}out[i]=sum/n;}return out;}
 const rx=clamp(Math.round(h/dx),2,12),ry=clamp(Math.round(h/dy),2,24);
 const levels=[smooth(d.S,rx,ry),smooth(d.S,Math.min(48,rx*2),Math.min(48,ry*2))];
 function jet(x,y){if(x<1||x>=W-1||y<1||y>=H-1)return null;const i=y*W+x;if(!valid(d,i))return null;
  const ids=[i,i-1,i+1,i-W,i+W,i-W-1,i-W+1,i+W-1,i+W+1];if(!ids.every(k=>valid(d,k)))return null;
  let best=null;
  for(let k=0;k<levels.length;k++){const a=levels[k],[c,l,r,u,v,ul,ur,dl,dr]=ids.map(j=>a[j]);const gx=(r-l)/(2*dx),gy=(v-u)/(2*dy),xx=(r+l-2*c)/dx**2,yy=(u+v-2*c)/dy**2,xy=(dr-dl-ur+ul)/(4*dx*dy),sep=Math.hypot(xx-yy,2*xy),hi=(xx+yy+sep)/2,lo=(xx+yy-sep)/2;
   if(!(hi>1e-10&&sep>1e-10))continue;const ang=.5*Math.atan2(2*xy,xx-yy),nx=Math.cos(ang),ny=Math.sin(ang),conf=sep/(Math.abs(hi)+Math.abs(lo)+1e-20),offset=(gx*nx+gy*ny)/hi;
   const score=conf/(1+Math.abs(offset)/(h*(k+1)));
   if(!best||score>best.score)best={nx,ny,tx:-ny,ty:nx,offset,score,hi,conf,value:c};
  }return best;
 }
 return {dx,dy,h,jet,levels};
}
function continueValley(d,field,start,guide,kind,initialSlope){
 const {W,H}=d,{dx,dy,h}=field,dir=kind==='U'?-1:1,side=kind==='L'?-1:kind==='R'?1:0;
 let [x,y]=start,slope=initialSlope,weak=0,quality=0,steps=0,reason='stopping radius',path=[[x,y]];
 const maxJump=clamp(Math.ceil(4*dy/dx),3,20),reach=Math.max(3,Math.ceil(W*.025));
 function safe(x,y,X,Y){for(let q=Math.min(x,X);q<=Math.max(x,X);q++)if(!valid(d,y*W+q)||!valid(d,Y*W+q))return false;return true;}
 while(y!==guide[1]){
  const Y=y+dir;if(Y<1||Y>=H-1){reason='window edge';break;}
  const j=field.jet(x,y);let pred=slope;
  if(j&&j.score>.15&&Math.abs(j.ty)>.12){const t=clamp(j.tx/j.ty*dir*dy/dx,-maxJump,maxJump);if(Math.abs(Math.atan(t*dx/dy)-Math.atan(slope*dx/dy))<1.05)pred=.55*slope+.45*t;}
  let best=null;
  for(let X=Math.max(1,x-maxJump);X<=Math.min(W-2,x+maxJump);X++){
   if(side&&(X-start[0])*side< -2)continue;if(!safe(x,y,X,Y))continue;
   const v=field.jet(X,Y);if(!v||v.score<.12)continue;
   const move=(X-x)*dx,advance=dir*dy,length=Math.hypot(move,advance),alignment=Math.abs((move*v.tx+advance*v.ty)/length);
   if(alignment<.35)continue;
   const bend=Math.abs(Math.atan((X-x)*dx/dy)-Math.atan(pred*dx/dy));
   // Newton correction toward a transverse minimum; tangent alignment
   // and continuity reject competing directions instead of attracting to L/R/U.
   const normal=Math.min(4,Math.abs(v.offset)/h);
   const cost=1.8*bend+1.8*(1-alignment)+.75*normal+.35*(1-v.score);
   if(!best||cost<best.cost)best={X,cost,quality:v.score*alignment};
  }
  if(!best){reason='lost resolved valley direction';break;}
  if(best.quality<.23)weak++;else weak=0;
  if(weak>Math.max(4,Math.ceil(h/dy)*2)){reason='low valley confidence';break;}
  slope=.7*slope+.3*(best.X-x);x=best.X;y=Y;path.push([x,y]);quality+=best.quality;steps++;
 }
 const reached=y===guide[1],near=kind==='U'||Math.abs(x-guide[0])<=reach;
 return {path:path.map(([x,y])=>[(x+.5)/W,(y+.5)/H]),end:[x,y],complete:reached&&near&&steps>0&&quality/steps>=.65,reason:reached&&!near?'different branch at guide radius':reason,confidence:steps?quality/steps:0,progress:steps/Math.max(1,Math.abs(guide[1]-start[1]))};
}

// Keep several locally supported continuations at a fork. Prune by
// position and direction, never by distance to the destination.
function branchContinuation(d,field,start,guide,kind){
 const {W,H}=d,{dx,dy,h}=field,dir=kind==='U'?-1:1,side=kind==='L'?-1:kind==='R'?1:0;
 const rows=Math.abs(guide[1]-start[1]),reach=Math.max(3,Math.ceil(W*.025)),maxJump=clamp(Math.ceil(3*dy/dx),3,12);
 const initial=clamp((guide[0]-start[0])/Math.max(1,rows),-maxJump,maxJump);
 let beam=[{x:start[0],y:start[1],s:initial,cost:0,quality:0,weak:0,prev:null}],last=beam,reason='stopping radius',step=0;
 for(let n=1;n<=rows;n++){
  const y=start[1]+dir*n,py=y-dir;if(y<1||y>=H-1){reason='window edge';break;}
  const jets=new Map(),next=new Map();
  for(const p of beam){
   for(let x=Math.max(1,p.x-maxJump);x<=Math.min(W-2,p.x+maxJump);x++){
    if(side&&(x-start[0])*side< -2)continue;
    let safe=true;for(let q=Math.min(x,p.x);q<=Math.max(x,p.x);q++)if(!valid(d,y*W+q)||!valid(d,py*W+q)){safe=false;break;}if(!safe)continue;
    if(!jets.has(x))jets.set(x,field.jet(x,y));const v=jets.get(x);
    const move=x-p.x,theta=Math.atan(move*dx/dy),bend=Math.abs(theta-Math.atan(p.s*dx/dy));
    const alignment=v?Math.abs((move*dx*v.tx+dir*dy*v.ty)/Math.hypot(move*dx,dy)):0,quality=v?v.score*alignment:0;
    const weak=quality<.18||!v||Math.abs(v.offset)>1.25*h?p.weak+1:0;
    // Permit a short ambiguous junction, never a long unsupported stretch.
    if(weak>Math.max(3,Math.ceil(h/dy*.5)))continue;
    const normal=v?Math.min(4,Math.abs(v.offset)/h):3;
    const cost=p.cost+.9*bend+1.4*(1-alignment)+2.5*normal+.5*(1-(v?.score||0))+weak*.4;
    const s=.5*p.s+.5*move,key=Math.floor(x/3)+':'+Math.round(s/1.5),old=next.get(key);
    if(!old||cost<old.cost)next.set(key,{x,y,s,cost,quality:p.quality+quality,weak,prev:p});
   }
  }
  if(!next.size){reason='lost resolved valley direction';break;}
  // Keep distinct spatial branches alive. The score uses only local field evidence.
  const candidates=[...next.values()].sort((a,b)=>a.cost-b.cost),bins=new Map();beam=[];
  for(const p of candidates){const bin=Math.floor(p.x/6),count=bins.get(bin)||0;if(count>=3)continue;bins.set(bin,count+1);beam.push(p);if(beam.length>=180)break;}
  last=beam;step=n;
 }
 const hit=step===rows,near=p=>kind==='U'?hit:Math.abs(p.x-guide[0])<=reach;
 // At a leaf tip the last resolved stencil may end just before the guide.
 // Keep the actual endpoint; never draw a fabricated connecting segment.
 const atTip=kind!=='U'&&rows-step<=2;
 const good=(hit||atTip)?last.filter(p=>near(p)&&p.quality/Math.max(1,step)>=.65):[],q=(good.length?good:last)[0],path=[];
 for(let p=q;p;p=p.prev)path.push([(p.x+.5)/W,(p.y+.5)/H]);
 return {path:path.reverse(),end:[q.x,q.y],complete:good.length>0,reason:good.length&&!hit?'resolved tip within two rows':hit&&!good.length?'different branch at guide radius':reason,confidence:step?q.quality/step:0,progress:step/Math.max(1,rows)};
}

function traceValleys(d,A,onProgress=()=>{}){
 const {W,H}=d,field=valleyField(d),radius=Math.max(9,Math.ceil(Math.max(W,H)*.04)),p={},anchors={},curves={},errors={},diagnostics={};
 const normp=p=>[(p[0]+.5)/W,(p[1]+.5)/H];
 for(const k of ['T','L','R','U']){p[k]=snap(d,A[k],radius);if(p[k])anchors[k]=normp(p[k]);else errors[k]='no resolved green sample near '+k;}
 // U supplies a stopping radial level, not an angular endpoint.
 if(A.U&&A.U.every(Number.isFinite)){const row=clamp(Math.round(A.U[1]*H-.5),1,H-2);p.U=[clamp(Math.round(A.U[0]*W-.5),1,W-2),row];delete errors.U;}
 for(const k of ['L','R','U']){
  if(!p.T||!p[k]){errors[k]=errors[k]||'T is not resolved';onProgress(k);continue;}
  const dir=k==='U'?-1:1,dy0=p[k][1]-p.T[1];if(dir*dy0<=0){errors[k]='guide is on wrong radial side of T';onProgress(k);continue;}
  const slope=clamp((p[k][0]-p.T[0])/Math.abs(dy0),-4,4);
  // Probe initial orientations only. No endpoint force during continuation.
  const starts=k==='U'?[slope,0,-.65,.65]:[slope,slope*.5,slope*1.5,k==='L'?-.65:.65];
  const trials=[branchContinuation(d,field,p.T,p[k],k),...starts.map(v=>continueValley(d,field,p.T,p[k],k,v))];
  trials.sort((a,b)=>Number(b.complete)-Number(a.complete)||b.progress-a.progress||b.confidence-a.confidence);
  const q=trials[0];diagnostics[k]={complete:q.complete,reason:q.reason,confidence:q.confidence,progress:q.progress};
  if(q.path.length>1){curves[k]=q.path;anchors[k]=q.path.at(-1);}
  if(!q.complete)errors[k]='T–'+k+': '+q.reason;
  onProgress(k);
 }
 return {anchors,curves,errors,diagnostics,complete:['L','R','U'].every(k=>diagnostics[k]?.complete),method:'hessian-continuation',snapRadius:radius};
}

function xAt(ps,y){const rev=ps[0][1]>ps.at(-1)[1],n=ps.length,at=i=>ps[rev?n-1-i:i];if(y<=at(0)[1])return at(0)[0];if(y>=at(n-1)[1])return at(n-1)[0];let l=0,r=n-1;while(r-l>1){const m=(l+r)>>1;if(at(m)[1]<=y)l=m;else r=m;}const a=at(l),b=at(r);return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);}
function inside(p,poly){let hit=false;const [x,y]=p;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
function build(d,tr){
 const A=tr.anchors,{U,T,L,R}=A,C=tr.curves;
 if(!(U[1]<T[1]&&T[1]<L[1]&&T[1]<R[1]&&L[0]<T[0]&&T[0]<R[0]))throw Error('U must be above T; L and R must be on opposite sides below T');
 const top=U[1],bottom=tr.bottom??1,m=mul(add(L,R),.5),lr=[L,R],seed=[...C.L.slice().reverse(),...C.R.slice(1)];
 // Extend the remaining partition only through the region below the seed.
 // A and B share the U-T cut above; below it they flank the seed, then share M-bottom.
 const left=[[0,top],U,...C.U.slice().reverse().slice(1),...C.L.slice(1),m,[m[0],bottom],[0,bottom]];
 const right=[U,[1,top],[1,bottom],[m[0],bottom],m,R,...C.R.slice().reverse().slice(1),...C.U.slice(1)];
 // The curves must not cross each other (except T) or their closing chord.
 for(const p of C.L.slice(1,-1))if(p[0]>xAt(C.R,p[1])+1e-10)throw Error('Side paths cross; adjust anchors');
 for(const p of [...C.L.slice(1,-1),...C.R.slice(1,-1)]){const v=sub(R,L),q=sub(p,L),t=dot(q,v)/dot(v,v);if(t>0&&t<1&&v[0]*q[1]-v[1]*q[0]>1e-10)throw Error('Seed path crosses LR; adjust anchors');}
 const W=d.angleSpan,H=d.logSpan,to=p=>[p[0]*W,p[1]*H],from=p=>[p[0]/W,p[1]/H],l=to(L),r=to(R),M=to(m),delta=sub(r,l),length=norm(delta),e=mul(delta,1/length),n=[-e[1],e[0]],seedSide=dot(sub(to(T),M),n);
 if(!(length>0&&seedSide<0))throw Error('Degenerate LR frame');
 const B=bottom*H,A0=(m[0]-.5)*W,scale=length/W,gap=.035*W,aside=[W*1.12-M[0],top*H-M[1]];
 const polys=[left,right,seed],bins=polys.map(poly=>{const a=Array.from({length:128},()=>[]);for(let i=0,j=poly.length-1;i<poly.length;j=i++){const p=poly[i],q=poly[j];if(p[1]===q[1])continue;for(let k=clamp(Math.floor(Math.min(p[1],q[1])*128),0,127);k<=clamp(Math.floor(Math.max(p[1],q[1])*128),0,127);k++)a[k].push([p,q]);}return a;});
 function contains(i,p){if(p[0]<0||p[0]>1||p[1]<top||p[1]>bottom)return false;const [x,y]=p;let hit=false;for(const [a,b] of bins[i][clamp(Math.floor(y*128),0,127)])if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;return hit;}
 function region(p){for(const i of [2,0,1])if(contains(i,p))return i;return -1;}
 function map(i,p,stage=8){const [x,y]=to(p);if(stage<=1)return [x,y];if(i===2)return stage>=7?[x,y]:add([x,y],aside);const s=i===0?1:-1;
 if(stage===2)return [x-s*gap,y];const u=x+s*W/2+(stage===3?s*gap:0),v=stage>=5?2*B-y:y;if(stage<=5)return [u,v];const a=scale*(u-A0),b=scale*(v-B);return stage===6?[l[0]+a,B+gap+b]:add(l,add(mul(e,a),mul(n,b)));}
 function inverse(i,q,stage=8){let [x,y]=q;if(stage<=1)return from(q);if(i===2)return from(stage>=7?q:sub(q,aside));const s=i===0?1:-1;if(stage===2)return from([x+s*gap,y]);if(stage>=7){const v=sub(q,l);x=A0+dot(v,e)/scale;y=B+dot(v,n)/scale;}else if(stage===6){x=A0+(x-l[0])/scale;y=B+(y-B-gap)/scale;}if(stage>=5)y=2*B-y;return from([x-s*W/2-(stage===3?s*gap:0),y]);}
 function lookup(q,stage=8){const out=[];for(let i=0;i<3;i++){const p=inverse(i,q,stage);if(contains(i,p))out.push({region:i,chart:p,z:chartToZ(d,p)});}return out;}
 const recipe={version:1,type:'corn-outer-edge-field',source:{c:d.c,angleCenter:d.a,angleSpan:W,logOuter:d.logOuter,logSpan:H,maxIt:d.maxIt,radius:d.radius||2},anchors:A,curves:C,critical:{top,bottom},scale,metric:'angle radians / natural log radius'};
 return {A,C,top,bottom,polys,region,contains,map,inverse,lookup,recipe,scale,base:[[(m[0]-.5)*W,B],[(m[0]+.5)*W,B]],bounds(stage){const ps=polys.flatMap((poly,i)=>poly.map(p=>map(i,p,stage)));return [Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];}};
}
function chartToZ(d,p){const a=d.a+d.angleSpan*(p[0]-.5),r=Math.exp(d.logOuter-d.logSpan*p[1]);return [r*Math.cos(a),r*Math.sin(a)];}
function orbit(z,c,maxIt=724,radius=2,withPotential=true){let [x,y]=z,n=0,ld=0;const r2=radius*radius;while(n<maxIt&&x*x+y*y<=r2){ld+=Math.log(2*Math.hypot(x,y));const a=x*x-y*y+c;y=2*x*y;x=a;n++;}const escaped=n<maxIt;let potential=null;if(escaped&&withPotential){let k=n;for(let j=0;j<16&&Math.hypot(x,y)<1e9;j++,k++){const a=x*x-y*y+c;y=2*x*y;x=a;}const r=Math.hypot(x,y);if(r>1&&Number.isFinite(r))potential=Math.log2(Math.log(r))-k;}return {escaped,iterations:n,sensitivity:escaped?(ld>40?ld:Math.log1p(Math.exp(ld))):null,log2Potential:potential};}
function evaluate(model,q,stage=8){const s=model.recipe.source;return model.lookup(q,stage).map(p=>({...p,...orbit(p.z,s.c,s.maxIt,s.radius)}));}
function fromRecipe(r){if(r?.type!=='corn-outer-edge-field'||r.version!==1)throw Error('Unsupported field recipe');const s=r.source,d={...s,a:s.angleCenter,W:1,H:1};const m=build(d,{anchors:r.anchors,curves:r.curves,bottom:r.critical.bottom});for(const k of ['physicalAnchors','traceResolution','alphaReference','traceMethod','traceDiagnostics'])if(r[k])m.recipe[k]=r[k];return m;}
function seamReport(model,count=64){const s=model.recipe.source,d={...s,a:s.angleCenter};let bothBlack=0,mismatch=0,pairs=0,e2=0;for(let j=0;j<count;j++){const y=model.top+(model.bottom-model.top)*(j+.5)/count,a=orbit(chartToZ(d,[0,y]),s.c,s.maxIt,s.radius),b=orbit(chartToZ(d,[1,y]),s.c,s.maxIt,s.radius);if(!a.escaped&&!b.escaped)bothBlack++;else if(a.escaped!==b.escaped)mismatch++;else{pairs++;e2+=(a.sensitivity-b.sensitivity)**2;}}return {count,bothBlack,mismatch,pairs,rms:pairs?Math.sqrt(e2/pairs):null};}
// Permanent anchors are complex-plane coordinates, independent of any camera.
function toChart(d,z){const r=Math.hypot(...z),a=Math.atan2(Math.sin(Math.atan2(z[1],z[0])-d.a),Math.cos(Math.atan2(z[1],z[0])-d.a));return [a/d.angleSpan+.5,(d.logOuter-Math.log(r))/d.logSpan];}
function physicalAnchors(d,A){return Object.fromEntries(Object.entries(A).map(([k,p])=>[k,chartToZ(d,p)]));}
function chartAnchors(d,Z){return Object.fromEntries(Object.entries(Z).map(([k,p])=>[k,toChart(d,p)]));}
function tracingChart(fit,Z,quality=1){
 const radii=Object.values(Z).map(z=>Math.log(Math.hypot(...z)));
 if(radii.some(x=>!Number.isFinite(x)))throw Error('Anchor must be nonzero');
 const outer=Math.max(fit.logOuter,Math.max(...radii)+.025),inner=Math.min(fit.logOuter-fit.logSpan,Math.min(...radii)-.025);
 const logSpan=outer-inner,W=Math.round(Math.min(2400,Math.max(640,fit.W||960)*quality)),H=Math.round(Math.min(2600,Math.max(480,(fit.H||960)*logSpan/fit.logSpan)*quality));
 const d={...fit,logOuter:outer,logSpan,W,H};for(const p of Object.values(chartAnchors(d,Z)))if(p[0]<0||p[0]>1)throw Error('Anchor outside the fitted angular domain; use the original fundamental sector');
 return d;
}
function alphaAxis(Z,alpha){const a=Math.abs(alpha);if(!(a>1))return null;const L=Z.L,R=Z.R;return {factor:a,points:[0,1,2,3,4].map(k=>({generation:k,L:mul(L,a**(-k)),R:mul(R,a**(-k))})),radialLogStep:Math.log(a)};}
function iterate(model,q){const s=model.recipe.source,d={...s,a:s.angleCenter};return model.lookup(q,8).map(p=>{const [x,y]=p.z,z=[x*x-y*y+s.c,2*x*y],r=Math.hypot(...z);if(!r)return {...p,nextZ:z,next:null};const a=Math.atan2(Math.sin(Math.atan2(z[1],z[0])-d.a),Math.cos(Math.atan2(z[1],z[0])-d.a)),v=[a/d.angleSpan+.5,(d.logOuter-Math.log(r))/d.logSpan],i=model.region(v);return {...p,nextZ:z,next:i<0?null:model.map(i,v,8)};});}
return {labels,keys,defaults,snap,trace,paths,tracePartial,traceValleys,valleyField,inside,build,chartToZ,orbit,evaluate,fromRecipe,iterate,seamReport,toChart,physicalAnchors,chartAnchors,tracingChart,alphaAxis};
});

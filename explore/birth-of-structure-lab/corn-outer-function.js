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

// Directional continuation on the numerical sensitivity field. The old
// endpoint router remains available for reproducing earlier experiments,
// but is never used as a fallback by the new live tracer.
function valleyField(d){
 const {W,H}=d,N=W*H,dx=(d.angleSpan||1)/W,dy=(d.logSpan||1)/H,h=Math.max(dx,dy);
 const mask=new Uint8Array(N);let field=new Float32Array(N);
 for(let i=0;i<N;i++){mask[i]=valid(d,i)?1:0;field[i]=mask[i]?d.S[i]:NaN;}
 // Local smoothing on contiguous valid samples only. No smoothing through black.
 function smooth(a,axis,r){const b=new Float32Array(N);b.fill(NaN);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!mask[i])continue;let v=a[i],w=1;for(const sign of [-1,1])for(let k=1;k<=r;k++){const X=x+(axis===0?sign*k:0),Y=y+(axis===1?sign*k:0),j=Y*W+X;if(X<0||X>=W||Y<0||Y>=H||!mask[j])break;const weight=Math.exp(-2*(k/r)**2);v+=weight*a[j];w+=weight;}b[i]=v/w;}return b;}
 const scales=[2,5,10].map(k=>{const rx=Math.min(28,Math.max(1,Math.round(k*h/dx))),ry=Math.min(28,Math.max(1,Math.round(k*h/dy)));return smooth(smooth(field,0,rx),1,ry);});
 const cache=new Map();
 function jet(x,y){
  const i=y*W+x;if(cache.has(i))return cache.get(i);let result=null;
  if(x>0&&x<W-1&&y>0&&y<H-1&&mask[i]&&mask[i-1]&&mask[i+1]&&mask[i-W]&&mask[i+W]&&mask[i-W-1]&&mask[i-W+1]&&mask[i+W-1]&&mask[i+W+1]){
   // Choose the most coherent positive-curvature direction across scales.
   for(let s=0;s<scales.length;s++){const f=scales[s],c=f[i],l=f[i-1],r=f[i+1],u=f[i-W],b=f[i+W],gx=(r-l)/(2*dx),gy=(b-u)/(2*dy),xx=(l+r-2*c)/(dx*dx),yy=(u+b-2*c)/(dy*dy),xy=(f[i+W+1]-f[i+W-1]-f[i-W+1]+f[i-W-1])/(4*dx*dy);
    const sep=Math.hypot(xx-yy,2*xy),hi=(xx+yy+sep)/2,lo=(xx+yy-sep)/2;if(!(hi>1e-9&&sep>1e-9))continue;
    const a=.5*Math.atan2(2*xy,xx-yy),normal=[Math.cos(a),Math.sin(a)],tangent=[-normal[1],normal[0]],confidence=sep/Math.max(1e-9,Math.abs(hi)+Math.abs(lo)),offset=(gx*normal[0]+gy*normal[1])/hi;
    // Normal Newton correction is measured in actual chart units.
    const merit=(1+.3*s)*confidence/(1+Math.abs(offset)/(h*(2+s*2)));
    if(!result||merit>result.merit)result={normal,tangent,confidence,offset,merit,scale:s,value:c};
   }
  }
  cache.set(i,result);return result;
 }
 function clearSegment(x,y,X,Y){for(let k=Math.min(x,X);k<=Math.max(x,X);k++)if(!mask[y*W+k]||!mask[Y*W+k])return false;return true;}
 return {dx,dy,h,mask,jet,clearSegment};
}
// A beam of local predictor/corrector continuations preserves alternatives at
// ambiguous forks. No attraction to a straight anchor chord or terminal x.
// The guides select initial orientation and a radial stopping level; for L/R
// only, the endpoint must also be near the selected guide before assembly.
function followValley(d,F,start,guide,kind){
 const {W,H}=d,{dx,dy,h,mask,jet,clearSegment}=F,dir=Math.sign(guide[1]-start[1]),rows=Math.abs(guide[1]-start[1]);
 if(!dir)return {curve:null,accepted:false,reason:'guide has the same radial level as T'};
 const unit=v=>{const n=norm(v);return n?mul(v,1/n):[0,dir];},initial=unit([(guide[0]-start[0])*dx,(guide[1]-start[1])*dy]);
 const side=kind==='L'?-1:kind==='R'?1:0,heading=kind==='U'?[0,dir]:initial;
 let beam=[{x:start[0],y:start[1],v:heading,cost:0,prev:null,support:0,steps:0}],best=beam[0],completed=false;
 const maxJump=Math.min(36,Math.max(3,Math.ceil(4*dy/dx)+2)),beamWidth=64;
 for(let j=1;j<=rows;j++){
  const y=start[1]+dir*j,byX=new Map();
  for(const p of beam){
   // The previous direction predicts continuation; a Hessian normal step
   // corrects that prediction rather than steering toward the guide.
   const old=jet(p.x,p.y),slope=p.v[0]/Math.max(.18,Math.abs(p.v[1])),predict=p.x+slope*dy/dx;
   let correction=0;if(old)correction=clamp(-old.offset*old.normal[0]/dx,-2,2);
   for(let x=Math.max(1,p.x-maxJump);x<=Math.min(W-2,p.x+maxJump);x++){
    if(!mask[y*W+x]||!clearSegment(p.x,p.y,x,y))continue;
    if(side&&j<=Math.min(rows,Math.max(4,Math.round(.03*H)))&&side*(x-start[0])<0)continue;
    const v=unit([(x-p.x)*dx,dir*dy]),turn=dot(v,p.v);if(turn<.10)continue;
    let q=jet(x,y),terminal=false;if(!q||q.confidence<.12){if(rows-j>2||!old||turn<.8)continue;terminal=true;q={...old,confidence:0,offset:0,value:d.S[y*W+x]};}
    const align=Math.abs(dot(v,q.tangent)),normalResidual=Math.min(4,Math.abs(q.offset)/(h*(2+2*q.scale)));
    if(align<.28)continue;
    const stepCost=3.5*(1-align)**2+1.25*(1-turn)**2+.65*normalResidual+.40*(1-q.confidence)+.08*q.value+.08*Math.min(9,((x-predict-correction)/Math.max(1,maxJump/2))**2);
    const node={x,y,v,cost:p.cost+stepCost+(terminal?3:0),prev:p,support:p.support+(terminal?0:Math.min(1,q.confidence/(1+normalResidual))),steps:j,terminal:(p.terminal||0)+(terminal?1:0)};
    const key=x+':'+Math.round(v[0]*4);if(!byX.has(key)||byX.get(key).cost>node.cost)byX.set(key,node);
   }
  }
  if(!byX.size)break;
  const candidates=[...byX.values()].sort((a,b)=>a.cost-b.cost),next=[],occupancy=new Map();
  for(const q of candidates){const k=Math.floor(q.x/Math.max(2,Math.round(h/dx)*2)),n=occupancy.get(k)||0;if(n>=1)continue;next.push(q);occupancy.set(k,n+1);if(next.length>=beamWidth)break;}
  beam=next;best=beam[0];if(j===rows)completed=true;
 }
 const tolerance=Math.max(5,Math.ceil(.02*W));
 if(completed&&kind!=='U'){const near=beam.filter(p=>Math.abs(p.x-guide[0])<=tolerance);if(near.length)best=near[0];}
 const missingRows=rows-best.steps,nearTip=kind!=='U'&&missingRows<=2&&best.steps>0&&Math.abs(best.x-guide[0])<=tolerance;
 const accepted=kind==='U'?completed:nearTip;
 const curve=[];for(let p=best;p;p=p.prev)curve.push([(p.x+.5)/W,(p.y+.5)/H]);curve.reverse();
 return {curve:curve.length>1?curve:null,accepted,reason:accepted?'':completed?'valley reaches the radial level away from selected '+kind:'lost resolved valley direction before '+kind,coverage:best.steps/rows,confidence:best.steps?best.support/best.steps:0,endpointError:Math.abs(best.x-guide[0])/W,terminalSteps:best.terminal||0,missingRows};
}
function cascadePaths(d,A,width=.13,onProgress=()=>{}){
 const F=valleyField(d),radius=Math.max(9,Math.ceil(Math.max(d.W,d.H)*.04)),p={},anchors={},curves={},errors={},diagnostics={};
 for(const k of ['T','L','R','U']){p[k]=snap(d,A[k],radius);if(p[k])anchors[k]=[(p[k][0]+.5)/d.W,(p[k][1]+.5)/d.H];else errors[k]='no resolved sample near '+k;}
 for(const k of ['L','R','U']){
  // U is a radial stopping guide, not an endpoint attraction. A black U
  // may still define a valid stopping level if the cascade reaches it.
  const guide=k==='U'?[Math.round(A.U[0]*(d.W-1)),Math.round(A.U[1]*(d.H-1))]:p[k];
  if(!p.T||!guide){errors[k]=errors[k]||'T is not resolved';onProgress(k);continue;}
  const t=followValley(d,F,p.T,guide,k);diagnostics[k]={accepted:t.accepted,coverage:t.coverage,confidence:t.confidence,endpointError:t.endpointError,terminalSteps:t.terminalSteps,missingRows:t.missingRows};
  if(t.curve){curves[k]=t.curve;anchors[k]=t.curve.at(-1);}
  if(!t.accepted)errors[k]=t.reason;else delete errors[k];onProgress(k);
 }
 return {anchors,curves,errors,diagnostics,method:'masked-multiscale-hessian-continuation',complete:['L','R','U'].every(k=>diagnostics[k]?.accepted),snapRadius:radius};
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
function fromRecipe(r){if(r?.type!=='corn-outer-edge-field'||r.version!==1)throw Error('Unsupported field recipe');const s=r.source,d={...s,a:s.angleCenter,W:1,H:1};const m=build(d,{anchors:r.anchors,curves:r.curves,bottom:r.critical.bottom});for(const k of ['physicalAnchors','traceResolution','alphaReference','traceDiagnostics','traceMethod'])if(r[k])m.recipe[k]=r[k];return m;}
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
return {labels,keys,defaults,snap,trace,paths,tracePartial,valleyField,followValley,cascadePaths,inside,build,chartToZ,orbit,evaluate,fromRecipe,iterate,seamReport,toChart,physicalAnchors,chartAnchors,tracingChart,alphaAxis};
});

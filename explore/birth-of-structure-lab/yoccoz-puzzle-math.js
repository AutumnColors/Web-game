/* Yoccoz puzzle for f(z) = z^2 + i (phase 1).
   Exact part: every landing point of the depth-n graph is a class of three external angles k/D,
   with D = 7 * 2^14, refined by exact integer pullback. No geometry decides combinatorics.
   Numerical part: external-ray tracing (Newton on f^m) and per-point external angle / Green potential,
   using the two critical rays (1/12, 7/12) to choose inverse branches. Results carry their labels. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.YoccozPuzzleMath=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';

/* ---------- parameter: c = i (phase 1 only) ---------- */
const C={re:0,im:1};
const MAX_DEPTH=12;
const D=7*2**14;                          // common denominator of all graph angles up to depth 13
const BASE=[D/7,2*D/7,4*D/7];             // rays 1/7, 2/7, 4/7 landing at alpha
const CRIT=[{p:1,q:12},{p:7,q:12}];       // rays landing at the critical point 0
const CRITICAL_ADDRESS={p:1,q:12};        // address used for the critical point
const sqrt=Math.sqrt;

function alpha(){
  // alpha = (1 - sqrt(1 - 4c)) / 2, principal root
  const ar=1-4*C.re, ai=-4*C.im, m=Math.hypot(ar,ai);
  let sr=sqrt((m+ar)/2), si=sqrt((m-ar)/2); if(ai<0) si=-si;
  return {re:(1-sr)/2, im:-si/2};
}

/* ---------- exact angles ---------- */
const mod=(a,b)=>((a%b)+b)%b;
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a;};
function reduce(p,q){p=mod(p,q);const g=gcd(p,q)||1;return {p:p/g,q:q/g};}
function label(k){const r=reduce(k,D);return r.p+'/'+r.q;}
function fracLabel(a){return a.p+'/'+a.q;}
// exact half-circle H = (1/12, 7/12) cut by the critical rays:  D < 12k < 7D
const inH=k=>12*k>D && 12*k<7*D;

/* depth-n classes, cached. A class is a sorted triple of integers k (angle k/D). */
const classCache=[[Object.freeze([...BASE])]];
function classes(n){
  checkDepth(n);
  for(let d=classCache.length;d<=n;d++){
    const seen=new Map();
    for(const K of classCache[d-1]){
      const pre=[];for(const k of K){if(k%2)throw Error('denominator exhausted');pre.push(k/2,k/2+D/2);}
      for(const side of [pre.filter(inH),pre.filter(k=>!inH(k))]){
        if(side.length!==3)throw Error('pullback did not split 3 + 3');
        const t=Object.freeze(side.sort((a,b)=>a-b));seen.set(t.join(','),t);
      }
    }
    classCache[d]=[...seen.values()];
  }
  return classCache[n];
}
function checkDepth(n){if(!Number.isInteger(n)||n<0||n>MAX_DEPTH)throw RangeError('depth must be an integer 0..'+MAX_DEPTH);}
const keyOf=K=>K.join(',');

/* ---------- pieces at depth n (exact) ----------
   Angles sorted: a_0 < ... < a_{m-1}. Gap i = (a_i, a_{i+1}) (last gap wraps through 0).
   Gaps in one piece: crossing the landing point of a class joins the gap ending at x
   with the gap starting at the class angle preceding x (cyclically). Union-find gives pieces. */
const pieceCache=[];
function pieces(n){
  checkDepth(n);
  if(pieceCache[n])return pieceCache[n];
  const cl=classes(n),angles=[],owner=new Map();
  cl.forEach((K,ci)=>K.forEach(k=>{angles.push(k);owner.set(k,ci);}));
  angles.sort((a,b)=>a-b);
  const m=angles.length,index=new Map(angles.map((k,i)=>[k,i]));
  const parent=Array.from({length:m},(_,i)=>i);
  const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[a]=b;};
  for(const K of cl)for(let j=0;j<3;j++){
    const x=K[j],prev=K[(j+2)%3];
    const gapEnding=mod(index.get(x)-1,m), gapStarting=index.get(prev);
    union(gapEnding,gapStarting);
  }
  const rootId=new Map(),gapPiece=new Int32Array(m),list=[];
  for(let i=0;i<m;i++){const r=find(i);if(!rootId.has(r)){rootId.set(r,list.length);list.push({id:list.length,gaps:[]});}
    const id=rootId.get(r);gapPiece[i]=id;list[id].gaps.push(i);}
  for(const P of list){
    const b=new Set();for(const g of P.gaps){b.add(owner.get(angles[g]));b.add(owner.get(angles[(g+1)%m]));}
    P.boundary=[...b].map(ci=>cl[ci]).sort((A,B)=>A[0]-B[0]);
    P.boundaryKeys=new Set(P.boundary.map(keyOf));
    P.arcs=mergeArcs(P.gaps.map(g=>[angles[g],angles[(g+1)%m]]));
  }
  const res={depth:n,angles,owner,classes:cl,gapPiece,pieces:list,anglesFloat:Float64Array.from(angles,k=>k/D)};
  pieceCache[n]=res;return res;
}
// merge open gaps that share endpoints only when no ray separates them: gaps of one piece that are adjacent
// on the circle are still separated by a ray, so arcs are reported gap-merged only for display of the angle set.
function mergeArcs(arcs){
  // A piece's angle set at the equipotential = union of its gaps. Adjacent gaps of the same piece cannot occur
  // (a ray always separates neighbours), so the gaps themselves are the maximal intervals.
  return arcs.slice().sort((a,b)=>a[0]-b[0]);
}

/* address: exact {p,q} or a float in [0,1). Returns gap index, or {onGraph} when it equals a graph angle. */
function locate(n,addr){
  const P=pieces(n),A=P.angles,m=A.length;
  const cmp=(k)=>{ // sign of k/D - addr
    if(typeof addr==='number'){const v=k/D-addr;return v<0?-1:v>0?1:0;}
    const l=k*addr.q, r=addr.p*D; return l<r?-1:l>r?1:0;
  };
  let lo=0,hi=m-1;
  if(cmp(A[0])>0||cmp(A[m-1])<0)return {gap:m-1};      // wraps through 0
  while(lo<hi){const mid=(lo+hi+1)>>1;if(cmp(A[mid])<=0)lo=mid;else hi=mid-1;}
  if(cmp(A[lo])===0)return {onGraph:true,angle:A[lo],class:P.classes[P.owner.get(A[lo])]};
  return {gap:lo};
}
function pieceOf(n,addr){
  const loc=locate(n,addr);if(loc.onGraph)return loc;
  const P=pieces(n);return {piece:P.pieces[P.gapPiece[loc.gap]],gap:loc.gap};
}
function confidentPiece(n,theta,u){
  const a=locate(n,mod(theta-u,1)),b=locate(n,mod(theta+u,1));
  if(a.onGraph||b.onGraph||a.gap!==b.gap)return null;
  if(2*u>=1)return null;
  const P=pieces(n);return P.pieces[P.gapPiece[a.gap]];
}
function doubleAddr(addr,t=1){
  if(typeof addr==='number'){let a=addr;for(let i=0;i<t;i++)a=(2*a)%1;return a;}
  return reduce(addr.p*2**t,addr.q);
}

/* nest of the point with this address, depth 0..n (exact for an exact address) */
function nest(n,addr=CRITICAL_ADDRESS){
  const out=[];let prev=null;
  for(let d=0;d<=n;d++){
    const r=pieceOf(d,addr);
    if(r.onGraph){out.push({depth:d,onGraph:true,class:r.class});prev=null;continue;}
    const P=r.piece;let annulus=null;
    if(prev){let shared=null;for(const k of P.boundaryKeys)if(prev.boundaryKeys.has(k)){shared=k;break;}
      annulus=shared?{degenerate:true,shared:shared.split(',').map(Number)}:{degenerate:false};}
    out.push({depth:d,pieceId:P.id,boundary:P.boundary,arcs:P.arcs,annulus});
    prev=P;
  }
  return out;
}
// depth-0 piece names S1 = (1/7,2/7), S2 = (2/7,4/7), S3 = (4/7,8/7)
function depth0Name(addr){
  const r=locate(0,addr);if(r.onGraph)return 'graph';
  return ['S1','S2','S3'][r.gap];          // gaps (1/7,2/7), (2/7,4/7), (4/7,1/7) through 0
}
// exact image check: doubling the child's arcs gives the target's arcs (covered `degree` times)
function imageArcs(arcs){
  return arcs.map(([a,b])=>[mod(2*a,D),mod(2*b,D)]);
}
function arcLength(a,b){return mod(b-a,D)||D;}

/* ---------- numerical: rays ---------- */
// Newton on F(z) = f^m(z) - exp(2^m (G + 2 pi i theta)), with 2^m G >= log R.
const LOG_R=Math.log(100),TARGET_LOG=Math.log(1e10);   // start radius; Newton target radius (phi(w) = w + O(1/w))
function traceRay(theta,opts={},level=0){
  const r=traceRayDirect(theta,opts);
  if(r.complete||level>=8)return r;
  // Newton loses conditioning where (f^m)' is small (near the critical point): pull back the ray 2*theta instead.
  const g=opts.gMax??LOG_R,parent=traceRay(mod(2*theta,1),{...opts,gMax:Math.min(LOG_R,2*g),gMin:2*(opts.gMin??LOG_R*2**-34)},level+1);
  if(!parent.complete)return r;
  const pts=[];let prev=null;
  for(const w of parent.points){
    const ar=w.re-C.re,ai=w.im-C.im,m=Math.hypot(ar,ai);
    let sr=Math.sqrt((m+ar)/2),si=Math.sqrt((m-ar)/2);if(ai<0)si=-si;
    let choose;
    if(!prev){const a=2*Math.PI*theta;choose=(sr*Math.cos(a)+si*Math.sin(a))>=0?1:-1;}
    else choose=((sr-prev.re)**2+(si-prev.im)**2)<=((sr+prev.re)**2+(si+prev.im)**2)?1:-1;
    const z={re:choose*sr,im:choose*si,g:w.g/2};
    if(z.g<=g)pts.push(z);prev=z;
  }
  return {points:pts,complete:true,pulledBack:level+1};
}
function traceRayDirect(theta,{gMax=LOG_R,gMin=LOG_R*2**-34,steps=8}={}){
  // theta in turns (float). Returns points from gMax inward: {re,im,g}
  const pts=[];let zr=Math.exp(LOG_R)*Math.cos(2*Math.PI*theta),zi=Math.exp(LOG_R)*Math.sin(2*Math.PI*theta);
  const total=Math.ceil(Math.log2(LOG_R/gMin)*steps);
  for(let k=1;k<=total;k++){
    const g=LOG_R*2**(-k/steps);
    let m=0;while(g*2**m<TARGET_LOG)m++;
    const tr=Math.exp(g*2**m),ta=2*Math.PI*mod(theta*2**m,1);
    const Tr=tr*Math.cos(ta),Ti=tr*Math.sin(ta);
    let ok=false;
    for(let it=0;it<40;it++){
      let wr=zr,wi=zi,dr=1,di=0;
      for(let j=0;j<m;j++){const ndr=2*(wr*dr-wi*di),ndi=2*(wr*di+wi*dr);dr=ndr;di=ndi;const nwr=wr*wr-wi*wi+C.re;wi=2*wr*wi+C.im;wr=nwr;}
      const fr=wr-Tr,fi=wi-Ti,den=dr*dr+di*di;if(!(den>0))break;
      const sr=(fr*dr+fi*di)/den,si=(fi*dr-fr*di)/den;
      zr-=sr;zi-=si;
      if(Math.hypot(sr,si)<1e-15*(1+Math.hypot(zr,zi))){ok=true;break;}
    }
    if(!ok||!Number.isFinite(zr)||!Number.isFinite(zi))return {points:pts,complete:false};
    if(g<=gMax)pts.push({re:zr,im:zi,g});
  }
  return {points:pts,complete:true};
}

/* ---------- numerical: external angle and Green potential of a point ----------
   theta_K from the convergent Bottcher product once |z_K| > 3 (|c / z^2| < 1/9, principal branches valid);
   earlier angles by halving, the branch chosen by which side of the critical rays z_k lies on:
   z_k in region A (bounded by rays 1/12 and 7/12, containing angles in H)  <=>  theta_k in H. */
const SAFE_R=3,ESC=1e8,NEAR_FRACTION=.05,BASE_UNCERTAINTY=1e-12;
function buildSideTest({res=1024,extent=SAFE_R,traceSteps=32}={}){
  const r1=traceRay(1/12,{steps:traceSteps}),r2=traceRay(7/12,{steps:traceSteps});
  const innermost=Math.max(Math.hypot(r1.points.at(-1).re,r1.points.at(-1).im),Math.hypot(r2.points.at(-1).re,r2.points.at(-1).im));
  if(!r1.complete||!r2.complete)throw Error('critical rays did not trace');
  // polygon: 0 -> ray 1/12 outward -> arc ccw at radius ~100 -> ray 7/12 inward -> 0
  const poly=[[0,0]];
  for(let i=r1.points.length-1;i>=0;i--)poly.push([r1.points[i].re,r1.points[i].im]);
  const o1=Math.atan2(r1.points[0].im,r1.points[0].re),o2=Math.atan2(r2.points[0].im,r2.points[0].re),R=Math.exp(LOG_R)*1.5;
  let a1=o1,a2=o2;while(a2<a1)a2+=2*Math.PI;
  for(let j=0;j<=64;j++){const a=a1+(a2-a1)*j/64;poly.push([R*Math.cos(a),R*Math.sin(a)]);}
  for(const p of r2.points)poly.push([p.re,p.im]);
  poly.push([0,0]);
  const xs=Float64Array.from(poly,p=>p[0]),ys=Float64Array.from(poly,p=>p[1]),V=poly.length;
  function inside(x,y){let c=false;for(let i=0,j=V-1;i<V;j=i++){const yi=ys[i],yj=ys[j];if((yi>y)!==(yj>y)){const xi=xs[i]+(y-yi)*(xs[j]-xs[i])/(yj-yi);if(x<xi)c=!c;}}return c;}
  // raster mask with an ambiguity band around the polygon edges
  const cell=2*extent/res,mask=new Uint8Array(res*res);// 0 outside, 1 inside, 2 ambiguous
  for(let row=0;row<res;row++){
    const y=-extent+(row+.5)*cell,cuts=[];
    for(let i=0,j=V-1;i<V;j=i++){const yi=ys[i],yj=ys[j];if((yi>y)!==(yj>y))cuts.push(xs[i]+(y-yi)*(xs[j]-xs[i])/(yj-yi));}
    cuts.sort((a,b)=>a-b);
    for(let t=0;t+1<cuts.length;t+=2){
      const c0=Math.max(0,Math.ceil((cuts[t]+extent)/cell-.5)),c1=Math.min(res-1,Math.floor((cuts[t+1]+extent)/cell-.5));
      for(let col=c0;col<=c1;col++)mask[row*res+col]=1;
    }
  }
  for(let i=0;i+1<V;i++){
    const ax=xs[i],ay=ys[i],bx=xs[i+1],by=ys[i+1],len=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.ceil(2*len/cell));
    if(Math.max(Math.abs(ax),Math.abs(ay))>extent+2&&Math.max(Math.abs(bx),Math.abs(by))>extent+2)continue;
    for(let s=0;s<=n;s++){const x=ax+(bx-ax)*s/n,y=ay+(by-ay)*s/n;const cc=Math.floor((x+extent)/cell),rr=Math.floor((y+extent)/cell);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const q=rr+dy,p=cc+dx;if(q>=0&&q<res&&p>=0&&p<res)mask[q*res+p]=2;}}
  }
  // distance to the polygon relative to the local segment length; the polyline is a chord approximation
  function nearPolygon(x,y){
    if(Math.hypot(x,y)<=2*innermost)return true;           // the last chord to 0 is not traced
    for(let i=0;i+1<V;i++){const ax=xs[i],ay=ys[i],dx=xs[i+1]-ax,dy=ys[i+1]-ay,L2=dx*dx+dy*dy;
      const t=L2?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L2)):0,d=Math.hypot(x-ax-t*dx,y-ay-t*dy);
      if(d<=NEAR_FRACTION*Math.sqrt(L2)+1e-13)return true;}
    return false;
  }
  // returns 0 outside, 1 inside, plus 2 when the branch cannot be trusted
  function side(x,y){
    const cc=Math.floor((x+extent)/cell),rr=Math.floor((y+extent)/cell);
    const v=(cc<0||rr<0||cc>=res||rr>=res)?2:mask[rr*res+cc];
    if(v!==2)return v;
    return (inside(x,y)?1:0)|(nearPolygon(x,y)?2:0);
  }
  return {side,inside,polygon:poly,mask,res,extent};
}

function makeClassifier(sideTest,{maxIter=2000}={}){
  const orbit=new Float64Array(2*(maxIter+1));
  return function classify(x,y){
    let zr=x,zi=y,dr=1,di=0,k=0;
    orbit[0]=zr;orbit[1]=zi;
    while(zr*zr+zi*zi<=SAFE_R*SAFE_R){
      if(k>=maxIter)return {escaped:false};
      const ndr=2*(zr*dr-zi*di),ndi=2*(zr*di+zi*dr);dr=ndr;di=ndi;
      const nr=zr*zr-zi*zi+C.re;zi=2*zr*zi+C.im;zr=nr;k++;
      orbit[2*k]=zr;orbit[2*k+1]=zi;
    }
    const K=k;
    // Bottcher product from step K: arg phi(z_K) = arg z_K + sum 2^-(j-K+1) arg(1 + c/z_j^2)
    let arg=Math.atan2(zi,zr),w=.5,j=0,lr=zr,li=zi;
    while(lr*lr+li*li<ESC*ESC&&j<60){
      const r2=lr*lr-li*li,i2=2*lr*li,den=r2*r2+i2*i2;
      const qr=1+(C.re*r2+C.im*i2)/den,qi=(C.im*r2-C.re*i2)/den;
      arg+=w*Math.atan2(qi,qr);w*=.5;
      const ndr=2*(lr*dr-li*di),ndi=2*(lr*di+li*dr);dr=ndr;di=ndi;
      lr=r2+C.re;li=i2+C.im;j++;
    }
    const mag=Math.hypot(lr,li),G=Math.log(mag)/2**(K+j),de=mag*Math.log(mag)/Math.hypot(dr,di);
    let theta=mod(arg/(2*Math.PI),1),u=BASE_UNCERTAINTY;
    for(let s=K-1;s>=0;s--){
      const t1=theta/2,t2=t1+.5,code=sideTest.side(orbit[2*s],orbit[2*s+1]),inA=(code&1)===1;
      if(code&2)u=Math.max(u/2,2**-(s+1));else u/=2;
      const h1=t1>1/12&&t1<7/12;
      theta=(inA===h1)?t1:t2;
    }
    return {escaped:true,G,theta,de,steps:K,uncertainty:Math.max(u,BASE_UNCERTAINTY)};
  };
}

return {C,D,MAX_DEPTH,BASE,CRIT,CRITICAL_ADDRESS,alpha,reduce,label,fracLabel,inH,classes,pieces,locate,pieceOf,confidentPiece,doubleAddr,nest,depth0Name,imageArcs,arcLength,keyOf,traceRay,buildSideTest,makeClassifier,LOG_R};
});

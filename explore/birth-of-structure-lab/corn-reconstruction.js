/* Corn Valley reconstruction v2. The source is a settled native log-polar scalar field.
 * The extracted ridge network and the proposed axis are finite-resolution observations,
 * not certified Julia branches. Exact conjugation is distinct from chart reflection. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornReconstruction=api;})(typeof globalThis!=='undefined'?globalThis:this,function reconstruction(){
  const stages=['reference','anchor','potential','unwrap','families','conjugate','reflect','normalize','connect'];
  const labels={reference:'Logistic reference',anchor:'Find axis · sensitivity',potential:'Transfer axis · Green potential',unwrap:'Unwrap axis',families:'Separate families',conjugate:'Conjugate regions',reflect:'Reflect cascade',normalize:'Alpha registration',connect:'Aligned picture',residual:'Residual mismatch',gamma:'Gamma diagnostic'};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
  const quantile=(v,q)=>{if(!v.length)return NaN;const a=Array.from(v).sort((a,b)=>a-b);return a[Math.floor(q*(a.length-1))]};
  function validate(g){
    if(!(g.W>2&&g.H>2&&g.angleSpan>0&&g.logSpan>0&&Number.isFinite(g.a)&&Number.isFinite(g.logOuter)&&g.T?.length===g.W*g.H&&g.rgba?.length===4*g.W*g.H))throw Error('A settled rectangular log-polar field is required');
  }
  function chartToZ(g,x,y){
    const a=g.a+g.angleSpan*(x-.5),r=Math.exp(g.logOuter-g.logSpan*y);
    return [r*Math.cos(a),r*Math.sin(a)];
  }
  function zToChart(g,z){
    const r=Math.hypot(...z);if(!(r>0))return null;
    const a=Math.atan2(Math.sin(Math.atan2(z[1],z[0])-g.a),Math.cos(Math.atan2(z[1],z[0])-g.a));
    return [a/g.angleSpan+.5,(g.logOuter-Math.log(r))/g.logSpan];
  }
  function at(g,x,y){if(x<0||x>=1||y<0||y>=1)return -1;return Math.floor(y*g.H)*g.W+Math.floor(x*g.W)}
  function scalar(g,i){
    if(i<0)return NaN;
    if(g.T[i]===65535)return 0; // unresolved escape mask, not a proof of interior
    return Number.isFinite(g.S?.[i])?Math.max(0,g.S[i]):Math.max(0,g.T[i]+(Number.isFinite(g.F?.[i])?g.F[i]:0));
  }
  function grid(g,W=160,H=224){
    validate(g);const V=new Float64Array(W*H);
    // Area-average the live numerical field, not a palette or screenshot.
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      let sum=0,n=0;
      const xa=Math.floor(x*g.W/W),xb=Math.min(g.W,Math.max(xa+1,Math.ceil((x+1)*g.W/W))),ya=Math.floor(y*g.H/H),yb=Math.min(g.H,Math.max(ya+1,Math.ceil((y+1)*g.H/H)));
      for(let j=ya;j<yb;j++)for(let i=xa;i<xb;i++){const v=scalar(g,j*g.W+i);if(Number.isFinite(v)){sum+=v;n++}}
      V[y*W+x]=n?sum/n:0;
    }
    const lo=quantile(V,.06),hi=quantile(V,.94);
    for(let i=0;i<V.length;i++)V[i]=clamp((V[i]-lo)/Math.max(hi-lo,1e-12),0,1);
    return {W,H,V,lo,hi};
  }
  function blur(v,W,H,r){
    const a=new Float64Array(v.length),b=new Float64Array(v.length);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,n=0;for(let j=Math.max(0,x-r);j<=Math.min(W-1,x+r);j++){s+=v[y*W+j];n++}a[y*W+x]=s/n}
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,n=0;for(let j=Math.max(0,y-r);j<=Math.min(H-1,y+r);j++){s+=a[j*W+x];n++}b[y*W+x]=s/n}
    return b;
  }
  function findAxis(g,offset=0,pins=[],alphaMagnitude=null,logSpan=null){
    const {W,H,V}=g,B=blur(V,W,H,3),r=Math.max(6,Math.round(W*.085)),scores=new Float64Array(W*H),prev=new Float64Array(W),back=new Int16Array(W*H);
    prev.fill(-Infinity);let bestScore=0;const xmin=r+2,xmax=W-r-3,guide=new Map(pins.filter(p=>Number.isFinite(p.x+p.y)).map(p=>[clamp(Math.floor(p.y*H),0,H-1),clamp(p.x,(xmin+.5)/W,(xmax+.5)/W)]));
    // For real quadratic scaling, the sign of alpha is equivalent to z -> -z
    // for sensitivity magnitude and escape time. Compare at equal angle and
    // radial offsets ln|alpha|, not at an assumed angular direction.
    for(let y=0;y<H;y++)for(let x=xmin;x<=xmax;x++){const k=y*W+x;scores[k]=Math.max(0,Math.min(B[k-r],B[k+r])-B[k]);bestScore=Math.max(bestScore,scores[k]);}
    const shift=alphaMagnitude>1&&logSpan>0?Math.log(alphaMagnitude)/logSpan*H:0;
    const repeated=new Float64Array(W*H),column=new Float64Array(W),counts=new Uint32Array(W);
    const validShift=shift>=2&&shift<=H-2;
    if(validShift)for(let y=0;y<H;y++)for(let x=xmin;x<=xmax;x++){
      const k=y*W+x;let support=0,n=0;
      for(const j of [y-shift,y+shift])if(j>=0&&j<=H-1){const l=Math.floor(j),v=mix(scores[l*W+x],scores[Math.min(H-1,l+1)*W+x],j-l);support+=Math.min(scores[k],v);n++}
      if(n){repeated[k]=support/n;column[x]+=repeated[k];counts[x]++;}
    }
    let bestX=xmin,bestRepeat=0;for(let x=xmin;x<=xmax;x++){const v=counts[x]?column[x]/counts[x]:0;if(v>bestRepeat){bestRepeat=v;bestX=x;}}
    const alphaGuided=validShift&&bestRepeat>.003;
    for(let y=0;y<H;y++){
      const next=new Float64Array(W);next.fill(-Infinity);
      for(let x=xmin;x<=xmax;x++){
        const k=y*W+x,contrast=scores[k]+(alphaGuided?1.5*repeated[k]+.35*(counts[x]?column[x]/counts[x]:0):0);const pin=guide.get(y),penalty=pin===undefined?0:24*Math.abs((x+.5)/W-pin);
        // Prefer a continuous valley with material on both sides; no angle target.
        if(!y){next[x]=contrast-penalty;continue}
        let best=-Infinity,p=x;
        for(let j=Math.max(xmin,x-4);j<=Math.min(xmax,x+4);j++){const value=prev[j]-.035*Math.abs(j-x);if(value>best){best=value;p=j}}
        next[x]=contrast+best-penalty;back[k]=p;
      }
      prev.set(next);
    }
    let x=xmin;for(let j=xmin+1;j<=xmax;j++)if(prev[j]>prev[x])x=j;
    const raw=new Float64Array(H);for(let y=H-1;y>=0;y--){raw[y]=(x+.5)/W;if(y)x=back[y*W+x]}
    const axis=new Float64Array(H);let strength=0;
    for(let y=0;y<H;y++){let s=0,n=0;for(let j=Math.max(0,y-3);j<=Math.min(H-1,y+3);j++){s+=raw[j];n++}axis[y]=clamp((guide.has(y)?raw[y]:s/n)+offset,.04,.96);strength+=scores[y*W+clamp(Math.floor(axis[y]*W),0,W-1)]}
    return {axis,confidence:strength/H,peak:bestScore,resolved:bestScore>.025&&strength/H>.006,manualPins:guide.size,alphaGuided,alphaShift:validShift?shift/H:null,alphaSupport:bestRepeat,alphaColumn:alphaGuided?(bestX+.5)/W:null};
  }
  function axisAt(d,y){const p=clamp(y*d.axis.length-.5,0,d.axis.length-1),i=Math.floor(p);return mix(d.axis[i],d.axis[Math.min(i+1,d.axis.length-1)],p-i)}
  function toST(d,x,y){return {s:y*d.logSpan,t:(x-axisAt(d,y))*d.angleSpan}}
  function fromST(d,s,t){const y=s/d.logSpan;return [axisAt(d,y)+t/d.angleSpan,y]}
  // Cascade reflection and physical conjugation are distinct involutions.
  function transform(p,{reflect=false,conjugate=false,seam=0}={}){
    return {s:reflect?2*seam-p.s:p.s,t:conjugate?-p.t:p.t};
  }
  function conjugateZ(z){return [z[0],-z[1]]}
  function ridge(g,strength=.74){
    const {W,H,V}=g,A=blur(V,W,H,1),B=blur(V,W,H,4),R=new Float64Array(V.length),positive=[];
    for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
      const i=y*W+x;
      // Dark structural troughs and bright ridges are measured in the scalar field.
      // Require contrast across one direction; retain multiscale extrema.
      const a=A[i],v=Math.max(Math.abs(A[i-2]+A[i+2]-2*a),Math.abs(A[i-2*W]+A[i+2*W]-2*a),Math.abs(A[i-W-1]+A[i+W+1]-2*a),Math.abs(A[i-W+1]+A[i+W-1]-2*a));
      const q=Math.max(0,Math.abs(a-B[i])*.75+v*.4);R[i]=q;if(q>.012)positive.push(q);
    }
    const cutoff=Math.max(.018,quantile(positive,strength)||0),mask=new Uint8Array(V.length);
    for(let i=0;i<mask.length;i++)mask[i]=R[i]>=cutoff?1:0;
    // Thin connected extrema to one-pixel paths (Zhang-Suen); no drawn or
    // inferred ancestry, and no artificial joins across missing pixels.
    const neigh=i=>[i-W,i-W+1,i+1,i+W+1,i+W,i+W-1,i-1,i-W-1];
    for(let k=0;k<12;k++){
      let changes=0;
      for(let pass=0;pass<2;pass++){
        const del=[];
        for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
          const i=y*W+x;if(!mask[i])continue;
          const p=neigh(i).map(j=>mask[j]),sum=p.reduce((s,v)=>s+v,0);
          if(sum<2||sum>6)continue;let transitions=0;for(let j=0;j<8;j++)if(!p[j]&&p[(j+1)%8])transitions++;
          if(transitions!==1)continue;
          if(pass===0?(p[0]*p[2]*p[4]||p[2]*p[4]*p[6]):(p[0]*p[2]*p[6]||p[0]*p[4]*p[6]))continue;
          del.push(i);
        }
        for(const i of del)mask[i]=0;changes+=del.length;
      }
      if(!changes)break;
    }
    const seen=new Uint8Array(mask.length),nodes=[],edges=[],components=[];
    for(let i=0;i<mask.length;i++)if(mask[i]&&!seen[i]){
      const q=[i];seen[i]=1;for(let j=0;j<q.length;j++)for(const n of neigh(q[j]))if(mask[n]&&!seen[n]){seen[n]=1;q.push(n)}
      if(q.length<8){for(const j of q)mask[j]=0;continue}
      const id=components.length;components.push(q.length);
      for(const j of q){
        const neighbors=neigh(j).filter(n=>mask[n]);
        nodes.push({i:j,x:(j%W+.5)/W,y:(Math.floor(j/W)+.5)/H,strength:R[j],component:id,degree:neighbors.length});
        for(const n of neighbors)if(n>j)edges.push([j,n]);
      }
    }
    return {W,H,R,mask,nodes,edges,components,cutoff};
  }
  function normalize(d){
    const groups=[[],[]];for(const n of d.ridge.nodes){const p=toST(d,n.x,n.y);groups[p.t<0?0:1].push(p)}
    const stats=groups.map(g=>({count:g.length,width:quantile(g.map(p=>Math.abs(p.t)),.9),outer:quantile(g.map(p=>p.s),.05),inner:quantile(g.map(p=>p.s),.95)}));
    for(const a of stats)a.length=a.inner-a.outer;
    const valid=stats.every(a=>a.count>=12&&a.width>1e-8&&a.length>1e-8);
    const seam=valid?Math.min(...stats.map(a=>a.inner)):d.logSpan;
    const ratio=valid?{s:stats[1].length/stats[0].length,t:stats[1].width/stats[0].width}:{s:1,t:1};
    // Common measured inner anchor, two independent measured scales. No fitted
    // curve, gamma or exact seam equality is imposed.
    return {stats,valid,seam,ratio};
  }
  function build(g,opts={}){
    const q=grid(g),a=findAxis(q,opts.offset||0,opts.pins||[],g.alphaMagnitude,g.logSpan),r=ridge(q,opts.strength??.74);
    const d={...g,...a,ridge:r,scalar:q};d.normalization=normalize(d);d.registration=alphaRegistration(d);return d;
  }
  function joined(d,p,side,{reflect=true,conjugate=true,normalize=true,overlay=false}={}){
    const n=d.normalization,ss=p.s-n.seam,scale=normalize&&n.valid&&side===0?n.ratio:{s:1,t:1};
    let s=ss*scale.s,t=p.t*scale.t;
    if(side===0){if(reflect&&!overlay)s=-s;if(conjugate)t=-t;}
    return {s,t};
  }
  function inverseJoined(d,p,side,opts={}){
    const {reflect=true,conjugate=true,normalize=true,overlay=false}=opts,n=d.normalization,scale=normalize&&n.valid&&side===0?n.ratio:{s:1,t:1};
    return {s:(side===0&&reflect&&!overlay?-p.s:p.s)/scale.s+n.seam,t:(side===0&&conjugate?-p.t:p.t)/scale.t};
  }
  function returnOrbit(z,c,n){
    let [x,y]=z;for(let i=0;i<n;i++){const a=x*x-y*y+c;y=2*x*y;x=a;if(!Number.isFinite(x+y)||x*x+y*y>64)return null}return [x,y];
  }
  function correspondence(d){
    const {W,H,nodes,mask}=d.ridge,lookup=new Map(nodes.map(n=>[n.i,n])),hits=[],used=new Set(),returns=[2,4,8,16,32,64,128];
    const eligible=nodes.filter(n=>n.degree!==2&&Math.abs(toST(d,n.x,n.y).t)>d.angleSpan/W*2),stride=Math.max(1,Math.ceil(eligible.length/420));
    let checked=0;
    for(let j=0;j<eligible.length;j+=stride){
      const n=eligible[j],z=chartToZ(d,n.x,n.y),side=toST(d,n.x,n.y).t<0?0:1;checked++;
      for(const k of returns){
        const w=returnOrbit(z,d.c,k);if(!w)break;
        for(const conj of [false,true]){
          const p=zToChart(d,conj?conjugateZ(w):w);if(!p||p[0]<0||p[0]>=1||p[1]<0||p[1]>=1)continue;
          if((toST(d,...p).t<0?0:1)===side)continue;
          const x=Math.floor(p[0]*W),y=Math.floor(p[1]*H);let best=null,err=2.1;
          for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
            const xx=x+dx,yy=y+dy;if(xx<0||xx>=W||yy<0||yy>=H)continue;const i=yy*W+xx;if(!mask[i])continue;
            const q=lookup.get(i),dist=Math.hypot((q.x-p[0])*W,(q.y-p[1])*H);if(dist<err){best=q;err=dist}
          }
          if(best){const key=n.i+':'+best.i;if(!used.has(key)){used.add(key);hits.push({from:n,to:best,returnTime:k,conjugate:conj,error:err,actual:p})}}
        }
      }
    }
    return {checked,hits:hits.sort((a,b)=>a.error-b.error),tolerance:2.1};
  }
  function residual(d,N=100){
    let sum=0,energy=0,maskMismatch=0,covered=0,total=0;const rows=[];
    if(!d.normalization.valid)return {rows,coverage:0,rms:null,maskError:null};
    const L=Math.max(...d.normalization.stats.map(a=>a.length)),T=d.normalization.stats[1].width;
    for(let j=0;j<N;j++){let e=0,n=0,den=0;for(let i=0;i<N;i++){
      const p={s:-L*(j+.5)/N,t:T*(i+.5)/N},lq=inverseJoined(d,p,0,{overlay:true}),rq=inverseJoined(d,p,1,{overlay:true}),a=fromST(d,lq.s,lq.t),b=fromST(d,rq.s,rq.t);
      total++;const l=at(d,...a),r=at(d,...b);if(l<0||r<0)continue;covered++;
      if((d.T[l]===65535)!==(d.T[r]===65535))maskMismatch++;
      const u=scalar(d,l),v=scalar(d,r);if(!Number.isFinite(u+v))continue;e+=(u-v)**2;den+=u*u+v*v;sum+=(u-v)**2;energy+=u*u+v*v;n++;
    }rows.push({s:-L*(j+.5)/N,error:den>0?Math.sqrt(e/den):null,count:n})}
    return {rows,coverage:covered/Math.max(1,total),rms:energy?Math.sqrt(sum/energy):null,maskError:covered?maskMismatch/covered:null};
  }
  // Signed least-squares ratio between successive normalized return-map
  // residuals. This is a separate diagnostic, not an eigenfunction identification.
  function gamma(c){
    const sample=Array.from({length:81},(_,i)=>[(i%9-4)/5,(Math.floor(i/9)-4)/5]),levels=[4,8,16,32,64,128],maps=[];
    for(const n of levels){
      const s=returnOrbit([0,0],c,n)?.[0];if(!Number.isFinite(s)||Math.abs(s)<1e-12)break;
      maps.push({n,values:sample.map(z=>{const a=returnOrbit(z.map(v=>v*s),c,n);return a?a.map(v=>v/s):null})});
    }
    const diffs=maps.slice(1).map((m,j)=>m.values.map((v,i)=>v&&maps[j].values[i]?v.map((x,k)=>x-maps[j].values[i][k]):null)),out=[];
    for(let j=1;j<diffs.length;j++){let ab=0,aa=0,bb=0,count=0;for(let i=0;i<sample.length;i++){const a=diffs[j-1][i],b=diffs[j][i];if(!a||!b)continue;count++;for(let k=0;k<2;k++){ab+=a[k]*b[k];aa+=a[k]**2;bb+=b[k]**2}}
      const ratio=aa>1e-22?ab/aa:null;out.push({n:levels[j],ratio,coverage:count/sample.length,shapeError:bb>1e-22&&ratio!==null?Math.sqrt(Math.max(0,bb-2*ratio*ab+ratio*ratio*aa)/bb):null})}
    return out;
  }

  // Native engine convention: F=1-log2(log2|z_T|). Return log2 G_T,
  // not G_T itself (which would underflow at deep iteration counts).
  function greenLog2(g,i){
    return i>=0&&g.T[i]!==65535&&Number.isFinite(g.F?.[i])?Math.log2(Math.LN2)+1-g.F[i]-g.T[i]:NaN;
  }
  // A scale registration, not a shape fit: compare measured attachment
  // profiles and choose an integer shift of ln|alpha| or leave unshifted.
  // No width scaling, interpolation across gaps, or gamma.
  function alphaRegistration(d){
    const N=160,L=Math.log(d.alphaMagnitude),profiles=[new Float64Array(N),new Float64Array(N)];
    for(const n of d.ridge.nodes){
      const p=toST(d,n.x,n.y),j=clamp(Math.floor(p.s/d.logSpan*N),0,N-1);
      // Give near-axis branches greater weight, without prescribing their position.
      profiles[p.t<0?0:1][j]+=n.strength*Math.exp(-Math.abs(p.t)/(d.angleSpan*.12));
    }
    const A=profiles.map(p=>blur(p,1,N,2));
    const candidates=[];
    for(const k of Number.isFinite(L)&&L>0?[-2,-1,0,1,2]:[0]){
      const shift=k===0?0:k*L,step=shift/d.logSpan*N;
      let ab=0,aa=0,bb=0,count=0;
      for(let i=0;i<N;i++){
        const j=i-step;if(j<0||j>N-1)continue;
        const l=Math.floor(j),a=mix(A[0][l],A[0][Math.min(N-1,l+1)],j-l),b=A[1][i];
        ab+=a*b;aa+=a*a;bb+=b*b;count++;
      }
      const coverage=count/N,similarity=aa>0&&bb>0?ab/Math.sqrt(aa*bb):0;
      candidates.push({k,shift,coverage,similarity,score:similarity*coverage});
    }
    const zero=candidates.find(q=>q.k===0),best=candidates.filter(q=>q.coverage>=.55).sort((a,b)=>b.score-a.score||Math.abs(a.k)-Math.abs(b.k))[0]||zero;
    const chosen=best.score>zero.score+.015?best:zero;
    return {...chosen,candidates,spacing:Number.isFinite(L)?L:null,seam:d.logSpan+Math.max(0,chosen.shift)};
  }
  function aligned(d,p,side,{reflect=true,conjugate=true,normalize=true,overlay=false}={}){
    const shift=normalize&&side===0?d.registration.shift:0,seam=normalize?d.registration.seam:d.logSpan;
    const u=p.s+shift-seam;
    return {s:side===0&&reflect&&!overlay?-u:u,t:side===0&&conjugate?-p.t:p.t};
  }
  function inverseAligned(d,p,side,{reflect=true,conjugate=true,normalize=true,overlay=false}={}){
    const shift=normalize&&side===0?d.registration.shift:0,seam=normalize?d.registration.seam:d.logSpan;
    return {s:(side===0&&reflect&&!overlay?-p.s:p.s)+seam-shift,t:side===0&&conjugate?-p.t:p.t};
  }
  function greenResidual(d,N=80){
    let sum=0,count=0,paired=0,total=0,maskMismatch=0;
    const o={overlay:true},T=d.angleSpan;
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const p={s:-d.logSpan*(j+.5)/N,t:T*(i+.5)/N},a=inverseAligned(d,p,0,o),b=inverseAligned(d,p,1,o);
      const l=at(d,...fromST(d,a.s,a.t)),r=at(d,...fromST(d,b.s,b.t));total++;
      if(l<0||r<0)continue;paired++;
      if((d.T[l]===65535)!==(d.T[r]===65535))maskMismatch++;
      const x=greenLog2(d,l),y=greenLog2(d,r);if(Number.isFinite(x)&&Number.isFinite(y)){sum+=(x-y)**2;count++}
    }
    return {rms:count?Math.sqrt(sum/count):null,coverage:paired/total,exteriorPairs:count,maskError:paired?maskMismatch/paired:null};
  }
  // Real reference: track the stable cycle from its superstable parameter
  // in both directions. The two families are time parity, not screen rank.
  function logisticReference(){
    const R=[3.23606797749979,3.49856169932770,3.55464086276882,3.56666737985627,3.56924353163711,3.56979529374994,3.56991346542235],
      births=[3,3.44948974278318,3.54409035955,3.5644072661,3.56875941954,3.5696916098,3.569891259],star=R[6],limit=3.56994567187094,
      f=(x,r)=>r*x*(1-x),stages=[];
    const solve=(r,n,x)=>{for(let k=0;k<25;k++){let z=x,m=1;for(let j=0;j<n;j++){m*=r*(1-2*z);z=f(z,r)}const e=z-x;if(Math.abs(e)<1e-14)break;if(Math.abs(m-1)<1e-12)break;const dx=e/(m-1);if(Math.abs(dx)>.1)break;x-=dx;}return x;};
    for(let k=0;k<7;k++){
      const n=2**(k+1),a=births[k],b=k===6?star:births[k+1],samples=48,rows=[],orbit=(r,x)=>{const v=[];for(let j=0;j<n;j++){v.push(x);x=f(x,r)}return {r,v}};
      let x=.5;
      for(let j=samples;j>=0;j--){const r=R[k]-(R[k]-a)*j/samples;rows.push(r)}
      const out=[];x=.5;for(let j=samples;j>=0;j--){const r=rows[j];x=solve(r,n,x);out.push(orbit(r,x))}out.reverse();
      x=.5;for(let j=1;j<=samples;j++){const r=R[k]+(b-R[k])*j/samples;if(r>R[k]){x=solve(r,n,x);out.push(orbit(r,x))}}
      stages.push(out);
    }
    const terminal=stages[6].at(-1).v;return {stages,star,limit,f,terminal,pairs:terminal.filter((_,i)=>i%2===0).map((x,i)=>[f(x,star),terminal[2*i+1]])};
  }

  return {version:4,greenLog2,alphaRegistration,aligned,inverseAligned,greenResidual,logisticReference,stages,labels,chartToZ,zToChart,at,scalar,grid,findAxis,axisAt,toST,fromST,transform,conjugateZ,ridge,build,normalize,joined,inverseJoined,returnOrbit,correspondence,residual,gamma};
});

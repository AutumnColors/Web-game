/* Numerical chaotic-side diagnostics for z²+c. No DOM. Real bands are
 * critical-orbit interval images, not histograms. Complex phase samples
 * are finite postcritical sets, never claimed to be real intervals or
 * certified polynomial-like filled Julia sets. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./return-field.js'),require('./attachment-finder.js'));
 else root.ChaoticBands=factory(root.UniversalityReturnField,root.AttachmentFinder);
})(globalThis,function(F,A){
'use strict';
const {C,add,sub,mul,div,scale,abs,isFinite:finite}=F.complex;
const EPS=Number.EPSILON,MAX_BANDS=256;
const f=(z,c)=>add(mul(z,z),c);
const mix=(a,b,t)=>add(a,scale(sub(b,a),t));
const fail=reason=>({status:'unresolved',reason});
function image([lo,hi],c){
 const a=lo*lo+c,b=hi*hi+c;
 return [lo<=0&&hi>=0?c:Math.min(a,b),Math.max(a,b)];
}
function realIntervals(c,N,orbit){
 const tol=128*EPS*Math.max(1,Math.abs(c));
 const head=[Math.min(orbit[N],orbit[2*N]),Math.max(orbit[N],orbit[2*N])];
 if(!(head[0]<-tol&&head[1]>tol))return null;
 const bands=[head];for(let j=1;j<N;j++)bands.push(image(bands[j-1],c));
 const end=image(bands[N-1],c);
 if(end.some((v,i)=>Math.abs(v-head[i])>tol))return null;
 const sorted=bands.slice().sort((a,b)=>a[0]-b[0]);
 if(sorted.some((v,i)=>v[1]-v[0]<=tol||Math.max(...v.map(Math.abs))>2+tol||i&&v[0]-sorted[i-1][1]<=tol))return null;
 return bands;
}
// Check a second, noncritical real orbit: at a Misiurewicz parameter the
// critical orbit itself lands on a repeller and cannot measure band coverage.
function realEvidence(c,bands){
 const N=bands.length,lo=bands[0][0],hi=bands[0][1],rounds=Math.max(128,Math.ceil(8192/N)),mins=Array(N).fill(Infinity),maxs=Array(N).fill(-Infinity),bins=Array.from({length:N},()=>new Uint8Array(24));
 let x=lo+(hi-lo)*.3819660112501051,L=0;
 for(let n=0;n<Math.max(2048,32*N)+rounds*N;n++){
  const i=n%N,[a,b]=bands[i],tol=512*EPS*Math.max(1,Math.abs(a),Math.abs(b));
  if(x<a-tol||x>b+tol||!Number.isFinite(x))return null;
  if(n>=Math.max(2048,32*N)){mins[i]=Math.min(mins[i],x);maxs[i]=Math.max(maxs[i],x);L+=Math.log(Math.abs(2*x));bins[i][Math.min(23,Math.max(0,Math.floor(24*(x-a)/(b-a))))]=1;}
  x=x*x+c;
 }
 const lyapunov=L/(rounds*N),coverage=Math.min(...bands.map(([a,b],i)=>(maxs[i]-mins[i])/(b-a)));
 const occupancy=Math.min(...bins.map(a=>a.reduce((s,b)=>s+b,0)/a.length));
 if(!(lyapunov>1e-5&&coverage>.8&&occupancy>=.75))return null;
 return {lyapunov,coverage,occupancy};
}
function real(c,{maxBands=MAX_BANDS,expected}={}){
 if(!Number.isFinite(c)||c < -2||c>.25)return fail('No bounded real quadratic bands.');
 const orbit=[0];for(let i=1;i<=2*maxBands;i++){const x=orbit[i-1]**2+c;if(!Number.isFinite(x)||Math.abs(x)>2+1e-12)return fail('Critical orbit escapes.');orbit.push(x);}
 for(let N=maxBands;N>=1;N--){
  if(expected&&N!==expected)continue;
  const intervals=realIntervals(c,N,orbit);if(!intervals)continue;
  const evidence=realEvidence(c,intervals);if(!evidence)continue;
  return {status:'intervals',period:N,bands:intervals.map(([lo,hi],phase)=>({phase,lo,hi,points:[C(lo),C(hi)]})),...evidence};
 }
 return fail('No separated cycling intervals with positive finite-time expansion resolved (periodic window, limit or numerical budget).');
}
// First entry into the union of detected *real* bands. A bounded orbit
// outside the union is not an escape, and a finite observation cannot
// distinguish a repeller from an orbit whose entry simply takes longer.
const ENTRY_BUCKETS=['0','1','2','3–4','5–8','9–16','17–32','33+','escaped','unresolved'];
function entryBucket(r){
 if(r.kind!=='entered')return r.kind;
 const n=r.n;
 return n<=2?String(n):n<=4?'3–4':n<=8?'5–8':n<=16?'9–16':n<=32?'17–32':'33+';
}
function entryClassifier(c,r,horizon=128){
 if(!Number.isFinite(c)||r?.status!=='intervals'||!Number.isInteger(horizon)||horizon<0||horizon>4096)return null;
 const bands=r.bands.slice().sort((a,b)=>a.lo-b.lo);
 if(!bands.length||bands.some((b,i)=>!Number.isFinite(b.lo)||!Number.isFinite(b.hi)||b.lo>b.hi||i&&b.lo<=bands[i-1].hi))return null;
 const bound=Math.max(2,Math.abs(c));
 function classify(x){
  if(!Number.isFinite(x))return {kind:'unresolved',n:0};
  for(let n=0;n<=horizon;n++){
   if(Math.abs(x)>bound)return {kind:'escaped',n};
   let l=0,h=bands.length;
   while(l<h){const m=(l+h)>>1;if(bands[m].hi<x)l=m+1;else h=m;}
   if(l<bands.length&&x>=bands[l].lo)return {kind:'entered',n,phase:bands[l].phase};
   if(n<horizon)x=x*x+c;
  }
  return {kind:'unresolved',n:horizon};
 }
 function sample(lo,hi,count=512){
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||!(hi>lo)||!Number.isInteger(count)||count<1||count>4096)return null;
  const counts=Object.fromEntries(ENTRY_BUCKETS.map(k=>[k,0])),values=[];
  for(let i=0;i<count;i++){
   const x=lo+(hi-lo)*(i+.5)/count,bucket=entryBucket(classify(x));
   values.push(bucket);counts[bucket]++;
  }
  return {lo,hi,count,counts,values};
 }
 return {classify,sample,horizon};
}
// For -2 <= c <= 1/4 the entire real nonescaping interval is [-beta,beta].
// This is a target for first real-axis arrival, NOT a detected chaotic band.
function boundedRealTarget(c){
 if(!Number.isFinite(c)||c < -2||c>.25)return null;
 const beta=(1+Math.sqrt(1-4*c))/2;
 return {status:'intervals',period:1,bands:[{phase:0,lo:-beta,hi:beta}],beta,kind:'real-axis'};
}
// The first nonreal preimage of the bounded real axis is precisely
// z=+/- i*y, 0 < y <= sqrt(beta+c). Its real landing is c-y^2.
// For every further inverse branch, all intermediate points off this
// real axis are nonreal. A branch word thus gives the first axis-arrival
// time; the real entry classifier supplies the remaining time.
function liftRoot(z,c,side,sign){
 const a=z.re-c,b=z.im,r=Math.hypot(a,b);
 let u,v;
 if(a>=0){u=Math.sqrt((r+a)/2);v=u?b/(2*u):0;}
 else {v=(b<0||b===0&&side<0?-1:1)*Math.sqrt((r-a)/2);u=b===0?0:b/(2*v);}
 return C(sign*u,sign*v);
}
function landingPoint(c,y,word){
 if(!word.length)return C(c-y*y);
 let z=C(0,word[0]*y),side=word[0];
 for(let i=1;i<word.length;i++){z=liftRoot(z,c,side,word[i]);side*=word[i];}
 return z;
}
function landingGeometry(c,{depth=7,segments=32}={}){
 const target=boundedRealTarget(c);
 if(!target||!Number.isInteger(depth)||depth<0||depth>10||!Number.isInteger(segments)||segments<2||segments>128)return null;
 const radius=Math.sqrt(Math.max(0,target.beta+c)),curves=[];
 if(!radius||!depth)return {radius,segments,depth,curves};
 function record(word,points,side){
  let minRe=Infinity,maxRe=-Infinity,minIm=Infinity,maxIm=-Infinity,pad=0;
  for(let i=0;i<points.length;i++){
   const p=points[i];minRe=Math.min(minRe,p.re);maxRe=Math.max(maxRe,p.re);minIm=Math.min(minIm,p.im);maxIm=Math.max(maxIm,p.im);
   if(i)pad=Math.max(pad,abs(sub(p,points[i-1])));
  }
  return {word,depth:word.length,points,side,bounds:{minRe,maxRe,minIm,maxIm,pad}};
 }
 let level=[1,-1].map(sign=>record([sign],Array.from({length:segments+1},(_,i)=>C(0,sign*radius*i/segments)),sign));
 for(let n=1;n<=depth;n++){
  curves.push(...level);if(n===depth)break;
  level=level.flatMap(curve=>[1,-1].map(sign=>record([...curve.word,sign],curve.points.map(z=>liftRoot(z,c,curve.side,sign)),curve.side*sign)));
 }
 return {radius,segments,depth,curves};
}
function landingEntry(c,classifier,y,depth,r=classifier.classify(c-y*y)){
 return r.kind==='entered'&&r.n+depth<=classifier.horizon?{kind:'entered',n:r.n+depth,phase:r.phase,axisSteps:depth}:{kind:'unresolved',n:classifier.horizon,axisSteps:depth};
}
// A forward pin probe is exact binary64 axis membership only. The drawn
// curves use inverse branch words instead, not an imaginary tolerance.
function complexEntry(c,classifier,z){
 if(!finite(z))return {kind:'unresolved',n:0};
 const bound=Math.max(2,Math.abs(c)),horizon=classifier.horizon,beta=boundedRealTarget(c)?.beta;
 for(let n=0;n<=horizon;n++){
  if(!finite(z)||abs(z)>bound)return {kind:'escaped',n};
  if(z.im===0){
   if(beta!==undefined&&Math.abs(z.re)>beta)return {kind:'outside',n};
   const r=classifier.classify(z.re);
   if(r.kind==='escaped'&&n+r.n<=horizon)return {kind:'escaped',n:n+r.n};
   if(r.kind==='entered'&&n+r.n<=horizon)return {...r,n:n+r.n,axisSteps:n};
   return {kind:'unresolved',n:horizon,axisSteps:n};
  }
  if(n<horizon)z=f(z,C(c));
 }
 return {kind:'unresolved',n:horizon};
}
// f^(L+P-1)(0) = -f^(L-1)(0) forces first landing at L,
// excluding the same-sign inherited relation. The landing must be
// primitive period P and repelling; L is tested independently.
function relation(c,P,L){
 let z=C(0),v=C(0),a,b;
 for(let i=1;i<=L+P-1;i++){
  v=add(scale(mul(z,v),2),C(1));z=f(z,c);
  if(abs(z)>1e5||!finite(v))return null;
  if(i===L-1){a=z;b=v;}
 }
 return {r:add(a,z),v:add(b,v)};
}
function verify(c,P,L){
 if(!finite(c)||!Number.isInteger(P)||P<1||!Number.isInteger(L)||L<2||P>2048||L+P>8192)return null;
 const o=[C(0)],bound=Math.max(2,abs(c));
 for(let i=1;i<=L+P;i++){const z=f(o[i-1],c);if(!finite(z)||abs(z)>bound+1e-8)return null;o.push(z);}
 const r=relation(c,P,L),error=r?abs(div(r.r,r.v)):Infinity;
 const tol=Math.max(2e-10,32*(r?abs(r.r):Infinity));
 if(!(error<2e-12&&tol<1e-7&&abs(sub(o[L],o[L+P]))<tol&&abs(sub(o[L-1],o[L+P-1]))>100*tol))return null;
 for(let q=1;q<P;q++)if(P%q===0&&abs(sub(o[L],o[L+q]))<100*tol)return null;
 let logMultiplier=0;for(let j=L;j<L+P;j++)logMultiplier+=Math.log(2*abs(o[j]));
 if(!(logMultiplier>1e-5))return null;
 return {c,period:P,preperiod:L,residual:abs(sub(o[L],o[L+P])),parameterError:error,logMultiplier,orbit:o};
}
function solve(seed,P,L,reach){
 let c=seed;
 for(let i=0;i<64;i++){
  const o=relation(c,P,L);if(!o)return null;
  const step=div(o.r,o.v),error=abs(step);if(!finite(step))return null;
  if(error<8*EPS*Math.max(1,abs(c)))break;
  let ok=false;
  for(let j=0;j<18;j++){
   const q=sub(c,scale(step,2**-j)),r=relation(q,P,L);
   if(abs(sub(q,seed))<=reach&&r&&abs(r.r)<abs(o.r)){c=q;ok=true;break;}
  }
  if(!ok)break;
 }
 return verify(c,P,L);
}
function phases(v,N=v.period){
 // Group the *postcritical* points in temporal order; not their convex hulls.
 const groups=Array.from({length:N},(_,phase)=>({phase,points:[]}));
 v.orbit.slice(1,-1).forEach((z,i)=>groups[(i+1)%N].points.push(z));
 return {status:'postcritical',period:N,bands:groups,landingPeriod:v.period,preperiod:v.preperiod,reason:'Finite postcritical phase samples at a numerically resolved repelling landing; not interval bands.'};
}
function postcritical(c){
 // Only identify an explicitly tested short landing, never interpret a
 // bounded finite orbit or a floating recurrence as a chaotic band.
 const z=[C(0)];for(let i=1;i<=3*MAX_BANDS+1;i++){
  const p=f(z[i-1],c);if(!finite(p)||abs(p)>Math.max(2,abs(c))+1e-8)break;
  z.push(p);
  for(let P=1;P<=Math.min(MAX_BANDS,i-2);P++){
   const L=i-P;
   if(abs(sub(z[L],p))>2e-10||abs(add(z[L-1],z[i-1]))>2e-10||abs(sub(z[L-1],z[i-1]))<=2e-8)continue;
   const v=verify(c,P,L);if(v)return phases(v);
  }
 }
 return fail('No complex repelling landing resolved; complex bands are not certified by a finite orbit.');
}
function inspect(c,options={}){
 if(!finite(c))return fail('Invalid parameter.');
 return c.im===0?real(c.re,options):postcritical(c);
}
function tipRoot(limit,center,p){
 const a=sub(limit,center);
 // In a tuned satellite copy its tip can land on a lower-period
 // repeller (e.g. the basilica copy). Try all divisors with a local seed.
 for(const t of [.43,.355,.55,.25,.65]){
  const seed=add(limit,scale(a,t));
  for(let q=p;q>=1;q--)if(p%q===0){
   const v=solve(seed,q,p+1,abs(a)*.35);
   const direction=v&&div(sub(v.c,limit),a);
   if(v&&direction.re>.1&&direction.re<.95&&Math.abs(direction.im)<.45)return v;
  }
 }
 return null;
}
function publicLandmark(v){const {orbit,...rest}=v;return rest;}
function discover(input,options={}){
 if(input.degree!==2)return fail('Chaotic-side doubling currently supports quadratic components.');
 if(input.period>MAX_BANDS)return fail('Starting period exceeds the '+MAX_BANDS+'-phase numerical budget.');
 const result=A.discoverCascade({...input,multiplier:2},{...options,maxGenerations:8,onProgress:p=>options.onProgress?.({...p,side:'periodic'})});
 if(result.status==='cancelled')return result;
 if(result.accumulation?.status!=='estimated')return fail(result.accumulation?.reason||result.reason||'Periodic-side accumulation unresolved.');
 const {centers,periods,accumulation}=result,p=periods[0],realAxis=Math.abs(centers[0].im)<1e-12&&centers.every(c=>Math.abs(c.im)<1e-12);
 const canonical=c=>realAxis?C(c.re):c;
 const limit=canonical(accumulation.limit),points=[],mergers=[];
 const tip=tipRoot(limit,canonical(centers[0]),p);
 const tipC=tip&&canonical(tip.c),start=tipC&&verify(tipC,tip.period,tip.preperiod);
 if(!start)return fail('Could not resolve the selected copy’s chaotic-side tip.');
 points.push({kind:'tip',c:start.c,N:p,n:0,landing:publicLandmark(start),label:'Chaotic-side tip · P'+p});
 let previous=start.c,previousGap=abs(sub(previous,limit)),stop='Numerical generation budget reached.';
 for(let n=0;n<centers.length-2&&p*2**n<=MAX_BANDS;n++){
  const P=p*2**n,a=sub(limit,canonical(centers[n+2])),gap=abs(a);
  if(gap<20*accumulation.uncertainty){stop='Limit uncertainty exceeds the next landmark spacing.';break;}
  let v=null;
  for(const factor of [1.5,1.57,1.4,1.7]){
   const r=solve(add(limit,scale(a,factor)),P,2*P+1,gap*.55);
   if(!r)continue;
   const c=canonical(r.c),q=verify(c,P,2*P+1),ratio=div(sub(c,limit),a),distance=abs(sub(c,limit));
   if(q&&ratio.re>1&&ratio.re<2&&Math.abs(ratio.im)<.5&&distance<previousGap*.75){v=q;break;}
  }
  if(!v){stop='Could not verify the next local repelling landing.';break;}
  // Select a distinct interior checkpoint. For a complex copy, solve a
  // second Misiurewicz relation; a chord midpoint may be outside M.
  let sample=null;
  for(const t of [.5,.35,.65,.2,.8,.12,.88]){
   const seed=mix(previous,v.c,t);
   if(realAxis){const e=real(seed.re);if(e.status==='intervals'&&e.period===P){sample={c:seed,e};break;}}
   else{
    const q=solve(seed,P,3*P+1,abs(sub(v.c,previous))*.14);
    const pos=q&&div(sub(q.c,previous),sub(v.c,previous));
    if(q&&pos.re>.06&&pos.re<.94&&Math.abs(pos.im)<.15){sample={c:q.c,landing:publicLandmark(q)};break;}
   }
  }
  if(sample)points.push({kind:'band',c:sample.c,N:P,n:n+.35,landing:sample.landing,label:realAxis?P+' chaotic band'+(P===1?'':'s'):P+' phases · repelling landing sample'});
  const row={kind:'merger',c:v.c,N:P,n:n+.75,landing:publicLandmark(v),label:P+' ↔ '+2*P+' · '+(realAxis?'band merger':'postcritical merger')};
  if(mergers.length>=2)row.delta=div(sub(mergers.at(-1).c,mergers.at(-2).c),sub(row.c,mergers.at(-1).c));
  mergers.push(row);points.push(row);previous=v.c;previousGap=abs(sub(previous,limit));
  options.onProgress?.({side:'chaotic',stage:'merger',period:P,c:v.c});
 }
 if(!mergers.length)return fail(stop);
 return {status:'verified',realAxis,points,mergers,basePeriod:p,centers:centers.map(canonical),periods,accumulation:{...accumulation,limit},stop};
}
return {inspect,real,realIntervals,realEvidence,verify,solve,phases,discover,image,entryClassifier,entryBucket,boundedRealTarget,landingPoint,landingGeometry,landingEntry,complexEntry,ENTRY_BUCKETS,MAX_BANDS};
});

/* Attachment Finder: satellite attachments of any hyperbolic component of f_c(z) = zᵈ + c.
   No DOM, viewer, playback or rendering. Arithmetic is binary64 throughout.

   Coordinate. On a component of period P the cycle multiplier is λ = d^P (z₁…z_P)^(d−1), so
       U = Π κ zᵢ ,  κ = d^(1/(d−1)) ,  λ = U^(d−1)
   is the uniformizing coordinate of the component: one-to-one onto the unit disc, 0 at the center, regular there although
   λ itself has a zero of order d−1. A multiplier λ has d−1 internal-ray lifts, and U tells them apart.

   Lifts. They are counted counterclockwise from the root: u = U / U(root), and candidate (k, j) is the internal ray
       u = t·exp(2πi (k/m + j)/(d−1)) ,  gcd(k,m) = 1 ,  0 ≤ j < d−1 ,  λ = u^(d−1) → exp(2πi k/m).
   The main component has no root, only d−1 cusps equivalent by rotation; the cusp on the positive real axis is used. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./return-field.js'));
  else root.AttachmentFinder=factory(root.UniversalityReturnField);
})(typeof globalThis!=='undefined'?globalThis:self,F=>{
'use strict';
const {C,add,sub,mul,div,scale,abs,arg,conj,powInt,isFinite:finite}=F.complex;
const TAU=2*Math.PI,EPS=Number.EPSILON;
const LIMITS=Object.freeze({maxDegree:64,maxMultiplier:4096,maxPeriod:16384,maxGenerations:12,maxMilliseconds:8000,maxCandidates:96,maxAddressPeriod:64,maxTracedPeriod:12,maxRayLevel:640});
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
const unit=t=>C(Math.cos(TAU*t),Math.sin(TAU*t));
const turn=z=>{const t=arg(z)/TAU;return t<0?t+1:t;};

class Stop extends Error{constructor(status,reason){super(reason);this.status=status;}}
const check=o=>{if(o?.cancelled?.())throw new Stop('cancelled','Cancelled');if(o?.deadline&&Date.now()>o.deadline)throw new Stop('budget','Time budget reached');};
function validInput(d,m){
  if(!Number.isInteger(d)||d<2||d>LIMITS.maxDegree)throw new Stop('unsupported','The degree must be an integer from 2 to '+LIMITS.maxDegree+'.');
  if(m!==undefined&&(!Number.isInteger(m)||m<2||m>LIMITS.maxMultiplier))throw new Stop('unsupported','The period multiplier must be an integer from 2 to '+LIMITS.maxMultiplier+'.');
}

/* ---------- jets ---------- */
/* One return from z: w = f^P(z), A = ∂w/∂z = λ on the cycle, B = ∂w/∂c, U and its two derivatives. */
function jet(z,c,d,P){
  const kappa=d**(1/(d-1)),cr=c.re,ci=c.im;
  let x=z.re,y=z.im,ar=1,ai=0,br=0,bi=0,ur=1,ui=0,zr=0,zi=0,vr=0,vi=0;
  for(let i=0;i<P;i++){
    let t=kappa*(x*zr-y*zi+ar*ur-ai*ui);zi=kappa*(x*zi+y*zr+ar*ui+ai*ur);zr=t;
    t=kappa*(x*vr-y*vi+br*ur-bi*ui);vi=kappa*(x*vi+y*vr+br*ui+bi*ur);vr=t;
    t=kappa*(x*ur-y*ui);ui=kappa*(x*ui+y*ur);ur=t;
    let pr=x,pi=y;for(let e=2;e<d;e++){t=pr*x-pi*y;pi=pr*y+pi*x;pr=t;}
    t=d*(pr*ar-pi*ai);ai=d*(pr*ai+pi*ar);ar=t;
    t=d*(pr*br-pi*bi)+1;bi=d*(pr*bi+pi*br);br=t;
    t=pr*x-pi*y+cr;y=pr*y+pi*x+ci;x=t;
    if(!(x*x+y*y<1e12))return null;
  }
  const q={w:C(x,y),A:C(ar,ai),B:C(br,bi),U:C(ur,ui),Uz:C(zr,zi),Uc:C(vr,vi)};
  return finite(q.B)&&finite(q.Uc)?q:null;
}
// Solve J·(dz, dc) = (r, s) for the system (f^P(z) − z, U).
function linear(j,r,s){
  const a=sub(j.A,C(1)),det=sub(mul(a,j.Uc),mul(j.B,j.Uz));
  return {dz:div(sub(mul(r,j.Uc),mul(j.B,s)),det),dc:div(sub(mul(a,s),mul(j.Uz,r)),det)};
}
const tooSmall=(a,b)=>abs(a)<=8*EPS*Math.max(abs(b),1e-3);
/* Newton for f^P(z) = z and U = u. `reach` bounds the parameter displacement: an iterate that leaves is refused. */
function correct(z,c,d,P,u,reach=Infinity){
  const c0=c;let last=Infinity;
  for(let i=0;i<14;i++){
    const j=jet(z,c,d,P);if(!j)return null;
    const s=linear(j,sub(j.w,z),sub(j.U,u));if(!finite(s.dz)||!finite(s.dc))return null;
    z=sub(z,s.dz);c=sub(c,s.dc);if(abs(sub(c,c0))>reach)return null;
    const size=Math.max(abs(s.dz),abs(s.dc));
    if(tooSmall(s.dz,z)&&tooSmall(s.dc,c)||(size<1e-9&&size>=last*.5))return {z,c,u,iterations:i+1,step:size};
    last=size;
  }
  return last<1e-10?{z,c,u,iterations:14,step:last}:null;
}

/* The joint system of the Path Finder, moved here from cascade-path.js: f^N(z) = z and (f^N)′(z) = target. Both derivatives
   of the multiplier are propagated, so no finite-difference scale is needed. An iterate outside `inside` ends the search. */
function solveMultiplier(z,c,d,N,target,{inside=()=>true,accept=inside,polish=false,iterations=24}={}){
  let best=null;
  for(let iter=0;iter<iterations;iter++){
    let w=z,u=C(1),v=C(0),h=C(0),k=C(0);
    for(let j=0;j<N;j++){
      const p=scale(powInt(w,d-1),d),q=scale(powInt(w,d-2),d*(d-1));
      h=add(mul(p,h),mul(q,mul(u,u)));
      k=add(mul(p,k),mul(q,mul(u,v)));
      u=mul(p,u);v=add(mul(p,v),C(1));w=add(powInt(w,d),c);
    }
    const r=sub(w,z),s=sub(u,target),t=sub(u,C(1)),det=sub(mul(t,k),mul(v,h));
    if(abs(r)<1e-10&&abs(s)<1e-8&&accept(c)){
      const now={z,c,residual:abs(r),multiplierResidual:abs(s)};
      if(!polish||best&&now.multiplierResidual>=best.multiplierResidual*.5)return !best||now.multiplierResidual<best.multiplierResidual?now:best;
      best=now;
    }
    z=sub(z,div(sub(mul(r,k),mul(v,s)),det));
    c=sub(c,div(sub(mul(t,s),mul(h,r)),det));
    if(!finite(z)||!finite(c)||!inside(c))break;
  }
  return best;
}

/* Newton for a cycle at fixed c. The attainable step grows with the orbit length, so the end is where steps stop shrinking. */
function solveCycle(z,c,d,N){
  let last=Infinity;
  for(let i=0;i<24;i++){
    const j=jet(z,c,d,N);if(!j)return null;
    const s=div(sub(j.w,z),sub(j.A,C(1))),size=abs(s);if(!finite(s))return null;
    if(size<1e-8&&size>=.5*last)return {z,step:last};
    z=sub(z,s);last=size;if(size<=4*EPS*Math.max(1,abs(z)))return {z,step:size};
  }
  return null;
}

/* ---------- centers ---------- */
function critical(c,d,N){
  let z=C(0),v=C(0);
  for(let i=0;i<N;i++){v=add(scale(mul(powInt(z,d-1),v),d),C(1));z=add(powInt(z,d),c);if(!(abs(z)<1e6)||!finite(v))return null;}
  return {z,v};
}
const divisors=N=>{const a=[];for(let q=1;q<N;q++)if(N%q===0)a.push(q);return a;};
/* Newton for f^N(0) = 0. Returns null on divergence or when the root has a smaller period. The error is |f^N(0)| divided by
   |∂f^N(0)/∂c|, a distance in the parameter plane, because the residual itself grows with the period. */
function solveCenter(c,d,N,reach=Infinity){
  const c0=c;let best=null;
  for(let i=0;i<60;i++){
    const o=critical(c,d,N);if(!o||!(abs(o.v)>0))return null;
    const step=div(o.z,o.v),error=abs(step);
    if(!best||error<best.error)best={c,error,residual:abs(o.z),slope:abs(o.v)};
    else if(best.error<=1e-9*reach||best.error<1e-13)break;
    if(!error)break;
    c=sub(c,step);if(abs(sub(c,c0))>reach)return null;
  }
  if(!best||best.error>Math.max(64*EPS*Math.max(abs(best.c),1e-3),1e-9*(Number.isFinite(reach)?reach:1e-4)))return null;
  let shortest=Infinity;for(const q of divisors(N))shortest=Math.min(shortest,abs(critical(best.c,d,q).z));
  if(!(shortest>1e3*best.residual&&shortest>1e-9))return null;
  return {...best,minDivisor:shortest};
}

/* ---------- continuation in the coordinate U ---------- */
/* From a point with coordinate `from` to `to` along a straight segment of U: radial segments are internal rays. Euler
   predictor, Newton corrector; a step is halved when the correction is not small beside the prediction, which is what a jump
   to another component would need. */
function continueCoordinate(start,d,P,from,to,options={}){
  let {z,c}=start,t=0,h=options.step||1/12,steps=0,rejected=0;
  const span=sub(to,from),points=[{c,u:from}];
  while(t<1){
    check(options);
    if(++steps>4000)throw new Stop('unresolved','Internal-ray continuation did not finish.');
    h=Math.min(h,1-t);
    const j=jet(z,c,d,P),du=scale(span,h),p=j&&linear(j,sub(z,j.w),du);
    const guess=p&&finite(p.dc)&&finite(p.dz)?{z:add(z,p.dz),c:add(c,p.dc)}:null,move=guess?Math.max(abs(p.dc),4*EPS*abs(c)):0;
    const next=guess&&correct(guess.z,guess.c,d,P,add(from,scale(span,t+h)),.35*move+64*EPS*abs(c));
    const drift=next?abs(sub(next.z,guess.z)):0;
    if(!next||drift>.35*abs(p.dz)+64*EPS){h/=2;rejected++;if(h<1e-7)throw new Stop('unresolved','Internal-ray continuation stopped at |u| = '+abs(add(from,scale(span,t))).toFixed(6)+': the Newton system is too poorly conditioned for this step size.');continue;}
    ({z,c}=next);t=t+h>=1?1:t+h;points.push({c,u:next.u});
    if(drift<.06*abs(p.dz)+64*EPS)h=Math.min(1/8,h*1.7);
  }
  return {z,c,points,steps,rejected};
}

/* ---------- parent component ---------- */
function describe(d,P,s){
  const j=jet(C(0),s.c,d,P);
  return {degree:d,period:P,center:s.c,radius:1/abs(mul(j.B,j.Uz)),residual:s.residual,centerError:s.error,minDivisor:s.minDivisor??null,root:null};
}
const precise=k=>k.radius>1e6*EPS*Math.max(abs(k.center),1e-3);
/* The attracting cycle of c by its critical orbit. A period hint (for example from the Lab's own probe) is only tried first. */
function attractingCycle(c,d,{period,maxPeriod=1024}={},options){
  let z=C(0);const bound=Math.max(2,abs(c)+1);
  for(let block=0;block<14;block++){
    check(options);
    for(let i=0;i<(512<<Math.min(block,8));i++){z=add(powInt(z,d),c);if(!(abs(z)<=bound))return {escaped:true};}
    let w=z;
    for(let p=1;p<=maxPeriod;p++){
      w=add(powInt(w,d),c);
      if(abs(sub(w,z))>=1e-7||period&&block<3&&p!==period)continue;
      const q=solveCycle(z,c,d,p)?.z;if(!q||abs(sub(q,z))>1e-4)continue;
      const j=jet(q,c,d,p);if(!(abs(j.A)<1))continue;
      let P=p,y=q;for(let i=1;i<p;i++){y=add(powInt(y,d),c);if(p%i===0&&abs(sub(y,q))<1e-9){P=i;break;}}
      const g=P===p?j:jet(q,c,d,P);if(!(abs(g.A)<1))continue;
      return {z:q,period:P,multiplier:g.A,U:g.U};
    }
  }
  return null;
}
/* The component containing c, or the one whose center is given. */
function resolveParentComponent({degree:d,parameter,center,period},options={}){
  validInput(d);
  if(center&&finite(center)&&Number.isInteger(period)){
    const s=solveCenter(center,d,period,1e-6);
    if(s&&abs(sub(s.c,center))<1e-9)return finish(describe(d,period,s));
  }
  const c=parameter||center;if(!finite(c))throw new Stop('unresolved','No finite parameter was given.');
  const a=attractingCycle(c,d,{period},options);
  if(!a)throw new Stop('unresolved','No attracting cycle was resolved here: the parameter may lie on a boundary or have a very long period.');
  if(a.escaped)throw new Stop('unresolved','The critical orbit escapes: this parameter is outside the set.');
  if(a.period>LIMITS.maxPeriod)throw new Stop('budget','The period is above the orbit-length limit.');
  // the cycle point that becomes the critical point at the center: the one with the smallest modulus
  let start=a.z,z=a.z;for(let i=1;i<a.period;i++){z=add(powInt(z,d),c);if(abs(z)<abs(start))start=z;}
  const end=abs(a.U)>1e-12?continueCoordinate({z:start,c},d,a.period,a.U,C(0),options):{c};
  const s=solveCenter(end.c,d,a.period,1e-3);
  if(!s||abs(sub(s.c,end.c))>1e-8*Math.max(1,abs(s.c)))throw new Stop('unresolved','The internal ray did not reach a verified center.');
  return finish(describe(d,a.period,s));
  function finish(k){if(abs(k.center)<1e-13&&k.period===1)k.center=C(0);if(!precise(k))throw new Stop('precision','This component is too small for binary64 arithmetic.');return k;}
}

/* ---------- root and incoming branch ---------- */
/* Follow each ray λ → 1 (there are d−1). At the root of a satellite the period-P cycle merges with a cycle of a proper divisor
   q, whose multiplier becomes a primitive root of unity of order P/q; the attachment equations then give the root itself. */
function satelliteRoot(k,options){
  const {degree:d,period:P}=k,t=.985;
  for(let index=0;index<d-1;index++){
    check(options);
    const e=unit(index/(d-1)),ray=continueCoordinate({z:C(0),c:k.center},d,P,C(0),scale(e,t),options);
    const orbit=[ray.z];for(let i=1;i<P;i++)orbit.push(add(powInt(orbit[i-1],d),ray.c));
    const g=jet(ray.z,ray.c,d,P),slope=linear(g,C(0),e).dc,predicted=add(ray.c,scale(slope,1-t)),near=abs(slope)*(1-t);
    for(const q of divisors(P).reverse()){
      const m=P/q;let w=C(0);for(let i=0;i<m;i++)w=add(w,orbit[i*q]);w=scale(w,1/m);
      w=solveCycle(w,ray.c,d,q)?.z;if(!w)continue;
      const j=jet(w,ray.c,d,q),n=Math.round(turn(j.A)*m)%m;
      if(gcd(n,m)!==1||m>1&&n===0||abs(sub(j.A,unit(n/m)))>Math.min(.2,4*(d-1)*(1-t)/(m*m)+1e-6))continue;
      const s=solveMultiplier(w,ray.c,d,q,unit(n/m),{polish:true,inside:c=>abs(sub(c,ray.c))<4*near});
      if(!s||abs(sub(s.c,predicted))>.25*near)continue;
      let y=s.z,shorter=false;for(let i=1;i<q;i++){y=add(powInt(y,d),s.c);if(q%i===0&&abs(sub(y,s.z))<1e-8)shorter=true;}
      if(shorter)continue;
      return {kind:'satellite',index,c:s.c,z:s.z,parentPeriod:q,m,k:n,gap:abs(sub(s.c,predicted))/abs(slope),points:[...ray.points.map(p=>p.c),s.c]};
    }
  }
  return null;
}
/* Which of the d−1 rays λ → 1 ends at the root. For a primitive component of degree ≥ 3 the root is the only cusp where two
   parameter rays land (the d−2 co-roots receive one), so it is found from exact external angles. */
function traceCusps(k,options){
  const d=k.degree,found=[];if(k.period>LIMITS.maxTracedPeriod)return found;
  for(let index=0;index<d-1;index++){
    const e=unit(index/(d-1)),ray=continueCoordinate({z:C(0),c:k.center},d,k.period,C(0),scale(e,.985),options);
    const cusp=continueCoordinate(ray,d,k.period,scale(e,.985),e,options);
    found.push({index,c:cusp.c,rays:cuspRays(cusp.c,sub(cusp.c,ray.c),k.radius,d,k.period,options)});
  }
  return found;
}
function resolveRoot(k,options={}){
  if(k.root)return k.root;
  if(k.period===1)return k.root={kind:'main',index:0};
  const s=satelliteRoot(k,options);if(s)return k.root=s;
  if(k.degree===2)return k.root={kind:'primitive',index:0};
  const found=traceCusps(k,options),roots=found.filter(q=>q.rays?.length===2);
  if(roots.length===1&&found.every(q=>q.rays))return k.root={kind:'primitive',index:roots[0].index,c:roots[0].c,cusps:found};
  return k.root={kind:'unresolved',index:null,reason:'The root of this primitive component could not be told apart from its '+(k.degree-2)+' co-root'+(k.degree>3?'s':'')+' by external rays.'};
}
/* The step that created the component, read from its root: rotation number k/m and lift j on the parent.
   j is null when the parent is the main component, whose lifts are equivalent by rotation. */
function incoming(k,options){
  const r=resolveRoot(k,options);if(r.kind!=='satellite')return null;
  if(r.incoming)return r.incoming;
  const g=jet(r.z,r.c,k.degree,r.parentPeriod),d=k.degree;
  // `lift` is always measured; `j` is what the branch policy may use
  if(r.parentPeriod===1){const lift=((Math.round(turn(g.U)*(d-1)-r.k/r.m))%(d-1)+(d-1))%(d-1),main=describe(d,1,{c:C(0),residual:0,error:0});resolveRoot(main);return r.incoming={m:r.m,k:r.k,j:null,lift,parent:main};}
  // start a little inside the parent, on the same internal ray
  let z=r.z,best=z;for(let i=1;i<r.parentPeriod;i++){z=add(powInt(z,d),r.c);if(abs(z)<abs(best))best=z;}
  const end=continueCoordinate({z:best,c:r.c},d,r.parentPeriod,g.U,C(0),options),s=solveCenter(end.c,d,r.parentPeriod,1e-3);
  if(!s)throw new Stop('unresolved','The parent of this satellite could not be verified.');
  const parent=describe(d,r.parentPeriod,s),root=resolveRoot(parent,options);
  const j=root.index===null?null:((Math.round(turn(g.U)*(d-1)-r.k/r.m)-root.index)%(d-1)+(d-1))%(d-1);
  return r.incoming={m:r.m,k:r.k,j,lift:j,parent};
}

/* ---------- branch policy ----------
   Read off the saved cascades (classes.json, cascade-estimates.json); see ATTACHMENT-FINDER.md.
     1. A path keeps its rotation number and its lift from one generation to the next. Every saved route does.
     2. A path without a previous step starts at rotation number 1/m. An upper path uses it as it stands, a lower path the
        mirror image. The side is that of the step that created the component; without one, the half-plane of its center.
        The real axis counts as upper.
     3. On the main component the lifts are rotations of each other: the first is used, or the real one for doubling in even
        degree. After that the lift is the one the saved route of the same degree and multiplier uses. The saved routes follow no common formula
        here, so the values are recorded. Without a saved route: the lift closest to straight ahead from the root, the
        larger angle on a tie. This keeps real doubling real in every even degree. */
const SAVED_LIFTS=Object.freeze({'3:2':1,'5:2':3,'3:3':1,'5:3':2,'4:3':1,'3:4':0});
const mirror=(d,m,q)=>({k:m-q.k,j:d-2-q.j});
function orientation(k,options){
  const seen=incoming(k,options),d=k.degree;
  if(seen){
    // angle of the attachment on the parent, from the root; on the main component only k/m is meaningful
    const at=seen.j===null?seen.k/seen.m:(seen.k/seen.m+seen.j)/(d-1);
    if(Math.abs(at-.5)>1e-9)return {side:at<.5?1:-1,basis:'incoming attachment'};
    return seen.parent.period>1?orientation(seen.parent,options):{side:1,basis:'symmetric start, upper by convention'};
  }
  // rotate the center into the sector around the positive real axis; its two edges are equivalent
  const sector=TAU/(d-1),a=arg(k.center)-sector*Math.round(arg(k.center)/sector);
  const flat=abs(k.center)<1e-13||Math.abs(a)<1e-10||Math.abs(Math.abs(a)-sector/2)<1e-10;
  return flat?{side:1,basis:'symmetric start, upper by convention'}:{side:a>0?1:-1,basis:'half-plane of the start'};
}
function firstBranch(d,m,side,main=false){
  // the d−1 lifts on the main component are rotations of each other: take the first, or the real one for even doubling
  if(main){const q={k:1,j:m===2&&d%2===0?(d-2)/2:0};return side<0?mirror(d,m,q):q;}
  const saved=SAVED_LIFTS[d+':'+m];let j=saved??0;
  if(saved===undefined)for(let i=1;i<d-1;i++)if(Math.abs((1/m+i)/(d-1)-.5)<=Math.abs((1/m+j)/(d-1)-.5)+1e-12)j=i;
  const q={k:1,j};return side<0?mirror(d,m,q):q;
}
function selectCandidate(k,m,context=null,options={}){
  const d=k.degree,root=resolveRoot(k,options);
  if(root.index===null)return {status:'ambiguous',reason:root.reason};
  if(context&&context.m===m){const side=context.side??1;return {status:'selected',k:context.k,j:context.j??firstBranch(d,m,side,k.period===1).j,side,rule:'continuity',reason:'Same rotation number'+(d>2?' and lift':'')+' as the previous generation.'};}
  const seen=incoming(k,options),o=orientation(k,options);
  if(seen&&seen.m===m)return {status:'selected',k:seen.k,j:seen.j??firstBranch(d,m,o.side).j,side:o.side,rule:'incoming',reason:'Same rotation number as the attachment that created the starting component.'};
  const main=k.period===1;
  return {status:'selected',...firstBranch(d,m,o.side,main),side:o.side,rule:'first-branch',reason:'Rotation number '+(o.side<0&&m>2?'−':'')+'1/'+m+(d===2||main?'':SAVED_LIFTS[d+':'+m]!==undefined?' on the lift of the saved route':' on the lift closest to straight ahead')+' · '+o.basis+'.'};
}

/* ---------- candidates ---------- */
function enumerateAttachmentCandidates(k,m){
  validInput(k.degree,m);const list=[],d=k.degree;
  for(let j=0;j<d-1;j++)for(let q=1;q<m;q++)if(gcd(q,m)===1)list.push({k:q,m,j,id:q+'/'+m+(d>2?'·'+j:''),angle:(q/m+j)/(d-1)});
  return list;
}
function continueInternalRay(k,candidate,options={}){
  const root=resolveRoot(k,options);if(root.index===null&&candidate.raw===undefined)throw new Stop('ambiguous',root.reason);
  const e=unit((candidate.raw??root.index)/(k.degree-1)+(candidate.k/candidate.m+candidate.j)/(k.degree-1));
  return {...continueCoordinate({z:C(0),c:k.center},k.degree,k.period,C(0),e,options),direction:e};
}
function solveAttachment(k,candidate,options={}){
  const ray=continueInternalRay(k,candidate,options),target=unit(candidate.k/candidate.m);
  const s=solveMultiplier(ray.z,ray.c,k.degree,k.period,target,{polish:true,iterations:12,inside:c=>abs(sub(c,ray.c))<1e-3*k.radius+64*EPS*abs(c)});
  if(!s)throw new Stop(k.radius<1e8*EPS*abs(k.center)?'precision':'unresolved','The attachment equations did not converge at the end of the internal ray.');
  const g=jet(s.z,s.c,k.degree,k.period),out=linear(g,C(0),g.U).dc;
  return {c:s.c,z:s.z,residual:s.residual,multiplierResidual:s.multiplierResidual,outward:out,points:[...ray.points.slice(0,-1).map(p=>p.c),s.c],steps:ray.steps,rejected:ray.rejected};
}

/* ---------- child ---------- */
/* At the attachment dλ_child/dλ_parent = −m²/ω, so the child center lies near a + (dc/d ln λ)(d−1)/m². If Newton from there
   does not lead to a component rooted at this attachment, the attracting cycle just beyond it is found by iteration and
   carried to its center along an internal ray. */
function validateChildComponent(k,candidate,attachment,s,options){
  const child=describe(k.degree,k.period*candidate.m,s);
  if(!precise(child))throw new Stop('precision','The child component is smaller than binary64 can resolve reliably.');
  const r=satelliteRoot(child,options);
  if(!r||r.parentPeriod!==k.period||r.m!==candidate.m||r.k!==candidate.k%candidate.m)return null;
  const gap=abs(sub(r.c,attachment.c))/child.radius;
  if(!(gap<1e-6+256*EPS*abs(attachment.c)/child.radius))return null;
  child.root=r;child.rootGap=gap;return child;
}
function findChildCenter(k,candidate,attachment,options={}){
  const d=k.degree,m=candidate.m,N=k.period*m,step=scale(attachment.outward,1/(m*m)),tried=[];
  if(N>(options.maxPeriod||LIMITS.maxPeriod))throw new Stop('budget','The child period '+N+' is above the orbit-length limit '+(options.maxPeriod||LIMITS.maxPeriod)+'.');
  for(const f of [1,.85,1.2,.7,1.45]){
    check(options);
    const s=solveCenter(add(attachment.c,scale(step,f)),d,N,1.5*abs(step));
    if(!s||tried.some(c=>abs(sub(c,s.c))<1e-6*abs(step)))continue;
    tried.push(s.c);
    try{const child=validateChildComponent(k,candidate,attachment,s,options);if(child)return {child,method:'Newton from the bifurcation estimate'};}
    catch(e){if(!(e instanceof Stop)||e.status!=='unresolved')throw e;}
  }
  for(const f of [.35,.5,.2]){
    check(options);
    try{
      const next=resolveParentComponent({degree:d,parameter:add(attachment.c,scale(step,f)),period:N},options);
      if(next.period!==N)continue;
      const child=validateChildComponent(k,candidate,attachment,{c:next.center,residual:next.residual,error:next.centerError,minDivisor:next.minDivisor},options);
      if(child)return {child,method:'continuation of the attracting cycle beyond the attachment'};
    }catch(e){if(!(e instanceof Stop)||e.status!=='unresolved')throw e;}
  }
  throw new Stop('unresolved','No period-'+N+' center rooted at this attachment was verified.');
}

/* ---------- external angles ---------- */
/* Follow the parameter ray through c0 outward: z_n(c) = f_c^n(0) keeps its argument while its modulus grows from R to R^d,
   then n drops by one. The external angle of z_n is d^(n−1)θ, so each level yields one exact base-d digit of θ. */
function traceOutward(c0,d,options={}){
  const R=d===2?1e4:1e3,top=Math.log(R)*d,points=[];
  let c=c0,n=1,z=c;const cap=options.maxRayLevel||LIMITS.maxRayLevel;
  while(abs(z)<R){z=add(powInt(z,d),c);if(++n>cap||!finite(z))return null;}
  const levels=[];
  const at=(x,N)=>{let z=C(0),v=C(0);for(let i=0;i<N;i++){v=add(scale(mul(powInt(z,d-1),v),d),C(1));z=add(powInt(z,d),x);if(!finite(z)||!finite(v))return null;}return {z,v};};
  for(;n>=1;n--){
    check(options);
    let o=at(c,n);if(!o)return null;
    const phase=arg(o.z);levels[n]=turn(o.z);let L=Math.log(abs(o.z)),h=(top-L)/6;
    if(n===1)break;
    while(L<top-1e-12){
      const next=Math.min(top,L+h),T=C(Math.exp(next)*Math.cos(phase),Math.exp(next)*Math.sin(phase));
      let x=c,ok=false,first=0;
      for(let i=0;i<8;i++){const q=at(x,n);if(!q)break;const s=div(sub(q.z,T),q.v),size=abs(s);if(!i)first=size;else if(size>first)break;x=sub(x,s);if(size<1e-11*abs(x)||size<1e-7*first){ok=true;break;}}
      // log z_n is nearly linear in c over a safe step
      if(ok){const e=at(x,n);ok=!!e&&abs(sub(e.z,T))<1e-3*abs(T);}
      if(!ok){h/=2;if(h<1e-4)return null;continue;}
      c=x;L=next;h=Math.min((top-Math.log(R))/4,h*1.4);points.push(c);
    }
  }
  const digits=[];let error=0;
  for(let i=1;i<levels.length-1;i++){const x=d*levels[i]-levels[i+1],g=Math.round(x);error=Math.max(error,Math.abs(x-g));digits.push((g%d+d)%d);}
  return error<.05?{digits,points}:null;
}
function periodicAngle(trace,d,L){
  if(!trace||trace.digits.length<2*L+2)return null;
  for(let i=0;i<L+Math.min(L,4);i++)if(i+L<trace.digits.length&&trace.digits[i]!==trace.digits[i+L])return null;
  let n=0n;for(let i=0;i<L;i++)n=n*BigInt(d)+BigInt(trace.digits[i]);
  const D=BigInt(d)**BigInt(L)-1n;return {n:n%D,D};
}
const reduce=(n,D)=>{let a=n,b=D;while(b)[a,b]=[b,a%b];return n===0n?'0/1':(n/a)+'/'+(D/a);};
function raysAt(point,L,d,options){   // point(η) → parameters near the landing point, one side; two agreeing distances are required
  let last=null;
  for(let i=0;i<10;i++){
    check(options);
    const c=point(.24/2**i),t=traceOutward(c,d,options),a=periodicAngle(t,d,L);
    if(a&&last&&a.n===last.n)return {...a,points:t.points};
    if(a)last=a;
  }
  return null;
}
/* Ahead of a cusp the exterior is only the wedge |y| < const·x^1.5 (in units of the component), so both sides are sampled there. */
function cuspRays(c,axis,radius,d,L,options){
  const e=scale(axis,1/abs(axis)),side=s=>{
    for(const t of [.7,.35,1]){const a=raysAt(eta=>add(c,scale(mul(e,C(2*eta,s*t*(2*eta)**1.5)),radius)),L,d,options);if(a)return a;}
    return null;
  };
  const a=side(1),b=a&&side(-1);if(!b)return null;
  return a.n===b.n?[a]:[a,b];
}
/* Exact angles. A component of period P carries d words of P base-d digits, w₀…w_(d−1): w₀ and w_(d−1) are the two rays at
   its root, the others the rays at its d−2 co-roots, counterclockwise. For the main component wᵢ is the digit i.
   Satellites of the main component: the m rays of rotation number k/m avoid the fixed angles i/(d−1), so on lift j their digits
   are j or j+1, in the order of the quadratic rotation set. Its critical-value sector is bounded by rays k−1 and k, and
   contains exactly d−2 further rays of period m: the numerators over d^m − 1 are consecutive.
   Any other component: tuning, the substitution digit i → wᵢ of the parent (Douady and Hubbard for d = 2). */
function mainSatelliteWords(d,k,m,j){
  const ray=i=>{const w=[];for(let q=0;q<m;q++){w.push(j+(i>=m-k?1:0));i=(i+k)%m;}return w;};
  const value=w=>w.reduce((n,x)=>n*BigInt(d)+BigInt(x),0n),first=value(ray(k-1)),last=value(ray(k)),words=[];
  if(last-first!==BigInt(d-1))throw new Error('Rotation set is inconsistent');
  for(let i=0;i<d;i++){let n=first+BigInt(i);const w=Array(m);for(let q=m-1;q>=0;q--){w[q]=Number(n%BigInt(d));n/=BigInt(d);}words.push(w);}
  return words;
}
function componentWords(k,options={}){
  if(k.words)return k.words;
  const d=k.degree;let words=null;
  if(k.period===1)words=Array.from({length:d},(_,i)=>[i]);
  else{
    const root=resolveRoot(k,options);
    if(root.kind==='satellite'){
      const seen=incoming(k,options),parent=seen.lift===null?null:componentWords(seen.parent,options);
      if(parent)words=mainSatelliteWords(d,seen.k,seen.m,seen.lift).map(w=>w.flatMap(x=>parent[x]));
    }else if(root.kind==='primitive'){
      const word=q=>{let n=q.n;const w=Array(k.period);for(let i=k.period-1;i>=0;i--){w[i]=Number(n%BigInt(d));n/=BigInt(d);}return w;};
      if(d===2&&!root.cusps)root.cusps=traceCusps(k,options);
      const at=i=>root.cusps?.find(q=>q.index===(root.index+i)%(d-1))?.rays;
      if(at(0)?.length===2){const pair=at(0).slice().sort((a,b)=>a.n<b.n?-1:1);words=[word(pair[0]),...Array.from({length:d-2},(_,i)=>word(at(i+1)[0])),word(pair[1])];}
    }
  }
  if(words)k.words=words;return words;
}
const angleOf=(w,d)=>reduce(w.reduce((n,x)=>n*BigInt(d)+BigInt(x),0n),BigInt(d)**BigInt(w.length)-1n);
/* The two parameter rays at an attachment, as exact fractions. */
function resolveExternalAddress(k,candidate,options={}){
  const d=k.degree,N=k.period*candidate.m;
  if(N>(options.maxAddressPeriod||LIMITS.maxAddressPeriod))return {status:'not-computed',reason:'External angles are written out up to period '+(options.maxAddressPeriod||LIMITS.maxAddressPeriod)+'.'};
  const parent=componentWords(k,options);
  if(!parent)return {status:'unverified',reason:'The external angles of the starting component were not resolved, so none are given.'};
  const words=mainSatelliteWords(d,candidate.k,candidate.m,candidate.j).map(w=>w.flatMap(x=>parent[x]));
  let base=k;while(base.root?.kind==='satellite')base=incoming(base,options).parent;
  return {status:'verified',angles:[angleOf(words[0],d),angleOf(words[d-1],d)],coRoots:words.slice(1,-1).map(w=>angleOf(w,d)),
    evidence:'Exact combinatorial angles by tuning, from the '+(base.period===1?'main component':'traced rays of the primitive period-'+base.period+' component')+'.'};
}
/* Independent numerical check used by the tests: trace from both sides of the attachment and read the digits. Accepted only
   when both angles have period N, lie in one orbit under d^P, and that orbit has rotation number k/m. */
function traceAttachmentAngles(k,candidate,attachment,options={}){
  const d=k.degree,m=candidate.m,N=k.period*m;
  const out=attachment.outward,side=s=>raysAt(eta=>add(attachment.c,add(scale(mul(out,C(0,s)),2*eta/m),scale(out,2*eta*eta/(m*m)))),N,d,options);
  const a=side(-1),b=a&&side(1);if(!b)return null;
  const D=a.D,shift=BigInt(d)**BigInt(k.period),orbit=[a.n];
  for(let i=1;i<m;i++)orbit.push(orbit[i-1]*shift%D);
  const sorted=[...new Set(orbit)].sort((x,y)=>x<y?-1:1),index=sorted.indexOf(a.n),turns=(sorted.indexOf(orbit[1%m])-index+m)%m;
  return sorted.length===m&&orbit.includes(b.n)&&a.n!==b.n&&turns===candidate.k?[reduce(a.n,D),reduce(b.n,D)]:null;
}

/* ---------- one attachment, all attachments, the cascade ---------- */
const publicComponent=k=>({degree:k.degree,period:k.period,center:k.center,radius:k.radius,residual:k.residual,centerError:k.centerError,root:k.root&&{kind:k.root.kind,index:k.root.index,parentPeriod:k.root.parentPeriod??null}});
const failure=(e,base)=>{if(!(e instanceof Stop))throw e;return {...base,status:e.status,reason:e.message};};
function computeAttachment(k,candidate,{address=false,selection=null,...options}={}){
  const base={parent:publicComponent(k),parentPeriod:k.period,childPeriod:k.period*candidate.m,rotation:{k:candidate.k,m:candidate.m},lift:candidate.j,id:candidate.id,precision:'binary64',selection};
  let at=null;
  try{
    at=solveAttachment(k,candidate,options);
    Object.assign(base,{attachment:at.c,ray:at.points,residuals:{cycle:at.residual,multiplier:at.multiplierResidual}});
    const {child,method}=findChildCenter(k,candidate,at,options);
    if(!(child.radius>0))throw new Stop('precision','The child center could not be separated from the attachment.');
    const back=child.root.points.slice().reverse();back[0]=at.c;
    Object.assign(base,{status:'verified',childCenter:child.center,childRadius:child.radius,childRay:back,method});
    base.residuals.center=child.residual;base.residuals.centerError=child.centerError;
    base.evidence={exactPeriod:child.period,smallestShorterReturn:child.minDivisor,rootGap:child.rootGap,text:'The internal ray of the child at multiplier 1 ends at this attachment (gap '+child.rootGap.toExponential(1)+' of its radius), and no shorter return of the critical orbit is zero.'};
    base.external=address?resolveExternalAddress(k,candidate,options):{status:'not-computed',reason:'Not requested.'};
    Object.defineProperty(base,'child',{value:child,enumerable:false});
    return base;
  }catch(e){return failure(e,base);}
}
const cache=new Map();
function remember(key,make){
  if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v;}
  const v=make();if(v.status==='verified'){cache.set(key,v);if(cache.size>64)cache.delete(cache.keys().next().value);}return v;
}
function findNextAttachment(k,m,context=null,options={}){
  try{
    validInput(k.degree,m);check(options);
    if(k.period*m>(options.maxPeriod||LIMITS.maxPeriod))throw new Stop('budget','The next period '+k.period*m+' is above the orbit-length limit '+(options.maxPeriod||LIMITS.maxPeriod)+'.');
    const pick=selectCandidate(k,m,context,options);
    if(pick.status!=='selected')return {status:'ambiguous',reason:pick.reason,parent:publicComponent(k),parentPeriod:k.period};
    const candidate=enumerateAttachmentCandidates(k,m).find(q=>q.k===pick.k&&q.j===pick.j);
    const key=[k.degree,k.period,k.center.re,k.center.im,m,pick.k,pick.j,!!options.address].join();
    const result=remember(key,()=>computeAttachment(k,candidate,options));
    const out={...result,selection:pick,context:{m,k:pick.k,j:k.period===1?null:pick.j,side:pick.side}};
    Object.defineProperty(out,'child',{value:result.child,enumerable:false});return out;
  }catch(e){return failure(e,{parent:publicComponent(k),parentPeriod:k.period});}
}
/* Every candidate of one component, with the one the policy selects marked. */
function findAttachments(input,options={}){
  const started=Date.now(),o={...options,deadline:options.deadline||started+(options.maxMilliseconds||20000)};
  try{
    validInput(input.degree,input.multiplier);
    const k=resolveParentComponent(input,o);options.onProgress?.({stage:'component',period:k.period,center:k.center});
    if(k.period*input.multiplier>(options.maxPeriod||LIMITS.maxPeriod))throw new Stop('budget','The child period '+k.period*input.multiplier+' is above the orbit-length limit.');
    const pick=selectCandidate(k,input.multiplier,input.context,o);
    let all=enumerateAttachmentCandidates(k,input.multiplier);const total=all.length;
    if(pick.status!=='selected')all=all.map(q=>({...q,raw:0}));
    const max=options.maxCandidates||LIMITS.maxCandidates,chosen=all.find(q=>q.k===pick.k&&q.j===pick.j);
    const order=[...(chosen?[chosen]:[]),...all.filter(q=>q!==chosen)].slice(0,max),results=[];
    let stopped=null;
    for(const q of order){
      const r=computeAttachment(k,q,{...o,address:options.address!==false,selection:q===chosen?pick:null});
      if(r.status==='cancelled')throw new Stop('cancelled','Cancelled');
      if(r.status==='budget'&&Date.now()>o.deadline){stopped=r.reason;break;}
      results.push({...r,selected:q===chosen});options.onProgress?.({stage:'candidate',done:results.length,total:order.length});
    }
    return {status:'done',parent:publicComponent(k),multiplier:input.multiplier,selection:pick,total,results,note:stopped||(total>order.length?'Showing '+order.length+' of '+total+' candidates.':null),milliseconds:Date.now()-started};
  }catch(e){return failure(e,{milliseconds:Date.now()-started});}
}
/* δ as the last gap ratio and the limit by geometric extrapolation (the method of cascade-estimates.json). Reported only when
   two successive ratios agree and the last two extrapolated limits lie well inside the last gap. */
function estimateAccumulation(centers,d,P,m){
  const fail=reason=>({status:'unresolved',reason});
  if(centers.length<4)return fail('At least four verified centers are needed for a stable estimate.');
  const at=i=>{const a=sub(centers[i-1],centers[i-2]),b=sub(centers[i],centers[i-1]),delta=div(a,b);return {delta,gap:abs(b),limit:add(centers[i],div(b,sub(delta,C(1))))};};
  // rounding eventually spoils the last ratios, so the pair that agrees best is used; the limit starts at the last center
  let q=null,p=null,drift=Infinity;
  for(let i=3;i<centers.length;i++){const a=at(i-1),b=at(i),x=abs(sub(b.delta,a.delta))/abs(b.delta);if(x<drift){p=a;q=b;drift=x;}}
  if(!q||!finite(q.limit)||!(abs(q.delta)>1.5))return fail('The gaps between centers do not shrink geometrically yet.');
  const n=centers.length-1,gap=sub(centers[n],centers[n-1]),limit=add(centers[n],div(gap,sub(q.delta,C(1)))),shift=abs(sub(limit,q.limit))||abs(gap)*drift;
  if(drift>.05||shift>.05*p.gap)return fail('The gap ratio has not settled (change '+(100*drift).toFixed(1)+'%).');
  // α: ratio of critical returns at the limit. Deep ratios suffer from the error of the limit, so as for δ the two successive
  // ratios that agree best are used, and without two that agree within 2% there is no measured α.
  const uncertainty=Math.max(shift,8*EPS*abs(limit)),rows=[];let z=C(0),N=P,i=0;
  for(let level=0;level<centers.length;level++){for(;i<N;i++)z=add(powInt(z,d),limit);rows.push(z);N*=m;}
  let alpha=null,alphaDrift=Infinity,previous=null;
  for(let l=1;l<rows.length-1&&P*m**l<=4096;l++){
    const x=div(rows[l-1],rows[l]);if(!finite(x)||!(abs(x)>1))break;
    const change=previous?abs(sub(x,previous))/abs(x):Infinity;if(change<alphaDrift){alpha=x;alphaDrift=change;}
    previous=x;
  }
  if(!(alphaDrift<=.02))alpha=null;
  return {status:'estimated',limit,delta:q.delta,alpha,alphaDrift:alpha?alphaDrift:null,returnScale:rows[0],drift,uncertainty};
}
/* The Path Finder's recursion: parent → attachment → child → parent, until a budget or a failure ends it. */
function discoverCascade(input,options={}){
  const started=Date.now(),o={...options,deadline:options.deadline||started+(options.maxMilliseconds||LIMITS.maxMilliseconds)};
  const steps=[],components=[];let context=input.context||null,stop=null;
  try{
    validInput(input.degree,input.multiplier);
    let k=resolveParentComponent(input,o);components.push(k);options.onProgress?.({stage:'component',period:k.period,center:k.center});
    const max=Math.min(options.maxGenerations||LIMITS.maxGenerations,64);
    for(let n=0;;n++){
      if(n>=max){stop={status:'budget',reason:'The generation limit '+max+' was reached.'};break;}
      const r=findNextAttachment(k,input.multiplier,context,o);
      if(r.status!=='verified'){stop={status:r.status,reason:r.reason};break;}
      if(components.some(q=>abs(sub(q.center,r.childCenter))<=1e-3*Math.min(q.radius,r.childRadius))){stop={status:'unresolved',reason:'The search returned to a component already on the path.'};break;}
      steps.push(r);context=r.context;k=r.child;components.push(k);
      options.onProgress?.({stage:'generation',generation:n+1,period:k.period});
    }
  }catch(e){const f=failure(e,{});if(!components.length)return {...f,steps,centers:[],milliseconds:Date.now()-started};stop=f;}
  const centers=components.map(k=>k.center);
  return {status:stop.status==='cancelled'?'cancelled':steps.length?'partial':stop.status,stop,degree:input.degree,multiplier:input.multiplier,basePeriod:components[0].period,
    components:components.map(publicComponent),centers,periods:components.map(k=>k.period),steps,context,precision:'binary64',
    accumulation:estimateAccumulation(centers,input.degree,components[0].period,input.multiplier),milliseconds:Date.now()-started};
}

/* Real quadratic additive paths. Two centers specify the direction and the
   kneading prefix; unlike a satellite cascade, no multiplier ray attaches
   period p to p+q. We keep the previous critical itinerary and check the
   new itinerary block, primitive period and closest returns. Finite binary64
   search/estimates, not a proof of uniqueness for arbitrary starting pairs. */
function realOrbit(c,N){
  let z=0,v=0;const values=[],derivatives=[];
  for(let i=0;i<N;i++){v=2*z*v+1;z=z*z+c;if(!Number.isFinite(v)||!(Math.abs(z)<1e6))return null;values.push(z);derivatives.push(v);}
  return {z,v,values,derivatives};
}
const record=(o,p)=>p===1||Math.abs(o.values[p-1])<Math.min(...o.values.slice(0,p-1).map(Math.abs));
const signs=o=>o.values.slice(0,-1).map(Math.sign);
const prefix=(o,word)=>!!o&&word.every((v,i)=>v===Math.sign(o.values[i]));
function fibSeed(a){
  if(!a||!Number.isInteger(a.period)||a.period<1||a.period>512||!finite(a.center)||Math.abs(a.center.im)>1e-12)throw new Stop('unsupported','Choose a real quadratic bulb center (period ≤ 512). Complex-bulb Fibonacci tuning is not supported yet.');
  const root=solveCenter(C(a.center.re),2,a.period,1e-7);
  if(!root||Math.abs(root.c.re-a.center.re)>1e-8)throw new Stop('unresolved','A starting center could not be verified.');
  const c=root.c.re,o=realOrbit(c,a.period);
  return {c,period:a.period,o};
}
// A numerical return interval Δ gives the next period q=p+Δ, not a
// parameter coordinate. Use the unique doubling attachment as the outward
// direction. For Δ=p that attachment supplies the second seed directly;
// other intervals use a bounded real-root search with the same itinerary tests.
function compatibleFibSeeds(a,b){
  return a.period<b.period&&a.c!==b.c&&prefix(b.o,signs(a.o))&&record(b.o,a.period)&&
    !Array.from({length:b.period-a.period-1},(_,i)=>a.period+i+1).some(k=>record(b.o,k));
}
function fibInitial(a,gap,options){
  const p=a.period,q=p+gap;
  if(!Number.isInteger(gap)||gap<1||q>512)throw new Stop('unsupported','The initial return interval must be a positive integer, with p + Δ ≤ 512.');
  const parent=resolveParentComponent({degree:2,period:p,center:C(a.c)},options);
  const child=findNextAttachment(parent,2,null,{...options,address:false});
  if(child.status!=='verified')throw new Stop(child.status,child.reason||'Could not resolve the first doubling attachment.');
  const first=fibSeed({period:2*p,center:child.childCenter});
  if(gap===p)return first;
  const dir=Math.sign(first.c-a.c),reach=Math.abs(first.c-a.c),floor=512*EPS*Math.max(1,Math.abs(a.c)),word=signs(a.o);
  const boundary=dir<0?-2:.25,maxDistance=Math.abs(boundary-a.c);
  let x=a.c+dir*floor,old=realOrbit(x,q);
  // As periods grow, roots may be unresolved between samples. Do not
  // claim a complete enumeration or accept a root without branch checks.
  for(let t=floor,i=0;i<12000&&t<maxDistance;i++){
    check(options);
    const next=Math.min(maxDistance,t+Math.min(Math.max(floor,t*.04),reach/32,1/(16*q*q)));
    if(next===t)break;
    const y=a.c+dir*next,o=realOrbit(y,q);
    if(!old||!o||!prefix(o,word))break;
    if(old.z*o.z<=0){
      let lo=x,hi=y,ol=old,oh=o;
      for(let j=0;j<70;j++){const m=(lo+hi)/2;if(m===lo||m===hi)break;const om=realOrbit(m,q);if(!om)break;
        if(ol.z*om.z>0){lo=m;ol=om;}else{hi=m;oh=om;}
      }
      const seed=Math.abs(ol.z)<Math.abs(oh.z)?lo:hi,root=solveCenter(C(seed),2,q,Math.abs(y-x)+floor);
      if(root&&Math.abs(root.c.re-a.c)>floor&&Math.abs(root.c.re-seed)<=floor){
        const b={c:root.c.re,period:q,o:realOrbit(root.c.re,q)};
        if(compatibleFibSeeds(a,b))return b;
      }
    }
    x=y;old=o;t=next;
  }
  throw new Stop('unresolved','No compatible second center of period '+q+' was resolved on the outward branch. Try the automatic doubling interval or choose the second center manually.');
}
function fibNext(a,b,options){
  const p=a.period,q=b.period,N=p+q,gap=Math.abs(b.c-a.c),dir=Math.sign(b.c-a.c);
  const floor=512*EPS*Math.max(1,Math.abs(b.c));
  if(N>512||gap<=floor)throw new Stop('precision','Reached the finite return/parameter precision limit.');
  const word=signs(b.o).concat(Math.sign(b.o.v*dir),signs(a.o));
  let prev=b.c,op=realOrbit(prev,N);
  for(let t=Math.max(gap*2**-35,8*EPS*Math.max(1,Math.abs(b.c)));t<=gap*2;t*=1.12){
    check(options);const x=b.c+dir*t;if(x<-2||x>.25)break;
    const o=realOrbit(x,N);if(!o||!op)break;
    if(o.z*op.z<=0){
      let lo=prev,hi=x,ol=op,oh=o;
      for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(mid===lo||mid===hi)break;const om=realOrbit(mid,N);if(!om)break;if(om.z*ol.z>0){lo=mid;ol=om;}else{hi=mid;oh=om;}}
      const [c,r]=Math.abs(ol.z)<Math.abs(oh.z)?[lo,ol]:[hi,oh];
      if(Math.abs(c-b.c)<=floor)throw new Stop('precision','Next center is too close to resolve reliably in binary64.');
      const root=solveCenter(C(c),2,N,Math.abs(x-prev)+floor);
      if(!root||Math.abs(root.c.re-c)>floor||!prefix(r,word)||![p,q,N].every(k=>record(r,k)))throw new Stop('unresolved','The candidate does not satisfy the primitive-period, kneading and closest-return tests.');
      const refined=realOrbit(root.c.re,N);
      if(!prefix(refined,word)||![p,q,N].every(k=>record(refined,k)))throw new Stop('unresolved','The refined center lost the requested itinerary.');
      return {c:root.c.re,period:N,o:refined};
    }
    if(!prefix(o,word))throw new Stop('unresolved','The search left the prescribed kneading branch before reaching the next center.');
    prev=x;op=o;
  }
  throw new Stop('unresolved','No next center was resolved in the bounded outward search.');
}
function fibEstimate(rows){
  if(rows.length<5)return null;
  const gaps=rows.slice(1).map((r,i)=>Math.abs(r.c-rows[i].c)),g=gaps.at(-1),r=g/gaps.at(-2),old=gaps.at(-2)/gaps.at(-3);
  if(!(r>0&&r<.25&&r<old&&old<.5))return null;
  const last=rows.at(-1),dir=Math.sign(last.c-rows.at(-2).c),tail=g*r/(1-r),limit=last.c+dir*tail;
  if(limit===last.c||limit<-2||limit>.25)return null;
  // The variable ratios decrease, so this is only an extrapolation. The
  // whole tail estimate is retained as an uncertainty, not a certified bound.
  return {limit:C(limit),uncertainty:Math.max(tail,8*EPS*Math.max(1,Math.abs(limit))),status:'estimated'};
}
function fibonacciLevels(c,p,q,uncertainty=0){
  const times=[];let a=p,b=q;
  for(let k=0;k<15&&a<=512;k++){
    const o=realOrbit(c,a),err=Math.max(uncertainty,8*EPS*Math.max(1,Math.abs(c)));
    if(!o||!record(o,a)||Math.abs(o.z)<=8*err*(Math.abs(o.v)+1))break;
    times.push(a);[a,b]=[b,a+b];
  }
  return times;
}
function discoverFibonacci(input,options={}){
  const rows=[];let stop;
  options={...options,deadline:Date.now()+Math.min(options.maxMilliseconds||8000,8000)};
  try{
    if(input.degree!==2)throw new Stop('unsupported','Fibonacci discovery currently supports the real quadratic family only.');
    let a=fibSeed(input.start||input.a),b=input.start?fibInitial(a,input.gap,options):fibSeed(input.b);
    if(!compatibleFibSeeds(a,b))throw new Stop('unresolved','The second center must have a larger period, a matching kneading prefix, and the first period as its previous closest return.');
    rows.push(a,b);
    options.onProgress?.({stage:'seeds',periods:[a.period,b.period]});
    for(let i=0;i<10;i++){
      const next=fibNext(a,b,options);rows.push(next);[a,b]=[b,next];
      options.onProgress?.({stage:'generation',generation:i+1,period:next.period});
    }
    stop={status:'budget',reason:'Generation limit reached.'};
  }catch(e){stop=failure(e,{});}
  return {status:rows.length>2?'partial':stop.status,stop,degree:2,periods:rows.map(r=>r.period),centers:rows.map(r=>C(r.c)),accumulation:stop.status==='precision'||stop.status==='budget'?fibEstimate(rows):null};
}

/* Golden rotation: all targets are on the SAME multiplier disk. The limit
   is solved independently, not extrapolated from the rational attachments. */
function validGoldenAddress(external,p,a,b){
  if(external?.status!=='verified'||external.angles?.length!==2)return false;
  const D=2n**BigInt(p*b)-1n,shift=2n**BigInt(p);
  const nums=external.angles.map(x=>{const [n,d]=x.split('/').map(BigInt);return D%d===0n?n*(D/d):null;});
  if(nums.some(x=>x===null)||nums[0]===nums[1])return false;
  const orbit=[nums[0]];
  for(let j=1;j<b;j++)orbit.push(orbit.at(-1)*shift%D);
  if(new Set(orbit).size!==b||!orbit.includes(nums[1])||orbit.at(-1)*shift%D!==nums[0])return false;
  const sorted=orbit.slice().sort((x,y)=>x<y?-1:1);
  return (sorted.indexOf(orbit[1])-sorted.indexOf(nums[0])+b)%b===a;
}
function discoverGolden(input,options={}){
  const o={...options,deadline:Date.now()+LIMITS.maxMilliseconds};
  if(input.degree!==2)return {status:'unsupported',reason:'Golden tuning currently supports quadratic components only.'};
  const k=resolveParentComponent(input,o),rows=[],omega=(Math.sqrt(5)-1)/2;
  const solve=t=>{
    const target=unit(t),r=continueCoordinate({z:C(0),c:k.center},2,k.period,C(0),target,o);
    const s=solveMultiplier(r.z,r.c,2,k.period,target,{polish:true,inside:c=>abs(sub(c,r.c))<1e-3*k.radius+64*EPS*abs(c)});
    if(!s||s.residual>1e-10||s.multiplierResidual>1e-8)throw new Stop('precision','Multiplier solution could not be verified.');
    for(const d of divisors(k.period))if(abs(sub(jet(s.z,s.c,2,d).w,s.z))<1e-9)throw new Stop('precision','The cycle period could not be verified.');
    return s;
  };
  const limit=solve(omega);
  let a=1,b=2;
  for(let i=0;i<9;i++){
    check(o);
    const s=solve(a/b);
    let external;
    try{external=resolveExternalAddress(k,{k:a,m:b,j:0},{...o,maxAddressPeriod:1024});if(external.status==='verified'&&!validGoldenAddress(external,k.period,a,b))external={status:'unverified',reason:'Tuned ray pair failed its exact rotation-orbit check.'};}
    catch(e){external={status:'unverified',reason:e.message};}
    rows.push({...s,numerator:a,denominator:b,period:k.period*b,external});
    options.onProgress?.({stage:'golden',numerator:a,denominator:b});
    [a,b]=[b,a+b];
  }
  return {status:'verified',degree:2,period:k.period,center:k.center,rows,limit,omega};
}

/* Siblings of a fixed quadratic parent. No period sequence is used to infer a center:
   every child is separately verified by the existing attachment/child solver.
   The sampled multiplier contour is interior (radius .995), not a certified boundary. */
function satelliteTransform(root,center){
 const scale=sub(center,root);
 if(!finite(root)||!finite(center)||!(abs(scale)>0))throw new Error('Degenerate satellite chart');
 return {root,center,scale,toNormalized:c=>div(sub(c,root),scale),toParameter:w=>add(root,mul(scale,w))};
}
function satelliteContour(k,chart,o){
 const samples=48,radius=.995,points=[];
 let from=C(0),state={z:C(0),c:k.center};
 for(let i=0;i<samples;i++){
  const to=scale(unit(i/samples),radius);
  state=continueCoordinate(state,2,k.period,from,to,o);from=to;
  const j=jet(state.z,state.c,2,k.period);
  if(!j||abs(sub(j.w,state.z))>1e-9||abs(sub(j.U,to))>1e-7)throw new Stop('precision','Multiplier contour residual too large.');
  points.push(chart.toNormalized(state.c));
 }
 let area=0;
 for(let i=0;i<samples;i++){const a=points[i],b=points[(i+1)%samples];area+=a.re*b.im-a.im*b.re;}
 return {radius,samples,points,area:Math.abs(area)/2};
}
function discoverSatellites(input,options={}){
 if(input.degree!==2)return {status:'unsupported',reason:'Satellite geometry supports quadratic components only.',rows:[]};
 const ns=input.denominators;
 if(!Array.isArray(ns)||!ns.length||ns.length>32||new Set(ns).size!==ns.length||ns.some(n=>!Number.isInteger(n)||n<2||n>128))
  return {status:'unsupported',reason:'Choose up to 32 distinct denominators from 2 to 128.',rows:[]};
 const rows=[],o={...options,deadline:Date.now()+(options.maxMilliseconds||30000)},side=input.side===-1?-1:1;
 let parent;
 try{parent=resolveParentComponent(input,o);}catch(e){return failure(e,{rows});}
 for(const n of ns){
  try{
   check(o);
   const numerator=side===1?1:n-1;
   const candidate=enumerateAttachmentCandidates(parent,n).find(q=>q.k===numerator&&q.j===0);
   const a=computeAttachment(parent,candidate,{...o,address:true});
   if(a.status!=='verified'){rows.push({n,numerator,status:a.status,reason:a.reason});continue;}
   const chart=satelliteTransform(a.attachment,a.childCenter);
   const cascade=discoverCascade({degree:2,center:a.childCenter,period:a.childPeriod,multiplier:2},{...o,address:false,maxGenerations:options.maxGenerations||8});
   const estimate=cascade.accumulation?.status==='estimated'?cascade.accumulation:null;
   const previous=rows.filter(r=>r.contour).at(-1);
   let contour=null,contourReason=null;
   try{contour=satelliteContour(a.child,chart,o);}catch(e){contourReason=e.message;}
   const row={n,numerator,status:'verified',period:a.childPeriod,root:a.attachment,center:a.childCenter,external:a.external,
    bifurcation:cascade.steps?.[0]?.attachment||null,centers:cascade.centers||[a.childCenter],steps:cascade.steps||[],stop:cascade.stop,
    accumulation:estimate?.limit||null,uncertainty:estimate?.uncertainty??null,normalized:estimate?chart.toNormalized(estimate.limit):null,
    normalizedUncertainty:estimate?estimate.uncertainty/abs(chart.scale):null,contour,contourReason,
    difference:contour&&previous?{from:previous.n,max:Math.max(...contour.points.map((w,i)=>abs(sub(w,previous.contour.points[i]))))}:null};
   rows.push(row);options.onProgress?.({stage:'satellite',n,status:'verified',done:rows.length,total:ns.length});
  }catch(e){const f=failure(e,{});rows.push({n,...f});if(f.status==='budget'||f.status==='cancelled')break;}
 }
 return {status:rows.some(r=>r.status==='verified')?'partial':'unresolved',parent:publicComponent(parent),rows,requested:ns,precision:'binary64'};
}

return {workerProtocol:4,LIMITS,jet,solveMultiplier,solveCenter,continueCoordinate,attractingCycle,resolveParentComponent,resolveRoot,incoming,orientation,firstBranch,mirror,SAVED_LIFTS,
  enumerateAttachmentCandidates,continueInternalRay,solveAttachment,resolveExternalAddress,traceAttachmentAngles,componentWords,findChildCenter,validateChildComponent,selectCandidate,
  computeAttachment,findNextAttachment,findAttachments,discoverCascade,discoverFibonacci,discoverGolden,discoverSatellites,satelliteTransform,fibonacciLevels,estimateAccumulation,traceOutward,clearCache:()=>cache.clear()};
});

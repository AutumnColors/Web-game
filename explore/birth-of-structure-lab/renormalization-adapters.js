/* Renormalization adapters: what the Renormalization circle needs to know about a dynamical plane, without DOM.

     Gₙ(w) = Aₙ [f^N(q + w/Aₙ) − q],   N = p·mⁿ

   q  the renormalization centre (a critical point, or a chosen regular point for experiments)
   p  base return time (1 for the map itself, larger for a cascade inside a periodic window)
   m  multiplier per level, Aₙ cumulative complex scale (αⁿ, or measured from the critical orbit)

   Every value comes from the family's own evaluation kernel (family-kernels.js evalF, or zᵈ + c); nothing is replaced by a
   Taylor polynomial. An undeclared family has no renormalization provider: it is explicitly unavailable.
   Numerical searches and experimental or spatial providers must be deliberately declared and tested.

   Capability status
     classical     critical-point renormalization with the native return map
     experimental  an explicitly supported nonclassical rescaled native return map
     spatial       only the magnification of the native picture; `reason` says why
     unavailable   no declared provider for this family or the current configuration
   A status describes the operator. It never says that a parameter lies on a cascade: see match(). */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./renormalization-math.js'),require('./family-kernels.js'),require('./newton-renormalization.js'),require('../../shared/parameters/library.js'));
  else root.RenormalizationAdapters=factory(root.RenormalizationMath,root.FamilyKernels,root.NewtonReturns,root.ImportantParameters);
})(typeof globalThis!=='undefined'?globalThis:self,(R,FK,Newton,Library)=>{
'use strict';
const {C,mul,div,sub,abs,arg,finite,powInt}=R, K=FK.kernel, PI=Math.PI;
const add=(a,b)=>C(a.re+b.re,a.im+b.im);
const EPS=2.220446049250313e-16;
const round=v=>+v.toPrecision(9);

/* ---------- evaluation ---------- */
// native(N, x, y, out): out = [f^N(z), (f^N)′(z)], returns 0 when valid (1 pole, 2 overflow, 3 unresolved)
function polynomialSystem(c){
  const a=c.seed.re, b=c.seed.im, d=c.juliaPower;
  return (N,x,y,out)=>{
    let u=1, v=0;
    for(let k=0;k<N;k++){
      let wr=1, wi=0, br=x, bi=y;   // zᵈ⁻¹ by repeated squaring, as in return-map.js
      for(let e=d-1;;){ if(e&1){ const t=wr*br-wi*bi; wi=wr*bi+wi*br; wr=t; } e>>=1; if(!e) break; const t=br*br-bi*bi; bi=2*br*bi; br=t; }
      const t=d*(wr*u-wi*v); v=d*(wr*v+wi*u); u=t;
      const s=wr*x-wi*y+a; y=wr*y+wi*x+b; x=s;
      if(!(Math.abs(x)<1e75&&Math.abs(y)<1e75)) return 2;
    }
    out[0]=x; out[1]=y; out[2]=u; out[3]=v; return 0;
  };
}
function kernelSystem(c){
  const P=FK.workerParams(c.fractal,c.fk);
  return (N,x,y,out)=>K.familyIterate(P,N,x,y,out);
}

/* ---------- critical points located numerically ---------- */
const buffer=new Float64Array(4);
const slope=(run,z)=>run(1,z.re,z.im,buffer)?null:C(buffer[2],buffer[3]);
// Newton for f′ = 0 from one start; null unless it converges to a regular point with f′ = 0
function polish(run,z){
  for(let k=0;k<60;k++){
    const h=1e-6*Math.max(1,abs(z)), d=slope(run,z), a=slope(run,C(z.re+h,z.im)), b=slope(run,C(z.re-h,z.im));
    if(!d||!a||!b) return null;
    const second=C((a.re-b.re)/(2*h),(a.im-b.im)/(2*h)); if(!(abs(second)>1e-14)) return abs(d)<1e-9?z:null;
    let step=div(d,second); const size=abs(step), cap=.5*Math.max(1,abs(z)); if(size>cap) step=C(step.re*cap/size,step.im*cap/size);
    z=sub(z,step); if(!finite(z)) return null;
    if(abs(step)<1e-13*Math.max(1,abs(z))) break;
  }
  const d=slope(run,z), h=1e-3*Math.max(1,abs(z)), near=slope(run,C(z.re+h,z.im));
  return d&&near&&abs(d)<=1e-7*Math.max(1e-6,abs(near)/h)?z:null;   // small against f″, so a slow pole or flat region is refused
}
// Local critical order of f at q = 1 + zeros of f′ inside a small circle (argument principle); 0 when f is not regular there
function criticalOrder(run,q,r=1e-3){
  let turn=0,last=null;
  for(let k=0;k<=96;k++){
    const t=2*PI*k/96, d=slope(run,C(q.re+r*Math.cos(t),q.im+r*Math.sin(t))); if(!d||!(abs(d)>0)) return 0;
    const a=arg(d); if(last!==null){ let s=a-last; s-=2*PI*Math.round(s/(2*PI)); turn+=s; } last=a;
  }
  return Math.abs(Math.round(turn/(2*PI)))+1;
}
const searchCache=new Map();
function searchCritical(run,key,box,seeds=13){
  if(searchCache.has(key)) return searchCache.get(key);
  const found=[];
  for(let a=0;a<seeds;a++) for(let b=0;b<seeds;b++){
    const z=polish(run,C(box.cx+box.w*((a+.5)/seeds-.5),box.cy+box.w*((b+.5)/seeds-.5)));
    if(!z||Math.abs(z.re-box.cx)>box.w/2||Math.abs(z.im-box.cy)>box.w/2||found.some(q=>abs(sub(q,z))<1e-7*Math.max(1,abs(z)))) continue;
    if(Math.abs(z.im)<1e-12) z.im=0; if(Math.abs(z.re)<1e-12) z.re=0;
    const order=criticalOrder(run,z); if(order>=2) found.push({...z,order});
  }
  const middle=C(box.cx,box.cy); found.sort((p,q)=>abs(sub(p,middle))-abs(sub(q,middle)));
  if(searchCache.size>24) searchCache.clear(); searchCache.set(key,found); return found;
}
const located=(z,extra={})=>({id:'n'+round(z.re)+','+round(z.im),re:z.re,im:z.im,order:z.order,label:'critical point '+R.format(z,6),free:true,...extra});

/* ---------- optional declared family providers ----------
   centers(p, tools): critical points, the default first. A family adds only what its mathematics fixes; everything else
   (return maps, measured scales, matching, diagnostics) is shared. */
const single=(order,label='critical point 0')=>[{id:'c0',re:0,im:0,order,label,free:true}];
const sqrtC=z=>{ const r=Math.sqrt(abs(z)), t=arg(z)/2; return C(r*Math.cos(t),r*Math.sin(t)); };
const RULES={
  logarithm:{status:'spatial',regular:true,reason:'The pure logarithm has no finite critical point. Spatial magnification is available; no return-map provider is declared.'},
  logsquared:{status:'spatial',regular:true,reason:'The squared logarithm has a critical point at 1; return-map renormalization has not yet been validated. Spatial magnification only.'},
  logsine:{status:'spatial',regular:true,reason:'Logarithmic return-map renormalization has not been established; spatial magnification only.'},
  competinglogs:{status:'spatial',regular:true,reason:'Return-map renormalization has not been established; spatial magnification only.'},
  breathingchirp:{status:'spatial',regular:true,reason:'Return-map renormalization has not been established; spatial magnification only.'},
  inversechirp:{status:'spatial',regular:true,reason:'Return-map renormalization has not been established; spatial magnification only.'},
  exponentialchirp:{status:'spatial',regular:true,reason:'Return-map renormalization has not been established; spatial magnification only.'},
  scalecollision:{status:'spatial',regular:true,reason:'Return-map renormalization has not been established; spatial magnification only.'},
  logchirp:{status:'spatial',regular:true,reason:'Logarithmic return-map renormalization has not been established; spatial magnification only.'},
  expinversion:{status:'spatial',regular:true,reason:'Exponential Inversion return maps are not supported yet. Only spatial magnification is available; zero is an essential singularity for nonzero λ, not a critical point.'},
  sine:{status:'classical',note:'Critical points π/2 + kπ, order 2.',
    centers:(p,t)=>{ if(!abs(p.lambda)) return []; const at=t.near?Math.round((t.near.re-PI/2)/PI):0, ks=[...new Set([0,-1,1,-2,2,at])].filter(k=>Math.abs(k)<1e6);
      return ks.map(k=>({id:'k'+k,re:PI/2+k*PI,im:0,order:2,label:'π/2'+(k?(k>0?' + ':' − ')+(Math.abs(k)>1?Math.abs(k):'')+'π':''),free:true})); },
    byId:id=>{ const k=/^k(-?\d{1,6})$/.exec(id); return k?{re:PI/2+k[1]*PI,im:0}:null; }},
  general:{status:'experimental',search:true,reason:'Critical multiplicities can change when coefficients vary. Check the local order before interpreting a rescaled return.'},
  cubic:{status:'classical',note:'Critical points ±√(−a/3), order 2; at a = 0 they merge into one of order 3.',
    centers:p=>{ if(!abs(p.lambda)) return single(3,'merged critical point 0'); const q=sqrtC(C(-p.lambda.re/3,-p.lambda.im/3));
      return [{id:'c0',re:q.re,im:q.im,order:2,label:'+√(−a/3)',free:true},{id:'c1',re:-q.re||0,im:-q.im||0,order:2,label:'−√(−a/3)',free:true}]; }},
  rational:{status:'classical',note:'Critical point 0, order 2. The second critical point ∞ needs a chart at infinity, which the viewer does not have.',
    centers:(p,t)=>t.degenerate?[]:single(2)},
  joukowski:{status:'classical',note:'Finite critical points z^(2n) = 1, local order 2. Pole and infinity require different charts.',
    centers:p=>p.n===1?[{id:'c0',re:1,im:0,order:2,label:'+1',free:true},{id:'c1',re:-1,im:0,order:2,label:'−1',free:true}]:Array.from({length:2*p.n},(_,j)=>({id:'c'+j,re:Math.cos(PI*j/p.n),im:Math.sin(PI*j/p.n),order:2,label:'Critical '+j+' → c '+(j%2?'−':'+')+' 2',free:true}))},
  mcmullen:{status:'classical',note:'Free critical points q^(n+m) = mλ/n, order 2. The pole 0 and ∞ are not renormalization centres.',
    // c-slice at λ = 0: the map is the polynomial zⁿ + c, whose only finite critical point 0 has local degree n
    centers:p=>{ const k=p.n+p.m, a=abs(p.lambda); if(!a) return p.slice==='c'?single(p.n):[]; const r=Math.pow(p.m*a/p.n,1/k), t=arg(p.lambda)/k;
      return Array.from({length:k},(_,j)=>({id:'c'+j,re:r*Math.cos(t+2*PI*j/k),im:r*Math.sin(t+2*PI*j/k),order:2,label:j?'rotation '+j+'/'+k:'principal root',free:true})); }},
  elliptic:{status:'classical',note:'The three non-zero half-periods, order 2.',
    centers:p=>{ const E=FK.ellipticParams(p); if(E.error) return []; const a=E.omega, b=mul(E.omega,E.tau);
      return [[.5,0,'ω₁/2'],[0,.5,'ω₂/2'],[.5,.5,'(ω₁ + ω₂)/2']].map(([x,y,label],j)=>({id:'c'+j,re:x*a.re+y*b.re,im:x*a.im+y*b.im,order:2,label,free:true})); }},
  newton:{status:'classical',note:'Free critical point 0, order 2. The roots are superattracting fixed points and have no return scale.',
    centers:(p,t)=>{ const l2=mul(p.lambda,p.lambda), pole=abs(C(l2.re+.75,l2.im))<1e-12, root=abs(C(l2.re-.25,l2.im))<1e-12;   // p′(0) = 0: a pole of N · p(0) = 0: 0 is itself a root
      const free=pole||root?[]:single(2,'free critical point 0');
      return [...free,...t.roots.map((z,j)=>({id:'r'+j,re:z.re,im:z.im,order:criticalOrder(t.run,z),label:'root '+(j+1)+' (superattracting)',free:false}))].filter(q=>q.order>=2); }},
  anti:{status:'classical',holomorphic:'even',note:'Critical point 0, order n. Returns with an even number of steps are holomorphic, odd ones are antiholomorphic; a stored α applies only when c is real, where conj∘f = f∘conj makes even returns those of zⁿ + c.',
    centers:p=>single(p.n)},
  moonshine:{status:'classical',note:'Free critical points: zeros of j″ with j′ ≠ 0, order 2, inside the upper half-plane. The numerical domain ends at Im τ = 0.',
    centers:(p,t)=>{ const own=Newton.cascades.map((q,j)=>({id:'c'+j,re:q.origin.re,im:q.origin.im,order:2,label:q.title+' critical point',free:true,seed:q.seed})); return p.seed==='lower'?own.reverse():own; }},
  feignewton:{status:'classical',search:true,note:'Zeros of N′ located numerically from the continued g₂; order counted on a small circle. Zeros of g₂ are superattracting for λ = 1.'},
  composition:{status:'classical',search:true,note:'Zeros of f′ located numerically; order counted on a small circle.'},
  zeta:{status:'classical',search:true,note:'Zeros of ζ′ located numerically inside Re z ≥ −8, |Im z| ≤ 128, where the kernel evaluates ζ. ζ has no parameter, so no accumulation point is available.'},
  universality:{status:'classical',note:'Critical point 0 with the order of the stored model. The finite polynomial is trusted only inside its guard radius.',
    centers:(p,t)=>single(t.modelOrder)},
  tangent:{status:'experimental',regular:true,reason:'λ tan z has the asymptotic values ±iλ and no finite critical point, so critical-point renormalization does not exist. The native return map can be rescaled about a regular point; no Feigenbaum class applies.'},
  ikeda:{status:'experimental',regular:true,holomorphic:false,reason:'The Ikeda map is a real two-dimensional map with constant Jacobian determinant ρ² > 0: it has no critical point and is not holomorphic. The return map of its full state can be rescaled about a regular point; no Feigenbaum class applies.'},
  henon:{status:'spatial',regular:true,holomorphic:false,reason:'The Hénon state is the pair (z, w) in ℂ². A return map of the visible coordinate alone would not be the original dynamics, so only the slice can be magnified.'}
};
const ufpRule=m=>({status:'classical',note:'Critical point 0, order '+m.criticalDegree+'; α and the cascade are those of the stored model.',centers:()=>single(m.criticalDegree)});
const ruleFor=id=>FK.isUfp(id)?ufpRule(FK.ufpModel(id)):Object.hasOwn(RULES,id)?RULES[id]:null;
const EXPONENTIAL={family:'exponential',title:'Exponential',status:'spatial',regular:true,reason:'eᶻ has the asymptotic value 0 and no finite critical point. This viewer iterates it in its own kernel without return maps, so only the picture can be magnified.'};

const unavailable=reason=>({status:'unavailable',modes:[],reason});
function polynomialSupported(c){
  const d=c.juliaPower,lens=['even','angle','split'].includes(c.degreeLens)&&!(d===2&&(c.degreeLens!=='split'||c.degreeAngle===2));
  return Number.isInteger(d)&&d>=2&&d<=16&&!lens;
}
/* Cheap capability query, distinct from adapter construction and numerical
   centre finding. A degenerate or unresolved orbit does not remove an otherwise
   defined tool. Time/space is a property of the declared provider and chart. */
function capability(c){
  if(c?.fractal==='julia')return polynomialSupported(c)?{status:'available',adapterId:'renormalization:polynomial',kind:'classical',modes:['time','space']}:unavailable('Requires an integer Julia degree 2–16 and a compatible degree lens.');
  if(c?.fractal==='exponential')return {status:'available',adapterId:'renormalization:exponential',kind:'spatial',modes:['space'],reason:EXPONENTIAL.reason};
  const s=FK.SPACES[c?.fractal];
  if(!s||s.kind!=='dynamical')return unavailable('Renormalization acts on a supported dynamical plane, not a parameter plane.');
  const rule=ruleFor(s.family);
  if(!rule)return unavailable('No renormalization provider is declared for '+s.family+'.');
  const blocked=FK.returnBlocked(c);
  return {status:rule.status==='experimental'?'experimental':'available',adapterId:'renormalization:'+s.family,kind:rule.status,
    modes:rule.status==='spatial'||blocked?['space']:['time','space'],...(blocked||rule.reason?{reason:blocked||rule.reason}:{})};
}

function regularCenter(at){ const q=at&&finite(at)?at:C(0); return [{id:'p'+q.re+','+q.im,re:q.re,im:q.im,order:1,label:at?'chosen point '+R.format(q,6):'regular point 0',free:true,regular:true}]; }

/* The adapter of a viewer configuration, or null when it is not a dynamical plane of a function.
   options: near (complex, extends periodic lists), regular (complex, the chosen regular point). */
function adapter(c,options={}){
  if(capability(c).status==='unavailable')return null;
  if(c.fractal==='julia'){
    const d=c.juliaPower;
    return finish({family:'polynomial',title:'Polynomial Julia set',status:'classical',holomorphic:true,key:JSON.stringify(['julia',d]),system:JSON.stringify(['julia',d,c.seed.re,c.seed.im]),
      note:'Critical point 0, order '+d+'.',centers:single(d),run:polynomialSystem(c),maxPeriod:4096,parameter:C(c.seed.re,c.seed.im),degree:d});
  }
  if(c.fractal==='exponential') return finish({...EXPONENTIAL,key:'exponential',system:JSON.stringify(['exponential',c.expFamily,c.expLambda,c.expN,c.expA]),centers:regularCenter(options.regular),run:null,maxPeriod:R.MAX_RETURN});
  const s=FK.SPACES[c.fractal]; if(!s||s.kind!=='dynamical') return null;
  const fam=FK.FAMILIES[s.family], rule=ruleFor(s.family), p=FK.normalized(s.family,c.fk?.[s.family]), blocked=FK.returnBlocked(c), system=FK.returnKey(c);
  let run=null, centers=[], error=null;
  try{
    if(rule.status!=='spatial') run=kernelSystem(c);
    const P=run?FK.workerParams(s.id,c.fk):null, tools={run,near:options.near,degenerate:!!P?.degenerate,roots:s.family==='newton'?[0,1,2].map(j=>C(P.rx[j],P.ry[j])):[],modelOrder:P?.criticalDegree};
    if(rule.regular) centers=regularCenter(options.regular||(s.family==='expinversion'?C(0):undefined));
    else if(rule.search){
      const v=s.view, box=s.family==='zeta'?{cx:v.cx,cy:0,w:Math.max(16.9,v.w)}:v;
      centers=P.degenerate?[]:searchCritical(run,system,box).map(z=>{ const fixed=!run(1,z.re,z.im,buffer)&&Math.hypot(buffer[0]-z.re,buffer[1]-z.im)<1e-9; return located(z,fixed?{free:false,label:'fixed point '+R.format(z,6)+' (superattracting)'}:{}); });
    }else centers=rule.centers(p,tools);
  }catch(e){ error=e.message; run=null; }
  const slow=['zeta','elliptic','moonshine','feignewton'].includes(s.family)||FK.isUfp(s.family);
  return finish({family:s.family,title:fam.title,status:error?'spatial':rule.status,holomorphic:rule.holomorphic??true,key:c.fractal,system,note:rule.note||'',reason:error||blocked||rule.reason||null,
    blocked:error||blocked,centers,run,maxPeriod:slow?1024:FK.MAX_RETURN,parameter:p[FK.paramKey(s.family)]||null,model:FK.isUfp(s.family)?FK.ufpModel(s.family):null,scaled:FK.isUfp(s.family)&&p.mode==='scaled',
    modelId:s.family==='universality'&&!p.imported?p.model:null,params:p,rule});
}
function finish(a){
  a.modes=a.status==='spatial'||a.blocked?['space']:['time','space'];
  if(!a.centers.length){ a.reason=a.blocked||a.reason||'This parameter is degenerate: no usable finite critical point.'; }
  else if(!a.centers.some(q=>q.free)) a.reason=a.blocked||a.reason||'No free critical point at this parameter'+(a.family==='newton'?': 0 is a pole of Newton’s map or itself a root.':'.');
  a.center=id=>a.centers.find(q=>q.id===id)||a.centers.find(q=>q.free)||null;   // superattracting points only when asked for
  // the critical point closest to a point of the picture (native coordinates)
  a.nearest=z=>{ const local=a.rule?.search&&a.run?polish(a.run,z):null; if(local){ const o=criticalOrder(a.run,local); if(o>=2&&!a.centers.some(q=>abs(sub(q,local))<1e-7*Math.max(1,abs(local)))) a.centers.push(located({...local,order:o})); }
    return a.centers.reduce((best,q)=>!best||abs(sub(q,z))<abs(sub(best,z))?q:best,null); };
  return a;
}
// a centre remembered by id (links): periodic lists and numerically located points are re-derived from the family
function resolveCenter(c,id,options={}){
  const at=/^([np])(-?[\d.eE+-]+),(-?[\d.eE+-]+)$/.exec(id||''), near=at?C(+at[2],+at[3]):RULES[FK.SPACES[c.fractal]?.family]?.byId?.(id||'');
  if(near&&!finite(near)) return adapter(c,options);
  const a=adapter(c,at?.[1]==='p'?{...options,regular:near}:near?{...options,near}:options);
  if(a&&at?.[1]==='n') a.nearest(near);
  return a;
}

/* ---------- the operator ---------- */
function period(p,m,n,max,clock){
  if(!Number.isInteger(p)||p<1||p>R.MAX_RETURN) throw new RangeError('The base return time p must be an integer from 1 to '+R.MAX_RETURN+'.');
  if(!Number.isInteger(m)||m<2||m>4096) throw new RangeError('The multiplier m must be an integer from 2 to 4096.');
  if(!Number.isInteger(n)||n<0) throw new RangeError('Level n must be a non-negative integer');
  let N=p*m**n;
  if(clock?.rule==='fibonacci'){
    if(!Number.isInteger(clock.q)||clock.q<=p||n>clock.maxLevel)throw new RangeError('Fibonacci return precision limit reached.');
    let a=p,b=clock.q;for(let i=0;i<n;i++)[a,b]=[b,a+b];N=a;
  }
  if(N>max) throw new RangeError('This level needs '+N+' iterations per step; the limit here is '+max+'.'); return N;
}
// one step of G at w: {value} or {status}; A = 1/s
function step(a,q,N,A,w){
  const z=add(q,div(w,A)), out=new Float64Array(4), status=a.run(N,z.re,z.im,out);
  return status?{status}:{status:0,value:mul(A,C(out[0]-q.re,out[1]-q.im)),derivative:C(out[2],out[3])};
}
/* Critical displacements Dₖ = f^(p mᵏ)(q) − q for k = 0…n. digits: decimal digits left in Dₖ after subtracting q. */
function displacements(a,q,p,m,n,clock){
  const rows=[], out=new Float64Array(4);
  for(let k=0;k<=n;k++){
    let N; try{ N=period(p,m,k,R.MAX_RETURN,clock); }catch(e){ break; }
    const status=a.run(N,q.re,q.im,out), D=status?null:C(out[0]-q.re,out[1]-q.im), size=D?abs(D):0;
    const unit=EPS*Math.max(abs(q),rows[0]?.D?abs(rows[0].D):size,1e-300);
    rows.push({k,N,status,D,digits:size>0?Math.max(0,Math.log10(size/unit)):0});
  }
  return rows;
}
const STATUS=['','reaches a pole','overflows','cannot be evaluated reliably'];
const usable=r=>r?.D&&r.digits>=3;
// Aₙ = D₀/Dₙ; throws with a readable reason when it is undefined
function measuredScale(a,q,p,m,n,clock){
  if(!n) return C(1);
  const rows=displacements(a,q,p,m,n,clock), first=rows[0], last=rows[n];
  if(!last) throw new Error('The return time of level '+n+' is too large to measure.');
  for(const r of [first,last]){
    if(r.status) throw new Error('The orbit of the centre '+STATUS[r.status]+' within '+r.N+' iterations: no measured scale at level '+n+'.');
    if(!usable(r)||clock?.rule==='fibonacci'&&abs(r.D)<1e-13) throw new Error('f^'+r.N+'(q) = q to working precision (a superstable cycle, or a displacement below rounding): the measured scale is undefined.');
  }
  return div(first.D,last.D);
}
function measuredAlpha(rows,k){ return k>0&&usable(rows[k])&&usable(rows[k-1])?div(rows[k-1].D,rows[k].D):null; }

/* ---------- universality classes ----------
   A class is a candidate only when its critical order, multiplier, field (real or complex) and holomorphy agree with this
   centre. It is confirmed only by the measured αₖ of this very orbit; the parameter's distance to a specimen is reported but
   never decides, and the global degree is not used at all. */
// Is a real line through q invariant (f real on it)? Then only real classes can occur.
function realLine(a,q){
  const out=new Float64Array(4); if(a.run(1,q.re,q.im,out)) return false;
  const D=C(out[0]-q.re,out[1]-q.im), size=abs(D), us=size>1e-9?[C(D.re/size,D.im/size)]:[C(1),C(0,1)];
  return us.some(u=>{ let ok=0; for(const t of [-.31,-.17,-.05,.07,.19,.37]){ const s=t*Math.max(size,.1); if(a.run(1,q.re+s*u.re,q.im+s*u.im,out)) continue; const v=C(out[0]-q.re,out[1]-q.im), off=Math.abs(v.im*u.re-v.re*u.im); if(off>1e-9*Math.max(1,abs(v))) return false; ok++; } return ok>=3; });
}
const groupOf=(rep,m)=>{ let g=0,k=1; while(k<m){ k*=rep; g++; } return k===m?g:0; };
function candidates(a,q,registry){
  const list=(registry?.classes||[]).filter(k=>finite(k.alpha?.value)).map(k=>({id:k.id,name:k.name,order:k.criticalDegree,repetition:k.repetition,alpha:k.alpha.value,source:k.alpha.source,provenance:k.alpha.provenance||'',model:k.model||null,specimens:k.specimens,readiness:k.readiness}));
  if(a.model) return [{id:'model:'+a.model.id,name:a.model.title,order:a.model.criticalDegree,repetition:a.model.repetition,alpha:C(a.model.alpha,a.model.alphaIm||0),source:'stored universal fixed point',provenance:a.model.normalization,model:null,specimens:[],stored:true}];
  return list;
}
function match(a,q,p,m,registry){
  if(!q||q.regular||!q.free||!a.run) return [];
  const real=realLine(a,q), rows=displacements(a,q,p,m,Math.min(12,Math.floor(Math.log(Math.min(4096,a.maxPeriod*4)/p)/Math.log(m))));
  // the deepest two successive αₖ with enough digits to judge
  const ks=rows.map(r=>r.k).filter(k=>k>=1&&rows[k].digits>=5&&rows[k-1].digits>=5&&measuredAlpha(rows,k)), last=(a.model?ks.slice(0,2):ks.slice(-2)).map(k=>measuredAlpha(rows,k));   // a stored model drifts off its fixed point at deep levels, by the rounding of its coefficients
  const out=[];
  for(const k of candidates(a,q,registry)){
    const g=groupOf(k.repetition,m), complex=Math.abs(k.alpha.im)>1e-12;
    if(k.order!==q.order||!g||a.scaled) continue;
    if(!k.stored&&(complex===real)) continue;                                  // real classes on real lines, complex ones off them
    if(a.holomorphic==='even'&&(m%2||!real)) continue;                         // antiholomorphic: only even returns, only the real slice
    const alpha=powInt(k.alpha,g), error=last.length===2?Math.max(...last.map(x=>abs(sub(x,alpha))/abs(alpha))):null;
    const specimen=a.family==='polynomial'?k.specimens.find(s=>abs(sub(s.c.value,a.parameter))<1e-9):null;
    const evidence=k.stored?'stored':error!==null&&error<.02?'confirmed':'provisional';
    out.push({...k,group:g,alpha,classAlpha:k.alpha,error,evidence,specimen:specimen?.name||null});
  }
  return out.sort((x,y)=>(x.error??9)-(y.error??9));
}
/* The automatic choice: a stored or confirmed class; otherwise a real class of the right order and multiplier, marked
   provisional; otherwise nothing (the caller measures). A complex class is never assumed. */
function automatic(list){ return list.find(k=>k.evidence!=='provisional')||list.find(k=>Math.abs(k.classAlpha.im)<=1e-12)||null; }
/* The multiplier to start with: that of a stored model, or of a class this orbit confirms; otherwise 2. */
function multiplier(a,q,registry){
  if(a.model) return a.model.repetition;
  for(const m of new Set((registry?.classes||[]).map(k=>k.repetition))) if(match(a,q,1,m,registry).some(k=>k.evidence==='confirmed')) return m;
  return 2;
}
/* A base return time p ≤ 8 at which this orbit confirms a class although p = 1 does not (a cascade inside a window). */
function baseReturn(a,q,m,registry){ for(let p=2;p<=8;p++) if(match(a,q,p,m,registry).some(k=>k.evidence==='confirmed')) return p; return null; }
const EVIDENCE={stored:'constant of the stored model',confirmed:'measured αₖ of this orbit agree with it within 2 %',provisional:'provisional: order, multiplier and real symmetry fit, but this orbit does not show the cascade at the levels measured'};

/* ---------- diagnostics ---------- */
// |u| ≤ 1, w = r·u with r = |D₀| (the size of the critical value of Gₙ, the same at every level)
const DISK=(()=>{ const pts=[C(0)]; for(let i=1;i<=6;i++) for(let j=0;j<8+4*i;j++){ const t=2*PI*(j+.5*(i%2))/(8+4*i); pts.push(C(i/6*Math.cos(t),i/6*Math.sin(t))); } return pts; })();
function consecutive(a,q,p,m,n,A,prev,clock){
  const D0=displacements(a,q,p,m,0,clock)[0], r=D0?.D&&abs(D0.D)>1e-12?abs(D0.D):1, N=period(p,m,n,R.MAX_RETURN,clock);
  let max=0,sum=0,valid=0;
  const M=n?period(p,m,n-1,R.MAX_RETURN,clock):0;
  for(const u of DISK){
    const w=C(r*u.re,r*u.im), x=step(a,q,N,A,w); if(x.status||!(abs(x.value)<1e3*r)) continue;
    if(n){ const y=step(a,q,M,prev,w); if(y.status||!(abs(y.value)<1e3*r)) continue; const e=abs(sub(x.value,y.value))/r; max=Math.max(max,e); sum+=e*e; }
    valid++;
  }
  return {radius:r,samples:DISK.length,valid,fraction:valid/DISK.length,max:n&&valid?max:null,rms:n&&valid?Math.sqrt(sum/valid):null};
}
/* Distance of Ĝ(u) = [f^N(q + Dₙu) − q]/Dₙ, normalized by its own critical return so that Ĝ(0) = 1, to a stored universal
   function g(u). Real classes: u ∈ [−1, 1]. Complex ones: |u| ≤ 0.7. No constant α enters. */
function universalDistance(a,q,N,model,complex){
  const out=new Float64Array(4); if(!model||a.run(N,q.re,q.im,out)) return null;
  const D=C(out[0]-q.re,out[1]-q.im); if(!(abs(D)>1e3*EPS*Math.max(1,abs(q)))) return null;
  const g=u=>{ const x=powInt(u,model.coefficients[1]?.power||1); let r=C(0); for(let k=model.coefficients.length-1;k>=0;k--) r=add(mul(r,x),model.coefficients[k].value); return r; };
  const us=complex?DISK.map(u=>C(.7*u.re,.7*u.im)):Array.from({length:81},(_,k)=>C(k/40-1)), points=[]; let max=0,valid=0;
  for(const u of us){
    const z=add(q,mul(D,u)); if(a.run(N,z.re,z.im,out)) continue;
    const v=div(C(out[0]-q.re,out[1]-q.im),D), ref=g(u); valid++; max=Math.max(max,abs(sub(v,ref))); if(!complex) points.push([u.re,ref.re,v.re]);
  }
  return valid?{max,valid,samples:us.length,points}:null;
}
/* How far the numbers can be trusted at one level: digits left in Dₙ, and whether a pixel of the w-window still changes z. */
function precision(q,rows,n,A,pixel){
  const digits=rows[n]?.digits??0, z=pixel/abs(A)/(EPS*Math.max(abs(q),1e-300));
  return {digits,pixels:z,status:!rows[n]?.D?'undefined':digits<3||z<4?'lost':digits<7||z<100?'limited':'good'};
}

/* ---------- known accumulation points: shared/universality/classes.json for z² + c, shared/parameters for everything else ----------
   `copy` marks rotated copies of a listed system: recognised when they are on screen, not offered as separate entries. */
function accumulations(a,registry,saved){
  if(!a||a.model) return [];
  if(a.family==='polynomial'&&a.degree===2){
    const list=[];
    for(const k of registry?.classes||[]) if(k.criticalDegree===2) for(const s of k.specimens) if(finite(s.c?.value)) list.push({id:k.id+':'+s.id,label:k.name,p:1,m:k.repetition,seed:s.c.value,center:'c0',w:3.6});
    const window3=saved?.mandelbrotPoints?.find(x=>x.id==='doubling-3'); if(window3) list.push({id:'doubling-3',label:window3.name,p:3,m:2,seed:C(window3.center.re,window3.center.im),center:'c0',w:3.6});
    const fib=saved?.mandelbrotPoints?.find(x=>x.id==='fibonacci');if(fib)list.push({id:'fibonacci-real',label:'Fibonacci · closest returns',p:1,m:2,seed:C(fib.center.re,0),center:'c0',w:3.6});
    return list;
  }
  const polynomial=a.family==='polynomial', key=polynomial?'c':FK.FAMILIES[a.family]&&FK.paramKey(a.family);
  if(!key) return [];
  return Library.forSystem({family:polynomial?'multibrot':a.family,params:polynomial?{d:a.degree}:a.params}).filter(r=>r.kind==='accumulation').map(r=>{
    const v=C(r.value.re,r.value.im);
    return {id:r.id,label:r.name+' · '+(key==='c'?'c':'λ')+' ≈ '+R.format(v,8),p:r.base,m:r.repetition,center:r.center,w:r.view||(polynomial?3.6:4),universality:r.universality,copy:Library.isCopy(r),record:r,...(polynomial?{seed:v}:{params:{...a.params,...r.set,[key]:v}})};
  });
}
/* The known accumulation point the system on screen is at, compared bit for bit: a rounded parameter is another system. */
function recognised(a,registry,saved){
  const value=a&&(a.family==='polynomial'?a.parameter:a.params?.[FK.FAMILIES[a.family]&&FK.paramKey(a.family)]);
  return value&&accumulations(a,registry,saved).find(k=>{ const v=k.seed||k.params[FK.paramKey(a.family)]; return v.re===value.re&&v.im===value.im&&Object.entries(k.record?.set||{}).every(([n,x])=>n==='seed'||a.params[n]===x); })||null;
}
/* Capability of every dynamical family in the registry (documentation and coverage tests). */
function coverage(){
  return Object.values(FK.FAMILIES).map(f=>{ const id=f.spaces.dynamical.id, cfg={fractal:id,fk:FK.defaults(),mode:f.spaces.dynamical.defaultLayer}, cap=capability(cfg), a=adapter(cfg);
    return {family:f.id,title:f.title,declared:!!a,status:cap.kind||'unavailable',modes:a?.modes||[],reason:a?.reason||cap.reason,centers:a?.centers||[],holomorphic:a?.holomorphic,adapter:a}; });
}
return {RULES,capability,adapter,resolveCenter,criticalOrder,realLine,period,step,displacements,measuredScale,measuredAlpha,match,automatic,multiplier,baseReturn,EVIDENCE,consecutive,universalDistance,precision,accumulations,recognised,coverage,groupOf,DISK};
});

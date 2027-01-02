'use strict';
/* Family kernels for the Universal Lab: sine, McMullen, tangent, Newton and elliptic dynamics.

   One registry, one numerical kernel. The viewer asks this module what a family offers (spaces, layers,
   parameters, distinguished orbits, markers) and never interprets the mathematics itself.

     sine       f(z) = λ sin z                 critical values ±λ (odd map: one representative orbit)
     mcmullen   f(z) = zⁿ + λ/zᵐ               free critical points z^(n+m) = mλ/n (rotationally equivalent)
     tangent    f(z) = λ tan z                 asymptotic values ±iλ (odd map), no finite critical points
     newton     N(z) = z − p(z)/p'(z),  p(z) = (z − 1)[(z + ½)² − λ²]      free critical point 0
     elliptic   f(z) = ℘_Λ(z) + c              critical values e₁ + c, e₂ + c, e₃ + c (three orbits)

   Every pixel is a finite computation. States are reported, never promoted to theorems:
   Polynomial and McMullen escape tests use analytic escape bounds evaluated in floating point.
   `familyKernel` is self-contained (no outside references) so the Lab copies it into its worker. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api; else root.FamilyKernels=api;
})(typeof self!=='undefined'?self:this,function(){

/* ====================================================================================================
   The worker kernel. Installs sampleFamily, familySetParam, familyEval and familyOrbit into `scope`.
   ==================================================================================================== */
function familyKernel(scope){
'use strict';
const TAU=6.283185307179586, PI=3.141592653589793, LN2=0.6931471805599453, LN10=2.302585092994046;
const SINE=1, MCM=2, TAN=3, NEWTON=4, ELLIPTIC=5, ANTI=6, CUBIC=7, COMPOSITION=8, UNIVERSAL=9, RATIONAL=10, ZETA=11, IKEDA=12, HENON=13, UFP=14, MOON=15, FNEW=16, GENERAL=17, JOUK=18, EINV=19, LAURENT=20, LOGSINE=21, LOGCHIRP=22, LOG=23, LOGSQUARED=24, COMPLOG=25, BREATH=26, INVCHIRP=27, EXPCHIRP=28, COLLISION=29;
// States (see STATES in the registry for the wording shown to people)
const S_ESCAPE=1, S_CYCLE=2, S_ROOT=3, S_POLE=4, S_EXCURSION=5, S_INVALID=6, S_BOUNDED=7, S_LARGE=8, S_DEGENERATE=9, S_EXPANDED=10, S_UNRESOLVED=11, S_EXCLUDED=12, S_ESSENTIAL=13;
const PMAX=512;
// one evaluation: value F, derivative D = f'(z), parameter derivative G = ∂f/∂θ, distance to the nearest pole
let FX=0,FY=0,DX=0,DY=0,GX=0,GY=0,PDIST=Infinity;
// one orbit: results
let oState=0,oT=65535,oN=0,oPer=0,oConv=0,oDest=0,oMr=0,oMi=0,oX=0,oY=0,oL=-Infinity,oArg=0,oPole=Infinity,oF=0,oLnZ=0,oRoute=0,oColX=0,oColY=0,oMinor=0,oAxis=NaN,oAniso=NaN;
const PW=new Float64Array(56);   // theta-series powers w^k, w^-k (k ≤ 13), re/im

/* ---------- parameter set-up (per pixel in a parameter plane, once in a dynamical plane) ---------- */
// Polynomial helpers stay inside familyKernel so workers and markers share arithmetic.
const mag=z=>Math.hypot(...z)
function evalp(a,x,y){let u=0,v=0;for(let j=a.length-1;j>=0;j--){let t=u*x-v*y+a[j][0];v=u*y+v*x+a[j][1];u=t}return [u,v]}
const deriv=a=>a.slice(1).map(([x,y],j)=>[x*(j+1),y*(j+1)])
function bound(a){let n=a.length-1;return Math.max(2,...a.slice(0,n).map((z,i)=>(2*n*(mag(z)+(i===1?1:0))/mag(a[n]))**(1/(n-i))))}
function solve(A,strict=false){
 let a=A.slice(),res=[]
 while(a.length>1&&!mag(a[0])){if(!res.length)res.push([0,0]);a.shift()}
 let n=a.length-1;if(n<1)return res
 if(n===1){
 const [x,y]=a[0],[h,l]=a[1],r=h*h+l*l
 return [...res,[-(x*h+y*l)/r,(x*l-y*h)/r]]
 }
 let d=deriv(a),R=bound(a),z=Array.from({length:n},(_,i)=>{let t=2*Math.PI*(i+.23)/n;return [R*Math.cos(t),R*Math.sin(t)]})
 for(let it=0;it<160;it++){
 let err=0
 for(let i=0;i<n;i++){
 let [x,y]=z[i],[u,v]=evalp(a,x,y),[h,l]=evalp(d,x,y),s=0,t=0
 for(let j=0;j<n;j++)if(j!==i){let p=x-z[j][0],q=y-z[j][1],r=p*p+q*q;if(r){s+=p/r;t-=q/r}}
 h-=u*s-v*t;l-=u*t+v*s;let r=h*h+l*l;if(!r)continue
 let dx=(u*h+v*l)/r,dy=(v*h-u*l)/r;z[i]=[x-dx,y-dy];err=Math.max(err,Math.hypot(dx,dy)/(1+mag(z[i])))
 }if(err<1e-13)break}
 for(let p of z){let m=mag(p);const residual=mag(evalp(a,...p));if(!Number.isFinite(m)||!Number.isFinite(residual)||residual>1e-8*a.reduceRight((s,c)=>s*m+mag(c),0))continue
 if(strict||!res.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<1e-7*(1+m)))res.push(p.map(v=>Math.abs(v)<1e-13?0:v))}
 if(strict && res.length!==n+(A.length>a.length?1:0))return []
 return res
}

scope.poly={solve,deriv,evalp};
// Parameter portrait: inspect every distinct critical seed. A missing root,
// a cycle without attraction or an exhausted orbit leaves the pixel unresolved.
function criticalPortrait(P,out){
 const roots=solve(deriv(P.coeff.slice(0,P.n+1)),true);
 let escaped=0, trapped=0;
 for(const [x,y] of roots){
   nativeOrbit(P,x,y,1,0,false,P.maxIt);
   if(oState===S_ESCAPE)escaped++;
   if(oState===S_CYCLE&&Math.hypot(oMr,oMi)<1-1e-7)trapped++;
 }
 out[4]=!roots.length||escaped+trapped!==roots.length?S_UNRESOLVED:
   escaped===0?S_CYCLE:trapped===0?S_ESCAPE:S_BOUNDED;
 out[8]=escaped;out[9]=trapped;
 return out;
}
function setParam(P,re,im){
 if(P.fam===GENERAL){
   P.lr=re;P.li=im;P.coeff[P.active]=[re,im];
   let n=P.coeff.length-1;
   while(n&&!mag(P.coeff[n]))n--;
   P.n=n;P.degenerate=n<2;
   P.R=n<2?Infinity:bound(P.coeff.slice(0,n+1));P.R2=P.R*P.R;
   P.sx=P.sy=P.sdx=P.sdy=0;P.ready=true;return;
 }
  // The translated McMullen slice uses c as its pixel parameter, with λ fixed.
  if(P.fam===MCM&&P.cSlice){P.cr=re;P.ci=im;re=P.fixedLr;im=P.fixedLi;}
  P.lr=re; P.li=im; P.degenerate=false;
  const fam=P.fam;
  if(fam===LAURENT){
    const a=Math.hypot(P.ar,P.ai),b=Math.hypot(P.br,P.bi),c=Math.hypot(re,im),n=P.n,m=P.m;
    // Sufficient radial region, not a necessary basin boundary.
    // For n>1 and r>R>=1: a*r^(n-1) >= 2+b+c, hence |f(z)|>=2r.
    // For n=1 only |a|>1 supplies an expanding radial region.
    const logR=n>1&&a>0?(Math.log(2+b+c)-Math.log(a))/(n-1):Infinity;
    P.R=n>1&&a>0?Math.max(1,Math.exp(logR)):n===1&&a>1?Math.max(1,2*(b+c)/(a-1)):Infinity;
    if(Number.isFinite(P.R))P.R*=1+1e-12;
    P.R2=P.R*P.R;
    if(a>0&&b>0){
      const radius=Math.exp((Math.log(m)+Math.log(b)-Math.log(n)-Math.log(a))/(n+m));
      const phase=(Math.atan2(P.bi,P.br)-Math.atan2(P.ai,P.ar))/(n+m);
      P.sx=radius*Math.cos(phase);P.sy=radius*Math.sin(phase);
    }else{P.sx=a>0&&n>1&&!b?0:1;P.sy=0;}
    P.sdx=P.sdy=0;P.ready=true;return;
  }
  if(fam===LOG||fam===LOGSQUARED){P.sx=re;P.sy=im;P.sdx=1;P.sdy=0;} else if(fam>=COMPLOG&&fam<=COLLISION){P.sx=1;P.sy=P.sdx=P.sdy=0;} else if(fam===LOGSINE||fam===LOGCHIRP){P.sx=re+1;P.sy=im;P.sdx=1;P.sdy=0;} else if(fam===EINV){ P.sx=re; P.sy=im; P.sdx=1; P.sdy=0; } else if(fam===JOUK){ P.sx=1; P.sy=P.sdx=P.sdy=0; P.cmag=Math.hypot(re,im); P.R=Math.max(2,P.cmag+2); P.ux=P.cmag?re/P.cmag:1; P.uy=P.cmag?im/P.cmag:0; } else if(fam===FNEW){P.sx=.1;P.sy=.04;P.sdx=P.sdy=0;P.degenerate=!re&&!im;} else if(fam===MOON){P.sx=P.startX;P.sy=P.startY;P.sdx=P.sdy=0;} else if(fam===UFP){P.sx=P.sy=P.sdx=P.sdy=0;} else if(fam===HENON){P.sx=P.sy=P.sdx=P.sdy=0;} else if(fam===IKEDA){ P.sx=P.sy=P.sdx=P.sdy=0; } else if(fam===RATIONAL){ P.sx=P.sy=P.sdx=P.sdy=0; P.degenerate=P.br*re-P.bi*im===1&&P.br*im+P.bi*re===0; P.R=Math.max(2,Math.hypot(re,im)+1); P.R2=P.R*P.R; } else if(fam===UNIVERSAL){ P.sx=0; P.sy=0; P.sdx=0; P.sdy=0; } else if(fam===COMPOSITION){
    P.sx=0; P.sy=0; P.sdx=0; P.sdy=0;
  } else if(fam===ANTI){
    P.sx=0; P.sy=0; P.sdx=0; P.sdy=0;
    P.R=Math.max(2,Math.hypot(re,im)+1); P.R2=P.R*P.R;
  } else if(fam===CUBIC){
    // Track the critical value 2a/3 * sqrt(-a/3), derivative = sqrt(-a/3).
    const r=Math.sqrt(Math.hypot(re,im)/3), t=Math.atan2(-im,-re)/2;
    const x=r*Math.cos(t), y=r*Math.sin(t);
    P.cx=x; P.cy=y; P.sx=2*(re*x-im*y)/3; P.sy=2*(re*y+im*x)/3;
    P.sdx=x; P.sdy=y;
    P.R=Math.max(2,Math.sqrt(Math.hypot(re,im)+2)); P.R2=P.R*P.R;
  } else if(fam===SINE){
    P.degenerate=re===0&&im===0;
    P.sx=re; P.sy=im; P.sdx=1; P.sdy=0;                        // critical value +λ, d(+λ)/dλ = 1
  } else if(fam===TAN){
    P.degenerate=re===0&&im===0;
    P.sx=-im; P.sy=re; P.sdx=0; P.sdy=1;                       // asymptotic value +iλ, d(iλ)/dλ = i
  } else if(fam===MCM){
    const n=P.n, m=P.m, a=Math.hypot(re,im), b=Math.hypot(P.cr||0,P.ci||0);
    // Certified escape radius: |f(z)| ≥ |z|ⁿ − |λ|/|z|ᵐ − |c| ≥ q|z| for |z| ≥ R, q = 5/4.
    // (g increases with R). Then {|z| > R} is forward invariant and its orbits grow geometrically.
    const q=1.25, g=r=>Math.pow(r,n-1)-a*Math.pow(r,-(m+1))-b/r-q, dg=r=>(n-1)*Math.pow(r,n-2)+(m+1)*a*Math.pow(r,-(m+2))+b/(r*r);
    // bracket [lo, R] with g(lo) < 0 ≤ g(R): Newton from whichever end is closer, bisection when a step leaves the bracket;
    // the returned R always satisfies g(R) ≥ 0
    let R=Math.pow(q+a+b,1/(n-1)), lo=1, gR=g(R), gl=g(lo);
    for(let k=0;k<60&&R-lo>1e-13*R;k++){
      const fromR=Math.abs(gR)<=Math.abs(gl), x0=fromR?R:lo; let x=x0-(fromR?gR:gl)/dg(x0);
      if(!(x>lo&&x<R)) x=(lo+R)/2;
      const gx=g(x); if(gx>=0){ R=x; gR=gx; } else { lo=x; gl=gx; }
    }
    while(g(R)<0) R*=1+1e-14;
    P.R=R; P.R2=R*R;
    // Certified trap disk: for |z| < ρ, |f(z)| ≥ |λ|/|z|ᵐ − |z|ⁿ − |c| > |λ|/ρᵐ − ρⁿ − |c| ≥ R.
    // (h(ρ) = |λ| ρ^−m − ρⁿ − |c| − R ≥ 0, h decreasing). The disk is connected and contains the pole, so it lies in the trap door.
    let rho=0;
    if(a>0){
      // h decreases and is convex for small r, so Newton from the left stays left of the root (h ≥ 0); checked at the end
      const h=r=>a*Math.pow(r,-m)-Math.pow(r,n)-b-R, dh=r=>-m*a*Math.pow(r,-m-1)-n*Math.pow(r,n-1);
      let r=Math.min(1,Math.pow(a/(R+b+1),1/m));
      for(let k=0;k<30;k++){ const x=r-h(r)/dh(r); if(!(x>r)||h(x)<0) break; if(x-r<1e-13*x){ r=x; break; } r=x; }
      while(h(r)<0&&r>0) r*=0.999;
      rho=r;
    }
    P.rho=rho; P.rho2=rho*rho;
    P.degenerate=a===0&&P.space===0&&!P.cSlice;                       // old λ-plane has no free critical points at λ=0; c-slice uses polynomial critical point 0
    if(a>0){
      // principal critical point c = (mλ/n)^(1/(n+m)); dc/dλ = c/((n+m)λ)
      const k=n+m, mod=Math.pow(m*a/n,1/k), th=Math.atan2(im,re)/k, cx=mod*Math.cos(th), cy=mod*Math.sin(th);
      const den=k*(re*re+im*im), dx=(cx*re+cy*im)/den, dy=(cy*re-cx*im)/den;
      P.sx=cx; P.sy=cy; P.sdx=P.cSlice?0:dx; P.sdy=P.cSlice?0:dy;
      const wr=Math.cos(TAU/k), wi=Math.sin(TAU/k);          // the next critical point ωc, ω = e^(2πi/(n+m))
      P.s2x=wr*cx-wi*cy; P.s2y=wr*cy+wi*cx; P.s2dx=wr*dx-wi*dy; P.s2dy=wr*dy+wi*dx;
    }else { P.sx=P.sy=P.sdx=P.sdy=P.s2x=P.s2y=P.s2dx=P.s2dy=0; }
  } else if(fam===NEWTON){
    // roots r₁ = 1, r₂ = −½ + λ, r₃ = −½ − λ; p(z) = z³ + a z + b with a = −¾ − λ², b = λ² − ¼
    const rx=P.rx||(P.rx=new Float64Array(3)), ry=P.ry||(P.ry=new Float64Array(3)), mult=P.mult||(P.mult=new Float64Array(3)), dr=P.drl||(P.drl=new Float64Array([0,1,-1]));
    rx[0]=1; ry[0]=0; rx[1]=-0.5+re; ry[1]=im; rx[2]=-0.5-re; ry[2]=-im;
    for(let j=0;j<3;j++){ mult[j]=0; for(let k=0;k<3;k++) if(Math.hypot(rx[j]-rx[k],ry[j]-ry[k])<=1e-14) mult[j]++; }
    // poles of N: zeros of p'(z) = 3z² + a that are not roots
    const ar=-0.75-(re*re-im*im), ai=-2*re*im, qr=-ar/3, qi=-ai/3, qm=Math.hypot(qr,qi), sr=Math.sqrt((qm+qr)/2), si=(qi<0?-1:1)*Math.sqrt(Math.max(0,(qm-qr)/2));
    const px=P.px||(P.px=new Float64Array(2)), py=P.py||(P.py=new Float64Array(2)); px[0]=sr; py[0]=si; px[1]=-sr; py[1]=-si;
    P.npole=0;
    for(let k=0;k<2;k++){ let root=false; for(let j=0;j<3;j++) if(Math.hypot(px[k]-rx[j],py[k]-ry[j])<=1e-9) root=true; if(!root){ px[P.npole]=px[k]; py[P.npole]=py[k]; P.npole++; } }
    P.sx=0; P.sy=0; P.sdx=0; P.sdy=0;                          // free critical point 0, fixed
  } else if(fam===ELLIPTIC){
    P.cr=re; P.ci=im;
  }
  P.ready=true;
}

/* ---------- universal fixed points: analytic continuation through the functional equation ----------
   Model data on P (see UFP_MODELS in the registry): ua = coefficients of G in u = z^d (re, im interleaved), uaa = their moduli,
   ud = critical degree d, um = repetition m, uar/uai = α, uR2 = (local radius)², utail = estimated truncation error at the
   local radius, ueps = relative rounding constant, uwork / ugen / udepth = budgets, urange2 = (working range)², utol = tolerance.
   g(z) = α g^m(z/α) and g = G(z^d). Inside the local disk |z| ≤ R the series is used. Outside, Buff's Lemma 5 form
       g(z) = αⁿ g(fⁿ(z)),   f(z) = g^(m−1)(z/α)        (for doubling f(z) = g(z/α) = g(λz), the scaled map)
   follows the chain z, f(z), f²(z), … until it enters the local disk; every inner value g(w) is evaluated the same way.
   For the Feigenbaum fixed point the analytic domain Ŵ is the basin of the attracting fixed point of f (Buff, Lemma 2), so a
   chain that reaches the disk is a numerical membership witness and n is its continuation generation. A chain that does not
   reach the disk within the budgets is unresolved: it is never reported as a singularity or as a point outside Ŵ. */
let UW=0, UFAIL=0, UGEN=0, UV0=0, UV1=0, UD0=0, UD1=0, UE=0;
// failure reasons: 1 work budget · 2 generation/depth budget · 3 non-finite arithmetic · 4 beyond working range · 5 error estimate above tolerance
function ufpSeries(P,x,y){
  const d=P.ud, a=P.ua, aa=P.uaa, n=a.length>>1;
  let pr=1,pi=0; for(let k=1;k<d;k++){ const t=pr*x-pi*y; pi=pr*y+pi*x; pr=t; }   // z^(d−1)
  const u=pr*x-pi*y, v=pr*y+pi*x, su=Math.hypot(u,v);
  let r=a[2*n-2], i=a[2*n-1], dr=0, di=0, ab=aa[n-1];
  for(let k=n-2;k>=0;k--){
    const t=dr*u-di*v+r; di=dr*v+di*u+i; dr=t;
    const t2=r*u-i*v+a[2*k]; i=r*v+i*u+a[2*k+1]; r=t2; ab=ab*su+aa[k];
  }
  UV0=r; UV1=i; UD0=d*(dr*pr-di*pi); UD1=d*(dr*pi+di*pr); UE=P.utail+P.ueps*ab;
}
function ufpEval(P,x,y,depth){
  if(!(Math.abs(x)<1e300&&Math.abs(y)<1e300)){ UFAIL=3; return false; }
  // evaluation strategy 'unrestricted': the finite polynomial everywhere (Stage 1 models); no local radius, continuation,
  // range or truncation-error rejection. Overflow and other non-finite arithmetic is the only failure.
  if(P.uunres){ ufpSeries(P,x,y); if(depth===0) UGEN=0; return Number.isFinite(UV0+UV1+UD0+UD1)||(UFAIL=3,false); }
  if(x*x+y*y<=P.uR2){ ufpSeries(P,x,y); if(depth===0) UGEN=0; return true; }
  if(x*x+y*y>P.urange2){ UFAIL=4; return false; }
  if(depth>P.udepth){ UFAIL=2; return false; }
  const ar=P.uar, ai=P.uai, am=Math.hypot(ar,ai), ia=1/(ar*ar+ai*ai), m=P.um;
  let n=0, qr=1, qi=0, ql=0, ez=0;            // Q = ∏ α f′(z_k) (kept as e^ql·q), ez = error of the current chain point
  while(x*x+y*y>P.uR2){
    if(++UW>P.uwork){ UFAIL=1; if(depth===0) UGEN=n; return false; }
    if(++n>P.ugen){ UFAIL=2; if(depth===0) UGEN=n; return false; }
    let wr=(x*ar+y*ai)*ia, wi=(y*ar-x*ai)*ia, ew=ez/am;
    for(let j=1;j<m;j++){
      if(!ufpEval(P,wr,wi,depth+1)){ if(depth===0) UGEN=n; return false; }
      const gr=UV0, gi=UV1, dr=UD0, di=UD1, gm=Math.hypot(dr,di);
      ew=UE+gm*ew;
      const t=qr*dr-qi*di; qi=qr*di+qi*dr; qr=t;
      const s=Math.abs(qr)+Math.abs(qi); if(s>1e100||s>0&&s<1e-100){ qr/=s; qi/=s; ql+=Math.log(s); }
      wr=gr; wi=gi;
    }
    x=wr; y=wi; ez=ew;
    if(!(Math.abs(x)<1e300&&Math.abs(y)<1e300)){ UFAIL=3; if(depth===0) UGEN=n; return false; }
    if(x*x+y*y>P.urange2){ UFAIL=4; if(depth===0) UGEN=n; return false; }
  }
  ufpSeries(P,x,y);
  // g(z) = αⁿ G(z_n), g′(z) = G′(z_n) ∏ α f′(z_k); αⁿ in polar form
  const lr=n*Math.log(am), th=n*Math.atan2(ai,ar);
  if(lr>700||ql>700){ UFAIL=3; if(depth===0) UGEN=n; return false; }
  // a real α keeps real values exactly real (sin nπ is not 0 in floating point)
  const sc=Math.exp(lr), cr=ai===0?(ar<0&&n%2?-sc:sc):sc*Math.cos(th), ci=ai===0?0:sc*Math.sin(th), eq=Math.exp(ql);
  const v0=cr*UV0-ci*UV1, v1=cr*UV1+ci*UV0, d0=eq*(UD0*qr-UD1*qi), d1=eq*(UD0*qi+UD1*qr);
  UE=sc*(UE+Math.hypot(UD0,UD1)*ez); UV0=v0; UV1=v1; UD0=d0; UD1=d1;
  if(depth===0) UGEN=n;
  return Number.isFinite(UV0+UV1+UD0+UD1+UE)||(UFAIL=3,false);
}
// one top-level evaluation with fresh budgets; the most recent point is remembered (the native first step re-uses the domain probe)
function ufpTop(P,x,y){
  const key=P.uwork+1e6*P.udepth;
  if(P.umemo&&P.umx===x&&P.umy===y&&P.umk===key){ const q=P.umemo; UFAIL=q[0]; UGEN=q[1]; UV0=q[2]; UV1=q[3]; UD0=q[4]; UD1=q[5]; UE=q[6]; return UFAIL===0; }
  UW=0; UFAIL=0; UGEN=0;
  let ok=ufpEval(P,x,y,0);
  if(ok&&!P.uunres&&(!Number.isFinite(UE)||UE>P.utol*Math.max(1,Math.hypot(UV0,UV1)))){ ok=false; UFAIL=5; }   // mixed absolute/relative: zeros of g stay evaluable
  const q=P.umemo||(P.umemo=new Float64Array(7)); P.umx=x; P.umy=y; P.umk=key;
  q[0]=UFAIL; q[1]=UGEN; q[2]=UV0; q[3]=UV1; q[4]=UD0; q[5]=UD1; q[6]=UE;
  return ok;
}
// analytic-domain information of one point, independent of the dynamical mode, into out[13..19]:
// 13 domain code = state + 8·reason (state 1 evaluated · 2 established outside · 3 unresolved · 4 numerical failure),
// 14/15 g(z), 16 ln|g′(z)|, 17 arg g′(z), 18 continuation generation n, 19 log₁₀ of the estimated error / max(1, |g(z)|)
function ufpDomain(P,x,y,out){
  const ok=ufpTop(P,x,y);
  out[18]=UGEN;
  if(ok){ out[13]=1; out[14]=UV0; out[15]=UV1; out[16]=Math.log(Math.hypot(UD0,UD1)); out[17]=Math.atan2(UD1,UD0); out[19]=Math.log10(Math.max(1e-300,UE)/Math.max(1,Math.hypot(UV0,UV1))); }
  else { out[13]=(UFAIL===3?4:3)+8*UFAIL; out[14]=out[15]=out[16]=out[17]=out[19]=NaN; }
}

/* ---------- one evaluation; returns 0 ok, 1 pole reached, 2 cannot be evaluated reliably ---------- */
// Euler–Maclaurin analytic continuation, differentiated term by term.
const ZB=[1/12,-1/720,1/30240,-1/1209600,1/47900160,-691/1307674368000,1/74724249600,-3617/10670622842880000];
const ZLOG=Array.from({length:256},(_,k)=>Math.log(k+1));
function zetaEval(x,y){
  PDIST=Math.hypot(x-1,y); GX=GY=0;
  if(PDIST===0){FX=FY=DX=DY=NaN;return 1;}
  if(x < -8 || Math.abs(y)>128)return 2;
  let r=0,i=0,dr=0,di=0;
  const N=x>12?16:Math.max(20,Math.ceil(Math.abs(y)*0.65)+16);
  for(let k=1;k<N;k++){
    const l=ZLOG[k-1],a=Math.exp(-x*l),u=a*Math.cos(y*l),v=-a*Math.sin(y*l);
    r+=u;i+=v;dr-=l*u;di-=l*v;
  }
  const l=ZLOG[N-1],a=Math.exp(-x*l),u=a*Math.cos(y*l),v=-a*Math.sin(y*l);
  if(x>40){FX=r;FY=i;DX=dr;DY=di;return 0;}
  const h=(x-1)**2+y*y,qr=(x-1)/h,qi=-y/h;
  const tr=N*(u*qr-v*qi),ti=N*(u*qi+v*qr);
  r+=tr+u/2;i+=ti+v/2;dr-=l*(tr+u/2)+tr*qr-ti*qi;di-=l*(ti+v/2)+tr*qi+ti*qr;
  let pr=1,pi=0,pdr=0,pdi=0,scale=N;
  for(let j=0;j<16;j++){
    const b=x+j,t=pdr*b-pdi*y+pr; pdi=pdr*y+pdi*b+pi;pdr=t;
    const w=pr*b-pi*y;pi=pr*y+pi*b;pr=w;
    if(j%2===0){
      const c=ZB[j/2]/scale,rr=c*(u*pr-v*pi),ii=c*(u*pi+v*pr);
      r+=rr;i+=ii;dr+=c*(u*pdr-v*pdi)-l*rr;di+=c*(u*pdi+v*pdr)-l*ii;
      scale*=N*N;
    }
  }
  FX=r;FY=i;DX=dr;DY=di;
  return [r,i,dr,di].every(Number.isFinite)?0:2;
}

/* ---------- one evaluation; returns 0 ok, 1 pole reached, 2 cannot be evaluated reliably ---------- */
// Reduce only for evaluation. Track w', w''/w' for the chain rule back in τ.
const moonCoeffs=[196884,21493760,864299970,20245856256,333202640600,4252023300096,44656994071935,401490886656000,3176440229784420,22567393309593600,146211911499519294,874313719685775360];
function moonLift(x,y){
  const d=(1-x)**2+y*y;
  return [-2*y/d,(1-x*x-y*y)/d];
}
let moonHit,moonArg,moonLog,moonTile;
function moonNewton(P,x,y,info){
  moonHit=false; moonArg=moonLog=moonTile=NaN; PDIST=Infinity;
  if(!(y>0)||y<1e-11||Math.abs(x)>1e8)return 3;
  let u=x,v=y,a=1,b=0,h=0,k=0;
  for(let i=0;;i++){
    u-=Math.round(u);
    const s=u*u+v*v;
    if(s>=1-1e-14)break;
    if(i>=32)return 3;
    const r=u/s,t=-v/s,ar=a*r-b*t,ai=a*t+b*r;
    h-=2*ar;k-=2*ai;
    a=ar*r-ai*t;b=ar*t+ai*r;u=-r;v=-t;
  }
  // Distance proxy for the vertical and circular sides in the reduced tile.
  moonTile=Math.min(.5-Math.abs(u),Math.hypot(u,v)-1);
  if(Math.abs(x)<=.5&&x*x+y*y>=1)moonTile+=1;
  // Scale j-C, j' and j'' by q to avoid overflow near a cusp.
  const rad=Math.exp(-TAU*v),co=Math.cos(TAU*u),si=Math.sin(TAU*u),qr=rad*co,qi=rad*si;
  let jr=1+744*qr,ji=744*qi,dr=-1,di=0,er=1,ei=0,r=qr,t=qi;
  for(let n=1;n<=moonCoeffs.length;n++){
    const z=r*qr-t*qi;t=r*qi+t*qr;r=z;
    const re=r*moonCoeffs[n-1],im=t*moonCoeffs[n-1];
    jr+=re;ji+=im;dr+=n*re;di+=n*im;er+=n*n*re;ei+=n*n*im;
    if(Math.abs(re)+Math.abs(im)<1e-19)break;
  }
  moonArg=Math.atan2(ji,jr)-TAU*u;
  moonLog=Math.log(Math.max(1e-300,Math.hypot(jr,ji)))+TAU*v;
  const fr=jr-P.lr*qr+P.li*qi,fi=ji-P.lr*qi-P.li*qr;
  const square=Math.hypot(u,v-1)<1e-13,tri=Math.hypot(Math.abs(u)-.5,v-Math.sqrt(.75))<1e-13;
  if(info){
    info.reduced=[u,v];
    info.j=square?[1728,0]:tri?[0,0]:[(jr*co+ji*si)/rad,(ji*co-jr*si)/rad];
    info.logAbs=moonLog;
  }
  if(square||tri){
    if(P.li!==0||P.lr!==(square?1728:0))return 1;
    moonHit=true;FX=x;FY=y;DX=square?.5:2/3;DY=0;GX=GY=NaN;return 0;
  }
  const dx=-TAU*(di*a+dr*b),dy=TAU*(dr*a-di*b),den=dx*dx+dy*dy;
  if(!(den>0&&Number.isFinite(den)))return 3;
  const sx=(fr*dx+fi*dy)/den,sy=(fi*dx-fr*dy)/den;
  FX=x-sx;FY=y-sy;
  GX=(qr*dx+qi*dy)/den;GY=(qi*dx-qr*dy)/den;
  const ex=-TAU*TAU*(er*(a*a-b*b)-2*ei*a*b)+dx*h-dy*k;
  const ey=-TAU*TAU*(ei*(a*a-b*b)+2*er*a*b)+dy*h+dx*k;
  const ar=(ex*dx+ey*dy)/den,ai=(ey*dx-ex*dy)/den;
  DX=sx*ar-sy*ai;DY=sx*ai+sy*ar;
  moonHit=Math.hypot(fr,fi)<=rad*1e-8*(1+Math.hypot(P.lr,P.li));
  return Number.isFinite(FX+FY+DX+DY)?0:3;
}

// Log-polar form keeps the phase visible even when exp(z^(-m)) is out of range.
function inversionExponent(P,x,y){
  const r=Math.hypot(x,y); if(!r)return null;
  const a=-P.m*Math.atan2(y,x), q=Math.exp(-P.m*Math.log(r));
  if(!Number.isFinite(q)||q>1e13)return null; // phase no longer reliable at binary64 precision
  return [q*Math.cos(a),q*Math.sin(a),r];
}
// Complex value and derivative pairs for the five scale experiments. All
// arithmetic remains in the existing worker and numerical stopping protocol.
const cmul2=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
const cadd2=(a,b)=>[a[0]+b[0],a[1]+b[1]];
function sincos2([u,v]){
  if(!Number.isFinite(u)||!Number.isFinite(v)||Math.abs(u)>1e13||Math.abs(v)>690)return null;
  const a=Math.sin(u),b=Math.cos(u),h=Math.cosh(v),k=Math.sinh(v);
  return [[a*h,b*k],[b*h,-a*k]];
}
function scaleStudy(P,x,y){
  const fam=P.fam, log=fam===COMPLOG||fam===BREATH||fam===COLLISION;
  PDIST=Infinity; GX=1; GY=0;
  if(!x&&!y)return log?5:4;
  if(log&&y===0&&x<=0)return 5;
  const r=Math.hypot(x,y);
  if(!r||!Number.isFinite(r))return 3;
  const inv=[(x/r)/r,-(y/r)/r], l=[Math.log(r),Math.atan2(y,x)];
  let f,d;
  if(fam===COMPLOG){
    const k=Math.SQRT2, a=sincos2(l),b=sincos2(l.map(v=>k*v));
    if(!a||!b)return 3;
    f=cadd2(a[0],b[0]); d=cmul2(cadd2(a[1],b[1].map(v=>k*v)),inv);
  }else if(fam===BREATH){
    const a=sincos2(l);if(!a)return 3;
    const b=sincos2(cmul2(l,a[0]));if(!b)return 3;
    f=b[0];d=cmul2(cmul2(b[1],cadd2(a[0],cmul2(l,a[1]))),inv);
  }else{
    const di=cmul2(inv,inv).map(v=>-v);
    if(fam===EXPCHIRP){
      if(Math.abs(inv[1])>1e13||inv[0]>Math.log(1e13)||inv[0]<-700)return 3;
      const m=Math.exp(inv[0]),e=[m*Math.cos(inv[1]),m*Math.sin(inv[1])],a=sincos2(e);
      if(!a)return 3;
      f=a[0];d=cmul2(cmul2(a[1],e),di);
    }else{
      const b=sincos2(inv);if(!b)return 3;
      if(fam===INVCHIRP){f=b[0];d=cmul2(b[1],di);}
      else{
        const a=sincos2(l);if(!a)return 3;
        f=cmul2(a[0],b[0]);d=cadd2(cmul2(cmul2(a[1],inv),b[0]),cmul2(a[0],cmul2(b[1],di)));
      }
    }
  }
  FX=P.lr+f[0];FY=P.li+f[1];DX=d[0];DY=d[1];
  return [FX,FY,DX,DY].every(Number.isFinite)?0:3;
}
function evalF(P,x,y,wantG){
  const fam=P.fam, lr=P.lr, li=P.li;
  if(fam>=COMPLOG&&fam<=COLLISION)return scaleStudy(P,x,y);
  if(fam===LOG||fam===LOGSQUARED){
    // Principal analytic logarithm: the slit is not a pole or an escape basin.
    PDIST=Infinity; GX=1; GY=0;
    if(y===0&&x<=0)return 5;
    const r=Math.hypot(x,y); if(!r||!Number.isFinite(r))return 3;
    const a=Math.log(r),b=Math.atan2(y,x),sq=fam===LOGSQUARED;
    FX=lr+(sq?a*a-b*b:a);FY=li+(sq?2*a*b:b);
    const tr=sq?2*a:1,ti=sq?2*b:0;
    DX=(tr*(x/r)+ti*(y/r))/r;DY=(ti*(x/r)-tr*(y/r))/r;
    return Number.isFinite(FX)&&Number.isFinite(FY)&&Number.isFinite(DX)&&Number.isFinite(DY)?0:3;
  }
  if(fam===LOGSINE||fam===LOGCHIRP){
    // Principal analytic logarithm on C minus the nonpositive real axis.
    PDIST=Infinity; GX=1; GY=0;
    if(y===0&&x<=0)return 5;
    const r=Math.hypot(x,y); if(!r||!Number.isFinite(r))return 3;
    const a=Math.log(r),b=Math.atan2(y,x),q=fam===LOGCHIRP;
    const u=q?a*a-b*b:a,v=q?2*a*b:b;
    if(Math.abs(v)>690)return 3; // numerical range, not certified escape
    const sn=Math.sin(u),cs=Math.cos(u),ch=Math.cosh(v),sh=Math.sinh(v);
    FX=lr+sn*ch;FY=li+cs*sh;
    const cr=cs*ch,ci=-sn*sh,tr=q?2*a:1,ti=q?2*b:0;
    const dr=cr*tr-ci*ti,di=cr*ti+ci*tr;
    DX=(dr*(x/r)+di*(y/r))/r;DY=(di*(x/r)-dr*(y/r))/r;
    return Number.isFinite(FX)&&Number.isFinite(FY)&&Number.isFinite(DX)&&Number.isFinite(DY)?0:3;
  }
  if(fam===FNEW){
    P.rootHit=false;
    PDIST=Infinity;
    if(!P.lr&&!P.li){FX=x;FY=y;DX=1;DY=GX=GY=0;return 0;}
    if(!ufpTop(P,x,y))return 3;
    const r=UD0,i=UD1,d=r*r+i*i;
    if(!d)return 1;
    // q = g/g′. Test the unrelaxed correction so small λ cannot fake convergence.
    const a=(UV0*r+UV1*i)/d,b=(UV1*r-UV0*i)/d;
    const hit=Math.hypot(UV0,UV1)+UE<1e-9 && Math.hypot(a,b)<1e-9;
    let m,n;
    if(x*x+y*y<=P.uR2){
      // g″ = Σ (2k)(2k−1) a_k (z²)^(k−1).
      const u=x*x-y*y,v=2*x*y;
      m=n=0;
      for(let k=P.ua.length-2;k>=2;k-=2){
        const t=m*u-n*v+k*(k-1)*P.ua[k];
        n=m*v+n*u;m=t;
      }
    }else{
      // Outside the series disk estimate g″ from the continued g′.
      const h=5e-6;
      if(!ufpTop(P,x+h,y))return 3;
      const u=UD0,v=UD1;
      if(!ufpTop(P,x-h,y))return 3;
      m=(u-UD0)/(2*h);n=(v-UD1)/(2*h);
    }
    const c=(m*r+n*i)/d,e=(n*r-m*i)/d;
    const R=a*c-b*e-1,I=a*e+b*c;
    DX=1+P.lr*R-P.li*I; DY=P.lr*I+P.li*R;
    GX=-a;GY=-b;
    FX=x-P.lr*a+P.li*b; FY=y-P.lr*b-P.li*a;
    if(!Number.isFinite(FX+FY+DX+DY))return 3;
    P.rootHit=hit;
    return 0;
  }
  if(fam===MOON)return moonNewton(P,x,y);
  if(fam===ZETA)return zetaEval(x,y);
  if(fam===UFP){
    // native: f = g · scaled: f(z) = g(σz), σ = λ (Feigenbaum). Status 3 = evaluation unresolved (not a singularity).
    PDIST=Infinity; GX=0; GY=0;
    if(P.uscaled&&P.usi){   // complex scale σ = 1/α: F(z) = g(σz), F′(z) = σ g′(σz)
      const sr=P.usr, si=P.usi;
      if(!ufpTop(P,sr*x-si*y,sr*y+si*x)) return UFAIL===3?2:3;
      FX=UV0; FY=UV1; DX=sr*UD0-si*UD1; DY=sr*UD1+si*UD0; return 0;
    }
    const sc=P.uscaled?P.usigma:1;
    if(!ufpTop(P,sc*x,sc*y)) return UFAIL===3?2:3;
    FX=UV0; FY=UV1; DX=sc*UD0; DY=sc*UD1; return 0;
  }
  if(fam===IKEDA){
    const q=P.theta-P.kappa*(x*x+y*y), co=Math.cos(q),si=Math.sin(q);
    FX=lr+P.retention*(co*x-si*y); FY=li+P.retention*(si*x+co*y);
    DX=P.retention*(co+2*P.kappa*x*(si*x+co*y)); DY=P.retention*(si-2*P.kappa*x*(co*x-si*y));
    GX=1; GY=0; PDIST=Infinity; return Number.isFinite(FX)&&Number.isFinite(FY)?0:2;
  }
  if(fam===EINV){
    PDIST=Infinity; GX=1; GY=0; // derivative with respect to c
    const lam=Math.hypot(P.elr,P.eli);
    if(!lam){FX=lr;FY=li;DX=DY=0;return 0;} // exact λ=0 extension
    if(!x&&!y)return 4; // essential singularity, NOT a pole
    const e=inversionExponent(P,x,y); if(!e)return 3;
    const [u,v,r]=e, mag=Math.log(lam)+u, arg=Math.atan2(P.eli,P.elr)+v;
    const dm=mag+Math.log(P.m)-(P.m+1)*Math.log(r), da=arg+PI-(P.m+1)*Math.atan2(y,x);
    if(mag>690||mag< -700||dm>690||dm< -700)return 3;
    const z=Math.exp(mag), d=Math.exp(dm);
    FX=lr+z*Math.cos(arg); FY=li+z*Math.sin(arg);
    DX=d*Math.cos(da); DY=d*Math.sin(da);
    if((FX===lr&&FY===li)||!Number.isFinite(FX+FY+DX+DY))return 3;
    return 0;
  }
  if(fam===JOUK){
    // f(z)=z^n+z^(-n)+c, f′=n(z^n−z^(-n))/z, ∂f/∂c=1. Only z=0 is a finite pole.
    PDIST=Math.hypot(x,y);
    if(!PDIST)return 1;
    const r=(x/PDIST)/PDIST,i=-(y/PDIST)/PDIST;
    const n=P.n||1;
    if(n===1){ FX=x+r+lr; FY=y+i+li; DX=1-r*r+i*i; DY=-2*r*i; }
    else {
      let a=x,b=y,u=r,v=i;
      for(let k=1;k<n;k++){ const t=a*x-b*y,w=u*r-v*i; b=a*y+b*x; v=u*i+v*r; a=t;u=w; }
      FX=a+u+lr; FY=b+v+li;
      DX=n*((a-u)*r-(b-v)*i); DY=n*((a-u)*i+(b-v)*r);
    }
    GX=1; GY=0;
    return [FX,FY,DX,DY].every(Number.isFinite)?0:2;
  }
  if(fam===RATIONAL){
    const u=x*x-y*y,v=2*x*y, br=P.br,bi=P.bi;
    const a=1+br*u-bi*v,b=br*v+bi*u, h=a*a+b*b;
    PDIST=br||bi?Math.min(Math.hypot(x-P.px,y-P.py),Math.hypot(x+P.px,y+P.py)):Infinity;
    if(P.degenerate){if(!(h>0))return 2;FX=lr;FY=li;DX=DY=0;GX=a/h;GY=-b/h;return 0;}
    if(!(h>1e-300)||PDIST<=1e-14*Math.max(1,Math.hypot(x,y)))return 1;
    const ir=a/h,ii=-b/h;
    FX=(u+lr)*ir-(v+li)*ii; FY=(u+lr)*ii+(v+li)*ir;
    const cr=1-br*lr+bi*li,ci=-br*li-bi*lr;
    const tr=2*(x*cr-y*ci),ti=2*(x*ci+y*cr),qr=ir*ir-ii*ii,qi=2*ir*ii;
    DX=tr*qr-ti*qi;DY=tr*qi+ti*qr;
    if(wantG){GX=ir;GY=ii;}
    return [FX,FY,DX,DY].every(Number.isFinite)?0:2;
  }
  if(fam===ANTI){
    let r=1,i=0;
    for(let k=1;k<P.n;k++){ const t=r*x+i*y; i=i*x-r*y; r=t; }
    FX=r*x+i*y+lr; FY=i*x-r*y+li;
    DX=P.n*r; DY=P.n*i; // coefficient of conjugated spatial increment
    if(wantG){ GX=1; GY=0; } PDIST=Infinity; return 0;
  }
  if(fam===GENERAL){
    // Simultaneous Horner evaluation of P and P'. Parameter derivative is z^active.
    let [u,v]=P.coeff[P.n],h=0,l=0,g=1,b=0;
    for(let j=P.n-1;j>=0;j--){
      let t=h*x-l*y+u;l=h*y+l*x+v;h=t;
      t=u*x-v*y+P.coeff[j][0];v=u*y+v*x+P.coeff[j][1];u=t;
      if(wantG&&j<P.active){t=g*x-b*y;b=g*y+b*x;g=t;}
    }
    FX=u;FY=v;DX=h;DY=l;GX=g;GY=b;PDIST=Infinity;return 0;
  }
  if(fam===CUBIC){
    const r=x*x-y*y, i=2*x*y;
    FX=(r+lr)*x-(i+li)*y; FY=(r+lr)*y+(i+li)*x;
    DX=3*r+lr; DY=3*i+li;
    if(wantG){ GX=x; GY=y; } PDIST=Infinity; return 0;
  }
  if(fam===UNIVERSAL){
    if(P.direct){
      const {c,a,p,d}=P.direct,den=a[0]*a[0]+a[1]*a[1];
      let u=a[0]*x-a[1]*y,v=a[0]*y+a[1]*x,dr=1,di=0;
      for(let j=0;j<p;j++){
        if(!Number.isFinite(u*u+v*v)||u*u+v*v>1e16)return 2;
        let pr=1,pi=0;for(let k=1;k<d;k++){const t=pr*u-pi*v;pi=pr*v+pi*u;pr=t;}
        const t=d*(dr*pr-di*pi);di=d*(dr*pi+di*pr);dr=t;
        const w=pr*u-pi*v+c[0];v=pr*v+pi*u+c[1];u=w;
      }
      FX=(u*a[0]+v*a[1])/den;FY=(v*a[0]-u*a[1])/den;DX=dr;DY=di;GX=GY=0;PDIST=Infinity;
      return [FX,FY,DX,DY].every(Number.isFinite)?0:2;
    }
    const a=P.coefficients,d=P.criticalDegree||2;
    let px=1,py=0;for(let k=1;k<d;k++){const t=px*x-py*y;py=px*y+py*x;px=t;}
    const u=px*x-py*y,v=px*y+py*x;
    let r=a[a.length-2],i=a[a.length-1],dr=0,di=0;
    for(let j=a.length-4;j>=0;j-=2){
      const t=dr*u-di*v+r;di=dr*v+di*u+i;dr=t;
      const t2=r*u-i*v+a[j];i=r*v+i*u+a[j+1];r=t2;
    }
    FX=r;FY=i;DX=d*(dr*px-di*py);DY=d*(dr*py+di*px);GX=0;GY=0;PDIST=Infinity;return 0;
  }
  if(fam===COMPOSITION){
    const needA=wantG||lr!==0||li!==0, needB=wantG||lr!==1||li!==0;
    const u=x*x-y*y,v=2*x*y;
    if((needA&&(!Number.isFinite(v)||u>690))||(needB&&2*x>690)) return 2;
    const A=needA?Math.exp(u):0,B=needB?Math.exp(2*x):0;
    const ar=needA?A*Math.cos(v):0,ai=needA?A*Math.sin(v):0,br=needB?B*Math.cos(2*y):0,bi=needB?B*Math.sin(2*y):0;
    const cr=lr*ar-li*ai,ci=lr*ai+li*ar,er=(1-lr)*br+li*bi,ei=(1-lr)*bi-li*br;
    const f=cr+er,g=ci+ei,d=2*(x*cr-y*ci+er),e=2*(x*ci+y*cr+ei);
    if(![f,g,d,e].every(Number.isFinite)) return 2;
    FX=f; FY=g; DX=d; DY=e; if(wantG){GX=ar-br; GY=ai-bi;} PDIST=Infinity; return 0;
  }
  if(fam===SINE){
    const xr=x-TAU*Math.round(x/TAU), s=Math.sin(xr), c=Math.cos(xr), ch=Math.cosh(y), sh=Math.sinh(y);
    const sr=s*ch, si=c*sh, cr=c*ch, ci=-s*sh;
    FX=lr*sr-li*si; FY=lr*si+li*sr; DX=lr*cr-li*ci; DY=lr*ci+li*cr;
    if(wantG){ GX=sr; GY=si; }
    PDIST=Infinity; return 0;
  }
  if(fam===TAN){
    // tan(x + iy) = [2e sin 2x + i sgn(y)(1 − e²)] / [(1 − e)² + 4e cos² x],  e = exp(−2|y|): no overflow, no cancellation at the poles
    const xr=x-PI*Math.round(x/PI), e=Math.exp(-2*Math.abs(y)), om=-Math.expm1(-2*Math.abs(y)), cx=Math.cos(xr), sx=Math.sin(xr);
    const den=om*om+4*e*cx*cx;
    PDIST=Math.hypot(PI/2-Math.abs(xr),y);
    if(!(den>1e-300)||PDIST<1e-14*Math.max(1,Math.abs(x))) return 1;
    const tr=4*e*sx*cx/den, ti=(y>=0?1:-1)*om*(1+e)/den;
    FX=lr*tr-li*ti; FY=lr*ti+li*tr;
    const ur=1+tr*tr-ti*ti, ui=2*tr*ti;                       // sec² z = 1 + tan² z
    DX=lr*ur-li*ui; DY=lr*ui+li*ur;
    if(wantG){ GX=tr; GY=ti; }
    return 0;
  }
  if(fam===LAURENT){
    const n=P.n,m=P.m,hasA=P.ar!==0||P.ai!==0,hasB=P.br!==0||P.bi!==0,r=Math.hypot(x,y);
    PDIST=hasB?r:Infinity;
    if(hasB&&r===0)return 1;
    let zr=0,zi=0,dr=0,di=0;
    if(hasA){
      let ur=1,ui=0;
      for(let j=1;j<n;j++){const t=ur*x-ui*y;ui=ur*y+ui*x;ur=t;}
      dr=n*(P.ar*ur-P.ai*ui);di=n*(P.ar*ui+P.ai*ur);
      const vr=ur*x-ui*y,vi=ur*y+ui*x;
      zr=P.ar*vr-P.ai*vi;zi=P.ar*vi+P.ai*vr;
    }
    if(hasB){
      // Log-polar inverse monomial avoids underflow in z^m and its squared denominator.
      const l=Math.log(Math.hypot(P.br,P.bi))-m*Math.log(r),theta=Math.atan2(P.bi,P.br)-m*Math.atan2(y,x);
      const h=Math.exp(l),g=Math.exp(l+Math.log(m)-Math.log(r)),t=theta-Math.atan2(y,x);
      zr+=h*Math.cos(theta);zi+=h*Math.sin(theta);dr-=g*Math.cos(t);di-=g*Math.sin(t);
    }
    FX=zr+lr;FY=zi+li;DX=dr;DY=di;if(wantG){GX=1;GY=0;}
    return Number.isFinite(FX)&&Number.isFinite(FY)&&Number.isFinite(DX)&&Number.isFinite(DY)?0:2;
  }
  if(fam===MCM){
    const n=P.n, m=P.m, r2=x*x+y*y;
    let ur=1, ui=0; for(let k=1;k<n;k++){ const t=ur*x-ui*y; ui=ur*y+ui*x; ur=t; }        // z^(n−1)
    const zr=ur*x-ui*y, zi=ur*y+ui*x;                                                     // zⁿ
    if(lr===0&&li===0){                                         // λ = 0: the polynomial zⁿ; z = 0 is not a pole
      FX=zr+(P.cr||0); FY=zi+(P.ci||0); DX=n*ur; DY=n*ui; PDIST=Infinity;
      if(wantG){ if(P.cSlice){GX=1;GY=0;return 0;} if(r2===0) return 1; let mr=x, mi=y; for(let k=1;k<m;k++){ const t=mr*x-mi*y; mi=mr*y+mi*x; mr=t; } const md=mr*mr+mi*mi; GX=mr/md; GY=-mi/md; }
      return 0;
    }
    if(r2===0) return 1;
    let mr=x, mi=y; for(let k=1;k<m;k++){ const t=mr*x-mi*y; mi=mr*y+mi*x; mr=t; }       // zᵐ
    const md=mr*mr+mi*mi, ir=mr/md, ii=-mi/md;                 // z^−m
    const ar=lr*ir-li*ii, ai=lr*ii+li*ir;                      // λ z^−m
    FX=zr+ar+(P.cr||0); FY=zi+ai+(P.ci||0);
    // f' = n z^(n−1) − m λ z^−m / z
    const izr=x/r2, izi=-y/r2, br=ar*izr-ai*izi, bi=ar*izi+ai*izr;
    DX=n*ur-m*br; DY=n*ui-m*bi;
    if(wantG){ GX=P.cSlice?1:ir; GY=P.cSlice?0:ii; }
    PDIST=Math.sqrt(r2); return 0;
  }
  if(fam===NEWTON){
    // p'/p = Σ 1/(z − r_j) = S₁ (exact with repeated roots);  N = z − 1/S₁;  N' = 1 − S₂/S₁²;  ∂N/∂λ = Σ r_j'(λ)/(z − r_j)² / S₁²
    const rx=P.rx, ry=P.ry, drl=P.drl; let s1r=0,s1i=0,s2r=0,s2i=0,hr=0,hi=0,sa=0;
    for(let j=0;j<3;j++){
      const ux=x-rx[j], uy=y-ry[j], d=ux*ux+uy*uy;
      if(d===0){ FX=x; FY=y; const k=P.mult[j]; DX=(k-1)/k; DY=0; if(wantG){ GX=drl[j]/k; GY=0; } PDIST=Infinity; return 0; }
      const ir=ux/d, ii=-uy/d, qr=ir*ir-ii*ii, qi=2*ir*ii;
      s1r+=ir; s1i+=ii; s2r+=qr; s2i+=qi; hr+=drl[j]*qr; hi+=drl[j]*qi; sa+=Math.sqrt(ir*ir+ii*ii);
    }
    let pd=Infinity; for(let k=0;k<P.npole;k++) pd=Math.min(pd,Math.hypot(x-P.px[k],y-P.py[k])); PDIST=pd;
    // p'(z) = 0 with p(z) ≠ 0 is a pole of N; S₁ = p'/p cancels there, so the test is relative to Σ|1/(z − r_j)|
    const sm=s1r*s1r+s1i*s1i; if(!(sm>1e-300)||Math.sqrt(sm)<=1e-13*sa) return 1;
    FX=x-s1r/sm; FY=y+s1i/sm;
    const qr=s1r*s1r-s1i*s1i, qi=2*s1r*s1i, qm=qr*qr+qi*qi, tr=(s2r*qr+s2i*qi)/qm, ti=(s2i*qr-s2r*qi)/qm;
    DX=1-tr; DY=-ti;
    if(wantG){ GX=(hr*qr+hi*qi)/qm; GY=(hi*qr-hr*qi)/qm; }
    return 0;
  }
  // ELLIPTIC: ℘_Λ(z) = ω⁻² ℘_τ(z/ω), ℘_τ(u) = K² (θ₄(πu)/θ₁(πu))² − C, Jacobi theta series with nome q = e^{iπτ}
  const st=weierstrass(P,x,y); if(st) return st;
  FX+=P.cr; FY+=P.ci; if(wantG){ GX=1; GY=0; }
  return 0;
}
// ℘ and ℘' into FX,FY / DX,DY. Reduces z modulo the lattice first (exact periodicity; bounded theta arguments).
function weierstrass(P,x,y){
  const iwr=P.iwr, iwi=P.iwi, tr=P.tr, ti=P.ti;
  const ux=x*iwr-y*iwi, uy=x*iwi+y*iwr;
  let b=uy/ti, a=ux-b*tr;
  if(!(Math.abs(a)<1e12&&Math.abs(b)<1e12)) return 2;
  a-=Math.round(a); b-=Math.round(b);
  const vx=a+b*tr, vy=b*ti;                                  // reduced u in the cell |a|, |b| ≤ ½
  let pd=Infinity;
  for(let p=-1;p<=1;p++) for(let q=-1;q<=1;q++){ const d=Math.hypot(vx-p-q*tr,vy-q*ti); if(d<pd) pd=d; }
  PDIST=pd*P.wabs;
  if(pd<1e-13) return 1;
  // w = e^{iv}, v = πu
  const ar=PI*vx, ai=PI*vy, em=Math.exp(-ai), ep=1/em, ca=Math.cos(ar), sa=Math.sin(ar);
  const w1r=em*ca, w1i=em*sa, b1r=ep*ca, b1i=-ep*sa;        // w and w⁻¹
  let pr=1,pi=0,mr=1,mi=0;
  const nt=P.nt||7;
  for(let k=1;k<=2*nt-1;k++){ let t=pr*w1r-pi*w1i; pi=pr*w1i+pi*w1r; pr=t; t=mr*b1r-mi*b1i; mi=mr*b1i+mi*b1r; mr=t; const o=4*k; PW[o]=pr; PW[o+1]=pi; PW[o+2]=mr; PW[o+3]=mi; }
  const c1=P.c1, c4=P.c4;
  // θ₁ = Σ c1ₙ sin((2n+1)v), θ₁' = Σ c1ₙ (2n+1) cos((2n+1)v); sin = (wᵏ − w⁻ᵏ)/(2i), cos = (wᵏ + w⁻ᵏ)/2
  let t1r=0,t1i=0,d1r=0,d1i=0;
  for(let n=0;n<nt;n++){ const k=2*n+1, o=4*k, Ar=PW[o],Ai=PW[o+1],Br=PW[o+2],Bi=PW[o+3];
    const snr=(Ai-Bi)/2, sni=-(Ar-Br)/2, csr=(Ar+Br)/2, csi=(Ai+Bi)/2, cr=c1[2*n], ci=c1[2*n+1];
    t1r+=cr*snr-ci*sni; t1i+=cr*sni+ci*snr; d1r+=k*(cr*csr-ci*csi); d1i+=k*(cr*csi+ci*csr); }
  let t4r=1,t4i=0,d4r=0,d4i=0;
  for(let n=1;n<nt;n++){ const k=2*n, o=4*k, Ar=PW[o],Ai=PW[o+1],Br=PW[o+2],Bi=PW[o+3];
    const snr=(Ai-Bi)/2, sni=-(Ar-Br)/2, csr=(Ar+Br)/2, csi=(Ai+Bi)/2, cr=c4[2*n], ci=c4[2*n+1];
    t4r+=cr*csr-ci*csi; t4i+=cr*csi+ci*csr; d4r-=k*(cr*snr-ci*sni); d4i-=k*(cr*sni+ci*snr); }
  const den=t1r*t1r+t1i*t1i;
  if(!(den>0)) return 1;
  const Qr=(t4r*t1r+t4i*t1i)/den, Qi=(t4i*t1r-t4r*t1i)/den;   // θ₄/θ₁
  const Kr=P.k2r, Ki=P.k2i;
  const q2r=Qr*Qr-Qi*Qi, q2i=2*Qr*Qi;
  const wpr=Kr*q2r-Ki*q2i-P.cCr, wpi=Kr*q2i+Ki*q2r-P.cCi;
  // ℘'_τ = 2π K² Q (θ₄'θ₁ − θ₄θ₁')/θ₁²
  const nr=(d4r*t1r-d4i*t1i)-(t4r*d1r-t4i*d1i), ni=(d4r*t1i+d4i*t1r)-(t4r*d1i+t4i*d1r);
  const t2r=t1r*t1r-t1i*t1i, t2i=2*t1r*t1i, t2m=t2r*t2r+t2i*t2i, fr=(nr*t2r+ni*t2i)/t2m, fi=(ni*t2r-nr*t2i)/t2m;
  const gr=Qr*fr-Qi*fi, gi=Qr*fi+Qi*fr, hr=2*PI*(Kr*gr-Ki*gi), hi=2*PI*(Kr*gi+Ki*gr);
  // back to the lattice Λ = ω(Z + τZ): ℘ = ω⁻² ℘_τ, ℘' = ω⁻³ ℘'_τ
  FX=P.iw2r*wpr-P.iw2i*wpi; FY=P.iw2r*wpi+P.iw2i*wpr;
  DX=P.iw3r*hr-P.iw3i*hi; DY=P.iw3r*hi+P.iw3i*hr;
  return 0;
}

// First-order orbit error estimate: propagate the previous point's uncertainty
// independently of the derivative from z₀ (which can vanish at a critical point).
// UE is the fresh local evaluation error from the immediately preceding evalF.
function ufpOrbitError(P,error,x,y){
  if(P.uunres) return 0;   // no evaluation-error model for unrestricted finite polynomials (Stage 1)
  const inputRound=P.uscaled?P.ueps*Math.hypot(x,y):0;
  return UE+Math.hypot(DX,DY)*(error+inputRound);
}
function ufpOrbitReliable(P,error,x,y){
  if(P.uunres) return true;
  return Number.isFinite(error)&&error<=P.utol*Math.max(1,Math.hypot(x,y));
}

/* ---------- a period of a numerically closed orbit: per > 0 and ln|μ|, arg μ into oMr/oMi (as μ) ---------- */
function measureCycle(P,x,y,eps,startError=0){
  const RN=P.retN||1, top=RN*Math.max(1,Math.min(PMAX,Math.floor(20000/RN)));   // under a return map only every RN-th point is a state
  let px=x, py=y, lm=0, am=0, error=startError;
  for(let per=1;per<=top;per++){
    if(evalF(P,px,py,false)) return 0;
    if(P.fam===UFP){
      error=ufpOrbitError(P,error,px,py);
      if(!ufpOrbitReliable(P,error,FX,FY)) return 0;
    }
    lm+=0.5*Math.log(DX*DX+DY*DY); am=Math.atan2(DY,DX)+(P.fam===ANTI?-am:am);
    px=FX; py=FY;
    if(!(Math.abs(px)<1e300&&Math.abs(py)<1e300)) return 0;
    if(per%RN===0&&Math.abs(px-x)+Math.abs(py-y)+(P.fam===UFP?Math.SQRT2*(error+startError):0)<=8*eps){
      if(!(lm<-1e-9)) return -1;                               // closed but not attracting
      const r=Math.exp(lm); oMr=r*Math.cos(am); oMi=r*Math.sin(am); return per/RN;
    }
  }
  return 0;
}

/* ---------- renormalized return map ----------
   G(w) = [f^N(q + s·w) − q]/s, s = 1/A. P.retN = N, (P.rqx, P.rqy) = q, (P.rsx, P.rsy) = s; retN = 0 is f itself.
   The state is kept as z = q + s·w (nothing is rounded through w): one step of G is N evaluations of the family's own evalF,
   with every native stopping rule (escape, pole, root, excursion, overflow) checked inside the step. The state is compared for
   cycles, and the budget is counted, only at returns; a decision during return k is reported at step k. The derivative of Gᵏ
   at w equals (f^{kN})′ at z. Landing points, spherical metrics and pole distances stay in the native z-plane. */
function runOrbit(P,x,y,dr,di,param,maxIt,fixed=false){
  const N=P.retN|0;
  if(!N){ nativeOrbit(P,x,y,dr,di,param,maxIt,fixed); return; }
  nativeOrbit(P,x,y,dr,di,param,maxIt*N,fixed);
  if(oT!==65535) oT=Math.ceil(oT/N);
  oConv=Math.ceil(oConv/N); oN=Math.ceil(oN/N); oF=0;
}
/* f^N at one point, without classification: out = [x, y, Dr, Di]; returns the first non-zero evaluation status (0 = valid) */
function iterateNative(P,N,x,y,out){
  let dr=1, di=0;
  for(let k=0;k<N;k++){
    const st=evalF(P,x,y,false); if(st) return st;
    const t=DX*dr-DY*di; di=DX*di+DY*dr; dr=t; x=FX; y=FY;
    if(!(Math.abs(x)<1e150&&Math.abs(y)<1e150)) return 2;
  }
  out[0]=x; out[1]=y; out[2]=dr; out[3]=di; return 0;
}
scope.familyIterate=(P,N,x,y,out)=>{ if(P.fam===HENON) throw Error('The Hénon state is two complex numbers'); if(!P.ready) setParam(P,P.lr0,P.li0); return iterateNative(P,N,x,y,out); };
/* ---------- one orbit with derivative: z₀ and D₀ (spatial: D₀ = 1; parameter: the seed derivative) ---------- */
function nativeOrbit(P,x,y,dr,di,param,maxIt,fixed=false){
  if(P.fam===IKEDA){
    let a=param?0:1,b=0,c=0,d=param?0:1,log=0;
    for(let n=0;n<maxIt;n++){
      const q=P.theta-P.kappa*(x*x+y*y),co=Math.cos(q),si=Math.sin(q),u=co*x-si*y,v=si*x+co*y,r=P.retention;
      const j0=r*(co+2*P.kappa*x*v),j1=r*(-si+2*P.kappa*y*v),j2=r*(si-2*P.kappa*x*u),j3=r*(co-2*P.kappa*y*u),add=param?Math.exp(-log):0;
      [a,b,c,d]=[j0*a+j1*c+add,j0*b+j1*d,j2*a+j3*c,j2*b+j3*d+add];
      const scale=Math.max(Math.abs(a),Math.abs(b),Math.abs(c),Math.abs(d));
      if(scale>1e100||(!param&&scale>0&&scale<1e-100)){a/=scale;b/=scale;c/=scale;d/=scale;log+=Math.log(scale);}
      x=P.lr+r*u;y=P.li+r*v;
    }
    const scale=Math.max(Math.abs(a),Math.abs(b),Math.abs(c),Math.abs(d));
    if(scale){a/=scale;b/=scale;c/=scale;d/=scale;log+=Math.log(scale);}
    const aa=a*a+c*c,bb=b*b+d*d,ab=a*b+c*d,hi=Math.sqrt((aa+bb+Math.hypot(aa-bb,2*ab))/2),lo=hi?Math.abs(a*d-b*c)/hi:0;
    oState=S_BOUNDED;oT=65535;oF=0;oPer=0;oDest=0;oRoute=0;oConv=maxIt;oN=maxIt;oPole=Infinity;oX=x;oY=y;oLnZ=Math.log(Math.hypot(x,y));
    oL=log+Math.log(hi);oMinor=param?log+Math.log(lo):2*maxIt*Math.log(P.retention)-oL;
    oColX=log+Math.log(Math.hypot(a,c));oColY=log+Math.log(Math.hypot(b,d));oAxis=Math.hypot(aa-bb,2*ab)>1e-10*(aa+bb)?.5*Math.atan2(2*ab,aa-bb):NaN;oAniso=Math.min(16,Math.max(0,(oL-oMinor)/LN10));oArg=NaN;
    return;
  }
  const fam=P.fam, RN=P.retN||1;
  let er=0,ei=param?0:1; // second real Jacobian column for antiholomorphic map
  let dl=0, qx=x, qy=y, lim=8, cnt=0, pole=Infinity, n=0;
  oT=65535; oF=0; oPer=0; oDest=0; oMr=0; oMi=0; oRoute=0; oConv=maxIt; oLnZ=NaN;
  let state=0, orbitError=0, checkpointError=0;
  for(n=0;;n++){
    const ax=Math.abs(x), ay=Math.abs(y);
    if(!(ax<Infinity&&ay<Infinity)){ state=S_INVALID; break; }
    if(fam===UFP&&Math.max(ax,ay)+orbitError>P.reCut&&Math.max(ax,ay)-orbitError<=P.reCut){ state=S_UNRESOLVED; oT=n; oConv=n; break; }
    if(fam===MOON&&y<=0){state=S_EXCURSION;oT=oConv=n;break;}
    if(fam===ZETA&&(x < -8 || ay>128)){state=S_EXCURSION; oT=n; oConv=n; break;}
    if(P.hFixed){
      if(x*x+y*y>25){state=S_ESCAPE;oT=oConv=n;break;}
      // Record first arrival, continuing to maxIt for fixed-time derivative layers.
      if(!oRoute && ay<=1e-8){
        const dx=x-P.hFixed;
        if(x*x+y*y<=1e-16)oRoute=1;
        else if(dx*dx+y*y<=1e-16)oRoute=2;
        if(oRoute)oConv=n;
      }
    }
    if(fam===UNIVERSAL&&Math.hypot(x,y)>P.guard&&(!P.imported||n<maxIt||P.direct||P.walk)){ if(P.walk)oT=n; state=S_EXCURSION; break; }
    if(fam===LAURENT&&Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot(x,y)>P.R){state=S_ESCAPE;oT=oConv=n;break;}
    if((fam===ANTI||fam===CUBIC||fam===GENERAL||fam===RATIONAL&&!P.br&&!P.bi)&&x*x+y*y>P.R2){ state=S_ESCAPE; oT=n; oConv=n; break; }
    // In the c-direction half-plane Re(z conjugate(c)/|c|)>2/|c|, the
    // projection grows by at least |c|/2 each step. At c=0, |Re z|>1
    // is forward invariant, |Im z| decreases and |Re z| grows unbounded.
    // Do not use a radial polynomial escape test for this parabolic map.
    // For n≥2, |z|>max(2,|c|+2) implies |f(z)|≥|z|^n−|z|^-n−|c|>|z|+1.
    if(fam===JOUK&&((P.n||1)>1?Math.hypot(x,y)>P.R:(P.cmag?x*P.ux+y*P.uy>2/P.cmag:ax>1))){
      state=S_ESCAPE; oT=oConv=n; break;
    }
    if(fam===MCM){
      const r2=x*x+y*y;
      if(r2>P.R2){ state=S_ESCAPE; oT=n; oConv=n; oRoute=oRoute||1; break; }
      if(P.rho>0&&ax===0&&ay===0){ state=S_ESCAPE; oT=n+1; oConv=n+1; oRoute=2; n++; pole=0; oLnZ=Infinity; dr=NaN; di=NaN; break; }
      if(P.rho>0&&r2<P.rho2){
        // inside the certified trap disk: the next point is beyond R. Take that step in logarithms (z may be tiny).
        const lz=0.5*Math.log(r2), az=Math.atan2(y,x), n_=P.n, m=P.m, lam=Math.hypot(P.lr,P.li), al=Math.atan2(P.li,P.lr);
        // u = z^(n+m)/λ (small), f = λ z^−m (1 + u), f' = −m λ z^−(m+1) (1 − (n/m) u), ∂f/∂λ = z^−m
        const lu=(n_+m)*lz-Math.log(lam), au=(n_+m)*az-al, ur=Math.exp(lu)*Math.cos(au), ui=Math.exp(lu)*Math.sin(au);
        // f = λ z^−m (1 + z^(n+m)/λ + c z^m/λ).
        const phase=m*az-al, scale=Math.exp(m*lz-Math.log(lam));
        const cr=P.cr||0, ci=P.ci||0;
        const fr=1+ur+scale*(cr*Math.cos(phase)-ci*Math.sin(phase)), fi=ui+scale*(cr*Math.sin(phase)+ci*Math.cos(phase));
        oLnZ=Math.log(lam)-m*lz+Math.log(Math.hypot(fr,fi));
        const vr=1-n_/m*ur, vi=-n_/m*ui;
        const lf=Math.log(m*lam)-(m+1)*lz+0.5*Math.log(vr*vr+vi*vi), af=al+PI-(m+1)*az+Math.atan2(vi,vr);
        // D ← f'·D (+ ∂f/∂λ), in log-polar form
        const dm=Math.hypot(dr,di);
        let l1=dm>0?dl+Math.log(dm)+lf:-Infinity, a1=Math.atan2(di,dr)+af;
        if(param){ const l2=P.cSlice?0:-m*lz, a2=P.cSlice?0:-m*az, top=Math.max(l1,l2), re=Math.exp(l1-top)*Math.cos(a1)+Math.exp(l2-top)*Math.cos(a2), im=Math.exp(l1-top)*Math.sin(a1)+Math.exp(l2-top)*Math.sin(a2);
          dl=top; dr=re; di=im; }
        else { dl=l1; dr=Math.cos(a1); di=Math.sin(a1); }
        state=S_ESCAPE; oT=n+1; oConv=n+1; oRoute=2; n=n+1; pole=Math.min(pole,Math.sqrt(r2));
        const ex=Math.exp(Math.min(700,oLnZ)), ea=al-m*az+Math.atan2(fi,fr); x=ex*Math.cos(ea); y=ex*Math.sin(ea);
        break;
      }
    } else if(fam===NEWTON){
      const rx=P.rx, ry=P.ry; let hit=0;
      for(let j=0;j<3;j++){ const d=Math.hypot(x-rx[j],y-ry[j]); if(d<=1e-10*(1+Math.hypot(rx[j],ry[j]))){ hit=j+1; break; } }
      if(hit){ // coincident roots share the lowest index
        for(let j=0;j<hit-1;j++) if(Math.hypot(rx[j]-rx[hit-1],ry[j]-ry[hit-1])<=1e-14){ hit=j+1; break; }
        state=S_ROOT; oDest=hit; oConv=n; break; }
      if(ax>1e12||ay>1e12){ state=S_EXCURSION; oT=n; oConv=n; break; }
    } else if(fam===SINE){
      if(ay>P.imCut||ax>P.reCut){ state=S_EXCURSION; oT=n; oConv=n; break; }
    } else if(ax>P.reCut||ay>P.reCut){ state=S_EXCURSION; oT=n; oConv=n; break; }
    if(n>=maxIt) break;
    const st=evalF(P,x,y,param);
    if(fam===FNEW&&P.rootHit){state=S_ROOT;oConv=n;break;}
    if(PDIST<pole) pole=PDIST;
    if(fam===MOON){
      if(!n){P.phase=moonArg;P.magnitude=moonLog;P.tile=moonTile;}
      if(moonHit){state=S_ROOT;oConv=n;break;}
    }
    if(st===5){ state=S_EXCLUDED; oT=oConv=n; break; }
    if(st===4){ state=S_ESSENTIAL; oT=oConv=n; break; }
    if(st===1){ state=S_POLE; oT=n+1; oConv=n+1; n++; break; }
    if(st===2){ state=S_INVALID; break; }
    if(st===3){ state=S_UNRESOLVED; oT=n; oConv=n; break; }
    if(fam===UFP){
      const nextError=ufpOrbitError(P,orbitError,x,y);
      if(!ufpOrbitReliable(P,nextError,FX,FY)){ state=S_UNRESOLVED; oT=n+1; oConv=n+1; break; }
      orbitError=nextError;
    }
    if(fam===ANTI){
      const a=DX*er+DY*ei,b=DY*er-DX*ei;
      er=a; ei=b+(param?Math.exp(-dl):0);
      di=-di;
    }
    let tr=DX*dr-DY*di, ti=DX*di+DY*dr;
    if(param){ const s=Math.exp(-dl); tr+=GX*s; ti+=GY*s; }
    dr=tr; di=ti;
    const mag=Math.abs(dr)+Math.abs(di)+(fam===ANTI?Math.abs(er)+Math.abs(ei):0);
    if(mag>1e100||(!param&&mag<1e-100&&mag>0)){ dr/=mag; di/=mag; er/=mag; ei/=mag; dl+=Math.log(mag); }
    x=FX; y=FY;
    // derivative cutoff: past |D| = e^dcut a double-precision orbit no longer follows its own initial value
    // (unrestricted universal polynomials: a jump past the magnitude cut is magnitude growth, decided at the top of the loop)
    if(P.dcut&&dl+Math.log(Math.hypot(dr,di))>P.dcut&&!(P.uunres&&Math.max(Math.abs(x),Math.abs(y))>P.reCut)){ state=S_EXPANDED; oT=n+1; oConv=n+1; n++; break; }
    if(RN===1||(n+1)%RN===0){
      const size=Math.max(1,Math.abs(x)+Math.abs(y)), eps=RN===1?1e-11*size:Math.max(4e-15,1e-11*Math.min(1,P.rsm))*size;   // resolved in the magnified plane
      if(!fixed&&Math.abs(x-qx)+Math.abs(y-qy)+(fam===UFP?Math.SQRT2*(orbitError+checkpointError):0)<=eps){
        if(fam===NEWTON){ // a root is checked at the top of the loop; let it be seen there first
          let near=false; for(let j=0;j<3;j++) if(Math.hypot(x-P.rx[j],y-P.ry[j])<=1e-10*(1+Math.hypot(P.rx[j],P.ry[j]))) near=true;
          if(near) continue;
        }
        const per=measureCycle(P,x,y,eps,orbitError);
        if(per>0){ state=S_CYCLE; oPer=per; oConv=n+1; n++; break; }
        if(per<0&&fam!==UFP){ state=S_BOUNDED; n++; break; }
      }
      if(++cnt===lim){ cnt=0; lim<<=1; qx=x; qy=y; checkpointError=orbitError; }
    }
  }
  if(!state){
    const mag=Math.hypot(x,y);
    if(fam===UFP&&mag-orbitError<1e3&&mag+orbitError>=1e3){state=S_UNRESOLVED; oT=n; oConv=n;}
    else state=mag<1e3?S_BOUNDED:S_LARGE;
  }
  if(P.hFixed && oRoute){
    state=S_CYCLE;oPer=1;oMr=oRoute===1?0:0.5357712607894427;oMi=0;
  }
  oState=state; oN=n; oPole=pole;
  if(oLnZ!==oLnZ) oLnZ=0.5*Math.log(x*x+y*y);
  oX=x; oY=y;
  const dm=Math.hypot(dr,di); oL=Number.isNaN(dm)?NaN:dm>0?dl+Math.log(dm):-Infinity; oArg=Math.atan2(di,dr);
  if(fam===ANTI){
    const scale=Math.max(Math.abs(dr),Math.abs(di),Math.abs(er),Math.abs(ei));
    if(scale>0){ dr/=scale; di/=scale; er/=scale; ei/=scale; dl+=Math.log(scale); }
    const a=dr*dr+di*di,b=er*er+ei*ei,c=dr*er+di*ei;
    const hi=Math.sqrt(Math.max(0,(a+b+Math.hypot(a-b,2*c))/2));
    const lo=hi?Math.abs(dr*ei-di*er)/hi:0;
    oL=hi?dl+Math.log(hi):-Infinity;
    oColX=dl+Math.log(Math.hypot(dr,di)); oColY=dl+Math.log(Math.hypot(er,ei)); oMinor=lo?dl+Math.log(lo):-Infinity;
    oAxis=hi>0&&Math.hypot(a-b,2*c)>1e-10*(a+b)?0.5*Math.atan2(2*c,a-b):NaN;
    oAniso=hi>0?Math.min(16,Math.log10(hi/Math.max(lo,hi*1e-16))):NaN;
    oArg=NaN; // no single complex derivative phase
  }
  if(state===S_ESCAPE&&(fam===MCM||fam===ANTI||fam===CUBIC||fam===GENERAL)&&Number.isFinite(oLnZ)){ const lg=oLnZ/LN2; oF=1-Math.log(Math.max(1e-300,lg))/Math.log(fam===CUBIC?3:P.n); }
}

const softplus=t=>t>30?t:t<-30?Math.exp(t):Math.log1p(Math.exp(t));   // ln(1 + e^t)
// Principal square root with stable imaginary component, upper lip on the cut.
function relativeLift(x,y,branch=1){
  const u=x+1,r=Math.hypot(u,y);
  if(r===0)return [1,0];
  let a,b;
  if(u>=0){a=Math.sqrt(r/2+u/2);b=y/(2*a);}
  else {b=(y<0?-1:1)*Math.sqrt(r/2-u/2);a=y===0?0:y/(2*b);}
  return [1+branch*a,branch*b];
}
function relativeForward(x,y){return [(x-1)*(x-1)-y*y-1,2*(x-1)*y];}
scope.relativeLift=relativeLift;scope.relativeForward=relativeForward;
/* ---------- one pixel ---------- */
/* out: [0] T escape/excursion step (65535 none)  [1] F smooth escape fraction  [2] S = ln(1 + |D|)  [3] arg D
        [4] state  [5] period  [6,7] multiplier μ (cycle) or last point  [8] spherical S  [9] steps to a decision
        [10] destination (root index / escape route / attracted-orbit mask)  [11] log₁₀ pole distance  [12] FTLE
        [13] agreement code  [14..16] per-orbit S  [17..19] per-orbit state·1024 + period */
// Signed fixed-time spherical derivative on CP¹. Rescale [p:q] at every
// step so poles and infinity are ordinary points, not stopping conditions.
function rationalSpherical(x,y,P,n){
  let norm=Math.hypot(x,y,1),pr=x/norm,pi=y/norm,qr=1/norm,qi=0,log=0;
  const br=P.br,bi=P.bi,cr=P.lr,ci=P.li,det=Math.hypot(1-br*cr+bi*ci,br*ci+bi*cr);
  for(let j=0;j<n;j++){
    const a=pr*pr-pi*pi,b=2*pr*pi,d=qr*qr-qi*qi,e=2*qr*qi;
    const ur=a+cr*d-ci*e,ui=b+cr*e+ci*d,vr=br*a-bi*b+d,vi=br*b+bi*a+e;
    const s=Math.hypot(ur,ui,vr,vi);
    if(!(s>0)||!Number.isFinite(s))return NaN;
    const der=2*det*Math.hypot(pr,pi)*Math.hypot(qr,qi)/(s*s);
    log+=Math.log(Math.max(1e-300,der));
    pr=ur/s;pi=ui/s;qr=vr/s;qi=vi/s;
  }
  return log;
}
// Joukowsky [p:q] → [p²+c pq+q²:pq]. The sphere derivative is
// |p²−q²| / ||[P:Q]||² for a unit input lift. It stays regular at poles.
// Convert the final spherical derivative to the Euclidean metric only when
// the final coordinate is finite. No escape/cycle/cutoff stops this clock.
function joukowskiFixedResponse(x,y,P,n){
  const norm=Math.hypot(x,y,1), initialQ=1/norm;
  let pr=x/norm,pi=y/norm,qr=initialQ,qi=0,log=0;
  for(let j=0;j<n;j++){
    const k=P.n||1; let ar=pr,ai=pi,br=qr,bi=qi;
    for(let m=1;m<k;m++){const a=ar*pr-ai*pi,b=br*qr-bi*qi;ai=ar*pi+ai*pr;bi=br*qi+bi*qr;ar=a;br=b;}
    const a=ar*ar-ai*ai,b=2*ar*ai,d=br*br-bi*bi,e=2*br*bi;
    const vr=ar*br-ai*bi,vi=ar*bi+ai*br;
    const ur=a+d+P.lr*vr-P.li*vi,ui=b+e+P.lr*vi+P.li*vr;
    const s=Math.hypot(ur,ui,vr,vi);
    if(!(s>0)||!Number.isFinite(s))return NaN;
    const det=Math.hypot(a-d,b-e);
    log+=Math.log(det)-2*Math.log(s)+(k===1?0:Math.log(k)+(k-1)*(Math.log(Math.hypot(pr,pi))+Math.log(Math.hypot(qr,qi))));
    pr=ur/s;pi=ui/s;qr=vr/s;qi=vi/s;
  }
  if(P.joukResponse==='sphere')return log;
  const finalQ=Math.hypot(qr,qi);
  // A pole has no finite Euclidean output derivative. Mark it separately.
  if(finalQ===0)return Infinity;
  return log+2*(Math.log(initialQ)-Math.log(finalQ));
}
// Full complex state (z,w), with real memory a; no critical orbit for a != 0.
function henonStep(s,c,a,back=false){
 const [x,y,u,v]=s,[cr,ci]=c;
 if(back){if(a===0)throw RangeError('a=0 has no inverse');return [u,v,(u*u-v*v+cr-x)/a,(2*u*v+ci-y)/a];}
 return [x*x-y*y+cr-a*u,2*x*y+ci-a*v,x,y];
}
function henonGreen(s,c,a,back=false,steps=32){
 if(back&&a===0)return null;
 let [x,y,u,v]=s;const [cr,ci]=c,R=Math.max(1e10,4*(1+Math.hypot(cr,ci)+Math.abs(a)));
 for(let n=0;n<=steps;n++){
  const rz=Math.hypot(x,y),rw=Math.hypot(u,v),r=back?rw:rz;
  // Only accept escape in the corresponding forward/backward filtration.
  if(r>R&&r>=(back?rz:rw))return Math.max(0,(Math.log(r)+(back?-Math.log(Math.abs(a)):0))*2**(-n));
  if(n===steps)break;
  if(back){const q=(u*u-v*v+cr-x)/a,b=(2*u*v+ci-y)/a;x=u;y=v;u=q;v=b;}
  else{const q=x*x-y*y+cr-a*u,b=2*x*y+ci-a*v;u=x;v=y;x=q;y=b;}
  if(![x,y,u,v].every(Number.isFinite))return NaN;
 }
 return 0; // finite horizon unresolved, not a certificate of boundedness
}
// Deterministic fixed-window comparison, identical seeds and horizon at each a.
function henonSliceMetrics(c,a,w=[0,0],steps=48){
 let n=0,dust=0,positive=0,baseline=0,resolved=0;
 const grid=21;
 for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
  const s=[3.5*((x+.5)/grid-.5),3.5*((y+.5)/grid-.5),...w];
  const f=henonGreen(s,c,a,false,steps),b=henonGreen(s,c,0,false,steps);
  if(!Number.isFinite(f)||!Number.isFinite(b))continue;
  n++;dust+=Math.abs(f-b);positive+=Number(f>0);baseline+=Number(b>0);resolved+=Number((f>0)!==(b>0));
 }
 return {samples:n,meanAbsoluteDelta:n?dust/n:null,futureEscapeFraction:n?positive/n:null,baselineEscapeFraction:n?baseline/n:null,changedEscapeFraction:n?resolved/n:null,pairSeparation:.2*Math.abs(a)};
}
scope.henonSliceMetrics=henonSliceMetrics;
function henonSample(P,pr,pq,out){
 const c=[P.lr,P.li],z=P.space===0?[0,0,P.wr,P.wi]:P.henonFixedZ?[...P.henonFixedZ,pr,pq]:[pr,pq,P.wr,P.wi],a=P.memory,n=P.maxIt;
 const f=henonGreen(z,c,a,false,n),b=henonGreen(z,c,a,true,n),base=henonGreen(z,c,0,false,n);
 out[4]=Number.isFinite(f)?f>0?S_ESCAPE:S_BOUNDED:S_INVALID;out[8]=f;out[9]=b===null?NaN:b;
 out[10]=b===null?NaN:f*b;out[13]=f-base;out[6]=z[0];out[7]=z[1];return out;
}
scope.henonStep=henonStep;scope.henonGreen=henonGreen;
function sampleFamily(pr,pq,P,out){
  const maxIt=P.maxIt, fam=P.fam;
  for(let k=0;k<20;k++) out[k]=NaN;
  out[0]=65535; out[1]=0; out[5]=0; out[13]=NaN;
  if(P.space===0) setParam(P,pr,pq); else if(!P.ready) setParam(P,P.lr0,P.li0);
  if(fam===HENON)return henonSample(P,pr,pq,out);
  if(P.retN){ const w=pr; pr=P.rqx+P.rsx*w-P.rsy*pq; pq=P.rqy+P.rsx*pq+P.rsy*w; }
  if(P.portrait&&!P.degenerate)return criticalPortrait(P,out);
  if(P.degenerate){ out[2]=0; out[3]=0; out[4]=S_DEGENERATE; out[6]=pr; out[7]=pq; out[9]=0; out[10]=0; return out; }
  if(fam===UFP){
    // the budget refines with the iteration count (and so with zoom); the domain probe of z₀ is independent of the mode
    P.uwork=Math.max(64,4*maxIt); P.udepth=Math.min(400,Math.max(16,Math.round(maxIt/6)));
    ufpDomain(P,pr,pq,out);
    const keep=out.slice(13,20);
    runOrbit(P,pr,pq,1,0,false,maxIt);
    pack(out,pr,pq,false); out.set(keep,13);
    // scaled dynamics: g linearizes f(z) = g(λz) at x₀ (g∘f = −λg, Buff Lemma 1), so |fⁿ(z₀) − x₀| ≈ λⁿ|g(z₀)|/|g′(x₀)| and
    // τ = ln|g(z₀)| / ln(1/λ) is the smooth approach time up to a constant (Koenigs); stored in channel 2
    out[10]=P.ukoenigs&&P.uscaled&&out[4]===S_CYCLE&&out[5]===1&&out[13]===1&&Math.hypot(out[14],out[15])>10**out[19]*Math.max(1,Math.hypot(out[14],out[15]))?Math.log(Math.hypot(out[14],out[15]))/-Math.log(P.usigma):NaN;
    return out;
  }
  if(P.space===1){
    if(fam===EINV&&P.essentialPhase&&!P.retN){
      const lam=Math.hypot(P.elr,P.eli), e=inversionExponent(P,pr,pq);
      if(!lam){out[4]=S_DEGENERATE;return out;} // phase of f−c=0 is undefined
      if(!e){out[4]=!pr&&!pq?S_ESSENTIAL:S_UNRESOLVED;return out;}
      const a=e[1]+Math.atan2(P.eli,P.elr);
      out[13]=Math.atan2(Math.sin(a),Math.cos(a)); out[12]=e[0]+Math.log(lam);
      out[4]=S_BOUNDED; return out; // direct function sample, not an orbit classification
    }
    if(fam===COMPOSITION&&P.relativeBranch) [pr,pq]=relativeLift(pr,pq,P.relativeBranch);
    if(fam===COMPOSITION&&P.dominance){
      let x=pr,y=pq; const n=maxIt-1;
      for(let j=0;j<n;j++){
        if(!Number.isFinite(x*x+y*y)||Math.hypot(x,y)>1e6||evalF(P,x,y,false)!==0){out[4]=7;return out;}
        x=FX;y=FY;
      }
      const A=Math.hypot(P.lr0,P.li0),B=Math.hypot(1-P.lr0,P.li0);
      if(Number.isFinite(x*x+y*y)&&Math.hypot(x,y)<=1e6)out[13]=Math.log(A)-Math.log(B)+x*x-y*y-2*x;
      out[4]=7;return out;
    }
    if(fam===MOON)P.phase=P.magnitude=P.tile=NaN;
    if(P.disk){
      if(pr*pr+pq*pq>=1){out[4]=S_EXCLUDED;return out;}
      [pr,pq]=moonLift(pr,pq);
    }
    runOrbit(P,pr,pq,1,0,false,maxIt,fam===UNIVERSAL);
    pack(out,pr,pq,false);
    if(fam===MOON){out[10]=pq>0?P.phase:NaN;out[11]=pq>0?P.magnitude:NaN;out[13]=pq>0?P.tile:NaN;}
    if(fam===RATIONAL)out[13]=rationalSpherical(pr,pq,P,maxIt*(P.retN||1));
    if(fam===JOUK&&P.joukResponse&&!P.retN)out[13]=joukowskiFixedResponse(pr,pq,P,maxIt);
    if(fam===UNIVERSAL&&(oState===S_EXCURSION||P.hFixed&&oState===S_ESCAPE||P.imported&&oN!==maxIt)){out[2]=out[3]=out[8]=out[12]=out[6]=out[7]=NaN;}
    if(fam===UNIVERSAL&&oN===maxIt&&oState!==S_EXCURSION&&oState!==S_ESCAPE){out[13]=oL;}
    if(fam===ANTI||fam===IKEDA){packAnti(out);out[17]=oAxis;out[18]=oAniso;}
    return out;
  }
  if(fam===ELLIPTIC){
    const E=P.e; let best=-1, bestS=-Infinity, mask=0, minPer=0, anyPole=false, cx=[0,0,0], cy=[0,0,0], per=[0,0,0], st=[0,0,0];
    let sph=-Infinity, conv=0, pole=Infinity, ftle=-Infinity, worst=0, T=65535, mr=0, mi=0;
    for(let j=0;j<3;j++){
      runOrbit(P,E[2*j]+P.cr,E[2*j+1]+P.ci,1,0,true,maxIt);
      const S=oL>30?oL:softplus(oL); out[14+j]=S; out[17+j]=oState*1024+Math.min(1023,oPer);
      st[j]=oState; per[j]=oPer; cx[j]=oX; cy[j]=oY;
      if(S>bestS){ bestS=S; best=j; out[3]=oArg; }
      const ls=LN2+oL-softplus(2*oLnZ); if(ls>sph) sph=ls;
      if(oConv>conv) conv=oConv; if(oPole<pole) pole=oPole; if(oN>0&&oL/oN>ftle) ftle=oL/oN;
      if(oState===S_CYCLE){ mask|=1<<j; if(!minPer||oPer<minPer){ minPer=oPer; mr=oMr; mi=oMi; } }
      if(oState===S_POLE) anyPole=true;
      if(oState>worst&&oState!==S_CYCLE) worst=oState;
      if(oT!==65535&&oT<T) T=oT;
    }
    out[0]=T; out[2]=bestS; out[8]=softplus(sph); out[9]=conv; out[11]=pole<Infinity?Math.log10(pole):NaN; out[12]=ftle; out[10]=mask;
    if(mask){ out[4]=S_CYCLE; out[5]=minPer; out[6]=mr; out[7]=mi; } else { out[4]=anyPole?S_POLE:worst||S_BOUNDED; out[6]=cx[0]; out[7]=cy[0]; }
    // agreement: 0 one shared cycle · 1 two cycles · 2 three cycles · 3 mixed fates · 4 none attracted, same state · 5 none attracted, different states
    if(mask===7){
      const ids=[0,1,2];
      for(let j=1;j<3;j++) for(let i=0;i<j;i++) if(ids[i]===i&&sameCycle(P,cx[i],cy[i],per[i],cx[j],cy[j])){ ids[j]=ids[i]; break; }
      out[13]=new Set(ids).size-1;
    } else if(mask) out[13]=3; else out[13]=st[0]===st[1]&&st[1]===st[2]?4:5;
    return out;
  }
  runOrbit(P,P.sx,P.sy,P.sdx,P.sdy,true,maxIt);
  pack(out,P.sx,P.sy,true);
  if(fam===ANTI){
    packAnti(out); out[17]=oAxis; out[18]=oAniso;
    // Fixed common time, independent of cycle detection. Escaped samples are masked.
    const odd=2*Math.floor((maxIt-1)/2)+1;
    if(odd>=1){
      runOrbit(P,P.sx,P.sy,P.sdx,P.sdy,true,odd-1,true);
      if(oN===odd-1&&oState===S_BOUNDED){
        const even=softplus(oL);
        runOrbit(P,P.sx,P.sy,P.sdx,P.sdy,true,odd,true);
        if(oN===odd&&oState===S_BOUNDED) out[19]=even-softplus(oL);
      }
    }
  }
  if(fam===IKEDA){packAnti(out);out[17]=oAxis;out[18]=oAniso;}
  if(fam===MCM) out[10]=oRoute?routeCode(P):0;
  if(P.compare&&fam===JOUK){
    const fate=()=>oState===S_ESCAPE?1:oState===S_CYCLE&&Math.hypot(oMr,oMi)<1-1e-7?2:oState===S_POLE?3:0;
    const plus=fate();
    // For n even, −1 belongs to the PLUS class. The second seed is exp(iπ/n).
    const k=P.n||1;
    runOrbit(P,k===1?-1:k===2?0:Math.cos(PI/k),k===1?0:k===2?1:Math.sin(PI/k),0,0,true,maxIt);
    const minus=fate();
    out[13]=4*plus+minus; // separate critical fates: unresolved, infinity, finite cycle, pole
  }
  if(P.compare&&fam===MCM&&P.cSlice){
    // Translation breaks rotational equivalence. Compare all free critical
    // orbits by numerical state, period and escape time; no connectivity claim.
    const a=[out[4],out[5],out[0]];
    out[13]=0;
    if(P.lr||P.li)for(let j=1;j<P.n+P.m;j++){
      const t=TAU*j/(P.n+P.m),co=Math.cos(t),si=Math.sin(t);
      runOrbit(P,co*P.sx-si*P.sy,si*P.sx+co*P.sy,0,0,true,maxIt);
      if(a[0]!==oState||a[1]!==oPer||a[2]!==oT){out[13]=1;break;}
    }
  }else if(P.compare&&fam===MCM){
    const a=[out[4],out[5],out[0]];
    runOrbit(P,P.s2x,P.s2y,P.s2dx,P.s2dy,true,maxIt);
    out[13]=a[0]===oState&&a[1]===oPer&&a[2]===oT?0:1;
  }
  return out;
}
// McMullen escape route of the critical orbit, read from the certified regions (see the registry for the interpretation):
// 1 critical value beyond R · 2 critical value in the trap disk · 3 later entry into the trap disk · 4 later crossing of R without the trap disk
function routeCode(P){
  if(oRoute===2) return oT<=1?1:oT===2?2:3;   // the orbit starts at the critical point: step 1 is the critical value
  return oT<=1?1:4;
}
function sameCycle(P,ax,ay,per,bx,by){
  let x=ax, y=ay; const tol=1e-6*(1+Math.hypot(bx,by));
  for(let k=0;k<Math.max(1,per);k++){ if(Math.hypot(x-bx,y-by)<=tol) return true; if(evalF(P,x,y,false)) return false; x=FX; y=FY; }
  return Math.hypot(x-bx,y-by)<=tol;
}
function packAnti(out){ out[14]=softplus(oColX); out[15]=softplus(oColY); out[16]=softplus(oMinor); }
function pack(out,z0x,z0y,param){
  const S=oL>30?oL:softplus(oL);
  out[0]=oT; out[1]=oF; out[2]=S; out[3]=oArg; out[4]=oState; out[5]=oPer;
  if(oState===S_CYCLE){ out[6]=oMr; out[7]=oMi; } else { out[6]=oX; out[7]=oY; }
  // spherical metric on the output (and on the input point in a dynamical plane): σ = |D|(1 + |z₀|²)/(1 + |zₙ|²), or 2|P|/(1 + |zₙ|²)
  const ls=param?LN2+oL-softplus(2*oLnZ):oL+Math.log1p(z0x*z0x+z0y*z0y)-softplus(2*oLnZ);
  out[8]=softplus(ls); out[9]=oConv; out[10]=oState===S_ROOT?oDest:oRoute; out[11]=oPole<Infinity?Math.log10(oPole):NaN; out[12]=oN>0?oL/oN:NaN;
}
// the first steps of an orbit for overlays (no classification)
function orbitPoints(P,x,y,count){
  const pts=[x,y];
  if(P.fam===HENON){let z=[x,y,P.wr,P.wi];for(let k=0;k<count;k++){z=henonStep(z,[P.lr,P.li],P.memory);if(!z.every(Number.isFinite)||Math.hypot(z[0],z[1])>1e8)break;pts.push(z[0],z[1]);}return pts;}
  let error=0;
  for(let k=0;k<count;k++){ if(P.fam===UNIVERSAL&&Math.hypot(x,y)>P.guard)break; if(P.fam===MCM&&(x*x+y*y>P.R2*1e4)) break; if(evalF(P,x,y,false)) break; if(P.fam===UFP){ error=ufpOrbitError(P,error,x,y); if(!ufpOrbitReliable(P,error,FX,FY)) break; } x=FX; y=FY; if(!(Math.abs(x)<1e8&&Math.abs(y)<1e8)) break; pts.push(x,y); }
  return pts;
}
function familyEval(P,x,y){ if(!P.ready) setParam(P,P.lr0,P.li0); if(P.fam===HENON){const z=henonStep([x,y,P.wr,P.wi],[P.lr,P.li],P.memory);return {status:0,f:z.slice(0,2),d:[2*x,2*y],g:[1,0],state:z,complexJacobian:[[[2*x,2*y],[-P.memory,0]],[[1,0],[0,0]]],pole:Infinity};} const st=evalF(P,x,y,true); return {status:st,f:[FX,FY],d:[DX,DY],anti:P.fam===ANTI,g:[GX,GY],pole:PDIST}; }
function familyWeierstrass(P,x,y){ const st=weierstrass(P,x,y); return {status:st,p:[FX,FY],dp:[DX,DY],pole:PDIST}; }
scope.ufpEvaluate=(P,x,y)=>{ const ok=ufpTop(P,x,y); return ok?{ok,reason:0,generation:UGEN,work:UW,value:[UV0,UV1],derivative:[UD0,UD1],error:UE}:{ok,reason:UFAIL,generation:UGEN,work:UW,value:[NaN,NaN],derivative:[NaN,NaN],error:NaN}; };
scope.moonInfo=(x,y)=>{
  const info={};
  moonNewton({lr:0,li:0},x,y,info);
  return info;
};
scope.moonLift=moonLift; scope.sampleFamily=sampleFamily; scope.familySetParam=setParam; scope.familyEval=familyEval; scope.familyWeierstrass=familyWeierstrass; scope.familyOrbit=orbitPoints;
// Internal Laurent worker parameters, intentionally not registered as a viewer family yet.
// The parameter plane treats c as its coordinate; the seed has dc derivative zero.
scope.laurentParams=(a,b,c,n,m,space=1,maxIt=300)=>{
  if(![a,b,c].every(z=>z&&Number.isFinite(z.re)&&Number.isFinite(z.im)&&Number.isFinite(Math.hypot(z.re,z.im)))||
     ![n,m].every(k=>Number.isInteger(k)&&k>=1&&k<=8)||![0,1].includes(space)||
     !Number.isInteger(maxIt)||maxIt<1)throw Error('Invalid Laurent configuration');
  const P={fam:LAURENT,space,maxIt,nch:6,imCut:64,reCut:1e8,dcut:0,ar:a.re,ai:a.im,br:b.re,bi:b.im,n,m,lr0:c.re,li0:c.im,ready:false};
  setParam(P,c.re,c.im);return P;
};
scope.familyRunOrbit=(P,x,y,dr,di,param,maxIt)=>{ if(P.fam===HENON)throw Error('Use full-state Hénon orbit and Green sampler'); runOrbit(P,x,y,dr,di,param,maxIt); return {state:oState,T:oT,n:oN,period:oPer,conv:oConv,dest:oDest,route:oRoute,mu:[oMr,oMi],z:[oX,oY],L:oL,arg:oArg,pole:oPole,F:oF,lnZ:oLnZ}; };
}

/* ====================================================================================================
   Main-thread registry
   ==================================================================================================== */
const K={}; familyKernel(K);
const TAU=2*Math.PI;
const C=(re,im=0)=>({re,im});
const cAbs=z=>Math.hypot(z.re,z.im);
const CODES={logarithm:23,logsquared:24,competinglogs:25,breathingchirp:26,inversechirp:27,exponentialchirp:28,scalecollision:29,logsine:21,logchirp:22,laurent:20,expinversion:19,joukowski:18,general:17,sine:1,mcmullen:2,tangent:3,moonshine:15,feignewton:16,newton:4,elliptic:5,anti:6,cubic:7,composition:8,universality:9,rational:10,zeta:11,ikeda:12,henon:13,feigenbaumfp:14,feigenbaum4fp:14,feigenbaum6fp:14,feigenbaum12fp:14,gskfp:14};
const STATES=['','certified escape','attracting cycle (numerical)','converged to a root','pole reached (orbit ends at ∞)','large finite excursion (numerical cutoff, not proven escape)','overflow or invalid evaluation','iteration budget exhausted, bounded (unresolved)','iteration budget exhausted, large (unresolved)','degenerate parameter','strong expansion: |D| > e⁴⁰ before a decision (numerical cutoff, unresolved)','evaluation unresolved (continuation budget, range, precision or accumulated orbit uncertainty; not a singularity)','established outside the analytic domain','essential singularity at z = 0 (undefined)'];
const STATE_RGB=[[0,0,0],[90,130,235],[70,140,255],[255,214,120],[255,70,170],[210,120,60],[150,30,95],[120,120,128],[150,90,170],[60,60,60],[95,80,70],[112,48,150],[245,245,245],[245,90,200]];
const ROUTES=['','critical value beyond the certified radius R','critical value in the certified trap disk','critical orbit enters the trap disk later','critical orbit crosses R later, trap disk not seen'];

/* ---------- lattices ---------- */
const LATTICES={square:{title:'Square',tau:C(0,1)},triangular:{title:'Triangular',tau:C(0.5,Math.sqrt(3)/2)},custom:{title:'Custom'}};
const cmul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re), cdiv=(a,b)=>{const d=b.re*b.re+b.im*b.im;return C((a.re*b.re+a.im*b.im)/d,(a.im*b.re-a.re*b.im)/d);};
const cexpi=(t,s=1)=>C(s*Math.cos(t),s*Math.sin(t));
// Validate a lattice configuration; returns {tau, omega} for Λ = ω(Z + τZ) with τ in the standard fundamental domain, or an error.
function latticeOf(p){
  const kind=LATTICES[p.lattice]?p.lattice:'square';
  const tau0=kind==='custom'?C(+p.tau?.re,+p.tau?.im):LATTICES[kind].tau, s=+p.scale, phi=(+p.angle||0)*Math.PI/180;
  if(!Number.isFinite(tau0.re)||!Number.isFinite(tau0.im)) return {error:'τ must be a finite complex number'};
  if(!(tau0.im>1e-3*Math.max(1,cAbs(tau0)))) return {error:'Degenerate lattice: τ must lie well inside the upper half-plane (Im τ > 0.001·|τ|)'};
  if(!(cAbs(tau0)<1e3)) return {error:'Ill-conditioned lattice: |τ| must stay below 1000'};
  if(!(s>=1e-3&&s<=1e3)) return {error:'Lattice scale must lie between 0.001 and 1000'};
  let tau=tau0, omega=cexpi(phi,s);
  // SL₂(Z) reduction; Z + τZ = (cτ + d)(Z + τ'Z), so ω absorbs the factor
  for(let k=0;k<64;k++){
    const t=Math.round(tau.re); tau=C(tau.re-t,tau.im);
    if(cAbs(tau)<1-1e-15){ omega=cmul(omega,tau); tau=cdiv(C(-1),tau); } else break;
  }
  return {tau,omega,input:tau0,kind};
}
// Theta constants and series coefficients; ℘ needs nothing else.
function ellipticParams(p){
  const L=latticeOf(p); if(L.error) return L;
  const {tau,omega}=L, qp=k=>cexpi(Math.PI*tau.re*k,Math.exp(-Math.PI*tau.im*k));   // q^k = e^{iπτk} for real k
  const c1=new Float64Array(14), c4=new Float64Array(14);
  let th2=C(0), th3=C(1);
  for(let n=0;n<7;n++){ const a=qp((n+.5)**2); c1[2*n]=2*(n&1?-1:1)*a.re; c1[2*n+1]=2*(n&1?-1:1)*a.im; th2=C(th2.re+2*a.re,th2.im+2*a.im); }
  for(let n=1;n<7;n++){ const a=qp(n*n); c4[2*n]=2*(n&1?-1:1)*a.re; c4[2*n+1]=2*(n&1?-1:1)*a.im; th3=C(th3.re+2*a.re,th3.im+2*a.im); }
  const pi2=Math.PI*Math.PI, t22=cmul(th2,th2), t32=cmul(th3,th3), K2=C(pi2*cmul(t22,t32).re,pi2*cmul(t22,t32).im);
  const sum4=C(cmul(t22,t22).re+cmul(t32,t32).re,cmul(t22,t22).im+cmul(t32,t32).im), Cc=C(pi2/3*sum4.re,pi2/3*sum4.im);
  const iw=cdiv(C(1),omega), iw2=cmul(iw,iw), iw3=cmul(iw2,iw);
  // terms needed: the n-th θ₁/θ₄ term is at most e^{−π Im τ (n² − n)} relative to the leading one on the reduced cell
  let nt=2; while(Math.exp(-Math.PI*tau.im*(nt*nt-nt))>1e-18&&nt<7) nt++;
  const P={fam:5,nt,tr:tau.re,ti:tau.im,iwr:iw.re,iwi:iw.im,iw2r:iw2.re,iw2i:iw2.im,iw3r:iw3.re,iw3i:iw3.im,wabs:cAbs(omega),c1,c4,k2r:K2.re,k2i:K2.im,cCr:Cc.re,cCi:Cc.im,cr:0,ci:0};
  // half-periods of the reduced basis ω₁ = ω, ω₂ = ωτ and the values e_j = ℘(half-period)
  const w2=cmul(omega,tau), halves=[C(omega.re/2,omega.im/2),C(w2.re/2,w2.im/2),C((omega.re+w2.re)/2,(omega.im+w2.im)/2)];
  const e=new Float64Array(6);
  halves.forEach((h,j)=>{ const q=K.familyWeierstrass(P,h.re,h.im); e[2*j]=q.p[0]; e[2*j+1]=q.p[1]; });
  P.e=e;
  return {P,tau,omega,halves,e:[0,1,2].map(j=>C(e[2*j],e[2*j+1])),lattice:L};
}
function weierstrass(p,z){ const E=ellipticParams(p); if(E.error) throw Error(E.error); const q=K.familyWeierstrass(E.P,z.re,z.im); return {p:C(q.p[0],q.p[1]),dp:C(q.dp[0],q.dp[1]),status:q.status}; }

/* ---------- families, spaces and layers (code-side registration) ---------- */
const DCUT=40;   // ln|D| cutoff (|D| > e⁴⁰ ≈ 2·10¹⁷: rounding of z₀ is amplified past O(1)) for families without a certified escape test
const SPH='fsph', COMMON_SENS=['waves','ridges','fradius','fregions','fcalibrated','fftle'];
const polyLayers=['escape','binary','fcycle','waves','ridges','fradius','fregions','fcalibrated',SPH,'fperiod','fspeed','fstate','fftle'];
const antiLayers=[...polyLayers,'freal','fimag','fminor'];
// Snapshot of the supported shared registry; tested against classes.json.
const UNIVERSAL_MODELS=[{"id":"quadratic-doubling","name":"Quadratic period doubling","d":2,"a":[1,0,-1.5276330719415283,0,0.10481007944230959,0,0.026734399388028098,0,-0.0035890658989487997,0,0.00014239822106209762,0],"n":64,"guard":1.2},{"id":"quadratic-tripling-upper","name":"Complex period tripling · upper (GSK)","d":2,"a":[1,0,0.0547724617,0.749228631,-0.024537583,0.0524123604,-0.00256588791,0.00112735564,-0.0000815880438,-0.000151206879,0.0000022836677,-0.0000287991655],"n":81,"guard":2},{"id":"quadratic-tripling-lower","name":"Complex period tripling · lower (exact conjugate)","d":2,"a":[1,0,0.0547724617,-0.749228631,-0.024537583,-0.0524123604,-0.00256588791,-0.00112735564,-0.0000815880438,0.000151206879,0.0000022836677,0.0000287991655],"n":81,"guard":2},{"id":"quartic-doubling","name":"Quartic period doubling","d":4,"a":[1,0,-1.8339788883350117,0,0.009191643907823396,0,0.3320398054397978,0,-0.10629589818732678,0,0.007437192110243837,0],"n":64,"guard":1.2},{"id":"sextic-doubling","name":"Sextic period doubling","d":6,"a":[1,0,-1.906630963603157,0,-0.3632435535829063,0,0.8716316373754234,0,-0.297195591723342,0,0.014142595255961565,0],"n":64,"guard":1.2}];
/* Universal fixed points: each model carries its own normalization, constants, local representation, construction,
   modes, layers, precision information and references. The evaluator in the kernel is generic in (d, m, α) but a model is
   registered only with a construction established for it; the quadratic Feigenbaum domain construction is Buff's and is not
   assumed for other classes. Coefficients: snapshot of shared/universality/fixed-points.json (tested for equality). */
const UFP_MODELS=[{id:'feigenbaum-doubling-2',family:'feigenbaumfp',title:'Feigenbaum — Period Doubling — Critical Degree 2',
  universality:'Period doubling',criticalDegree:2,repetition:2,visualizerClass:'quadratic-doubling',evaluation:'continuation',
  normalization:'g(0) = 1, g even (g = G(z²)), g(z) = α g(g(z/α)); equivalently g(g(λz)) = −λ g(z), λ = 1/|α| = −g(1)',
  alpha:-2.5029078750958926,lambda:0.3995352805231345,alphaText:'−2.502907875095892822…',lambdaText:'0.399535280523134489…',
  series:{variable:'u = z²',coefficients:[1,-1.5276329970363014,0.10481519478730374,0.026705670525193355,-0.0035274096609087093,0.00008160096654753174,0.000025285084233963537,-0.000002556317166278494,-9.651271550891203e-8,2.8193463974504092e-8,-2.773051160799012e-10,-3.0284270221305663e-10,2.6705892807480755e-11,9.962291641028482e-13,-3.624202982904156e-13,2.1796577448270705e-14,1.5292328994809633e-15,-3.184728789952788e-16,1.134672106212042e-17,1.8816760568232668e-18,-2.275612564607026e-19,-9.82244765569283e-22,2.064129758497692e-21,-1.249320080686484e-22,-1.0770610377047474e-23,1.8727456323338913e-24,-2.5776334884038022e-26,-1.554233189736463e-26,1.2806626551535968e-27,5.57502057968908e-29,-1.523753513286714e-29,4.895530186344178e-31,1.0622452565178962e-31,-1.1299306720516882e-32,-2.445999906432994e-34,1.2036337963740244e-34,-5.6301313116674985e-36,-7.523727281858807e-37,1.034718874659242e-37,5.659145050921973e-41,-9.808539271771293e-40,6.767031359269816e-41,4.45165366781215e-42,-9.219717279681503e-43,1.3637631488738939e-44,1.0250829085134575e-44,-1.384897837784479e-45,8.496245387820227e-47,-2.219945708056414e-48],localRadius:2,radiusEstimate:3.0665,tail:4.52e-18,
    method:'collocation of the functional equation at 48 Chebyshev nodes, Newton, 110-digit arithmetic (shared/universality/tools/feigenbaum-fixed-point.py)'},
  construction:{id:'buff-doubling',text:'Buff (1999), Lemma 5: g = (−1/λ)ⁿ g∘f_λⁿ with f_λ(z) = g(λz); Lemma 2: the maximal domain Ŵ is the basin of the attracting fixed point x₀ of f_λ; Theorem 2: Ŵ is dense in ℂ',
    exclusion:'none: Ŵ is dense, so no open set lies outside it and no point is classified outside'},
  modes:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(λzₙ)']],
  budgets:{generation:400,depth:48,range:1e4,tolerance:1e-6,rounding:8e-16},
  precision:'binary64; local Taylor representation on |z| ≤ 2 (estimated truncation error 4.5·10⁻¹⁸, radius of convergence ≈ 3.07 estimated); first-order error estimate propagated through every continuation step; no interval arithmetic, so every result is numerically supported, not certified',
  references:[{title:'Xavier Buff, Geometry of the Feigenbaum map, Conform. Geom. Dyn. 3 (1999)',url:'https://arxiv.org/abs/math/9711216'}]},
/* Stage 1 models: the evaluation strategy is 'unrestricted' (the finite polynomial everywhere). No local radius, analytic
   continuation, domain decision or approximation-error rejection is attached yet; the registry keeps room for them (Stage 2:
   reliable regions, continuation strategy, domain witnesses, error estimates, truncation comparison). */
{id:'feigenbaum-doubling-4',family:'feigenbaum4fp',title:'Feigenbaum — Period Doubling — Critical Degree 4',
  universality:'Period doubling',criticalDegree:4,repetition:2,evaluation:'unrestricted',label:'Finite polynomial approximation · unrestricted evaluation',
  normalization:'g(0) = 1, g(z) = G(z⁴), g(z) = α g(g(z/α)); equivalently g(g(λz)) = −λ g(z), λ = 1/|α| = −g(1)',
  alpha:-1.6903029714052449,lambda:0.5916099166344382,sigma:{re:-0.5916099166344382,im:0},alphaText:'−1.690302971405244853…',lambdaText:'0.591609916634438…',
  series:{variable:'u = z⁴',truncation:'n ≤ 128 (32 terms, as in Mathar’s table)',coefficients:[1,-1.8341079070094106,0.012962226191371749,0.3119017366428454,-0.062014623283849414,-0.037539476018044804,0.017648214169904572,0.0019350299025086152,-0.0028113941151241364,0.0000951922715037037,0.00043549131082234603,-0.00007517314650039796,-0.00006736728882241037,0.000026934472465945727,0.0000062867722952172475,-0.000005950245464829596,2.101623794439991e-7,9.189230440398699e-7,-2.1302788365308074e-7,-1.052938523901314e-7,5.2646194690469994e-8,7.613578269311387e-9,-9.844458690011952e-9,4.708067242052438e-10,1.5434566265639166e-9,-3.568479477058682e-10,-1.8996907837369328e-10,9.35710806643563e-11,1.3961433718054243e-11,-1.7731035585441763e-11,8.794373016711539e-13,2.7238416268476472e-12,-6.104779864992998e-13],
    method:'independent solution of the functional equation (72 Chebyshev nodes, Newton, 110 digits) agreeing with every entry of Mathar (2010) Sec. 3.3 that was checked; shared/universality/tools/ufp-published-models.py'},
  modes:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(z/α)']],
  budgets:{rounding:8e-16},
  precision:'binary64 evaluation of the degree-128 polynomial by Horner in u = z⁴; functional-equation residual ≈ 3·10⁻¹³ for |z| ≤ 0.25, 2·10⁻⁹ at |z| = 0.75, 3·10⁻² at |z| = 1 (the coefficients decay like 0.8ⁿ, so the series radius is about 1.25); beyond that the picture belongs to the polynomial, not to g',
  references:[{title:'R. J. Mathar, Chebyshev series representation of Feigenbaum’s period-doubling function (2010), Sec. 3.3',url:'https://arxiv.org/abs/1008.4608'},{title:'K. Briggs, A precise calculation of the Feigenbaum constants, Math. Comp. 57 (1991) 435–439',url:'https://doi.org/10.1090/S0025-5718-1991-1079009-6'}]},
{
  "id": "feigenbaum-doubling-6",
  "family": "feigenbaum6fp",
  "title": "Feigenbaum — Period Doubling — Critical Degree 6",
  "universality": "Period doubling",
  "criticalDegree": 6,
  "repetition": 2,
  "evaluation": "unrestricted",
  "label": "Finite polynomial approximation · unrestricted evaluation",
  "normalization": "g(0) = 1, g(z) = G(z⁶), g(z) = α g(g(z/α))",
  "alpha": -1.467742450319901,
  "lambdaText": "0.6813184423344",
  "alphaText": "-1.4677424503199",
  "sigma": {
    "re": -0.6813184423343792,
    "im": 0
  },
  "series": {
    "variable": "u = z⁶",
    "coefficients": [1, -1.9077369626341731, -0.3328834745034284, 0.7127013698436617, 0.03518312285829712, -0.2725071040043113, 0.025924899594892938, 0.09353456526911696, -0.015200629737959829, -0.03619969434490312, 0.008422186000510656, 0.015236960440540449, -0.005681361955077951, -0.005669142437473278, 0.0032014816346082023, 0.0018195212910923756, -0.0014890828068026257, -0.0005714184010850671, 0.000705855879561205, 2.564560351341894e-05, 1.122394002256713e-05, -0.0005865439253748679, 0.0009968072876095746, -0.0011933640180224266, 0.0013411114009110963, -0.0013596688148233812, 0.0011287349208791307, -0.0007333818458716694, 0.0003670999231026314, -0.00013976631114235612, 3.9564542895455516e-05, -7.97875546139838e-06, 1.057672186302229e-06, -7.793319403982942e-08, 1.9913236598915805e-09],
    "truncation": "34 powers through z^204",
    "method": "Newton collocation at 34 Chebyshev nodes with 80 decimal digits, continued from degree 4 (shared/universality/tools/higher-doubling.py)"
  },
  "modes": [
    [
      "native",
      "Native · zₙ₊₁ = g(zₙ)"
    ],
    [
      "scaled",
      "Scaled · zₙ₊₁ = g(z/α)"
    ]
  ],
  "budgets": {
    "rounding": 8e-16
  },
  "precision": "Binary64 evaluation of a degree-204 polynomial fitted on 0 ≤ u ≤ 1. Tiny departures from 1 may round away. Complex extrapolation can grow rapidly and has no certified error bound.",
  "references": [],
  "lambda": 0.6813184423343792
},
{
  "id": "feigenbaum-doubling-12",
  "family": "feigenbaum12fp",
  "title": "Feigenbaum — Period Doubling — Critical Degree 12",
  "universality": "Period doubling",
  "criticalDegree": 12,
  "repetition": 2,
  "evaluation": "unrestricted",
  "label": "Finite polynomial approximation · unrestricted evaluation",
  "normalization": "g(0) = 1, g(z) = G(z¹²), g(z) = α g(g(z/α))",
  "alpha": -1.2465277517207494,
  "lambdaText": "0.8022284290258",
  "alphaText": "-1.2465277517207",
  "sigma": {
    "re": -0.8022284290258006,
    "im": 0
  },
  "series": {
    "variable": "u = z¹²",
    "coefficients": [1, -1.791161623112222, -1.4631685372638317, 0.985655952074586, 1.7638475114402474, -0.352844893774686, -1.9176233924596215, -0.5402346869941891, 2.0135145172248263, 1.5217001485325616, -1.867582829019265, -2.425080457634305, 1.1046403041199246, 4.004897605597203, -4.38131143875379, 18.26777251350839, -96.51245183295414, 350.59184259076375, -1082.0557265580742, 2913.8178103913656, -6724.454904245882, 13247.862050790265, -22286.239953780998, 31890.274993013503, -38539.306495668054, 39018.63363108082, -32822.893556384304, 22730.551568676117, -12807.787402141501, 5776.738497783641, -2036.3100784777314, 540.7080989714325, -101.76526566040866, 12.106977552120725, -0.6848852226311044],
    "truncation": "34 powers through z^408",
    "method": "Newton collocation at 34 Chebyshev nodes with 80 decimal digits, continued from degree 4 (shared/universality/tools/higher-doubling.py)"
  },
  "modes": [
    [
      "native",
      "Native · zₙ₊₁ = g(zₙ)"
    ],
    [
      "scaled",
      "Scaled · zₙ₊₁ = g(z/α)"
    ]
  ],
  "budgets": {
    "rounding": 8e-16
  },
  "precision": "Binary64 evaluation of a degree-408 polynomial fitted on 0 ≤ u ≤ 1. Tiny departures from 1 may round away. Complex extrapolation can grow rapidly and has no certified error bound.",
  "references": [],
  "lambda": 0.8022284290258006
},
{id:'gsk-tripling-2',family:'gskfp',title:'GSK — Complex Period Tripling — Critical Degree 2',
  universality:'Complex period tripling (Golberg–Sinai–Khanin)',criticalDegree:2,repetition:3,evaluation:'unrestricted',label:'Finite polynomial approximation · unrestricted evaluation',
  normalization:'g(0) = 1, g(z) = G(z²), g(z) = α g(g(g(z/α))), α = 1/g(g(1)); complex coefficients (the conjugate pair describes the conjugate accumulation point)',
  alpha:-2.09691989,alphaIm:2.35827964,sigma:{re:-0.21056465556916626,im:-0.2368093995867326},alphaText:'−2.09691989 + 2.35827964i',lambdaText:'1/α',
  series:{variable:'u = z²',truncation:'z¹⁴ (7 terms, as published)',coefficients:[[1,0],[0.054665304,-0.749020944],[-0.024397241,-0.052466461],[-0.002529112,-0.00119743],[-0.000088081,0.000137556],[7.29e-7,0.000018289],[5.41e-7,0.000001194],[7.4e-8,4.8e-8]],
    method:'published verbatim (Isaeva and Kuznetsov 2001, Table 1, 9 decimals); an independent solution agrees with every coefficient within one printed unit'},
  modes:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(z/α)']],
  budgets:{rounding:8e-16},
  precision:'binary64 evaluation of the published degree-14 polynomial by complex Horner in u = z²; functional-equation residual ≈ 2·10⁻⁶ for |z| ≤ 0.5 and 7·10⁻⁶ at |z| = 1 (set by the published 9-decimal coefficients and 8-decimal α); the picture belongs to the polynomial, not to g',
  references:[{title:'O. B. Isaeva, S. P. Kuznetsov, Scaling properties in dynamics of non-analytic complex maps near the accumulation point of the period-tripling cascade (2001), Table 1',url:'https://arxiv.org/abs/nlin/0110032'},{title:'A. I. Golberg, Ya. G. Sinai, K. M. Khanin, Universal properties for sequences of bifurcations of period three, Russian Math. Surveys 38:1 (1983) 187–188',url:'https://mathnet.ru/eng/rm2832'}]}];
// unrestricted models: no analytic-domain, continuation-generation or evaluation-error layers (Stage 2)
const UFP_UNRESTRICTED_LAYERS=['ufpoutcome','ufpzeros','ufpfmag','ufpfphase','ufpdmag','waves','ridges','fradius','fregions','fcalibrated','fsph','fstate','fbasin','fperiod','fspeed','fftle','fexcursion'];
const UFP_LAYERS=['ufpoutcome','ufpdomain','ufpgen','ufpzeros','ufpfmag','ufpfphase','ufpdmag','ufperror','waves','ridges','fradius','fregions','fcalibrated','fsph','fstate','fbasin','fperiod','fspeed','fftle','fexcursion'];
const isUfp=fam=>FAMILIES[fam]?.category==='universal-fixed-point';
const ufpModel=fam=>UFP_MODELS.find(m=>m.family===fam)||null;
const ufpUnrestricted=fam=>ufpModel(fam)?.evaluation==='unrestricted';
// magnitude growth cut of an unrestricted polynomial of degree D: min(10³, 10^(280/D)), so one more step from inside the cut stays in
// binary64 and a large jump is reported as magnitude growth rather than overflow (degree 128 → about 154; degree 14 → 10³)
const ufpMagnitudeCut=m=>Math.min(1e3,10**(280/(m.criticalDegree*(m.series.coefficients.length-1))));
const HENON_LAYERS=['fhenonplus','fhenonminus','fhenonboth','fhenonproduct','fhenondust'];
function logarithmicFamily(id,title,rule){
  const bare=id==='logarithm',squared=id==='logsquared';
  const seed=bare?'Fixed probe 1, starting after f(1) = c (not a critical orbit)':squared?'Orbit of the critical value c (critical point 1)':'Orbit of critical value c + 1 (one probe, not a connectivity test)';
  return {id,title,rule,album:'../mathematical-atlas/#space='+id,defaults:{c:C(0)},params:[{key:'c',label:'Parameter c',type:'complex'}],
    distinguished:seed+'. Principal analytic Log; nonpositive real axis excluded.',
    spaces:{
      parameter:{id:id+'param',title:'Parameter c-plane',catalogTitle:title+' parameter plane',description:'Pixel = c; '+seed+'. Numerical recurrence, no certified escape.',defaultLayer:bare||squared?'waves':'fcycle',layers:['fcycle',...COMMON_SENS,SPH,'fstate','fperiod','fspeed','fexcursion'],view:{cx:0,cy:0,w:5},markers:[]},
      dynamical:{id,title:'Dynamical plane',catalogTitle:title,description:'Pixel = z₀. Principal analytic Log on the slit plane; the cut and branch point 0 are excluded, not poles.',defaultLayer:'waves',layers:['fbasin',...COMMON_SENS,SPH,'fstate','fperiod','fspeed','fexcursion'],view:{cx:0,cy:0,w:4},markers:['branch-points','branch-cut',...(bare||squared?['branch-cut-preimage']:[]),...(bare?[]:['critical-points','critical-values']),'orbit']}}};
}
// The five maps use a fixed probe, not a claimed complete critical-orbit portrait.
const SCALE_STUDIES=['competinglogs','breathingchirp','inversechirp','exponentialchirp','scalecollision'];
function scaleStudyFamily(id,title,rule,slit){
  const layers=[...COMMON_SENS,SPH,'fstate','fperiod','fspeed','fexcursion'];
  return {id,title,rule,album:'../mathematical-atlas/#space='+id,defaults:{c:C(0)},params:[{key:'c',label:'Parameter c',type:'complex'}],
    distinguished:'Fixed probe z₀ = 1; not a connectivity test.',
    spaces:{
      parameter:{id:id+'param',title:'Parameter c-plane',catalogTitle:title+' parameter plane',description:'Pixel = c; fixed probe z₀ = 1. Numerical recurrence, no certified escape.',defaultLayer:'fcycle',layers:['fcycle',...layers],view:{cx:0,cy:0,w:5},markers:[]},
      dynamical:{id,title:'Dynamical plane',catalogTitle:title,description:'Pixel = z₀. '+(slit?'Principal analytic Log; nonpositive real axis excluded.':'Zero is an essential singularity, not a pole.'),defaultLayer:'waves',layers:['fbasin',...layers],view:{cx:0,cy:0,w:4},markers:[...(slit?['branch-points','branch-cut']:['essential']),'critical-points','critical-values','distinguished-start','orbit']}}};
}
const FAMILIES={
  logarithm:logarithmicFamily('logarithm','Logarithm','Log z + c'),
  logsquared:logarithmicFamily('logsquared','Squared logarithm','(Log z)² + c'),
  logsine:logarithmicFamily('logsine','Logarithmic sine','sin(Log z) + c'),
  logchirp:logarithmicFamily('logchirp','Logarithmic chirp map','sin((Log z)²) + c'),
  competinglogs:scaleStudyFamily('competinglogs','Competing scales','sin(Log z) + sin(√2 Log z) + c',true),
  breathingchirp:scaleStudyFamily('breathingchirp','Breathing chirp','sin(Log z · sin(Log z)) + c',true),
  inversechirp:scaleStudyFamily('inversechirp','Inverse chirp','sin(1/z) + c',false),
  exponentialchirp:scaleStudyFamily('exponentialchirp','Exponential chirp','sin(exp(1/z)) + c',false),
  scalecollision:scaleStudyFamily('scalecollision','Collision of scales','sin(Log z) · sin(1/z) + c',true),
  laurent:{id:'laurent',title:'Laurent rational maps',rule:'a zⁿ + b/zᵐ + c',album:'../mathematical-atlas/#space=laurent',
    defaults:{a:C(1),b:C(.03),n:2,m:1,c:C(-.75)},
    params:[{key:'a',label:'Coefficient a',type:'complex',family:true},{key:'b',label:'Coefficient b',type:'complex',family:true},{key:'n',label:'Power n',type:'int',min:1,max:8,family:true},{key:'m',label:'Pole order m',type:'int',min:1,max:8,family:true},{key:'c',label:'Parameter c',type:'complex'}],
    distinguished:'Principal critical point (mb/na)^(1/(n+m)) if a,b are nonzero; polynomial critical point 0 for b=0, n≥2; otherwise fixed probe 1. This is one distinguished-orbit portrait, not an all-critical connectivity test.',
    spaces:{
      parameter:{id:'laurentparam',title:'Parameter c-plane',catalogTitle:'Laurent parameter plane',description:'Pixel = c; a,b,n,m fixed. Principal critical orbit or labelled fixed probe; not a connectedness locus.',defaultLayer:'fcycle',layers:['fcycle',...COMMON_SENS,SPH,'fperiod','fspeed','fstate'],view:{cx:0,cy:0,w:4},markers:[]},
      dynamical:{id:'laurent',title:'Dynamical plane',catalogTitle:'Laurent rational maps',description:'Pixel = initial z; a,b,n,m,c fixed. Numerical attracting basins; radial escape only when certified.',defaultLayer:'fbasin',layers:['fbasin',...COMMON_SENS,SPH,'fperiod','fspeed','fstate','fpole'],view:{cx:0,cy:0,w:4},markers:['critical-points','critical-values','poles','roots','distinguished-start']}}},
  expinversion:{id:'expinversion',title:'Exponential Inversion',rule:'λ exp(1/zᵐ) + c',album:'../mathematical-atlas/#space=expinversion',defaults:{m:1,lambda:C(1),c:C(0)},params:[{key:'m',label:'Inverse power m',type:'int',min:1,max:8,family:true},{key:'lambda',label:'Coefficient λ',type:'complex',family:true},{key:'c',label:'Parameter c',type:'complex'}],distinguished:'finite asymptotic value c; no finite critical points for λ ≠ 0; zero is an essential singularity, not a pole',spaces:{parameter:{id:'expinvparam',title:'Parameter plane',catalogTitle:'Exponential Inversion parameter plane',description:'Pixel = c; λ and m fixed; orbit of the finite asymptotic value c. Numerical classification, not certified escape.',defaultLayer:'fcycle',layers:['fcycle',...COMMON_SENS,SPH,'fstate','fperiod','fspeed','fexcursion','fftle'],view:{cx:0,cy:0,w:5},markers:['exceptional']},dynamical:{id:'expinversion',title:'Dynamical plane',catalogTitle:'Exponential Inversion',description:'Pixel = z₀; λ, m and c fixed. Phase of f(z) − c reveals infinite oscillations near zero.',defaultLayer:'fessentialphase',layers:['fessentialphase',...COMMON_SENS,SPH,'fstate','fbasin','fperiod','fspeed','fexcursion','fftle'],view:{cx:0,cy:0,w:3},markers:['essential','asymptotic-values','orbit']}}},
  rational:{id:'rational',title:'Rational quadratic',rule:'(z² + c)/(1 + bz²)',album:'../mathematical-atlas/#space=rational',defaults:{c:C(-1),b:C(0.1)},params:[{key:'b',label:'Family parameter b',type:'complex',family:true},{key:'c',label:'Parameter c',type:'complex'}],distinguished:'critical orbit of 0 only; second critical point ∞ for b ≠ 0; bc = 1 is degree-degenerate',spaces:{parameter:{id:'rationalparam',title:'Parameter plane',catalogTitle:'Rational parameter plane',description:'pixel = c; b fixed; critical orbit of 0 only',defaultLayer:'fperiod',layers:[...COMMON_SENS,SPH,'fstate','fperiod','fpole'],view:{cx:-0.5,cy:0,w:4},markers:['exceptional']},dynamical:{id:'rational',title:'Dynamical plane',catalogTitle:'Rational Julia',description:'b and c fixed; pixel = z₀; poles stop the finite-coordinate computation',defaultLayer:SPH,layers:[...COMMON_SENS,SPH,'fratsph','fstate','fbasin','fperiod','fpole'],view:{cx:0,cy:0,w:4},markers:['critical-points','critical-values','poles','orbit']}}},
  joukowski:{id:'joukowski',title:'Joukowsky',rule:'zⁿ + 1/zⁿ + c',album:'../mathematical-atlas/#space=joukowski',defaults:{c:C(-1),n:1},params:[{key:'n',label:'Exponent n (degree 2n)',type:'int',min:1,max:5,family:true,atlas:{default:1}},{key:'c',label:'Parameter c',type:'complex'}],distinguished:'2n simple finite critical points, two critical values c ± 2. Infinity is parabolic for n = 1 and superattracting for n > 1.',spaces:{parameter:{id:'joukowskiparam',title:'Parameter plane',catalogTitle:'Joukowsky parameter plane',description:'Pixel = c; compare the two critical-value orbits. Other layers follow the critical point +1.',defaultLayer:'fjoukportrait',layers:['fjoukportrait',...COMMON_SENS,SPH,'fstate','fperiod'],view:{cx:0,cy:0,w:5},markers:['exceptional']},dynamical:{id:'joukowski',title:'Dynamical plane',catalogTitle:'Joukowsky Julia',description:'Pixel = z₀; infinity, finite cycles, poles and unresolved orbits.',defaultLayer:'fjoukbasin',layers:['fjoukbasin',...COMMON_SENS,SPH,'fjoukeucl','fjouksph','fstate','fbasin','fperiod','fpole'],view:{cx:0,cy:0,w:5},markers:['critical-points','critical-values','poles','fixed-points','orbit']}}},
  composition:{id:'composition',title:'Composition',rule:'a exp(z²) + (1 − a) exp(2z)',album:'../mathematical-atlas/#space=composition',defaults:{lambda:C(0.5)},params:[{key:'lambda',label:'Mixing parameter a',type:'complex'}],distinguished:'fixed probe z₀ = 0 (not a universal critical orbit)',spaces:{parameter:{id:'compositionparam',title:'Parameter plane',catalogTitle:'Composition Parameter Plane',description:'pixel = a; fixed probe orbit starting at 0',defaultLayer:'waves',layers:[...COMMON_SENS,SPH,'fstate','fperiod'],view:{cx:0.5,cy:0,w:3},markers:['exceptional']},dynamical:{id:'composition',title:'Dynamical plane',catalogTitle:'Composition Julia',description:'a exp(z²) + (1 − a) exp(2z), a fixed; pixel = z₀',defaultLayer:'waves',layers:['fdominance',...COMMON_SENS,SPH,'fstate','fbasin','fperiod'],view:{cx:0,cy:0,w:5},markers:['orbit']}}},
  sine:{id:'sine',title:'Sine',rule:'λ sin z',album:'../mathematical-atlas/#space=sine',defaults:{lambda:C(1.5,0.2)},
    params:[{key:'lambda',label:'Parameter λ',type:'complex'}],
    distinguished:'critical values ±λ (critical points π/2 + kπ); the map is odd, so the orbit of −λ is minus the orbit of +λ and one orbit decides both',
    spaces:{
      parameter:{id:'sineparam',title:'Parameter plane',catalogTitle:'Sine Parameter Plane',description:'pixel = λ: orbit of the critical value λ under λ sin z',defaultLayer:'fcycle',
        layers:['fcycle','waves','ridges','fradius','fregions','fcalibrated',SPH,'fperiod','fspeed','fstate','fexcursion','fftle'],view:{cx:0,cy:0,w:8},markers:['symmetry','exceptional']},
      dynamical:{id:'sine',title:'Dynamical plane',catalogTitle:'Sine',description:'λ sin z, λ fixed: pixel = z₀',defaultLayer:'waves',
        layers:['waves','ridges','fradius','fregions','fcalibrated','fbasin','fperiod','fspeed','fftle',SPH,'fstate','fexcursion'],view:{cx:0,cy:0,w:4*Math.PI},markers:['critical-points','critical-values','orbit']}}},
  mcmullen:{id:'mcmullen',parameterSlices:['c'],atlasExtra:[{key:'c',label:'Added constant c',type:'complex',optional:true,default:C(0)}],title:'McMullen',rule:'zⁿ + λ/zᵐ',album:'../mathematical-atlas/#space=mcmullen',defaults:{lambda:C(-0.01,0),n:3,m:3},
    params:[{key:'n',label:'Degree n',type:'int',min:2,max:8,family:true},{key:'m',label:'Pole order m',type:'int',min:1,max:8,family:true},{key:'lambda',label:'Parameter λ',type:'complex'}],
    distinguished:'free critical points z^(n+m) = mλ/n; f(ωz) = ωⁿ f(z) for ω^(n+m) = 1, so all free critical orbits are rotations of one another and one orbit decides all',
    spaces:{
      parameter:{id:'mcmparam',title:'Parameter plane',catalogTitle:'McMullen Parameter Plane',description:'pixel = λ: orbit of the free critical point of zⁿ + λ/zᵐ',defaultLayer:'fcycle',
        layers:['fcycle','escape','froute','waves','ridges','fradius','fregions','fcalibrated',SPH,'fperiod','fspeed','fstate','fdisagree','fftle'],view:{cx:0,cy:0,w:1.2},markers:['exceptional']},
      dynamical:{id:'mcmullen',title:'Dynamical plane',catalogTitle:'McMullen',description:'zⁿ + λ/zᵐ, λ fixed: pixel = z₀ on the Riemann sphere',defaultLayer:'escape',
        layers:['escape','binary','potential','sens','waves','ridges','fradius','fregions','fcalibrated',SPH,'fbasin','froute','fspeed','fftle','fpole','fstate'],view:{cx:0,cy:0,w:3.2},markers:['poles','critical-points','critical-values','escape-circle','orbit']}}},
  tangent:{id:'tangent',title:'Tangent',rule:'λ tan z',album:'../mathematical-atlas/#space=tangent',defaults:{lambda:C(0.4,1.2)},
    params:[{key:'lambda',label:'Parameter λ',type:'complex'}],
    distinguished:'asymptotic values ±iλ (no finite critical points for λ ≠ 0); the map is odd, so one asymptotic orbit decides both',
    spaces:{
      parameter:{id:'tanparam',title:'Parameter plane',catalogTitle:'Tangent Parameter Plane',description:'pixel = λ: orbit of the asymptotic value iλ under λ tan z',defaultLayer:'fcycle',
        layers:['fcycle','waves','ridges','fradius','fregions','fcalibrated',SPH,'fperiod','fspeed','fstate','fpole','fftle'],view:{cx:0,cy:0,w:6},markers:['symmetry','exceptional']},
      dynamical:{id:'tangent',title:'Dynamical plane',catalogTitle:'Tangent',description:'λ tan z, λ fixed: pixel = z₀',defaultLayer:'waves',
        layers:['waves','ridges','fradius','fregions','fcalibrated',SPH,'fbasin','fperiod','fspeed','fpole','fftle','fstate'],view:{cx:0,cy:0,w:2*Math.PI},markers:['poles','asymptotic-values','orbit']}}},
  newton:{id:'newton',title:'Newton',rule:'Newton for (z − 1)[(z + ½)² − λ²]',album:'../mathematical-atlas/#space=newton',defaults:{lambda:C(0,Math.sqrt(3)/2)},
    params:[{key:'lambda',label:'Parameter λ (roots 1, −½ ± λ)',type:'complex'}],
    distinguished:'free critical point 0 (the cubic is centred); the roots are superattracting fixed points',
    spaces:{
      parameter:{id:'newtonparam',pinLink:true,title:'Parameter plane',catalogTitle:'Newton Parameter Plane',description:'pixel = λ: where Newton’s method sends the free critical point 0',defaultLayer:'froot',
        layers:['froot','waves','ridges','fradius','fregions','fcalibrated',SPH,'fspeed','fperiod','fstate','fftle'],view:{cx:0,cy:0,w:4},markers:['exceptional']},
      dynamical:{id:'newton',pinLink:true,title:'Dynamical plane',catalogTitle:'Newton',description:'Newton’s method for a fixed cubic: pixel = z₀',defaultLayer:'froot',
        layers:['froot','waves','ridges','fradius','fregions','fcalibrated',SPH,'fspeed','fbasin','fftle','fpole','fstate'],view:{cx:0,cy:0,w:4},markers:['roots','poles','critical-points','orbit']}}},
  feignewton:{id:'feignewton',title:'Feigenbaum Newton · quadratic',rule:'z − λ g₂(z)/g₂′(z)',album:'../mathematical-atlas/#space=feignewton',defaults:{lambda:C(1,0)},
    params:[{key:'lambda',label:'Relaxation λ',type:'complex'}],
    distinguished:'Fixed probe 0.1 + 0.04i. λ = 1 gives ordinary Newton for the quadratic period-doubling fixed point.',
    spaces:{
      parameter:{id:'feignewtonparam',pinLink:true,title:'Parameter plane',catalogTitle:'Feigenbaum Newton relaxation',description:'Pixel = λ. Follow 0.1 + 0.04i. At λ = 0 the map is the identity.',defaultLayer:'fgroot',
        layers:['fgroot','fspeed','fperiod','fstate','waves','ridges','fradius','fregions','fcalibrated',SPH,'fftle'],view:{cx:1,cy:0,w:2.6},markers:['exceptional']},
      dynamical:{id:'feignewton',pinLink:true,title:'Dynamical plane',catalogTitle:'Feigenbaum Newton',description:'Pixel = starting z. Solve g₂(z) = 0 using analytic continuation.',defaultLayer:'fgroot',
        layers:['fgroot','fspeed','fperiod','fstate','waves','ridges','fradius','fregions','fcalibrated',SPH,'fftle'],view:{cx:0,cy:0,w:5},markers:['poles','orbit']}}},
  moonshine:{id:'moonshine',title:'Moonshine Newton',rule:'τ − (j(τ) − C)/j′(τ)',album:'../mathematical-atlas/#space=moonshine',
    defaults:{c:C(744,0),chart:'half',seed:'upper',start:C(.25,1.1)},
    params:[{key:'c',label:'Target C',type:'complex'},
      {key:'chart',label:'Lattice coordinates',type:'select',atlas:false,options:[['half','Upper half-plane'],['disk','Poincaré disk']]},
      {key:'seed',label:'Parameter plane start',type:'select',family:true,atlas:false,options:[['upper','Critical · ½ + 0.597031i'],['lower','Critical · ½ + 0.404046i'],['custom','Custom τ₀']]},
      {key:'start',label:'Custom τ₀',type:'complex',family:true,atlas:false,show:p=>p.seed==='custom'}],
    distinguished:'one selected zero of j″ with j′ ≠ 0, or a custom probe',
    spaces:{
      parameter:{id:'moonparam',pinLink:true,title:'Parameter plane',catalogTitle:'Moonshine Newton parameter plane',description:'Pixel = target C. Follow the selected start under Newton iteration.',defaultLayer:'fmoon',
        layers:['fmoon','fspeed','fperiod','fstate','waves','ridges','fradius','fregions','fcalibrated',SPH,'fftle'],view:{cx:744,cy:0,w:6200},maxWidth:1e18,markers:['exceptional']},
      dynamical:{id:'moonshine',pinLink:true,title:'Dynamical plane',catalogTitle:'Moonshine Newton',description:'Pixel = initial τ in the upper half-plane. Solve j(τ) = C.',defaultLayer:'fmoon',
        layers:['fmoon','fsky','ftiles','fspeed','fperiod','fstate','waves','ridges','fradius','fregions','fcalibrated',SPH,'fftle'],view:{cx:0,cy:.88,w:1.76},markers:['exceptional','critical-points','orbit']}}},
  elliptic:{id:'elliptic',title:'Elliptic',rule:'℘_Λ(z) + c',album:'../mathematical-atlas/#space=elliptic',defaults:{c:C(-0.7187964545050944,0),lattice:'square',tau:C(0,1),scale:2,angle:0},
    params:[{key:'lattice',label:'Lattice',type:'select',options:[['square','Square'],['triangular','Triangular'],['custom','Custom']],family:true},
      {key:'tau',label:'Period ratio τ',type:'complex',family:true,atlas:{when:['lattice','custom']},show:p=>p.lattice==='custom'},
      {key:'scale',label:'Lattice scale',type:'number',family:true,atlas:{positive:true}},{key:'angle',label:'Lattice orientation (°)',type:'number',family:true},
      {key:'c',label:'Parameter c',type:'complex'}],
    distinguished:'critical values e₁ + c, e₂ + c, e₃ + c at the three half-periods; in general not equivalent, so all three orbits are tracked',
    spaces:{
      parameter:{id:'ellparam',title:'Parameter plane',catalogTitle:'Elliptic Parameter Plane',description:'pixel = c: orbits of the three critical values e_j + c (lattice fixed)',defaultLayer:'fcycle',
        layers:['fcycle','fdisagree','waves','forbit1','forbit2','forbit3','ridges','fradius','fregions','fcalibrated',SPH,'fperiod','fspeed','fstate','fftle'],markers:['exceptional']},
      dynamical:{id:'elliptic',title:'Dynamical plane',catalogTitle:'Elliptic',description:'℘_Λ(z) + c, c and Λ fixed: pixel = z₀',defaultLayer:'waves',
        layers:['waves','ridges','fradius','fregions','fcalibrated',SPH,'fbasin','fperiod','fftle','fpole','fspeed','fstate'],markers:['cell','lattice','half-periods','orbit']}}},
  anti:{id:'anti',title:'Antiholomorphic',rule:'conj(z)ⁿ + c',album:'../mathematical-atlas/#space=anti',defaults:{c:C(-1),n:2},
    params:[{key:'n',label:'Degree n',type:'int',min:2,max:8,family:true},{key:'c',label:'Parameter c',type:'complex'}],
    distinguished:'critical point 0; real Jacobian tracks both independent perturbation directions',
    spaces:{
      parameter:{id:'antiparam',title:'Parameter plane',catalogTitle:'Multicorn / Tricorn',description:'pixel = c, orbit of 0',defaultLayer:'escape',layers:[...antiLayers,'fmajor','faxis','faniso','fparity'],view:{cx:0,cy:0,w:4.5},markers:['exceptional']},
      dynamical:{id:'anti',title:'Dynamical plane',catalogTitle:'Antiholomorphic Julia',description:'conj(z)ⁿ + c, c fixed',defaultLayer:'escape',layers:antiLayers,view:{cx:0,cy:0,w:4},markers:['critical-points','critical-values','orbit']}}},
  cubic:{id:'cubic',title:'Symmetric cubic',rule:'z³ + az',album:'../mathematical-atlas/#space=cubic',defaults:{lambda:C(-1.5)},
    params:[{key:'lambda',label:'Parameter a',type:'complex'}],
    distinguished:'critical points ±sqrt(-a/3); odd symmetry makes the two orbits opposites; track one critical value',
    spaces:{
      parameter:{id:'cubicparam',title:'Parameter plane',catalogTitle:'Symmetric cubic parameter plane',description:'pixel = a, orbit of a critical value',defaultLayer:'escape',layers:polyLayers,view:{cx:0,cy:0,w:6},markers:['exceptional']},
      dynamical:{id:'cubic',title:'Dynamical plane',catalogTitle:'Symmetric cubic Julia',description:'z³ + az, a fixed',defaultLayer:'escape',layers:polyLayers,view:{cx:0,cy:0,w:4},markers:['critical-points','critical-values','orbit']}}},
  general:{id:'general',coefficientSlice:{array:'coeff',index:'active',prefix:'a'},atlasCoordinates:[{key:'coeff',label:'Coefficients',type:'coefficients'}],title:'General Polynomial',rule:'Σ aₖ zᵏ',album:'../mathematical-atlas/#space=general',
    defaults:{lambda:C(-.1),active:3,coeff:[[0,0],[0,0],[1,0],[-.1,0]]},
    params:[{key:'lambda',label:'Active coefficient',type:'complex'}],
    distinguished:'Critical portrait samples all critical orbits numerically. Other parameter layers follow the fixed probe 0.',
    spaces:{
      parameter:{id:'generalparam',title:'Coefficient plane',catalogTitle:'General Polynomial coefficient plane',description:'Each pixel replaces the selected coefficient',defaultLayer:'fcriticalset',layers:['fcriticalset',...polyLayers],view:{cx:0,cy:0,w:.6},markers:['exceptional']},
      dynamical:{id:'general',title:'Julia plane',catalogTitle:'General Polynomial Julia',description:'Iterate the polynomial from each pixel',defaultLayer:'escape',layers:polyLayers,view:{cx:5,cy:0,w:15},markers:['roots','critical-points','critical-values','fixed-points','preimages','attractors','orbit']}}},
  zeta:{id:'zeta',title:'Riemann Zeta',rule:'z → ζ(z)',defaults:{},params:[],distinguished:'No parameter or distinguished orbit; each pixel is the initial point',spaces:{dynamical:{id:'zeta',title:'Julia',catalogTitle:'Riemann Zeta Julia',description:'Native ζ iteration; numerical domain Re z ≥ −8, |Im z| ≤ 128; excursions are not escape',defaultLayer:'ridges',layers:[...COMMON_SENS,SPH,'fstate','fbasin','fperiod','fpole','fspeed'],view:{cx:0.5,cy:15,w:12},markers:['poles','roots','zeta-lines','zeta-fixed','orbit']}}},
  universality:{id:'universality',title:'Universality',rule:'z → g(z) · finite universal model',album:'../mathematical-atlas/#space=universal',defaults:{model:UNIVERSAL_MODELS[0].id},params:[{key:'model',label:'Universal function',type:'select',options:UNIVERSAL_MODELS.map(m=>[m.id,m.name])}],distinguished:'critical point 0; finite polynomial approximation, not a certified universal function',spaces:{dynamical:{id:'universality',title:'Universal geometry',catalogTitle:'Universal geometry',description:'Iterate the universal polynomial approximation directly; no parameter plane',defaultLayer:'ugeometry',layers:['hbasin','htime','ugeometry','ufmag','ufphase','udmag','udphase',...COMMON_SENS,SPH,'fstate'],view:{cx:0,cy:0,w:2.4},markers:['orbit']}}}

  ,henon:{id:'henon',title:'Complex Hénon',rule:'(z,w) → (z² + c − aw, z)',album:'../mathematical-atlas/#space=henon',defaults:{c:C(-1),memory:0.12,w:C(0)},params:[{key:'memory',label:'Memory a (real)',type:'number',family:true,atlas:{label:'Memory a'}},{key:'w',label:'Initial previous state w',type:'complex',family:true},{key:'c',label:'Parameter c',type:'complex'}],distinguished:'fixed initial state z=0, w selected; not a critical orbit for a ≠ 0',spaces:{parameter:{id:'henonparam',title:'Parameter plane',description:'pixel = c; fixed initial state (0,w)',defaultLayer:'fhenonplus',layers:HENON_LAYERS,view:{cx:-.5,cy:0,w:4},markers:[]},dynamical:{id:'henon',title:'Dynamical slice',description:'pixel = initial z; initial previous state w fixed in ℂ²',defaultLayer:'fhenonplus',layers:HENON_LAYERS,view:{cx:0,cy:0,w:3.5},markers:['orbit']}}}
  ,ikeda:{id:'ikeda',category:'experiment',title:'Optical cavity · Ikeda',rule:'c + ρ z exp(i(θ − κ|z|²))',album:'../mathematical-atlas/#space=ikeda',defaults:{c:C(1),retention:.9,theta:.4,kappa:1},params:[{key:'retention',label:'Field retention ρ (0 < ρ < 1)',type:'number',family:true,atlas:{label:'Field retention ρ',min:0,max:1}},{key:'theta',label:'Detuning θ (radians)',type:'number',family:true,atlas:{label:'Detuning θ (rad)'}},{key:'kappa',label:'Nonlinearity κ',type:'number',family:true},{key:'c',label:'Input field c',type:'complex'}],distinguished:'fixed zero-field probe; not a critical orbit',spaces:{parameter:{id:'ikedaparam',title:'Parameter plane',catalogTitle:'Optical cavity parameter plane',description:'pixel = input field c; fixed zero-field seed',defaultLayer:'waves',layers:[...COMMON_SENS,SPH,'freal','fimag','fminor','faxis','faniso','fstate'],view:{cx:1,cy:0,w:4},markers:[]},dynamical:{id:'ikeda',title:'Dynamical plane',catalogTitle:'Optical cavity',description:'pixel = initial electric field; time = cavity round trips',defaultLayer:'waves',layers:[...COMMON_SENS,SPH,'freal','fimag','fminor','faxis','faniso','fstate'],view:{cx:0,cy:0,w:6},markers:['orbit']}}}
  ,feigenbaumfp:{id:'feigenbaumfp',category:'universal-fixed-point',title:'Feigenbaum — Period Doubling — Critical Degree 2',rule:'g(z) = α g(g(z/α)) · g(0) = 1',model:'feigenbaum-doubling-2',album:null,defaults:{mode:'native'},params:[{key:'mode',label:'Dynamical mode',type:'select',family:true,options:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(λzₙ)']]}],distinguished:'The universal function itself generates the dynamics (no parameter plane). Values come from the analytic continuation of the Feigenbaum fixed point through its functional equation (Buff 1999), never from the Taylor polynomial outside its local disk. Unresolved evaluations are not singularities.',spaces:{dynamical:{id:'feigenbaumfp',title:'Dynamical plane',catalogTitle:'Feigenbaum fixed point',description:'pixel = z₀; native g or scaled g(λz); domain Ŵ by continuation',defaultLayer:'ufpoutcome',layers:UFP_LAYERS,view:{cx:0,cy:0,w:8},maxWidth:2e4,markers:['critical-points','fixed-points','local-disk','orbit'],pinLink:true}}}
  ,feigenbaum4fp:{id:'feigenbaum4fp',category:'universal-fixed-point',title:'Feigenbaum — Period Doubling — Critical Degree 4',rule:'g(z) = α g(g(z/α)) · g(0) = 1 · z⁴ critical',model:'feigenbaum-doubling-4',album:null,defaults:{mode:'native'},params:[{key:'mode',label:'Dynamical mode',type:'select',family:true,options:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(z/α)']]}],distinguished:'The universal function itself generates the dynamics (no parameter plane). Finite polynomial approximation · unrestricted evaluation: every pixel evaluates the published coefficient expansion directly, so far from the origin the picture belongs to the polynomial, not to the exact universal function. Magnitude growth is not proven escape.',spaces:{dynamical:{id:'feigenbaum4fp',title:'Dynamical plane',catalogTitle:'Feigenbaum fixed point (degree 4)',description:'pixel = z₀; native g or scaled g(z/α); finite polynomial approximation · unrestricted evaluation',defaultLayer:'ufpoutcome',layers:UFP_UNRESTRICTED_LAYERS,view:{cx:0,cy:0,w:3},markers:['critical-points','fixed-points','orbit'],pinLink:true,unrestricted:true}}}
  ,feigenbaum6fp:{id:'feigenbaum6fp',category:'universal-fixed-point',title:'Feigenbaum — Period Doubling — Critical Degree 6',rule:'g(z) = α g(g(z/α)) · g(0) = 1 · z⁶ critical',model:'feigenbaum-doubling-6',album:null,defaults:{mode:'native'},params:[{key:'mode',label:'Dynamical mode',type:'select',family:true,options:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(z/α)']]}],distinguished:'The universal function itself generates the dynamics (no parameter plane). Finite polynomial approximation · unrestricted evaluation: every pixel evaluates the numerically fitted polynomial directly, so far from the origin the picture belongs to the polynomial, not to the exact universal function. Magnitude growth is not proven escape.',spaces:{dynamical:{id:'feigenbaum6fp',title:'Dynamical plane',catalogTitle:'Feigenbaum fixed point (degree 6)',description:'pixel = z₀; native g or scaled g(z/α); finite polynomial approximation · unrestricted evaluation',defaultLayer:'ufpoutcome',layers:UFP_UNRESTRICTED_LAYERS,view:{cx:0,cy:0,w:3},markers:['critical-points','fixed-points','orbit'],pinLink:true,unrestricted:true}}}
  ,feigenbaum12fp:{id:'feigenbaum12fp',category:'universal-fixed-point',title:'Feigenbaum — Period Doubling — Critical Degree 12',rule:'g(z) = α g(g(z/α)) · g(0) = 1 · z¹² critical',model:'feigenbaum-doubling-12',album:null,defaults:{mode:'native'},params:[{key:'mode',label:'Dynamical mode',type:'select',family:true,options:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(z/α)']]}],distinguished:'The universal function itself generates the dynamics (no parameter plane). Finite polynomial approximation · unrestricted evaluation: every pixel evaluates the numerically fitted polynomial directly, so far from the origin the picture belongs to the polynomial, not to the exact universal function. Magnitude growth is not proven escape.',spaces:{dynamical:{id:'feigenbaum12fp',title:'Dynamical plane',catalogTitle:'Feigenbaum fixed point (degree 12)',description:'pixel = z₀; native g or scaled g(z/α); finite polynomial approximation · unrestricted evaluation',defaultLayer:'ufpoutcome',layers:UFP_UNRESTRICTED_LAYERS,view:{cx:0,cy:0,w:3},markers:['critical-points','fixed-points','orbit'],pinLink:true,unrestricted:true}}}
  ,gskfp:{id:'gskfp',category:'universal-fixed-point',title:'GSK — Complex Period Tripling — Critical Degree 2',rule:'g(z) = α g(g(g(z/α))) · g(0) = 1 · complex',model:'gsk-tripling-2',album:null,defaults:{mode:'native'},params:[{key:'mode',label:'Dynamical mode',type:'select',family:true,options:[['native','Native · zₙ₊₁ = g(zₙ)'],['scaled','Scaled · zₙ₊₁ = g(z/α)']]}],distinguished:'The universal function itself generates the dynamics (no parameter plane). Finite polynomial approximation · unrestricted evaluation: every pixel evaluates the published coefficient expansion directly, so far from the origin the picture belongs to the polynomial, not to the exact universal function. Magnitude growth is not proven escape.',spaces:{dynamical:{id:'gskfp',title:'Dynamical plane',catalogTitle:'GSK fixed point (degree 2)',description:'pixel = z₀; native g or scaled g(z/α); finite polynomial approximation · unrestricted evaluation',defaultLayer:'ufpoutcome',layers:UFP_UNRESTRICTED_LAYERS,view:{cx:0,cy:0,w:4},markers:['critical-points','fixed-points','orbit'],pinLink:true,unrestricted:true}}}
};
const SPACES={};
for(const f of Object.values(FAMILIES)) for(const [kind,s] of Object.entries(f.spaces)){ if(s.layers.includes('ridges'))s.layers=[...s.layers.slice(0,s.layers.indexOf('ridges')+1),...(f.id==='ikeda'?[]:['ridgephase']),'ridgemagnitude',...s.layers.slice(s.layers.indexOf('ridges')+1)]; s.family=f.id; s.kind=kind; s.thumbnail='family-thumbs/'+s.id+'.png'; SPACES[s.id]=s; }
// Native viewer diagnostics have their own worker data and painter; they are not
// part of the kernel's colorize/renderTile contract. Use this registry whenever
// validating a layer for the viewer or a saved/deep-linked configuration.
const VIEWER_ONLY_LAYERS=Object.freeze({joukowski:Object.freeze(['orbitDestination','orbitJourney','orbitTime'])});
const viewerLayerAllowed=(spaceId,mode)=>!!SPACES[spaceId]&&(SPACES[spaceId].layers.includes(mode==='frate'?'fftle':mode)||!!VIEWER_ONLY_LAYERS[spaceId]?.includes(mode));
// The primary complex coordinate is declared by the typed registry: every other
// complex field is a fixed family parameter. Keep paramKey as the legacy hash
// key (kp), even when a secondary slice is selected.
const paramKey=f=>FAMILIES[f]?.params?.find(p=>p.type==='complex'&&!p.family)?.key||'lambda';

/* ---------- layer catalogue (merged into the Lab's MODES) ---------- */
const MODES=[
 {v:'fessentialphase',t:'Essential singularity · phase',tag:'Direct phase',s:'Hue = arg(f(z) − c); brightness bands = log |f(z) − c|. Direct function sample, not a Julia set. Black = undefined or phase beyond numerical resolution; λ = 0 is constant.'},
 {v:'fjoukportrait',t:'Two critical orbits',tag:'Critical fates',s:'Blue: both approach infinity. Orange: c + 2 orbit reaches a finite attracting cycle, c − 2 orbit approaches infinity. Mint: the reverse. Violet: both finite. Pink: a pole hit. Gray: unresolved at this budget.'},
 {v:'fjoukbasin',t:'Infinity & finite basins',tag:'Orbit fates',s:'Blue: entry into a proven attracting region of infinity (shade shows entry time). Orange: numerical finite attracting cycle. Pink: pole hit. Gray: unresolved. This is a finite basin portrait, not an exact Julia-set membership test.'},
 {v:'fcriticalset',t:'Critical portrait',tag:'Critical orbits',s:'Mint: all critical orbits numerically attracted. Orange: mixed attraction and escape. Blue: all escape. Gray: unresolved or degree below two. Other layers follow the fixed probe 0.'},
 {v:'fgroot',t:'Feigenbaum root basins',s:'Hue identifies the approximate zero of g₂ reached. Brighter means fewer steps. White marks detected cycles, pink a pole and grey unresolved or other outcomes.',tag:'Root basins'},
 {v:'fmoon',t:'Newton islands',s:'Hue tracks the landing point, brightness shows speed. White marks detected cycles, navy a domain exit, pink a pole and grey unresolved samples.',tag:'Newton islands'},
 {v:'ftiles',t:'Fundamental domain',s:'Gold marks the central modular domain. Blue tiles repeat its lattice shapes. Lines follow the boundaries of the reduced domain.',tag:'Modular tiles'},
 {v:'fsky',t:'Modular sky',s:'Original j at the initial lattice. Hue follows phase and rings follow log magnitude.',tag:'Modular sky'},
 {v:'ufpoutcome',t:'Orbit outcome',s:'Universal fixed point: gold = attracted to a numerically detected attracting cycle (shade = steps), blue = numerically supported magnitude growth (|z| > 10³, not proven escape; shade = step), violet = the orbit became unresolved (evaluation or accumulated error; shade = step; not a singularity), dark red = numerical failure, black = bounded through the horizon',tag:'Orbit outcome'},
 {v:'ufpdomain',t:'Analytic domain Ŵ',s:'Best available approximation of the maximal analytic domain at the current budget: teal = evaluated by continuation (numerically supported membership; shade = continuation generation), violet = unresolved at this budget or precision (not outside), dark red = numerical failure. Ŵ is dense (Buff), so no region is shown as outside; raw g(z) in both dynamical modes (not g(λz))',tag:'Analytic domain'},
 {v:'ufpgen',t:'Continuation generation',s:'n in g(z) = αⁿ g(fⁿ(z)) (Buff, Lemma 5): steps of the scaled map until the local series disk |z| ≤ 2 is reached; masked where unresolved; raw g(z) in both dynamical modes (not g(λz))',tag:'Continuation generation'},
 {v:'ufpzeros',t:'Real and imaginary zero contours',s:'Cyan: Im g(z) = 0 (preimages of the real axis, Buff’s skeleton of Ŵ); orange: Re g(z) = 0. Sign changes between neighbouring pixels of the continued function; unresolved pixels dark; raw g(z) in both dynamical modes (not g(λz))',tag:'Zero contours'},
 {v:'ufpfmag',t:'Function magnitude',s:'log(1 + |g(z)|) of the continued function at the pixel; unresolved pixels dark; raw g(z) in both dynamical modes (not g(λz))',tag:'|g| magnitude'},
 {v:'ufpfphase',t:'Function phase',s:'arg g(z) of the continued function at the pixel; unresolved pixels dark; raw g(z) in both dynamical modes (not g(λz))',tag:'arg g phase'},
 {v:'ufpdmag',t:'Derivative magnitude',s:'ln |g′(z)| of the continued function at the pixel; critical points are dark wells; unresolved pixels dark; raw g(z) in both dynamical modes (not g(λz))',tag:'|g′| magnitude'},
 {v:'ufperror',t:'Estimated evaluation error',s:'log₁₀ of the first-order error estimate of g(z) divided by max(1, |g(z)|) (truncation + rounding propagated through the continuation); a numerical estimate, not a certified bound; raw g(z) in both dynamical modes (not g(λz))',tag:'Evaluation error'},
 {v:'fhenonplus',t:'Hénon · Future Green potential',s:'Forward escape rate G+ on the selected slice; zero means unresolved at this horizon',tag:'G+'},
 {v:'fhenonminus',t:'Hénon · Past Green potential',s:'Backward escape rate G−; undefined at a = 0',tag:'G−'},
 {v:'fhenonboth',t:'Hénon · Dual Green potentials',s:'Cyan G+, orange G−; black unresolved, at a = 0 only G+ is shown',tag:'G±'},
 {v:'fhenonproduct',t:'Hénon · Green product',s:'G+ G− invariant along the full orbit; undefined at a = 0',tag:'G+ G−'},
 {v:'fhenondust',t:'Hénon · Memory disturbance',s:'Signed forward Green difference G+(a) − G+(0) at identical initial coordinates; not a renormalization residual',tag:'Memory disturbance'},
  {v:'ufmag',t:'Function magnitude',s:'|G^T(z)| at fixed time',tag:'Function magnitude'},
  {v:'ufphase',t:'Function phase',s:'arg G^T(z) at fixed time',tag:'Function phase'},
  {v:'udmag',t:'Sensitivity magnitude',s:'ln |(G^T)′(z)| at fixed time',tag:'Sensitivity magnitude'},
  {v:'udphase',t:'Sensitivity phase',s:'arg (G^T)′(z) at fixed time',tag:'Sensitivity phase'},
  {v:'hbasin',t:'H · Basins of attraction',s:'Blue → 0 · orange → 1.24581 · black → escape · gray → undecided. Degree-12 polynomial.',tag:'H basins'},
  {v:'htime',t:'H · Convergence time',s:'Same basins, brighter for faster arrival within 10⁻⁸ of the fixed point.',tag:'H convergence'},
  {v:"ugeometry",t:"Universal geometry",s:"Fixed-time log derivative magnitude; masked outside the exploratory model guard",tag:"Universal geometry"},
  {v:'fmajor',t:'Maximum sensitivity',s:'ln(1 + σmax) of the real parameter Jacobian',tag:'Maximum sensitivity'},
  {v:'faxis',t:'Principal sensitivity angle',s:'Strongest input stretching axis modulo 180°; neutral when isotropic',tag:'Principal angle'},
  {v:'faniso',t:'Sensitivity anisotropy',s:'log₁₀(σmax/σmin), capped at 16',tag:'Anisotropy'},
  {v:'fparity',t:'Fixed-time parity contrast',s:'Even minus odd ln(1 + σmax) at the final common even/odd pair; escaped pixels masked',tag:'Parity contrast'},
  {v:'freal',t:'Real-direction sensitivity',s:'ln(1 + |∂zₙ/∂x|), real input direction',tag:'Real sensitivity'},
  {v:'fimag',t:'Imaginary-direction sensitivity',s:'ln(1 + |∂zₙ/∂y|), imaginary input direction',tag:'Imaginary sensitivity'},
  {v:'fminor',t:'Weak sensitivity mode',s:'ln(1 + σmin) of the real orbit Jacobian',tag:'Weak sensitivity'},

  {v:'fcycle',t:'Distinguished-orbit classification',s:'Fate of the critical, asymptotic or free critical orbit(s): hue = period of a numerically detected attracting cycle (brightness |μ|), blue = certified escape (shade by step), grey = unresolved numerical states. Several orbits: the shortest period found; see Orbit agreement',tag:'Orbit classification'},
  {v:'fbasin',t:'Attracting basins',s:'Pixels whose orbit numerically closes on a cycle with |μ| < 1; hue = period, brightness = speed. Other states stay grey or black',tag:'Attracting basins'},
  {v:'froot',t:'Root destination',s:'Newton: colour of the root reached (r₁ = 1 gold, r₂ = −½ + λ teal, r₃ = −½ − λ magenta, shade = speed); non-root attracting cycles in white/violet; unresolved in grey. Convergence to a root is never assumed',tag:'Root destination'},
  {v:'fperiod',t:'Detected cycle period',s:'Period of the numerically detected attracting cycle only (discrete hues); black where no attracting cycle was detected',tag:'Cycle period'},
  {v:'fspeed',t:'Convergence speed',s:'Steps until the orbit was decided (attracting cycle, root, certified escape, pole or cutoff), logarithmic; black where the budget ran out',tag:'Convergence speed'},
  {v:'fdominance',t:'Relative dominance',s:'Dₙ = ln|a/(1−a)| + Re(zₙ²−2zₙ); n = iteration budget − 1. Teal: linear exponent; purple: quadratic exponent; grey: equal; black: numerical cutoff.',tag:'Dominance'},
  {v:'fstate',t:'Numerical orbit states',s:'Every outcome kept apart: certified escape, attracting cycle, root, pole reached, large excursion, overflow, budget exhausted (bounded / large), degenerate parameter',tag:'Numerical states'},
  {v:'fjoukeucl',t:'Pole response · Euclidean',s:'Signed ln |(fⁿ)′| after exactly N native iterations, fixed contrast. Magenta = final point is a pole output (∞); black = invalid.',tag:'Pole response · Euclidean'},
  {v:'fjouksph',t:'Pole response · spherical',s:'Signed ln spherical derivative of fⁿ after exactly N native iterations, same fixed contrast; regular through poles and infinity.',tag:'Pole response · spherical'},
  {v:'fratsph',t:'Fixed-time spherical sensitivity',s:'Signed log spherical derivative after exactly N native iterations; homogeneous sphere coordinates, fixed shared contrast',tag:'Fixed-time spherical sensitivity'},
  {v:'fsph',t:'Spherical sensitivity',s:'ln(1 + σ), σ = |D|(1 + |z₀|²)/(1 + |zₙ|²) in a dynamical plane, σ = 2|∂zₙ/∂θ|/(1 + |zₙ|²) in a parameter plane (spherical output metric, Euclidean parameter metric)',tag:'Spherical sensitivity'},
  {v:'fradius',t:'Linear-response radius',s:'log₁₀ r with r = ε/|D|, ε = 10⁻³: a local linear approximation of the disc in which a perturbation moves the orbit by ε, not a guaranteed stability region',tag:'Linear-response radius'},
  {v:'fregions',t:'Sensitivity regions',s:'Fixed decade bands of the local linear-response radius: log₁₀(10⁻³/|D|). These are sensitivity contours, not certified stability domains.',tag:'Sensitivity regions'},
  {v:'fcalibrated',t:'Calibrated sensitivity',s:'Fixed colour scale S = ln(1 + |D|), from 0 to 40, across all kernel families. Different stopping times and parameter units must still be considered.',tag:'Calibrated sensitivity'},
  {v:'frate',t:'Expansion / contraction',s:'Signed finite-time ln|D|/N at the native stopping step; spatial or parameter response as indicated.',tag:'Expansion / contraction'},
  {v:'fftle',t:'Finite-time response rate',s:'(1/n) ln|D| at the stopping step. Spatial derivative: finite-time Lyapunov indicator. Parameter derivative: response rate, not a Lyapunov exponent.',tag:'Finite-time response'},
  {v:'fpole',t:'Pole proximity',s:'log₁₀ of the smallest distance from the orbit to a pole; magenta where a pole was reached',tag:'Pole proximity'},
  {v:'froute',t:'Escape route',s:'McMullen: certified regions passed on the way to ∞ — beyond R directly, or through the certified trap disk around the pole (step shown by shade)',tag:'Escape route'},
  {v:'fexcursion',t:'Large-excursion time',s:'Step at which the orbit passed the numerical cutoff (|Im z| > 64 or |Re z| > 10⁸); a finite-time growth observation, not escape',tag:'Excursion time'},
  {v:'fdisagree',t:'Orbit agreement',s:'Several distinguished orbits: one shared attracting cycle, two or three different cycles, mixed fates, or none attracted',tag:'Orbit agreement'},
  {v:'forbit1',t:'Orbit 1 sensitivity',s:'ln(1 + |∂zₙ/∂c|) for the orbit of e₁ + c alone',tag:'Orbit 1 sensitivity'},
  {v:'forbit2',t:'Orbit 2 sensitivity',s:'ln(1 + |∂zₙ/∂c|) for the orbit of e₂ + c alone',tag:'Orbit 2 sensitivity'},
  {v:'forbit3',t:'Orbit 3 sensitivity',s:'ln(1 + |∂zₙ/∂c|) for the orbit of e₃ + c alone',tag:'Orbit 3 sensitivity'}
];
const MODE_IDS=new Set(MODES.map(m=>m.v));

/* ---------- configuration ---------- */
function defaults(){ const out={}; for(const f of Object.values(FAMILIES)) out[f.id]=JSON.parse(JSON.stringify(f.defaults)); return out; }
function cloneParams(fk){ const d=defaults(); if(!fk) return d; for(const k of Object.keys(d)) if(fk[k]) d[k]=JSON.parse(JSON.stringify({...d[k],...fk[k]})); return d; }
const spaceOf=id=>SPACES[id]||null;
const familyOf=id=>SPACES[id]?FAMILIES[SPACES[id].family]:null;
// Even degree-12 collocation of the unstable eigenvector of normalized
// doubling (finite-difference Jacobian, H(0)=0, H(1)=1). Iterate the
// polynomial itself. Radius 4 is an excursion cutoff, not an accuracy claim.
const unstableH={kind:'series',d:2,b:[
  0,1.2641916488893934,-0.18000651562159928,-0.10104461022311921,
  0.017524949897166568,-0.000546505468179863,-0.00011896747366459286
].map(x=>[x,0]),radius:4};
const isUnstableH=p=>p.imported && JSON.stringify(p.imported)===JSON.stringify(unstableH);
function isHMap(c){
  return c.fractal==='universality' && isUnstableH(normalized('universality',c.fk?.universality)) && !returnOf(c);
}
function normalized(fam,p){
  if(fam==='zeta')return {};
  if(isUfp(fam)){ const m=ufpModel(fam), q={...FAMILIES[fam].defaults,...(p||{})}; return {mode:m.modes.some(x=>x[0]===q.mode)?q.mode:FAMILIES[fam].defaults.mode}; }
  const d=FAMILIES[fam].defaults, q={...d,...(p||{})};
  if(fam==='general'){
    if(!Array.isArray(q.coeff)||q.coeff.length<3||q.coeff.length>33||
      !q.coeff.every(z=>Array.isArray(z)&&z.length===2&&z.every(Number.isFinite))||
      !Number.isInteger(q.active)||!q.coeff[q.active])return JSON.parse(JSON.stringify(d));
    const z=p?.lambda||C(...q.coeff[q.active]);
    q.lambda=C(z.re,z.im);q.coeff=q.coeff.map(v=>v.slice());
    q.coeff[q.active]=[z.re,z.im];return q;
  }
  if(fam==='moonshine'){
    q.chart=q.chart==='disk'?'disk':'half';
    if(!['upper','lower','custom'].includes(q.seed))q.seed=d.seed;
    q.start=C(+q.start.re,+q.start.im);
  }
  if(fam==='laurent'){for(const k of ['n','m']){q[k]=Math.round(+q[k]);if(!(q[k]>=1&&q[k]<=8))q[k]=d[k];}for(const k of ['a','b'])q[k]=C(+q[k].re,+q[k].im);}
  if(fam==='expinversion'){q.m=Math.round(+q.m);if(!(q.m>=1&&q.m<=8))q.m=d.m;q.lambda=C(+q.lambda.re,+q.lambda.im);}
  if(fam==='joukowski'){q.n=Math.round(+q.n);if(!(q.n>=1&&q.n<=5))q.n=d.n;}
  if(fam==='anti'){ q.n=Math.round(+q.n); if(!(q.n>=2&&q.n<=8)) q.n=d.n; }
  if(fam==='mcmullen'){ q.n=Math.round(+q.n); q.m=Math.round(+q.m); if(!(q.n>=2&&q.n<=8)) q.n=d.n; if(!(q.m>=1&&q.m<=8)) q.m=d.m;
    if(q.slice==='c')q.c=C(+(q.c?.re??0),+(q.c?.im??0));else {delete q.slice;delete q.c;}
  }
  if(fam==='elliptic'){ if(!LATTICES[q.lattice]) q.lattice='square'; if(!(+q.scale>0)) q.scale=1; q.angle=+q.angle||0; q.tau=q.lattice==='custom'?C(+q.tau.re,+q.tau.im):LATTICES[q.lattice].tau; }
  if(fam==='universality'){
    const u=q.model==='unstable-h'?unstableH:q.imported, pair=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite);
    if(u&&([2,4,6,8].includes(u.d)||(u.d===12&&u.kind==='series'))){
      if(u.kind==='return'&&pair(u.c)&&pair(u.a)&&Math.hypot(...u.a)>1e-14&&Number.isInteger(u.p)&&u.p>=1&&u.p<=1024)return {model:d.model,imported:{kind:'return',d:u.d,c:u.c,a:u.a,p:u.p}};
      if(u.kind==='series'&&Array.isArray(u.b)&&u.b.length>=2&&u.b.length<=49&&u.b.every(pair)&&Number.isFinite(u.radius)&&u.radius>0&&u.radius<=4)return {model:d.model,imported:{kind:'series',d:u.d,b:u.b,radius:u.radius,
        ...(Array.isArray(u.walk)&&u.walk.length===5&&u.walk.every(Number.isFinite)&&
          u.walk.slice(0,3).every(x=>Math.abs(x)<=.1)&&Number.isInteger(u.walk[3])&&
          u.walk[3]>=0&&u.walk[3]<=8&&[0,1].includes(u.walk[4])?{walk:u.walk}:{})}};
    }
    return {model:UNIVERSAL_MODELS.some(m=>m.id===q.model)?q.model:d.model};
  }
  if(fam==='henon'){q.memory=+q.memory;q.w=C(+q.w.re,+q.w.im);}
  if(fam==='ikeda'){for(const k of ['retention','theta','kappa'])q[k]=+q[k];}
  if(fam==='rational')q.b=C(+q.b.re,+q.b.im);
  const k=paramKey(fam); q[k]=C(+q[k].re||0,+q[k].im||0);
  return q;
}
function validate(fam,p){
  const q=normalized(fam,p), k=paramKey(fam);
  if(fam==='universality'||fam==='zeta'||isUfp(fam))return null;
  if(!Number.isFinite(q[k].re)||!Number.isFinite(q[k].im)) return 'Parameter must be a finite complex number';
  if(fam==='mcmullen'&&q.slice==='c'&&(!Number.isFinite(q.c.re)||!Number.isFinite(q.c.im)))return 'c must be finite';
  if(fam==='moonshine'&&!(Number.isFinite(q.start.re)&&Number.isFinite(q.start.im)&&q.start.im>0))return 'Choose a start above the real axis';
  if(fam==='henon'&&(!Number.isFinite(q.memory)||Math.abs(q.memory)>1||!Number.isFinite(q.w.re)||!Number.isFinite(q.w.im)))return 'Require real memory −1 ≤ a ≤ 1 and finite previous state w';
  if(fam==='ikeda'&&(!(q.retention>0&&q.retention<1)||!Number.isFinite(q.theta)||!Number.isFinite(q.kappa)))return 'Require 0 < retention < 1 and finite detuning/nonlinearity';
  if(fam==='laurent'&&![q.a.re,q.a.im,q.b.re,q.b.im,Math.hypot(q.a.re,q.a.im),Math.hypot(q.b.re,q.b.im)].every(Number.isFinite))return 'Laurent coefficients must be finite';
  if(fam==='expinversion'&&(!Number.isFinite(q.lambda.re)||!Number.isFinite(q.lambda.im)))return 'Coefficient λ must be finite';
  if(fam==='rational'&&(!Number.isFinite(q.b.re)||!Number.isFinite(q.b.im)))return 'Family parameter b must be finite';
  if(fam==='elliptic'){ const L=latticeOf(q); if(L.error) return L.error; }
  return null;
}
// Affine conjugacy w = s z. The identity of the original saved map is
// unchanged. For n=1 the leading multiplier cannot be removed this way.
function laurentEquivalent(raw){
  const p=normalized('laurent',raw),a=cAbs(p.a);
  if(validate('laurent',p)||!a||p.n<2)return null;
  const t=Math.atan2(p.a.im,p.a.re)/(p.n-1),l=Math.log(a)/(p.n-1),r=Math.exp(l);
  const scale=C(r*Math.cos(t),r*Math.sin(t)), mult=(z,k)=>{
    if(!cAbs(z))return C(0);
    const h=Math.exp(Math.log(cAbs(z))+k*l),angle=Math.atan2(z.im,z.re)+k*t;
    return C(h*Math.cos(angle),h*Math.sin(angle));
  };
  const same=p.a.re===1&&p.a.im===0,b=same?p.b:mult(p.b,p.m+1),c=same?p.c:mult(p.c,1);
  if(![scale,b,c].every(z=>Number.isFinite(z.re)&&Number.isFinite(z.im)&&Number.isFinite(cAbs(z)))||!cAbs(scale)||
    cAbs(p.b)>0&&!cAbs(b)||cAbs(p.c)>0&&!cAbs(c))return null;
  return {scale,b,c,n:p.n,m:p.m,same};
}
// Worker parameters for one space. maxIt is filled in by the caller.
// opt.ret = {period, q, scale} (see returnOf): the kernel then iterates the renormalized return map
function workerParams(spaceId,fkAll,opt={}){
  const s=SPACES[spaceId], fam=s.family, p=normalized(fam,fkAll?.[fam]), k=paramKey(fam);
  const P={fam:CODES[fam],space:s.kind==='parameter'?0:1,maxIt:opt.maxIt||300,nch:fam==='ikeda'||fam==='anti'||fam==='elliptic'&&s.kind==='parameter'?12:6,imCut:64,reCut:1e8,dcut:['mcmullen','anti','cubic','joukowski','logsine','logchirp','logarithm','logsquared',...SCALE_STUDIES].includes(fam)?0:DCUT,lr0:p[k]?.re||0,li0:p[k]?.im||0,ready:false,relativeBranch:spaceId==='composition'&&[1,-1].includes(opt.relativeBranch)?opt.relativeBranch:0,compare:!!opt.compare||fam==='joukowski'&&s.kind==='parameter',dominance:spaceId==='composition'&&!!opt.dominance};
  if(fam==='universality'){const m=UNIVERSAL_MODELS.find(m=>m.id===p.model);P.coefficients=m.a;P.criticalDegree=m.d;P.guard=m.guard;P.dcut=0;if(p.imported){const u=p.imported;P.imported=true;P.criticalDegree=u.d;if(u.kind==='return'){P.direct=u;P.guard=1e6;}else{P.coefficients=u.b.flat();P.guard=u.radius;
    if(isUnstableH(p)&&!opt.ret){
      // At r=5 the leading term exceeds the sum of the lower magnitudes
      // by >15000. Relative to r^12 each lower term decreases thereafter.
      P.guard=5;
      P.hFixed=1.2458097762426086;
    }
    if(u.walk){
      P.walk=true;
      if(u.walk[4]){
        // Beyond this radius the leading term dominates all lower terms and 2|z|.
        const a=u.b.map(([x,y])=>Math.hypot(x,y)),m=a.length-1;
        let r=2;
        while(a[m]>0 && a[m]<=2*r**(1-m*u.d)+a.slice(0,m).reduce((s,v,i)=>s+v*r**((i-m)*u.d),0))r*=2;
        P.guard=r;
      }
    }}}}
  if(isUfp(fam)||fam==='feignewton'){
    const m=ufpModel(fam==='feignewton'?'feigenbaumfp':fam), a=m.series.coefficients, b=m.budgets, re=Array.isArray(a[0]);
    P.ua=new Float64Array(2*a.length); P.uaa=new Float64Array(a.length);
    a.forEach((c,k)=>{ const z=re?c:[c,0]; P.ua[2*k]=z[0]; P.ua[2*k+1]=z[1]; P.uaa[k]=Math.hypot(z[0],z[1]); });
    if(m.evaluation==='unrestricted') Object.assign(P,{nch:12,dcut:DCUT,ud:m.criticalDegree,um:m.repetition,uar:m.alpha,uai:m.alphaIm||0,uunres:true,uR2:Infinity,utail:0,ueps:b.rounding,
      uwork:Infinity,ugen:0,udepth:0,urange2:Infinity,utol:Infinity,uscaled:p.mode==='scaled',usigma:m.sigma.re,usr:m.sigma.re,usi:m.sigma.im,ukoenigs:false,reCut:ufpMagnitudeCut(m),imCut:ufpMagnitudeCut(m)});
    else Object.assign(P,{nch:12,dcut:DCUT,ud:m.criticalDegree,um:m.repetition,uar:m.alpha,uai:0,uR2:m.series.localRadius**2,utail:m.series.tail,ueps:b.rounding,
      uwork:Math.max(64,4*P.maxIt),ugen:b.generation,udepth:b.depth,urange2:b.range*b.range,utol:b.tolerance,uscaled:p.mode==='scaled',usigma:m.lambda,usr:m.lambda,usi:0,ukoenigs:true,reCut:1e3,imCut:1e3});
  }
  if(fam==='feignewton'){P.dcut=0;P.nch=6;P.uwork=12;}
  if(fam==='laurent')Object.assign(P,{ar:p.a.re,ai:p.a.im,br:p.b.re,bi:p.b.im,n:p.n,m:p.m,dcut:0});
  if(fam==='rational'){ P.br=p.b.re;P.bi=p.b.im;P.dcut=0;const m=Math.hypot(P.br,P.bi),t=Math.atan2(P.bi,P.br);P.px=m?Math.cos((Math.PI-t)/2)/Math.sqrt(m):Infinity;P.py=m?Math.sin((Math.PI-t)/2)/Math.sqrt(m):Infinity; }
  if(fam==='moonshine'){
    P.disk=s.kind==='dynamical'&&p.chart==='disk';
    P.startX=p.seed==='custom'?p.start.re:.5;
    P.startY=p.seed==='custom'?p.start.im:p.seed==='lower'?.40404584854966634:.597031126966957;
    P.dcut=0;
  }
  if(fam==='zeta'){P.dcut=0;P.imCut=128;}
  if(fam==='henon'){
    Object.assign(P,{memory:p.memory,wr:p.w.re,wi:p.w.im,dcut:0});
    if(P.space===1&&Array.isArray(opt.henonFixedZ)&&opt.henonFixedZ.length===2&&opt.henonFixedZ.every(Number.isFinite))P.henonFixedZ=opt.henonFixedZ.slice();
  }
  if(fam==='ikeda'){Object.assign(P,{retention:p.retention,theta:p.theta,kappa:p.kappa,dcut:0});}
  if(fam==='general')Object.assign(P,{coeff:p.coeff,active:p.active,portrait:P.space===0&&!!opt.portrait,dcut:0});
  if(spaceId==='joukowski'&&['euclidean','sphere'].includes(opt.joukResponse))P.joukResponse=opt.joukResponse;
  if(fam==='expinversion')Object.assign(P,{m:p.m,elr:p.lambda.re,eli:p.lambda.im,essentialPhase:!!opt.essentialPhase});
  if(fam==='anti'||fam==='joukowski') P.n=p.n;
  if(fam==='mcmullen'){ P.n=p.n; P.m=p.m;
    if(p.slice==='c')Object.assign(P,{cSlice:true,fixedLr:p.lambda.re,fixedLi:p.lambda.im,lr0:p.c.re,li0:p.c.im});
  }
  if(fam==='elliptic'){ const E=ellipticParams(p); if(E.error) throw Error(E.error); Object.assign(P,E.P,{fam:5,space:P.space,cr:p.c.re,ci:p.c.im}); }
  if(P.space===1) K.familySetParam(P,P.lr0,P.li0);
  if(opt.ret&&P.space===1) Object.assign(P,{retN:opt.ret.period,rqx:opt.ret.q.re,rqy:opt.ret.q.im,rsx:opt.ret.scale.re,rsy:opt.ret.scale.im,rsm:cAbs(opt.ret.scale)});
  return P;
}
const nchOf=spaceId=>['anti','ikeda'].includes(SPACES[spaceId]?.family)||isUfp(SPACES[spaceId]?.family)||SPACES[spaceId]?.family==='elliptic'&&SPACES[spaceId].kind==='parameter'?12:6;
// compute-affecting choices beyond the family parameters (changing them needs new numbers, not a repaint)
const JOUK_RESPONSE_STEPS=[1,2,4,8,16,32,64,128];
const joukResponseMode=(spaceId,mode)=>spaceId==='joukowski'&&['fjoukeucl','fjouksph'].includes(mode);
const joukResponseIterations=n=>JOUK_RESPONSE_STEPS.includes(n)?n:16;
const computeFlags=(spaceId,mode)=>({...(joukResponseMode(spaceId,mode)?{joukResponse:mode==='fjouksph'?'sphere':'euclidean'}:{}),essentialPhase:spaceId==='expinversion'&&mode==='fessentialphase',portrait:spaceId==='generalparam'&&mode==='fcriticalset',dominance:spaceId==='composition'&&mode==='fdominance',compare:SPACES[spaceId]?.family==='mcmullen'&&SPACES[spaceId].kind==='parameter'&&mode==='fdisagree'});
function systemKey(c){ const s=SPACES[c.fractal]; if(!s) return ''; return JSON.stringify([s.id,normalized(s.family,c.fk?.[s.family]),computeFlags(s.id,c.mode),...(s.id==='composition'?[c.relativeBranch||0]:[]),...(returnOf(c)?[returnParts(c.renorm)]:[])]); }

/* ---------- renormalized return maps of a dynamical plane ----------
   c.renorm = {key, period: N, q, scale: s}: the plane shows w, z = q + s·w. It belongs to one system (key): with another family,
   parameter or chart it is ignored, and the Lab drops it. */
const MAX_RETURN=4096;
const RETURN_LAYERS=new Set(['none','escape','binary','sens','waves','ridges','ridgephase','ridgemagnitude','phase','fradius','fregions','fcalibrated','fsph','fratsph','fbasin','fjoukbasin','fperiod','fspeed','fftle','fpole','fstate','froot','froute','fgroot','fmoon','ufpoutcome','fexcursion','fmajor','faniso']);
const returnParts=r=>[r.period,r.q.re,r.q.im,r.scale.re,r.scale.im];
const returnKey=c=>{ const s=SPACES[c.fractal]; return s?JSON.stringify([s.id,normalized(s.family,c.fk?.[s.family])]):''; };
// null when the native kernel can iterate a return map here, otherwise the reason
function returnBlocked(c){
  const s=SPACES[c.fractal];
  if(!s||s.kind!=='dynamical') return 'Return maps live in dynamical planes.';
  if(SCALE_STUDIES.includes(s.family))return 'Return-map renormalization has not been established; spatial magnification is available.';
  if(['logsine','logchirp','logarithm','logsquared'].includes(s.family))return 'No return-map renormalization provider for the logarithmic families; spatial magnification is available.';
  if(s.family==='laurent') return 'No renormalization provider is declared for Laurent rational maps.';
  if(s.family==='expinversion') return 'Exponential Inversion return maps are not supported yet. Only spatial magnification is available; zero is an essential singularity for nonzero λ, not a critical point.';
  if(s.family==='henon') return 'The Hénon state is the pair (z, w) in ℂ²; one complex coordinate of it is not a map of the plane.';
  if(c.relativeBranch) return 'The relative-exponent sheet is a two-valued lift. Switch to Cartesian coordinates first.';
  if(s.family==='moonshine'&&normalized('moonshine',c.fk?.moonshine).chart==='disk') return 'Switch the lattice coordinates to the upper half-plane first.';
  return null;
}
function returnOf(c){
  const r=c.renorm; if(!r||returnBlocked(c)||r.key!==returnKey(c)) return null;
  const m=cAbs(r.scale); return Number.isInteger(r.period)&&r.period>=1&&r.period<=MAX_RETURN&&Number.isFinite(r.q.re+r.q.im)&&m>0&&Number.isFinite(1/m)?r:null;
}
const fromReturn=(r,x,y)=>[r.q.re+r.scale.re*x-r.scale.im*y,r.q.im+r.scale.re*y+r.scale.im*x];
const toReturn=(r,x,y)=>{ const z=cdiv(C(x-r.q.re,y-r.q.im),r.scale); return [z.re,z.im]; };

/* ---------- view and engine description ---------- */
function homeView(spaceId,fkAll){
  const s=SPACES[spaceId], fam=s.family, p=normalized(fam,fkAll?.[fam]);
  if(fam==='general'){
    if(s.kind==='parameter')return {cx:0,cy:0,w:Math.max(1e-9,6*cAbs(p.lambda)||4)};
    if(p.coeff.length===4&&p.coeff[2][0]===1&&p.coeff[3][0]===-.1)return {...s.view};
    return {cx:0,cy:0,w:p.coeff.length>6?7:4};
  }
  if(spaceId==='moonshine'&&p.chart==='disk')return {cx:0,cy:0,w:2.04};
  if(fam==='mcmullen'&&p.slice==='c')return {cx:0,cy:0,w:s.kind==='parameter'?4:3.2};
  if(s.view) { if(fam==='mcmullen'&&s.kind==='dynamical'){ const P=workerParams(spaceId,fkAll); return {cx:0,cy:0,w:Math.max(3.2,2.4*P.R)}; } return {...s.view}; }
  const E=ellipticParams(p);
  if(s.kind==='parameter'){ const r=Math.max(...E.e.map(cAbs)); return {cx:0,cy:0,w:Math.max(4,3*r)}; }
  const span=Math.max(cAbs(E.omega),cAbs(cmul(E.omega,E.tau))); return {cx:0,cy:0,w:3*span};
}
const cText=z=>(+z.re.toPrecision(10))+(z.im<0?' − ':' + ')+Math.abs(+z.im.toPrecision(10))+'i';
function ruleText(spaceId,fkAll){
  const s=SPACES[spaceId], fam=s.family, p=normalized(fam,fkAll?.[fam]);
  if(fam==='laurent')return 'a z'+sup(p.n)+' + b/z'+sup(p.m)+' + c · a = '+cText(p.a)+' · b = '+cText(p.b)+(s.kind==='dynamical'?' · c = '+cText(p.c):'');
  if(fam==='general')return 'Σ aₖ zᵏ · varying a'+p.active+(s.kind==='parameter'?'':' = '+cText(p.lambda));
  if(fam==='universality'&&isUnstableH(p))return 'z → H(z) · degree-12 approximation · H(1) = 1';
  if(fam==='universality')return p.imported?(p.imported.kind==='return'?'Imported exact finite return P'+p.imported.p:'Imported fitted series · degree '+p.imported.d):UNIVERSAL_MODELS.find(m=>m.id===p.model).name+' · finite polynomial';
  if(isUfp(fam)){ const m=ufpModel(fam);
    if(m.evaluation==='unrestricted') return (p.mode==='scaled'?'zₙ₊₁ = g(z/α)':'zₙ₊₁ = g(zₙ)')+' · g(z) = α '+'g('.repeat(m.repetition)+'z/α'+')'.repeat(m.repetition)+', α = '+m.alphaText+' · '+m.label;
    return (p.mode==='scaled'?'zₙ₊₁ = g(λzₙ), λ = '+m.lambdaText:'zₙ₊₁ = g(zₙ)')+' · g(z) = α g(g(z/α)), α = '+m.alphaText+' · analytic continuation (Buff)'; }
  if(fam==='anti') return 'conj(z)'+sup(p.n)+' + c'+(s.kind==='dynamical'?' · c = '+cText(p.c):'');
  if(fam==='moonshine')return FAMILIES.moonshine.rule+(s.kind==='dynamical'?' · C = '+cText(p.c):' · '+(p.seed==='custom'?'τ₀ = '+cText(p.start):p.seed+' critical point'));
  if(fam==='zeta')return FAMILIES.zeta.rule;
  if(fam==='henon')return FAMILIES[fam].rule+' · a = '+p.memory+' · initial w = '+cText(p.w)+(s.kind==='dynamical'?' · c = '+cText(p.c):'');
  if(fam==='ikeda')return FAMILIES[fam].rule+(s.kind==='dynamical'?' · c = '+cText(p.c):'');
  if(['logsine','logchirp','logarithm','logsquared',...SCALE_STUDIES].includes(fam))return FAMILIES[fam].rule+(s.kind==='dynamical'?' · c = '+cText(p.c):'');
  if(fam==='expinversion')return 'λ exp(1/z'+(p.m===1?'':sup(p.m))+') + c · λ = '+cText(p.lambda)+(s.kind==='dynamical'?' · c = '+cText(p.c):'');
  if(fam==='joukowski'){const power=p.n===1?'':sup(p.n);return 'z'+power+' + 1/z'+power+' + c · degree '+2*p.n+(s.kind==='dynamical'?' · c = '+cText(p.c):'');}
  if(fam==='rational')return FAMILIES[fam].rule+' · b = '+cText(p.b)+(s.kind==='dynamical'?' · c = '+cText(p.c):'');
  if(fam==='composition') return FAMILIES[fam].rule+(s.kind==='dynamical'?' · a = '+cText(p.lambda):'');
  if(fam==='cubic') return 'z³ + az'+(s.kind==='dynamical'?' · a = '+cText(p.lambda):'');
  if(fam==='mcmullen'){
    const formula='z'+sup(p.n)+' + λ/z'+sup(p.m);
    if(p.slice==='c')return formula+' + c · λ = '+cText(p.lambda)+(s.kind==='dynamical'?' · c = '+cText(p.c):' · c-plane · principal critical orbit');
    return formula+(s.kind==='dynamical'?' · λ = '+cText(p.lambda):'');
  }
  if(fam==='elliptic'){ const L=LATTICES[p.lattice].title+' lattice'+(p.lattice==='custom'?' τ = '+cText(p.tau):'')+(p.scale!==1?' · scale '+p.scale:'')+(p.angle?' · '+p.angle+'°':''); return '℘_Λ(z) + c · '+L+(s.kind==='dynamical'?' · c = '+cText(p.c):''); }
  return FAMILIES[fam].rule+(s.kind==='dynamical'?' · λ = '+cText(p.lambda):'');
}
const SUP={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
const sup=n=>String(n).split('').map(d=>SUP[d]||d).join('');
function engine(c,spaceId){
  const s=SPACES[spaceId], fam=FAMILIES[s.family], p=normalized(s.family,c.fk?.[s.family]), h=spaceId==='composition'&&c.relativeBranch?{cx:-1,cy:0,w:10}:homeView(spaceId,c.fk);
  const err=validate(s.family,p);
  const r=returnOf(c);
  if(r){   // the plane of G: centred at the critical point, home as wide as the native home, and as far out as the native plane reaches
    const out=1/cAbs(r.scale), reach=50*h.w*Math.max(1,out);
    return {kind:1,fam:fam.id,famSpace:spaceId,famError:err,pw:2,kr:0,ki:0,R2:4,ret:r,name:'Return map · '+fam.title,
      rule:'w → [f^'+r.period+'(q + s w) − q]/s, f = '+ruleText(spaceId,c.fk),hx:0,hy:0,span:h.w,bx:reach,by:reach,maxW:2.2*h.w*Math.max(1,out)};
  }
  return {kind:s.kind==='parameter'?0:1,fam:fam.id,famSpace:spaceId,famError:err,pw:['mcmullen','anti'].includes(fam.id)?p.n:fam.id==='cubic'?3:2,kr:0,ki:0,R2:4,
    name:fam.title+' · '+s.title.toLowerCase(),rule:ruleText(spaceId,c.fk),hx:h.cx,hy:h.cy,span:h.w,bx:Math.max(50,h.w*50,s.maxWidth||0),by:Math.max(50,h.w*50,s.maxWidth||0),
    // a space may declare how far out the camera may go (default: the Lab's 2.2 × home width)
    ...(s.maxWidth?{maxW:s.maxWidth}:{})};
}
// Native iterations of one point stay near this budget when they are grouped into returns. Slow evaluators, and families whose
// every pixel runs to the full budget, keep the cost of the native picture.
const COSTLY=['zeta','elliptic','moonshine','feignewton','rational','ikeda','universality'];
const returnBudget=(fam,native)=>COSTLY.includes(fam)||isUfp(fam)?native:20000;
function iterations(spaceId,w,homeW,fk,ret){
  if(ret){ const auto=iterations(spaceId,w,homeW,fk); return Math.round(Math.min(auto,Math.max(12,returnBudget(SPACES[spaceId].family,auto)/ret.period))); }
  if(spaceId==="universality"&&fk?.universality?.imported?.walk)return 96;
  if(spaceId==="universality")return UNIVERSAL_MODELS.find(m=>m.id===normalized("universality",fk?.universality).model).n;
  const s=SPACES[spaceId], base={logarithm:120,logsquared:120,competinglogs:100,breathingchirp:100,inversechirp:100,exponentialchirp:100,scalecollision:100,logsine:120,logchirp:120,laurent:300,expinversion:120,general:300,feigenbaumfp:96,feigenbaum4fp:96,feigenbaum6fp:96,feigenbaum12fp:96,gskfp:96,henon:48,zeta:24,ikeda:40,rational:300,joukowski:300,universality:27,composition:300,anti:300,cubic:300,sine:300,mcmullen:s.kind==='parameter'?500:300,tangent:300,feignewton:64,moonshine:64,newton:120,elliptic:s.kind==='parameter'?160:200}[s.family];
  return Math.round(Math.min(4000,base*(1+0.6*Math.max(0,Math.log10(homeW/w)))));
}

/* ---------- links ---------- */
const fmt=v=>String(+(+v).toPrecision(17));
function hashParts(c){
  const s=SPACES[c.fractal]; if(!s) return {};
  const r=returnOf(c); if(r){ const {renorm:_,...rest}=c; return {...hashParts(rest),rk:r.period,rq:fmt(r.q.re)+','+fmt(r.q.im),rs:fmt(r.scale.re)+','+fmt(r.scale.im)}; }
  const fam=s.family, p=normalized(fam,c.fk?.[fam]), k=paramKey(fam); if(fam==='zeta')return {}; if(isUfp(fam))return {kfm:p.mode}; if(fam==='universality'&&isUnstableH(p))return {ku:'unstable-h'}; if(fam==='universality')return p.imported?{ku:p.model,kui:JSON.stringify(p.imported)}:{ku:p.model}; const q={kp:fmt(p[k].re)+','+fmt(p[k].im)};
  if(fam==='general'){q.kpoly=JSON.stringify([p.active,p.coeff]);q.kp=p.lambda.re+','+p.lambda.im;}
  if(fam==='moonshine'){q.kchart=p.chart;q.kseed=p.seed;q.kstart=fmt(p.start.re)+','+fmt(p.start.im);}
  if(fam==='henon'){q.kha=fmt(p.memory);q.khw=fmt(p.w.re)+','+fmt(p.w.im);}
  if(fam==='ikeda'){q.kir=fmt(p.retention);q.kit=fmt(p.theta);q.kik=fmt(p.kappa);}
  if(fam==='laurent'){q.kn=p.n;q.km=p.m;q.kla=fmt(p.a.re)+','+fmt(p.a.im);q.klb=fmt(p.b.re)+','+fmt(p.b.im);}
  if(fam==='expinversion'){q.km=p.m;q.kel=fmt(p.lambda.re)+','+fmt(p.lambda.im);}
  if(fam==='rational')q.krb=fmt(p.b.re)+','+fmt(p.b.im);
  if(fam==='anti'||fam==='joukowski'&&p.n!==1) q.kn=p.n;
  if(fam==='mcmullen'){ q.kn=p.n; q.km=p.m; if(p.slice==='c')q.kmc=fmt(p.c.re)+','+fmt(p.c.im); }
  if(fam==='elliptic'){ q.kL=p.lattice; if(p.lattice==='custom') q.kt=fmt(p.tau.re)+','+fmt(p.tau.im); if(p.scale!==1) q.ks=fmt(p.scale); if(p.angle) q.ka=fmt(p.angle); }
  if(s.id==='composition'&&[1,-1].includes(c.relativeBranch))q.kb=c.relativeBranch;
  return q;
}
const HASH_KEYS=['kla','klb','kel','kmc','kpoly','kchart','kseed','kstart','kp','kn','km','kL','kt','ks','ka','kb','ku','kui','krb','kir','kit','kik','kha','khw','kfm','rk','rq','rs'];
function parseComplex(t){ if(t==null) return null; const m=String(t).split(','); if(m.length!==2) return null; const z=C(+m[0],+m[1]); return Number.isFinite(z.re)&&Number.isFinite(z.im)?z:null; }
function fromHash(q,c){
  const out=familyFromHash(q,c), period=+q.rk, at=parseComplex(q.rq), scale=parseComplex(q.rs);
  if(SPACES[c.fractal]&&at&&scale&&Number.isInteger(period)){
    out.renorm={key:returnKey(out),period,q:at,scale};
    if(!returnOf(out)) out.renorm=null; else { if(!RETURN_LAYERS.has(out.mode)) out.mode=returnLayer(out.fractal); out.polar=out.logPolar=out.bottcher=false; }
  }
  return out;
}
const returnLayer=id=>[SPACES[id].defaultLayer,...SPACES[id].layers].find(m=>RETURN_LAYERS.has(m));
function familyFromHash(q,c){
  const s=SPACES[c.fractal]; if(!s) return c;
  const fam=s.family, k=paramKey(fam), p={...normalized(fam,c.fk?.[fam])};
  if(isUfp(fam)){ c.fk=cloneParams(c.fk); c.fk[fam]=normalized(fam,{mode:q.kfm}); if(!q.m||!viewerLayerAllowed(s.id,c.mode)) c.mode=s.defaultLayer; return c; }
  if(fam==='universality'){p.model=q.ku;delete p.imported;if(q.kui&&q.kui.length<4096)try{p.imported=JSON.parse(q.kui)}catch(_){}}
  if(fam==='general'&&q.kpoly?.length<4096)try{[p.active,p.coeff]=JSON.parse(q.kpoly);}catch{}
  const z=parseComplex(q.kp); if(z) p[k]=z;
  if(fam==='moonshine'){p.chart=q.kchart||p.chart;p.seed=q.kseed||p.seed;const start=parseComplex(q.kstart);if(start?.im>0)p.start=start;}
  if(fam==='henon'){if(q.kha!=null&&Number.isFinite(+q.kha))p.memory=+q.kha;const w=parseComplex(q.khw);if(w)p.w=w;}
  if(fam==='ikeda'){for(const [key,h] of [['retention','kir'],['theta','kit'],['kappa','kik']])if(q[h]!=null&&Number.isFinite(+q[h]))p[key]=+q[h];}
  if(fam==='laurent'){for(const [k,h] of [['a','kla'],['b','klb']]){const z=parseComplex(q[h]);if(z)p[k]=z;}for(const [k,h] of [['n','kn'],['m','km']])if(Number.isInteger(+q[h])&&+q[h]>=1&&+q[h]<=8)p[k]=+q[h];}
  if(fam==='expinversion'){const l=parseComplex(q.kel);if(l)p.lambda=l;if(Number.isInteger(+q.km)&&+q.km>=1&&+q.km<=8)p.m=+q.km;}
  if(fam==='rational'){const b=parseComplex(q.krb);if(b)p.b=b;}
  if(fam==='joukowski')p.n=Number.isInteger(+q.kn)&&+q.kn>=1&&+q.kn<=5?+q.kn:1;
  if(fam==='anti'&&Number.isInteger(+q.kn)&&+q.kn>=2&&+q.kn<=8) p.n=+q.kn;
  if(fam==='mcmullen'){const offset=parseComplex(q.kmc);if(offset){p.slice='c';p.c=offset;}else{delete p.slice;delete p.c;} if(Number.isInteger(+q.kn)&&+q.kn>=2&&+q.kn<=8) p.n=+q.kn; if(Number.isInteger(+q.km)&&+q.km>=1&&+q.km<=8) p.m=+q.km; }
  if(fam==='elliptic'){ if(LATTICES[q.kL]) p.lattice=q.kL; const t=parseComplex(q.kt); if(t) p.tau=t; if(+q.ks>0) p.scale=+q.ks; if(Number.isFinite(+q.ka)) p.angle=+q.ka; }
  const fk=cloneParams(c.fk); fk[fam]=validate(fam,p)?normalized(fam,fam==='elliptic'?{...p,lattice:'square'}:FAMILIES[fam].defaults):normalized(fam,p);
  c.fk=fk;
  if(s.id==='composition')c.relativeBranch=[1,-1].includes(+q.kb)?+q.kb:0;
  if(!q.m||!viewerLayerAllowed(s.id,c.mode)) c.mode=isHMap(c)?'hbasin':s.defaultLayer;
  return c;
}
// A full Lab link for a family configuration (used by the album; single place that knows the hash format)
function hashFor(spaceId,params,opt={}){
  const s=SPACES[spaceId], fk=defaults(); fk[s.family]=normalized(s.family,params);
  const v=opt.view||homeView(spaceId,fk), mode=opt.layer&&viewerLayerAllowed(s.id,opt.layer)?opt.layer:s.defaultLayer;
  const q={f:spaceId,m:mode,...hashParts({fractal:spaceId,fk,relativeBranch:opt.relativeBranch}),x:fmt(v.cx),y:fmt(v.cy),w:fmt(v.w),r:0};
  if(joukResponseMode(spaceId,mode))q.it=joukResponseIterations(opt.iterations);else if(opt.iterations) q.it=opt.iterations;
  return Object.entries(q).map(([k,x])=>k+'='+x).join('&');
}

/* ---------- parameter ↔ dynamical ---------- */
/* One descriptor for the active mathematical coordinate. The logical slice id
   can differ from the storage key (a_k is stored as lambda in old links).
   Fixed parameters deliberately omit only the varied coordinate. Both the
   selected value and fixed fields are copies, not mutable references to cfg. */
function parameterSlice(fam,raw){
  const f=FAMILIES[fam]; if(!f?.spaces.parameter)return null;
  const p=normalized(fam,raw), k=f.parameterSlices?.includes(p.slice)?p.slice:paramKey(fam);
  const fixed=JSON.parse(JSON.stringify(p)); delete fixed[k];
  const coeff=f.coefficientSlice;
  if(coeff){
    const active=p[coeff.index]; fixed[coeff.array][active]=[0,0];
    return {id:coeff.prefix+active,key:k,active,value:C(p[k].re,p[k].im),fixed};
  }
  return {id:k,key:k,active:k===paramKey(fam)?undefined:k,value:C(p[k].re,p[k].im),fixed};
}
/* Replace the parameter of the selected slice, preserving all fixed settings.
   Normalization synchronizes the legacy coefficient mirror with the array. */
function withParameter(fam,raw,point){
  const p=normalized(fam,raw), slice=parameterSlice(fam,p);
  if(!slice)return p;
  if(!Number.isFinite(point?.re)||!Number.isFinite(point?.im))throw Error('Parameter must be a finite complex number');
  return normalized(fam,{...p,[slice.key]:C(point.re,point.im)});
}
const otherSpace=spaceId=>{ const s=SPACES[spaceId]; if(!s) return null; return FAMILIES[s.family].spaces[s.kind==='parameter'?'dynamical':'parameter']?.id||null; };
// The dynamical system of a probed parameter: same family, parameter = the probed point.
function dynamicalConfig(c,point){
  const s=SPACES[c.fractal], fam=s.family, fk=cloneParams(c.fk);
  fk[fam]=withParameter(fam,fk[fam],point);
  const id=FAMILIES[fam].spaces.dynamical.id;
  return {fractal:id,fk,mode:FAMILIES[fam].spaces.dynamical.defaultLayer,view:homeView(id,fk)};
}
function parameterConfig(c){
  if(!otherSpace(c.fractal))return null;
  const s=SPACES[c.fractal], fam=s.family, slice=parameterSlice(fam,c.fk?.[fam]); if(!slice)return null;
  const id=FAMILIES[fam].spaces.parameter.id, home=homeView(id,c.fk), at=slice.value;
  return {fractal:id,fk:cloneParams(c.fk),mode:FAMILIES[fam].spaces.parameter.defaultLayer,view:{cx:at.re,cy:at.im,w:home.w/4},probe:at};
}

/* ---------- single points ---------- */
function classifyPoint(c,re,im,maxIt=4000){
  const s=SPACES[c.fractal]; if(!s) return null;
  if(joukResponseMode(s.id,c.mode))maxIt=joukResponseIterations(c.iter);
  let P; try{ P=workerParams(s.id,c.fk,{maxIt,...computeFlags(s.id,c.mode),relativeBranch:c.relativeBranch,ret:returnOf(c),compare:s.family==='mcmullen'&&s.kind==='parameter'}); }catch(e){ return {kind:'family',text:e.message}; }
  const out=K.sampleFamily(re,im,P,new Float64Array(20)), st=out[4], fam=s.family;
  if(fam==='joukowski'&&s.kind==='parameter'&&c.mode==='fjoukportrait'){
    const label=['unresolved',P.n===1?'approaches parabolic infinity':'approaches superattracting infinity','finite attracting cycle','pole hit'];
    const code=out[13]|0;
    return {kind:'family',state:st,period:out[5]||null,text:(P.n===1?'+1':'c + 2')+': '+label[code>>2]+' · '+(P.n===1?'−1':'c − 2')+': '+label[code&3],S:out[2]};
  }
  if(P.essentialPhase&&!P.retN){const a=out[13], l=out[12];return {kind:'family',state:st,period:null,text:Number.isFinite(a)?'Direct phase '+a.toPrecision(6)+' rad · ln|f(z) − c| '+l.toPrecision(6):st===9?'Constant map; phase undefined':STATES[st],S:NaN};}
  if(P.joukResponse&&!P.retN){const a=out[13];return {kind:'family',state:st,period:out[5]||null,n:maxIt,text:'Pole response · '+maxIt+' native steps · '+(a===Infinity?'output ∞ (Euclidean undefined)':a===-Infinity?'zero derivative':Number.isFinite(a)?'signed log derivative '+a.toPrecision(6):'undefined'),S:out[2],response:a};}
  if(P.portrait)return {kind:"family",state:st,period:null,text:({1:"All critical orbits escape",2:"All critical orbits numerically attracted",7:"Mixed escape and attraction"})[st]||"Unresolved critical orbits",S:NaN};
  if(P.hFixed){
    const target=out[10]===1?0:P.hFixed;
    const text=st===2?'Attracted to '+target.toFixed(9).replace(/\.0+$/,'')+' · period 1 · μ = '+(+out[6].toPrecision(6))+' · '+out[9]+' steps (10⁻⁸)'
      :st===1?'Escapes · |z| > 5 at step '+out[9]:'Undecided after '+maxIt+' steps';
    return {kind:'family',state:st,period:out[5]||null,n:out[9],text,S:out[2]};
  }
  if(fam==='henon'){const fmt=v=>Number.isFinite(v)?v.toPrecision(5):'undefined';return {kind:'family',state:st,period:null,text:'Slice probe · G+ '+fmt(out[8])+' · G− '+fmt(out[9])+' · product '+fmt(out[10])+' · ΔG+ '+fmt(out[13]),S:NaN};}
  if(isUfp(fam)&&!P.retN) return ufpClassify(c,P,out,re,im,maxIt);
  let t=STATES[st]||'unresolved';
  if(fam==='joukowski'&&st===1)t=P.n===1?'Approaches parabolic infinity':'Approaches superattracting infinity';
  if(st===2){ const mu=Math.hypot(out[6],out[7]); t+=' · period '+out[5]+(fam==='anti'&&out[5]%2?' · |antilinear coefficient| ':' · |μ| ')+(mu<1e-3?mu.toExponential(1):mu.toPrecision(4)); }
  if(st===3&&fam==='feignewton')t='g₂ zero ≈ '+cText(C(out[6],out[7]))+' after '+out[9]+' steps';
  else if(st===3&&fam==='moonshine')t='Reached τ ≈ '+cText(C(out[6],out[7]))+' after '+out[9]+' steps';
  else if(st===3) t+=' r'+'₁₂₃'[out[10]-1]+' after '+out[9]+' steps';
  if(st===1) t+=' after '+out[0]+' steps'+(fam==='mcmullen'&&s.kind==='parameter'&&out[10]?' · '+ROUTES[out[10]]:out[10]===2?' · through the trap disk':'');
  if(['logsine','logchirp','logarithm','logsquared',...SCALE_STUDIES].includes(fam)&&st===12)t='Reached the excluded logarithm branch cut or branch point';
  else if(fam==='moonshine'&&st===12)t='Outside the Poincaré disk';
  else if(fam==='moonshine'&&st===5)t='Left the upper half-plane at step '+out[0];
  else if(fam==='zeta'&&st===5)t='Outside numerical domain (not escape) at step '+out[0];
  else if(fam==='universality'&&st===5)t='Outside exploratory model guard (not escape)';
  else if(st===4||st===5) t+=' at step '+out[0];
  if(st===7||st===8) t+=' after '+maxIt+' steps';
  if(fam==='elliptic'&&s.kind==='parameter') t+=' · orbits: '+[0,1,2].map(j=>{const code=out[17+j],k=Math.floor(code/1024),p=code%1024;return 'e'+'₁₂₃'[j]+' '+(k===2?'period '+p:STATES[k].split(' (')[0]);}).join(', ');
  if(P.cSlice&&s.kind==='parameter')t='Principal critical orbit · '+t;
  if(P.retN) t='Return map · '+t.replace(/ steps\b/g,' returns').replace(/at step /g,'in return ');
  return {kind:'family',state:st,period:out[5]||null,n:out[9],text:t,S:out[2]};
}
const UFP_REASONS=['','work budget','continuation generation budget','non-finite arithmetic','beyond the working range |z| ≤ 10⁴','error estimate above tolerance'];
const zText=(x,y)=>cText(C(x,y)).replace(/(\d\.\d{6})\d+/g,'$1');
function ufpClassify(c,P,out,re,im,maxIt){
  const st=out[4], code=out[13]|0, dom=code&7, why=code>>3, s=SPACES[c.fractal], mode=normalized(s.family,c.fk?.[s.family]).mode;
  let t=STATES[st]||'unresolved';
  if(st===2){ const mu=Math.hypot(out[6],out[7]); t+=' · period '+out[5]+' · |μ| '+(mu<1e-3?mu.toExponential(1):mu.toPrecision(4))+' after '+out[9]+' steps'; }
  if(st===5||st===11) t+=' at step '+out[0];
  if(st===7||st===8) t+=' after '+out[9]+' steps';
  if(ufpUnrestricted(s.family)){   // Stage 1: no domain decision; the finite polynomial is evaluated as is
    const m=ufpModel(s.family), pts=K.familyOrbit(P,re,im,6), vals=[]; for(let k=2;k<pts.length;k+=2) vals.push('z'+'₁₂₃₄₅₆'[k/2-1]+' = '+zText(pts[k],pts[k+1]));
    const g=dom===1?'g(z₀) = '+zText(out[14],out[15]):dom===4?'numerical overflow evaluating g(z₀)':'g(z₀) not evaluated';
    return {kind:'family',state:st,period:out[5]||null,n:out[9],text:(mode==='scaled'?'g(z/α) · ':'g(z) · ')+t+' · '+m.label+' · '+g+(vals.length?' · '+vals.join(', '):''),S:out[2],domain:dom,orbit:pts};
  }
  const d=dom===1?'z₀ ∈ Ŵ (numerically supported) · g(z₀) = '+zText(out[14],out[15])+' · generation '+out[18]+' · est. rel. error 10^'+out[19].toFixed(1)
    :dom===3?'domain membership of z₀ unresolved ('+UFP_REASONS[why]+'; not outside Ŵ)':dom===4?'numerical failure evaluating g(z₀)':'z₀ established outside Ŵ';
  const pts=K.familyOrbit(P,re,im,6), vals=[]; for(let k=2;k<pts.length;k+=2) vals.push('z'+'₁₂₃₄₅₆'[k/2-1]+' = '+zText(pts[k],pts[k+1]));
  return {kind:'family',state:st,period:out[5]||null,n:out[9],text:(mode==='scaled'?'g(λz) · ':'g(z) · ')+t+' · Raw g(z) domain/measurement: '+d+(vals.length?' · '+vals.join(', '):''),S:out[2],domain:dom,orbit:pts};
}
function selectedCycle(c,re,im,maxIt=4000){
  if(!['general','composition'].includes(c.fractal)||returnOf(c))return null;
  const P=workerParams(c.fractal,c.fk);
  if(c.relativeBranch)[re,im]=K.relativeLift(re,im,c.relativeBranch);
  const q=K.familyRunOrbit(P,re,im,1,0,false,maxIt);
  if(q.state!==2||!q.period)return null;
  const points=[], start=q.z;let z=start,mr=1,mi=0;
  for(let j=0;j<q.period;j++){
    points.push(z);const e=K.familyEval(P,...z);if(e.status)return null;
    const t=mr*e.d[0]-mi*e.d[1];mi=mr*e.d[1]+mi*e.d[0];mr=t;z=e.f;
    const d=Math.hypot(z[0]-start[0],z[1]-start[1]);
    if(j+1<q.period&&d<1e-9)return null;
  }
  if(Math.hypot(z[0]-start[0],z[1]-start[1])>1e-9||!(Math.hypot(mr,mi)<1))return null;
  return {period:q.period,points,multiplier:[mr,mi]};
}
// parameter planes: the orbit of the plane's distinguished point for the parameter (re, im), in dynamical coordinates;
// null where the plane follows several inequivalent orbits (elliptic: three critical values)
const SEED_LABELS={logarithm:"fixed probe 1, starting at f(1) = c",logsquared:"orbit of the critical value c (critical point 1)",competinglogs:'Fixed probe 1',breathingchirp:'Fixed probe 1',inversechirp:'Fixed probe 1',exponentialchirp:'Fixed probe 1',scalecollision:'Fixed probe 1',logsine:"orbit of critical value c + 1",logchirp:"orbit of critical value c + 1",laurent:'principal critical point or fixed probe 1 if no finite critical point',expinversion:'orbit of the finite asymptotic value c',feignewton:"Fixed probe 0.1 + 0.04i",moonshine:'Selected Moonshine start',sine:'orbit of the critical value λ',tangent:'orbit of the asymptotic value iλ',mcmullen:'orbit of the free critical point',newton:'orbit of the free critical point 0',
  general:'fixed probe 0',anti:'orbit of the critical point 0',cubic:'orbit of a critical value',composition:'orbit of the fixed probe 0',rational:'orbit of the critical point 0',joukowski:'orbit of the critical point +1 (critical value c + 2)',ikeda:'orbit of the zero-field probe',henon:'orbit of the initial state (0, w), z coordinate'};
function distinguishedOrbit(c,re,im,count=200){
  const s=SPACES[c.fractal]; if(!s||s.kind!=='parameter'||!SEED_LABELS[s.family]) return null;
  const dyn=dynamicalConfig(c,C(re,im)), P=workerParams(dyn.fractal,dyn.fk,{maxIt:count});
  K.familySetParam(P,re,im);
  if(P.degenerate) return {label:SEED_LABELS[s.family]+' (degenerate parameter)',points:[]};
  const x=s.family==='henon'?0:P.sx, y=s.family==='henon'?0:P.sy;
  return {label:P.cSlice?'Principal critical orbit (c-plane)':SEED_LABELS[s.family],points:K.familyOrbit(P,x,y,count)};
}
function moonDisk(x,y){
  const d=x*x+(y+1)**2;
  return [(x*x+y*y-1)/d,-2*x/d];
}
function orbit(c,re,im,count=200){
  const s=SPACES[c.fractal]; if(!s||s.kind!=='dynamical') return [];
  const r=returnOf(c);
  if(r){   // the orbit of G in its own plane: every N-th native point, mapped to w
    const P=workerParams(s.id,c.fk), [x,y]=fromReturn(r,re,im), z=K.familyOrbit(P,x,y,Math.min(count,Math.max(2,Math.floor(20000/r.period)))*r.period), pts=[re,im];
    for(let k=r.period;2*k+1<z.length;k+=r.period) pts.push(...toReturn(r,z[2*k],z[2*k+1]));
    return pts;
  }
  const P=workerParams(s.id,c.fk);
  if(s.id==='composition'&&c.relativeBranch)[re,im]=K.relativeLift(re,im,c.relativeBranch);
  if(P.disk){
    if(re*re+im*im>=1)return [];
    [re,im]=K.moonLift(re,im);
  }
  const pts=K.familyOrbit(P,re,im,count);
  if(P.disk)for(let i=0;i<pts.length;i+=2){
    if(pts[i+1]<=0){pts.length=i;break;}
    [pts[i],pts[i+1]]=moonDisk(pts[i],pts[i+1]);
  }
  if(s.id==='composition'&&c.relativeBranch)for(let i=0;i<pts.length;i+=2)[pts[i],pts[i+1]]=K.relativeForward(pts[i],pts[i+1]);
  return pts;
}

/* ---------- album entries: recompute the stated property (single place that knows how) ---------- */
// check.type 'cycle': the listed points form a cycle (or one point returns after `period` steps) with the stated multiplier.
// check.type 'classify': the distinguished-orbit classifier at this parameter gives the stated state / period / route / step / root.
function verifyPreset(e){
  const c=e.check; if(!c) return {verified:null,detail:'no mathematical claim to check'};
  const fam=e.family, dyn=FAMILIES[fam].spaces.dynamical.id, fk=defaults(); fk[fam]=normalized(fam,e.params);
  const err=validate(fam,fk[fam]); if(err) return {verified:false,detail:err};
  if(c.type==='cycle'){
    const P=workerParams(dyn,fk), tol=c.tol||1e-12, pts=c.points;
    let z=pts[0], mr=1, mi=0; const per=c.period||pts.length;
    for(let k=0;k<per;k++){
      const q=K.familyEval(P,z.re,z.im); if(q.status) return {verified:false,detail:'evaluation failed at step '+(k+1)};
      if(q.anti) mi=-mi;
      const t=mr*q.d[0]-mi*q.d[1]; mi=mr*q.d[1]+mi*q.d[0]; mr=t;
      const next=pts.length>1?pts[(k+1)%pts.length]:k+1===per?pts[0]:null; z=C(q.f[0],q.f[1]);
      if(next&&Math.hypot(z.re-next.re,z.im-next.im)>tol*(1+cAbs(next))) return {verified:false,detail:'f(z'+k+') misses the next cycle point by '+Math.hypot(z.re-next.re,z.im-next.im).toExponential(2)};
    }
    const dm=Math.hypot(mr-c.multiplier.re,mi-c.multiplier.im);
    if(dm>Math.max(tol,1e-12)*(1+cAbs(c.multiplier))*10) return {verified:false,detail:'multiplier '+cText(C(mr,mi))+' differs from the stated value'};
    return {verified:true,detail:'cycle of length '+per+' closes to '+tol.toExponential(0)+'; multiplier '+cText(C(mr,mi))};
  }
  if(c.type==='classify'){
    const q=classifyPoint({fractal:c.space,fk,mode:SPACES[c.space].defaultLayer},fk[fam][paramKey(fam)].re,fk[fam][paramKey(fam)].im,4000);
    const P=workerParams(c.space,fk,{maxIt:4000}), out=K.sampleFamily(fk[fam][paramKey(fam)].re,fk[fam][paramKey(fam)].im,P,new Float64Array(20));
    const ok=out[4]===c.state&&(c.period==null||out[5]===c.period)&&(c.route==null||out[10]===c.route)&&(c.T==null||out[0]===c.T)&&(c.dest==null||out[10]===c.dest);
    return {verified:ok,detail:q.text};
  }
  return {verified:false,detail:'unknown check'};
}

/* ---------- markers (optional overlays; all off by default) ---------- */
const MARKERS={'branch-cut-preimage':'First preimage of branch cut','branch-points':'Branch points','branch-cut':'Branch cut','distinguished-start':'Distinguished orbit start',essential:'Essential singularity',preimages:'Preimages of the pin',attractors:'Attracting cycles from critical points','zeta-lines':'Critical line and strip','zeta-fixed':'Known fixed point',symmetry:'Symmetry axes',exceptional:'Exceptional parameters','critical-points':'Critical points','critical-values':'Critical values','asymptotic-values':'Asymptotic values',poles:'Poles',roots:'Roots','escape-circle':'Certified escape circle and trap disk',cell:'Fundamental cell',lattice:'Lattice points (poles)','half-periods':'Half-periods (critical points)',orbit:'Orbit of the pin','fixed-points':'Fixed points','local-disk':'Local series disk (|z| ≤ 2)'};
// points/segments inside the box [x0,x1]×[y0,y1] (world coordinates), capped
function markers(c,kind,box){
  const r=returnOf(c); if(!r) return nativeMarkers(c,kind,box);
  // the native features, drawn where they sit in the plane of G (w = (z − q)/s)
  const cs=box&&Number.isFinite(box.x0)?[[box.x0,box.y0],[box.x1,box.y0],[box.x0,box.y1],[box.x1,box.y1]].map(p=>fromReturn(r,...p)):null, out=1/cAbs(r.scale);
  const zbox=cs?{x0:Math.min(...cs.map(p=>p[0])),x1:Math.max(...cs.map(p=>p[0])),y0:Math.min(...cs.map(p=>p[1])),y1:Math.max(...cs.map(p=>p[1]))}:box;
  return nativeMarkers(c,kind,zbox).map(m=>{ const q={...m}; [q.x,q.y]=toReturn(r,m.x,m.y); if(m.segment) [q.x2,q.y2]=toReturn(r,m.x2,m.y2); if(m.circle) q.r=m.r*out; return q; });
}
function nativeMarkers(c,kind,box){
  const s=SPACES[c.fractal]; if(!s) return [];
  const fam=s.family, p=normalized(fam,c.fk?.[fam]), out=[], cap=400;
  if(SCALE_STUDIES.includes(fam)){
    if(s.kind==='parameter')return [];
    const slit=['competinglogs','breathingchirp','scalecollision'].includes(fam);
    if(kind==='distinguished-start')return [{x:1,y:0,label:'Fixed probe 1'}];
    if(slit&&kind==='branch-points')return [{x:0,y:0,label:'Logarithmic branch point 0'}];
    if(slit&&kind==='branch-cut')return [{segment:true,x:Math.min(-1,box?.x0??-1),y:0,x2:0,y2:0,label:'Excluded real branch cut'}];
    if(!slit&&kind==='essential')return [{x:0,y:0,label:'Essential singularity 0'}];
    if(kind==='critical-points'||kind==='critical-values'){
      const P=workerParams(s.id,c.fk), roots=[];
      if(fam==='breathingchirp')roots.push(1,Math.exp(-Math.PI/2),Math.exp(Math.PI/2));
      if(fam==='inversechirp')roots.push(2/Math.PI,2/(3*Math.PI));
      if(fam==='exponentialchirp')roots.push(1/Math.log(Math.PI/2),1/Math.log(3*Math.PI/2));
      // Selected positive real critical roots; no claim of a complete complex critical set.
      for(let [a,b] of fam==='competinglogs'?[[.27,.29],[3.4,3.6]]:fam==='scalecollision'?[[.47,.49],[2.2,2.3]]:[]){
        const d=x=>K.familyEval(P,x,0).d[0];let da=d(a);
        if(da*d(b)>0)continue;
        for(let k=0;k<48;k++){const m=(a+b)/2,dm=d(m);if(da*dm>0){a=m;da=dm;}else b=m;}
        roots.push((a+b)/2);
      }
      return roots.map(q=>{const z=kind==='critical-points'?[q,0]:K.familyEval(P,q,0).f;return {x:z[0],y:z[1],label:kind==='critical-points'?'Selected critical point':'Selected critical value'};});
    }
    return [];
  }
  if(['logsine','logchirp','logarithm','logsquared'].includes(fam)){
    if(s.kind==='parameter')return [];
    if(kind==='branch-points')return [{x:0,y:0,label:'Logarithmic branch point 0'}];
    if(kind==='branch-cut')return [{segment:true,x:Math.min(-1,box?.x0??-1),y:0,x2:0,y2:0,label:'Excluded real branch cut'}];
    if((fam==='logarithm'||fam==='logsquared')&&kind==='branch-cut-preimage'){
      // f(z) belongs to the excluded real half-line. These are first-step
      // preimages, not external rays or poles; curves are sampled for display.
      const cr=p.c.re,ci=p.c.im,limit=2*Math.max(1,Math.hypot(Math.max(Math.abs(box?.x0??-5),Math.abs(box?.x1??5)),Math.max(Math.abs(box?.y0??-5),Math.abs(box?.y1??5))));
      const label='First preimage of branch cut';
      const segment=(x,y,x2,y2)=>{if([x,y,x2,y2].every(Number.isFinite))out.push({segment:true,x,y,x2,y2,label});};
      if(fam==='logarithm'){
        if(Math.abs(ci)<Math.PI){const r=Math.exp(Math.min(-cr,Math.log(limit)));if(r>0)segment(0,0,r*Math.cos(ci),-r*Math.sin(ci));}
        return out;
      }
      // With z = exp(u+iθ), require 2uθ+Im(c)=0 and
      // u²−θ²+Re(c)≤0. For real c the components are a ray interval and arcs.
      if(ci===0&&cr<=0){
        const t=Math.sqrt(-cr),lo=Math.exp(-t),hi=Math.exp(Math.min(t,Math.log(limit)));
        if(lo<=hi&&lo!==hi)segment(lo,0,hi,0);
      }
      const h=Math.hypot(cr,ci),start=ci===0?Math.sqrt(Math.max(0,cr)):cr<0?Math.abs(ci)/Math.sqrt(2)/Math.sqrt(h-cr):Math.sqrt(cr/2+h/2);
      if(start<Math.PI)for(const sign of [-1,1]){
        let previous=null;
        for(let k=0;k<=128;k++){
          const theta=sign*(Math.max(start,ci===0?0:Number.EPSILON)+(Math.PI-Math.max(start,ci===0?0:Number.EPSILON))*k/128);
          const u=ci===0?0:-ci/(2*theta),r=Math.exp(u);
          if(!Number.isFinite(r)||r>limit||r===0){previous=null;continue;}
          const pt=[r*Math.cos(theta),r*Math.sin(theta)];
          if(previous)segment(...previous,...pt);
          previous=pt;
        }
      }
      return out;
    }
    if(fam==='logarithm')return [];
    if(fam==='logsquared'){
      if(kind==='critical-points')return [{x:1,y:0,label:'Critical point 1'}];
      if(kind==='critical-values')return [{x:p.c.re,y:p.c.im,label:'Critical value c'}];
      return [];
    }
    if(kind==='critical-values')return (fam==='logchirp'?[-1,0,1]:[-1,1]).map(k=>({x:p.c.re+k,y:p.c.im,label:'Critical value c '+(k===0?'':k>0?'+ 1':'− 1')}));
    if(kind!=='critical-points')return [];
    const lo=Math.max(Number.MIN_VALUE,box?.x0??0),hi=box?.x1??10;
    // Omit unresolved subpixel points approaching the branch point.
    const resolution=Math.max(Number.MIN_VALUE,((box?.x1??10)-(box?.x0??0))/1000);
    const push=(x,y)=>{if(out.length<cap&&x>=(box?.x0??-Infinity)&&x<=hi&&y>=(box?.y0??-Infinity)&&y<=(box?.y1??Infinity))out.push({x,y,label:'Critical point'});};
    if(fam==='logsine'){
      if(hi>0)for(let k=Math.ceil((Math.log(Math.max(lo,resolution))-Math.PI/2)/Math.PI);k<=(Math.log(hi)-Math.PI/2)/Math.PI&&out.length<cap;k++)push(Math.exp(Math.PI/2+k*Math.PI),0);
    }else{
      push(1,0);
      for(let k=-3;k<0;k++){const t=Math.sqrt(-Math.PI/2-k*Math.PI);push(Math.cos(t),Math.sin(t));push(Math.cos(t),-Math.sin(t));}
      if(hi>0)for(const sign of [-1,1]){
        const a=Math.log(Math.max(lo,resolution)),b=Math.log(hi);
        const from=Math.max(0,Math.ceil(((sign>0?Math.max(0,a):Math.max(0,-b))**2-Math.PI/2)/Math.PI));
        const to=Math.floor(((sign>0?Math.max(0,b):Math.max(0,-a))**2-Math.PI/2)/Math.PI);
        for(let k=from;k<=to&&out.length<cap;k++)push(Math.exp(sign*Math.sqrt(Math.PI/2+k*Math.PI)),0);
      }
    }
    return out;
  }
  if(fam==='general'){
    if(s.kind==='parameter')return [{x:0,y:0,label:'Zero coefficient'}];
    const {solve,deriv,evalp}=K.poly,a=p.coeff.slice();
    while(a.length>1&&!Math.hypot(...a.at(-1)))a.pop();
    if(kind==='attractors'){
      for(const [x,y] of solve(deriv(a))){
        const cycle=selectedCycle({...c,renorm:null},x,y,500);
        if(cycle)for(const [u,v] of cycle.points)out.push({x:u,y:v,label:'Attracting period '+cycle.period});
      }
      return out;
    }
    if(kind==='preimages'){
      const z=box?.target;if(!z)return [];
      a[0]=[a[0][0]-z.re,a[0][1]-z.im];
    }else if(kind==='fixed-points'){
      if(a.length<2)a.push([0,0]);
      a[1]=[a[1][0]-1,a[1][1]];
      while(a.length>1&&!Math.hypot(...a.at(-1)))a.pop();
    }
    return solve(['roots','fixed-points','preimages'].includes(kind)?a:deriv(a)).map(([x,y],i)=>{
      if(kind==='critical-values')[x,y]=evalp(a,x,y);
      return {x,y,label:kind+' '+(i+1)};
    });
  }
  if(fam==='moonshine'){
    if(kind==='exceptional'&&s.kind==='parameter')
      return [[0,'Triangular'],[744,'Moonshine'],[1728,'Square'],[-3375,'Heegner 7'],[8000,'Heegner 2'],[-32768,'Heegner 11'],[-884736,'Heegner 19'],[-(960**3),'Heegner 43'],[-(5280**3),'Heegner 67'],[-(640320**3),'Heegner 163']].map(([x,label])=>({x,y:0,label}));
    const project=m=>{
      if(p.chart==='disk')[m.x,m.y]=moonDisk(m.x,m.y);
      return m;
    };
    if(kind==='exceptional')return [{x:0,y:1,label:'Square'},{x:.5,y:Math.sqrt(.75),label:'Triangular'},{x:-.5,y:Math.sqrt(.75),label:'Triangular'}].map(project);
    if(kind==='critical-points')return [.597031126966957,.40404584854966634].map(y=>({x:.5,y,label:'Free critical point'})).map(project);
    return [];
  }
  if(fam==='feignewton'){
    if(kind==='exceptional')return [{x:1,y:0,label:'Ordinary Newton'},{x:0,y:0,label:'Identity'}];
    if(kind==='poles'&&(p.lambda.re||p.lambda.im))return [{x:0,y:0,label:'Pole at g₂′(0) = 0'}];
    return [];
  }
  const grid=(x0,dx,y,label)=>{ const k0=Math.ceil((box.x0-x0)/dx), k1=Math.floor((box.x1-x0)/dx); for(let k=k0;k<=k1&&out.length<cap;k++) out.push({x:x0+k*dx,y,label}); };
  if(s.kind==='parameter'){
    const big=1e3;
    // λ ↦ λ̄ (real coefficients) and λ ↦ −λ (f₋λ = −f_λ, −z commutes with the odd map, so f₋λ² = f_λ²): same fates, periods may differ
    if(kind==='symmetry'&&(fam==='sine'||fam==='tangent')) out.push({segment:true,x:-big,y:0,x2:big,y2:0,label:'λ ↦ λ̄'},{segment:true,x:0,y:-big,x2:0,y2:big,label:'λ ↦ −λ̄'});
    if(kind==='exceptional'){
      if(fam==='expinversion'&&(p.lambda.re||p.lambda.im))out.push({x:0,y:0,label:'c = 0 · asymptotic value at singularity'});
      if(fam==='joukowski'){
        if(p.n===1)out.push({x:0,y:0,label:'c = 0 · two parabolic directions'},{x:-1,y:0,label:'+1 superattracting fixed point'},{x:1,y:0,label:'−1 superattracting fixed point'});
        else for(let j=0;j<2*p.n;j++){const t=Math.PI*j/p.n;out.push({x:Math.cos(t)-2*(j%2?-1:1),y:Math.sin(t),label:'Superattracting fixed point · critical '+j});}
      }
      if(fam==='rational'){const m=p.b.re*p.b.re+p.b.im*p.b.im;if(m)out.push({x:p.b.re/m,y:-p.b.im/m,label:'bc = 1 · degree drop'});}
      if(fam==='composition') out.push({x:0,y:0,label:'a = 0 · exp(2z)'},{x:1,y:0,label:'a = 1 · exp(z²)'});
      if(fam==='anti'||fam==='cubic') out.push({x:0,y:0,label:'parameter 0'});
      if(fam==='newton') out.push({x:0,y:0,label:'λ = 0 · double root −½'},{x:1.5,y:0,label:'λ = 3/2 · double root 1'},{x:-1.5,y:0,label:'λ = −3/2 · double root 1'});
      if(fam==='tangent'||fam==='sine') out.push({x:0,y:0,label:'λ = 0 · constant map'});
      if(fam==='mcmullen'&&p.slice!=='c') out.push({x:0,y:0,label:'λ = 0 · zⁿ (no free critical points)'});
      if(fam==='elliptic'){ const E=ellipticParams(p); E.e.forEach((e,j)=>out.push({x:-e.re,y:-e.im,label:'c = −e'+'₁₂₃'[j]+': critical value at a pole'})); }
    }
    return out;
  }
  if(isUfp(fam)) return ufpMarkers(c,kind,box,p);
  const lam=p.lambda;
  if(fam==='expinversion'&&(lam.re||lam.im)){
    if(kind==='essential')out.push({x:0,y:0,label:'Essential singularity (undefined)'});
    if(kind==='asymptotic-values')out.push({x:p.c.re,y:p.c.im,label:'Asymptotic value c'});
  }
  if(fam==='laurent'){
    if(s.kind!=='dynamical')return out;
    const a=cAbs(p.a),b=cAbs(p.b),P=workerParams(s.id,c.fk);
    if(kind==='poles'&&b>0)out.push({x:0,y:0,label:'Pole 0'});
    if(kind==='distinguished-start')out.push({x:P.sx,y:P.sy,label:a>0&&(b>0||p.n>1)?'Principal critical orbit start':'Fixed probe 1'});
    if(kind==='critical-points'||kind==='critical-values'){
      const pts=[];
      if(a>0&&b>0){const k=p.n+p.m;for(let j=0;j<k;j++){const t=TAU*j/k,co=Math.cos(t),si=Math.sin(t);pts.push([co*P.sx-si*P.sy,si*P.sx+co*P.sy]);}}
      else if(a>0&&p.n>1&&!b)pts.push([0,0]);
      const gcd=(u,v)=>v?gcd(v,u%v):u;
      const count=kind==='critical-values'&&a>0&&b>0?(p.n+p.m)/gcd(p.n,p.m):pts.length;
      for(const [x,y] of pts.slice(0,count)){const q=kind==='critical-points'?{status:0,f:[x,y]}:K.familyEval(P,x,y);if(!q.status&&q.f.every(Number.isFinite))out.push({x:q.f[0],y:q.f[1],label:kind==='critical-points'?'Critical point':'Critical value'});}
    }
    if(kind==='roots'){
      // Clear the denominator only when there is a genuine pole.
      const m=b?p.m:0,n=a?p.n:0,k=n+m,A=Array.from({length:k+1},()=>[0,0]);
      if(!a&&!b)return out;A[k][0]+=p.a.re;A[k][1]+=p.a.im;A[m][0]+=p.c.re;A[m][1]+=p.c.im;if(b){A[0][0]+=p.b.re;A[0][1]+=p.b.im;}
      while(A.length>1&&!Math.hypot(...A.at(-1)))A.pop();
      if(A.length>1)for(const [x,y] of K.poly.solve(A)){if(b&&x===0&&y===0)continue;const q=K.familyEval(P,x,y);if(!q.status&&Math.hypot(...q.f)<1e-7*(1+cAbs(p.c)))out.push({x,y,label:'Numerical zero'});}
    }
    return out;
  }
  if(fam==='joukowski'){
    if(kind==='critical-points'&&p.n===1)out.push({x:1,y:0,label:'+1'},{x:-1,y:0,label:'−1'});
    else if(kind==='critical-points')for(let j=0;j<2*p.n;j++){const t=Math.PI*j/p.n;out.push({x:Math.cos(t),y:Math.sin(t),label:p.n===1?(j?'−1':'+1'):'Critical '+j+' → c '+(j%2?'−':'+')+' 2'});}
    if(kind==='critical-values')out.push({x:p.c.re+2,y:p.c.im,label:'c + 2'},{x:p.c.re-2,y:p.c.im,label:'c − 2'});
    if(kind==='poles')out.push({x:0,y:0,label:'pole 0 → ∞'});
    if(kind==='fixed-points'&&p.n===1&&cAbs(p.c)){const z=cdiv(C(-1),p.c);out.push({x:z.re,y:z.im,label:'finite fixed point −1/c'});}
    if(kind==='fixed-points'&&p.n>1){const a=Array.from({length:2*p.n+1},()=>[0,0]);a[0]=a[2*p.n]=[1,0];a[p.n]=[p.c.re,p.c.im];a[p.n+1]=[-1,0];for(const [x,y] of K.poly.solve(a))out.push({x,y,label:'Finite fixed point'});}
  }
  if(fam==='rational'){
    const P=workerParams(s.id,c.fk);
    if(!P.degenerate){
      if(kind==='critical-points')out.push({x:0,y:0,label:'critical point 0'});
      if(kind==='critical-values'){out.push({x:p.c.re,y:p.c.im,label:'critical value c'});const m=P.br*P.br+P.bi*P.bi;if(m)out.push({x:P.br/m,y:-P.bi/m,label:'critical value 1/b'});}
      if(kind==='poles'&&(P.br||P.bi))out.push({x:P.px,y:P.py,label:'pole'},{x:-P.px,y:-P.py,label:'pole'});
    }
  }
  if(fam==='zeta'){
    if(kind==='poles')out.push({x:1,y:0,label:'ζ pole'});
    if(kind==='roots'){for(let n=1;n<=4;n++)out.push({x:-2*n,y:0,label:'trivial zero'});for(const t of [14.1347251417347,21.0220396387716,25.0108575801457,30.4248761258595,32.9350615877392])for(const sign of [-1,1])out.push({x:.5,y:sign*t,label:'ζ zero'});}
    if(kind==='zeta-fixed')out.push({x:-0.2959050055752,y:0,label:'Attracting fixed point'});
    if(kind==='zeta-lines')for(const x of [0,.5,1])out.push({segment:true,x,y:-128,x2:x,y2:128,label:x===.5?'Critical line':'Critical strip boundary'});
  }
  if(fam==='anti'){
    if(kind==='critical-points') out.push({x:0,y:0,label:'critical point 0'});
    if(kind==='critical-values') out.push({x:p.c.re,y:p.c.im,label:'critical value c'});
  }
  if(fam==='cubic'){
    const P=workerParams(s.id,c.fk);
    if(kind==='critical-points') out.push({x:P.cx,y:P.cy,label:'critical point'},{x:-P.cx,y:-P.cy,label:'critical point'});
    if(kind==='critical-values') out.push({x:P.sx,y:P.sy,label:'critical value'},{x:-P.sx,y:-P.sy,label:'critical value'});
  }
  if(fam==='sine'){
    if(kind==='critical-points') grid(Math.PI/2,Math.PI,0,'critical point π/2 + kπ');
    if(kind==='critical-values') out.push({x:lam.re,y:lam.im,label:'λ'},{x:-lam.re,y:-lam.im,label:'−λ'});
  }
  if(fam==='tangent'){
    if(kind==='poles') grid(Math.PI/2,Math.PI,0,'pole');
    if(kind==='asymptotic-values') out.push({x:-lam.im,y:lam.re,label:'iλ'},{x:lam.im,y:-lam.re,label:'−iλ'});
  }
  if(fam==='mcmullen'){
    const P=workerParams(s.id,c.fk);
    if(kind==='poles'&&cAbs(lam)>0) out.push({x:0,y:0,label:'pole z = 0'});
    if(kind==='critical-points'||kind==='critical-values'){ const k=p.n+p.m; if(cAbs(lam)>0){ K.familySetParam(P,P.lr0,P.li0); for(let j=0;j<k;j++){ const w=cexpi(TAU*j/k), z=cmul(w,C(P.sx,P.sy)); if(kind==='critical-points') out.push({x:z.re,y:z.im,label:'critical point'}); else { const v=K.familyEval(P,z.re,z.im); out.push({x:v.f[0],y:v.f[1],label:'critical value'}); } } } }
    if(p.slice==='c'&&!cAbs(lam)&&(kind==='critical-points'||kind==='critical-values'))out.push({x:kind==='critical-points'?0:p.c.re,y:kind==='critical-points'?0:p.c.im,label:kind==='critical-points'?'critical point':'critical value'});
    if(kind==='escape-circle') out.push({circle:true,x:0,y:0,r:P.R,label:'|z| = R (certified escape)'},{circle:true,x:0,y:0,r:P.rho,label:'|z| = ρ (certified trap disk)'});
  }
  if(fam==='newton'){
    const P=workerParams(s.id,c.fk);
    if(kind==='roots') for(let j=0;j<3;j++) out.push({x:P.rx[j],y:P.ry[j],label:'r'+'₁₂₃'[j]});
    if(kind==='poles') for(let j=0;j<P.npole;j++) out.push({x:P.px[j],y:P.py[j],label:'pole (p′ = 0)'});
    if(kind==='critical-points') out.push({x:0,y:0,label:'free critical point 0'});
  }
  if(fam==='elliptic'){
    const E=ellipticParams(p), w1=E.omega, w2=cmul(E.omega,E.tau);
    // lattice points a ω₁ + b ω₂ visible in the box
    const corners=[[box.x0,box.y0],[box.x1,box.y0],[box.x0,box.y1],[box.x1,box.y1]].map(([x,y])=>{ const u=cdiv(C(x,y),w1), b=u.im/E.tau.im, a=u.re-b*E.tau.re; return [a,b]; });
    const A0=Math.floor(Math.min(...corners.map(q=>q[0])))-1, A1=Math.ceil(Math.max(...corners.map(q=>q[0])))+1, B0=Math.floor(Math.min(...corners.map(q=>q[1])))-1, B1=Math.ceil(Math.max(...corners.map(q=>q[1])))+1;
    if((A1-A0)*(B1-B0)>4*cap) return out;
    const pt=(a,b)=>C(a*w1.re+b*w2.re,a*w1.im+b*w2.im);
    for(let a=A0;a<=A1;a++) for(let b=B0;b<=B1;b++){
      if(kind==='lattice'){ const z=pt(a,b); out.push({x:z.re,y:z.im,label:'pole (lattice point)'}); }
      if(kind==='half-periods') for(const [da,db,j] of [[.5,0,1],[0,.5,2],[.5,.5,3]]){ const z=pt(a+da,b+db); out.push({x:z.re,y:z.im,label:'critical point ω'+'₁₂₃'[j-1]+'/2 + period'}); }
    }
    if(kind==='cell'){ const o=C(0,0), a=w1, b=w2, ab=C(w1.re+w2.re,w1.im+w2.im); out.push({segment:true,x:o.re,y:o.im,x2:a.re,y2:a.im},{segment:true,x:a.re,y:a.im,x2:ab.re,y2:ab.im},{segment:true,x:ab.re,y:ab.im,x2:b.re,y2:b.im},{segment:true,x:b.re,y:b.im,x2:o.re,y2:o.im}); }
  }
  return out;
}

/* ---------- universal fixed points: special points (numerically located with the continued function) ---------- */
const ufpCache=new Map();
function ufpParams(fam,mode='native',maxIt=4000){ return workerParams(FAMILIES[fam].spaces.dynamical.id,{[fam]:{mode}},{maxIt}); }
// g, g′ at one point by continuation (native function, independent of the mode); null where unresolved
function ufpEvaluate(fam,re,im,maxIt=4000){ const P=ufpParams(fam,'native',maxIt); P.uwork=Math.max(64,4*maxIt); return K.ufpEvaluate(P,re,im); }
// zeros of g′ in a box: Newton from a seed grid, g″ by central differences of the continued g′; deduplicated and verified
function ufpCriticalPoints(fam,box,seeds=12){
  const key=fam+JSON.stringify([box.x0,box.y0,box.x1,box.y1].map(v=>+v.toPrecision(6)),seeds); if(ufpCache.has(key)) return ufpCache.get(key);
  const P=ufpParams(fam,'native',1000), ev=(x,y)=>{ const q=K.ufpEvaluate(P,x,y); return q.ok?q:null; }, out=[{x:0,y:0,label:ufpUnrestricted(fam)?'critical point 0 (order '+ufpModel(fam).criticalDegree+') · finite polynomial':'critical point 0 (degree 2, unique in W)'}];
  for(let a=0;a<seeds;a++) for(let b=0;b<seeds;b++){
    let x=box.x0+(box.x1-box.x0)*(a+.5)/seeds, y=box.y0+(box.y1-box.y0)*(b+.5)/seeds, ok=false;
    for(let it=0;it<40;it++){
      const q=ev(x,y); if(!q) break; const h=1e-6*Math.max(1,Math.hypot(x,y)), p1=ev(x+h,y), m1=ev(x-h,y); if(!p1||!m1) break;
      const sr=(p1.derivative[0]-m1.derivative[0])/(2*h), si=(p1.derivative[1]-m1.derivative[1])/(2*h), den=sr*sr+si*si; if(!(den>0)) break;
      const [dr,di]=q.derivative, stx=(dr*sr+di*si)/den, sty=(di*sr-dr*si)/den; x-=stx; y-=sty;
      if(Math.hypot(stx,sty)<1e-12*(1+Math.hypot(x,y))){ ok=true; break; }
    }
    if(!ok||x<box.x0||x>box.x1||y<box.y0||y>box.y1) continue;
    const q=ev(x,y); if(!q||Math.hypot(...q.derivative)>1e-7*(1+Math.hypot(...q.value))) continue;
    if(out.some(r=>Math.hypot(r.x-x,r.y-y)<1e-6*(1+Math.hypot(x,y)))) continue;
    out.push({x,y,label:'critical point g′ = 0 · g = '+zText(...q.value)+(ufpUnrestricted(fam)?' · finite polynomial':'')});
    if(out.length>=200) break;
  }
  if(ufpCache.size>32) ufpCache.clear(); ufpCache.set(key,out); return out;
}
// fixed points by Newton: scaled map g(λz) (x₀, attracting, multiplier −λ) and g itself (x*, repelling)
function ufpFixedPoints(fam){
  const key=fam+':fixed'; if(ufpCache.has(key)) return ufpCache.get(key);
  const m=ufpModel(fam), P=ufpParams(fam,'native',1000), res=[];
  for(const [scaled,start] of [[true,0.83],[false,0.55]]){
    let x=start, y=0, ok=false, mu=null; const s=scaled?m.lambda:1;
    for(let it=0;it<60;it++){ const q=K.ufpEvaluate(P,s*x,s*y); if(!q.ok) break; const fr=q.value[0]-x, fi=q.value[1]-y, dr=s*q.derivative[0]-1, di=s*q.derivative[1], den=dr*dr+di*di;
      const stx=(fr*dr+fi*di)/den, sty=(fi*dr-fr*di)/den; x-=stx; y-=sty; if(Math.hypot(stx,sty)<1e-15){ ok=true; break; } }
    if(ok){ const q=K.ufpEvaluate(P,s*x,s*y); mu=[s*q.derivative[0],s*q.derivative[1]]; res.push({scaled,x,y,mu}); }
  }
  ufpCache.set(key,res); return res;
}
// unrestricted models: fixed points of the active map F(z) = g(σz) (σ = 1 native, 1/α scaled) in a box, Newton from a seed grid
function ufpFixedPointsIn(fam,scaled,box,seeds=10){
  const key=fam+':fixed:'+scaled+JSON.stringify([box.x0,box.y0,box.x1,box.y1].map(v=>+v.toPrecision(6))); if(ufpCache.has(key)) return ufpCache.get(key);
  const m=ufpModel(fam), P=ufpParams(fam,'native',1000), sr=scaled?m.sigma.re:1, si=scaled?m.sigma.im:0, res=[];
  const F=(x,y)=>{ const q=K.ufpEvaluate(P,sr*x-si*y,sr*y+si*x); if(!q.ok) return null; return {f:q.value,d:[sr*q.derivative[0]-si*q.derivative[1],sr*q.derivative[1]+si*q.derivative[0]]}; };
  for(let a=0;a<seeds;a++) for(let b=0;b<seeds;b++){
    let x=box.x0+(box.x1-box.x0)*(a+.5)/seeds, y=box.y0+(box.y1-box.y0)*(b+.5)/seeds, ok=false;
    for(let it=0;it<50;it++){ const q=F(x,y); if(!q) break; const fr=q.f[0]-x, fi=q.f[1]-y, dr=q.d[0]-1, di=q.d[1], den=dr*dr+di*di; if(!(den>0)) break;
      const stx=(fr*dr+fi*di)/den, sty=(fi*dr-fr*di)/den; x-=stx; y-=sty; if(Math.hypot(stx,sty)<1e-14*(1+Math.hypot(x,y))){ ok=true; break; } }
    if(!ok||x<box.x0||x>box.x1||y<box.y0||y>box.y1||res.some(r=>Math.hypot(r.x-x,r.y-y)<1e-7*(1+Math.hypot(x,y)))) continue;
    const q=F(x,y); res.push({scaled,x,y,mu:q.d}); if(res.length>=60) break;
  }
  if(ufpCache.size>32) ufpCache.clear(); ufpCache.set(key,res); return res;
}
function ufpMarkers(c,kind,box,p){
  const s=SPACES[c.fractal], fam=s.family, m=ufpModel(fam), out=[];
  if(m.evaluation==='unrestricted'){   // complex σ = 1/α in scaled mode: critical points of g(σz) are raw critical points divided by σ
    if(kind==='fixed-points') return ufpFixedPointsIn(fam,p.mode==='scaled',box).map(f=>{ const mu=Math.hypot(f.mu[0],f.mu[1]); return {x:f.x,y:f.y,label:'fixed point of '+(f.scaled?'g(z/α)':'g')+' · |μ| = '+(+mu.toPrecision(6))+(mu<1?' (attracting)':mu>1?' (repelling)':'')+' · finite polynomial'}; });
    if(kind==='critical-points'){
      const sr=p.mode==='scaled'?m.sigma.re:1, si=p.mode==='scaled'?m.sigma.im:0, cs=[[box.x0,box.y0],[box.x1,box.y0],[box.x0,box.y1],[box.x1,box.y1]].map(([x,y])=>[sr*x-si*y,sr*y+si*x]);
      const raw={x0:Math.min(...cs.map(q=>q[0])),x1:Math.max(...cs.map(q=>q[0])),y0:Math.min(...cs.map(q=>q[1])),y1:Math.max(...cs.map(q=>q[1]))}, den=sr*sr+si*si;
      return ufpCriticalPoints(fam,raw).map(q=>({...q,x:(q.x*sr+q.y*si)/den,y:(q.y*sr-q.x*si)/den,label:p.mode==='scaled'?q.label.replace('g′ = 0 · g =','g′(z/α) = 0 · g(z/α) =')+' · scaled map':q.label})).filter(q=>q.x>=box.x0&&q.x<=box.x1&&q.y>=box.y0&&q.y<=box.y1);
    }
    return out;
  }
  if(kind==='local-disk'){ out.push({circle:true,x:0,y:0,r:m.series.localRadius,label:'local series disk |z| = '+m.series.localRadius}); if(p.mode==='scaled') out.push({circle:true,x:0,y:0,r:m.series.localRadius/m.lambda,label:'|λz| = '+m.series.localRadius}); }
  if(kind==='fixed-points') for(const f of ufpFixedPoints(fam)) if(f.scaled===(p.mode==='scaled')) out.push({x:f.x,y:f.y,label:(f.scaled?'x₀ = g(λx₀), first zero of g · attracting, μ = ':'fixed point of g · repelling, μ = ')+(+f.mu[0].toPrecision(8))});
  if(kind==='critical-points'){
    // Critical points of the selected map F(z)=g(s z) occur at raw critical points divided by s.
    const scale=p.mode==='scaled'?m.lambda:1, raw={x0:box.x0*scale,x1:box.x1*scale,y0:box.y0*scale,y1:box.y1*scale};
    return ufpCriticalPoints(fam,raw).map(q=>({...q,x:q.x/scale,y:q.y/scale,label:p.mode==='scaled'?q.label.replace('g′ = 0 · g =','g′(λz) = 0 · g(λz) =')+' · scaled map':q.label})).filter(q=>q.x>=box.x0&&q.x<=box.x1&&q.y>=box.y0&&q.y<=box.y1);
  }
  return out;
}

/* ---------- colour: numbers to pixels (shared by the Lab, the lens, the album and the thumbnail generator) ---------- */
const BLACK=0xFF000000;
const rgb=(r,g,b)=>(BLACK|((b&255)<<16)|((g&255)<<8)|(r&255))>>>0;
function hsv(h,s,v){ const f=n=>{ const k=(n+h/60)%6; return Math.round(255*(v-v*s*Math.max(0,Math.min(k,4-k,1)))); }; return [f(5),f(3),f(1)]; }
function rangeOf(N,get,lo,hi){
  const step=Math.max(1,Math.floor(N/40000)), buf=new Float32Array(Math.ceil(N/step)+1); let n=0;
  for(let i=0;i<N;i+=step){ const v=get(i); if(v===v&&v!==Infinity&&v!==-Infinity) buf[n++]=v; }
  if(!n) return [0,1];
  const a=buf.subarray(0,n).sort(), r=[a[Math.min(n-1,Math.floor(n*lo))],a[Math.min(n-1,Math.floor(n*hi))]];
  if(!(r[1]>r[0])) r[1]=r[0]+1e-9; return r;
}
function ramp(stops){ const n=1024, lut=new Uint32Array(n), m=stops.length-1; for(let i=0;i<n;i++){ const t=i/(n-1)*m, k=Math.min(m-1,Math.floor(t)), f=t-k, a=stops[k], b=stops[k+1]; lut[i]=rgb(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f); } return lut; }
const DEFAULT_SEQ=ramp([[0,7,30],[32,18,110],[190,40,90],[255,140,30],[255,240,180]]);
const DEFAULT_CYC=(()=>{ const st=[[0,7,30],[32,18,110],[190,40,90],[255,140,30],[255,240,180],[90,30,140],[0,7,30]], n=1024, lut=new Uint32Array(n), m=st.length-1; for(let i=0;i<n;i++){ const t=i/n*m, k=Math.min(m-1,Math.floor(t)), f=t-k, a=st[k], b=st[k+1]; lut[i]=rgb(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f); } return lut; })();
const DIVERGE=ramp([[35,85,200],[30,30,35],[245,125,45]]);
const periodHue=p=>(p===1?0.13:(0.58+0.381966*(p-2))%1)*360;
const ROOT_RGB=[[255,200,90],[60,200,190],[225,80,190]];
// L: {W,H,T,F,S,K,Pd,X,Y,nch}. Returns {o:Uint32Array, rng}.
const RATE_LIMIT=Math.LN2;
function fixedRateColor(v){
  if(Number.isNaN(v)||v===Infinity)return BLACK;
  const t=Math.max(-1,Math.min(1,v/RATE_LIMIT)), a=[30,30,35], b=t<0?[35,85,200]:[245,125,45];
  return rgb(...a.map((x,i)=>Math.round(x+Math.abs(t)*(b[i]-x))));
}
function colorize(L,mode,pal={}){
  const {W,H,T,S,K:St,Pd,X,Y,nch}=L, N=W*H, o=new Uint32Array(N), Q=pal.seq||DEFAULT_SEQ, ch=(i,k)=>Y?Y[i*nch+k]:NaN;
  if(mode==='frate'){for(let i=0;i<N;i++)o[i]=fixedRateColor(ch(i,4));return {o,rng:[-RATE_LIMIT,RATE_LIMIT]};}
  if(mode==='fessentialphase'){
    for(let i=0;i<N;i++){
      const a=ch(i,5), l=ch(i,4);
      o[i]=Number.isFinite(a)&&Number.isFinite(l)?rgb(...hsv(360*((a/TAU+1)%1),.86,.72+.20*Math.cos(l)+.08*Math.cos(l/4))):BLACK;
    }
    return {o,rng:[-Math.PI,Math.PI]};
  }
  if(mode==='fjoukportrait'){
    for(let i=0;i<N;i++){
      const code=ch(i,5), a=code>>2,b=code&3;
      o[i]=a===3||b===3?rgb(221,80,156):a===1&&b===1?rgb(50,100,190):a===2&&b===1?rgb(255,154,67):a===1&&b===2?rgb(83,220,185):a===2&&b===2?rgb(155,105,225):rgb(100,111,128);
    }
    return {o,rng:[0,15]};
  }
  if(mode==='fjoukbasin'){
    for(let i=0;i<N;i++){
      const f=.35+.65*Math.exp(-T[i]/24);
      o[i]=St[i]===1?rgb(60*f,145*f,255*f):St[i]===2?rgb(255,155,69):St[i]===4?rgb(221,80,156):rgb(90,96,108);
    }
    return {o,rng:[0,1]};
  }
  if(mode==='fcriticalset'){
    for(let i=0;i<N;i++)o[i]=St[i]===2?rgb(83,220,185):St[i]===7?rgb(255,154,67):St[i]===1?rgb(38,94,175):rgb(100,111,128);
    return {o,rng:[0,1]};
  }
  const grey=k=>{ const c=STATE_RGB[k]||STATE_RGB[7]; return rgb(c[0],c[1],c[2]); };
  const seqPaint=(get,lo=.01,hi=.99,floor=Q[0])=>{ const r=rangeOf(N,get,lo,hi), k=1023/(r[1]-r[0]); for(let i=0;i<N;i++){ const v=get(i); if(v!==v){ o[i]=floor; continue; } const t=(v-r[0])*k; o[i]=Q[t<0?0:t>1023?1023:t|0]; } return r; };
  let rng=[0,1];
  if(mode==='hbasin'||mode==='htime'){
    for(let i=0;i<N;i++){
      if(St[i]!==2){o[i]=St[i]===1?BLACK:rgb(110,115,126);continue;}
      const v=mode==='hbasin'?1:0.23+0.77*Math.exp(-ch(i,1)/26);
      o[i]=ch(i,2)===1?rgb(46*v,158*v,255*v):rgb(255*v,145*v,46*v);
    }
  } else if(mode==='ftiles'){
    for(let i=0;i<N;i++){
      const t=ch(i,5),center=t>.75,d=center?t-1:t;
      const glow=Math.exp(-100*Math.max(0,d));
      o[i]=!Number.isFinite(t)?BLACK:center?rgb(180+70*glow,116+110*glow,40+120*glow):rgb(12+80*glow,32+160*glow,70+180*glow);
    }
  } else if(mode==='fgroot'||mode==='fmoon'||mode==='fsky'){
    for(let i=0;i<N;i++){
      const sky=mode==='fsky', k=St[i];
      if(sky?!Number.isFinite(ch(i,2)):k!==3){
        o[i]=sky||k===12?BLACK:k===5?rgb(7,17,44):k===4?rgb(237,104,154):k===2?rgb(248,246,255):rgb(43,43,57);continue;
      }
      const h=mode==='fgroot'?.52+.28*X[2*i]+.17*X[2*i+1]:sky?ch(i,2)/TAU+.58:.317*X[2*i]+.38*Math.log(X[2*i+1])+.21;
      const v=sky?.72+.2*Math.cos(2.8*ch(i,3))+.08*Math.cos(11*ch(i,3)):.32+.68*Math.exp(-.065*ch(i,1));
      o[i]=rgb(...hsv(360*(h-Math.floor(h)),.72,v));
    }
  } else if(HENON_LAYERS.includes(mode)){
    rng=mode==='fhenondust'?[-.1,.1]:[0,1];
    const strength=v=>Number.isFinite(v)?Math.min(1,Math.log1p(40*Math.max(0,v))/3):0;
    for(let i=0;i<N;i++){
      const f=ch(i,0),b=ch(i,1),p=ch(i,2),d=ch(i,5);
      if(mode==='fhenondust'){if(!Number.isFinite(d)){o[i]=BLACK;continue;}const v=Math.min(1,Math.log1p(1000*Math.abs(d))/4);o[i]=d>=0?rgb(15+225*v,14+105*v,24+35*v):rgb(15+30*v,14+190*v,24+225*v);continue;}
      if(mode==='fhenonproduct'){o[i]=Number.isFinite(p)?Q[Math.round(1023*strength(p))]:rgb(30,15,42);continue;}
      if(mode==='fhenonminus'&&!Number.isFinite(b)){o[i]=rgb(30,15,42);continue;}
      const u=mode==='fhenonminus'?0:strength(f),v=mode==='fhenonplus'?0:strength(b);
      o[i]=rgb(Math.min(255,15+240*v+60*u),Math.min(255,13+210*u+110*v),Math.min(255,24+230*u+35*v));
    }
  } else if(['ufmag','ufphase','udmag','udphase'].includes(mode)){
    for(let i=0;i<N;i++){
      const x=X?.[2*i],y=X?.[2*i+1],valid=Number.isFinite(x)&&Number.isFinite(y)&&St[i]!==5;
      if(!valid){o[i]=rgb(12,12,12);continue;}
      const mag=mode==='ufmag'?Math.log1p(Math.hypot(x,y)):ch(i,5);
      const phase=mode==='ufphase'?Math.atan2(y,x):L.A?.[i];
      if(mode.endsWith('phase')){o[i]=Number.isFinite(phase)?rgb(...[0,1,2].map(k=>Math.round(25+200*(.55+.45*Math.cos(phase+2*Math.PI*k/3))))):rgb(12,12,12);}
      else {const v=Number.isNaN(mag)?0:.5+.5*Math.tanh(mag/2);const b=Math.round(25+200*v);o[i]=rgb(b,b,b);}
    }
  } else if(mode.startsWith('ufp')){
    // universal fixed points: Y5 domain code (state + 8·reason), Y6/Y7 g(z), Y8 ln|g′|, Y9 arg g′, Y10 generation, Y11 log₁₀ relative error
    const dom=i=>{ const c=ch(i,5); return Number.isFinite(c)?(c|0)&7:0; }, dark=rgb(22,14,34), fail=rgb(110,24,30);
    const phase=a=>rgb(...[0,1,2].map(k=>Math.round(25+200*(.55+.45*Math.cos(a+2*Math.PI*k/3)))));
    if(mode==='ufpoutcome'){
      const ex=rangeOf(N,i=>St[i]===5||St[i]===11?T[i]:NaN,0,.99), cv=rangeOf(N,i=>St[i]===2?Math.log1p(ch(i,1)):NaN,.01,.99);
      const f=(v,r)=>Math.max(0,Math.min(1,(v-r[0])/Math.max(1e-9,r[1]-r[0])));
      for(let i=0;i<N;i++){ const k=St[i];
        if(k===2){ const t=f(Math.log1p(ch(i,1)),cv), tau=ch(i,2), b=Number.isFinite(tau)?.5+.5*Math.cos(2*Math.PI*tau):.5, c=Pd[i]===1?[150+105*b-60*t,105+100*b-60*t,30+60*b-20*t]:hsv(periodHue(Pd[i]),.75,1-.55*t); o[i]=rgb(c[0],c[1],c[2]); }
        else if(k===5){ const t=f(T[i],ex); o[i]=rgb(40+50*(1-t),90+110*(1-t),170+80*(1-t)); }
        else if(k===11){ const t=f(T[i],ex), w=.5+.5*Math.cos(Math.PI*Math.sqrt(T[i])); o[i]=rgb(55+95*(1-t)*w,28+42*(1-t)*w,80+110*(1-t)*w); }
        else if(k===6) o[i]=fail; else if(k===12) o[i]=rgb(245,245,245);
        else if(k===10) o[i]=rgb(95,80,70); else if(k===8) o[i]=rgb(80,80,90); else o[i]=BLACK;
      }
      rng=ex;
    } else if(mode==='ufpdomain'){
      const gr=rangeOf(N,i=>dom(i)===1?ch(i,10):NaN,0,.995), span=Math.max(1,gr[1]);
      for(let i=0;i<N;i++){ const d=dom(i);
        if(d===1){ const t=Math.min(1,Math.sqrt(ch(i,10)/span)); o[i]=rgb(40+150*(1-t),120+110*(1-t),120+90*(1-t)); }
        else o[i]=d===2?rgb(245,245,245):d===4?fail:d===3?rgb(70,30,95):BLACK; }
      rng=[0,span];
    } else if(mode==='ufpgen'){ rng=seqPaint(i=>dom(i)===1?ch(i,10):NaN,0,.995,dark); }
    else if(mode==='ufpfmag'){ rng=seqPaint(i=>dom(i)===1?Math.log1p(Math.hypot(ch(i,6),ch(i,7))):NaN,.01,.99,dark); }
    else if(mode==='ufpdmag'){ rng=seqPaint(i=>dom(i)===1?ch(i,8):NaN,.01,.99,dark); }
    else if(mode==='ufperror'){ rng=[-18,-6]; for(let i=0;i<N;i++){ const v=dom(i)===1?ch(i,11):NaN; o[i]=Number.isFinite(v)?Q[Math.round(1023*Math.max(0,Math.min(1,(v+18)/12)))]:dark; } }
    else if(mode==='ufpfphase'){ rng=[-Math.PI,Math.PI]; for(let i=0;i<N;i++) o[i]=dom(i)===1?phase(Math.atan2(ch(i,7),ch(i,6))):dark; }
    else if(mode==='ufpzeros'){
      // a pixel lies on a contour when the sign of Re g or Im g differs from its right or lower neighbour (both evaluated)
      rng=[0,1];
      for(let i=0;i<N;i++){
        if(dom(i)!==1){ o[i]=dark; continue; }
        const x=i%W, a=Math.atan2(ch(i,7),ch(i,6)); let re=false, im=false;
        for(const j of [x+1<W?i+1:-1,i+W<N?i+W:-1]){ if(j<0||dom(j)!==1) continue;
          if(Math.sign(ch(i,6))!==Math.sign(ch(j,6))) re=true; if(Math.sign(ch(i,7))!==Math.sign(ch(j,7))) im=true; }
        if(im) o[i]=rgb(80,230,255); else if(re) o[i]=rgb(255,160,60);
        else { const c=.18+.1*Math.cos(a); o[i]=rgb(30+80*c,30+80*c,40+90*c); }
      }
    } else return null;
  } else if(['fratsph','fjoukeucl','fjouksph'].includes(mode)){
    rng=[-16,16];
    for(let i=0;i<N;i++){const a=ch(i,5);if(mode==='fjoukeucl'&&a===Infinity){o[i]=rgb(255,0,255);continue;}if(Number.isNaN(a)||mode==='fratsph'&&!Number.isFinite(a)){o[i]=BLACK;continue;}const v=.5+.5*Math.tanh(a/16);o[i]=rgb(Math.round(255*Math.min(1,v*2)),Math.round(220*Math.max(0,1-Math.abs(v-.55)*2)),Math.round(255*Math.max(0,1-v*2)));}
  } else if(mode==='fdominance'){rng=[-8,8];for(let i=0;i<N;i++){const v=ch(i,5);if(Number.isNaN(v)){o[i]=BLACK;continue;}const t=Math.tanh(v/4),a=Math.abs(t),c=t<0?[19,150,145]:[157,86,210];o[i]=rgb(205+(c[0]-205)*a,205+(c[1]-205)*a,205+(c[2]-205)*a);}}
  else if(mode==='fmajor'){ rng=seqPaint(i=>S[i]); }
  else if(mode==='faxis'){ rng=[-90,90]; for(let i=0;i<N;i++){ const a=ch(i,9); if(!Number.isFinite(a)){o[i]=rgb(45,45,45);continue;} const c=hsv((a/Math.PI*360+360)%360,.85,.95);o[i]=rgb(...c); } }
  else if(mode==='faniso'){ rng=seqPaint(i=>ch(i,10)); }
  else if(mode==='fparity'){ const r=rangeOf(N,i=>Math.abs(ch(i,11)),0,.98), m=Math.max(1e-9,r[1]); rng=[-m,m]; for(let i=0;i<N;i++){const v=ch(i,11);o[i]=Number.isFinite(v)?DIVERGE[Math.round((.5+.5*Math.max(-1,Math.min(1,v/m)))*1023)]:BLACK;} }
  else if(['freal','fimag','fminor'].includes(mode)){
    rng=seqPaint(i=>ch(i,6+['freal','fimag','fminor'].indexOf(mode)));
  } else if(mode==='waves'||mode==='forbit1'||mode==='forbit2'||mode==='forbit3'||mode===SPH){
    // The quantity is S = ln(1 + |D|) (unchanged); attracted orbits make it span hundreds of decades,
    // so it is displayed on a logarithmic scale: colour ∝ log₁₀ S between the 1st and 99th percentiles.
    const raw=mode==='waves'?i=>S[i]:mode===SPH?i=>ch(i,0):i=>ch(i,5+(+mode.slice(-1)));
    const get=i=>{ const v=raw(i); return v>0?Math.log10(v):v===0?-320:NaN; };
    rng=rangeOf(N,get,.01,.99); const k=1023/(rng[1]-rng[0]);
    for(let i=0;i<N;i++){ const v=get(i); if(v!==v){ o[i]=St[i]===9?rgb(60,60,60):BLACK; continue; } const t=(v-rng[0])*k; o[i]=Q[t<0?0:t>1023?1023:t|0]; }
    rng=[Math.pow(10,rng[0]),Math.pow(10,rng[1])];
  } else if(mode==='ugeometry'&&pal.walk){
    for(let i=0;i<N;i++)o[i]=St[i]===5?Q[Math.round(1023*(1-Math.exp(-T[i]/5)))]:rgb(5,10,22);
    rng=[0,15];
  } else if(mode==='ugeometry'){
    const get=i=>Number.isFinite(S[i])?(S[i]>30?S[i]/Math.LN10:Math.log10(Math.max(1e-300,Math.expm1(S[i])))):NaN;
    rng=rangeOf(N,get,.02,.98);const span=Math.max(1,rng[1]-rng[0]);for(let i=0;i<N;i++){const v=get(i);o[i]=Number.isFinite(v)?Q[Math.round(1023*Math.max(0,Math.min(1,(v-rng[0])/span)))]:rgb(26,31,43);}
  } else if(mode==='fcalibrated'){
    rng=[0,40];
    for(let i=0;i<N;i++){ const v=S[i]; o[i]=Number.isFinite(v)?Q[Math.round(1023*Math.max(0,Math.min(1,v/40)))]:BLACK; }
  } else if(mode==='fregions'){
    rng=[-20,3];
    for(let i=0;i<N;i++){ const s=S[i]; if(!(s>=0)){o[i]=BLACK;continue;} const d=s>30?s/Math.LN10:Math.log10(Math.max(1e-300,Math.expm1(s))); const band=Math.max(-20,Math.min(3,Math.floor(-3-d))); o[i]=Q[Math.round(1023*(band+20)/23)]; }
  } else if(mode==='fradius'){
    // log₁₀(ε/|D|), ε = 10⁻³, |D| = e^S − 1 (S = ln(1 + |D|))
    const get=i=>{ const s=S[i]; if(!(s>=0)) return NaN; const d=s>30?s/Math.LN10:Math.log10(Math.max(1e-300,Math.expm1(s))); return -3-d; };
    rng=rangeOf(N,get,.01,.99); const k=1023/(rng[1]-rng[0]);
    for(let i=0;i<N;i++){ const v=get(i); if(v!==v||v===Infinity){ o[i]=v===Infinity?Q[1023]:BLACK; continue; } const t=(v-rng[0])*k; o[i]=Q[t<0?0:t>1023?1023:t|0]; }
  } else if(mode==='fftle'){
    rng=rangeOf(N,i=>Math.abs(ch(i,4)),0,.98); const m=Math.max(1e-9,rng[1]);
    for(let i=0;i<N;i++){ const v=ch(i,4); if(!Number.isFinite(v)){ o[i]=v===-Infinity?DIVERGE[0]:BLACK; continue; } o[i]=DIVERGE[Math.round((.5+.5*Math.max(-1,Math.min(1,v/m)))*1023)]; }
    rng=[-m,m];
  } else if(mode==='fcycle'){
    const er=rangeOf(N,i=>St[i]===1?T[i]:NaN,.02,.98);
    for(let i=0;i<N;i++){ const k=St[i];
      if(k===2){ const p=Pd[i], m=Math.min(1,Math.hypot(X[2*i],X[2*i+1])), c=hsv(periodHue(p),.78-.35*m*m,.42+.58*m); o[i]=rgb(c[0],c[1],c[2]); }
      else if(k===3){ const c=ROOT_RGB[(ch(i,2)-1)%3]||ROOT_RGB[0]; o[i]=rgb(c[0],c[1],c[2]); }
      else if(k===1){ const t=Math.max(0,Math.min(1,(T[i]-er[0])/Math.max(1,er[1]-er[0]))), v=1-.75*t; o[i]=rgb(20+40*v,40+80*v,90+150*v); }
      else o[i]=k===4?rgb(120,40,90):k===9?rgb(70,70,70):rgb(36+6*k,36+6*k,42+6*k);
    }
    rng=er;
  } else if(mode==='fbasin'){
    const r=rangeOf(N,i=>St[i]===2?Math.log1p(ch(i,1)):NaN,.01,.99);
    for(let i=0;i<N;i++){ if(St[i]!==2){ o[i]=St[i]===3?rgb(40,40,40):St[i]>=7?rgb(50,50,56):BLACK; continue; }
      const t=Math.max(0,Math.min(1,(Math.log1p(ch(i,1))-r[0])/(r[1]-r[0]))), c=hsv(((Pd[i]-1)*0.618034%1)*360,.75,1-.6*t); o[i]=rgb(c[0],c[1],c[2]); }
    rng=r;
  } else if(mode==='froot'){
    const r=rangeOf(N,i=>St[i]===3?Math.log1p(ch(i,1)):NaN,.01,.99);
    for(let i=0;i<N;i++){ const k=St[i];
      if(k===3){ const c=ROOT_RGB[(ch(i,2)-1)%3]||ROOT_RGB[0], t=Math.max(0,Math.min(1,(Math.log1p(ch(i,1))-r[0])/(r[1]-r[0]))), f=1-.62*t; o[i]=rgb(c[0]*f,c[1]*f,c[2]*f); }
      else if(k===2){ const c=hsv((270+40*(Pd[i]%5))%360,.35,.95); o[i]=rgb(c[0],c[1],c[2]); }
      else o[i]=k===4?rgb(120,40,90):k===9?rgb(70,70,70):rgb(55,55,60);
    }
    rng=r;
  } else if(mode==='fperiod'){
    for(let i=0;i<N;i++){ if(St[i]!==2){ o[i]=BLACK; continue; } const c=hsv(periodHue(Pd[i]),.8,1); o[i]=rgb(c[0],c[1],c[2]); }
  } else if(mode==='fspeed'){
    rng=seqPaint(i=>St[i]===7||St[i]===8||St[i]===9?NaN:Math.log1p(ch(i,1)),.01,.99,BLACK);
  } else if(mode==='fstate'){
    for(let i=0;i<N;i++) o[i]=grey(St[i]); rng=[0,10];
  } else if(mode==='fpole'){
    rng=rangeOf(N,i=>ch(i,3),.01,.99); const k=1023/(rng[1]-rng[0]);
    for(let i=0;i<N;i++){ if(St[i]===4){ o[i]=rgb(255,70,170); continue; } const v=ch(i,3); if(!Number.isFinite(v)){ o[i]=BLACK; continue; } const t=1023-(v-rng[0])*k; o[i]=Q[t<0?0:t>1023?1023:t|0]; }
  } else if(mode==='froute'){
    const er=rangeOf(N,i=>St[i]===1?T[i]:NaN,.02,.98);
    const base=[[0,0,0],[90,150,240],[240,190,80],[240,110,70],[150,150,190]];
    for(let i=0;i<N;i++){ if(St[i]!==1){ o[i]=St[i]===2?rgb(30,60,50):BLACK; continue; } const r=ch(i,2)|0, c=base[r]||base[4], t=Math.max(0,Math.min(1,(T[i]-er[0])/Math.max(1,er[1]-er[0]))), f=1-.55*t; o[i]=rgb(c[0]*f,c[1]*f,c[2]*f); }
    rng=er;
  } else if(mode==='fexcursion'){
    for(let i=0;i<N;i++) o[i]=St[i]===5&&pal.cyc?pal.cyc[((Math.sqrt(T[i]+.5)*90)|0)&1023]:St[i]===5?Q[Math.min(1023,(T[i]*37)%1024)]:St[i]===2?rgb(20,40,90):BLACK;
  } else if(mode==='fdisagree'){
    const col=[[90,200,120],[240,190,80],[240,90,60],[170,110,220],[60,60,66],[110,110,120]];
    for(let i=0;i<N;i++){ const a=ch(i,5); if(!Number.isFinite(a)){ o[i]=BLACK; continue; } const c=col[a|0]||col[5]; o[i]=rgb(c[0],c[1],c[2]); } rng=[0,5];
  } else if(mode==='escape'||mode==='binary'||mode==='sens'||mode==='potential'){
    // the Lab paints these itself; this copy serves previews and thumbnails (same formulas as engine.js)
    const CY=pal.cyc||DEFAULT_CYC, lp=Math.log(L.pw||2);
    if(mode==='escape') for(let i=0;i<N;i++){ if(T[i]===65535){ o[i]=BLACK; continue; } const mu=T[i]+L.F[i]+0.5288; o[i]=CY[((Math.sqrt(mu>0?mu:0)*90)|0)&1023]; }
    else if(mode==='binary') for(let i=0;i<N;i++) o[i]=T[i]===65535?BLACK:0xFFFFFFFF;
    else { const get=mode==='sens'?i=>T[i]===65535?NaN:S[i]:i=>T[i]===65535?NaN:Math.log(Math.LN2)+(1-L.F[i]-T[i])*lp; rng=seqPaint(get,.01,.99,mode==='sens'?Q[0]:BLACK); if(mode==='potential') for(let i=0;i<N;i++) if(T[i]===65535) o[i]=BLACK; }
  } else return null;
  return {o,rng};
}

/* ---------- direct sampling on the main thread (lens, album previews, thumbnails) ---------- */
function renderTile(spaceId,fkAll,view,W,H,mode,maxIt){
  const s=SPACES[spaceId], P=workerParams(spaceId,fkAll,{maxIt:joukResponseMode(spaceId,mode)?joukResponseIterations(maxIt):maxIt||(spaceId==='universality'?iterations(spaceId,1,1,fkAll):Math.round(iterations(spaceId,1,1)/2)),relativeBranch:view.relativeBranch,...computeFlags(spaceId,mode)}), nch=P.nch, N=W*H, out=new Float64Array(20);
  const L={W,H,T:new Uint16Array(N),F:new Float32Array(N),S:new Float64Array(N),K:new Uint8Array(N),Pd:new Uint16Array(N),X:new Float64Array(2*N),Y:new Float32Array(N*nch),nch,pw:['mcmullen','anti'].includes(s.family)?P.n:s.family==='cubic'?3:2};
  const sx=view.w/W, ca=Math.cos(view.a||0), sa=Math.sin(view.a||0);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const ux=(x+.5-W/2)*sx, uy=-(y+.5-H/2)*sx, re=view.cx+ux*ca-uy*sa, im=view.cy+ux*sa+uy*ca, i=y*W+x;
    K.sampleFamily(re,im,P,out); writePixel(L,i,out);
  }
  const chosen=mode||s.defaultLayer;
  const ridge=typeof RidgeColors!=='undefined'?RidgeColors:typeof require==='function'?require('./ridge-colors.js'):null;
  return {L,colors:ridge?.modes.includes(chosen)?ridge.paint(L,chosen):colorize(L,chosen)};
}
// one sampler result into the layer arrays (also used by the Lab worker, inlined there)
function writePixel(L,i,q){
  L.T[i]=q[0]; L.F[i]=q[1]; L.S[i]=q[2]; L.K[i]=q[4]; L.Pd[i]=q[5]; L.X[2*i]=q[6]; L.X[2*i+1]=q[7];
  const b=i*L.nch; L.Y[b]=q[8]; L.Y[b+1]=q[9]; L.Y[b+2]=q[10]; L.Y[b+3]=q[11]; L.Y[b+4]=q[12]; L.Y[b+5]=q[13];
  if(L.nch>6){ L.Y[b+6]=q[14]; L.Y[b+7]=q[15]; L.Y[b+8]=q[16]; L.Y[b+9]=q[17]; L.Y[b+10]=q[18]; L.Y[b+11]=q[19]; }
}

return {fixedRateColor,RATE_LIMIT,relativeLift:K.relativeLift,relativeForward:K.relativeForward,kernelSource:familyKernel.toString(),familyKernel,kernel:K,UNIVERSAL_MODELS,UFP_MODELS,UFP_LAYERS,UFP_UNRESTRICTED_LAYERS,isUfp,ufpModel,ufpUnrestricted,ufpFixedPointsIn,ufpEvaluate,ufpCriticalPoints,ufpFixedPoints,FAMILIES,SPACES,MODES,MODE_IDS,viewerLayerAllowed,STATES,STATE_RGB,ROUTES,LATTICES,MARKERS,HASH_KEYS,
  isHMap,defaults,cloneParams,normalized,validate,laurentEquivalent,workerParams,nchOf,computeFlags,joukResponseMode,joukResponseIterations,JOUK_RESPONSE_STEPS,systemKey,homeView,ruleText,engine,iterations,hashParts,fromHash,hashFor,parseComplex,
  MAX_RETURN,RETURN_LAYERS,returnLayer,returnKey,returnBlocked,returnOf,fromReturn,toReturn,nativeMarkers,
  otherSpace,parameterSlice,withParameter,dynamicalConfig,parameterConfig,classifyPoint,distinguishedOrbit,selectedCycle,verifyPreset,orbit,markers,colorize,renderTile,writePixel,latticeOf,ellipticParams,weierstrass,spaceOf,familyOf,paramKey,C};
});


'use strict';
/* Fractal Universe Lab.
   Three layers, kept apart:
     1. the mathematical universe  - an engine from the library plus its parameters (worker, `engineOf`)
     2. the camera observing it    - centre, width, angle, depth limit (same gestures as the Survey Map)
     3. the visual representation  - a measurement of the orbit and a palette, applied after the computation
   The worker returns numbers per pixel (escape step T, smooth fraction, sensitivity S); colour is painted on
   the main thread, so switching measurement or palette never recomputes or changes the mathematics. */

const NO=65535, TAU=Math.PI*2, BLACK=0xFF000000, WHITE=0xFFFFFFFF;
const $=id=>document.getElementById(id);

/* ---------- palettes: a cyclic table for escape time, a sequential one for stretched measurements ---------- */
function ramp(stops,cyclic){
  const n=1024, lut=new Uint32Array(n), m=stops.length-1;
  for(let i=0;i<n;i++){ const t=(cyclic?i/n:i/(n-1))*m, k=Math.min(m-1,Math.floor(t)), f=t-k, a=stops[k], b=stops[k+1];
    lut[i]=(BLACK|((a[2]+(b[2]-a[2])*f)<<16)|((a[1]+(b[1]-a[1])*f)<<8)|(a[0]+(b[0]-a[0])*f))>>>0; }
  return lut;
}
function hsv(h,s,v){ const f=n=>{ const k=(n+h/60)%6; return Math.round(255*(v-v*s*Math.max(0,Math.min(k,4-k,1)))); }; return [f(5),f(3),f(1)]; }
const hueStops=(from,to,s,v0,v1,n=24)=>Array.from({length:n+1},(_,i)=>hsv(((from+(to-from)*i/n)%360+360)%360,s,v0+(v1-v0)*i/n));
const PALETTES={
  classic:{t:'Classic', cyc:ramp([[0,7,30],[32,18,110],[190,40,90],[255,140,30],[255,240,180],[90,30,140],[0,7,30]],true),
           seq:ramp([[0,7,30],[32,18,110],[190,40,90],[255,140,30],[255,240,180]],false)},
  hue:{t:'Hue / saturation', cyc:ramp(hueStops(230,590,.82,1,1),true), seq:ramp(hueStops(260,0,.9,.22,1),false)},
  gray:{t:'Grayscale', cyc:ramp([[14,14,14],[255,255,255],[14,14,14]],true), seq:ramp([[0,0,0],[255,255,255]],false)}
};

const balancePalette=ramp([[211,62,51],[250,250,250],[36,112,218]],false);

/* ---------- configuration ---------- */
const FRACTALS=[
  ...DYNAMICAL_FAMILIES.flatMap(f=>f.spaces.map(s=>({v:s.id,t:s.catalogTitle||s.title,s:s.description}))),
  ...Object.entries(GEOMETRIC).map(([v,g])=>({v,t:g.name,s:g.rule}))
];
const MODES=[
 {v:'coherence',t:'Rotation coherence',s:'Mean resultant length of local derivative rotations; fixed range 0–1. For Cartesian integer degree and c=0, average the complex resultant over a Gaussian pixel-angle aperture.',tag:'Rotation coherence'},
{v:'normphase',t:'Normalized phase',s:'Böttcher angle of the superattracting cycle (any centre c)',tag:'Normalized phase'},
{v:'stablephase',t:'Stable phase',s:'arg of the derivative without convergence stopping (any centre c)',tag:'Stable phase'},
{v:'jointmag',t:'Combined magnitude',s:'Hypot of divergence and curl',tag:'Joint magnitude'},
{v:'jointphase',t:'Combined phase',s:'Angle of divergence + i curl',tag:'Joint phase'},
{v:'phase',t:'Rotation phase',s:'arg D at stopping point',tag:'Rotation'},
{v:'vdiv',t:'Complex field divergence',s:'Divergence of log-compressed complex derivative',tag:'Vector divergence'},
{v:'vcurl',t:'Complex field curl',s:'Curl of log-compressed complex derivative',tag:'Vector curl'},
{v:'maskdiff',t:'Mask difference',s:'Absolute raw sensitivity removed by masking',tag:'Mask difference'},
{"v":"sgrad","t":"Scalar gradient","s":"Magnitude of ∇S; arrows optional","tag":"2 · Gradient"},
{"v":"sdiv","t":"Scalar Laplacian","s":"Laplacian of S; signed expansion/compression","tag":"3 · Divergence"},
{"v":"scurl","t":"Gradient curl (zero check)","s":"Mixed partial difference; expected zero","tag":"4 · Curl control"},
{"v":"shess","t":"Scalar Hessian","s":"Frobenius norm of second derivative matrix","tag":"5 · Hessian"},
  {v:'waves',t:'Hide Set · stability field',s:'Log derivative magnitude at orbit stopping point; no membership mask',tag:'Unmasked sensitivity'},
  {v:'firstReturn',t:'First return · Fibonacci',s:'First native return to the critical disk; two Fibonacci times highlighted, other outcomes distinct',tag:'First return'},
  {v:'none',t:'None · overlays only',s:'No base colors; independently enabled overlays remain visible.',tag:'Overlays only'},
  {v:'escape', t:'Escape time',       s:'smooth μ = n + 1 − log₂ log₂|zₙ|',          tag:'Escape time μ'},
  {v:'binary', t:'Black / white',     s:'white: escaped · black: no escape detected', tag:'Escape / no escape'},
  {v:'ridges',t:'Sensitivity ridges',s:'Local maxima across opposite sampled neighbors of raw log derivative; fixed minimum prominence, no smoothing',tag:'Sensitivity ridges'},
  {v:'ridgephase',t:'Sensitivity ridges — Phase',s:'Same ridges; hue = derivative angle modulo 360°. Gray if no complex phase is defined.',tag:'Ridge phase'},
  {v:'ridgemagnitude',t:'Sensitivity ridges — Magnitude',s:'Same ridges; color = log sensitivity S, normalized by ridge-only 2nd–98th percentiles or a locked range.',tag:'Ridge magnitude'},
  {v:'sens',   t:'Orbit sensitivity', s:'S = ln(1 + |dzₙ/dc|) at escape',            tag:'Sensitivity S'},
  {v:'dld',t:'Discrete Lagrangian Descriptor',s:'DLD = Σ |Δwⱼ|^(1/64), Riemann sphere, up to 256 steps',tag:'DLD orbit movement'},
  {v:'potential', t:"Green's potential", s:'Exterior potential G ≈ log|zₙ| / pⁿ; colors show log G (finite-escape estimate)', tag:'Green potential (estimated)'},
  {v:'flat',   t:'Sensitivity, bands removed', s:'ln(|D| / (|z| ln|z|)): exact |∇μ| by the chain rule', tag:'S, bands removed'},
];
MODES.push({v:'scalar',t:'Scalar field',s:'Display the selected scalar source',tag:'Scalar field'},{v:'distance',t:'Distance to set',s:'Distance to nearest sampled member in this view; black if unavailable',tag:'Sampled distance'});
MODES.push(
 {v:'xperiodic',t:'Attracting period',s:'Parameter plane: hue = primitive period of the attracting cycle (Newton-refined, |μ| < 1, orbit converged); shade = |μ|. Escaping side by parameter sensitivity',tag:'Attracting period'},
 {v:'xexplore',t:'Explore · rotation coherence',s:'Original expedition: average direction of successive orbit rotations; dark if interrupted by a finite numerical cutoff. No anchor required.',tag:'Explore'},
 {v:'xclass',t:'Numerical escape classification',s:'Escaped (certified or numerical), attracted, near anchor, bounded, unresolved, precision lost; every state is a finite-orbit result',tag:'Numerical states'},
 {v:'xbasin',t:'Attracting basins',s:'Pixels whose orbit closed numerically on a cycle with |multiplier| < 1; hue = period, shade = speed',tag:'Attracting basins'},
 {v:'xchannel',t:'Escape channels',s:'Escaping pixels coloured by the strip Im z ∈ [2πk − π, 2πk + π) through which the orbit left; dark grey where |Im z| ≥ 10⁶ makes the strip unresolved',tag:'Escape channels'},
 {v:'xfilament',t:'Filament structures',s:'ln of the orbit derivative for pixels that left the computable range; hairs and filaments, no membership claim',tag:'Filaments'},
 {v:'xperiod',t:'Vertical periodicity',s:'Escape step with the 2πi period strips marked; F(z + 2πi) = F(z) for the transcendental families',tag:'2πi periodicity'},
 {v:'xnonlin',t:'Nonlinear response',s:'N_R(u) = (F(z* + Ru) − z* − μRu) / R^e at the selected anchor; a derived field, not a Julia boundary',tag:'Nonlinear response'},
 {v:'xdrift',t:'Return drift',s:'D_q,R(u) = (F^q(z* + Ru) − z* − Ru) / R^m; multiplicity m measured by Taylor composition',tag:'Return drift'});
MODES.push({v:'construction',t:'Construction depth',s:'Colour by finite construction or removal generation',tag:'Construction depth'});
MODES.push(...OrbitHistory.MODES);
MODES.push(...FamilyKernels.MODES);   // sine, McMullen, tangent, Newton, elliptic layers (registry in family-kernels.js)
MODES.push({v:'externalRays',t:'External rays',s:'Equally spaced exterior Böttcher angles; traced exterior curves, ending at the numerical potential limit',tag:'External rays'});
MODES.push({v:'mandelPeriod',t:'Attracting period',s:'Numerically detected attracting cycle period; gray unresolved, black escaping.',tag:'Attracting period'},{v:'mandelMultiplier',t:'Cycle multiplier |μ|',s:'Magnitude of the detected attracting cycle multiplier: 0 superattracting, 1 neutral limit; gray unresolved, black escaping.',tag:'Cycle multiplier'});
MODES.push({v:'mandelLayers',t:'Interior / exterior layers',s:'Independent bounded and escaping measurements with common overlay',tag:'Mandelbrot layers'});
MODES.push(
 {v:'coordStretch',t:'Coordinate stretching',s:'Exterior ln(|Q|/G), the relative Green-potential gradient; brighter means stronger relative stretching',tag:'Coordinate stretching'},
 {v:'coordRotation',t:'Coordinate rotation',s:'Exterior arg(Φ′/Φ); cyclic hue measures the rotation of the coordinate differential',tag:'Coordinate rotation'},
 {v:'coordField',t:'Coordinate field',s:'Exterior ln(|Q|/G) as brightness, arg Q as hue; Q = Φ′/Φ',tag:'Coordinate field'},
 {v:'coordBalance',t:'Coordinate balance',s:'Signed projection of the normalized Green gradient onto a chosen world direction',tag:'Coordinate balance'},
);
const modeOf=v=>MODES.find(m=>m.v===v)||MODES[0];
const SEEDS=[['Rabbit',-0.122561166876654,0.744861766619744],['Basilica',-1,0],['Dendrite',0,1],['Siegel disk',-0.390540870218399,-0.586787907346969],
  ['Cauliflower',0.25,0],['Airplane',-1.754877666246693,0],['Spiral',-0.8,0.156],['Galaxy',0.285,0.01],['Seahorse',-0.745,0.113],['Dust',0.3,0.5]];
const BASILICA_ACCUMULATION=-1.4011551890920506;
const EXPO_DEFAULTS={expCoord:false,expParamCoord:'multiplicative',expBoundary:false,expFamily:'centered',expLambda:{re:0,im:1},expN:8,expA:{re:1,im:0},expAnchor:{re:0,im:0},expPeriod:1,expQ:4,expR:0.25,expNorm:'normalized',expMethod:'series',expExp:'auto',expShow:'complex',expEsc:700};
const DEFAULTS={balanceAngle:0,...EXPO_DEFAULTS,fk:FamilyKernels.defaults(),mandelInterior:'black',mandelExterior:'escape',mandelCommon:'none',scalarSource:'auto',ridgeMagnitudeRange:null,geometryDepth:0,fractal:'julia', power:3, juliaPower:2, seed:{re:BASILICA_ACCUMULATION,im:0}, mode:'escape', panels:['escape','sens','gradt','flat'],
  depth:0, polar:false, bottcher:false, bottcherGMin:0.02, bottcherGMax:0.6, logPolar:false, logDomain:'fundamental', logAngleSpan:2*Math.PI, logOuter:Math.log(2), logSpan:Math.log(10000), palette:'classic', dldIterations:1000, dldContrast:2.5, iter:0, radius:2, stopMode:'outward', fullOrbit:false, clean:false, contours:true, contourOverlay:false, returnContourReal:false, returnContourImag:false, returnContourAuto:false, rayOverlay:false, rayCount:64, contourLevels:8, contourOpacity:70, contourColor:'white'};
const juliaSeedParts=s=>['re','im'].map(k=>typeof s[k+'Text']==='string'&&Number(s[k+'Text'])===s[k]?s[k+'Text']:String(s[k]));
const clone=c=>({...c, ...(c.researchView?{researchView:{...c.researchView,lastNonzero:{...c.researchView.lastNonzero}}}:{}), fk:FamilyKernels.cloneParams(c.fk), seed:{...c.seed}, panels:[...c.panels], expLambda:{...(c.expLambda||EXPO_DEFAULTS.expLambda)}, expA:{...(c.expA||EXPO_DEFAULTS.expA)}, expAnchor:{...(c.expAnchor||EXPO_DEFAULTS.expAnchor)}});
const supportsExpCoord=c=>c.fractal==='exponential'&&['classical','centered'].includes(c.expFamily)&&!['xnonlin','xdrift'].includes(c.mode);
const expoField=m=>m==='xnonlin'||m==='xdrift';
const expoSystem=c=>({family:c.expFamily,lambda:c.expLambda,n:c.expN,a:c.expA});
let cfg=clone(DEFAULTS), started=false;
const SUP={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
const sup=n=>String(n).split('').map(ch=>SUP[ch]).join('');

// Is c a centre (0 on a superattracting p-cycle)? Smallest p with f^p(0) = 0, refined by Newton; null otherwise.
// Returns the refined centre, the cycle w_0 = 0, w_1 = c, …, w_{p-1}, and a = (f^{p-1})'(c) = Π_{j=1}^{p-1} 2 w_j, so f^p(z) = a z² + … near 0.
function centreOf(cr,ci){
  let zr=0,zi=0,low=Infinity; const cand=[];
  for(let k=1;k<=4096;k++){ const t=zr*zr-zi*zi+cr; zi=2*zr*zi+ci; zr=t; const r=Math.hypot(zr,zi); if(!(r<=4)) return null; if(r<low){ low=r; if(r<1e-6) cand.push(k); } }
  for(const p of cand){
    let a=cr,b=ci,good=false;
    for(let i=0;i<60;i++){
      let x=0,y=0,vr=0,vi=0;
      for(let k=0;k<p;k++){ const nv=2*(x*vr-y*vi)+1; vi=2*(x*vi+y*vr); vr=nv; const t=x*x-y*y+a; y=2*x*y+b; x=t; }
      const d=vr*vr+vi*vi; if(!(d>0)) break;
      const sr=(x*vr+y*vi)/d, si=(y*vr-x*vi)/d; a-=sr; b-=si;
      if(Math.hypot(sr,si)<1e-14*Math.max(1,Math.hypot(a,b))){ good=true; break; }
    }
    if(!good||Math.hypot(a-cr,b-ci)>1e-9*Math.max(1,Math.hypot(cr,ci))) continue;
    const w=new Float64Array(2*p); let x=0,y=0,lnA=0,argA=0,early=false;
    for(let k=1;k<p;k++){ const t=x*x-y*y+a; y=2*x*y+b; x=t; w[2*k]=x; w[2*k+1]=y; const r=Math.hypot(x,y); if(r<1e-9){ early=true; break; } lnA+=Math.log(2*r); argA+=Math.atan2(y,x); }
    if(early||lnA>600) continue;
    return {p,cr:a,ci:b,w,lnA,argA:Math.atan2(Math.sin(argA),Math.cos(argA)),rho:Math.min(0.125,0.25*Math.exp(-lnA)),cap:Math.min(40000,20*p)};
  }
  return null;
}
// the mathematical universe: what the worker needs, the home frame and how far the camera may wander
/* Normalized finite return map g(u) = f^k(s u)/s for f(z) = zᵈ + c (p.degree, integer d ≥ 2; 2 when omitted), computed as the f-orbit of z = s·u read every k steps
   (no rounding through u in between). g is a global affine conjugate of f^k: its escaping set is s⁻¹ times that of f.
   This is not a certified polynomial-like restriction of f^k. Escape uses the certified bound |z| > max(2, |c|);
   (|zᵈ + c| ≥ |z|·|z|ᵈ⁻¹ − |c| > |z| there for every d ≥ 2.) dr + i·di carries (f^j)' by D ← d·zᵈ⁻¹·D, taken at the old z.
   T counts returns (g-steps); an orbit that closes on a cycle of g stops early as "no escape". Self-contained (copied into the worker).
   The power uses the same operation order as return-map.js, so renderer and point inspection agree to the last bit. */
function sampleReturnMap(x,y,maxIt,p){
  const sr=p.scale.re,si=p.scale.im,cr=p.c.re,ci=p.c.im,k=p.period,deg=p.degree===undefined?2:p.degree, bound2=Math.max(4,cr*cr+ci*ci);
  let zr=sr*x-si*y, zi=sr*y+si*x, dr=1, di=0, qr=zr, qi=zi, lim=8, cnt=0;
  const out=(esc,n,cycle)=>({esc,n,cycle:!!cycle,S:Math.log1p(Math.hypot(dr,di)),angle:(dr===0&&di===0)?NaN:Math.atan2(di,dr),zr,zi});
  if(zr*zr+zi*zi>bound2) return out(true,0);
  for(let n=0;n<maxIt;n++){
    for(let j=0;j<k;j++){
      if(deg===2){
        const d=2*(zr*dr-zi*di); di=2*(zr*di+zi*dr); dr=d;
        const t=zr*zr-zi*zi+cr; zi=2*zr*zi+ci; zr=t;
      }else{
        let wr=1,wi=0,br=zr,bi=zi;   // w = zᵈ⁻¹ by repeated squaring
        for(let e=deg-1;;){ if(e&1){ const t=wr*br-wi*bi; wi=wr*bi+wi*br; wr=t; } e>>=1; if(!e) break; const t=br*br-bi*bi; bi=2*br*bi; br=t; }
        const d=deg*(wr*dr-wi*di); di=deg*(wr*di+wi*dr); dr=d;
        const t=wr*zr-wi*zi+cr; zi=wr*zi+wi*zr+ci; zr=t;
      }
      if(!(zr*zr+zi*zi<=bound2)) return out(true,n+1);
    }
    if(Math.abs(zr-qr)+Math.abs(zi-qi)<=1e-13) return out(false,n+1,true);
    if(++cnt===lim){ cnt=0; lim<<=1; qr=zr; qi=zi; }
  }
  return out(false,maxIt);
}
const returnMapDegree=r=>r.degree===undefined?2:r.degree;
// Renderer adapters retain the original engine calculations and worker descriptors.
const SPACE_ENGINES={
 julia(c,R){
  if(c.fractal==='julia'&&c.returnMap){
    // pw is the degree of the base law f, not dᴺ. The plane of g is s⁻¹ times the plane of f, so the camera may go as far out as f's.
    const r=c.returnMap, d=returnMapDegree(r), out=1/Math.hypot(r.scale.re,r.scale.im), rad=(1+Math.sqrt(1+4*Math.hypot(r.c.re,r.c.im)))/2, reach=Math.max(4,Math.SQRT2*(rad+0.8)*out);
    return {kind:1,returnMap:r,firstReturn:c.mode==='firstReturn'?FibonacciReturn.spec(c):null,pw:d,kr:c.returnMap.c.re,ki:c.returnMap.c.im,R2:Math.max(4,c.returnMap.c.re**2+c.returnMap.c.im**2),name:'Normalized finite return map',rule:'u → f^'+c.returnMap.period+'(su)/s, f = z'+sup(d)+' + '+cText(c.returnMap.c.re,c.returnMap.c.im,6),hx:0,hy:0,span:3.6,bx:reach,by:reach,maxW:2.2*2*rad*1.04*out};
  }
  {
    const m=Math.hypot(c.seed.re,c.seed.im), rad=(1+Math.sqrt(1+4*m))/2;   // the filled Julia set lies within this radius
    const angle=c.degreeLens==='angle'?c.juliaPower:c.degreeLens==='split'?c.degreeAngle:null;
    const radial=c.degreeLens==='angle'?2:c.juliaPower;
    return {kind:1,angle,even:c.degreeLens==="even"||angle===2,pw:radial,kr:c.seed.re,ki:c.seed.im,centre:c.juliaPower===2?centreOf(c.seed.re,c.seed.im):null,R2:R*R,name:'Julia set',rule:angle!=null?'r^'+radial+' exp(i × '+angle+'θ) + c':c.degreeLens==='even'?'z → |z|^(d−2) z² + c':'z → z^'+Number(c.juliaPower.toPrecision(7))+' + c',hx:0,hy:0,span:2*rad*1.04,bx:rad+0.8,by:rad+0.8};
  }
 },
 expparam(c,R){
  {
    const add=c.expParamCoord==='additive';
    return {kind:0,expparam:{coord:add?1:0},pw:2,kr:0,ki:0,R2:4,name:'Exponential parameter plane',rule:add?'c ↦ orbit of c under w → e^w + c (λ = e^c)':'λ ↦ orbit of 0 under z → λe^z',
      hx:add?0:-1,hy:0,span:add?8:9,cxm:add?0:-1,bx:add?40:60,by:add?40:60};
  }
 },
 exponential(c,R){
  {
    const X=ExponentialMath, sys=X.normalize(expoSystem(c)), fam=X.FAMILIES[sys.family], field=expoField(c.mode);
    const lam=cText(sys.lambda.re,sys.lambda.im,6), rule=sys.family==='classical'?'z → λ e^z':sys.family==='centered'?'z → λ(e^z − 1)':sys.family==='bridge'?'z → λ[(1 + z/'+sys.n+')^'+sys.n+' − 1]':'z → λz + '+(sys.a.re===1&&sys.a.im===0?'':'a')+'z²';
    if(field) return {kind:3,expo:true,field:true,pw:2,kr:0,ki:0,R2:4,name:(c.mode==='xnonlin'?'Nonlinear response':'Return drift')+' · '+fam.name,rule:rule+' · λ = '+lam,hx:0,hy:0,span:2.6,bx:4,by:4};
    if(c.expCoord&&supportsExpCoord(c)) return {kind:3,expo:true,expCoord:true,explore:c.mode==='xexplore',pw:2,kr:0,ki:0,R2:4,name:fam.name,rule:rule+' · λ = '+lam,hx:1,hy:0,span:4,bx:60,by:40};
    if(c.mode==='xexplore') return {kind:3,expo:true,explore:true,pw:2,kr:0,ki:0,R2:4,name:fam.name,rule:rule+' · λ = '+lam,hx:0,hy:0,span:4,bx:60,by:40};
    const poly=!fam.transcendental, half=poly?Math.min(8,X.certifiedEscapeRadius(sys)):6;
    return {kind:3,expo:true,pw:2,kr:0,ki:0,R2:4,name:fam.name,rule:rule+' · λ = '+lam,hx:sys.family==='classical'?1:0,hy:0,span:poly?2*half:12,bx:poly?half+1:60,by:poly?half+1:40};
  }
 },
 multibrot(c,R){return {kind:0,pw:c.power,kr:0,ki:0,R2:R*R,name:'Multibrot '+c.power,rule:'z → z'+sup(c.power)+' + c',hx:0,hy:0,span:3,bx:2,by:2}; },
 mandelbrot(c,R){
  return {kind:0,pw:2,kr:0,ki:0,R2:R*R,name:'Mandelbrot set',rule:'z → z² + c',hx:-0.75,hy:0,span:0,cxm:-0.6,bx:2,by:1.6}; }
};
function engineOf(c){
 const R=c.radius;
  if(isGeometry(c.fractal)){const g=GEOMETRIC[c.fractal];return {kind:2,geometry:c.fractal,geometryDepth:geometryDepth(c),geometryParams:geometryParameters(c),pw:2,kr:0,ki:0,R2:R*R,name:g.name,rule:geometryRule(c),hx:0,hy:0,span:c.fractal==='tree'&&geometryParameters(c).treeRatio>.65?3.4:g.span,bx:2,by:2};}
 const adapter=SPACE_ENGINES[c.fractal]||SPACE_ENGINES.mandelbrot;
 return adapter(c,R);
}
// Kernel families register their spaces in family-kernels.js; the engine description comes from there.
for(const id of Object.keys(FamilyKernels.SPACES)) SPACE_ENGINES[id]=c=>FamilyKernels.engine(c,id);
let eng=engineOf(cfg);
const asciiRule=()=>eng.returnMap?'u -> f^'+eng.returnMap.period+'(s*u)/s, f(z) = z^'+eng.pw+' + c':eng.geometry||eng.fam?eng.rule:'z -> z^'+eng.pw+' + c';
const diffMode=m=>['sgrad','sdiv','scurl','shess'].includes(m);
// The parameter Böttcher map is normalized at the critical value z=c.
function coordinateLogDerivative(cr,ci,maxIt){
 if(!Number.isFinite(cr)||!Number.isFinite(ci)||!(maxIt>=1))return null;
 const x0=cr-.25,q=x0*x0+ci*ci;
 if(q*(q+x0)<=.25*ci*ci||(cr+1)*(cr+1)+ci*ci<=.0625)return null;
 let x=cr,y=ci,dx=1,dy=0,scale=0,escapeStep=0,escapeF=0;
 const bound=Math.max(2,Math.hypot(cr,ci)),far=1e10*Math.max(1,Math.sqrt(bound));
 for(let n=0;n<maxIt+12;n++){
  const mag=Math.hypot(x,y);
  if(!Number.isFinite(mag))return null;
  if(!escapeStep&&mag>bound){
   if(n>=maxIt)return null;
   escapeStep=n+1;escapeF=1-Math.log(Math.log2(mag))/Math.LN2;
  }
  if(escapeStep&&mag>=far){
   const dm=Math.hypot(dx,dy);
   if(!(dm>0)||!Number.isFinite(dm))return null;
   const logAbs=Math.log(dm)+scale-Math.log(mag)-n*Math.LN2;
   const a=Math.atan2(dy,dx)-Math.atan2(y,x);
   const angle=Math.atan2(Math.sin(a),Math.cos(a));
   const logG=Math.log(Math.log(mag))-n*Math.LN2;
   return Number.isFinite(logAbs)&&Number.isFinite(logG)?{logAbs,angle,logG,escapeStep,escapeF}:null;
  }
  if(!escapeStep&&n+1>=maxIt)return null;
  if(scale< -500){dx=0;dy=0;scale=0;}
  const add=scale>745?0:Math.exp(-scale),u=2*(x*dx-y*dy)+add,v=2*(x*dy+y*dx);
  dx=u;dy=v;
  const d=Math.hypot(dx,dy);
  if(!Number.isFinite(d))return null;
  if(d===0)scale=0;
  else if(d>1e100||d<1e-100){dx/=d;dy/=d;scale+=Math.log(d);}
  const nx=x*x-y*y+cr,ny=2*x*y+ci;x=nx;y=ny;
 }
 return null;
}
// Native polynomial Julia: differentiate with respect to the initial z, with c fixed.
function juliaCoordinateLogDerivative(x,y,cr,ci,p,maxIt,precision=null){
 if(![x,y,cr,ci].every(Number.isFinite)||!Number.isInteger(p)||p<2||p>10||!(maxIt>=1))return null;
 const bound=Math.max(2,Math.hypot(cr,ci)),far=1e10*Math.max(1,Math.sqrt(bound)),lp=Math.log(p);
 let normalizedLogD=0,phase=0,escapeStep=-1,escapeF=0,zero=false;
 const state=precision?precision.initial(x,y):null;
 let rx=x,ry=y,checkpoint=8;
 for(let n=0;n<=maxIt+12;n++){
  const mag=Math.hypot(x,y);
  if(!Number.isFinite(mag))return null;
  if(escapeStep<0&&mag>bound){
   if(n>maxIt)return null;
   escapeStep=n;escapeF=1-Math.log(Math.log2(mag))/lp;
  }
  if(escapeStep>=0&&(mag>=far||p*Math.log(mag)>650)){
   const logG=Math.log(Math.log(mag))-n*lp;
   const a=phase-Math.atan2(y,x),angle=zero?NaN:Math.atan2(Math.sin(a),Math.cos(a));
   const logAbs=zero?-Infinity:normalizedLogD-Math.log(mag);
   return Number.isFinite(logG)&&(zero||Number.isFinite(logAbs))?{logAbs,angle,logG,escapeStep,escapeF}:null;
  }
  if(escapeStep<0&&n>=maxIt)return null;
  if(mag===0)zero=true;
  if(!zero){normalizedLogD+=(p-1)*Math.log(mag);phase=(phase+(p-1)*Math.atan2(y,x))%(2*Math.PI);}
  if(state){precision.step(state);[x,y]=precision.value(state);}
  else{
   let a=x,b=y;
   for(let k=2;k<=p;k++){const u=a*x-b*y;b=a*y+b*x;a=u;}
   x=a+cr;y=b+ci;
   // Exact repetition in ordinary floating point implies the sampled orbit will not escape.
   if(escapeStep<0&&x===rx&&y===ry)return null;
   if(n+1===checkpoint){rx=x;ry=y;checkpoint*=2;}
  }
 }
 return null;
}
// Subtract logarithms rather than dividing tiny values that may underflow.
const coordinateStretchLog=(logAbs,logG)=>Number.isFinite(logAbs)&&Number.isFinite(logG)?logAbs-logG:NaN;
const coordinateMode=m=>['coordStretch','coordRotation','coordField','coordBalance'].includes(m);
const normalizeBalanceAngle=a=>Number.isFinite(a)?((a%360)+360)%360:0;
// Q = Gx − i Gy, hence projection on the world direction θ uses arg Q + θ.
const coordinateBalance=(phase,angle)=>Number.isFinite(phase)?Math.cos(phase+normalizeBalanceAngle(angle)*Math.PI/180):NaN;
const coordinateSpaceSupported=c=>c.fractal==='mandelbrot'||c.fractal==='julia'&&!c.returnMap&&Number.isInteger(c.juliaPower)&&c.juliaPower>=2&&c.juliaPower<=10;
const needCoordinate=(c=cfg)=>coordinateSpaceSupported(c)&&(coordinateMode(c.mode)||c.mode==='compare'&&c.panels.some(coordinateMode));
const complexMode=m=>['normphase','stablephase','phase','vdiv','vcurl','jointmag','jointphase'].includes(m);
const activeScalarSource=()=>scalarSourceFor(cfg.fractal,cfg.scalarSource);
const distanceActive=()=>cfg.mode==='distance'||(scalarMode(cfg.mode)&&activeScalarSource()==='distance');
const needD=()=>!!eng.fam||RidgeColors.modes.includes(cfg.mode)||cfg.mode==='coherence'||complexMode(cfg.mode)||cfg.mode==='maskdiff'||(scalarMode(cfg.mode)&&cfg.mode!=='distance'&&activeScalarSource()==='sensitivity')||cfg.mode==='waves'||cfg.mode==='sens'||cfg.mode==='flat'||cfg.mode==='compare'||(typeof vectorOverlay!=='undefined'&&vectorOverlay.enabled&&['sens','valley'].includes(vectorOverlay.source));
const cmp=()=>cfg.mode==='compare';

/* ---------- worker: one strip of rows on a rotated grid. kind 0: the pixel is c and z₀ = 0 (parameter plane);
   kind 1: the pixel is z₀ and c is fixed (dynamical plane). Returns numbers, not colours:
   T = first n with |zₙ| > R (65535: no escape detected), F = μ − T, S = ln(1 + |Dₙ|) with D = dz/dc (kind 0) or dz/dz₀ (kind 1). ---------- */
// Certified outward escape for integer unicritical polynomials; experimental exponents keep their stopping rules.
function certifiedEscapeR2(R2,kind,pw,cr,ci){
  if(!Number.isInteger(pw)||pw<2||kind===2)return R2;
  const bound=kind===1?Math.max(2,Math.hypot(cr,ci)):2;
  return Math.max(R2,bound*bound);
}
const WORKER_SRC=`
// Certified outward escape for integer unicritical polynomials; experimental exponents keep their stopping rules.
function certifiedEscapeR2(R2,kind,pw,cr,ci){
  if(!Number.isInteger(pw)||pw<2||kind===2)return R2;
  const bound=kind===1?Math.max(2,Math.hypot(cr,ci)):2;
  return Math.max(R2,bound*bound);
}

// Principal branch: z^p = exp(p (ln|z| + i Arg(z))), Arg in (-pi,pi].
// For noninteger p this map is discontinuous across the negative real axis.
function principalPower(zr,zi,p){
  const m=Math.hypot(zr,zi);
  if(m===0) return p>0?[0,0]:[NaN,NaN];
  const a=p*Math.atan2(zi,zr), r=Math.pow(m,p);
  return [r*Math.cos(a),r*Math.sin(a)];
}

// Escape potential normalized for the dynamical plane, or for c in the parameter plane.
// Stop once the remaining logarithmic correction is negligible. Zero means no escape detected.
function bottcherPotential(zr,zi,cr,ci,d){
  const cutoff=Math.log1p(Math.hypot(cr,ci))+40;
  let weight=1;
  for(let n=0;n<2048;n++){
    const r=Math.hypot(zr,zi);
    if(r>1&&d*Math.log(r)>=cutoff)return weight*Math.log(r);
    const a=d*Math.atan2(zi,zr),m=Math.pow(r,d);
    zr=m*Math.cos(a)+cr;zi=m*Math.sin(a)+ci;weight/=d;
    if(!Number.isFinite(zr)||!Number.isFinite(zi))return NaN;
    if(weight===0)return 0;
  }
  return 0;
}
// Lift a fixed-angle radial path from infinity. At every inverse level choose the root
// continuous with its previous value, never the root closest to the asymptotic angle alone.
function bottcherInverse(u,theta,cr,ci,d=2,critical=0,state=null){
  const fail=[NaN,NaN],TAU=2*Math.PI;
  if(!(u>0)||!Number.isFinite(u)||!Number.isInteger(d)||d<2||u<=critical)return fail;
  if(cr===0&&ci===0)return [Math.exp(u)*Math.cos(theta),Math.exp(u)*Math.sin(theta)];
  const cutoff=Math.log1p(Math.hypot(cr,ci))+40;
  let g=Math.max(u,cutoff/d),angles=[theta],prev=[],step=.45,attempts=0;
  function lift(v,old){
    let k=0,h=v;
    while(d*h<cutoff&&k<64){h*=d;k++;if(angles[k]===undefined)angles[k]=Math.atan2(Math.sin(d*angles[k-1]),Math.cos(d*angles[k-1]));}
    if(h>700||k===64)return null;
    const a=angles[k],m=Math.exp(h),out=[];
    let x=m*Math.cos(a),y=m*Math.sin(a);
    out[k]=[x,y];
    for(let j=k-1;j>=0;j--){
      const xr=x-cr,yi=y-ci,r=Math.hypot(xr,yi);
      if(!(r>0)||!Number.isFinite(r))return null;
      const arg=Math.atan2(yi,xr),ref=old[j]?Math.atan2(old[j][1],old[j][0]):angles[j];
      const t=(arg+TAU*Math.round((d*ref-arg)/TAU))/d;
      const change=Math.abs(Math.atan2(Math.sin(t-ref),Math.cos(t-ref)));
      if(change>Math.PI/(3*d))return null;
      const mag=Math.pow(r,1/d);x=mag*Math.cos(t);y=mag*Math.sin(t);out[j]=[x,y];
    }
    return out;
  }
  if(state&&state.g>=u&&state.prev){g=state.g;prev=state.prev;angles=state.angles;}else{prev=lift(g,[]);if(!prev)return fail;}
  while(g>u*(1+1e-14)&&attempts++<512){
    const next=Math.max(u,g*Math.exp(-step)),q=lift(next,prev);
    if(!q){step/=2;if(step<1e-7)return fail;continue;}
    prev=q;g=next;step=Math.min(.45,step*1.35);
  }
  if(g>u*(1+1e-14))return fail;
  const z=prev[0],check=bottcherPotential(z[0],z[1],cr,ci,d);
  if(!Number.isFinite(check)||Math.abs(check-u)>Math.max(2e-12,u*2e-5))return fail;
  if(state){state.g=g;state.prev=prev;state.angles=angles;}
  return z;
}

// Numerical parameter-plane uniformization for z -> z²+c.
// Phi_M(c) = c * product_{k>=1}(1+c/z_k²)^(1/2^k), z_1=c.
// Principal logarithms are continued locally with a damped Newton solve.
// Return NaN on nonconvergence; do not silently display incorrect coordinates.
function parameterLogPhi(cr,ci){
 let zr=cr,zi=ci,dr=1,di=0,lr=0,li=0,ar=0,ai=0,weight=.5;
 const cm=cr*cr+ci*ci;if(cm<1e-24)return null;
 const cmag=Math.sqrt(cm);lr=Math.log(cmag);li=Math.atan2(ci,cr);
 ar=cr/cm;ai=-ci/cm;
 for(let k=1;k<=34;k++){
   if(2*Math.log(Math.hypot(zr,zi))>=Math.log1p(Math.hypot(cr,ci))+40)break;
   const qr=zr*zr-zi*zi,qi=2*zr*zi,den=qr*qr+qi*qi;
   if(!(den>1e-290))return null;
   const vr=(cr*qr+ci*qi)/den,vi=(ci*qr-cr*qi)/den;
   const tr=1+vr,ti=vi,tm=Math.hypot(tr,ti);
   if(!(tm>1e-280))return null;
   lr+=weight*Math.log(tm);li+=weight*Math.atan2(ti,tr);
   // derivative of c/z² = 1/z² - 2c z'/z³
   const invr=qr/den,invi=-qi/den;
   const d1r=dr*invr-di*invi,d1i=dr*invi+di*invr;
   const pr=cr*d1r-ci*d1i,pi=cr*d1i+ci*d1r;
   const zn=zr*zr+zi*zi, izr=zr/zn, izi=-zi/zn;
   const vrp=invr-2*(pr*izr-pi*izi),vip=invi-2*(pr*izi+pi*izr);
   const tden=tr*tr+ti*ti;
   ar+=weight*(vrp*tr+vip*ti)/tden;
   ai+=weight*(vip*tr-vrp*ti)/tden;
   const nr=qr+cr,ni=qi+ci;
   const ndr=2*(zr*dr-zi*di)+1,ndi=2*(zr*di+zi*dr);
   zr=nr;zi=ni;dr=ndr;di=ndi;
   weight*=.5;
   if(!Number.isFinite(zr)||!Number.isFinite(dr)||weight<1e-11)break;
 }
 return [lr,li,ar,ai];
}
function parameterInverseFar(u,theta){
 const wr=Math.exp(u)*Math.cos(theta),wi=Math.exp(u)*Math.sin(theta);
 let cr=wr-.5,ci=wi;
 for(let n=0;n<28;n++){
   const a=parameterLogPhi(cr,ci);if(!a)return [NaN,NaN];
   const er=a[0]-u,ei=Math.atan2(Math.sin(a[1]-theta),Math.cos(a[1]-theta));
   if(Math.hypot(er,ei)<2e-6)return [cr,ci];
   const den=a[2]*a[2]+a[3]*a[3];if(!(den>1e-22))break;
   let sr=(er*a[2]+ei*a[3])/den,si=(ei*a[2]-er*a[3])/den;
   const maxStep=Math.max(.025,Math.hypot(cr,ci)*.35),m=Math.hypot(sr,si);
   if(m>maxStep){sr*=maxStep/m;si*=maxStep/m;}
   cr-=sr;ci-=si;
 }
 return [NaN,NaN];
}

// Continue a parameter ray using dc/d(log G)=G/(Phi'_M/Phi_M).
// The logarithmic derivative is single-valued even where an argument branch is not.
function parameterRaySlope(cr,ci){
  let x=cr,y=ci,dx=1,dy=0,w=1;
  const cutoff=Math.log1p(Math.hypot(cr,ci))+40;
  for(let k=0;k<80;k++){
    const m=Math.hypot(x,y),l=Math.log(m);
    if(2*l>=cutoff){
      const den=dx*dx+dy*dy;if(!(den>0)||!Number.isFinite(den))return null;
      return [l*(x*dx+y*dy)/den,l*(y*dx-x*dy)/den,w*l];
    }
    const nr=x*x-y*y+cr,ni=2*x*y+ci,dr=2*(x*dx-y*dy)+1,di=2*(x*dy+y*dx);
    x=nr;y=ni;dx=dr;dy=di;w*=.5;
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return null;
  }
  return null;
}
function parameterInverse(u,theta,state=null){
  const fail=[NaN,NaN];if(!(u>0)||!Number.isFinite(u))return fail;
  const reuse=state&&state.g>=u&&state.z,start=reuse?state.g:Math.max(3,u),z=reuse?state.z:parameterInverseFar(start,theta);
  if(!Number.isFinite(z[0]))return fail;
  let x=z[0],y=z[1],g=Math.log(start),end=Math.log(u),h=.18,tries=0;
  function rk(x,y,h){
    const a=parameterRaySlope(x,y);if(!a)return null;
    const b=parameterRaySlope(x+h*a[0]/2,y+h*a[1]/2);if(!b)return null;
    const c=parameterRaySlope(x+h*b[0]/2,y+h*b[1]/2);if(!c)return null;
    const d=parameterRaySlope(x+h*c[0],y+h*c[1]);if(!d)return null;
    return [x+h*(a[0]+2*b[0]+2*c[0]+d[0])/6,y+h*(a[1]+2*b[1]+2*c[1]+d[1])/6];
  }
  while(g>end+1e-13&&tries++<3000){
    const step=-Math.min(h,g-end),a=rk(x,y,step),b=rk(x,y,step/2),c=b&&rk(b[0],b[1],step/2);
    const err=a&&c?Math.hypot(a[0]-c[0],a[1]-c[1]):Infinity,tol=2e-8*Math.max(1,Math.hypot(x,y));
    if(err>tol){h/=2;if(h<1e-7)return fail;continue;}
    const nx=c[0]+(c[0]-a[0])/15,ny=c[1]+(c[1]-a[1])/15,q=parameterRaySlope(nx,ny);
    const goal=Math.exp(g+step);
    if(!q||Math.abs(q[2]-goal)>Math.max(2e-7,goal*2e-5)){h/=2;if(h<1e-7)return fail;continue;}
    x=nx;y=ny;g+=step;h=Math.min(.3,h*(err<tol/16?1.6:1.15));
  }
  if(g>end+1e-13)return fail;
  if(state){state.g=u;state.z=[x,y];}
  return [x,y];
}


// One whole period from a point z near 0, given in log-polar form (lr = ln|z|, t = arg z), computed without cancellation:
// z_j = w_j + s·η_j with s = z², η_1 = 1, η_{j+1} = 2 w_j η_j + s η_j²  (exact rearrangement of z_{j+1} = z_j² + c).
// Returns f^p(z) = s·η_p in log-polar form and (f^p)'(z) = 2z·Π_{j≥1} 2 z_j as ln|·| and arg.
function periodFromZero(lr,t,C){
  const w=C.w, p=C.p, e=Math.exp(2*lr), sr=e*Math.cos(2*t), si=e*Math.sin(2*t);   // s underflows to 0 when z² is below 1e-308: then η is linear, exactly
  let er=1,ei=0,lP=0,aP=0;
  for(let j=1;j<p;j++){
    const zr=w[2*j]+sr*er-si*ei, zi=w[2*j+1]+sr*ei+si*er;                       // z_j = w_j + s η_j
    lP+=Math.log(2*Math.hypot(zr,zi)); aP+=Math.atan2(zi,zr);
    const qr=er*er-ei*ei, qi=2*er*ei, nr=2*(w[2*j]*er-w[2*j+1]*ei)+sr*qr-si*qi, ni=2*(w[2*j]*ei+w[2*j+1]*er)+sr*qi+si*qr;
    er=nr; ei=ni; if(!Number.isFinite(er)||!Number.isFinite(ei)) return null;
  }
  const lE=Math.log(Math.hypot(er,ei)), aE=Math.atan2(ei,er);
  return {lr:2*lr+lE, t:2*t+aE, lD:Math.LN2+lr+lP, aD:t+aP, aEta:aE};
}
const wrapA=t=>Math.atan2(Math.sin(t),Math.cos(t));
// Normalized phase: the Böttcher angle of the superattracting cycle, φ(f^p z) = φ(z)²:
// arg φ(z) = arg(a z) + Σ_k 2^-(k+1) arg(η_p(z_k)/a), taken at the first entry into |z| < ρ.
function normalizedCentre(x,y,N,R2,C){
 let n=0;
 while(Math.hypot(x,y)>=C.rho && n<N){ if(x*x+y*y>R2)return [NaN,0,n]; const t=x*x-y*y+C.cr; y=2*x*y+C.ci; x=t; n++; }
 if(Math.hypot(x,y)>=C.rho || (x===0&&y===0))return [NaN,0,n];
 let lr=Math.log(Math.hypot(x,y)), t=Math.atan2(y,x), res=C.argA+t, weight=.5;
 while(n+C.p<=N && 2*lr>-80){                         // below |z|² = 1e-35 the remaining corrections vanish in double precision
  const q=periodFromZero(lr,t,C); if(!q) return [NaN,0,n];
  res+=weight*wrapA(q.aEta-C.argA); weight*=.5; lr=q.lr; t=wrapA(q.t); n+=C.p;
 }
 n+=C.p*Math.floor((N-n)/C.p);
 return [wrapA(res),1,n];
}
// Stable phase: arg (f^N)'(z0) and ln|(f^N)'(z0)| with no convergence stopping. Ordinary steps until the orbit is within ρ of 0;
// from there whole periods by periodFromZero (nothing cancels or underflows), and the last partial period the same way.
function stableCentre(x,y,N,R2,C){
 let n=0, phase=0, logD=0; const top=0.5*Math.log(R2);
 while(n<N){
  const r=Math.hypot(x,y);
  if(r===0) return [NaN,-Infinity,n+1];
  if(Math.log(r)>top) break;
  if(r<C.rho){
   let lr=Math.log(r), t=Math.atan2(y,x);
   while(n+C.p<=N){ const q=periodFromZero(lr,t,C); if(!q) return [NaN,-Infinity,n]; phase=wrapA(phase+q.aD); logD+=q.lD; lr=q.lr; t=wrapA(q.t); n+=C.p; }
   if(n<N){                                                // partial period: steps 0 … N−n−1 from z near 0
    const w=C.w, e=Math.exp(2*lr), sr=e*Math.cos(2*t), si=e*Math.sin(2*t); let er=1,ei=0;
    phase=wrapA(phase+t); logD+=Math.LN2+lr; n++;
    for(let j=1;n<N;j++,n++){ const zr=w[2*j]+sr*er-si*ei, zi=w[2*j+1]+sr*ei+si*er;   // j = steps since the point near 0
      phase=wrapA(phase+Math.atan2(zi,zr)); logD+=Math.LN2+Math.log(Math.hypot(zr,zi));
      const qr=er*er-ei*ei, qi=2*er*ei, nr=2*(w[2*j]*er-w[2*j+1]*ei)+sr*qr-si*qi, ni=2*(w[2*j]*ei+w[2*j+1]*er)+sr*qi+si*qr; er=nr; ei=ni; }
   }
   return [phase,logD,n];
  }
  phase=wrapA(phase+Math.atan2(y,x)); logD+=Math.LN2+Math.log(r);
  const t=x*x-y*y+C.cr; y=2*x*y+C.ci; x=t; n++;
 }
 return [phase,logD,n];
}
// Monomial calibration: exact angular dynamics, independent of radial underflow.
// The Gaussian angular aperture is a local model of a finite pixel, not a change
// to the orbit. Average the complex resultant before taking its magnitude.
function monomialCoherence(x,y,d,N,R2,stopMode,sigma){
  const radius=Math.hypot(x,y);
  if(!(radius>0)||!Number.isFinite(radius))return NaN;
  let count=N, logRadius=Math.log(radius), logR=.5*Math.log(R2);
  if(stopMode!=='fixed'){
    count=0;
    while(count<N&&(stopMode==='inward'?logRadius>=logR:logRadius<=logR)){
      count++;logRadius*=d;
    }
  }
  if(count<2)return NaN;
  const theta=Math.atan2(y,x);
  let phase=(d-1)*theta,frequency=d-1,re=0,im=0;
  for(let n=0;n<count;n++){
    const q=frequency*sigma;
    // Remaining Gaussian weights are negligible at this bound.
    if(q>=9)break;
    const weight=Math.exp(-.5*q*q);
    re+=weight*Math.cos(phase);im+=weight*Math.sin(phase);
    phase=(phase*d)%(2*Math.PI);frequency*=d;
  }
  return Math.min(1,Math.hypot(re,im)/count);
}
onmessage=e=>{
  const m=e.data, {W,y0row,rows,or,oi,exr,exi,eyr,eyi,maxIt,kind,pw,kr,ki,R2,stopMode,needD,needDLD,dldIterations,polar,polarCx,polarCy,polarRadius,polarH,polarAngle,logPolar,logAngleSpan,logOuter,logSpan,bottcher,bottcherGMin,bottcherGMax,bottcherCritical}=m;
  const escapeR2=stopMode==='outward'&&!m.coherence?certifiedEscapeR2(R2,kind,pw,kr,ki):R2;
  const N=W*rows, OH=m.orbitHistory?new Uint16Array(N*4):null, history=OH?OrbitHistory.sampler(m.orbitHistory):null, T=new Uint16Array(N), F=new Float32Array(N), S=needD?new Float64Array(N):null, DLD=needDLD?new Float32Array(N):null, A=needD?new Float64Array(N):null, C=m.coherence?new Float64Array(N):null;
  const Rate=m.needRate?new Float32Array(N).fill(NaN):null;
  const G=bottcher||m.needCoordinate||m.needReturnGreen?new Float64Array(N).fill(NaN):null;
  const CQ=m.needCoordinate?new Float64Array(N).fill(NaN):null,CA=m.needCoordinate?new Float64Array(N).fill(NaN):null;
  const M=m.mandel?new Float32Array(N*4).fill(NaN):null;
  if(m.expo) m.expo.maxIt=maxIt;
  if(m.expparam) m.expparam.maxIt=maxIt;
  if(m.fam) m.fam.maxIt=maxIt;
  const K=!OH&&(m.expo||m.expparam||m.fam)?new Uint8Array(N):null, Pd=K?new Uint16Array(N):null, X=K?new Float64Array(2*N):null, nch=m.fam?m.fam.nch:0, Y=!OH&&m.fam?new Float32Array(N*nch):null, FQ=!OH&&m.fam?new Float64Array(20):null;
  const julia=kind===1, eps=julia?1e-13:0, quick=!julia&&pw===2, add=julia?0:1, ilp=pw>1?1/Math.log(pw):0;
  let minN=1e9;
  const monomial=m.coherence&&julia&&!polar&&!bottcher&&kr===0&&ki===0&&Number.isInteger(pw)&&pw>=2;
  const pixelStep=Math.max(Math.hypot(exr,exi),Math.hypot(eyr,eyi));
  // Use degree-aware arithmetic for detailed native integer-degree views.
  // Home thumbnails and inverse/specialized coordinate kernels are unchanged.
  const nativePrecision=!OH&&typeof JuliaPrecision!=='undefined'&&!!m.fullOrbit&&julia&&Number.isInteger(pw)&&pw>=2&&pw<=10&&!bottcher&&!m.fam&&!m.expo&&!m.returnMap&&!m.geometry&&m.tag!=='home';
  const exactCross=nativePrecision&&pw===4&&m.seedText?.[0]===JuliaPrecision.crossSeed&&ki===0;
  const precise=nativePrecision&&(pixelStep<1e-7||JuliaPrecision.digitsFor(pixelStep,pw)>30||(exactCross&&pixelStep<1e-4))?JuliaPrecision.create(pixelStep,pw,kr,ki,m.seedText):null;
  const rayStates=bottcher?Array.from({length:W},()=>({})):null;
  for(let r=0;r<rows;r++){
    const Rw=y0row+r, rr=or+Rw*eyr, ri=oi+Rw*eyi;
    for(let x=0;x<W;x++){
      let pr=rr+x*exr, pq=ri+x*exi; const i=r*W+x;
      if(bottcher){
        const t=(Rw+0.5)/polarH;
        const u=Math.exp(Math.log(bottcherGMax)*(1-t)+Math.log(bottcherGMin)*t);
        const theta=polarAngle+2*Math.PI*((x+0.5)/W-0.5);
        [pr,pq]=kind===1?bottcherInverse(u,theta,kr,ki,pw,bottcherCritical||0,rayStates[x]):pw===2?parameterInverse(u,theta,rayStates[x]):[NaN,NaN];
        if(Number.isFinite(pr)&&Number.isFinite(pq)){const measured=kind===1?bottcherPotential(pr,pq,kr,ki,pw):bottcherPotential(pr,pq,pr,pq,2);if(measured>0&&Number.isFinite(measured))G[i]=Math.log(measured);}
      } else if(polar){ const theta=polarAngle+(logPolar?(logAngleSpan||2*Math.PI):2*Math.PI)*((x+0.5)/W-0.5), radius=logPolar?Math.exp(logOuter-logSpan*(Rw+0.5)/polarH):polarRadius*(Rw+0.5)/polarH; pr=polarCx+radius*Math.cos(theta); pq=polarCy+radius*Math.sin(theta); }
      if(OH){history.sample(pr,pq,maxIt,OH,i*4);T[i]=65535;F[i]=NaN;continue;}
      if(!Number.isFinite(pr)||!Number.isFinite(pq)){T[i]=65535;F[i]=NaN;if(S)S[i]=NaN;if(A)A[i]=NaN;if(DLD)DLD[i]=NaN;continue;}
      if(m.firstReturn){T[i]=65535;F[i]=sampleFirstReturn(pr,pq,m.firstReturn);continue;}
      if(m.returnMap){if(m.needReturnGreen&&G){const {scale:s,c,degree=2}=m.returnMap;const g=bottcherPotential(s.re*pr-s.im*pq,s.re*pq+s.im*pr,c.re,c.im,degree);if(g>0&&Number.isFinite(g))G[i]=Math.log(g);}const q=sampleReturnMap(pr,pq,maxIt,m.returnMap);T[i]=q.esc?q.n:65535;F[i]=0;if(S){S[i]=q.S;A[i]=q.angle;}if(C)C[i]=NaN;if(DLD)DLD[i]=NaN;if(q.esc)minN=Math.min(minN,q.n);continue;}
      if(M){const q=mandelProbe(pr,pq,maxIt,m.mandel.mandelInterior,m.mandel.mandelExterior,m.mandel.mandelCommon);M.set(q.slice(0,4),4*i);T[i]=q[0]===1?q[4]:65535;if(q[0]===1)minN=Math.min(minN,q[4]);continue;}
      if(m.fam){const q=sampleFamily(pr,pq,m.fam,FQ);T[i]=q[0];F[i]=q[1];if(S){S[i]=q[2];A[i]=q[3];}if(C)C[i]=NaN;if(DLD)DLD[i]=NaN;K[i]=q[4];Pd[i]=q[5];X[2*i]=q[6];X[2*i+1]=q[7];const b=i*nch;for(let k=0;k<6;k++)Y[b+k]=q[8+k];if(nch>6)for(let k=0;k<6;k++)Y[b+6+k]=q[14+k];if(q[0]!==65535&&q[0]<minN)minN=q[0];continue;}
      if(m.expparam){const q=sampleExponentialParameter(pr,pq,m.expparam);T[i]=q[0];F[i]=0;if(S){S[i]=q[1];A[i]=q[2];}if(C)C[i]=NaN;if(DLD)DLD[i]=NaN;K[i]=q[3];Pd[i]=q[4];X[2*i]=q[5];X[2*i+1]=q[6];if(q[0]!==65535&&q[0]<minN)minN=q[0];continue;}
      if(m.expo){if(m.expCoord)[pr,pq]=exponentialLift(pr,pq);const q=Number.isFinite(pr)&&Number.isFinite(pq)?sampleExponential(pr,pq,m.expo):[65535,NaN,NaN,7,0,NaN,NaN];T[i]=q[0];F[i]=0;if(S){S[i]=q[1];A[i]=q[2];}if(C)C[i]=NaN;if(DLD)DLD[i]=NaN;K[i]=q[3];Pd[i]=q[4];X[2*i]=q[5];X[2*i+1]=q[6];if(q[0]!==65535&&q[0]<minN)minN=q[0];continue;}
      if(m.geometry){const q=geometrySample(m.geometry,pr,pq,m.geometryDepth,m.geometryParams);T[i]=q[0]?q[1]:65535;F[i]=q[1];if(q[0])minN=Math.min(minN,q[1]);if(S)S[i]=NaN;if(A)A[i]=NaN;if(C)C[i]=NaN;if(DLD)DLD[i]=NaN;continue;}
      if(m.normalizedPhase){const q=normalizedCentre(pr,pq,Math.min(maxIt,m.centre.cap),Math.max(4,escapeR2),m.centre);A[i]=q[0];S[i]=q[1];T[i]=q[2];continue;}
      if(m.stablePhase){const q=stableCentre(pr,pq,Math.min(maxIt,m.centre.cap),Math.max(4,escapeR2),m.centre);A[i]=q[0];S[i]=Math.max(0,q[1]);T[i]=q[2];continue;}
      if(CQ){
        const q=julia?juliaCoordinateLogDerivative(pr,pq,kr,ki,pw,maxIt,precise):coordinateLogDerivative(pr,pq,maxIt);
        if(q){CQ[i]=q.logAbs;CA[i]=q.angle;G[i]=q.logG;}
        if(m.coordinateOnly&&!needD&&!needDLD){
          T[i]=q?q.escapeStep:65535;F[i]=q?q.escapeF:NaN;
          if(q)minN=Math.min(minN,q.escapeStep);
          continue;
        }
      }
      let zr,zi,cr,ci,dr,di;
      if(julia){ zr=pr; zi=pq; cr=kr; ci=ki; dr=1; di=0; }
      else {
        cr=pr; ci=pq; zr=0; zi=0; dr=0; di=0;
        if(quick && !needD && !needDLD && !Rate && stopMode==='outward' && R2>=4){ const xr=cr-0.25, q=xr*xr+ci*ci; if(q*(q+xr)<=0.25*ci*ci || (cr+1)*(cr+1)+ci*ci<=0.0625){ T[i]=65535; continue; } }
      }
      let sumCos=0,sumSin=0,phaseCount=0;
      const angularSigma=monomial?Math.max(16*Number.EPSILON,pixelStep/(Math.sqrt(12)*Math.hypot(pr,pq))):0;
      const calibrated=monomial?monomialCoherence(pr,pq,pw,maxIt,R2,stopMode,angularSigma):NaN;
       let zr2=zr*zr, zi2=zi*zi, n=0, qr=zr, qi=zi, lim=8, cnt=0, inside=false;
      const preciseZ=precise?precise.initial(zr,zi):null;
      let logD=0,phaseD=0,rateSum=0;
      if(needDLD){
        let x=zr,y=zi,total=0;
        const dlz=precise?precise.initial(x,y):null;
        const sphere=(x,y)=>{
          const scale=Math.max(1,Math.abs(x),Math.abs(y)),u=x/scale,v=y/scale,t=1/scale,d=u*u+v*v+t*t;
          return [2*u*t/d,2*v*t/d,(u*u+v*v-t*t)/d];
        };
        let prev=sphere(x,y);
        for(let step=0;step<dldIterations;step++){
          let wr,wi;
          if(pw===2){wr=x*x-y*y;wi=2*x*y;}
          else if(!Number.isInteger(pw)||pw<2){[wr,wi]=principalPower(x,y,pw);}
          else {wr=x;wi=y;for(let q=2;q<pw;q++){const t=wr*x-wi*y;wi=wr*y+wi*x;wr=t;}}
          if(dlz){precise.step(dlz);[x,y]=precise.value(dlz);}else{x=wr+cr;y=wi+ci;}
          if(!Number.isFinite(x)||!Number.isFinite(y))break;
          const next=sphere(x,y);
          const dx=Math.abs(next[0]-prev[0]),dy=Math.abs(next[1]-prev[1]),dz=Math.abs(next[2]-prev[2]);
          total+=Math.pow(dx,1/64)+Math.pow(dy,1/64)+Math.pow(dz,1/64);
          prev=next;
          if(dx+dy+dz<1e-12 && Math.hypot(x,y)>10)break;
        }
        DLD[i]=total;
      }
      while(stopMode==='fixed' ? n<maxIt : stopMode==='inward' ? zr2+zi2>=R2 : zr2+zi2<=escapeR2){
        if(n>=maxIt){ if(stopMode!=='fixed')inside=true; break; }
        if(Rate&&julia)rateSum+=Math.log(pw)+(pw-1)*Math.log(Math.hypot(zr,zi));
        if(m.coherence&&!monomial&&julia&&pw>0&&(zr!==0||zi!==0)){const a=(pw-1)*Math.atan2(zi,zr);sumCos+=Math.cos(a);sumSin+=Math.sin(a);phaseCount++;}
         if(preciseZ){
          if(needD){logD+=Math.log(pw)+(pw-1)*Math.log(Math.hypot(zr,zi));phaseD=(phaseD+(pw-1)*Math.atan2(zi,zr))%(2*Math.PI);}
          precise.step(preciseZ);[zr,zi]=precise.value(preciseZ);
         } else if(m.angle && !m.even && m.angle!==pw){
          const t=m.angle*Math.atan2(zi,zr), radius=Math.pow(zr2+zi2,pw/2);
          zr=radius*Math.cos(t)+cr; zi=radius*Math.sin(t)+ci;
        } else if(pw===2){
          if(needD){ const t=2*(zr*dr-zi*di)+add; di=2*(zr*di+zi*dr); dr=t; }
          zi=2*zr*zi+ci; zr=zr2-zi2+cr;
        } else if(m.even){
          const scale=Math.pow(zr2+zi2,(pw-2)/2);
          zi=2*zr*zi*scale+ci; zr=(zr2-zi2)*scale+cr;
        } else if(!Number.isInteger(pw) || pw<2){
          const [wr,wi]=principalPower(zr,zi,pw);
          if(needD){ const [ar,ai]=principalPower(zr,zi,pw-1); const t=pw*(ar*dr-ai*di)+add; di=pw*(ar*di+ai*dr); dr=t; }
          zr=wr+cr; zi=wi+ci;
        } else {
          let wr=zr, wi=zi; for(let k=2;k<pw;k++){ const t=wr*zr-wi*zi; wi=wr*zi+wi*zr; wr=t; }
          if(needD){ const t=pw*(wr*dr-wi*di)+add; di=pw*(wr*di+wi*dr); dr=t; }
          const t=wr*zr-wi*zi+cr; zi=wr*zi+wi*zr+ci; zr=t;
        }
        zr2=zr*zr; zi2=zi*zi; n++;
        if(Rate&&!julia)rateSum+=Math.log(pw)+(pw-1)*Math.log(Math.hypot(zr,zi));
        if(!Number.isFinite(zr2+zi2)){ if(Number.isNaN(zr2+zi2)){inside=true;} break; }
        if(!m.fullOrbit && !m.coherence && stopMode==='outward' && Math.abs(zr-qr)+Math.abs(zi-qi)<=eps){ inside=true; break; }
        if(++cnt===lim){ cnt=0; lim<<=1; qr=zr; qi=zi; }
      }
      if(Rate&&n)Rate[i]=rateSum/n;
      if(needD){S[i]=preciseZ?(logD>40?logD:Math.log1p(Math.exp(logD))):Math.log1p(Math.hypot(dr,di));A[i]=preciseZ?(logD===-Infinity?NaN:Math.atan2(Math.sin(phaseD),Math.cos(phaseD))):(dr===0&&di===0)?NaN:Math.atan2(di,dr);if(C)C[i]=monomial?calibrated:phaseCount>=2?Math.min(1,Math.hypot(sumCos,sumSin)/phaseCount):NaN;}
      if(inside){ T[i]=65535; continue; }
      if(n<minN) minN=n;
      T[i]=n; F[i]=stopMode==='outward' && pw>1 ? 1-Math.log(Math.max(1e-300,Math.log2(Math.max(1.000001,zr2+zi2))*0.5))*ilp : 0;
      if(needD){S[i]=preciseZ?(logD>40?logD:Math.log1p(Math.exp(logD))):Math.log1p(Math.hypot(dr,di));A[i]=preciseZ?(logD===-Infinity?NaN:Math.atan2(Math.sin(phaseD),Math.cos(phaseD))):(dr===0&&di===0)?NaN:Math.atan2(di,dr);if(C)C[i]=monomial?calibrated:phaseCount>=2?Math.min(1,Math.hypot(sumCos,sumSin)/phaseCount):NaN;}
    }
  }
  postMessage({tag:m.tag,id:m.id,job:m.job,pass:m.pass,y0row,rows,T,F,S,A,C,DLD,G,CQ,CA,M,K,Pd,X,Y,OH,Rate,minN},[T.buffer,F.buffer,...(OH?[OH.buffer]:[]),...(Rate?[Rate.buffer]:[]),...(CQ?[CQ.buffer,CA.buffer]:[]),...(K?[K.buffer,Pd.buffer,X.buffer]:[]),...(Y?[Y.buffer]:[]),...(M?[M.buffer]:[]),...(G?[G.buffer]:[]),...(S?[S.buffer,A.buffer]:[]),...(C?[C.buffer]:[]),...(DLD?[DLD.buffer]:[])]);
};`;
// Principal branch: z^p = exp(p (ln|z| + i Arg(z))), Arg in (-pi,pi].
// For noninteger p this map is discontinuous across the negative real axis.
function principalPower(zr,zi,p){
  const m=Math.hypot(zr,zi);
  if(m===0) return p>0?[0,0]:[NaN,NaN];
  const a=p*Math.atan2(zi,zr), r=Math.pow(m,p);
  return [r*Math.cos(a),r*Math.sin(a)];
}
const EMBEDDED=/(?:^\?|&)embed=1(?:&|$)/.test(location.search);   // one screen of a multi-screen layout: fewer workers each
const NW=EMBEDDED?2:Math.max(2,Math.min(8,(navigator.hardwareConcurrency||4)));
const workerURL=URL.createObjectURL(new Blob(['('+installOrbitHistory.toString()+')(self);\n','('+installJuliaPrecision.toString()+')(self);\n','('+FamilyKernels.kernelSource+')(self);\n',sampleReturnMap.toString(),'\n',FibonacciReturn.sample.toString(),'\n',geometrySample.toString(),'\n',ExponentialMath.exponentialLift.toString(),'\n',ExponentialMath.sampleExponential.toString(),'\n',ExponentialMath.sampleExponentialParameter.toString(),'\n',(typeof mandelProbe==='function'?mandelProbe.toString():''),'\n',coordinateLogDerivative.toString(),'\n',juliaCoordinateLogDerivative.toString(),'\n',WORKER_SRC],{type:'text/javascript'}));
const idle=[]; let queue=[];
for(let i=0;i<NW;i++){ const w=new Worker(workerURL); w.onmessage=onStrip; idle.push(w); }
function pump(){ while(idle.length && queue.length){ idle.pop().postMessage(queue.shift()); } }
// Green potential always uses its own outward escape calculation, independent of the experimental stop mode.
let expoCache={key:'',P:null};
function expoParams(e){
  if(!e.expo) return null;
  const field=!e.field?null:cfg.mode==='xnonlin'?'nonlinear':cfg.mode==='xdrift'?'drift':null;
  const key=JSON.stringify([expoSystem(cfg),field,!!e.explore,cfg.expAnchor,cfg.expPeriod,cfg.expQ,cfg.expR,cfg.expNorm,cfg.expMethod,cfg.expExp,cfg.expEsc]);
  if(expoCache.key!==key){
    let P;
    try{ P=ExponentialMath.workerParams(expoSystem(cfg),{field,explore:!!e.explore,anchor:cfg.expAnchor,period:cfg.expPeriod,q:cfg.expQ,R:cfg.expR,norm:cfg.expNorm,method:cfg.expMethod,exponent:cfg.expExp,escRe:cfg.expEsc,
      anchors:field?null:[cfg.expAnchor.re,cfg.expAnchor.im]}); }
    catch(err){ P=ExponentialMath.workerParams(expoSystem(cfg),{escRe:cfg.expEsc}); setTimeout(()=>typeof toast==='function'&&toast('Anchor is not a cycle of this map: '+err.message+'. Field layers need a fixed point or cycle.',3600),0); }
    expoCache={key,P};
  }
  return expoCache.P;
}
const engMsg=e=>({angle:e.angle,even:!!e.even,fam:e.fam?familyParams(e):null,expCoord:!!e.expCoord,expparam:e.expparam?ExponentialMath.parameterParams({coord:e.expparam.coord}):null,returnMap:e.returnMap,firstReturn:e.firstReturn,expo:expoParams(e),coherence:cfg.mode==='coherence'||(cfg.mode==='compare'&&cfg.panels.includes('coherence')),normalizedPhase:cfg.mode==='normphase'&&!!e.centre,stablePhase:cfg.mode==='stablephase'&&!!e.centre,centre:(cfg.mode==='normphase'||cfg.mode==='stablephase')&&e.centre?e.centre:null,geometry:e.geometry,geometryDepth:e.geometryDepth,geometryParams:e.geometryParams,kind:e.kind,pw:e.pw,kr:e.kr,ki:e.ki,seedText:e.kind===1&&e.kr===cfg.seed.re&&e.ki===cfg.seed.im?juliaSeedParts(cfg.seed):null,fullOrbit:!!cfg.fullOrbit&&e.kind===1&&!e.returnMap&&!e.fam&&!e.expo&&!e.geometry,R2:cfg.mode==='potential'?256:distanceActive()&&!e.geometry?Math.max(e.R2,4,(Math.hypot(e.kr,e.ki)+1)**2):e.R2,stopMode:cfg.mode==='potential'||distanceActive()?'outward':cfg.stopMode});

// Worker parameters of a kernel family; cached by the system key so a layer switch does not rebuild them.
let famCache={key:'',P:null};
function familyParams(e){
  if(e.fam==='henon'&&e.henonFixedZ)return FamilyKernels.workerParams('henon',cfg.fk,{henonFixedZ:e.henonFixedZ});
  const key=FamilyKernels.systemKey(cfg);
  if(famCache.key!==key){ try{ famCache={key,P:FamilyKernels.workerParams(e.famSpace,cfg.fk,{...FamilyKernels.computeFlags(e.famSpace,cfg.mode),relativeBranch:cfg.relativeBranch,ret:FamilyKernels.returnOf(cfg)})}; }catch(err){ famCache={key,P:null}; setTimeout(()=>typeof toast==='function'&&toast(err.message,3600),0); } }
  return famCache.P;
}
// the same orbit on the main thread, for single points (pin, cross-sections)
function orbit(pr,pq,maxIt,e){
  if(e.fam){ const q=FamilyKernels.classifyPoint(cfg,pr,pq,maxIt); if(!q||q.state!==1) return {esc:false,n:maxIt,cycle:q?.state===2||q?.state===3}; return {esc:true,n:q.n,mu:q.n,absD:Math.expm1(Math.min(700,q.S)),S:q.S,an:NaN}; }
  if(e.expparam){ const q=sampleExponentialParameter(pr,pq,{...ExponentialMath.parameterParams({coord:e.expparam.coord}),maxIt}); return q[3]===2?{esc:true,n:q[0],mu:q[0],absD:Math.expm1(Math.min(700,q[1])),S:q[1],an:NaN}:{esc:false,n:maxIt,cycle:q[3]===3}; }
  if(e.returnMap){ const q=sampleReturnMap(pr,pq,maxIt,e.returnMap); return q.esc?{esc:true,n:q.n,mu:q.n,absD:Math.expm1(q.S),S:q.S,an:NaN}:{esc:false,n:q.n,cycle:q.cycle}; }
  let zr,zi,cr,ci,dr,di; const pw=e.pw, add=e.kind?0:1, eps=e.kind?1e-13:0;
  if(e.kind){ zr=pr; zi=pq; cr=e.kr; ci=e.ki; dr=1; di=0; } else { cr=pr; ci=pq; zr=0; zi=0; dr=0; di=0; }
  let n=0, qr=zr, qi=zi, lim=8, cnt=0;
  const full=!!cfg.fullOrbit&&e.kind===1, seedText=cr===cfg.seed.re&&ci===cfg.seed.im?juliaSeedParts(cfg.seed):null, precision=full?JuliaPrecision.create(view.w/Math.max(1,Wd),pw,cr,ci,seedText):null,pz=precision?precision.initial(zr,zi):null;
  let logD=0;
  const escapeR2=certifiedEscapeR2(e.R2,e.kind,pw,cr,ci);
  while(zr*zr+zi*zi<=escapeR2){
    if(n>=maxIt) return {esc:false,n};
    if(pz){logD+=Math.log(pw)+(pw-1)*Math.log(Math.hypot(zr,zi));precision.step(pz);[zr,zi]=precision.value(pz);}
    else if(e.angle&&!e.even&&e.angle!==pw){
      const t=e.angle*Math.atan2(zi,zr),radius=Math.pow(zr*zr+zi*zi,pw/2);
      zr=radius*Math.cos(t)+cr;zi=radius*Math.sin(t)+ci;dr=di=NaN;
    }
    else if(pw===2){ const t=2*(zr*dr-zi*di)+add; di=2*(zr*di+zi*dr); dr=t; const u=zr*zr-zi*zi+cr; zi=2*zr*zi+ci; zr=u; }
    else if(e.even){
      const scale=Math.pow(zr*zr+zi*zi,(pw-2)/2);
      const x=(zr*zr-zi*zi)*scale+cr;
      zi=2*zr*zi*scale+ci;zr=x;dr=di=NaN;
    }
    else if(!Number.isInteger(pw)||pw<2){const [wr,wi]=principalPower(zr,zi,pw);const [ar,ai]=principalPower(zr,zi,pw-1);const t=pw*(ar*dr-ai*di)+add;di=pw*(ar*di+ai*dr);dr=t;zr=wr+cr;zi=wi+ci;}
    else { let wr=zr, wi=zi; for(let k=2;k<pw;k++){ const t=wr*zr-wi*zi; wi=wr*zi+wi*zr; wr=t; }
      const t=pw*(wr*dr-wi*di)+add; di=pw*(wr*di+wi*dr); dr=t; const u=wr*zr-wi*zi+cr; zi=wr*zi+wi*zr+ci; zr=u; }
    n++;
    if(!Number.isFinite(zr)||!Number.isFinite(zi))return {esc:!Number.isNaN(zr+zi),n};
    if(!full&&Math.abs(zr-qr)+Math.abs(zi-qi)<=eps) return {esc:false,n,cycle:true};
    if(++cnt===lim){ cnt=0; lim<<=1; qr=zr; qi=zi; }
  }
  const m=Math.hypot(zr,zi), ad=pz?Math.exp(logD):Math.hypot(dr,di), lp=Math.log(pw);
  if(pw<=1)return {esc:true,n,mu:n,absD:ad,S:Math.log1p(ad),an:NaN};
  // an = |∇μ| from the chain rule: μ = const − log_p G, G ≈ p⁻ⁿ ln|zₙ|  ⇒  |∇μ| = |D| / (|z| ln|z| ln p)
  return {esc:true,n,mu:n+1-Math.log(Math.log2(m))/lp,absD:ad,S:pz?(logD>40?logD:Math.log1p(Math.exp(logD))):Math.log1p(ad),an:pz?Math.exp(logD-Math.log(m*Math.log(m)*lp)):ad/(m*Math.log(m)*lp)};
}

/* ---------- camera: centre, width (complex units across the screen), angle ---------- */
// Escape potential normalized for the dynamical plane, or for c in the parameter plane.
// Stop once the remaining logarithmic correction is negligible. Zero means no escape detected.
function bottcherPotential(zr,zi,cr,ci,d){
  const cutoff=Math.log1p(Math.hypot(cr,ci))+40;
  let weight=1;
  for(let n=0;n<2048;n++){
    const r=Math.hypot(zr,zi);
    if(r>1&&d*Math.log(r)>=cutoff)return weight*Math.log(r);
    const a=d*Math.atan2(zi,zr),m=Math.pow(r,d);
    zr=m*Math.cos(a)+cr;zi=m*Math.sin(a)+ci;weight/=d;
    if(!Number.isFinite(zr)||!Number.isFinite(zi))return NaN;
    if(weight===0)return 0;
  }
  return 0;
}
// Lift a fixed-angle radial path from infinity. At every inverse level choose the root
// continuous with its previous value, never the root closest to the asymptotic angle alone.
function bottcherInverse(u,theta,cr,ci,d=2,critical=0,state=null){
  const fail=[NaN,NaN],TAU=2*Math.PI;
  if(!(u>0)||!Number.isFinite(u)||!Number.isInteger(d)||d<2||u<=critical)return fail;
  if(cr===0&&ci===0)return [Math.exp(u)*Math.cos(theta),Math.exp(u)*Math.sin(theta)];
  const cutoff=Math.log1p(Math.hypot(cr,ci))+40;
  let g=Math.max(u,cutoff/d),angles=[theta],prev=[],step=.45,attempts=0;
  function lift(v,old){
    let k=0,h=v;
    while(d*h<cutoff&&k<64){h*=d;k++;if(angles[k]===undefined)angles[k]=Math.atan2(Math.sin(d*angles[k-1]),Math.cos(d*angles[k-1]));}
    if(h>700||k===64)return null;
    const a=angles[k],m=Math.exp(h),out=[];
    let x=m*Math.cos(a),y=m*Math.sin(a);
    out[k]=[x,y];
    for(let j=k-1;j>=0;j--){
      const xr=x-cr,yi=y-ci,r=Math.hypot(xr,yi);
      if(!(r>0)||!Number.isFinite(r))return null;
      const arg=Math.atan2(yi,xr),ref=old[j]?Math.atan2(old[j][1],old[j][0]):angles[j];
      const t=(arg+TAU*Math.round((d*ref-arg)/TAU))/d;
      const change=Math.abs(Math.atan2(Math.sin(t-ref),Math.cos(t-ref)));
      if(change>Math.PI/(3*d))return null;
      const mag=Math.pow(r,1/d);x=mag*Math.cos(t);y=mag*Math.sin(t);out[j]=[x,y];
    }
    return out;
  }
  if(state&&state.g>=u&&state.prev){g=state.g;prev=state.prev;angles=state.angles;}else{prev=lift(g,[]);if(!prev)return fail;}
  while(g>u*(1+1e-14)&&attempts++<512){
    const next=Math.max(u,g*Math.exp(-step)),q=lift(next,prev);
    if(!q){step/=2;if(step<1e-7)return fail;continue;}
    prev=q;g=next;step=Math.min(.45,step*1.35);
  }
  if(g>u*(1+1e-14))return fail;
  const z=prev[0],check=bottcherPotential(z[0],z[1],cr,ci,d);
  if(!Number.isFinite(check)||Math.abs(check-u)>Math.max(2e-12,u*2e-5))return fail;
  if(state){state.g=g;state.prev=prev;state.angles=angles;}
  return z;
}

// Numerical parameter-plane uniformization for z -> z²+c.
// Phi_M(c) = c * product_{k>=1}(1+c/z_k²)^(1/2^k), z_1=c.
// Principal logarithms are continued locally with a damped Newton solve.
// Return NaN on nonconvergence; do not silently display incorrect coordinates.
function parameterLogPhi(cr,ci){
 let zr=cr,zi=ci,dr=1,di=0,lr=0,li=0,ar=0,ai=0,weight=.5;
 const cm=cr*cr+ci*ci;if(cm<1e-24)return null;
 const cmag=Math.sqrt(cm);lr=Math.log(cmag);li=Math.atan2(ci,cr);
 ar=cr/cm;ai=-ci/cm;
 for(let k=1;k<=34;k++){
   if(2*Math.log(Math.hypot(zr,zi))>=Math.log1p(Math.hypot(cr,ci))+40)break;
   const qr=zr*zr-zi*zi,qi=2*zr*zi,den=qr*qr+qi*qi;
   if(!(den>1e-290))return null;
   const vr=(cr*qr+ci*qi)/den,vi=(ci*qr-cr*qi)/den;
   const tr=1+vr,ti=vi,tm=Math.hypot(tr,ti);
   if(!(tm>1e-280))return null;
   lr+=weight*Math.log(tm);li+=weight*Math.atan2(ti,tr);
   // derivative of c/z² = 1/z² - 2c z'/z³
   const invr=qr/den,invi=-qi/den;
   const d1r=dr*invr-di*invi,d1i=dr*invi+di*invr;
   const pr=cr*d1r-ci*d1i,pi=cr*d1i+ci*d1r;
   const zn=zr*zr+zi*zi, izr=zr/zn, izi=-zi/zn;
   const vrp=invr-2*(pr*izr-pi*izi),vip=invi-2*(pr*izi+pi*izr);
   const tden=tr*tr+ti*ti;
   ar+=weight*(vrp*tr+vip*ti)/tden;
   ai+=weight*(vip*tr-vrp*ti)/tden;
   const nr=qr+cr,ni=qi+ci;
   const ndr=2*(zr*dr-zi*di)+1,ndi=2*(zr*di+zi*dr);
   zr=nr;zi=ni;dr=ndr;di=ndi;
   weight*=.5;
   if(!Number.isFinite(zr)||!Number.isFinite(dr)||weight<1e-11)break;
 }
 return [lr,li,ar,ai];
}
function parameterInverseFar(u,theta){
 const wr=Math.exp(u)*Math.cos(theta),wi=Math.exp(u)*Math.sin(theta);
 let cr=wr-.5,ci=wi;
 for(let n=0;n<28;n++){
   const a=parameterLogPhi(cr,ci);if(!a)return [NaN,NaN];
   const er=a[0]-u,ei=Math.atan2(Math.sin(a[1]-theta),Math.cos(a[1]-theta));
   if(Math.hypot(er,ei)<2e-6)return [cr,ci];
   const den=a[2]*a[2]+a[3]*a[3];if(!(den>1e-22))break;
   let sr=(er*a[2]+ei*a[3])/den,si=(ei*a[2]-er*a[3])/den;
   const maxStep=Math.max(.025,Math.hypot(cr,ci)*.35),m=Math.hypot(sr,si);
   if(m>maxStep){sr*=maxStep/m;si*=maxStep/m;}
   cr-=sr;ci-=si;
 }
 return [NaN,NaN];
}

// Continue a parameter ray using dc/d(log G)=G/(Phi'_M/Phi_M).
// The logarithmic derivative is single-valued even where an argument branch is not.
function parameterRaySlope(cr,ci){
  let x=cr,y=ci,dx=1,dy=0,w=1;
  const cutoff=Math.log1p(Math.hypot(cr,ci))+40;
  for(let k=0;k<80;k++){
    const m=Math.hypot(x,y),l=Math.log(m);
    if(2*l>=cutoff){
      const den=dx*dx+dy*dy;if(!(den>0)||!Number.isFinite(den))return null;
      return [l*(x*dx+y*dy)/den,l*(y*dx-x*dy)/den,w*l];
    }
    const nr=x*x-y*y+cr,ni=2*x*y+ci,dr=2*(x*dx-y*dy)+1,di=2*(x*dy+y*dx);
    x=nr;y=ni;dx=dr;dy=di;w*=.5;
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return null;
  }
  return null;
}
function parameterInverse(u,theta,state=null){
  const fail=[NaN,NaN];if(!(u>0)||!Number.isFinite(u))return fail;
  const reuse=state&&state.g>=u&&state.z,start=reuse?state.g:Math.max(3,u),z=reuse?state.z:parameterInverseFar(start,theta);
  if(!Number.isFinite(z[0]))return fail;
  let x=z[0],y=z[1],g=Math.log(start),end=Math.log(u),h=.18,tries=0;
  function rk(x,y,h){
    const a=parameterRaySlope(x,y);if(!a)return null;
    const b=parameterRaySlope(x+h*a[0]/2,y+h*a[1]/2);if(!b)return null;
    const c=parameterRaySlope(x+h*b[0]/2,y+h*b[1]/2);if(!c)return null;
    const d=parameterRaySlope(x+h*c[0],y+h*c[1]);if(!d)return null;
    return [x+h*(a[0]+2*b[0]+2*c[0]+d[0])/6,y+h*(a[1]+2*b[1]+2*c[1]+d[1])/6];
  }
  while(g>end+1e-13&&tries++<3000){
    const step=-Math.min(h,g-end),a=rk(x,y,step),b=rk(x,y,step/2),c=b&&rk(b[0],b[1],step/2);
    const err=a&&c?Math.hypot(a[0]-c[0],a[1]-c[1]):Infinity,tol=2e-8*Math.max(1,Math.hypot(x,y));
    if(err>tol){h/=2;if(h<1e-7)return fail;continue;}
    const nx=c[0]+(c[0]-a[0])/15,ny=c[1]+(c[1]-a[1])/15,q=parameterRaySlope(nx,ny);
    const goal=Math.exp(g+step);
    if(!q||Math.abs(q[2]-goal)>Math.max(2e-7,goal*2e-5)){h/=2;if(h<1e-7)return fail;continue;}
    x=nx;y=ny;g+=step;h=Math.min(.3,h*(err<tol/16?1.6:1.15));
  }
  if(g>end+1e-13)return fail;
  if(state){state.g=u;state.z=[x,y];}
  return [x,y];
}

const wrap=a=>{ a=(a+Math.PI)%TAU; if(a<0) a+=TAU; return a-Math.PI; };
const HOME={cx:-0.75,cy:0,w:3.2,a:0}, view={...HOME};
const cv=$('c'), ctx=cv.getContext('2d');
let DPR=1, Wd=1, Hd=1, SA={t:0,r:0,b:0,l:0};
function fitHome(){
  if(window.GroupViewer?.active()){GroupViewer.setHome();return;}
  HOME.cx=eng.hx; HOME.cy=eng.hy; HOME.a=0;
  if(eng.span) HOME.w=Math.max(eng.span, eng.span*Wd/Hd);
  else { const a=Hd/Wd; HOME.w= a>=0.8 ? 3.2 : 2.6/a; }
}
function readSafe(){ const s=getComputedStyle($('sa')); SA={t:parseFloat(s.paddingTop)||0,r:parseFloat(s.paddingRight)||0,b:parseFloat(s.paddingBottom)||0,l:parseFloat(s.paddingLeft)||0}; }
function resize(){
  DPR=Math.min(window.devicePixelRatio||1,2);
  Wd=Math.max(2,Math.round(cv.clientWidth*DPR)); Hd=Math.max(2,Math.round(cv.clientHeight*DPR));
  cv.width=Wd; cv.height=Hd; readSafe();
  const first=!resize.done; resize.done=true;
  fitHome(); if(first){ Object.assign(view,HOME); renderHome(); } else if(typeof clampView==='function')clampView();
  dirty=true; needDraw=true; if(secOpen) drawPlot();
}
let lastMin=0, boost=1;
const CAP=40000;
function itFor(w){
  const locked=window.CornPhysicalAnchors?.lockedIterations();if(locked>0)return locked;
  if(eng.geometry)return geometryDepth(cfg,w,Wd);
  if(cfg.iter) return cfg.iter;
  if(eng.fam) return FamilyKernels.iterations(eng.famSpace,w,HOME.w,cfg.fk,eng.ret);
  if(eng.expo) return eng.explore?100:400;
  if(eng.expparam) return Math.round(Math.min(8192,512*(1+Math.max(0,Math.log10(HOME.w/w)))));   // slow convergence near |μ| = 1 resolves with depth
  if(engMsg(eng).coherence)return Math.round(Math.min(CAP,Math.max(400,150+260*Math.max(0,Math.log10(HOME.w/w)))));
  const byDepth=150+260*Math.max(0,Math.log10(HOME.w/w)), auto=Math.min(CAP, Math.max(byDepth, lastMin*1.8+400)*boost);
  // a return map counts returns of `period` iterations each: keep the automatic work per point within the same CAP
  return Math.round(eng.returnMap?Math.min(auto,Math.max(24,CAP/eng.returnMap.period)):auto);
}
const depthOf=w=>Math.log2(HOME.w/w);
function precisionWidth(v){return Math.max(2,Wd)*2.5e-15*Math.max(1,Math.abs(v.cx),Math.abs(v.cy));}
function atLimit(v){return v.w<=precisionWidth(v)*(1+1e-9);}
// Circular presentation of the existing full angular/log-depth grid.
// The hole represents the finite inner radial bound, not the critical point.
function circularLog(c=cfg){return c.fractal==='julia'&&c.polar&&c.logPolar&&!c.bottcher&&c.logDomain==='circular';}
function circularLogBounds(w,h){const outer=Math.min(w,h)*.48;return {outer,inner:outer*.025};}
function circularLogUV(px,py,w,h){
  const {outer,inner}=circularLogBounds(w,h), dx=px-w/2,dy=h/2-py,r=Math.hypot(dx,dy);
  const u=(Math.atan2(dy,dx)/(2*Math.PI)+1)%1;
  return {u,t:(outer-r)/(outer-inner)};
}
function circularLogXY(u,t,w,h){
  const {outer,inner}=circularLogBounds(w,h),r=outer-(outer-inner)*t,a=2*Math.PI*u;
  return [w/2+r*Math.cos(a),h/2-r*Math.sin(a)];
}
function toWorld(px,py,v=view){
  if(circularLog()){const {u,t}=circularLogUV(px,py,Wd,Hd);if(t<0||t>1)return [NaN,NaN];px=u*Wd;py=t*Hd;}
  if(cfg.bottcher && (eng.kind===1 || eng.pw===2)){const u=Math.exp(Math.log(cfg.bottcherGMax)*(1-py/Hd)+Math.log(cfg.bottcherGMin)*py/Hd);return eng.kind===1?bottcherInverse(u,v.a+TAU*(px/Wd-.5),eng.kr,eng.ki,eng.pw,bottcherCriticalPotential()):parameterInverse(u,v.a+TAU*(px/Wd-.5));}
  if(cfg.polar){const theta=v.a+(cfg.logPolar?(cfg.logAngleSpan||TAU):TAU)*(px/Wd-.5),r=cfg.logPolar?Math.exp(cfg.logOuter-cfg.logSpan*py/Hd):v.w/2*py/Hd;return [v.cx+r*Math.cos(theta),v.cy+r*Math.sin(theta)];}
  const s=v.w/Wd, ux=(px-Wd/2)*s, uy=-(py-Hd/2)*s, c=Math.cos(v.a), n=Math.sin(v.a);
  return [v.cx+ux*c-uy*n, v.cy+ux*n+uy*c];
}
function toScreen(wx,wy,v=view){
  if(circularLog()){const dx=wx-v.cx,dy=wy-v.cy,r=Math.hypot(dx,dy),t=(cfg.logOuter-Math.log(r))/cfg.logSpan;if(!(t>=0&&t<=1))return [NaN,NaN];const u=(wrap(Math.atan2(dy,dx)-v.a)/TAU+.5+1)%1;return circularLogXY(u,t,Wd,Hd);}
  if(cfg.polar&&!cfg.bottcher){const dx=wx-v.cx,dy=wy-v.cy,r=Math.hypot(dx,dy),angle=wrap(Math.atan2(dy,dx)-v.a);return [Wd*(angle/(cfg.logPolar?(cfg.logAngleSpan||TAU):TAU)+.5),cfg.logPolar?Hd*(cfg.logOuter-Math.log(r))/cfg.logSpan:Hd*r/(v.w/2)];}
  const s=v.w/Wd, dx=wx-v.cx, dy=wy-v.cy, c=Math.cos(v.a), n=Math.sin(v.a);
  return [Wd/2+(dx*c+dy*n)/s, Hd/2-(-dx*n+dy*c)/s];
}
function pinTo(px,py,wx,wy){
  const s=view.w/Wd, ux=(px-Wd/2)*s, uy=-(py-Hd/2)*s, c=Math.cos(view.a), n=Math.sin(view.a);
  view.cx=wx-(ux*c-uy*n); view.cy=wy-(ux*n+uy*c);
}
function gridFor(v,W,H,sx){
  const a=v.a||0, c=Math.cos(a), n=Math.sin(a), exr=sx*c, exi=sx*n, eyr=sx*n, eyi=-sx*c, ox=0.5-W/2, oy=0.5-H/2;
  return {or:v.cx+ox*exr+oy*eyr, oi:v.cy+ox*exi+oy*eyi, exr,exi,eyr,eyi};
}

/* ---------- layers of numbers ---------- */
function newLayer(v,W,H,maxIt,withS){
  return {W,H,sx:v.w/W,cx:v.cx,cy:v.cy,a:v.a||0,w:v.w,maxIt,ring:!!(cfg.polar||cfg.bottcher),bottcher:!!cfg.bottcher,bottcherGMin:cfg.bottcherGMin,bottcherGMax:cfg.bottcherGMax,logPolar:!!cfg.logPolar,logAngleSpan:cfg.logAngleSpan||TAU,logOuter:cfg.logOuter,logSpan:cfg.logSpan,left:H,minN:1e9,T:new Uint16Array(W*H),F:new Float32Array(W*H),G:cfg.bottcher||needCoordinate()?new Float64Array(W*H).fill(NaN):null,CQ:needCoordinate()?new Float64Array(W*H).fill(NaN):null,CA:needCoordinate()?new Float64Array(W*H).fill(NaN):null,S:withS?new Float64Array(W*H):null,A:withS?new Float64Array(W*H):null,C:(cfg.mode==='coherence'||(cfg.mode==='compare'&&cfg.panels.includes('coherence')))?new Float64Array(W*H):null,DLD:cfg.mode==='dld'?new Float32Array(W*H):null,K:null,Pd:null,X:null,imgs:[],rng:{},g:{}};
}
function fill(L,m){ if(L.Rate&&m.Rate)L.Rate.set(m.Rate,m.y0row*L.W); if(m.OH){if(!L.OH)L.OH=new Uint16Array(L.W*L.H*4);L.OH.set(m.OH,4*m.y0row*L.W);} if(L.M&&m.M)L.M.set(m.M,4*m.y0row*L.W); L.T.set(m.T,m.y0row*L.W); L.F.set(m.F,m.y0row*L.W);if(L.G&&m.G)L.G.set(m.G,m.y0row*L.W);if(L.CQ&&m.CQ){L.CQ.set(m.CQ,m.y0row*L.W);L.CA.set(m.CA,m.y0row*L.W);} if(L.S&&m.S) L.S.set(m.S,m.y0row*L.W);if(L.A&&m.A)L.A.set(m.A,m.y0row*L.W);if(L.C&&m.C)L.C.set(m.C,m.y0row*L.W);if(L.DLD&&m.DLD)L.DLD.set(m.DLD,m.y0row*L.W); if(m.K){ if(!L.K){L.K=new Uint8Array(L.W*L.H);L.Pd=new Uint16Array(L.W*L.H);L.X=new Float64Array(2*L.W*L.H);} L.K.set(m.K,m.y0row*L.W);L.Pd.set(m.Pd,m.y0row*L.W);L.X.set(m.X,2*m.y0row*L.W); } if(m.Y){ if(!L.Y)L.Y=new Float32Array(L.W*L.H*L.nch); L.Y.set(m.Y,m.y0row*L.W*L.nch); } L.left-=m.rows; if(m.minN<L.minN) L.minN=m.minN; }
function strips(L,v,tag,extra,e,front){
  const g=gridFor(v,L.W,L.H,L.sx), polarExtra=(tag==='main'&&(cfg.polar||cfg.bottcher))?{bottcher:!!cfg.bottcher,bottcherGMin:cfg.bottcherGMin,bottcherGMax:cfg.bottcherGMax,bottcherCritical:cfg.bottcher?bottcherCriticalPotential():0,polar:true,polarCx:v.cx,polarCy:v.cy,polarRadius:v.w/2,polarH:L.H,polarAngle:v.a||0,logPolar:!!cfg.logPolar,logAngleSpan:cfg.logAngleSpan||TAU,logOuter:cfg.logOuter,logSpan:cfg.logSpan}:{}, rows=cfg.bottcher&&tag==='main'?Math.max(8,Math.ceil(L.H/(NW*2))):Math.max(1,Math.floor(12000/L.W)), items=[]; L.pw=e.pw;L.kind=e.kind;L.kr=e.kr;L.ki=e.ki;L.juliaRays=!e.angle&&!e.even&&e.kind===1&&!e.returnMap&&!e.fam&&!e.expo&&!e.geometry&&Number.isInteger(e.pw)&&e.pw>=2&&e.pw<=10;L.mandel=cfg.fractal==='mandelbrot'&&mandelLayerMode(cfg.mode)&&e.kind===0&&e.pw===2&&!e.geometry?mandelMeasurement(cfg):null;L.M=L.mandel?new Float32Array(L.W*L.H*4).fill(NaN):null;L.stopMode=engMsg(e).stopMode;L.geometry=e.geometry;L.geometryDepth=e.geometryDepth;L.expo=!!e.expo;L.expparam=!!e.expparam;L.fam=e.fam||null;L.nch=e.fam?FamilyKernels.nchOf(e.famSpace):0;
  L.Rate=!e.fam&&!e.expo&&!e.expparam&&!e.geometry&&!e.returnMap&&(cfg.mode==='frate'||cfg.mode==='compare'&&cfg.panels.includes('frate'))?new Float32Array(L.W*L.H).fill(NaN):null;
  L.orbitHistory=(tag==='main'||tag==='home')&&OrbitHistory.isMode(cfg.mode)?OrbitHistory.forConfig(cfg):null;
  L.returnMap=!!e.returnMap;L.firstReturn=e.firstReturn||null;if(L.returnMap&&cfg.mode==='potential')L.G=new Float64Array(L.W*L.H).fill(NaN);
  for(let y=0;y<L.H;y+=rows) items.push({tag,W:L.W,y0row:y,rows:Math.min(rows,L.H-y),...g,...polarExtra,maxIt:L.maxIt,needRate:!!L.Rate,needD:!!L.S,needDLD:!!L.DLD,needCoordinate:!!L.CQ,needReturnGreen:!!e.returnMap&&!!L.G,coordinateOnly:coordinateMode(cfg.mode),dldIterations:cfg.dldIterations,...engMsg(e),mandel:L.mandel,orbitHistory:L.orbitHistory,...extra});
  if(front) queue.unshift(...items); else queue.push(...items);
}
// one-shot renders (backdrop, thumbnails)
const renders=new Map(); let rid=0;
function render(tag,v,W,H,maxIt,e,withS,done){
  const id=++rid, L=newLayer(v,W,H,maxIt,withS); renders.set(id,{L,done});
  strips(L,v,tag,{id},e,true); pump(); return id;
}
function cancel(id){ if(!id) return; renders.delete(id); queue=queue.filter(q=>q.id!==id || q.tag==='main'); }

/* ---------- progressive render jobs for the map ---------- */
const PASSES=[8,3,1];
let ridgePlaybackRange=null, lastRidgeRange=null;
let job=0, cur=null, dirty=true, lastStart=0, roughMs=150, base=null, under=null, home=null, homeId=0, stats=null;
// Rough passes are rendered 1.3× larger than the screen, so a pan or turn never shows an empty edge before the next pass.
// The final pass is exactly the screen: it dominates the cost (1.69× more pixels otherwise) and its numbers are what ⓘ measures.
// Polar and Böttcher views map the whole layer onto the screen (360° across), so they are never overscanned.
const OVERSCAN=1.3;
// Session state is deliberately not part of cfg or any serialized record.
let timeSession=null;
function timeSupported(){
  if(OrbitHistory.isMode(cfg.mode))return false;
  return window.LabTimeMeasurement?.supported(cfg,eng,{
    locked:window.CornPhysicalAnchors?.lockedIterations()>0,
    expedition:!!window.birthExpeditionActive?.()||!!window.birthRecordingActive?.(),
    preview:!!window.birthPreviewQuality,needD:needD()
  })===true;
}
function timeContext(){return JSON.stringify([cfg,view,Wd,Hd]);}
function timeEnd(){
  if(!timeSession)return false;
  const s=timeSession;timeSession=null;s.clock.close();
  if(s.context===timeContext()){lastMin=s.lastMin;boost=s.boost;}
  job++;cur=null;queue=queue.filter(q=>q.tag!=='main');
  base=null;under=null;dirty=true;needDraw=true;return true;
}
function timeCheck(){
  if(timeSession&&(!timeSupported()||timeSession.context!==timeContext()||back)){timeEnd();window.FractalLab?.toast?.('Time closed: viewer context changed');}
}
window.labTime={
  supported:timeSupported,
  begin(){
    if(timeSession)return true;
    if(!timeSupported()||!settled()||!base||base.job!==cur.id||base.pass!==cur.passes.length-1)return false;
    timeSession={clock:window.LabTimeClock.create(cur.maxIt),context:timeContext(),lastMin,boost};
    return true;
  },
  state:()=>timeSession?.clock.snapshot()||null,
  check:timeCheck,
  request(t){
    timeCheck();if(!timeSession)return false;
    timeSession.clock.request(t);
    job++;cur=null;queue=queue.filter(q=>q.tag!=='main');
    under=null;dirty=true;needDraw=true;return true;
  },
  end:timeEnd
};
function startJob(){
  if(window.GroupViewer?.active()){dirty=false;return;}
  timeCheck();
  const time=timeSession?.clock.snapshot();
  job++; queue=queue.filter(q=>q.tag!=='main'); dirty=false; lastStart=performance.now();
  const v= back ? backView(performance.now()+Math.min(500,Math.max(50,roughMs*1.15))) : {...view}, coherence=engMsg(eng).coherence, budget=time?time.requested:itFor(v.w), maxIt=time?budget:window.birthPreviewQuality?Math.min(budget,window.birthPreviewQuality.iterations):budget, div=cmp()?2:1, d=!OrbitHistory.isMode(cfg.mode)&&needD();
  if(eng.geometry)eng.geometryDepth=budget;
  cur={id:job,v,maxIt,coherence,passes:[],...(time?{timeRevision:time.revision}: {})};
  const passes=window.HenonPlanes?.active()?[8]:window.birthPreviewQuality?[window.birthPreviewQuality.divisor]:back?[6]:PASSES, ring=cfg.polar||cfg.bottcher;
  passes.forEach((ds,p)=>{
    const overscan=ring?1:(back||p<passes.length-1)?OVERSCAN:1;
    const cap=cfg.bottcher?Math.max(1,Math.max(Wd,Hd)/(eng.kind===1?900:640)):1,eff=Math.max(ds,cap);const tw=Math.ceil(Wd*overscan/(eff*div)), th=Math.ceil(Hd*overscan/(eff*div));
    const tileView={...v,w:v.w*tw*ds*div/Wd};
    const L=newLayer(tileView,tw,th,maxIt,d); L.ds=ds; cur.passes.push(L);
    strips(L,tileView,'main',{job,pass:p},eng.geometry?{...eng,geometryDepth:budget}:eng,false);
  });
  if(time&&maxIt===0&&!eng.expo&&!eng.expparam){
    const zero=queue.filter(q=>q.tag==='main'&&q.job===job);queue=queue.filter(q=>q.tag!=='main');
    for(const q of zero)mainStrip(window.LabTimeMeasurement.zeroStrip(q));
  }
  pump();
}
function onStrip(e){
  idle.push(e.target);
  const m=e.data;
  if(m.tag==='main') mainStrip(m);
  else { const R=renders.get(m.id); if(R){ fill(R.L,m); if(R.L.left<=0){ renders.delete(m.id); R.done(R.L); } } }
  pump();
}
function mainStrip(m){
  timeCheck();
  if(!cur || m.job!==cur.id) return;
  const L=cur.passes[m.pass]; fill(L,m);
  if(L.left>0) return;
  if(m.pass===0) roughMs=0.6*roughMs+0.4*(performance.now()-lastStart);
  if(cur.timeRevision===undefined&&!L.firstReturn&&!L.OH&&!mandelLayerMode(cfg.mode)&&!cfg.bottcher&&!eng.geometry&&!eng.expo&&!eng.expparam&&!eng.fam&&!cfg.iter&&!window.birthPreviewQuality&&!cur.coherence&&!distanceActive()&&m.pass===cur.passes.length-1){
    if(L.minN<1e9){ lastMin=L.minN; boost=1; }
    else if(!back){
      if(cur.maxIt<CAP){ boost*=3; dirty=true; }
      
    }
  }
  if(!base || base.job!==cur.id || base.pass<m.pass){
    if(m.pass===cur.passes.length-1 && base && base.job===cur.id && !back) under=base;   // keep the overscanned rough pass beneath the sharp one
    L.job=cur.id; L.pass=m.pass;
    const final=m.pass===cur.passes.length-1;
    const playback=window.birthRecordingActive?.()||['running','paused'].includes(window.birthExpeditionStatus?.()?.stage);
    if(!playback)ridgePlaybackRange=null;
    else if(cfg.mode==='ridgemagnitude'&&!ridgePlaybackRange)ridgePlaybackRange=lastRidgeRange||(final&&L.S?RidgeColors.range(L.S,RidgeColors.mask(L)):null);
    paintLayer(L); base=L; needDraw=true;if(typeof syncLayerLegend==='function')syncLayerLegend();
    if(final&&cfg.mode==='ridgemagnitude'&&L.rng.ridgemagnitude)lastRidgeRange=L.rng.ridgemagnitude;
    if(final){if(L.OH&&pin)pin.r=classify(pin.re,pin.im,eng);window.syncRidgeColorControls?.();if(cur.timeRevision!==undefined)timeSession?.clock.settle(cur.timeRevision);}
    if(m.pass===cur.passes.length-1 && !back && !window.birthPreviewQuality?.spatial){ stats=L.firstReturn||L.OH?null:measure(L); if(cur.timeRevision===undefined)writeHash(); if(infoOpen) fillInfo(); }
  }
}
function renderHome(){ if(window.GroupViewer?.active())return; if(window.birthPreviewQuality||cfg.fractal==='henon'&&!cfg.polar)return; // the whole universe as a backdrop, wide enough to fill the corners of a turned, zoomed-out view
  cancel(homeId); home=null;
  const w=3*HOME.w*Math.max(1,Hd/Wd), v={cx:eng.cxm===undefined?HOME.cx:eng.cxm,cy:HOME.cy,w,a:0};
  homeId=render('home',v,440,440,cfg.iter||300,eng.geometry?{...eng,geometryDepth:geometryDepth(cfg,w,440)}:eng,!OrbitHistory.isMode(cfg.mode),L=>{ L.ring=false; home=L; paintLayer(L); needDraw=true; });   // always a flat (Cartesian) picture
}

/* ---------- from numbers to colour ---------- */
// spatial gradient by central differences, in steps per pixel (one-sided at the border and next to pixels that did not escape)
function gradient(L,smooth){
  const key=smooth?'mu':'t'; if(L.g[key]) return L.g[key];
  const {W,H,T,F}=L, G=new Float32Array(W*H), val=i=>smooth?T[i]+F[i]:T[i];
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const i=y*W+x; if(T[i]===NO){ G[i]=-1; continue; }
    const c=val(i); let l=c,r=c,u=c,d=c,nx=0,ny=0;
    if(x>0 && T[i-1]!==NO){ l=val(i-1); nx++; } if(x<W-1 && T[i+1]!==NO){ r=val(i+1); nx++; }
    if(y>0 && T[i-W]!==NO){ u=val(i-W); ny++; } if(y<H-1 && T[i+W]!==NO){ d=val(i+W); ny++; }
    const gx=nx?(r-l)/nx:0, gy=ny?(d-u)/ny:0;
    G[i]=Math.sqrt(gx*gx+gy*gy);
  }
  return L.g[key]=G;
}
function rangeOf(N,get,lo,hi){ // percentiles of a sample, so a few extreme pixels do not flatten the contrast
  const step=Math.max(1,Math.floor(N/40000)), buf=new Float32Array(Math.ceil(N/step)+1); let n=0;
  for(let i=0;i<N;i+=step){ const v=get(i); if(v===v && v!==Infinity && v!==-Infinity) buf[n++]=v; }
  if(!n) return [0,1];
  const a=buf.subarray(0,n).sort(), r=[a[Math.min(n-1,Math.floor(n*lo))], a[Math.min(n-1,Math.floor(n*hi))]];
  if(!(r[1]>r[0])) r[1]=r[0]+1e-9; return r;
}
function stabilityDifferentials(L,mode){return scalarDifferential(L,mode,scalarField(L,activeScalarSource()));}
function complexDifferential(L,mode){const {W,H,S,A,sx}=L,V=new Float64Array(W*H);V.fill(NaN);if(L.ring)return V;const angle=L.a||0;const u=i=>S[i]===0?0:S[i]*Math.cos(A[i]-angle),v=i=>S[i]===0?0:S[i]*Math.sin(A[i]-angle);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x,a=i-1,b=i+1,c=i-W,d=i+W;V[i]=mode==='vdiv'?(u(b)-u(a)+v(c)-v(d))/(2*sx):(v(b)-v(a)-u(c)+u(d))/(2*sx);}return V;}
function complexFieldStats(L,mode){const V=complexDifferential(L,mode);let n=0,sum=0,max=0;for(let i=0;i<V.length;i++){const v=V[i];if(!Number.isFinite(v))continue;const x=i%L.W,y=Math.floor(i/L.W);if(x===0||y===0||x===L.W-1||y===L.H-1)continue;if(L.T[i]!==L.T[i-1]||L.T[i]!==L.T[i+1]||L.T[i]!==L.T[i-L.W]||L.T[i]!==L.T[i+L.W])continue;n++;sum+=v*v;max=Math.max(max,Math.abs(v));}return {n,rms:n?Math.sqrt(sum/n):NaN,max:n?max:NaN};}
// Use the independently evaluated exterior potential, not the experimental stopping orbit.
function greenLogAt(L,i){
  if((L.bottcher||L.CQ||L.returnMap)&&L.G)return L.G[i];
  if(L.returnMap)return NaN; // Return counts cannot stand in for native escape time.
  if(L.T[i]===NO||L.stopMode!=='outward'||L.geometry||L.pw<=1)return NaN;
  // Parameter-plane normalization starts at z1=c, not z0=0.
  return Math.log(Math.LN2)+(1-L.F[i]-L.T[i]+(L.kind===0?1:0))*Math.log(L.pw);
}
// Use the same palette registry and per-layer overrides as every other measurement.
function balanceColor(value){return balancePalette[Math.round((Math.max(-1,Math.min(1,value))+1)*.5*(balancePalette.length-1))];}
function coordinatePaletteColor(mode,t,angle,P){
  const brightness=.12+.88*t;
  if(mode==='coordStretch')return P.seq[Math.round(brightness*(P.seq.length-1))];
  const phase=((angle/(2*Math.PI))%1+1)%1;
  // A single-hue sequential ramp needs a mirrored cycle to avoid an angular seam.
  const i=P.cyc===P.seq?Math.round((1-Math.abs(2*phase-1))*(P.cyc.length-1)):Math.floor(phase*P.cyc.length);
  const color=P.cyc[i];
  if(mode==='coordRotation')return color;
  return (0xff000000|(Math.round(((color>>>16)&255)*brightness)<<16)|(Math.round(((color>>>8)&255)*brightness)<<8)|Math.round((color&255)*brightness))>>>0;
}
function paint(L,mode){
  if(OrbitHistory.isMode(mode)){
    if(!L.OH)return null;
    const c=document.createElement('canvas');c.width=L.W;c.height=L.H;
    const img=new ImageData(L.W,L.H),P=globalThis.birthLayerPalette?.(mode)||PALETTES[cfg.palette];
    OrbitHistory.colorize(L.OH,mode,L.maxIt,P.seq,new Uint32Array(img.data.buffer),L.orbitHistory);
    c.getContext('2d').putImageData(img,0,0);return c;
  }
  if(L.OH)return null; // orbit-history codes are not escape/sensitivity data

  if(mode==='none'){const c=document.createElement('canvas');c.width=L.W;c.height=L.H;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,L.W,L.H);return c;}
  if(mode==='firstReturn'){
    if(!L.firstReturn)return null;
    const {W,H,F,firstReturn:s}=L,img=new ImageData(W,H),out=img.data;
    const rgb={};for(const [k,v] of Object.entries(FibonacciReturn.colors))rgb[k]=[parseInt(v.slice(1,3),16),parseInt(v.slice(3,5),16),parseInt(v.slice(5,7),16)];
    for(let i=0;i<F.length;i++){const c=rgb[FibonacciReturn.kind(F[i],s)];out[4*i]=c[0];out[4*i+1]=c[1];out[4*i+2]=c[2];out[4*i+3]=255;}
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.getContext('2d').putImageData(img,0,0);return canvas;
  }
  if(L.firstReturn)return null; // never interpret first-return codes as escape data
  if(coordinateMode(mode)){
    if(!L.CQ||!L.CA||!L.G)return null;
    const {W,H,CQ,CA,G}=L,N=W*H,img=new ImageData(W,H),out=new Uint32Array(img.data.buffer);
    if(mode==='coordBalance'){
      for(let i=0;i<N;i++)out[i]=Number.isFinite(CQ[i])&&Number.isFinite(G[i])&&Number.isFinite(CA[i])?balanceColor(coordinateBalance(CA[i],cfg.balanceAngle)):BLACK;
      L.rng[mode]=[-1,1];
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.getContext('2d').putImageData(img,0,0);return canvas;
    }
    const relative=i=>coordinateStretchLog(CQ[i],G[i]);
    const range=L.coordinateRange||(L.coordinateRange=rangeOf(N,relative,.02,.98));
    const P=globalThis.birthLayerPalette?.(mode)||PALETTES[cfg.palette];
    for(let i=0;i<N;i++){
      const strength=relative(i);
      if(!Number.isFinite(strength)||!Number.isFinite(CA[i])){out[i]=BLACK;continue;}
      const t=Math.max(0,Math.min(1,(strength-range[0])/(range[1]-range[0])));
      out[i]=coordinatePaletteColor(mode,t,CA[i],P);
    }
    L.rng[mode]=mode==='coordRotation'?[-Math.PI,Math.PI]:range;
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.getContext('2d').putImageData(img,0,0);return canvas;
  }
  if(mandelLayerMode(mode))return paintMandelLayers(L,mode);
  if(mode==='frate'&&!L.fam){
    if(!L.Rate)return null;
    const c=document.createElement('canvas');c.width=L.W;c.height=L.H;
    const img=new ImageData(L.W,L.H),o=new Uint32Array(img.data.buffer);
    for(let i=0;i<o.length;i++)o[i]=FamilyKernels.fixedRateColor(L.Rate[i]);
    L.rng[mode]=[-Math.LN2,Math.LN2];c.getContext('2d').putImageData(img,0,0);return c;
  }
  if(L.fam&&(mode==='waves'||FamilyKernels.MODE_IDS.has(mode)))return paintFamily(L,mode);
  if(mode[0]==='x'&&MODES.some(q=>q.v===mode&&q.v[0]==='x'))return L.K?paintExponential(L,mode):null;
  if(mode==='waves'&&L.expparam&&L.K&&L.S){   // parameter sensitivity: attracting and overflowing parameters live on different scales, so each is normalized on its own
    const {W,H,K,S}=L,N=W*H,img=new ImageData(W,H),o=new Uint32Array(img.data.buffer),Q=(globalThis.birthLayerPalette?.(mode)||PALETTES[cfg.palette]).seq;
    const ri=rangeOf(N,i=>K[i]===3?S[i]:NaN,.01,.99),re=rangeOf(N,i=>K[i]===2?S[i]:NaN,.01,.99);
    for(let i=0;i<N;i++){ const k=K[i]; if(k!==2&&k!==3){ o[i]=BLACK; continue; } const r=k===3?ri:re, t=Math.max(0,Math.min(1,(S[i]-r[0])/(r[1]-r[0]))); o[i]=Q[Math.round((k===3?.18+.82*t:.04+.8*t)*1023)]; }
    L.rng[mode]=[ri,re]; const c=document.createElement('canvas'); c.width=W; c.height=H; c.getContext('2d').putImageData(img,0,0); return c;
  }
  const {W,H,T,F,S,DLD}=L, N=W*H;
  if(L.geometry&&!scalarMode(mode)){const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d'),img=ctx.createImageData(W,H),o=new Uint32Array(img.data.buffer),lut=(globalThis.birthLayerPalette?.(mode)||PALETTES[cfg.palette]).seq;for(let i=0;i<N;i++){const inside=T[i]!==NO;if(mode==='binary'){o[i]=inside?WHITE:BLACK;continue;}if(inside)o[i]=lut[Math.round(550+473*Math.min(1,(T[i]+1)/(L.geometryDepth+1)))];else if(F[i]>0)o[i]=lut[Math.round(80+280*F[i]/L.geometryDepth)];else o[i]=BLACK;}ctx.putImageData(img,0,0);return c;}
  if(mode==='maskdiff'&&!S)return null;
  if((mode==='waves'||mode==='sens'||mode==='flat'||RidgeColors.modes.includes(mode)) && !S) return null;
  if(mode==='dld'&&!DLD)return null;
  const img=new ImageData(W,H), o=new Uint32Array(img.data.buffer), override=globalThis.birthLayerPalette?.(mode), P=override||PALETTES[cfg.palette], C=P.cyc, Q=P.seq;
  if(RidgeColors.modes.includes(mode)){
    const r=RidgeColors.paint(L,mode,cfg.ridgeMagnitudeRange||ridgePlaybackRange);
    o.set(r.o);L.rng[mode]=r.rng;
  }else if(mode==='scalar'||mode==='distance'){const V=scalarField(L,mode==='distance'?'distance':activeScalarSource());if(!V)return null;const r=rangeOf(N,i=>V[i],0,.99),min=mode==='distance'||activeScalarSource()==='distance'?0:r[0],max=Math.max(min+1e-15,r[1]);for(let i=0;i<N;i++)o[i]=!Number.isFinite(V[i])?BLACK:Q[Math.round(1023*Math.max(0,Math.min(1,(V[i]-min)/(max-min))))];L.rng[mode]=[min,max];}else if(mode==='coherence'){if(!L.C)return null;const lut=override?Q:PALETTES.gray.seq;for(let i=0;i<N;i++)o[i]=Number.isFinite(L.C[i])?lut[Math.round(1023*Math.max(0,Math.min(1,L.C[i])))]:BLACK;L.rng[mode]=[0,1];}else if(complexMode(mode)){if(!L.A||!S)return null;const A=L.A; if(mode==='phase'||mode==='stablephase'||mode==='normphase'){for(let i=0;i<N;i++)o[i]=Number.isFinite(A[i])&&(mode==='stablephase'||S[i]>0)?(override?C:PALETTES.hue.cyc)[Math.floor((A[i]+Math.PI)/(2*Math.PI)*1023)]:BLACK;}else if(mode==='jointmag'||mode==='jointphase'){const D=complexDifferential(L,'vdiv'),C=complexDifferential(L,'vcurl');const V=Float64Array.from(D,(d,i)=>Math.hypot(d,C[i]));const max=Math.max(1e-12,rangeOf(N,i=>V[i],0,.99)[1]);for(let i=0;i<N;i++){const r=V[i];o[i]=!Number.isFinite(r)||r===0?BLACK:mode==='jointmag'?Q[Math.round(1023*Math.min(1,r/max))]:(override?C:PALETTES.hue.cyc)[Math.min(1023,Math.floor((Math.atan2(C[i],D[i])+Math.PI)/(2*Math.PI)*1023))];}L.rng[mode]=mode==='jointmag'?[0,max]:[-Math.PI,Math.PI];}else{const V=complexDifferential(L,mode);const other=complexDifferential(L,mode==='vcurl'?'vdiv':'vcurl');const max=Math.max(1e-12,rangeOf(N,i=>Math.hypot(V[i],other[i]),0,.99)[1]);const lut=override?Q:ramp([[35,85,200],[30,30,35],[245,125,45]],false);for(let i=0;i<N;i++)o[i]=Number.isFinite(V[i])?lut[Math.round(511.5*(1+Math.max(-1,Math.min(1,V[i]/max))))]:BLACK;L.rng[mode]=[-max,max];}}else if(mode==='maskdiff'){for(let i=0;i<N;i++){const v=T[i]===NO?S[i]:0;o[i]=Number.isFinite(v)?Q[Math.round(1023*Math.min(1,Math.max(0,v)/10))]:BLACK;}L.rng[mode]=[0,10];} else if(diffMode(mode)){
 const V=stabilityDifferentials(L,mode), signed=mode==='sdiv'||mode==='scurl', display=L.ring&&L.logPolar&&mode!=='scurl'?derivativeDisplay(V):null;
 if(display)L.g['derivativeDisplay:'+mode]={valid:display.valid,nonzero:display.nonzero,scale:display.scale,max:display.max};
 const range=rangeOf(N,i=>Math.abs(V[i]),0,.99), max=mode==='scurl'?1e-8:Math.max(1e-12,range[1]);
 const diverge=ramp([[35,85,200],[30,30,35],[245,125,45]],false);
 for(let i=0;i<N;i++){const v=V[i];if(!Number.isFinite(v)){o[i]=BLACK;continue;}const vnorm=display?display.normalize(v):Math.max(-1,Math.min(1,v/max));const t=signed?.5+.5*vnorm:Math.max(0,vnorm);o[i]=(signed&&!override?diverge:Q)[Math.round(t*1023)];}L.rng[mode]=signed?[-(display?.max??max),display?.max??max]:[0,display?.max??max];
 } else if(mode==='binary'||mode==='externalRays'){ for(let i=0;i<N;i++) o[i]=T[i]===NO?BLACK:WHITE; }
  else if(mode==='escape'){
    // 0.5288 = −log₂ ln 2: keeps the colours of the existing maps, which use ln instead of log₂ inside μ
    // Renormalization panel, Space only: optional colouring that divides f's escape time by mⁿ (labEscapeTimeScale; 1 otherwise).
    // It changes colours, not the dynamics. A return-map layer already counts returns and is never divided.
    const timeScale=!eng.returnMap&&globalThis.labEscapeTimeScale>1?globalThis.labEscapeTimeScale:1;
    for(let i=0;i<N;i++){ if(T[i]===NO){ o[i]=BLACK; continue; } const mu=(T[i]+F[i])/timeScale+0.5288; o[i]=C[((Math.sqrt(mu>0?mu:0)*90)|0)&1023]; }
  } else {
    let get, lo=0.01, hi=0.99;
    if(mode==='potential'){ // Finite-escape approximation to the exterior Green function.
      // F = 1 - log_p(log_2|z_T|), hence ln G_T = ln(ln 2) + (1-F-T) ln p.
      // Work in log space to avoid underflow at high iteration counts.
      const lp=Math.log(L.pw);
      get=i=>greenLogAt(L,i);
    }
    else if(mode==='waves') get=i=>scalarField(L,'sensitivity')?.[i]??NaN;
    else if(mode==='sens') get=i=>T[i]===NO?NaN:scalarField(L,'sensitivity')?.[i]??NaN;
    else if(mode==='dld')get=i=>DLD[i];
    else if(mode==='flat'){ // F = 1 − log_p log₂|z| gives |z| back, so the overshoot past the escape radius can be divided out
      const lp=Math.log(L.pw), off=Math.log(lp);
      get=i=>{ if(T[i]===NO) return NaN; const lz=Math.LN2*Math.exp((1-F[i])*lp); return Math.log(Math.expm1(S[i]))-lz-Math.log(lz)-off; }; }
    else { const G=gradient(L,mode==='gradmu');
      if(mode==='gradt'){ get=i=>G[i]<0?NaN:Math.log(1+G[i]); lo=0; hi=0.995; }
      else get=i=>G[i]>0?Math.log(G[i]/L.sx):NaN; }
    if(mode==='dld'){
      // DLD spans radically different ranges for escaping and bounded trajectories.
      // Normalize the two populations independently; otherwise it looks binary.
      const interior=i=>T[i]===NO&&Number.isFinite(DLD[i])?DLD[i]:NaN;
      const exterior=i=>T[i]!==NO&&Number.isFinite(DLD[i])?DLD[i]:NaN;
      const ir=rangeOf(N,interior,.01,.99),er=rangeOf(N,exterior,.01,.99);
      const scale=(v,r)=>Math.max(0,Math.min(1,(v-r[0])/(r[1]-r[0])));
      for(let i=0;i<N;i++){
        const v=DLD[i];
        if(!Number.isFinite(v)){o[i]=BLACK;continue;}
        const inside=T[i]===NO;
        // Bounded and escaping regions use separate contrast windows.
        const raw=scale(v,inside?ir:er);
        const strength=Math.max(0.25,cfg.dldContrast);
        const t=Math.max(0,Math.min(1,.5+.5*Math.tanh(strength*(raw-.5))/Math.tanh(strength*.5)));
        o[i]=Q[Math.min(1023,Math.max(0,Math.round((inside?.28+.72*t:.06+.72*t)*1023)))];
      }
      L.rng[mode]=[ir,er];
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
      canvas.getContext('2d').putImageData(img,0,0);return canvas;
    }
    const rng=(mode==='waves'||mode==='sens')?rangeOf(N,i=>T[i]!==NO?S[i]:NaN,lo,hi):rangeOf(N,get,lo,hi); if(mode==='waves'||mode==='sens')rng[0]=0; if(mode==='gradt') rng[0]=0;
    const k=1023/(rng[1]-rng[0]), floor=Q[0];
    for(let i=0;i<N;i++){ const v=get(i); if(v!==v){ o[i]=(mode==='waves'||mode==='sens')?floor:T[i]===NO?BLACK:floor; continue; } const t=(v-rng[0])*k; o[i]=Q[t<0?0:t>1023?1023:t|0]; }
    L.rng[mode]=rng;
  }
  if(L.bottcher)for(let i=0;i<N;i++)if(!Number.isFinite(mode==='potential'?L.G?.[i]:F[i]))o[i]=BLACK;
  const c=document.createElement('canvas'); c.width=W; c.height=H; c.getContext('2d').putImageData(img,0,0); if(mode==='potential')drawGreenContours(c,L); if(mode==='externalRays')window.ParameterRays?.paintCollection(c,L); return c;
}

/* ---------- kernel families: the colours come from family-kernels.js, shared with previews and thumbnails ---------- */
function paintFamily(L,mode){
  if(!L.K||!L.Y||!L.S&&(mode==='waves'||mode==='fradius'))return null;
  const override=globalThis.birthLayerPalette?.(mode), P=override||PALETTES[cfg.palette];
  const r=FamilyKernels.colorize(L,mode,{seq:P.seq,cyc:P.cyc,walk:cfg.fractal==='universality'&&cfg.fk.universality.imported?.walk});
  if(!r)return null;
  L.rng[mode]=r.rng;
  const c=document.createElement('canvas'); c.width=L.W; c.height=L.H; const img=new ImageData(L.W,L.H); new Uint32Array(img.data.buffer).set(r.o); c.getContext('2d').putImageData(img,0,0); return c;
}
/* ---------- exponential layers: numerical states and derived local fields ---------- */
const EXPO_STATES=['', 'escaped (certified bound)','left the computable range (numerical)','attracted cycle (numerical)','near anchor at the limit','bounded at the limit (unresolved)','unresolved','precision lost'];
const EXPO_STATE_RGB=[[0,0,0],[255,214,120],[240,150,60],[70,140,255],[60,210,200],[120,120,128],[150,90,170],[150,30,95]];
const rgb=(r,g,b)=>(BLACK|(b<<16)|(g<<8)|r)>>>0;
function paintExponential(L,mode){
  const {W,H,T,K,Pd,X,S}=L, N=W*H, img=new ImageData(W,H), o=new Uint32Array(img.data.buffer), override=globalThis.birthLayerPalette?.(mode), P=override||PALETTES[cfg.palette], Q=P.seq, CY=P.cyc, HUE=override?CY:PALETTES.hue.cyc;
  const escaped=k=>k===1||k===2;
  if(mode==='xperiodic'){
    // escaping side: parameter sensitivity on a dark ramp (channels and branches); attracting: hue by period, light toward |μ| → 1
    const er=rangeOf(N,i=>K[i]===2&&S?S[i]:NaN,.02,.995), ek=1/Math.max(1e-9,er[1]-er[0]);
    for(let i=0;i<N;i++){ const k=K[i];
      if(k===3){ const p=Pd[i], h=(p===1?0.13:(0.58+0.381966*(p-2))%1)*360, m=Math.hypot(X[2*i],X[2*i+1]), c=hsv(h,.78-.35*m*m,.42+.58*m); o[i]=rgb(c[0],c[1],c[2]); }
      else if(k===2){ const t=S?Math.max(0,Math.min(1,(S[i]-er[0])*ek)):0, v=t*t; o[i]=rgb(10+70*v|0,14+110*v|0,30+150*t|0); }
      else if(k===7) o[i]=rgb(30,26,34); else if(k===6) o[i]=rgb(48,46,52); else o[i]=rgb(78,78,84);   // numerical states stay grey: never mistaken for a period
    }
    L.rng[mode]=er;
  } else if(mode==='xexplore'){
    for(let i=0;i<N;i++){const c=X[2*i];o[i]=K[i]===5&&Number.isFinite(c)?rgb(Math.round(15+210*c**3),Math.round(25+205*c),Math.round(45+185*c)):rgb(11,17,31);}
    L.rng[mode]=[0,1];
  } else if(mode==='xclass'){
    for(let i=0;i<N;i++){ const k=K[i], c=EXPO_STATE_RGB[k]||EXPO_STATE_RGB[6];
      if(escaped(k)){ const f=Math.max(.35,1-0.06*T[i]); o[i]=rgb(c[0]*f|0,c[1]*f|0,c[2]*f|0); } else o[i]=rgb(c[0],c[1],c[2]); }
    L.rng[mode]=[0,7];
  } else if(mode==='xbasin'){
    const rng=rangeOf(N,i=>K[i]===3?Math.log1p(S?S[i]:0):NaN,.01,.99);
    for(let i=0;i<N;i++){ if(K[i]!==3){ o[i]=K[i]===4?rgb(30,70,70):K[i]>=5?rgb(55,55,60):BLACK; continue; }
      const h=((Pd[i]-1)*0.618034)%1, c=hsv(360*h,.75,1); o[i]=rgb(c[0],c[1],c[2]); }
    L.rng[mode]=rng;
  } else if(mode==='xchannel'){
    for(let i=0;i<N;i++){ if(!escaped(K[i])){ o[i]=K[i]===3?rgb(18,28,60):K[i]>=5?rgb(40,40,44):BLACK; continue; }
      if(!(Math.abs(X[2*i+1])<1e6)){ o[i]=rgb(64,64,70); continue; }   // the strip of a point with |Im z| ≥ 1e6 is not resolved
      const y=X[2*i+1]/TAU+.5, frac=y-Math.floor(y), band=Math.floor(y); o[i]=HUE[Math.floor(frac*1023)]; if(band&1){ const v=o[i]; o[i]=(BLACK|((v>>>17)&0x7f)<<16|((v>>>9)&0x7f)<<8|((v>>>1)&0x7f))>>>0; } }
    L.rng[mode]=[-Math.PI,Math.PI];
  } else if(mode==='xfilament'){
    if(!S) return null;
    const rng=rangeOf(N,i=>escaped(K[i])?S[i]:NaN,.02,.995), k=1023/(rng[1]-rng[0]);
    for(let i=0;i<N;i++){ if(!escaped(K[i])){ o[i]=BLACK; continue; } const t=(S[i]-rng[0])*k; o[i]=Q[t<0?0:t>1023?1023:t|0]; }
    L.rng[mode]=rng;
  } else if(mode==='xperiod'){
    for(let i=0;i<N;i++) o[i]=escaped(K[i])?CY[((Math.sqrt(T[i]+.5)*90)|0)&1023]:K[i]===3?rgb(20,40,90):BLACK;
    L.rng[mode]=[0,1];
  } else {   // xnonlin, xdrift: complex fields
    const show=cfg.expShow;
    const rng=rangeOf(N,i=>Math.log(Math.hypot(X[2*i],X[2*i+1])),.01,.99), mid=(rng[0]+rng[1])/2, span=Math.max(1e-9,rng[1]-rng[0]);
    for(let i=0;i<N;i++){
      const re=X[2*i], im=X[2*i+1], m=Math.hypot(re,im);
      if(!Number.isFinite(m)){ o[i]=rgb(255,40,160); continue; }
      if(m===0){ o[i]=BLACK; continue; }
      const lm=Math.log(m), a=Math.atan2(im,re);
      if(show==='mag'){ const t=Math.max(0,Math.min(1,(lm-rng[0])/span)); o[i]=Q[Math.round(t*1023)]; continue; }
      const c=HUE[Math.min(1023,Math.floor((a+Math.PI)/TAU*1024))];
      if(show==='phase'){ o[i]=c; continue; }
      // combined: hue = phase, brightness follows log-magnitude around the frame's median scale, with faint log-modulus rings
      const b=0.18+0.82/(1+Math.exp(-1.6*(lm-mid)/(span/4))), ring=0.86+0.14*Math.cos(TAU*lm/Math.LN2);
      const f=b*ring; o[i]=rgb((c&255)*f|0,((c>>>8)&255)*f|0,((c>>>16)&255)*f|0);
    }
    L.rng[mode]=[Math.exp(rng[0]),Math.exp(rng[1])];
  }
  const cvs=document.createElement('canvas'); cvs.width=W; cvs.height=H; const g=cvs.getContext('2d'); g.putImageData(img,0,0);
  if(mode==='xperiod'&&!L.ring){   // the 2πi strips, drawn in the layer's own grid
    g.strokeStyle='rgba(255,255,255,.55)'; g.lineWidth=1; g.setLineDash([4,4]);
    const ca=Math.cos(L.a),sa=Math.sin(L.a), toPix=(x,y)=>{const dx=x-L.cx,dy=y-L.cy;return [W/2+(dx*ca+dy*sa)/L.sx,H/2-(-dx*sa+dy*ca)/L.sx];};
    const reach=L.w*1.5, k0=Math.floor((L.cy-reach)/TAU-.5), k1=Math.ceil((L.cy+reach)/TAU+.5);
    for(let k=k0;k<=k1;k++){ const y=(2*k+1)*Math.PI, a=toPix(L.cx-reach,y), b=toPix(L.cx+reach,y); g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.stroke(); }
  }
  return cvs;
}

function gridLayerAvailable(L){return !L.ring&&(L.kind===0&&L.pw===2||L.juliaRays===true);}
// Nested, world-valued log(G) levels. Sliding the window no longer changes
// every curve's value; when the density changes, finer levels subdivide coarser
// ones. The requested density is approximate, not an exact count in each tile.
function greenContourLevels(low,high,count){
  if(!(high>low)||!Number.isFinite(low)||!Number.isFinite(high))return [];
  const span=high-low, floor=4*Number.EPSILON*Math.max(Math.abs(low),Math.abs(high),Number.MIN_VALUE);
  let step=2**Math.ceil(Math.log2(Math.max(span/Math.max(1,count),floor)));
  if(!(step>0&&Number.isFinite(step)))return [];
  let first=Math.floor(low/step)+1,last=Math.ceil(high/step)-1;
  if(first>last&&step/2>=floor){step/=2;first=Math.floor(low/step)+1;last=Math.ceil(high/step)-1;}
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last))return [];
  const levels=[];
  for(let k=first;k<=last;k++){const level=k*step;if(level>low&&level<high)levels.push(level);}
  return levels;
}
function drawGreenContours(canvas,L){
  L.contourSegments=[];
  if(!cfg.contours||cfg.contourOpacity===0)return;
  const {W,H}=L,N=W*H,v=new Float64Array(N),stride=Math.max(1,Math.ceil(N/40000)),samples=new Float64Array(Math.ceil(N/stride));
  let n=0,ns=0;
  for(let i=0;i<N;i++){
    const value=v[i]=greenLogAt(L,i);
    if(Number.isFinite(value)&&n++%stride===0)samples[ns++]=value;
  }
  if(n<8)return;
  // Sample the exterior percentiles, as for colour scaling. If there are
  // very few exterior pixels, use them all instead of losing thin features.
  let sorted=samples.subarray(0,ns);
  if(ns<8){sorted=new Float64Array(n);let j=0;for(const value of v)if(Number.isFinite(value))sorted[j++]=value;}
  sorted.sort();
  const levels=greenContourLevels(sorted[Math.floor(sorted.length*.02)],sorted[Math.floor(sorted.length*.98)],cfg.contourLevels);
  if(!levels.length)return;
  const ctx=canvas.getContext('2d'),pickable=gridLayerAvailable(L),segments=levels.map(()=>[]);
  // One grid walk, looking up just the levels that actually cross each cell.
  // Keep segments grouped by level so painting and hit-testing use the same geometry.
  for(let y=0;y<H-1;y++)for(let x=0;x<W-1;x++){
    const i=y*W+x,a0=v[i],a1=v[i+1],a2=v[i+W+1],a3=v[i+W];
    if(!Number.isFinite(a0)||!Number.isFinite(a1)||!Number.isFinite(a2)||!Number.isFinite(a3))continue;
    const min=Math.min(a0,a1,a2,a3),max=Math.max(a0,a1,a2,a3);
    if(min>=levels[levels.length-1]||max<levels[0]||min===max)continue;
    let lo=0,hi=levels.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(levels[mid]<=min)lo=mid+1;else hi=mid;}
    if(lo===levels.length||levels[lo]>max)continue;
    const a=[a0,a1,a2,a3],p=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]];
    for(let k=lo;k<levels.length&&levels[k]<=max;k++){
      const level=levels[k],cross=[];
      for(let j=0;j<4;j++){
        const t=(j+1)%4;
        if((a[j]<level)===(a[t]<level))continue;
        const f=(level-a[j])/(a[t]-a[j]);
        cross.push([p[j][0]+f*(p[t][0]-p[j][0]),p[j][1]+f*(p[t][1]-p[j][1]),j]);
      }
      const line=(a,b)=>segments[k].push([a[0],a[1],b[0],b[1],level]);
      if(cross.length===2)line(cross[0],cross[1]);
      else if(cross.length===4){
        const mid=(a0+a1+a2+a3)/4;
        const edge=j=>cross.find(q=>q[2]===j);
        if((a0>=level)===(mid>=level)){line(edge(0),edge(1));line(edge(2),edge(3));}
        else{line(edge(0),edge(3));line(edge(1),edge(2));}
      }
    }
  }
  ctx.save();ctx.strokeStyle=cfg.contourColor==='black'?'#000':cfg.contourColor==='colored'?'#50e5de':cfg.contourColor==='green'?'#51e879':'#fff';
  ctx.globalAlpha=cfg.contourOpacity/100;ctx.lineWidth=1;
  for(const group of segments){
    ctx.beginPath();
    for(const seg of group){ctx.moveTo(seg[0],seg[1]);ctx.lineTo(seg[2],seg[3]);if(pickable)L.contourSegments.push(seg);}
    ctx.stroke();
  }
  ctx.restore();
}

const shown=()=>cmp()?cfg.panels:[cfg.mode];
function gridOverlayAvailable(c=cfg){return !OrbitHistory.isMode(c.mode)&&coordinateSpaceSupported(c)&&!c.polar&&!c.bottcher&&!c.expCoord&&c.mode!=='compare'&&c.stopMode==='outward';}
function contourVisible(c=cfg){return c.contours&&(c.mode==='potential'||(c.contourOverlay&&gridOverlayAvailable(c)));}
function paintLayer(L){
 if(mandelLayerMode(cfg.mode)&&!L.M)return;
 if(OrbitHistory.isMode(cfg.mode)!==!!L.OH)return;
 L.contourSegments=[];
 L.imgs=shown().map((m,k)=>{
  const img=paint(L,m);
  if(!img)return L.imgs[k]||paint(L,'escape');
  if(gridOverlayAvailable()&&gridLayerAvailable(L)){
   if(m!=='potential'&&cfg.contourOverlay&&cfg.contours)drawGreenContours(img,L);
   if(cfg.rayOverlay&&m!=='externalRays')window.ParameterRays?.paintCollection(img,L,cfg.rayCount,m==='binary'?'#246ca0':'#80c7ff');
  }
  return img;
 });
}
function pickGreenContour(px,py,L=base,tolerance=10){
 if(!gridOverlayAvailable()||!contourVisible()||cfg.contourOpacity===0||!L?.contourSegments?.length||L.ring)return null;
 const [re,im]=toWorld(px,py),c=Math.cos(L.a||0),s=Math.sin(L.a||0),dx=re-L.cx,dy=im-L.cy;
 const x=L.W/2+(dx*c+dy*s)/L.sx,y=L.H/2+(dx*s-dy*c)/L.sx;
 if(x<0||y<0||x>=L.W||y>=L.H)return null;
 let best=null,d=tolerance*DPR*view.w/Wd/L.sx;
 for(const seg of L.contourSegments){
  if(x<Math.min(seg[0],seg[2])-d||x>Math.max(seg[0],seg[2])+d||y<Math.min(seg[1],seg[3])-d||y>Math.max(seg[1],seg[3])+d)continue;
  const q=window.ParameterRays.closestSegment(x,y,seg[0],seg[1],seg[2],seg[3]);
  if(q.distance<d){d=q.distance;best={...q,level:seg[4]};}
 }
 if(!best)return null;
 const u=(best.x-L.W/2)*L.sx,v=(best.y-L.H/2)*L.sx;
 return {re:L.cx+u*c+v*s,im:L.cy+u*s-v*c,label:'Equipotential · G ≈ '+Math.exp(best.level).toExponential(5)};
}
function repaint(){ if(home) paintLayer(home); if(under) paintLayer(under); if(base){paintLayer(base);if(cfg.mode==='ridgemagnitude'&&base.rng.ridgemagnitude&&cur&&base.pass===cur.passes.length-1)lastRidgeRange=base.rng.ridgemagnitude;} needDraw=true;if(typeof syncLayerLegend==='function')syncLayerLegend(); }

// descriptive numbers of the finished frame (recomputed for every frame: they depend on the grid)
function corr(n,sa,sb,saa,sbb,sab){ const va=saa-sa*sa/n, vb=sbb-sb*sb/n; return n>2&&va>0&&vb>0 ? (sab-sa*sb/n)/Math.sqrt(va*vb) : NaN; }
function measure(L){
  const {W,H,T,S}=L, N=W*H; let esc=0,tmin=1e9,tmax=0, st=0,ss=0,stt=0,sss=0,sts=0, sr=0,srr=0,str=0, pairs=0,edge=0,multi=0;
  for(let i=0;i<N;i++){
    const t=T[i]; if(t===NO) continue; esc++; if(t<tmin) tmin=t; if(t>tmax) tmax=t;
    if(S){ const s=S[i], r=t?s/t:0; st+=t; ss+=s; stt+=t*t; sss+=s*s; sts+=t*s; sr+=r; srr+=r*r; str+=t*r; }
    if((i+1)%W && T[i+1]!==NO){ pairs++; const d=Math.abs(T[i+1]-t); if(d){ edge++; if(d>1) multi++; } }
  }
  return {W,H,N,esc,tmin,tmax,maxIt:L.maxIt,pix:L.sx, rTS:S?corr(esc,st,ss,stt,sss,sts):NaN, rTR:S?corr(esc,st,sr,stt,srr,str):NaN,
    edge:pairs?edge/pairs:0, multi:pairs?multi/pairs:0};
}




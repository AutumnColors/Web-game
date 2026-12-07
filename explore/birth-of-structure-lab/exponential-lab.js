'use strict';
/* Exponential family: link format and reproducible snapshot. Loaded after engine.js, before lab.js.
   Link keys: ef family · el λ (re,im) · en bridge degree · eA a (re,im, poly) · ea anchor (re,im) · ep anchor period ·
   eq return period · eR sampling radius · eN normalization · eM method · eE exponent · eS field display · ee escape Re. */
const EXPO_NORMS=['normalized','raw','coefficient'], EXPO_METHODS=['series','direct'], EXPO_SHOWS=['complex','mag','phase'];
function expoPair(t){ const p=String(t||'').split(',').map(Number); return p.length===2&&p.every(Number.isFinite)?{re:p[0],im:p[1]}:null; }
function expoHashParts(c){
  const q={ef:c.expFamily,el:c.expLambda.re+','+c.expLambda.im};
  if(c.expFamily==='bridge') q.en=c.expN;
  if(c.expFamily==='poly'&&(c.expA.re!==1||c.expA.im!==0)) q.eA=c.expA.re+','+c.expA.im;
  q.ea=c.expAnchor.re+','+c.expAnchor.im; if(c.expPeriod!==1) q.ep=c.expPeriod;
  q.eq=c.expQ; q.eR=c.expR; q.eN=c.expNorm; q.eM=c.expMethod; q.eE=c.expExp; q.eS=c.expShow; if(c.expEsc!==700) q.ee=c.expEsc;
  return q;
}
function expoFromHash(q){
  const c={};
  if(ExponentialMath.FAMILIES[q.ef]) c.expFamily=q.ef;
  const l=expoPair(q.el); if(l&&Math.hypot(l.re,l.im)<=1e6) c.expLambda=l;
  if(Number.isInteger(+q.en)&&+q.en>=1&&+q.en<=100000) c.expN=+q.en;
  const a=expoPair(q.eA); if(a&&Math.hypot(a.re,a.im)>0) c.expA=a;
  const z=expoPair(q.ea); if(z) c.expAnchor=z;
  if(Number.isInteger(+q.ep)&&+q.ep>=1&&+q.ep<=64) c.expPeriod=+q.ep;
  if(Number.isInteger(+q.eq)&&+q.eq>=1&&+q.eq<=64) c.expQ=+q.eq;
  if(Number.isFinite(+q.eR)&&+q.eR>1e-200&&+q.eR<=100) c.expR=+q.eR;
  if(EXPO_NORMS.includes(q.eN)) c.expNorm=q.eN; if(EXPO_METHODS.includes(q.eM)) c.expMethod=q.eM; if(EXPO_SHOWS.includes(q.eS)) c.expShow=q.eS;
  if(q.eE==='auto'||(Number.isFinite(+q.eE)&&+q.eE>=0&&+q.eE<=64)) c.expExp=q.eE==='auto'?'auto':+q.eE;
  if(Number.isFinite(+q.ee)&&+q.ee>=10&&+q.ee<=700) c.expEsc=+q.ee;
  return c;
}
// what a saved picture needs to be recomputed, with the measured local signature kept apart from the exact definition
function expoSnapshot(c){
  const X=ExponentialMath, sys=X.normalize(expoSystem(c)), out={family:sys.family,rule:X.FAMILIES[sys.family].rule,lambda:{...sys.lambda},
    degree:sys.family==='bridge'?sys.n:sys.family==='poly'?2:null,a:sys.family==='poly'?{...sys.a}:null,
    singularValues:X.singularValues(sys).map(s=>({re:s.z.re,im:s.z.im,kind:s.kind,exact:s.exact})),
    escape:X.FAMILIES[sys.family].transcendental?{rule:'Re z > '+c.expEsc,status:'numerical: leaving the computable range, not proven escape'}:{radius:X.certifiedEscapeRadius(sys),status:'certified bound'},
    anchor:{...c.expAnchor,period:c.expPeriod},field:expoField(c.mode)?{layer:c.mode,q:c.expQ,R:c.expR,normalization:c.expNorm,method:c.expMethod,exponent:c.expExp,display:c.expShow}:null};
  try{ const s=X.signature(sys,X.C(c.expAnchor.re,c.expAnchor.im),{q:c.expQ,period:c.expPeriod}).measured;
    out.measured={multiplier:s.multiplier,multiplierType:s.multiplierType,rotation:s.rotation,returnPeriod:s.returnPeriod,leadingNonlinearOrder:s.leadingNonlinearOrder,
      leadingOrder:s.leadingOrder,coefficient:s.coefficient,winding:s.winding,confidence:s.confidence,petals:s.petals&&s.petals.count};
  }catch(e){ out.measured={error:'anchor is not a cycle: '+e.message}; }
  return out;
}

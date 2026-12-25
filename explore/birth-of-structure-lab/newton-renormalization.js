/* Return maps about the free critical point. Camera units and g(0)=1
   normalization are deliberately independent. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./renormalization-math.js'),require('./family-kernels.js'),require('../../shared/parameters/library.js'));
  else root.NewtonReturns=factory(root.RenormalizationMath,FamilyKernels,root.ImportantParameters);
})(globalThis,(R,F,L)=>{
'use strict';
const {C,abs,div,mul,finite}=R;
const alpha=C(-2.502907875095893);
// Parameters come from the shared library (shared/parameters): limits, and the superstable centers N_C^L(a)=a before them.
const preset=C(L.byId('newton-feigenbaum').value.re,L.byId('newton-feigenbaum').value.im);
const cascades=[['upper','Upper',.597031126966957],['lower','Lower',.40404584854966634]].map(([seed,title,im])=>{
  const r=L.byId('moon-feigenbaum-'+seed);
  return {seed,title,width:r.view,span:r.span,base:r.base,origin:C(.5,im),target:C(r.value.re),
    centers:L.records.filter(q=>q.family==='moonshine'&&q.kind==='superstable'&&q.group===seed).sort((x,y)=>x.period-y.period).map(q=>q.value.re)};
});
function cascade(seed,c){
  const known=c?.im===0&&cascades.find(q=>Math.abs(c.re-q.target.re)<1e-8||q.centers.includes(c.re));
  return known||cascades.find(q=>q.seed===seed)||cascades[0];
}
function model(lambda,base,n,branch=null){
  if(!Number.isInteger(base)||base<1||base>64)throw Error('Choose a base period from 1 to 64.');
  const N=base*R.returnTime(2,n);
  if(N>R.MAX_RETURN)throw Error('Maximum return length is '+R.MAX_RETURN+'.');
  const origin=branch?.origin||C(0);
  const p=branch?F.workerParams('moonshine',{moonshine:{c:lambda,chart:'half'}}):F.workerParams('newton',{newton:{lambda}});
  function iterate(z,count=N){
    let x=z.re+origin.re,y=z.im+origin.im;
    for(let i=0;i<count;i++){
      const q=F.kernel.familyEval(p,x,y);
      if(q.status||!Number.isFinite(q.f[0]+q.f[1]))return null;
      [x,y]=q.f;
    }
    return C(x-origin.re,y-origin.im);
  }
  const D=iterate(C(0)),first=iterate(C(0),base),prev=n&&iterate(C(0),N/2);
  const usable=z=>finite(z)&&abs(z)>1e-13;
  const measured=usable(D)&&usable(prev)?div(prev,D):null;
  function scale(mode,manual){
    if(!n)return C(1);
    if(mode==='measured'){
      if(!measured||!usable(first)||abs(measured)===0)throw Error('Undefined critical return. Check λ or use a fixed α.');
      return div(first,D);
    }
    return R.powInt(mode==='manual'?manual:alpha,n);
  }
  function normalized(w){
    if(!usable(D))return null;
    const v=iterate(mul(D,w));
    return v&&div(v,D);
  }
  return {N,D,measured,scale,normalized};
}
function comparison(m){
  const p=F.workerParams('feigenbaumfp',{}),points=[];
  let error=0;
  for(let i=-40;i<=40;i++){
    const x=i/40,v=m.normalized(C(x)),g=F.kernel.ufpEvaluate(p,x,0).value[0];
    if(!finite(v))return null;
    error=Math.max(error,Math.hypot(v.re-g,v.im));
    points.push([x,g,v.re]);
  }
  return {points,error};
}
return {model,comparison,preset,alpha,cascades,cascade};
});

/* Return maps about the free critical point. Camera units and g(0)=1
   normalization are deliberately independent. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./renormalization-math.js'),require('./family-kernels.js'));
  else root.NewtonReturns=factory(root.RenormalizationMath,FamilyKernels);
})(globalThis,(R,F)=>{
'use strict';
const {C,abs,div,mul,finite}=R;
const preset=C(0,.324746355369775669),alpha=C(-2.502907875095893);
// Each row follows one critical orbit. Centers solve N_C^L(a)=a.
// The limits extrapolate the final gaps and are numerical estimates.
const cascades=[
  {seed:'upper',title:'Upper',width:.12,span:540,base:2,origin:C(.5,.597031126966957),target:C(3062.712955212),
   centers:[3273.340470601937,3146.3786371746414,3084.0257994635963,3067.4528279229403,
    3063.7350565864876,3062.9321874701627,3062.759922515955,3062.7230148479284,
    3062.7151097087494,3062.7134166406295,3062.713054036139]},
  {seed:'lower',title:'Lower',width:.012,span:.32,base:4,origin:C(.5,.40404584854966634),target:C(3715.96987763026),
   centers:[3716.081844086574,3716.0006632098552,3715.9767271599103,3715.971358285082,
    3715.970195332751,3715.969945700545,3715.969892210106,3715.9698807528966,
    3715.969878299028,3715.969877773512]}
];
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

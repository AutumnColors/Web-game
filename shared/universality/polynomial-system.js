/* Independent polynomial dynamics: no native parameter, no coordinate normalization. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./return-field.js'));
  else root.UniversalPolynomial=factory(root.UniversalityReturnField);
})(typeof self!=='undefined'?self:this,function(U){
  'use strict';
  const radius=pm=>{
    const a=pm.a, k=a.length/2-1, lead=Math.hypot(a[2*k],a[2*k+1]);
    if(!(lead>0)) throw Error('Missing leading coefficient');
    // Divide the reverse triangle inequality by r^T. RHS decreases
    // monotonically, so the resulting radius certifies |g(z)| >= 2|z|.
    const safe=r=>{let sum=2*r**(1-pm.T);for(let j=0;j<k;j++)sum+=Math.hypot(a[2*j],a[2*j+1])*r**(pm.d*j-pm.T);return lead>=sum;};
    let r=2;while(!safe(r))r*=2;return r;
  };
  function sample(pm,z,n,layer,guard,R){
    let L=0;
    if(layer==='escape'){
      for(let j=0;j<=n;j++){
        const r=Math.hypot(z.re,z.im);
        if(!Number.isFinite(r))return null;
        if(r>R)return j;
        if(j<n)z=U.modelValue(pm,z);
      }
      return -1;
    }
    for(let j=0;j<n;j++){
      if(!(Math.hypot(z.re,z.im)<=guard))return null;
      const e=U.evalModel(pm,z);
      L+=Math.log10(Math.max(1e-15,Math.hypot(e.dg.re,e.dg.im)));
      z=e.g;
      if(!(Math.hypot(z.re,z.im)<=guard))return null;
    }
    return layer==='regions'?L/n:L;
  }
  const palette=[[5,9,30],[55,33,103],[190,53,103],[255,171,85],[255,245,197]];
  function color(v,n,layer,tripling=false){
    if(v===null)return [26,31,43];
    if(layer==='escape'&&v<0)return [5,9,30];
    const lo=layer==='escape'?0:layer==='regions'?-1.5:tripling?-3:-Math.max(2,n*.25),hi=layer==='escape'?n:layer==='regions'?1:tripling?2:Math.max(2,n*.25);
    let t=(v-lo)/(hi-lo);if(layer==='regions')t=Math.floor(t*12)/12;
    t=Math.max(0,Math.min(3.999999,t*4));const i=Math.floor(t);
    return palette[i].map((a,j)=>Math.round(a+(palette[i+1][j]-a)*(t-i)));
  }
  function setup(cls,T){
    const pm=U.packModel(cls.model,T,cls.criticalDegree);
    return {pm,R:radius(pm)};
  }
  function defaults(cls){return {T:Math.max(...cls.model.truncations),n:cls.repetition===2?64:81,guard:cls.repetition===2?1.2:2,width:2.4};}
  function render(canvas,cls,opts={}){
    const o={...defaults(cls),layer:'sensitivity',cx:0,cy:0,...opts}, {pm,R}=setup(cls,o.T), W=canvas.width,H=canvas.height,ctx=canvas.getContext('2d'),image=ctx.createImageData(W,H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const z={re:o.cx+(x+.5-W/2)*o.width/W,im:o.cy-(y+.5-H/2)*o.width/W};
      const v=sample(pm,z,o.n,o.layer,o.guard,R);
      image.data.set([...color(v,o.n,o.layer,cls.repetition===3),255],4*(y*W+x));
    }
    ctx.putImageData(image,0,0);return o;
  }
  return {sample,setup,defaults,render,radius};
});

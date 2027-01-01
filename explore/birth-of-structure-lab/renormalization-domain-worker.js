'use strict';
importScripts('renormalization-domain.js?v=1','renormalization-boundary.js?v=1');
onmessage=async({data})=>{
  try{
    if(data.method==='boundary'){
      let math,decimal,reference;
      if(data.init){
        const response=await fetch('../../shared/universality/fibonacci-precision.json?v=1');
        if(!response.ok)throw Error('High-precision parameter reference unavailable.');
        const ref=await response.json();
        reference=data.c.im===0&&data.c.re===ref.nominal;
        decimal=reference?ref.decimal:String(data.c.re);
        math=DomainBoundary.radialSeed(DomainBoundary.point(decimal,String(data.c.im)));
      }else{
        ({decimal,reference}=data.parent);
        math=DomainBoundary.next(DomainBoundary.point(decimal,String(data.c.im)),data.parent.math);
      }
      postMessage({id:data.id,domain:{...DomainBoundary.display(math),math,decimal,reference,method:'boundary'}});
    }else{
      const domain=DomainRenormalization.next(data.c,data.parent);
      postMessage({id:data.id,domain},[domain.mask.buffer]);
    }
  }catch(e){postMessage({id:data.id,error:String(e.message||e)});}
};

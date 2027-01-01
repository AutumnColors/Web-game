'use strict';
/* Finite projections of an odometer. Time is exact even beyond Number.MAX_SAFE_INTEGER. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.AddingMachine=factory();
})(globalThis,()=>{
  const residue=(time,base,depth)=>{
    const period=BigInt(base)**BigInt(depth);
    return Number((time%period+period)%period);
  };
  const digits=(time,base,depth)=>Array.from({length:depth},(_,j)=>Math.floor(residue(time,base,j+1)/base**j));
  // Address order places all descendants of a low-order digit together.
  const addressIndex=(time,base,depth)=>digits(time,base,depth).reduce((a,d)=>a*base+d,0);
  const cantor=(time,base,depth)=>{
    const r=.7/base;
    return digits(time,base,depth).reduce((a,d,j)=>a+(d/(base-1)-.5)*2*(1-r)*r**j,0);
  };
  const quadraticOrbit=(c,count)=>{
    const points=[0];
    for(let i=1;i<count;i++)points.push(points[i-1]**2+c);
    return points;
  };
  return {residue,digits,addressIndex,cantor,quadraticOrbit};
});

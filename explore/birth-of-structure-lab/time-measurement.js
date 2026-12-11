/* Allowlisted native Cartesian orbit measurements. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LabTimeMeasurement=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const NO=65535;
  function supported(cfg,eng,conditions={}){
    if(!cfg||!eng||conditions.locked||conditions.expedition||conditions.preview||conditions.needD)return false;
    if(cfg.polar||cfg.bottcher||cfg.returnMap||eng.returnMap||eng.fam||eng.geometry||cfg.stopMode!=='outward')return false;
    if(cfg.fractal==='expparam'&&eng.expparam&&eng.kind===0)
      return ['xperiodic','escape','xclass'].includes(cfg.mode);
    if(cfg.fractal==='exponential'&&eng.expo&&eng.kind===3&&!eng.field&&!eng.expCoord&&!cfg.expCoord)
      return ['classical','centered'].includes(cfg.expFamily)&&['xclass','xbasin','xchannel','xperiod','xexplore','escape'].includes(cfg.mode);
    return (cfg.fractal==='mandelbrot'&&eng.kind===0||cfg.fractal==='julia'&&eng.kind===1)
      && cfg.mode==='escape'&&cfg.stopMode==='outward'&&!cfg.polar&&!cfg.bottcher
      && !cfg.returnMap&&!eng.returnMap&&!eng.fam&&!eng.geometry&&!eng.expo&&!eng.expparam&&eng.pw===2;
  }
  // The zero frame is evaluated outside the legacy iteration worker.
  // Initial Julia states outside the certified radius retain the legacy n=0
  // escape convention; the parameter-plane seed is always z=0.
  function zeroStrip(m){
    const {W,rows,y0row,or,oi,exr,exi,eyr,eyi,kind,kr,ki,R2}=m;
    const T=new Uint16Array(W*rows).fill(NO),F=new Float32Array(W*rows);
    const bound=Math.max(R2,Math.max(2,Math.hypot(kr,ki))**2);
    let minN=1e9;
    if(kind===1)for(let r=0;r<rows;r++){
      const rr=or+(y0row+r)*eyr,ri=oi+(y0row+r)*eyi;
      for(let x=0;x<W;x++){
        const zr=rr+x*exr,zi=ri+x*exi,q=zr*zr+zi*zi;
        if(Number.isFinite(zr)&&Number.isFinite(zi)&&q>bound){
          const i=r*W+x;T[i]=0;F[i]=1-Math.log(Math.max(1e-300,Math.log2(Math.max(1.000001,q))*.5))/Math.log(2);minN=0;
        }
      }
    }
    return {tag:m.tag,job:m.job,pass:m.pass,y0row,rows,T,F,minN};
  }
  return Object.freeze({supported,zeroStrip});
});

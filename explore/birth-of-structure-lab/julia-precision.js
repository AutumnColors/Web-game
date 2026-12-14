/* Double-double arithmetic for native quadratic Julia orbits.
 * A normalized pair stores ~106 bits; the residual is never added back
 * to the leading component before the next iteration. */
(function(root){
 'use strict';
 function installJuliaPrecision(scope){
  const SPLIT=134217729;
  function add(a,b){
   const s=a[0]+b[0], v=s-a[0], e=(a[0]-(s-v))+(b[0]-v)+a[1]+b[1];
   const h=s+e;return [h,e-(h-s)];
  }
  function mul(a,b){
   const x=a[0],y=b[0],p=x*y, tx=SPLIT*x,ty=SPLIT*y,
    xh=tx-(tx-x),xl=x-xh,yh=ty-(ty-y),yl=y-yh;
   const e=((xh*yh-p)+xh*yl+xl*yh)+xl*yl+x*b[1]+a[1]*y+a[1]*b[1],h=p+e;
   return [h,e-(h-p)];
  }
  function neg(a){return [-a[0],-a[1]];}
  // Recover the residual between the supplied decimal and its binary64 value.
  // BigInt is used only when the parameter is parsed, not per orbit step.
  function decimal(text,fallback){
   const s=String(text??fallback),hi=Number(s),m=s.match(/^([+-]?)(\d*\.?\d*)(?:e([+-]?\d+))?$/i);
   if(!m||!Number.isFinite(hi)||hi===0||s.length>200)return [fallback,0];
   const digits=m[2].replace('.',''),power=Number(m[3]||0)-(m[2].split('.')[1]||'').length;
   if(!digits||Math.abs(power)>200)return [hi,0];
   let p=BigInt(digits)*(m[1]==='-'?-1n:1n),q=1n;
   if(power>=0)p*=10n**BigInt(power);else q=10n**BigInt(-power);
   const v=new DataView(new ArrayBuffer(8));v.setFloat64(0,hi);
   const bits=v.getBigUint64(0),exp=Number((bits>>52n)&2047n);
   if(exp===0)return [hi,0];
   let a=(bits&((1n<<52n)-1n))|(1n<<52n),b=1n;
   if(bits>>63n)a=-a;
   const e=exp-1023-52;if(e>=0)a<<=BigInt(e);else b<<=BigInt(-e);
   const num=p*b-a*q,den=q*b;
   const lo=Number(num)/Number(den);
   return [hi,Number.isFinite(lo)?lo:0];
  }
  function parameter(re,im,text){
   return [decimal(text?.[0]??String(re),re),decimal(text?.[1]??String(im),im)];
  }
  function step(z,c){
   const x=z[0],y=z[1],xy=mul(x,y);
   z[0]=add(add(mul(x,x),neg(mul(y,y))),c[0]);
   z[1]=add([2*xy[0],2*xy[1]],c[1]);
   return z;
  }
  scope.JuliaPrecision={decimal,parameter,step};
 }
 installJuliaPrecision(root);
 root.installJuliaPrecision=installJuliaPrecision;
 if(typeof module==='object'&&module.exports)module.exports=root.JuliaPrecision;
})(typeof globalThis==='object'?globalThis:this);

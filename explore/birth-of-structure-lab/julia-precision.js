/* Adaptive precision for native positive-integer Julia orbits.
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
   if(!m||!Number.isFinite(hi)||hi===0||s.length>512)return [fallback,0];
   const digits=m[2].replace('.',''),power=Number(m[3]||0)-(m[2].split('.')[1]||'').length;
   if(!digits||Math.abs(power)>800)return [hi,0];
   let p=BigInt(digits)*(m[1]==='-'?-1n:1n),q=1n;
   if(power>=0)p*=10n**BigInt(power);else q=10n**BigInt(-power);
   const v=new DataView(new ArrayBuffer(8));v.setFloat64(0,hi);
   const bits=v.getBigUint64(0),exp=Number((bits>>52n)&2047n);
   if(exp===0)return [hi,0];
   let a=(bits&((1n<<52n)-1n))|(1n<<52n),b=1n;
   if(bits>>63n)a=-a;
   const e=exp-1023-52;if(e>=0)a<<=BigInt(e);else b<<=BigInt(-e);
   const num=p*b-a*q,den=q*b;
   const shift=BigInt(Math.max(0,den.toString(2).length-900));
   const lo=Number(num>>shift)/Number(den>>shift);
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
  // A decimal expansion long enough for the supported precision range. The
  // reference orbit of this particular algebraic seed is evaluated exactly
  // as -a -> +a -> +a, a³=2, rather than trusting the rounded fixed point.
  const crossSeed='-1.25992104989487316476721060727822835057025146470150798008197511215529967651395948372939656243625509415431025603561566525939902404061373722845911030426935524696064261662500097747452656548030686718540552';
  function digitsFor(pixel,power){
   const depth=Math.max(0,-Math.log10(Math.max(Number.MIN_VALUE,pixel)));
   return Math.min(180,Math.max(16,Math.ceil(power*depth)+12));
  }
  function complexMul(a,b){
   return [add(mul(a[0],b[0]),neg(mul(a[1],b[1]))),add(mul(a[0],b[1]),mul(a[1],b[0]))];
  }
  function ddPower(z,n){
   if(n===2)return complexMul(z,z);
   let a=z,b=[[1,0],[0,0]];
   while(n){if(n&1)b=complexMul(b,a);n>>=1;if(n)a=complexMul(a,a);}
   return b;
  }
  // Fixed binary point, with a worker-local scale. Decimal inputs are parsed
  // directly as integers; no intermediate Number conversion loses their tail.
  function fixed(digits,power,re,im,text,exact){
   const bits=BigInt(Math.ceil(digits*Math.log2(10))),one=1n<<bits,scale=Number(one);
   const mul=(a,b)=>{const q=a*b;return q<0n?-((-q)>>bits):q>>bits;};
   function parse(v){
    const m=String(v).match(/^([+-]?)(\d*\.?\d*)(?:e([+-]?\d+))?$/i);
    if(!m||!m[2].replace('.','')||m[2].length>512)throw Error('Invalid precise decimal');
    const power=Number(m[3]||0)-(m[2].split('.')[1]||'').length;
    if(!Number(v)||power< -800)return 0n;
    if(power>800)throw Error('Precise decimal exponent out of range');
    const a=BigInt(m[2].replace('.',''))*one;
    const q=power>=0?a*10n**BigInt(power):a/10n**BigInt(-power);
    return m[1]==='-'?-q:q;
   }
   const cr=parse(text?.[0]??re),ci=parse(text?.[1]??im);
   const a=-cr,aa=mul(a,a),threshold=one>>2n;
   function cmul(x,y,u,v){return [mul(x,u)-mul(y,v),mul(x,v)+mul(y,u)];}
   function cpow(x,y,n){
    if(n===2)return cmul(x,y,x,y);
    if(n===4){const [u,v]=cmul(x,y,x,y);return cmul(u,v,u,v);}
    let u=one,v=0n;
    while(n){if(n&1)[u,v]=cmul(u,v,x,y);n>>=1;if(n)[x,y]=cmul(x,y,x,y);}
    return [u,v];
   }
   function initial(x,y){return {x:parse(x),y:parse(y),ref:0,start:exact&&Math.hypot(x,y)<.25};}
   function value(z){return [Number(z.x+(z.ref===-1?-a:z.ref===1?a:0n))/scale,Number(z.y)/scale];}
   function advance(z){
    if(z.start){[z.x,z.y]=cpow(z.x,z.y,4);z.ref=-1;z.start=false;return z;}
    if(z.ref){
     // Horner evaluation of (±a+δ)^4-a-a. The constant term cancels
     // algebraically, and 4a³=8 is exact, even at δ=0.
     const sign=BigInt(z.ref),x=z.x,y=z.y;
     let u=x+4n*sign*a,v=y;
     [u,v]=cmul(u,v,x,y);u+=6n*aa;
     [u,v]=cmul(u,v,x,y);u+=8n*sign*one;
     [z.x,z.y]=cmul(u,v,x,y);
     z.ref=1;
     if(z.x>threshold||z.x< -threshold||z.y>threshold||z.y< -threshold){z.x+=a;z.ref=0;}
     return z;
    }
    [z.x,z.y]=cpow(z.x,z.y,power);z.x+=cr;z.y+=ci;return z;
   }
   return {digits,initial,step:advance,value};
  }
  function create(pixel,power,re,im,text){
   if(!Number.isInteger(power)||power<2||power>10)return null;
   const exact=power===4&&text?.[0]===crossSeed&&Number(text?.[1])===0&&im===0;
   const digits=digitsFor(pixel,power);
   if(exact||digits>30)return fixed(Math.max(32,digits),power,re,im,text,exact);
   const c=parameter(re,im,text);
   return {digits:31,initial:(x,y)=>[[x,0],[y,0]],value:z=>[z[0][0],z[1][0]],step(z){
    if(power===2)return step(z,c);
    const w=ddPower(z,power);z[0]=add(w[0],c[0]);z[1]=add(w[1],c[1]);return z;
   }};
  }
  scope.JuliaPrecision={decimal,parameter,step,create,digitsFor,crossSeed};
 }
 installJuliaPrecision(root);
 root.installJuliaPrecision=installJuliaPrecision;
 if(typeof module==='object'&&module.exports)module.exports=root.JuliaPrecision;
})(typeof globalThis==='object'?globalThis:this);


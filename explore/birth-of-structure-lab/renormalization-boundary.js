/* Dynamic boundary (quadratic, real limb): polynomial inverse lifts in fixed-point
 * arithmetic. Vertices are numerical boundary samples, never raster membership.
 * External-ray/equipotential seed is approximate, not an interval certificate. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DomainBoundary=api;})(globalThis,()=>{
'use strict';
const DIGITS=76,S=10n**BigInt(DIGITS),MAX_TIME=4096,MAX_VERTICES=1536;
function decimal(x){
 const m=String(x).match(/^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);if(!m)throw Error('Invalid decimal');
 const frac=m[3]||'',shift=DIGITS+Number(m[4]||0)-frac.length,raw=BigInt(m[2]+frac);
 if(Math.abs(shift)>300)throw Error('Decimal outside precision range');
 return (m[1]==='-'?-1n:1n)*(shift>=0?raw*10n**BigInt(shift):raw/10n**BigInt(-shift));
}
const number=x=>Number(x)/Number(S),abs=x=>x<0n?-x:x;
const point=(x,y)=>[decimal(x),decimal(y)];
const zero=[0n,0n],eq=(a,b)=>a[0]===b[0]&&a[1]===b[1],neg=a=>[-a[0],-a[1]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function sqrt(n){if(n<0n)throw Error('negative square root');if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2)),y=(x+n/x)>>1n;while(y<x){x=y;y=(x+n/x)>>1n;}return x;}
function root(z){
 const [x,y]=z;if(x===0n&&y===0n)return zero;
 const r=sqrt(x*x+y*y),a=sqrt((r+abs(x))*S/2n);
 if(a===0n)return zero;
 return x>=0n?[a,y*S/(2n*a)]:[abs(y)*S/(2n*a),y<0n?-a:a];
}
function f(c,z){const [x,y]=z;return [(x*x-y*y)/S+c[0],2n*x*y/S+c[1]];}
function orbit(c,limit){const out=[zero];for(let k=1;k<=limit;k++){const z=f(c,out[k-1]);out.push(z);if(z[0]*z[0]+z[1]*z[1]>16n*S*S)break;}return out;}
/* Exact integer crossing for polygon samples; boundary is not treated as interior. */
function inside(poly,p){let yes=false;const [x,y]=p;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [a,b]=poly[j],[d,e]=poly[i];if((b>y)===(e>y))continue;
 const lhs=(x-a)*(e-b),rhs=(d-a)*(y-b);
 if(e>b?lhs<rhs:lhs>rhs)yes=!yes;
 }return yes;}
function first(poly,z,max=MAX_TIME){for(let k=1;k<z.length&&k<=max;k++)if(inside(poly,z[k]))return k;return 0;}
/* Numerical external coordinate by inversion from a large equipotential.
 * At each stage select the square root in the expected angular half-plane. */
function external(c,t,theta){
 let n=0,T=t;while(T<24){T*=2;n++;}
 const angle=j=>2*Math.PI*(theta===1/3?(j%2?2:1)/3:theta===2/3?(j%2?1:2)/3:((theta*2**j)%1));
 let a=angle(n),x=Math.exp(T)*Math.cos(a),y=Math.exp(T)*Math.sin(a);
 for(let j=n-1;j>=0;j--){const u=x-c,v=y,h=Math.hypot(u,v),s=Math.sqrt(Math.max(0,(h+Math.abs(u))/2));let r,i;if(u>=0){r=s;i=v/(2*s);}else{r=Math.abs(v)/(2*s);i=v<0?-s:s;}
  a=angle(j);if(r*Math.cos(a)+i*Math.sin(a)<0){r=-r;i=-i;}x=r;y=i;
 }
 return point(x,y);
}
function radialSeed(c){
 const cr=number(c[0]);if(c[1]!==0n||cr>=-1||cr<=-2)throw Error('The ray seed currently requires a real quadratic in the 1/2 limb.');
 const alpha=(S-sqrt(S*S-4n*c[0]*S))/2n,t=.5,poly=[[alpha,0n]];
 for(let j=42;j>=0;j--)poly.push(external(cr,t*2**(-j),1/3));
 for(let i=1;i<=512;i++)poly.push(external(cr,t,1/3-2*i/(3*512)));
 for(let j=1;j<=42;j++)poly.push(external(cr,t*2**(-j),2/3));
 if(!inside(poly,zero)||inside(poly,c))throw Error('External-ray seed failed its critical-side check.');
 return {poly,period:0,level:0,seed:'external rays 1/3 and 2/3 · equipotential 0.5'};
}
/* Lift the boundary by continuous inverse branches. A loop around c joins
 * the two sheets; otherwise choose the sheet containing the orbit point. */
function lift(poly,c,p){
 const firstRoot=root([poly[0][0]-c[0],poly[0][1]-c[1]]),out=[firstRoot];let last=firstRoot;
 for(let i=1;i<poly.length;i++){let v=root([poly[i][0]-c[0],poly[i][1]-c[1]]);if(dot(v,last)<0n)v=neg(v);out.push(v);last=v;}
 const joined=dot(firstRoot,last)<0n;
 if(joined){const len=out.length;for(let i=0;i<len;i++)out.push(neg(out[i]));}
 else if(!inside(out,p)){for(let i=0;i<out.length;i++)out[i]=neg(out[i]);}
 if(!inside(out,p))throw Error('Inverse boundary did not enclose the selected orbit point.');
 return {poly:out,joined};
}
function extent(poly){let r=0n;for(const p of poly){if(abs(p[0])>r)r=abs(p[0]);if(abs(p[1])>r)r=abs(p[1]);}return r;}
/* Keep vertices (not a pixel mask); decimate in normalized arclength so a
 * long chain of near-identical samples does not consume the entire budget. */
function resample(poly,n=MAX_VERTICES){
 if(poly.length<=n)return poly;
 const r=Number(extent(poly)),ds=[0];let total=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];total+=Math.hypot(Number(b[0]-a[0])/r,Number(b[1]-a[1])/r);ds.push(total);}
 const out=[];let j=0;for(let i=0;i<n;i++){const at=total*i/n;while(j+1<poly.length&&ds[j+1]<at)j++;const k=j+1<poly.length&&at-ds[j]>ds[j+1]-at?j+1:j;if(!out.length||!eq(out.at(-1),poly[k]))out.push(poly[k]);}return out;
}
function boundaryDistance(poly,p,scale){
 const r=Number(scale);let best=Infinity;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],x=Number(a[0]-p[0])/r,y=Number(a[1]-p[1])/r,u=Number(b[0]-a[0])/r,v=Number(b[1]-a[1])/r;
 const l=u*u+v*v,t=l?Math.max(0,Math.min(1,-(x*u+y*v)/l)):0;best=Math.min(best,Math.hypot(x+t*u,y+t*v));}
 return best;
}
function next(c,parent,{maxTime=MAX_TIME}={}){
 const z=orbit(c,maxTime),n=first(parent.poly,z,maxTime);
 if(!n)throw Error('No critical return at this precision and parameter estimate.');
 let poly=parent.poly,branches=0;
 for(let j=n-1;j>=0;j--){const a=lift(poly,c,z[j]);poly=a.poly;if(a.joined)branches++;if(a.joined&&j!==0)throw Error('Unexpected critical branch before the final lift; seed not suitable.');}
 if(branches!==1)throw Error('The critical pullback was not a two-sheeted component.');
 const old=extent(parent.poly);let contacts=0,worst=0;for(const p of poly)if(!inside(parent.poly,p)){contacts++;worst=Math.max(worst,boundaryDistance(parent.poly,p,old));}
 if(worst>2e-5)throw Error('Pullback leaves the parent boundary (relative gap '+worst.toExponential(2)+'); no nested domain accepted.');
 const r=extent(poly);if(r>=old||r<10n**8n)throw Error('No smaller domain at this precision.');
 poly=resample(poly);
 return {poly,level:parent.level+1,period:n,ratio:Number(old)/Number(r),seed:parent.seed,contacts,worst};
}
function display(d){const r=extent(d.poly),radius=number(r)*1.08;return {level:d.level,period:d.period,radius,ratio:d.ratio,seed:d.seed,vertices:d.poly.map(p=>[number(p[0])/radius,number(p[1])/radius]),boundarySamples:d.poly.length};}
return {DIGITS,MAX_TIME,decimal,number,point,inside,first,orbit,radialSeed,lift,next,display};
});

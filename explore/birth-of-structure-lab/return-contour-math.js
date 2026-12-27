/* Finite zero contours in the active viewer coordinates; legacy physical-return sampling is explicit. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReturnContourMath=api;})(globalThis,()=>{
'use strict';
function orbit(x,y,c,d,N){
 for(let j=0;j<N;j++){
  if(x*x+y*y>1e140)return null;
  let wr=1,wi=0,br=x,bi=y;for(let e=d-1;;){if(e&1){const t=wr*br-wi*bi;wi=wr*bi+wi*br;wr=t;}e>>=1;if(!e)break;const t=br*br-bi*bi;bi=2*br*bi;br=t;}
  const t=wr*x-wi*y+c.re;y=wr*y+wi*x+c.im;x=t;
 }
 return Number.isFinite(x)&&Number.isFinite(y)&&x*x+y*y<=1e140?[x,y]:null;
}
function scales(c,d,p,m){
 const out=[];let last=Infinity;
 for(let n=0,N=p;N<=1024;n++,N*=m){
  const z=orbit(0,0,c,d,N),r=z&&Math.hypot(...z);
  if(!r||r<1e-13||!Number.isFinite(r))break;
  if(n>0&&r>=last)break;
  out.push({n,N,s:z,r});last=r;
 }
 return out;
}
function select(sc,width){
 if(!(width>0)||!sc?.length)return null;
 return sc.reduce((best,v)=>Math.abs(Math.log(width/(3*v.r)))<Math.abs(Math.log(width/(3*best.r)))?v:best);
}
// An active map is T⁻¹ f^N T, T(u)=q+s·u. In the legacy physical mode
// inputs remain native z and output is divided by the measured displacement.
function evaluator({c,d,N,s,normalized=false,q=[0,0],family},iterateFamily){
 const modulus=Math.hypot(...s);
 if(!(modulus>0)||!Number.isFinite(1/modulus))throw RangeError('Invalid return scale');
 const sr=s[0]/modulus,si=s[1]/modulus;
 const out=new Float64Array(4);
 return (x,y)=>{
  const a=normalized?q[0]+s[0]*x-s[1]*y:x,b=normalized?q[1]+s[1]*x+s[0]*y:y;
  let z;
  if(family){if(!iterateFamily||iterateFamily(family,N,a,b,out)!==0)return null;z=out;}
  else z=orbit(a,b,c,d,N);
  if(!z)return null;
  const re=z[0]-(normalized?q[0]:0),im=z[1]-(normalized?q[1]:0);
  const u=(re/modulus)*sr+(im/modulus)*si,v=(im/modulus)*sr-(re/modulus)*si;
  return Number.isFinite(u)&&Number.isFinite(v)?[u,v]:null;
 };
}
function contours(opts,iterateFamily){
 const {camera,W,H,aspect}=opts,evaluate=evaluator(opts,iterateFamily);
 const re=new Float64Array((W+1)*(H+1)),im=new Float64Array(re.length),co=Math.cos(camera.a),si=Math.sin(camera.a);
 function point(x,y){const u=(x/W-.5)*camera.w,v=(.5-y/H)*camera.w*aspect;return [camera.cx+u*co-v*si,camera.cy+u*si+v*co];}
 for(let y=0;y<=H;y++)for(let x=0;x<=W;x++){
  const z=evaluate(...point(x,y)),i=y*(W+1)+x;
  re[i]=z?z[0]:NaN;im[i]=z?z[1]:NaN;
 }
 function trace(field){
  const lines=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=y*(W+1)+x,v=[field[i],field[i+1],field[i+W+2],field[i+W+1]];
   if(!v.every(Number.isFinite))continue;
   const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],hits=[];
   for(let j=0;j<4;j++){const k=(j+1)%4;if((v[j]>=0)===(v[k]>=0))continue;const t=v[j]/(v[j]-v[k]);hits.push({j,p:point(corners[j][0]+t*(corners[k][0]-corners[j][0]),corners[j][1]+t*(corners[k][1]-corners[j][1]))});}
   if(hits.length===2)lines.push(...hits[0].p,...hits[1].p);
   if(hits.length===4){const mid=evaluate(...point(x+.5,y+.5));if(!mid)continue;const midVal=mid[field===re?0:1];if((midVal>=0)===(v[0]>=0))lines.push(...hits[0].p,...hits[1].p,...hits[2].p,...hits[3].p);else lines.push(...hits[0].p,...hits[3].p,...hits[1].p,...hits[2].p);}
  }
  return new Float64Array(lines);
 }
 return {real:trace(re),imag:trace(im)};
}
return {orbit,scales,select,evaluator,contours};
});

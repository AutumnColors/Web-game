/* Finite return contours in physical Julia coordinates. No camera normalization. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReturnContourMath=api;})(globalThis,()=>{
'use strict';
function orbit(x,y,c,d,N){
 for(let j=0;j<N;j++){
  if(x*x+y*y>1e140)return null;
  let a=x,b=y;for(let k=1;k<d;k++){const t=a*x-b*y;b=a*y+b*x;a=t;}
  x=a+c.re;y=b+c.im;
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
function contours({c,d,N,s,camera,W,H,aspect}){
 const re=new Float64Array((W+1)*(H+1)),im=new Float64Array(re.length),co=Math.cos(camera.a),si=Math.sin(camera.a),den=s[0]**2+s[1]**2;
 function point(x,y){const u=(x/W-.5)*camera.w,v=(.5-y/H)*camera.w*aspect;return [camera.cx+u*co-v*si,camera.cy+u*si+v*co];}
 for(let y=0;y<=H;y++)for(let x=0;x<=W;x++){
  const z=orbit(...point(x,y),c,d,N),i=y*(W+1)+x;
  re[i]=z?(z[0]*s[0]+z[1]*s[1])/den:NaN;im[i]=z?(z[1]*s[0]-z[0]*s[1])/den:NaN;
 }
 function trace(field){
  const lines=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=y*(W+1)+x,v=[field[i],field[i+1],field[i+W+2],field[i+W+1]];
   if(!v.every(Number.isFinite))continue;
   const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],hits=[];
   for(let j=0;j<4;j++){const k=(j+1)%4;if((v[j]>=0)===(v[k]>=0))continue;const t=v[j]/(v[j]-v[k]);hits.push({j,p:point(corners[j][0]+t*(corners[k][0]-corners[j][0]),corners[j][1]+t*(corners[k][1]-corners[j][1]))});}
   if(hits.length===2)lines.push(...hits[0].p,...hits[1].p);
   if(hits.length===4){const mid=orbit(...point(x+.5,y+.5),c,d,N);if(!mid)continue;const midVal=field===re?(mid[0]*s[0]+mid[1]*s[1])/den:(mid[1]*s[0]-mid[0]*s[1])/den;if((midVal>=0)===(v[0]>=0))lines.push(...hits[0].p,...hits[1].p,...hits[2].p,...hits[3].p);else lines.push(...hits[0].p,...hits[3].p,...hits[1].p,...hits[2].p);}
  }
  return new Float64Array(lines);
 }
 return {real:trace(re),imag:trace(im)};
}
return {orbit,scales,select,contours};
});

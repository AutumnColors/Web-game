(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.FieldEngine=factory()})(globalThis,function(){
'use strict';
// Source-free Maxwell TE reduction: E_z, B_x, B_y; c=1. Periodic square.
const L=16,sigma=.65,K=22;
function create({seeds=[{x:0,y:0,a:1}],speed=1}={}){
 if(!(speed>0))throw new Error('Positive propagation speed required');
 const modes=[];
 for(let j=-K;j<=K;j++)for(let i=-K;i<=K;i++){
  const x=2*Math.PI*i/L,y=2*Math.PI*j/L,k=Math.hypot(x,y);
  const amp=2*Math.PI*sigma*sigma/(L*L)*Math.exp(-sigma*sigma*k*k/2);
  let re=0,im=0;for(const s of seeds){const a=x*s.x+y*s.y;re+=s.a*Math.cos(a);im-=s.a*Math.sin(a)}
  modes.push({i,j,x,y,k,re:amp*re,im:amp*im});
 }
 // B is stored as cB so both fields have the same normalized units.
 function frame(t){return modes.map(m=>{let a=speed*m.k*t;return {...m,e:Math.cos(a),b:m.k?Math.sin(a)/m.k:0}})}
 function sample(f,x,y){
  let E=0,Bx=0,By=0;
  for(const m of f){let a=m.x*x+m.y*y,c=Math.cos(a),s=Math.sin(a),r=m.re*c-m.im*s,q=m.re*s+m.im*c;E+=m.e*r;Bx+=m.b*m.y*q;By-=m.b*m.x*q}
  return {E,Bx,By,U:(E*E+Bx*Bx+By*By)/2,Sx:-E*By,Sy:E*Bx};
 }
 function energy(f){return L*L/2*f.reduce((a,m)=>a+(m.re*m.re+m.im*m.im)*(m.e*m.e+m.k*m.k*m.b*m.b),0)}
 // Separable Fourier evaluation for a complete Cartesian camera tile.
 function tile(f,camera,w,h){
  const out=new Float32Array(w*h*3),M=2*K+1;
  const cos=Array.from({length:M},()=>new Float64Array(w)),sin=Array.from({length:M},()=>new Float64Array(w));
  for(let k=0;k<M;k++)for(let i=0;i<w;i++){let a=2*Math.PI*(k-K)/L*(camera.cx+(i+.5-w/2)*camera.w/w);cos[k][i]=Math.cos(a);sin[k][i]=Math.sin(a)}
  const re=new Float64Array(M*w*3),im=new Float64Array(M*w*3);
  for(const m of f)for(let i=0;i<w;i++){let c=cos[m.i+K][i],s=sin[m.i+K][i],r=m.re*c-m.im*s,q=m.re*s+m.im*c,o=((m.j+K)*w+i)*3;re[o]+=m.e*r;im[o]+=m.e*q;re[o+1]+=m.b*m.y*q;im[o+1]-=m.b*m.y*r;re[o+2]-=m.b*m.x*q;im[o+2]+=m.b*m.x*r}
  for(let j=0;j<h;j++)for(let k=0;k<M;k++){let a=2*Math.PI*(k-K)/L*(camera.cy-(j+.5-h/2)*camera.w/w),c=Math.cos(a),s=Math.sin(a);for(let i=0;i<w;i++){let o=(k*w+i)*3,p=(j*w+i)*3;for(let q=0;q<3;q++)out[p+q]+=re[o+q]*c-im[o+q]*s}}
  return out;
 }
 return {frame,sample,energy,tile,domain:L};
}
return {create};
});

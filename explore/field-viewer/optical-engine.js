(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.OpticalField=factory()})(globalThis,function(){
'use strict';
const defaults={lambda:.00081,d:.62,b:.13,f:1520,length:3040,a:.7,v:.77};
function create(p=defaults){
const k=2*Math.PI/p.lambda;
function paths(x,z){
 if(z<0)return [[1,0]];
 if(z===0)return [-p.d/2,p.d/2].map(c=>[+(Math.abs(x-c)<=p.b/2),0]);
 let l=p.length/2,s=z-l,A=1,B=z,D=1;if(s>0){A=1-s/p.f;B=l+s*(1-l/p.f);D=1-l/p.f}
 return [-p.d/2,p.d/2].map(c=>{
 let re=0,im=0,n=Math.min(12000,Math.max(96,Math.ceil(6*p.b*(Math.abs(A)*(Math.abs(c)+p.b/2)+Math.abs(x))/(p.lambda*Math.abs(B)))));
 for(let j=0;j<n;j++){let u=c+p.b*((j+.5)/n-.5),q=Math.PI/(p.lambda*B)*(A*u*u-2*x*u+D*x*x);re+=Math.cos(q);im+=Math.sin(q)}
 let fac=p.b/n/Math.sqrt(p.lambda*Math.abs(B));return [(re+im)*fac/Math.SQRT2,(im-re)*fac/Math.SQRT2];
 });
}
function intensity(q){let a=q[0],b=q[1]||[0,0];return a[0]**2+a[1]**2+b[0]**2+b[1]**2+2*p.v*(a[0]*b[0]+a[1]*b[1])}
function detector(x){let u=0;for(let i=0;i<15;i++)u+=intensity(paths(x+p.a*((i+.5)/15-.5),p.length));return u/15}
function theory(x){let q=Math.PI*p.b*x/(p.lambda*p.f),s=q===0?1:Math.sin(q)/q;return s*s*(1+p.v*Math.cos(2*Math.PI*p.d*x/(p.lambda*p.f)))}
function detectorReference(x){let u=0;for(let i=0;i<15;i++)u+=theory(x+p.a*((i+.5)/15-.5));return u/15}
return {p,paths,intensity,detector,detectorReference};
}
return {create,defaults};
});

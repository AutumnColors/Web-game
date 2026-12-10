'use strict';
// Normalized single-mode Ikeda cavity: real drive A, field retention rho.
(function(root){
function step(x,y,A,theta,rho,k){
 const q=theta-k*(x*x+y*y), c=Math.cos(q),s=Math.sin(q);
 return [A+rho*(c*x-s*y),rho*(s*x+c*y)];
}
function jacobian(x,y,theta,rho,k){
 const q=theta-k*(x*x+y*y),c=Math.cos(q),s=Math.sin(q);
 const u=c*x-s*y,v=s*x+c*y;
 return [rho*(c+2*k*x*v),rho*(-s+2*k*y*v),rho*(s-2*k*x*u),rho*(c-2*k*y*u)];
}
function sample(x,y,A,theta,rho,k,n){
 let a=1,b=0,c=0,d=1,log=0;
 for(let i=0;i<n;i++){
  const [p,q,r,s]=jacobian(x,y,theta,rho,k);
  [a,b,c,d]=[p*a+q*c,p*b+q*d,r*a+s*c,r*b+s*d];
  const scale=Math.max(Math.abs(a),Math.abs(b),Math.abs(c),Math.abs(d));
  if(scale>0){a/=scale;b/=scale;c/=scale;d/=scale;log+=Math.log(scale);}
  [x,y]=step(x,y,A,theta,rho,k);
 }
 const tr=a*a+b*b+c*c+d*d,det=a*d-b*c;
 const sigma=Math.sqrt((tr+Math.sqrt(Math.max(0,tr*tr-4*det*det)))/2);
 const expansion=(log+Math.log(sigma))/n;
 return {x,y,intensity:x*x+y*y,phase:Math.atan2(y,x),expansion,compression:2*Math.log(rho)-expansion,anisotropy:2*expansion-2*Math.log(rho)};
}
const api={step,jacobian,sample};
if(typeof module!=='undefined')module.exports=api;else root.OpticalCavity=api;
})(globalThis);

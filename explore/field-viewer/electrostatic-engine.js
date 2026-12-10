(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ElectrostaticField=factory()})(globalThis,function(){
'use strict';
// Physical 3-D Coulomb field, sampled on z=0. Coordinates cm, charges nC.
// Uniform spherical charges of radius 0.1 cm avoid point singularities without artificial softening.
const ELEMENTARY_CHARGE=1.602176634e-19,UNIT_NC=ELEMENTARY_CHARGE/1e-9;
const EPS0=8.8541878128e-12,K=1/(4*Math.PI*EPS0),RADIUS=.1,E0=K*1e-9/(.01**2),V0=K*1e-9/.01,U0=EPS0*E0**2/2;
function sample(charges,x,y,z=0,exclude=-1){
 let ex=0,ey=0,ez=0,V=0;
 for(let i=0;i<charges.length;i++){if(i===exclude)continue;let c=charges[i],dx=(x-c.x)*.01,dy=(y-c.y)*.01,dz=z*.01,r=Math.hypot(dx,dy,dz),a=(c.radius??RADIUS)*.01,q=K*c.q*1e-9;
 if(r>=a){let f=q/r**3;ex+=f*dx;ey+=f*dy;ez+=f*dz;V+=q/r}
 else{let f=q/a**3;ex+=f*dx;ey+=f*dy;ez+=f*dz;V+=q*(3*a*a-r*r)/(2*a**3)}
 }
 let E=Math.hypot(ex,ey,ez);return {ex,ey,ez,V,E,U:EPS0*E*E/2};
}
function force(charges,i){let c=charges[i],s=sample(charges,c.x,c.y,0,i);return {x:c.q*1e-9*s.ex,y:c.q*1e-9*s.ey}}
function preset(id){let c=(x,y,q)=>({x,y,q});return ({single:[c(0,0,1)],negative:[c(0,0,-1)],dipole:[c(-1,0,1),c(1,0,-1)],like:[c(-1,0,1),c(1,0,1)],negativePair:[c(-1,0,-1),c(1,0,-1)],quadrupole:[c(-1,-1,1),c(1,-1,-1),c(-1,1,-1),c(1,1,1)]})[id]||[]}
function elementaryPreset(id){return preset(id).map(c=>({...c,q:Math.sign(c.q)*UNIT_NC}))}
return {sample,force,preset,elementaryPreset,ELEMENTARY_CHARGE,UNIT_NC,EPS0,K,RADIUS,E0,V0,U0};
});

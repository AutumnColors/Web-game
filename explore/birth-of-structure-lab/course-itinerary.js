/* Ordered courses share checkpoint IDs; standalone runs use the same entry state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CourseItinerary=api;})(globalThis,()=>{
'use strict';
function create(parts){
 const ids=new Set();
 for(const part of parts){if(ids.has(part.id)||part.steps.length<2)throw Error('Invalid course part');ids.add(part.id);}
 for(let i=1;i<parts.length;i++)if(parts[i-1].steps.at(-1)!==parts[i].steps[0])throw Error('Incompatible course checkpoint: '+parts[i].id);
 return {
  parts,
  route(start=0,continuous=true){
   if(!Number.isInteger(start)||!parts[start])throw Error('Unknown expedition');
   return parts.slice(start,continuous?undefined:start+1).flatMap((p,i)=>p.steps.map((id,step)=>({id,part:start+i,step})).slice(i?1:0));
  }
 };
}
const logistic=create([
 {id:'julia',title:'From complex to real',steps:['basilica','conjugation','restriction','fixed-points','coordinates','instance']},
 {id:'mandelbrot',title:'From instance to universe',steps:['instance','parameter-plane','fixed-family','branches','sweep','universe']}
]);
return {create,logistic};
});

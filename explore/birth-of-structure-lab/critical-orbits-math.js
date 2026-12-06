/* Real critical orbit and superstable period-doubling centers. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CriticalOrbits=api;})(globalThis,()=>{
'use strict';
const accumulation=-1.4011551890920506;
const centers=[0,-1,-1.310702641336833,-1.3815474844320614,-1.3969453597045605,-1.400253081214783,-1.400961962944841,-1.401113804939776,-1.401146325826946,-1.401153290849923];
function orbit(c,n){const a=[0];for(let i=0;i<n;i++){const z=a.at(-1);if(Math.abs(z)>1e8)break;a.push(z*z+c);}return a;}
function returns(n){const a=orbit(accumulation,2**n);return Array.from({length:n+1},(_,i)=>({period:2**i,z:a[2**i]}));}
function delta(n){const previous=Math.abs(centers[n-1]-centers[n-2]),distance=Math.abs(centers[n]-centers[n-1]);return {previous,distance,ratio:previous/distance};}
return {accumulation,centers,orbit,returns,delta};
});

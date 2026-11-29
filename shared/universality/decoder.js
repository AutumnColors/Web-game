/* Shared universality mathematics: no DOM dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UniversalityDecoderMath=api;})(globalThis,()=>{
'use strict';
function poly(a,x){return a.reduceRight((s,v)=>s*x+v,0)}
function solve(A,b){let m=A.map((r,i)=>[...r,b[i]]),n=b.length;for(let k=0;k<n;k++){let j=k;for(let i=k+1;i<n;i++)if(Math.abs(m[i][k])>Math.abs(m[j][k]))j=i;[m[k],m[j]]=[m[j],m[k]];let v=m[k][k];if(Math.abs(v)<1e-14)throw Error('Singular fit');for(let c=k;c<=n;c++)m[k][c]/=v;for(let i=0;i<n;i++)if(i!==k){let q=m[i][k];for(let c=k;c<=n;c++)m[i][c]-=q*m[k][c]}}return m.map(r=>r[n])}
function decode(a,d){let n=a.length-1;if(!n||a[0]!==1)throw Error('Unsupported normalization');let t=Array.from({length:n+1},(_,i)=>(1-Math.cos(Math.PI*i/n))/2),V=t.map(x=>a.map((_,i)=>x**i));function R(b){let s=poly(b,1);if(Math.abs(s)<1e-10)throw Error('Zero scale');return solve(V,t.map(x=>poly(b,poly(b,x*s**d)**d)/s))}
let r=R(a),J=Array.from({length:n},()=>Array(n));for(let j=0;j<n;j++){let b=a.slice(),c=a.slice(),h=1e-6;b[j+1]+=h;c[j+1]-=h;let u=R(b),v=R(c);for(let i=0;i<n;i++)J[i][j]=(u[i+1]-v[i+1])/(2*h)}
let v=Array(n).fill(1/Math.sqrt(n)),lambda=0,residual=Infinity;for(let k=0;k<150;k++){let w=J.map(row=>row.reduce((s,x,i)=>s+x*v[i],0)),norm=Math.hypot(...w);if(!Number.isFinite(norm)||norm===0)throw Error('Eigenvalue iteration failed');lambda=w.reduce((s,x,i)=>s+x*v[i],0);residual=Math.hypot(...w.map((x,i)=>x-lambda*v[i]));v=w.map(x=>x/norm);if(residual<1e-9)break}
return {alpha:1/poly(a,1),delta:lambda,residual,drift:Math.max(...r.map((x,i)=>Math.abs(x-a[i]))),J}}
function generate(d){
 if(!Number.isInteger(d)||d<8||d>64||d%2)throw Error('Unsupported real critical order '+d);
 const it=(x,c,k)=>{for(let i=0;i<2**k;i++)x=x**d+c;return x};
 let p=[0,-1];
 for(let k=2;k<=8;k++){
  let last=p[k-1],step=Math.abs(last-p[k-2]),lo=last-step*.0005,fl=it(0,lo,k),root;
  for(let j=1;j<=1000;j++){let hi=last-step*(.0005+j*.001),fh=it(0,hi,k);
   if(Number.isFinite(fh)&&fl*fh<0){for(let z=0;z<55;z++){let m=(lo+hi)/2;if(m===lo||m===hi)break;let fm=it(0,m,k);if(fl*fm<=0)hi=m;else{lo=m;fl=fm}}root=(lo+hi)/2;break}lo=hi;fl=fh;
  }if(root===undefined)throw Error('Missing root, order '+d+' level '+k);p.push(root);
 }
 let delta=(p[7]-p[6])/(p[8]-p[7]),c=p[8]+(p[8]-p[7])/(delta-1);
 let k=6,s=it(0,c,k),alpha=s/it(0,c,k+1),n=5,t=Array.from({length:n+1},(_,i)=>(1-Math.cos(Math.PI*i/n))/2);
 let a=solve(t.map(x=>t.map((_,i)=>x**i)),t.map(x=>it(s*x**(1/d),c,k)/s));a[0]=1;
 let fitError=Math.max(...Array.from({length:101},(_,i)=>Math.abs(poly(a,i/100)-it(s*(i/100)**(1/d),c,k)/s)));
 if(![alpha,delta,fitError,...a].every(Number.isFinite)||delta<=1||alpha>=-1)throw Error('Invalid cascade order '+d);
 const scales=Array.from({length:8},(_,j)=>it(0,c,j)), prev=scales[5];
 const drift=Math.max(...Array.from({length:101},(_,i)=>{let x=(i/100)**(1/d);return Math.abs(it(s*x,c,6)/s-it(prev*x,c,5)/prev)}));
 return {id:'real-doubling-'+d,criticalOrder:d,returnMultiplier:2,alpha,delta,experimental:true,fitError,method:{cascadeDepth:8,returnDepth:6},function:{coefficients:a.map((value,i)=>({power:i*d,value})),sampledFitError:fitError,levelDrift:drift,samples:[0,.25,.5,.75,1].map(x=>({x,y:it(s*x,c,6)/s}))},members:[{name:'Order '+d,formula:'f(x) = x^'+d+' + c',criticalPoint:0,accumulation:c,alpha,delta,superstableParameters:p,scales,gapToRepresentative:0}]};
}
return {decode,generate};
});

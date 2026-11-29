/* Shared universality mathematics: no DOM dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UniversalitySpectrumMath=api;})(globalThis,()=>{
'use strict';
function taylorSpectrum(entry,n){
 const d=entry.criticalOrder, ref=entry.function.coefficients.slice(1).map(x=>x.value);
 const sum=a=>a.reduce((s,x)=>s+x,0), norm=a=>Math.max(...a.map(Math.abs));
 const mul=(a,b)=>{let c=Array(n+1).fill(0);for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++)c[i+j]+=a[i]*b[j];return c};
 function R(a){let s=1+sum(a);if(Math.abs(s)<1e-8)return a.map(()=>NaN);let u=[1,...a.map((x,i)=>x*s**(d*(i+1)))],p=[1,...Array(n).fill(0)],out=Array(n+1).fill(0);for(let j=1;j<=n*d;j++){p=mul(p,u);if(j%d===0)for(let k=1;k<=n;k++)out[k]+=a[j/d-1]*p[k]}return out.slice(1).map(x=>x/s)}
 function J(a){return a.map((_,i)=>a.map((_,j)=>{let b=a.slice(),c=a.slice(),h=1e-6*Math.max(1,Math.abs(a[j]));b[j]+=h;c[j]-=h;return (R(b)[i]-R(c)[i])/(2*h)}))}
 function linear(A,b){let m=A.map((r,i)=>[...r,b[i]]);for(let k=0;k<n;k++){let j=k;for(let i=k+1;i<n;i++)if(Math.abs(m[i][k])>Math.abs(m[j][k]))j=i;[m[k],m[j]]=[m[j],m[k]];let v=m[k][k];if(!Number.isFinite(v)||Math.abs(v)<1e-12)return null;for(let l=k;l<=n;l++)m[k][l]/=v;for(let i=0;i<n;i++)if(i!==k){let q=m[i][k];for(let l=k;l<=n;l++)m[i][l]-=q*m[k][l]}}return m.map(r=>r[n])}
 const residual=a=>R(a).map((x,i)=>x-a[i]);
 let lo=0,hi=1;for(let i=0;i<60;i++){let t=(lo+hi)/2;if(d*(1+t)*t**(d-1)>1)hi=t;else lo=t}
 const one=-1-(lo+hi)/2;
 const shape=(a,t)=>1+a.reduce((s,x,i)=>s+x*t**(i+1),0);
 const score=a=>Array.from({length:21},(_,i)=>(shape(a,i/20)-shape(ref,i/20))**2).reduce((a,b)=>a+b,0);
 let seeds=[Array.from({length:n},(_,i)=>ref[i]||0),[one,...Array(n-1).fill(0)]];
 if(n>1){let prev=taylorSpectrum(entry,n-1);if(prev.ok)seeds.push([...prev.coefficients,0]);}
 for(let f of [.5,.75,1.25,1.5]){let a=Array.from({length:n},(_,i)=>i===0?ref[0]:f*(ref[i]||0));seeds.push(a)}
 let initial=seeds.slice();for(let a of initial){let s=1+sum(ref),b=a.slice();b[0]+=s-1-sum(b);seeds.push(b)}
 let best=null;
 for(let a of seeds){for(let k=0;k<65;k++){let r=residual(a),e=norm(r);if(!Number.isFinite(e))break;if(e<1e-10){let s=1+sum(a);if(a[0]<-.1&&s<0&&s> -1&&(!best||score(a)<score(best)))best=a;break}let A=J(a).map((row,i)=>row.map((x,j)=>x-(i===j?1:0))),dx=linear(A,r);if(!dx)break;let accepted=false;for(let t=1;t>=1/1024;t/=2){let b=a.map((x,i)=>x-t*dx[i]);if(norm(residual(b))<e){a=b;accepted=true;break}}if(!accepted)break}}
 if(!best)return {ok:false,reason:"No acceptable negative-scale fixed point found"};
 let M=J(best),scale=Math.max(1,...M.map(r=>r.reduce((s,x)=>s+Math.abs(x),0))), A=M.map(r=>r.map(x=>x/scale)),B=A.map((r,i)=>r.map((_,j)=>i===j?1:0)), coeff=[1];
 // Faddeev–LeVerrier characteristic polynomial for scaled matrix
 for(let k=1;k<=n;k++){B=A.map(r=>r.map((_,j)=>r.reduce((s,x,i)=>s+x*B[i][j],0)));let c=-B.reduce((s,r,i)=>s+r[i],0)/k;coeff.push(c);B=B.map((r,i)=>r.map((x,j)=>x+(i===j?c:0)))}
 const cm=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],cs=(a,b)=>[a[0]-b[0],a[1]-b[1]],cd=(a,b)=>{let q=b[0]**2+b[1]**2;return [(a[0]*b[0]+a[1]*b[1])/q,(a[1]*b[0]-a[0]*b[1])/q]};
 const pe=z=>coeff.reduce((v,c)=>{let u=cm(v,z);return [u[0]+c,u[1]]},[0,0]);
 let z=Array.from({length:n},(_,i)=>[1.1*Math.cos(2*Math.PI*(i+.23)/n),1.1*Math.sin(2*Math.PI*(i+.23)/n)]);
 for(let k=0;k<500;k++){let dz=z.map((x,i)=>cd(pe(x),z.reduce((p,y,j)=>i===j?p:cm(p,cs(x,y)),[1,0])));z=z.map((x,i)=>cs(x,dz[i]));if(Math.max(...dz.map(x=>Math.hypot(...x)))<1e-13)break;}
 let eigenResidual=Math.max(...z.map(x=>Math.hypot(...pe(x))));if(!Number.isFinite(eigenResidual)||eigenResidual>1e-10)return {ok:false,reason:"Characteristic root solver failed"};
 let eigenvalues=z.map(([r,i])=>({re:r*scale,im:Math.abs(i*scale)<1e-8?0:i*scale})).sort((a,b)=>Math.hypot(b.re,b.im)-Math.hypot(a.re,a.im));
 return {ok:true,coefficients:best,alpha:1/(1+sum(best)),eigenvalues,residual:norm(residual(best)),eigenResidual,J:M,unstable:eigenvalues.filter(x=>Math.hypot(x.re,x.im)>1+1e-7).length};
}
return {taylorSpectrum};
});

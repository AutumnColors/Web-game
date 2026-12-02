/* Exact fixed-fold residual and independent critical return-map diagnostic. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LogisticResidual=api;})(globalThis,function residualMath(){
 const steps=[
 ['Connected device','The original fixed-fold device, with the same finite joining boundary.'],
 ['Fixed R vs moving r','The green family uses the endpoint law; orange follows the local law.'],
 ['Raw asymmetry','Compare identical time-phase inputs: gap = (R − r)x(1 − x).'],
 ['Exact stretch','The green height is R/r times the local successor height.'],
 ['Corrected overlap','Multiply green by r/R. The paired shapes coincide; only numerical error remains.'],
 ['Across generations','Compare all endpoint depths up to the selected period on one fixed r coordinate.'],
 ['Generation normalization','At accumulation, normalize each 2ⁿ-return map using its own signed critical displacement.'],
 ['Gamma diagnostic','Compare successive return-map differences without imposing an eigenvalue.']
 ];
 function paired(x,r,R){const orange=r*x*(1-x),green=R*x*(1-x),corrected=green*r/R;return {x,r,R,orange,green,gap:green-orange,stretch:R/r,corrected,residual:corrected-orange};}
 function audit(d){let maxGap=0,maxResidual=0,maxOrbitError=0,count=0;for(const s of d.stages)for(const q of s.rows)for(let j=0;j<s.n;j+=2){const p=paired(q.v[j],q.r,d.star);maxGap=Math.max(maxGap,Math.abs(p.gap));maxResidual=Math.max(maxResidual,Math.abs(p.residual));maxOrbitError=Math.max(maxOrbitError,Math.abs(p.orange-q.v[j+1]));count++;}return {maxGap,maxResidual,maxOrbitError,count};}
 function iterate(x,r,n){for(let i=0;i<n;i++)x=r*x*(1-x);return x}
 function returns(real,N,points=161){const r=real.limit,c=.5,x=Array.from({length:points},(_,i)=>-1+2*i/(points-1)),maps=[];for(let n=2;n<=N;n*=2){const s=iterate(c,r,n)-c;if(Math.abs(s)<1e-13)break;const y=x.map(t=>(iterate(c+s*t,r,n)-c)/s);maps.push({n,s,y});}return {r,x,maps};}
 function spectrum(m){const diffs=m.maps.slice(1).map((q,j)=>({n:q.n,y:q.y.map((v,i)=>v-m.maps[j].y[i])}));const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=a=>Math.sqrt(dot(a,a));return {diffs,ratios:diffs.slice(1).map((q,j)=>{const a=diffs[j].y,b=q.y,aa=dot(a,a),bb=dot(b,b),ab=dot(a,b),ratio=aa>1e-26?ab/aa:null;return {from:diffs[j].n,to:q.n,ratio,normRatio:aa>0?Math.sqrt(bb/aa):null,shapeError:bb>1e-26&&ratio!==null?norm(b.map((v,i)=>v-ratio*a[i]))/Math.sqrt(bb):null,rms:Math.sqrt(bb/b.length)}})};}
 return {steps,paired,audit,iterate,returns,spectrum};
});

// Shared regular-action convolution engine. Permutations use zero-based values;
// pairs are unordered, modulo simultaneous S_n conjugation. M=L_a+L_b, T=M/2.
(function(root){'use strict';
function perms(n){let out=[];function go(a,rem){if(!rem.length){out.push(a);return}rem.forEach((v,i)=>go([...a,v],rem.filter((_,j)=>j!==i)))}go([],Array.from({length:n},(_,i)=>i));return out}
const key=p=>p.join(''),mul=(a,b)=>b.map(v=>a[v]),inv=p=>{let q=[];p.forEach((v,i)=>q[v]=i);return q},par=p=>{let z=0;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)if(p[i]>p[j])z++;return z%2};
function cycleText(p){let seen=new Set(),res=[];p.forEach((_,i)=>{if(seen.has(i))return;let c=[],j=i;while(!seen.has(j)){seen.add(j);c.push(j+1);j=p[j]}if(c.length>1)res.push('('+c.join(' ')+')')});return res.join('')||'e'}
function order(p){let seen=new Set(),lcm=1;const gcd=(a,b)=>b?gcd(b,a%b):a;p.forEach((_,i)=>{if(seen.has(i))return;let j=i,n=0;while(!seen.has(j)){seen.add(j);j=p[j];n++}lcm=lcm*n/gcd(lcm,n)});return lcm}
function build(name){let n=+name.slice(1),ambient=perms(n),elements=ambient.filter(p=>name[0]==='S'||par(p)===0),N=elements.length,idx=new Map(elements.map((p,i)=>[key(p),i])),e=idx.get(key(Array.from({length:n},(_,i)=>i))),conj=ambient.map(h=>{let hi=inv(h);return elements.map(p=>idx.get(key(mul(mul(h,p),hi))))}),seen=new Set(),pairs=[];
function generated(i,j){let vis=new Set([e]),stack=[e];while(stack.length){let u=stack.pop();for(let g of [i,j]){let z=idx.get(key(mul(elements[g],elements[u])));if(!vis.has(z)){vis.add(z);stack.push(z)}}}return vis.size}
for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){if(i===e||j===e||seen.has(i+','+j))continue;let orbit=new Set();for(let c of conj){let a=c[i],b=c[j];if(a>b)[a,b]=[b,a];orbit.add(a+','+b)}for(let x of orbit)seen.add(x);let size=generated(i,j);pairs.push({i,j,size,orbit:orbit.size,orders:[order(elements[i]),order(elements[j])].sort((a,b)=>a-b)})}
pairs.sort((a,b)=>(b.size-a.size)||(a.orders[0]-b.orders[0])||(a.orders[1]-b.orders[1])||(a.i-b.i)||(a.j-b.j));
for(let p of pairs){p.a=elements[p.i];p.b=elements[p.j];p.product=order(mul(p.a,p.b));p.A=elements.map(x=>idx.get(key(mul(p.a,x))));p.B=elements.map(x=>idx.get(key(mul(p.b,x))));let relative=mul(inv(p.a),p.b),visited=new Set(),even=0,odd=0;for(let i=0;i<N;i++){if(visited.has(i))continue;let j=i,len=0;while(!visited.has(j)){visited.add(j);j=idx.get(key(mul(relative,elements[j])));len++}if(len%2)odd++;else even++}p.rank=N-even;p.det=even?0n:BigInt(par(p.A)?-1:1)*(2n**BigInt(odd));p.detText=p.det.toString();p.levels=[Array(N).fill(0)];p.levels[0][e]=1;}
return {name,N,n,e,elements,idx,pairs}}
function step(A,B,prev,exact=false){
  const next=Array(prev.length).fill(exact?0n:0);
  for(let k=0;k<prev.length;k++){const v=exact?prev[k]:prev[k]/2;next[A[k]]+=v;next[B[k]]+=v;}
  return next;
}
function distribution(model,p,t){
  if(!Number.isInteger(t)||t<0)throw new RangeError('Invalid step');
  while(p.levels.length<=t)p.levels.push(step(p.A,p.B,p.levels[p.levels.length-1]));
  return p.levels[t];
}
function invariants(model,p,max=60){
  const {N,e}=model;
  if(!p.returns){p.returns=[1n];p.support=[1];p.tv=[1-1/N];p.energy=[1-1/N];p.peak=[1];p.counts=Array(N).fill(0n);p.counts[e]=1n;}
  for(let t=p.returns.length;t<=max;t++){p.counts=step(p.A,p.B,p.counts,true);const probs=distribution(model,p,t);p.returns.push(p.counts[e]);p.support.push(p.counts.filter(x=>x!==0n).length);p.tv.push(probs.reduce((s,x)=>s+Math.abs(x-1/N),0)/2);p.energy.push(probs.reduce((s,x)=>s+(x-1/N)**2,0));p.peak.push(Math.max(...probs));}
  return p;
}
function matrix(model,p,t){
  const v=distribution(model,p,t);
  return model.elements.map(h=>model.elements.map(g=>v[model.idx.get(key(mul(g,inv(h))))]));
}

const api={build,distribution,invariants,matrix,step,cycleText,mul,inv,key,order};
if(typeof module==='object'&&module.exports)module.exports=api;else root.GroupConvolution=api;
})(typeof globalThis!=='undefined'?globalThis:this);

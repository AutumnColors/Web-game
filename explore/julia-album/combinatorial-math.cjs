// Exact rational angles and finite symbolic triods (Bruin–Kaffl–Schleicher).
const rotate=(s,k=1)=>s.slice(k)+s.slice(0,k);
function kneading(a,n){
 const d=2**n-1; let x=a,s='';
 for(let k=0;k<n;k++){let t=(2*x-a+2*d)%(2*d);s+=t===0||t===d?'*':t<d?'1':'0';x=2*x%d;}
 return s;
}
function triod(words,nu){
 let w=words.slice(), seen=new Map(), bits=[],cuts=[];
 while(true){
  const key=w.join('/');
  if(seen.has(key)){
   const start=seen.get(key),chopped=new Set(cuts.slice(start).filter(x=>x>=0));
   if(chopped.size===2)return {middle:[0,1,2].find(i=>!chopped.has(i))};
   if(chopped.size!==3)throw Error('Invalid triod: '+key);
   const pre=bits.slice(0,start).join(''),cycle=bits.slice(start).join('');
   // All branch points in the pilot are periodic; normalize their periods.
   const s=pre+cycle;let candidate;
   for(let p=1;p<=cycle.length;p++)if(cycle.length%p===0&&s.split('').every((b,i)=>i<p||b===s[i%p])){candidate=s.slice(0,p);break;}
   if(!candidate)throw Error('Nonperiodic branch point outside pilot');
   return {branch:candidate};
  }
  seen.set(key,bits.length);
  const a=w.map(s=>s[0]);
  if(a.includes('*')&&a.includes('0')&&a.includes('1'))return {middle:a.indexOf('*')};
  const z=a.filter(x=>x==='0').length,o=a.filter(x=>x==='1').length;
  const majority=z>o?'0':'1';
  const minority=z&&o?a.indexOf(majority==='0'?'1':'0'):a.indexOf('*');
  bits.push(majority);cuts.push(minority);
  w=w.map((s,i)=>i===minority?nu:rotate(s));
 }
}
function tree(nu){
 const n=nu.length,critical=Array.from({length:n},(_,i)=>rotate(nu,(i+n-1)%n)), vertices=critical.slice();
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
  const t=triod([vertices[i],vertices[j],vertices[k]],nu);
  if(t.branch)for(let p=0;p<t.branch.length;p++){let s=rotate(t.branch,p);if(!vertices.includes(s))vertices.push(s);}
 }
 const edges=[];
 for(let i=0;i<vertices.length;i++)for(let j=i+1;j<vertices.length;j++){
  if(!vertices.some((v,k)=>k!==i&&k!==j&&triod([vertices[i],vertices[j],v],nu).middle===2))edges.push([i,j]);
 }
 if(edges.length!==vertices.length-1)throw Error('Not a tree: '+nu+' '+JSON.stringify(edges));
 const degrees=vertices.map((_,i)=>edges.filter(e=>e.includes(i)).length);
 const shape=(i,parent)=>'('+edges.filter(e=>e.includes(i)).map(e=>e.find(x=>x!==i)).filter(x=>x!==parent).map(x=>shape(x,i)).sort().join('')+')';
 // Suppress degree-2 vertices for unmarked topological shape.
 const reduced=edges.map(e=>e.slice());for(let i=0;i<vertices.length;i++)if(degrees[i]===2){let a=reduced.filter(e=>e.includes(i));reduced.splice(0,reduced.length,...reduced.filter(e=>!e.includes(i)),[a[0].find(x=>x!==i),a[1].find(x=>x!==i)]);}
 const top=(i,parent)=>'('+reduced.filter(e=>e.includes(i)).map(e=>e.find(x=>x!==i)).filter(x=>x!==parent).map(x=>top(x,i)).sort().join('')+')';
 return {vertices:vertices.map((word,i)=>({id:i,itinerary:word,criticalIndex:i<n?i:null,image:vertices.indexOf(rotate(word)),valency:degrees[i]})),edges,markedShape:vertices.map((_,i)=>shape(i,-1)).sort()[0],topologicalShape:vertices.map((_,i)=>i===0&&n===1||degrees[i]!==2?top(i,-1):null).filter(Boolean).sort()[0],branchValencies:degrees.filter(d=>d>=3).sort()};
}
module.exports={kneading,tree};

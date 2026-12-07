// Exact rational angles and finite symbolic triods (Bruin–Kaffl–Schleicher).
const rotate=(s,k=1)=>s.slice(k)+s.slice(0,k);
const shift=s=>s.includes('|')?(s.indexOf('|')===1?s.slice(2):s.slice(1)):rotate(s);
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
   // Normalize periodic itineraries; otherwise retain the minimal prefix and cycle.
   const s=pre+cycle;let candidate;
   for(let p=1;p<=cycle.length;p++)if(cycle.length%p===0&&s.split('').every((b,i)=>i<p||b===s[i%p])){candidate=s.slice(0,p);break;}
   if(!candidate){let p=cycle.length;for(let i=1;i<=cycle.length;i++)if(cycle.length%i===0&&cycle===cycle.slice(0,i).repeat(cycle.length/i)){p=i;break;}let a=pre,b=cycle.slice(0,p);while(a.length&&a.at(-1)===b.at(-1)){a=a.slice(0,-1);b=b.at(-1)+b.slice(0,-1);}candidate=a?a+'|'+b:b;}
   return {branch:candidate};
  }
  seen.set(key,bits.length);
  const a=w.map(s=>s[0]);
  if(a.includes('*')&&a.includes('0')&&a.includes('1'))return {middle:a.indexOf('*')};
  const z=a.filter(x=>x==='0').length,o=a.filter(x=>x==='1').length;
  const majority=z>o?'0':'1';
  const minority=z&&o?a.indexOf(majority==='0'?'1':'0'):a.indexOf('*');
  bits.push(majority);cuts.push(minority);
  w=w.map((s,i)=>i===minority?nu:shift(s));
 }
}
function tree(nu){
 const n=nu.length,critical=Array.from({length:n},(_,i)=>rotate(nu,(i+n-1)%n)), vertices=critical.slice();
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
  const t=triod([vertices[i],vertices[j],vertices[k]],nu);
  if(t.branch){let s=t.branch;while(!vertices.includes(s)){vertices.push(s);s=shift(s);}}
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
 return {vertices:vertices.map((word,i)=>({id:i,itinerary:word,criticalIndex:i<n?i:null,image:vertices.indexOf(shift(word)),valency:degrees[i]})),edges,markedShape:vertices.map((_,i)=>shape(i,-1)).sort()[0],topologicalShape:vertices.map((_,i)=>i===0&&n===1||degrees[i]!==2?top(i,-1):null).filter(Boolean).sort()[0],branchValencies:degrees.filter(d=>d>=3).sort()};
}
module.exports={kneading,tree};

// Exact rotation portraits of the fixed-point limbs; for period-two branch
// orbits, tune the portrait by the basilica's 01/10 substitution.
function rotationWakes(q,d){
 const den=2**d-1,seen=new Set(),out=[];
 for(let a=1;a<den;a++){
  if(seen.has(a))continue;
  const orb=[];let x=a;do{orb.push(x);seen.add(x);x=2*x%den;}while(x!==a);
  if(orb.length!==d)continue;
  orb.sort((a,b)=>a-b);
  const step=orb.indexOf(2*orb[0]%den);
  if(!step||!orb.every((x,i)=>2*x%den===orb[(i+step)%d]))continue;
  const gaps=orb.map((x,i)=>(orb[(i+1)%d]-x+den)%den),i=gaps.indexOf(Math.min(...gaps));
  if(i===d-1||gaps.filter(x=>x===gaps[i]).length!==1)throw Error('Unexpected characteristic arc');
  let lo=orb[i],hi=orb[i+1],D=den;
  if(q===2){
   const tune=x=>parseInt(x.toString(2).padStart(d,'0').replace(/[01]/g,b=>b==='0'?'01':'10'),2);
   lo=tune(lo);hi=tune(hi);D=2**(2*d)-1;
  }else if(q!==1)throw Error('Unsupported branch period '+q);
  out.push({step,arms:d,wake:{numerators:[lo,hi],denominator:D}});
 }
 return out;
}
function planarEmbedding(h,rays,den){
 const V=h.vertices,neighbors=i=>h.edges.filter(e=>e.includes(i)).map(e=>e.find(x=>x!==i));
 function arm(b,target){
  for(const a of neighbors(b)){
   let stack=[a],seen=new Set([b]);while(stack.length){const x=stack.pop();if(x===target)return a;if(seen.has(x))continue;seen.add(x);stack.push(...neighbors(x).filter(y=>!seen.has(y)));}
  }
  throw Error('Point has no arm');
 }
 const nextArm=(b,a)=>arm(V[b].image,V[a].image);
 const done=new Set(),branchCycles=[];
 for(const v of V.filter(v=>v.valency>=3&&!v.itinerary.includes('|'))){
  if(done.has(v.id))continue;
  let cycle=[],b=v.id;do{cycle.push(b);done.add(b);b=V[b].image;}while(b!==v.id&&cycle.length<=V.length);
  if(b!==v.id||cycle.some(i=>V[i].valency!==v.valency))throw Error('Invalid branch cycle');
  const q=cycle.length,d=v.valency;
  const matching=rotationWakes(q,d).filter(w=>rays.every(a=>a*w.wake.denominator>=w.wake.numerators[0]*den&&a*w.wake.denominator<=w.wake.numerators[1]*den));
  if(matching.length!==1)throw Error('Branch wake ambiguous '+rays+' '+q+'/'+d);
  const {step,wake}=matching[0];
  // Characteristic point separates critical value from other branch points.
  b=cycle.find(i=>cycle.every(j=>i===j||arm(i,1)!==arm(i,j)));
  if(b===undefined)throw Error('Missing characteristic branch point');
  const first=b,arms=neighbors(b).sort((a,b)=>a-b),order=Array(d);
  let a=arms[0];for(let i=0;i<d;i++){
   const k=i*step%d;if(order[k]!==undefined)throw Error('Nontransitive arms');order[k]=a;
   let x=b;for(let j=0;j<q;j++){a=nextArm(x,a);x=V[x].image;}
  }
  if(a!==arms[0]||new Set(order).size!==d)throw Error('Bad return permutation');
  const vertices=[];
  let o=order;do{
   vertices.push({vertex:b,cyclicOrder:o});
   o=o.map(a=>nextArm(b,a));b=V[b].image;
  }while(b!==first);
  if(!o.every((a,i)=>a===order[(i+step)%d]))throw Error('Cyclic action mismatch');
  branchCycles.push({period:q,arms:d,rotation:step+'/'+d,wake,vertices});
 }
 for(const v of V.filter(v=>v.valency>=3&&v.itinerary.includes('|')).sort((a,b)=>a.itinerary.indexOf('|')-b.itinerary.indexOf('|'))){
  const cycle=branchCycles.find(c=>c.vertices.some(w=>w.vertex===v.image));
  if(!cycle)throw Error('Missing image branch order');
  const target=cycle.vertices.find(w=>w.vertex===v.image).cyclicOrder;
  const order=target.map(a=>neighbors(v.id).find(b=>nextArm(v.id,b)===a));
  if(order.includes(undefined)||new Set(order).size!==v.valency)throw Error('Nonbijective preperiodic arms');
  cycle.vertices.push({vertex:v.id,cyclicOrder:order,preperiod:v.itinerary.indexOf('|')});
 }
 return branchCycles;
}
module.exports={kneading,tree,rotationWakes,planarEmbedding};

import {characterProbes,charValue,dot} from '../planet-probe-lab/characters.mjs';
const tables=Object.fromEntries(characterProbes.map(g=>[g.table.id==='alt5'?'A5':g.table.id,g.table]));
function cyclic(n){const labels={},chars=Array.from({length:n},(_,j)=>Array.from({length:n},(_,k)=>{const a=(j*k)%n;if(a===0)return 1;const key='w'+a;labels[key]=[Math.cos(2*Math.PI*a/n),Math.sin(2*Math.PI*a/n)];return key}));return {id:'C'+n,order:n,classes:Array.from({length:n},(_,k)=>({name:k?'g^'+k:'1',cent:n})),chars,labels}}
for(const n of [2,3,5])tables['C'+n]=cyclic(n);
const findClass=(g,name)=>{const i=tables[g].classes.findIndex(c=>c.name===name);if(i<0)throw Error('Class missing '+g+' '+name);return i};
function entry(H,G,label,normal,classes,source){return {H,G,label,normal,fusion:classes.map(c=>typeof c==='number'?c:findClass(G,c)),source}}
const natural='Explicit standard permutation subgroup; class map from cycle type.';
const atlas='ATLAS: A5 embeds via PSL(2,11) in M11; the target has one class for each source element order.';
const gap='GAP CTblLib tutorial §2.2-5: two documented M11-type maximal subgroup class fusions.';
export const embeddings=[
entry('C2','S3','Transposition',false,['1A','2A'],natural),
entry('C3','S3','Three-cycle',true,['1A','3A','3A'],natural),
entry('C2','A4','Double transposition',false,['1A','2A'],natural),
entry('C3','A4','Three-cycle',false,['1A','3A','3B'],natural),
entry('C2','S4','Transposition',false,['1A','2A'],natural),
entry('C2','S4','Double transposition',false,['1A','2B'],natural),
entry('S3','S4','Point stabilizer',false,['1A','2A','3A'],natural),
entry('A4','S4','Even permutations',true,['1A','2B','3A','3A'],natural),
entry('C2','A5','Double transposition',false,['1A','2A'],natural),
entry('C3','A5','Three-cycle',false,['1A','3A','3A'],natural),
entry('C5','A5','Five-cycle, generator 5A',false,['1A','5A','5B','5B','5A'],natural),
entry('A4','A5','Point stabilizer',false,['1A','2A','3A','3A'],natural),
entry('C2','M11','Order-two subgroup',false,['1A','2A'],'Cauchy theorem; unique order-two class.'),
entry('C3','M11','Order-three subgroup',false,['1A','3A','3A'],'Cauchy theorem; unique order-three class.'),
entry('C5','M11','Order-five subgroup',false,['1A','5A','5A','5A','5A'],'Cauchy theorem; unique order-five class.'),
entry('A5','M11','A5 via PSL(2,11)',false,['1A','2A','3A','5A','5A'],atlas),
entry('M11','M12','GAP first maximal subgroup class',false,[1,3,4,7,8,10,12,12,15,14].map(x=>x-1),gap),
entry('M11','M12','GAP second maximal subgroup class',false,[1,3,4,6,8,10,11,11,14,15].map(x=>x-1),gap)
].map((e,i)=>({...e,id:String(i)}));
function repLabels(t){const dims=t.chars.map(r=>r[0]);return dims.map((d,i)=>dims.filter(x=>x===d).length===1?String(d):d+'·'+(1+dims.slice(0,i).filter(x=>x===d).length))}
const gcd=(a,b)=>b?gcd(b,a%b):a<0n?-a:a;
function primitive(r){let d=r.reduce((s,x)=>gcd(s,x),0n)||1n;if(r.find(x=>x!==0n)<0n)d=-d;return r.map(x=>x/d)}
export function nullspace(matrix){const n=matrix.length;let a=matrix[0].map((_,j)=>primitive(matrix.map(r=>BigInt(r[j])))),piv=[],k=0;for(let j=0;j<n&&k<a.length;j++){let i=a.findIndex((r,i)=>i>=k&&r[j]!==0n);if(i<0)continue;[a[k],a[i]]=[a[i],a[k]];for(i=k+1;i<a.length;i++)if(a[i][j]!==0n){const u=a[k][j],v=a[i][j];a[i]=primitive(a[i].map((x,l)=>u*x-v*a[k][l]))}piv.push(j);k++}const basis=[];for(let f=0;f<n;f++){if(piv.includes(f))continue;let v=Array(n).fill(0n);v[f]=1n;for(let i=k-1;i>=0;i--){const j=piv[i],s=a[i].reduce((s,x,l)=>s+x*v[l],0n),d=a[i][j];v=v.map(x=>x*d);v[j]=-s;v=primitive(v)}basis.push(v.map(Number))}return {rank:k,kernel:basis}}
const inner=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export function induce(id){const e=embeddings.find(x=>x.id===String(id));if(!e)throw Error('Unknown embedding');const H=tables[e.H],G=tables[e.G],index=Number(G.order)/Number(H.order);if(!Number.isInteger(index))throw Error('Invalid index');const sent=H.chars.map(r=>r.map(v=>charValue(H,v))),target=G.chars.map(r=>r.map(v=>charValue(G,v)));const transmitter=G.classes.map((g,j)=>H.classes.map((h,i)=>e.fusion[i]===j?Number(g.cent)/Number(h.cent):0));if(transmitter.some(r=>r.some(x=>!Number.isInteger(x))))throw Error('Invalid centralizer ratio');const received=sent.map(r=>transmitter.map(row=>row.reduce((s,x,i)=>[s[0]+x*r[i][0],s[1]+x*r[i][1]],[0,0])));
const matrix=received.map((r,i)=>target.map(t=>{const [re,im]=dot(G,r,t),[a,b]=dot(H,sent[i],e.fusion.map(k=>t[k]));const m=Math.round(re)||0;if(Math.abs(re-m)>1e-5||Math.abs(im)>1e-5||Math.abs(re-a)>1e-5||Math.abs(im-b)>1e-5||m<0)throw Error('Invalid multiplicity or reciprocity');return m}));
for(let i=0;i<matrix.length;i++){if(inner(matrix[i],G.chars.map(r=>r[0]))!==index*H.chars[i][0])throw Error('Dimension check failed');for(let j=0;j<G.classes.length;j++){const reconstructed=target.reduce((s,t,k)=>[s[0]+matrix[i][k]*t[j][0],s[1]+matrix[i][k]*t[j][1]],[0,0]);if(Math.hypot(reconstructed[0]-received[i][j][0],reconstructed[1]-received[i][j][1])>1e-4)throw Error('Reconstruction failed')}}
const {rank,kernel}=nullspace(matrix),collisions=[],orthogonal=[],cosine=matrix.map(a=>matrix.map(b=>inner(a,b)/Math.sqrt(inner(a,a)*inner(b,b))));for(let i=0;i<matrix.length;i++)for(let j=i+1;j<matrix.length;j++){if(matrix[i].every((v,k)=>v===matrix[j][k]))collisions.push([i,j]);if(inner(matrix[i],matrix[j])===0)orthogonal.push([i,j])}
return {embedding:e,index,sourceOrder:Number(H.order),targetOrder:Number(G.order),sourceLabels:repLabels(H),targetLabels:repLabels(G),sourceClasses:H.classes.map(c=>c.name),targetClasses:G.classes.map(c=>c.name),sent,received,matrix,transmitter,rank,kernel,collisions,orthogonal,cosine}}

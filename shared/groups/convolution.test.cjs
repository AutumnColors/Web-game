const test=require('node:test'),assert=require('node:assert/strict'),C=require('./convolution.js');
for(const group of ['S3','S4','A4','A5'])test(group+' class census and exact convolution',()=>{
 const m=C.build(group),N=m.N,full=m.pairs.filter(p=>p.size===N);
 assert.equal(N,{S3:6,S4:24,A4:12,A5:60}[group]);
 assert.equal(m.pairs.reduce((s,p)=>s+p.orbit,0),(N-1)*(N-2)/2);
 assert.ok(full.length);
 for(const p of m.pairs){
  assert.ok(p.rank>=0&&p.rank<=N);
  const x=C.distribution(m,p,0);assert.equal(x[m.e],1);
  let words=[m.elements[m.e]];
  C.invariants(m,p,5);
  for(let t=0;t<=5;t++){
   const counts=Array(N).fill(0);for(const g of words)counts[m.idx.get(C.key(g))]++;
   const v=C.distribution(m,p,t);assert.deepEqual(v,counts.map(x=>x/2**t));
   assert.equal(p.returns[t],BigInt(counts[m.e]));assert.equal(p.support[t],counts.filter(Boolean).length);
   words=words.flatMap(g=>[C.mul(p.a,g),C.mul(p.b,g)]);
  }
  const cols=C.matrix(m,p,3);for(const col of cols)assert.equal(col.reduce((s,x)=>s+x,0),1);
  assert.equal(cols.reduce((s,col,i)=>s+col[i],0),N*C.distribution(m,p,3)[m.e]);
 }
});
test('S3 exact determinants and ranks match elementary elimination',()=>{
 const m=C.build('S3');for(const p of m.pairs){const a=C.matrix(m,p,1).map(col=>col.map(x=>2*x));let rank=0,det=1;for(let k=0;k<m.N;k++){let pivot=a.findIndex((row,i)=>i>=rank&&Math.abs(row[k])>1e-9);if(pivot<0){det=0;continue}if(pivot!==rank){[a[pivot],a[rank]]=[a[rank],a[pivot]];det=-det}let q=a[rank][k];det*=q;for(let i=rank+1;i<m.N;i++){let f=a[i][k]/q;for(let j=k;j<m.N;j++)a[i][j]-=f*a[rank][j]}rank++}assert.equal(rank,p.rank);assert.equal(BigInt(Math.round(det)),p.det);}
});

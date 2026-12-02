const test=require('node:test'),assert=require('node:assert/strict'),D=require('./directions.js'),R=require('./reconstruction.js');
for(const N of R.periods)test('independent right cascade · '+N+' bands',()=>{
 const a=D.anchor(N),r=a.mid,b=D.bands(r,N),v=D.audit(b,r),s=D.sample(r,N,128);
 assert.equal(D.count(r),N);assert.equal(b.length,N);assert.ok(v.valid);assert.ok(v.residual<1e-10);assert.ok(v.totalWidth>0&&v.totalWidth<1);assert.ok(s.lambda>0,'midpoint sample is not chaotic: '+s.lambda);
 for(let i=0;i<N;i++){assert.equal(b[i].phase,i);const y=D.image(b[i],r),q=b[(i+1)%N];assert.ok(Math.abs(y.lo-q.lo)<1e-10&&Math.abs(y.hi-q.hi)<1e-10);}
 for(const x of s.values)assert.ok(b.some(q=>x>=q.lo-1e-12&&x<=q.hi+1e-12),'sample outside intervals');
 const c=D.compare(R,N,'distance');assert.ok(Math.abs(c.gapLeft-c.gapRight)<1e-13);assert.ok(c.audit.valid);
});
test('band widths shrink and right landmark gaps converge to delta',()=>{
 const widths=R.periods.map(N=>{const r=D.anchor(N).mid;return D.audit(D.bands(r,N),r).totalWidth});
 for(let i=1;i<widths.length;i++)assert.ok(widths[i]<widths[i-1]);
 const m=D.M,k=m.length-1,ratio=(m[k-2]-m[k-1])/(m[k-1]-m[k]);assert.ok(Math.abs(ratio-D.delta)<.001);
});
test('shared signed parameter coordinate and independently iterated critical slice',()=>{
 const min=1e-6,max=.1,gap=1e-4;
 assert.ok(Math.abs(D.distanceCoordinate(D.limit-gap,min,max)+D.distanceCoordinate(D.limit+gap,min,max))<1e-10);
 const q=D.criticalSlice(2048);assert.equal(q.length,2048);assert.equal(q[0],.5);for(let j=1;j<q.length;j++)assert.equal(q[j],D.f(q[j-1],D.limit));
});

test('joined layout reanchors endpoints with the same logarithmic slope',()=>{
 for(const N of R.periods)for(const mode of ['generation','distance']){
  const c=D.compare(R,N,mode),X=r=>D.joinedCoordinate(r,c.gapLeft,c.gapRight);
  assert.ok(Math.abs(X(c.left.star))<1e-12);
  assert.ok(Math.abs(X(c.r))<1e-12);
  assert.ok(Math.abs(X(D.limit-D.delta*c.gapLeft)+X(D.limit+D.delta*c.gapRight))<1e-9);
  if(mode==='distance')assert.ok(Math.abs(X(D.limit-2*c.gapLeft)+X(D.limit+2*c.gapLeft))<1e-9);
  assert.ok(Number.isNaN(X(D.limit)));
 }
});

const Flow=require('./directions-flow.js');
test('particle routes preserve binary ancestry and audited purple band membership',()=>{
 for(const mode of ['generation','distance'])for(const N of [4,16,128]){
  const c=D.compare(R,N,mode),columns=[];
  for(let i=1;i<=18;i++){const r=D.limit+c.gapRight*Math.pow((D.M[0]-D.limit)/c.gapRight,i/18),n=D.count(r);if(!n)continue;const bs=D.bands(r,n);if(D.audit(bs,r).valid)columns.push({r,n,bs,values:D.sample(r,n,8).values})}
  const m=Flow.build(c,columns,D);
  assert.equal(m.N,N);assert.equal(m.bandCount,c.N);assert.ok(m.right.length>1);
  assert.ok(m.stages.every(s=>s.weights.every(w=>Number.isFinite(w)&&w>0)));
  let seed=12345;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  for(let j=0;j<32;j++){
   const p=Flow.launch(m,rng,j%2?'equal':'geometry');
   assert.equal(p.bandPhase,p.greenPhase%c.N);
   for(let i=1;i<p.choices.length;i++){const a=p.choices[i-1].phase,b=p.choices[i].phase;assert.equal(b%(2**i),a)}
   const purple=p.points.filter(q=>q.purple);assert.equal(purple.length,m.right.length);
   purple.forEach((q,i)=>{const b=m.right[i].bs[q.phase];assert.equal(q.phase,p.greenPhase%q.n);assert.ok(q.x>=b.lo-1e-12&&q.x<=b.hi+1e-12)});
   assert.equal(p.exit,purple.at(-1).x);
   assert.ok(Number.isFinite(Flow.at(p.points,.5).x));
  }
 }
});

test('full camera bounds include all orbit samples, green paths and band edges',()=>{
 for(const N of R.periods)for(const mode of ['generation','distance']){
  const c=D.compare(R,N,mode),r=D.M[0]-1e-12,n=D.count(r),bs=D.bands(r,n),values=D.sample(r,n,8).values;
  const e=Flow.extent(c,[{bs,values}]);
  assert.ok(e.lo<e.dataLo&&e.hi>e.dataHi);
  for(const b of bs)assert.ok(b.lo>e.lo&&b.hi<e.hi);
  for(const x of values)assert.ok(x>e.lo&&x<e.hi);
  for(const s of c.left.stages)for(const q of s.rows)for(const x of q.v)assert.ok(x>e.lo&&x<e.hi);
 }
});

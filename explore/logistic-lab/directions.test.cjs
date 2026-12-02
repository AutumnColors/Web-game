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

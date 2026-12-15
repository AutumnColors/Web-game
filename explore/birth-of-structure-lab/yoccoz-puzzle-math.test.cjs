const {test}=require('node:test'),assert=require('node:assert/strict'),Y=require('./yoccoz-puzzle-math.js');
const D=Y.D,frac=(p,q)=>p*D/q,dist=(a,b)=>Math.hypot(a.re-b.re,a.im-b.im);
const end=th=>Y.traceRay(th).points.at(-1);

/* ---------- Spec section 7, phase 1 ---------- */
test('alpha and its multiplier',()=>{
 const a=Y.alpha();
 assert.ok(Math.abs(a.re+0.30024259)<5e-9&&Math.abs(a.im-0.62481053)<5e-9);
 assert.ok(Math.abs(2*Math.hypot(a.re,a.im)-1.38641)<5e-6);
 // fixed point check: alpha^2 + i = alpha
 assert.ok(Math.hypot(a.re*a.re-a.im*a.im-a.re,2*a.re*a.im+1-a.im)<1e-14);
});

test('rays 1/7, 2/7, 4/7 land at alpha and the gap shrinks with more doublings',()=>{
 const a=Y.alpha();
 for(const th of [1/7,2/7,4/7]){
  const shallow=Y.traceRay(th,{gMin:Y.LOG_R*2**-14}),deep=Y.traceRay(th);
  assert.ok(shallow.complete&&deep.complete);
  const g14=dist(shallow.points.at(-1),a),g34=dist(deep.points.at(-1),a);
  assert.ok(g14<0.05,'14 doublings: '+g14);
  assert.ok(g34<g14/10,'34 doublings: '+g34);
 }
});

test('other landings: -alpha, 0, i, -1+i, -i',()=>{
 const a=Y.alpha(),na={re:-a.re,im:-a.im};
 for(const th of [1/14,9/14,11/14])assert.ok(dist(end(th),na)<1e-3,String(th));
 for(const th of [1/12,7/12])assert.ok(dist(end(th),{re:0,im:0})<1e-4,String(th));
 assert.ok(dist(end(1/6),{re:0,im:1})<1e-6);
 assert.ok(dist(end(1/3),{re:-1,im:1})<1e-6);
 assert.ok(dist(end(2/3),{re:0,im:-1})<1e-6);
});

test('depth n has exactly 2^n classes of three angles',()=>{
 for(let n=0;n<=Y.MAX_DEPTH;n++){
  const cl=Y.classes(n);assert.equal(cl.length,2**n);
  const all=new Set();for(const K of cl){assert.equal(K.length,3);K.forEach(k=>all.add(k));}
  assert.equal(all.size,3*2**n,'distinct rays at depth '+n);
  assert.equal(Y.pieces(n).pieces.length,2**(n+1)+1,'pieces at depth '+n);
 }
});

test('depth-1 class at -alpha is {1/14, 9/14, 11/14}',()=>{
 const keys=Y.classes(1).map(Y.keyOf);
 assert.deepEqual(keys.sort(),[[frac(1,7),frac(2,7),frac(4,7)].join(','),[frac(1,14),frac(9,14),frac(11,14)].join(',')].sort());
});

test('critical nest matches the spec table exactly, depths 0-12',()=>{
 const expected=[
  [['1/7'],null],[['1/14','1/7'],true],[['1/14','1/7'],true],[['1/14','1/7'],true],
  [['9/112','11/112'],false],[['9/112','11/112'],true],[['37/448','39/448'],false],[['37/448','39/448'],true],
  [['149/1792','151/1792'],false],[['149/1792','151/1792'],true],[['597/7168','599/7168'],false],[['597/7168','599/7168'],true],
  [['2389/28672','2391/28672'],false]];
 const N=Y.nest(12);
 for(const [d,[names,deg]] of expected.entries()){
  assert.deepEqual(N[d].boundary.map(K=>Y.label(K[0])),names,'depth '+d);
  if(deg===null)assert.equal(N[d].annulus,null);else assert.equal(N[d].annulus.degenerate,deg,'annulus at depth '+d);
 }
});

test('critical itinerary at depth 0 is S3, S1, S2, S3, S2, S3',()=>{
 const it=[];let a=Y.CRITICAL_ADDRESS;
 for(let t=0;t<6;t++){it.push(Y.depth0Name(a));a=Y.doubleAddr(a);}
 assert.deepEqual(it,['S3','S1','S2','S3','S2','S3']);
});

test('angle sets with several intervals and wrap-around',()=>{
 const N=Y.nest(4),arc=a=>a.map(([x,y])=>Y.label(x)+'..'+Y.label(y));
 assert.deepEqual(arc(N[0].arcs),['4/7..1/7']);
 assert.deepEqual(arc(N[1].arcs),['1/14..1/7','4/7..9/14']);
 assert.deepEqual(arc(N[4].arcs),['9/112..11/112','65/112..67/112']);
});

/* ---------- structural tests ---------- */
test('every child piece lies in exactly one parent',()=>{
 for(let n=1;n<=10;n++){
  const P=Y.pieces(n);
  for(const piece of P.pieces){
   const parents=new Set();
   for(const g of piece.gaps){const mid=(P.angles[g]+Y.arcLength(P.angles[g],P.angles[(g+1)%P.angles.length])/2)/D%1;parents.add(Y.pieceOf(n-1,mid).piece.id);}
   assert.equal(parents.size,1,'depth '+n+' piece '+piece.id);
  }
 }
});

test('every child maps onto its image piece: doubling covers it twice (critical) or once',()=>{
 for(let n=1;n<=10;n++){
  const P=Y.pieces(n);
  for(const piece of P.pieces){
   const imgs=Y.imageArcs(piece.arcs);
   const mid=([a,b])=>((a+Y.arcLength(a,b)/2)/D)%1;
   const targets=new Set(imgs.map(a=>Y.pieceOf(n-1,mid(a)).piece.id));
   assert.equal(targets.size,1,'one image piece');
   const target=Y.pieces(n-1).pieces[[...targets][0]];
   const len=as=>as.reduce((s,[a,b])=>s+Y.arcLength(a,b),0);
   const ratio=2*len(piece.arcs)/len(target.arcs);
   const critical=Y.pieceOf(n,Y.CRITICAL_ADDRESS).piece.id===piece.id;
   assert.equal(ratio,critical?2:1,'degree at depth '+n);
  }
 }
});

test('pieces cover the circle with no overlapping interiors',()=>{
 for(let n=0;n<=12;n++){
  const P=Y.pieces(n);let total=0;const used=new Set();
  for(const piece of P.pieces)for(const g of piece.gaps){assert.ok(!used.has(g));used.add(g);total+=Y.arcLength(P.angles[g],P.angles[(g+1)%P.angles.length]);}
  assert.equal(used.size,P.angles.length);assert.equal(total,D);
 }
});

test('points on graph rays are reported as on the graph',()=>{
 const r=Y.pieceOf(0,{p:1,q:7});assert.equal(r.onGraph,true);assert.equal(Y.keyOf(r.class),[frac(1,7),frac(2,7),frac(4,7)].join(','));
 assert.equal(Y.pieceOf(3,{p:9,q:14}).onGraph,true);
 assert.equal(Y.pieceOf(3,{p:1,q:12}).onGraph,undefined);
});

test('degeneracy is decided by shared landing classes (complete incidence)',()=>{
 const N=Y.nest(5);
 assert.deepEqual(N[1].annulus.shared,[frac(1,7),frac(2,7),frac(4,7)]);
 assert.equal(N[4].annulus.shared,undefined);
});

/* ---------- numerical angle classifier ---------- */
const S=Y.buildSideTest(),cl=Y.makeClassifier(S);
const minGap12=1/(7*2**12);
test('per-point angle and potential recover traced rays to 1e-9 turns',()=>{
 for(const th of [1/7,2/7,4/7,1/14,9/112,0.3,0.77,2389/28672,16725/28672]){
  for(const p of Y.traceRay(th).points){
   if(p.g<1e-9||p.g>2)continue;
   const c=cl(p.re,p.im);assert.ok(c.escaped);
   let d=Math.abs(c.theta-th);d=Math.min(d,1-d);
   assert.ok(d<Math.max(1e-9,c.uncertainty),'theta '+th+' at G '+p.g+': error '+d+', uncertainty '+c.uncertainty);
   assert.ok(Math.abs(c.G/p.g-1)<1e-6,'potential');
  }
 }
});

test('both sides of deep puzzle rays: confident pieces are the two adjacent pieces, never a wrong one',()=>{
 let confident=0,total=0;
 const deep=[...Y.nest(12)[12].boundary.flat(),...Y.nest(8)[8].boundary.flat(),Y.classes(12)[1234][0],Y.classes(10)[77][2]];
 for(const k of deep){
  const th=k/D,depth=12,left=Y.pieceOf(depth,(th-1e-9+1)%1).piece.id,right=Y.pieceOf(depth,(th+1e-9)%1).piece.id;
  assert.notEqual(left,right);
  const pts=Y.traceRay(th).points.filter(p=>p.g<1e-3&&p.g>1e-7);
  for(let i=1;i<pts.length;i+=3){
   const a=pts[i-1],b=pts[i],tx=b.re-a.re,ty=b.im-a.im,h=Math.hypot(tx,ty),e=1e-3*h,nx=-ty/h*e,ny=tx/h*e;
   const found=[];
   for(const z of [[b.re+nx,b.im+ny],[b.re-nx,b.im-ny]]){
    const c=cl(...z);total++;if(!c.escaped)continue;
    const piece=Y.confidentPiece(depth,c.theta,c.uncertainty);
    if(piece){confident++;assert.ok(piece.id===left||piece.id===right,'wrong piece at ray '+Y.label(k));found.push(piece.id);}
   }
   if(found.length===2)assert.notEqual(found[0],found[1],'both sides in one piece at ray '+Y.label(k));
  }
 }
 assert.ok(confident>0.9*total,'confident '+confident+' of '+total);
});

test('confident assignments agree with an independent finer side test',()=>{
 const S2=Y.buildSideTest({res:3072,traceSteps:64}),cl2=Y.makeClassifier(S2);
 let seed=12345;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 let checked=0,u1=0;
 for(let i=0;i<20000;i++){
  const x=-1.6+3.2*rnd(),y=-1.6+3.2*rnd(),a=cl(x,y),b=cl2(x,y);
  if(!a.escaped||!b.escaped)continue;
  let d=Math.abs(a.theta-b.theta);d=Math.min(d,1-d);
  assert.ok(d<=a.uncertainty+b.uncertainty+1e-12,'angles differ beyond their uncertainty at '+x+','+y);
  if(a.uncertainty>1e-9){u1++;continue;}
  for(const n of [4,8,12]){const p=Y.confidentPiece(n,a.theta,a.uncertainty);if(p){const q=Y.pieceOf(n,b.theta);assert.equal(q.piece?.id,p.id);checked++;}}
 }
 assert.ok(checked>40000,'checked '+checked);
 assert.ok(u1<0.01*20000,'uncertain points '+u1);
});

test('confidentPiece rejects an interval that meets a graph angle',()=>{
 const th=Y.BASE[0]/D;
 assert.equal(Y.confidentPiece(0,th+1e-7,1e-6),null);
 assert.ok(Y.confidentPiece(0,th+1e-5,1e-6));
 assert.ok(minGap12>3.4e-5&&minGap12<3.5e-5);
});

test('critical orbit: 0 -> i -> -1+i -> -i -> -1+i',()=>{
 const f=z=>({re:z.re*z.re-z.im*z.im,im:2*z.re*z.im+1});
 const seq=[{re:0,im:0}];for(let k=0;k<5;k++)seq.push(f(seq.at(-1)));
 assert.deepEqual(seq.map(z=>[z.re,z.im]),[[0,0],[0,1],[-1,1],[0,-1],[-1,1],[0,-1]]);
});

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {kneading,tree}=require('./combinatorial-math.cjs'),{records}=require('./combinatorial.json');
test('all eleven coordinates, exact periods and ray pairs',()=>{
 assert.deepEqual([1,2,3,4].map(p=>records.filter(r=>r.period===p).length),[1,1,3,6]);
 for(const r of records){
  let x=0,y=0;for(let i=0;i<r.period;i++){let t=x*x-y*y+r.c.re;y=2*x*y+r.c.im;x=t;if(i+1<r.period)assert.ok(Math.hypot(x,y)>1e-6);}
  assert.ok(Math.hypot(x,y)<1e-12);
  for(const a of r.characteristicRays.numerators)assert.equal(kneading(a,r.period),r.kneading);
  assert.deepEqual(tree(r.kneading),r.tree);
  const img=fs.readFileSync(path.join(__dirname,r.image));assert.equal(img.subarray(1,4).toString(),'PNG');assert.equal(img.readUInt32BE(16),480);
  for(const v of r.tree.vertices)assert.ok(v.image>=0&&v.image<r.tree.vertices.length);
  assert.equal(r.tree.edges.length,r.tree.vertices.length-1);
 }
 for(let i=0;i<records.length;i++)for(let j=i+1;j<records.length;j++)assert.ok(Math.hypot(records[i].c.re-records[j].c.re,records[i].c.im-records[j].c.im)>1e-7);
});
test('reflection and abstract dynamics preserve expected distinctions',()=>{
 assert.equal(new Set(records.map(r=>r.reflectionId)).size,8);
 assert.equal(new Set(records.map(r=>r.abstractFamily)).size,8);
 for(const r of records){const mirror=records.find(q=>Math.abs(q.c.re-r.c.re)<1e-12&&Math.abs(q.c.im+r.c.im)<1e-12);assert.ok(mirror);assert.equal(r.reflectionId,mirror.reflectionId);assert.equal(r.abstractFamily,mirror.abstractFamily);}
 assert.deepEqual(records.find(r=>r.title==='Rabbit').tree.branchValencies,[3]);
 assert.deepEqual(records.find(r=>r.title==='Airplane').tree.branchValencies,[]);
 assert.deepEqual(records.find(r=>r.id==='p4-1-2').tree.branchValencies,[4]);
 assert.notEqual(records.find(r=>r.id==='p4-6-9').abstractFamily,records.find(r=>r.id==='p4-7-8').abstractFamily);
 assert.equal(records.find(r=>r.id==='p4-6-9').tree.topologicalShape,records.find(r=>r.id==='p4-7-8').tree.topologicalShape);
 assert.equal(new Set(records.map(r=>r.tree.topologicalShape)).size,4);
});

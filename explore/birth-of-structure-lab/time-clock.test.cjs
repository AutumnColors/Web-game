const test=require('node:test');
const assert=require('node:assert/strict');
const {schedule,create}=require('./time-clock.js');
test('linear and logarithmic endpoints, including exact power endpoints',()=>{
  assert.deepEqual(schedule(0),[0]);
  assert.deepEqual(schedule(3),[0,1,2,3]);
  assert.equal(schedule(256).length,257);
  assert.deepEqual(schedule(64,'logarithmic'),[0,1,2,4,8,16,32,64]);
  assert.deepEqual(schedule(81,'logarithmic'),[0,1,2,4,8,16,32,64,81]);
  assert.deepEqual(schedule(257),[0,1,2,4,8,16,32,64,128,256,257]);
});
test('independent native time, no schedule rounding, bounded entry',()=>{
  const a=create(40000),b=create(81);
  assert.equal(a.snapshot().rendered,40000);
  a.request(0);a.step(-1);assert.equal(a.snapshot().requested,0);
  a.request(17);a.step(1);assert.equal(a.snapshot().requested,18);
  a.request(50000);assert.equal(a.snapshot().requested,40000);
  assert.equal(b.snapshot().requested,81);
  assert.throws(()=>a.request(1.5),RangeError);
  assert.throws(()=>a.request(-1),RangeError);
});
test('last request wins; old frames cannot settle or overwrite current time',()=>{
  const c=create(100);
  const a=c.request(10),b=c.request(20),d=c.request(5);
  assert.equal(c.snapshot().rendered,100);
  assert.equal(c.settle(b.revision),false);
  assert.equal(c.settle(a.revision),false);
  assert.equal(c.settle(d.revision),true);
  assert.equal(c.snapshot().rendered,5);
  assert.equal(c.snapshot().pending,false);
  const pending=c.request(0);c.close();
  assert.equal(c.settle(pending.revision),false);
  assert.throws(()=>c.request(1));
});

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),a=require('./scale-invariance.js');
test('exact discrete scale symmetry of the first wave',()=>{
 for(const s of [0,.25,1,3,6.7])for(let n=1;n<=6;n++)assert.ok(Math.abs(a.value('invariant',s)-a.value('invariant',s+n*a.TAU))<1e-13);
 assert.equal(a.cycles('invariant',0,a.TAU),1);
 assert.ok(Math.abs(a.scaleFactor(a.TAU)-535.4916555)<1e-6);
});
test('quadratic phase gains cycles at every fixed scale step',()=>{
 for(let n=0;n<6;n++){const d=n*a.TAU,next=d+a.TAU;assert.ok(Math.abs(a.cycles('changing',next,a.TAU)-a.cycles('changing',d,a.TAU)-2*a.TAU)<1e-12);}
});
test('detail window keeps exactly three oscillations visible',()=>{
 for(const d of [0,1,10,30,6*a.TAU])assert.ok(Math.abs(a.cycles('changing',d,a.detailSpan(d))-3)<1e-12);
});
test('dilation mismatch vanishes for the wave and is nonzero for the chirp',()=>{
 for(const s of [0,.1,1,10,37])assert.equal(a.mismatch('invariant',s),0);
 assert.ok(Math.abs(a.mismatch('changing',1))>.1);
 for(const s of [0,.1,1,10,37])assert.equal(a.mismatch('changing',s),a.value('changing',s+a.TAU)-a.value('changing',s));
 assert.deepEqual(a.rgb(0),[21,38,50]);assert.deepEqual(a.rgb(NaN),[7,15,23]);
});

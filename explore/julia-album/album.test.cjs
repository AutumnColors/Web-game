const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('./store.js');
const data = require('./records.json');
test('album has eighteen degree/cycle cells and four distinct seeded cells',()=>{
  assert.equal(A.degrees.length*A.periods.length,18);
  assert.equal(data.schemaVersion,1);
  assert.equal(data.records.length,4);
  assert.equal(new Set(data.records.map(r=>r.degree+':'+r.period)).size,4);
  for(const r of data.records) {
    assert.ok(A.validRecord(r));
    const png=fs.readFileSync(path.join(__dirname,r.image));
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16),480);
    const url=new URL(A.labLink(r),'https://example.com/explore/julia-album/');
    const p=new URLSearchParams(url.hash.slice(1));
    assert.equal(url.searchParams.get('albumPeriod'),String(r.period));
    assert.equal(p.get('jp'),String(r.degree));
    assert.equal(p.get('c'),r.c.re+','+r.c.im);
  }
});
test('a saved camera and measurement survives the open-in-lab link',()=>{
  const r={...data.records[0],labHash:'#f=julia&jp=2&c=-1.4,0&m=sens&x=0.2&y=0.3&w=0.0001&r=15'};
  assert.ok(A.labLink(r).endsWith(r.labHash));
  assert.throws(()=>A.labLink({...r,period:8}));
  assert.throws(()=>A.labLink({...r,c:{re:NaN,im:0}}));
});


require('./combinatorial.test.cjs');

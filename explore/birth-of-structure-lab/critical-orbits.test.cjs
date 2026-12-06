const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('./critical-orbits-math.js');
test('critical point bounded and escaping examples',()=>{assert.deepEqual(M.orbit(-1,4),[0,-1,0,-1,0]);assert.deepEqual(M.orbit(1,4),[0,1,2,5,26]);});
test('numerical centers have primitive powers-of-two periods',()=>{M.centers.forEach((c,i)=>{const p=2**i,a=M.orbit(c,p);assert.ok(Math.abs(a[p])<1e-10);if(i)assert.ok(Math.abs(a[p/2])>1e-6);});});
test('alpha arises from signed returns at a fixed parameter',()=>{const r=M.returns(9);for(let i=1;i<r.length;i++){assert.ok(r[i].z*r[i-1].z<0);assert.ok(Math.abs(r[i].z)<Math.abs(r[i-1].z));}assert.ok(Math.abs(r[8].z/r[9].z+2.502907875)<.0001);});
test('delta arises from adjacent parameter gaps',()=>{assert.ok(Math.abs(M.delta(9).ratio-4.669201609)<.0001);});

const assert=require('node:assert/strict');
const {mandelProbe,mandelSelections}=require('./mandelbrot-layers.js');
for(const [c,p] of [[0,1],[-1,2],[-1.31,4],[-1.381,8]]){
 const [status,period]=mandelProbe(c,0,2000,'period','escape','none');
 assert.equal(status,2);assert.equal(period,p);
}
assert.equal(mandelProbe(1,0,100,'period','escape','none')[0],1);
assert.equal(mandelProbe(-2,0,100,'period','escape','none')[0],0);
assert.equal(mandelProbe(-1.401155189092,0,2000,'period','escape','none')[0],0);
assert.equal(mandelProbe(-1,0,100,'radius','escape','none')[1],0);
assert.ok(Number.isFinite(mandelProbe(-.9,0,1000,'distance','escape','none')[1]));
assert.ok(Number.isFinite(mandelProbe(1,0,100,'period','distance','ridges')[2]));
assert.ok(Number.isFinite(mandelProbe(-1,0,100,'period','escape','ridges')[3]));
assert.equal(mandelSelections({mandelInterior:'invalid'}).mandelInterior,'black');

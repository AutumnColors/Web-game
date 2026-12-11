const {test}=require('node:test'),assert=require('node:assert/strict'),a=require('./feigenbaum-directions');
test('radial parameter, signed Julia and time scale together',()=>{
 const p=a.stage(3,35),q=a.stage(4,35);
 assert.ok(Math.abs(p.radius/q.radius-a.delta)<1e-12);
 assert.ok(Math.abs(p.scale/q.scale-a.alpha)<1e-12);assert.equal(q.time,2*p.time);
 assert.equal(a.stage(3,90,0).cr,a.center);
 const mirror=a.stage(3,-35);
 const x=a.value(p,.2,.1),y=a.value(mirror,.2,-.1);
 assert.deepEqual(x,[y[0],-y[1]]);
 assert.equal(a.compare(p,p).rms,0);
 assert.match(a.link(p,'julia'),/#f=julia&jp=2&c=/);
});

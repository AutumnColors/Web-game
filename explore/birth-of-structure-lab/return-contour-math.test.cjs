'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('./return-contour-math.js');
test('automatic physical return scale follows zoom without changing camera or assuming the exponent',()=>{
 const c={re:-1.4011551890920506,im:0},s=M.scales(c,2,1,2);
 assert.equal(M.select(s,.00151).N,512);
 assert.equal(M.select(s,.00151*2.5029).N,256);
 assert.equal(M.select(s,.00151/2.5029).N,1024);
 const t=M.scales({re:-.0236411685377,im:.7836606508052},2,1,3);assert.deepEqual(t.slice(0,4).map(x=>x.N),[1,3,9,27]);
 const p=M.scales({re:-1.7798180758349913,im:0},2,3,2);assert.deepEqual(p.slice(0,3).map(x=>x.N),[3,6,12]);
 assert.equal(M.scales({re:0,im:0},2,1,2).length,0);
});
test('real and imaginary return contours follow the actual polynomial under camera rotation',()=>{
 const c={re:-1,im:0},opts={c,d:2,N:1,s:[-1,0],W:160,H:160,aspect:1};
 for(const a of [0,Math.PI/4,Math.PI/2]){
  const data=M.contours({...opts,camera:{cx:0,cy:0,w:3,a}});
  assert.ok(data.real.length>100&&data.imag.length>100);
  for(let i=0;i<data.real.length;i+=2){const [x,y]=data.real.slice(i,i+2);assert.ok(Math.abs(x*x-y*y-1)<.001);}
  for(let i=0;i<data.imag.length;i+=2){const [x,y]=data.imag.slice(i,i+2);assert.ok(Math.abs(2*x*y)<.001);}
 }
});
test('reported accumulation screenshot has both contours at automatic level',()=>{
 const c={re:-1.4011551890920506,im:0},camera={cx:-.0000795,cy:.000199,w:.00151,a:0},level=M.select(M.scales(c,2,1,2),camera.w);
 const frame=M.contours({c,d:2,N:level.N,s:level.s,camera,W:120,H:180,aspect:1.8});
 assert.ok(frame.real.length>0&&frame.imag.length>0);
});

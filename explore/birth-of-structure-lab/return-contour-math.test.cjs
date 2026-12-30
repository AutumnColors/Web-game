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

test('normalized contours evaluate the exact active return including complex scale',()=>{
 const R=require('./return-map.js'),c={re:-.0236411685377,im:.7836606508052},s=[.2,-.1];
 for(const N of [1,3,9,27]){
  const map=R.create(c,N,{re:s[0],im:s[1]},2),sample=M.evaluator({c,d:2,N,s,normalized:true});
  for(const [x,y] of [[0,0],[.12,-.3],[-.3,.1]]){const actual=sample(x,y),want=map.step({re:x,im:y});assert.ok(Math.hypot(actual[0]-want.re,actual[1]-want.im)<1e-10);}
 }
 const o={c:{re:-1,im:0},d:2,N:1,s:[.5,0],normalized:true,camera:{cx:0,cy:0,w:5,a:.4},W:180,H:180,aspect:1};
 const frame=M.contours(o),sample=M.evaluator(o);
 for(const [arr,k] of [[frame.real,0],[frame.imag,1]]){assert.ok(arr.length>0);for(let j=0;j<arr.length;j+=2)assert.ok(Math.abs(sample(arr[j],arr[j+1])[k])<.002);}
});
test('native sine kernel and critical-centered affine normalization use the same map',()=>{
 const F=require('./family-kernels.js'),lambda={re:2.7192974720202567,im:0},q=[Math.PI/2,0],s=[-.4,.13],N=4;
 const P=F.workerParams('sine',{sine:{lambda}}),evaluate=M.evaluator({family:P,N,q,s,normalized:true},F.kernel.familyIterate);
 for(const [x,y] of [[0,0],[.2,.1],[-.1,-.3]]){
  let z={re:q[0]+s[0]*x-s[1]*y,im:s[0]*y+s[1]*x};
  for(let i=0;i<N;i++)z={re:lambda.re*Math.sin(z.re)*Math.cosh(z.im),im:lambda.re*Math.cos(z.re)*Math.sinh(z.im)};
  const a=evaluate(x,y),w=z.re-q[0],v=z.im,den=s[0]**2+s[1]**2;
  assert.ok(Math.hypot(a[0]-(w*s[0]+v*s[1])/den,a[1]-(v*s[0]-w*s[1])/den)<1e-10);
 }
});

test('live overlay follows active return and independently switches contours without stale frames',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),jobs=[],timers=[],strokes=[];
 class Worker{constructor(){jobs.push(this)}postMessage(spec){this.spec=spec}terminate(){this.closed=true}}
 const ctx={save(){},restore(){},scale(){},fillRect(){},fillText(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes.push(this.strokeStyle)}};
 const env={URL,JSON,Math,Number,Worker,ctx,DPR:1,Wd:300,Hd:200,view:{cx:0,cy:0,w:3,a:0},toScreen:(x,y)=>[x,y],cmp:()=>false,needDraw:false,writeHash(){},
  cfg:{fractal:'julia',juliaPower:2,seed:{re:-1.4,im:0},returnMap:{c:{re:-1.4,im:0},degree:2,period:2,scale:{re:.4,im:0}},returnContourReal:false,returnContourImag:false},
  document:{currentScript:{src:'https://example.com/lab/return-contour-overlay.js'},getElementById:()=>null},window:{},setTimeout:f=>{timers.push(f);return timers.length},clearTimeout(){},ReturnContourMath:M,Capabilities:require('./capabilities-node.cjs').create()};
 vm.runInNewContext(fs.readFileSync(require.resolve('./return-contour-overlay.js'),'utf8'),env);
 const O=env.window.ReturnContourOverlay;
 O.set('real',true);O.draw();timers.shift()();assert.equal(jobs[0].spec.N,2);assert.deepEqual([...jobs[0].spec.s],[.4,0]);assert.equal(jobs[0].spec.normalized,true);
 jobs[0].onmessage({data:{real:[0,0,1,1],imag:[0,0,1,1]}});O.draw();assert.deepEqual(strokes,['#50dfcc']);
 O.set('imag',true);O.draw();assert.equal(jobs.length,1);assert.deepEqual(strokes.slice(-2),['#50dfcc','#f3aa57']);
 env.cfg.returnMap={...env.cfg.returnMap,period:4,scale:{re:-.16,im:0}};O.draw();assert.equal(O.status().ready,false);timers.shift()();assert.equal(jobs[1].spec.N,4);
 jobs[1].onmessage({data:{real:[0,0,1,1],imag:[0,0,1,1]}});assert.equal(O.status().N,4);
 O.set('real',false);assert.equal(O.status().imagEnabled,true);O.set('imag',false);assert.equal(O.status().enabled,false);assert.equal(O.status().ready,false);
});

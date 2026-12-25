'use strict';
/* Renormalization circle: Rⁿf(w) = Aₙ·f^N(w/Aₙ), N = mⁿ, checked against direct composition, the album's
   universality classes, the measured self-normalizing scales and the engine's normalized return map. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=require('./renormalization-math.js'),U=require('../../shared/universality/return-field.js');
const saved=JSON.parse(fs.readFileSync(path.join(__dirname,'../../shared/universality/classes.json'),'utf8')),registry=U.buildRegistry(saved);
const src=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8');
const kernel=vm.runInNewContext(src.slice(src.indexOf('function sampleReturnMap('),src.indexOf('function engineOf('))+'\nsampleReturnMap');
const cStar=R.C(-1.4011551890920506),alpha=registry.get('quadratic-doubling').alpha.value;
const close=(a,b,t)=>assert.ok(R.abs(R.sub(a,b))<=t,R.format(a,14)+' vs '+R.format(b,14));

test('one step is ρ·f(f(w/ρ)) and n steps compose (constant α)',()=>{
  const c=R.C(-1.2,0.15),w=R.C(0.31,-0.2),f=z=>R.C(z.re*z.re-z.im*z.im+c.re,2*z.re*z.im+c.im);
  const one=R.evaluate(c,2,2,1,alpha,w),direct=R.mul(alpha,f(f(R.div(w,alpha))));close(one,direct,1e-12);
  const A2=R.scale('constant',{c,d:2,m:2,n:2,alpha});close(A2,R.mul(alpha,alpha),1e-12);
  const rf=u=>R.evaluate(c,2,2,1,alpha,u),two=R.evaluate(c,2,2,2,A2,w),viaR=R.mul(alpha,rf(rf(R.div(w,alpha))));   // R(Rf)
  close(two,viaR,1e-9);
});
test('degree d and repetition m: Rⁿf uses f^(mⁿ) of zᵈ + c',()=>{
  const c=R.C(-0.3,0.4),d=4,m=3,a=R.C(-1.7,0.2),w=R.C(0.2,0.1);let z=R.div(w,a);
  for(let k=0;k<3;k++)z=R.C(R.powInt(z,d).re+c.re,R.powInt(z,d).im+c.im);
  close(R.evaluate(c,d,m,1,a,w),R.mul(a,z),1e-12);
  assert.equal(R.returnTime(3,4),81);assert.throws(()=>R.returnTime(1,2));assert.throws(()=>R.returnTime(2,20));
});
test('album classes for the degree, nearest specimen first; α taken from classes.json',()=>{
  const list=R.classesFor(registry,2,cStar);
  assert.deepEqual(list.map(q=>q.cls.id),['quadratic-doubling','quadratic-tripling-upper','quadratic-tripling-lower']);
  assert.ok(list[0].distance<1e-6);assert.equal(list[0].cls.repetition,2);
  assert.equal(list[0].cls.alpha.value.re,saved.classes.find(c=>c.id==='real-doubling-2').alpha);
  assert.deepEqual(R.classesFor(registry,4,null).map(q=>q.cls.id),['quartic-doubling']);
  assert.deepEqual(R.classesFor(registry,3,null),[]);
});
test('at the Feigenbaum point the measured αₖ approach the album α and Rⁿf converges near 0',()=>{
  for(const k of [7,8,9])close(R.measuredAlpha(cStar,2,2,k),alpha,2e-6);
  let last=Infinity;
  for(let n=1;n<=8;n++){const A=R.scale('constant',{c:cStar,d:2,m:2,n,alpha}),P=n===1?R.C(1):R.scale('constant',{c:cStar,d:2,m:2,n:n-1,alpha}),p=R.probe(cStar,2,2,n,A,P);
    assert.ok(p.circle!=null&&p.escaped===0);if(n>=3)assert.ok(p.circle<last*1.2,'level '+n);last=p.circle;}
  assert.ok(last<1e-5,'R⁸f − R⁷f on |w| = 1 is small: '+last);
});
test('measured scale is self-normalizing: Rⁿf(0) = c; superstable centres are refused',()=>{
  const c=R.C(-1.38,0.01);
  for(let n=1;n<=5;n++){const A=R.scale('measured',{c,d:2,m:2,n});close(R.evaluate(c,2,2,n,A,R.C(0)),c,1e-9);}
  assert.throws(()=>R.scale('measured',{c:R.C(-1),d:2,m:2,n:1}),/superstable/);
  assert.throws(()=>R.scale('constant',{c,d:2,m:2,n:1,alpha:R.C(0.5)}),/\|α\| > 1/);
});
test('camera rescaling keeps the screen window in w = A z',()=>{
  const cam={cx:0.1,cy:-0.05,w:0.4,a:0.3},A=R.C(1),B=alpha,next=R.rescaleCamera(cam,A,B);
  close(R.mul(B,R.C(next.cx,next.cy)),R.C(cam.cx,cam.cy),1e-15);
  assert.ok(Math.abs(next.w*R.abs(B)-cam.w)<1e-15);
  const back=R.rescaleCamera(next,B,A);assert.ok(Math.abs(back.cx-cam.cx)<1e-15&&Math.abs(back.w-cam.w)<1e-15&&Math.abs(Math.sin(back.a-cam.a))<1e-12);
});
test('the engine return map renders exactly Rⁿf (u = w, s = 1/Aₙ) and counts its steps',()=>{
  for(const n of [1,3,5]){
    const A=R.scale('constant',{c:cStar,d:2,m:2,n,alpha}),N=R.returnTime(2,n),P={c:cStar,period:N,scale:R.div(R.C(1),A)};
    for(const u of [R.C(0.2,0.1),R.C(-0.7,0.05),R.C(1.9,1.2)]){
      const q=kernel(u.re,u.im,1,P),v=R.evaluate(cStar,2,2,n,A,u);   // one engine step = one step of Rⁿf
      if(q.esc){assert.ok(!v||R.abs(R.div(v,A))>2-1e-9,'escape agrees');continue;}
      close(R.C(q.zr,q.zi),R.div(v,A),1e-9*Math.max(1,R.abs(v)));   // the kernel keeps z = f^N(s u) = Rⁿf(u)/Aₙ
    }
  }
});

test('Newton returns use the base period and independently normalized g* comparison',()=>{
  const T=require('./newton-renormalization.js');
  const first=T.model(T.preset,2,0),next=T.model(T.preset,2,1),deep=T.model(T.preset,2,8);
  assert.ok(Math.abs(first.D.re-.07461840939447938)<1e-12);
  assert.equal(T.model(T.preset,3,2).N,12);
  assert.ok(Math.abs(next.scale('measured').re+2.38642513312475)<1e-10);
  assert.ok(Math.abs(deep.normalized(R.C(0)).re-1)<1e-12);
  assert.ok(T.comparison(deep).error<.0002);
  assert.ok(T.comparison(first).error>.18);
  assert.throws(()=>T.model(T.preset,0,0));
  assert.throws(()=>T.model(T.preset,2,14));
  assert.equal(T.comparison(T.model(R.C(0,Math.sqrt(3)/2),2,0)),null);
});

test('Moonshine upper and lower cascades translate the return to the correct critical point',()=>{
 const T=require('./newton-renormalization.js');
 for(const q of T.cascades){
  for(const [i,re] of q.centers.entries()){
   const m=T.model(R.C(re),q.base,i,q);
   assert.ok(R.abs(m.D)<1e-7,'critical return at '+re);
   assert.ok(R.abs(T.model(R.C(re),q.base/2,i,q).D)>1e-7,'minimal power of two');
  }
  const m=T.model(q.target,q.base,7,q);
  assert.ok(Math.abs(m.measured.re+2.502908)<.001);
  assert.ok(R.abs(R.sub(m.normalized(R.C(0)),R.C(1)))<1e-8);
  assert.ok(T.comparison(m).error<.001);
 }
});

test('degrees 4 and 6 and complex tripling: classes.json α, the engine return map and Rⁿf agree and converge near 0',()=>{
  for(const [id,d,m,near] of [['quartic-doubling',4,2,-1.690314],['sextic-doubling',6,2,-1.467791],['quadratic-tripling-upper',2,3,null],['quadratic-tripling-lower',2,3,null]]){
    const k=registry.get(id),a=k.alpha.value,c=k.specimens[0].c.value;assert.equal(k.repetition,m);if(near)assert.ok(Math.abs(a.re-near)<1e-6&&a.im===0);else assert.ok(Math.abs(a.im)>2);
    let first=null,last=null;
    for(let n=1;n<=(m===2?6:4);n++){
      const A=R.scale('constant',{c,d,m,n,alpha:a}),prev=R.scale('constant',{c,d,m,n:n-1,alpha:a}),N=R.returnTime(m,n),P={c,degree:d,period:N,scale:R.div(R.C(1),A)};
      for(const u of [R.C(0.2,0.1),R.C(-0.7,0.05),R.C(0.4,-0.6)]){const q=kernel(u.re,u.im,1,P),v=R.evaluate(c,d,m,n,A,u);assert.equal(q.esc,false,id+' level '+n);close(R.mul(A,R.C(q.zr,q.zi)),v,1e-8);}
      const e=R.probe(c,d,m,n,A,prev).circle;first??=e;last=e;
    }
    assert.ok(last<first/20,id+': '+first+' → '+last);
  }
});
test('switching the picture between w and z = w/Aₙ twice restores the camera (negative and complex Aₙ)',()=>{
  const cam={cx:0.31,cy:-0.12,w:0.8,a:-0.7},one=R.C(1);
  for(const A of [R.powInt(alpha,3),R.powInt(R.C(-2.096919,-2.358279),4),R.C(1.1,0.2)]){
    const z=R.rescaleCamera(cam,one,A),back=R.rescaleCamera(z,A,one);
    close(R.mul(A,R.C(z.cx,z.cy)),R.C(cam.cx,cam.cy),1e-14);
    assert.ok(Math.abs(back.w-cam.w)<1e-14&&Math.abs(back.cx-cam.cx)<1e-14&&Math.abs(back.cy-cam.cy)<1e-14&&Math.abs(Math.sin(back.a-cam.a))<1e-12);
  }
});

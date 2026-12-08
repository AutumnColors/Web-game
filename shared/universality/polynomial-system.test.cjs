const test=require('node:test'),assert=require('node:assert/strict');
const U=require('./return-field'),P=require('./polynomial-system'),reg=U.buildRegistry(require('./classes.json'));
test('independent polynomial portraits have finite nonconstant geometry and a safe escape radius',()=>{
  for(const cls of reg.classes.filter(x=>x.readiness==='supported')){
    const o=P.defaults(cls),{pm,R}=P.setup(cls,o.T),values=[];
    for(let i=0;i<60;i++)for(let j=0;j<60;j++){
      const v=P.sample(pm,{re:(i-30)*.04,im:(j-30)*.04},o.n,'sensitivity',o.guard,R);
      if(v!==null)values.push(v);
    }
    assert.ok(values.length>50);assert.ok(Math.max(...values)-Math.min(...values)>2);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16,z={re:R*Math.cos(a),im:R*Math.sin(a)},g=U.modelValue(pm,z);
      assert.ok(Math.hypot(g.re,g.im)>=2*R);
    }
    assert.equal(P.sample(pm,{re:2*R,im:0},8,'escape',o.guard,R),0);
    assert.equal(P.sample(pm,{re:2*R,im:0},8,'sensitivity',o.guard,R),null);
  }
});
test('upper and lower tripling are reflected portraits',()=>{
  const a=reg.get('quadratic-tripling-upper'),b=reg.get('quadratic-tripling-lower'),o=P.defaults(a),p=P.setup(a,o.T),q=P.setup(b,o.T);
  for(let i=0;i<20;i++){const z={re:i*.04,im:.04};assert.equal(P.sample(p.pm,z,o.n,'sensitivity',o.guard,p.R),P.sample(q.pm,{re:z.re,im:-z.im},o.n,'sensitivity',o.guard,q.R));}
});

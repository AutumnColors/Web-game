const test=require('node:test'),assert=require('node:assert/strict'),M=require('./electrostatic-engine.js');
const near=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),a+' != '+b);
test('SI Coulomb calibration: 1 nC at 1 cm',()=>{let s=M.sample([{x:0,y:0,q:1}],1,0);near(s.E,89875.5179,1e-7);near(s.V,898.755179,1e-7);near(s.ey,0);near(s.U,M.EPS0*s.E*s.E/2)});
test('dipole cancellation and pair forces',()=>{let a=M.preset('dipole'),s=M.sample(a,0,0);near(s.V,0);assert.ok(s.ex>0);let f=M.force(a,0),g=M.force(a,1);assert.ok(f.x>0);near(f.x,-g.x);let b=M.preset('like');near(M.sample(b,0,0).E,0);assert.ok(M.force(b,0).x<0)});
test('finite sphere Gauss law and continuous boundary',()=>{let a=[{x:0,y:0,q:1}],r=.05,s=M.sample(a,r,0),outer=M.sample(a,2,0);near(s.E, M.K*1e-9*(r*.01)/(.001**3));near(outer.E*4*Math.PI*(.02**2)*M.EPS0,1e-9,1e-12);let i=M.sample(a,.1-1e-9,0),o=M.sample(a,.1+1e-9,0);near(i.V,o.V,1e-6);near(i.E,o.E,1e-6)});

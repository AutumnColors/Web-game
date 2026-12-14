'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('./physics-dynamics.js');
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const vector=(a,b,eps)=>{assert.equal(a.length,b.length);a.forEach((x,i)=>near(x,b[i],eps));};
test('Hénon degenerates to Basilica, preserves state and has invertible nonzero memory',()=>{
 const s=[.2,.3,-.6,.1],c=[-1,.2];
 vector(D.henon(s,c,0),[-1.05,.32,.2,.3]);
 for(const a of [-1,-.12,.12,1])vector(D.henon(D.henon(s,c,a),c,a,true),s);
 assert.throws(()=>D.henon(s,c,0,true));assert.equal(D.green(s,c,0,true),null);
});
test('two Green escape rates have reciprocal evolution and conserved product',()=>{
 const s=[2.5,.1,1.8,.2],c=[-1,0],a=.4,h=D.henon(s,c,a);
 const f=D.green(s,c,a),b=D.green(s,c,a,true);
 assert.ok(f>0&&b>0);
 near(D.green(h,c,a),2*f,1e-8);near(D.green(h,c,a,true),b/2,1e-8);
 near(D.green(h,c,a)*D.green(h,c,a,true),f*b,1e-8);
});
test('canonical maps invert, baker uses two branches, standard area is preserved',()=>{
 for(const s of [[.3,.6],[.8,.2]])vector(D.baker(D.baker(s),true),s);
 vector(D.baker([.75,.2]),[.5,.6]);
 const s=[2.1,3.3],k=.971635;vector(D.standard(D.standard(s,k),k,true),s);
 const eps=1e-5,dx=D.standard([s[0]+eps,s[1]],k),dy=D.standard([s[0],s[1]+eps],k),f=D.standard(s,k);
 near(((dx[0]-f[0])*(dy[1]-f[1])-(dx[1]-f[1])*(dy[0]-f[0]))/eps**2,1,1e-8);
});
test('Fourier and quantum baker are unitary and reversible',()=>{
 const v=Float64Array.from({length:64},(_,i)=>Math.sin(i*1.7)/8);
 vector(D.fourier(D.fourier(v),true),v,1e-10);
 let u=v;for(let i=0;i<12;i++)u=D.quantumBaker(u);near(D.norm(u),D.norm(v),1e-10);
 for(let i=0;i<12;i++)u=D.quantumBaker(u,true);vector(u,v,1e-10);
});
test('quantum walk reverses, conserves norm and obeys finite propagation speed',()=>{
 const v=new Float64Array(4*65);v[4*32]=Math.SQRT1_2;v[4*32+3]=Math.SQRT1_2;
 let u=v;for(let t=1;t<=12;t++){u=D.walk(u,.41);near(D.norm(u),1);D.probabilities(u,4).forEach((p,i)=>{if(Math.abs(i-32)>t)assert.equal(p,0);});}
 for(let i=0;i<12;i++)u=D.walk(u,.41,true);vector(u,v);
});

/* Expedition III: sampled native real maps and linearized renormalization.
 * Reference centers seed independent scalar root refinement; no fitted images. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UniversalityTutorialMath=api;})(globalThis,()=>{
'use strict';
const defs={
 quadratic:{label:'Quadratic',x0:0,order:2,fn:(x,c)=>x*x+c,dx:(x,c)=>2*x,dp:()=>1},
 logistic:{label:'Logistic',x0:.5,order:2,fn:(x,r)=>r*x*(1-x),dx:(x,r)=>r*(1-2*x),dp:x=>x*(1-x)},
 sine:{label:'Sine',x0:.5,order:2,fn:(x,a)=>a*Math.sin(Math.PI*x),dx:(x,a)=>a*Math.PI*Math.cos(Math.PI*x),dp:x=>Math.sin(Math.PI*x)},
 quartic:{label:'Quartic',x0:0,order:4,fn:(x,c)=>x**4+c,dx:x=>4*x**3,dp:()=>1}
};
const keys=Object.keys(defs),count=240,grid=Array.from({length:count+1},(_,i)=>-1+2*i/count);
function iterate(id,p,k,x){const f=defs[id].fn;for(let i=0;i<k;i++){x=f(x,p);if(!Number.isFinite(x))return NaN;}return x;}
function critical(id,p,k){const d=defs[id];let x=d.x0,v=0;for(let i=0;i<k;i++){v=d.dx(x,p)*v+d.dp(x,p);x=d.fn(x,p);}return {value:x-d.x0,derivative:v};}
function refine(id,seed,n){const k=2**n;let p=seed;for(let i=0;i<20;i++){const a=critical(id,p,k);if(!Number.isFinite(a.value)||!Number.isFinite(a.derivative)||Math.abs(a.derivative)<1e-15)break;const q=p-a.value/a.derivative;if(Math.abs(q-p)<2e-15){p=q;break;}p=q;}
 const error=Math.abs(critical(id,p,k).value),primitive=n===0||Math.abs(critical(id,p,k/2).value)>1e-10;
 return {p,n,k,error,valid:Number.isFinite(p)&&error<1e-9&&primitive};}
function cascade(id,member){const rows=member.superstableParameters.slice(0,11).map((p,n)=>refine(id,p,n));for(let i=2;i<rows.length;i++){const a=rows[i-2],b=rows[i-1],c=rows[i];c.delta=(b.p-a.p)/(c.p-b.p);c.estimate=c.p+(c.p-b.p)/(c.delta-1);}return rows;}
function fromDictionary(dict){const q=dict.classes.find(c=>c.id==='real-doubling-2'),v=dict.classes.find(c=>c.id==='real-doubling-4'),out={};
 for(const id of keys){const cls=id==='quartic'?v:q,member=cls.members.find(m=>m.name===defs[id].label);out[id]={...defs[id],id,parameter:id==='quadratic'?(q.cornPrecision?.original?.accumulation??member.accumulation):id==='quartic'?(v.cornPrecision?.quartic?.accumulation??member.accumulation):member.accumulation,alpha:cls.alpha,delta:cls.delta,coefficients:cls.function.coefficients,rows:cascade(id,member)};}
 return out;}
function displacement(id,p,n){return critical(id,p,2**n).value;}
function returnMap(id,p,n,{space='measured',alpha=-2.5029079987208442,time='return'}={}){const d=defs[id],k=time==='return'?2**n:1,s=space==='reference'?displacement(id,p,0)/alpha**n:displacement(id,p,n);
 if(!Number.isFinite(s)||Math.abs(s)<1e-14)return null;
 const values=grid.map(x=>(iterate(id,p,k,d.x0+s*x)-d.x0)/s);
 return {id,n,k,s,values,valid:values.every(Number.isFinite),ratio:n?displacement(id,p,n-1)/displacement(id,p,n):null};}
function rms(a,b){return Math.sqrt(a.reduce((t,x,i)=>t+(x-b[i])**2,0)/a.length);}
function polynomial(terms){return x=>terms.reduce((s,t)=>s+t.value*x**t.power,0);}
function derivative(terms){return x=>terms.reduce((s,t)=>t.power?s+t.power*t.value*x**(t.power-1):s,0);}
function renorm(g,x){const a=g(1);return g(g(a*x))/a;}
function interp(values,x){const n=values.length-1,i=(Math.max(-1,Math.min(1,x))+1)*n/2,j=Math.min(n-1,Math.floor(i)),t=i-j;return values[j]*(1-t)+values[j+1]*t;}
function linear(g,dg,h,x){const a=g(1),b=h(1),u=a*x,v=g(u);return (h(v)+dg(v)*(h(u)+dg(u)*b*x)-renorm(g,x)*b)/a;}
function leadingMode(terms,steps=36,resolution=count){const grid=Array.from({length:resolution+1},(_,i)=>-1+2*i/resolution),g=polynomial(terms),dg=derivative(terms);let values=grid.map(x=>x*x),lambda=NaN,defect=NaN;
 for(let i=0;i<steps;i++){const h=x=>interp(values,x),next=grid.map(x=>linear(g,dg,h,x)),dot=next.reduce((s,v,j)=>s+v*values[j],0),norm=values.reduce((s,v)=>s+v*v,0);lambda=dot/norm;defect=rms(next,values.map(v=>lambda*v))/Math.max(1e-15,rms(next,next.map(()=>0)));const m=Math.max(...next.map(Math.abs));if(!Number.isFinite(m)||m<1e-15)break;values=next.map(v=>v/m);}
 const h=x=>interp(values,x),next=grid.map(x=>linear(g,dg,h,x));lambda=next.reduce((s,v,j)=>s+v*values[j],0)/values.reduce((s,v)=>s+v*v,0);defect=rms(next,values.map(v=>lambda*v))/Math.max(1e-15,rms(next,next.map(()=>0)));
 return {values,lambda,defect,next,resolution,fixedPointError:rms(grid.map(x=>renorm(g,x)),grid.map(g))};}
function perturbation(terms,values,epsilon){const g=polynomial(terms),dg=derivative(terms),h=x=>interp(values,x),p=x=>g(x)+epsilon*h(x);
 const actual=grid.map(x=>(renorm(p,x)-renorm(g,x))/epsilon),predicted=grid.map(x=>linear(g,dg,h,x));return {actual,predicted,error:rms(actual,predicted)};}
function complexReturn(c,n,s,z){let [x,y]=[s*z[0],s*z[1]];for(let i=0;i<2**n;i++){const a=x*x-y*y+c;y=2*x*y;x=a;}return [x/s,y/s];}
function parameterCoordinate(p,origin,delta,n){return (p-origin)*delta**n;}
return {defs,keys,grid,iterate,critical,refine,cascade,fromDictionary,displacement,returnMap,rms,polynomial,derivative,renorm,leadingMode,perturbation,complexReturn,parameterCoordinate};
});
/* Independent critical-orbit solver; no Feigenbaum constants used. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BasilicaConstants=api;})(globalThis,function factory(){
 const f=(x,c)=>x*x+c;
 function orbit(c,p){let x=0;for(let k=0;k<p;k++)x=f(x,c);return x;}
 function fixed(){function solve(lo,hi){let a=lo,b=hi;for(let i=0;i<55;i++){let m=(a+b)/2;if((f(m,-1)-m)*(f(a,-1)-a)>0)a=m;else b=m;}return (a+b)/2;}return [solve(-1,0),solve(1,2)];}
 function row(c,p){return {c,p,d:p>1?orbit(c,p/2):null,residual:Math.abs(orbit(c,p))};}
 function next(rows){const last=rows.at(-1),prev=rows.at(-2),gap=prev.c-last.c,p=last.p*2;if(p>4096)throw Error('Precision limit');let a=last.c-gap/4096,fa=orbit(a,p);for(let i=2;i<=4096;i++){let b=last.c-gap*i/4096,fb=orbit(b,p);if(fa*fb<=0){let x=a,y=b,fx=fa;for(let k=0;k<60;k++){let m=(x+y)/2;if(m===x||m===y)break;let fm=orbit(m,p);if(fm===0){x=y=m;break;}if(fm*fx>0){x=m;fx=fm;}else y=m;}let c=[x,y].sort((u,v)=>Math.abs(orbit(u,p))-Math.abs(orbit(v,p)))[0],r=row(c,p);if(r.residual<1e-8&&Math.abs(r.d)>1e-7){r.alpha=last.d/r.d;r.delta=gap/(last.c-c);return r;}}a=b;fa=fb;}throw Error('No primitive doubled center found');}
 function seed(){return [row(0,1),row(-1,2)];}
 function cascade(max=4096){const rows=seed();while(rows.at(-1).p<max)rows.push(next(rows));return rows;}
 return {f,orbit,fixed,seed,next,cascade};
});

/* Two exact composition trees over the same quadratic generator.
 * Finite return values and derivatives, not repeated escape-time Julia sets. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CompositionClocks=api;})(globalThis,function(){
'use strict';
const f={n:1},compose=(a,b)=>({n:a.n+b.n,a,b});
const fib=[f,compose(f,f)];while(fib.at(-1).n<8)fib.push(compose(fib.at(-1),fib.at(-2)));
const doubling=[f];while(doubling.at(-1).n<8)doubling.push(compose(doubling.at(-1),doubling.at(-1)));
const steps=[1,2,3,4,5,8];
function tree(route,n){return (route==='fibonacci'?fib:doubling).find(t=>t.n===n);}
function evalTree(t,x,y,dx=1,dy=0){
 if(t.a){const v=evalTree(t.b,x,y,dx,dy);return evalTree(t.a,...v);}
 return [x*x-y*y-1,2*x*y,2*(x*dx-y*dy),2*(x*dy+y*dx)];
}
function frames(){return steps.map(n=>({at:[-1,0],fixed:[0,0],width:3.2,iterations:n,generation:n,fibonacci:fib.filter(t=>t.n<=n).at(-1).n,doubling:doubling.filter(t=>t.n<=n).at(-1).n,label:'Composition '+n}));}
let active=false,last=null;const cache=new Map();
function activate(){active=true;}
function deactivate(){active=false;last=null;cache.clear();}
function status(){return {active,frame:last};}
function raster(route,n,kind){
 const key=route+':'+n+':'+kind;if(cache.has(key))return cache.get(key);
 const N=200,canvas=document.createElement('canvas');canvas.width=canvas.height=N;
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(N,N);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=3.2*(i+.5-N/2)/N,y=3.2*(N/2-j-.5)/N;
  const [a,b,dx,dy]=evalTree(tree(route,n),x,y);
  const re=kind==='return'?a-x:dx,imv=kind==='return'?b-y:dy;
  const log=Math.log10(Math.max(1e-12,Math.hypot(re,imv)));
  const v=Math.max(0,Math.min(1,(log+3)/6)),angle=Math.atan2(imv,re);
  const k=4*(j*N+i),phase=Number.isFinite(angle)?angle:0;
  for(let q=0;q<3;q++)im.data[k+q]=Math.round((.15+.85*v)*(110+100*Math.cos(phase-q*2*Math.PI/3)));
  im.data[k+3]=255;
 }
 ctx.putImageData(im,0,0);cache.set(key,canvas);return canvas;
}
function draw(g,c,W,H,dpr){
 if(!active||c.fractal!=='julia'||c.seed.re!==-1||c.seed.im!==0)return false;
 const frame=frames().find(f=>f.iterations===c.iter);if(!frame)return false;
 last=frame;g.save();g.fillStyle='#080d18';g.fillRect(0,0,W,H);g.scale(dpr,dpr);
 const w=W/dpr,h=H/dpr,pad=8,col=(w-3*pad)/2,size=Math.max(1,Math.min(col,(h-110)/2));
 g.fillStyle='#fff';g.font='bold 13px system-ui';g.fillText('Basilica · checkpoint '+frame.generation,pad,17);
 g.font='10px system-ui';g.fillText('Same coordinate scale · phase hue, log magnitude brightness',pad,32,w-16);
 for(const [i,route] of ['fibonacci','doubling'].entries()){
  const n=frame[route],x=pad+i*(col+pad)+(col-size)/2;
  g.fillStyle=i?'#54bafa':'#f4ab53';g.font='bold 12px system-ui';g.fillText((i?'Doubling':'Fibonacci')+' · '+n+(n!==frame.generation?' (hold)':''),x,48,col);
  g.font='10px system-ui';g.fillText('degree '+2**n,x,61,col);
  g.drawImage(raster(route,n,'return'),x,66,size,size);
  g.fillStyle='#e0e6f0';g.fillText('Return residual · F(z) − z',x,78+size,col);
  g.drawImage(raster(route,n,'derivative'),x,84+size,size,size);
  g.fillText('Derivative · F′(z)',x,96+2*size,col);
 }
 g.restore();return true;
}
return {tree,evalTree,frames,activate,deactivate,status,draw};
});

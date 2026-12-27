'use strict';
/* Finite previews of the fractals in shared/atlas/sources/fractals.json. Used by the Fractal Dictionary and the Mathematical Atlas.
   FractalRender.draw(canvas, entry, level): `entry.render` says how to draw, never what the fractal is. */
const FractalRender=(()=>{
const TAU=2*Math.PI;
function painter(canvas){
const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
function path(points,closed=false){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));if(closed)ctx.closePath();ctx.stroke()}
function fit(points){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const [x,y] of points){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}let s=Math.min((W-48)/Math.max(1e-9,x1-x0),(H-48)/Math.max(1e-9,y1-y0));return ([x,y])=>[W/2+(x-(x0+x1)/2)*s,H/2-(y-(y0+y1)/2)*s]}
function koch(p,n){for(let j=0;j<n;j++){let out=[];for(let k=0;k<p.length-1;k++){let [x,y]=p[k],dx=(p[k+1][0]-x)/3,dy=(p[k+1][1]-y)/3;out.push([x,y],[x+dx,y+dy],[x+1.5*dx-Math.sqrt(3)*dy/2,y+1.5*dy+Math.sqrt(3)*dx/2],[x+2*dx,y+2*dy])}out.push(p[p.length-1]);p=out}return p}
function rand(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
function pointsDraw(p){const f=fit(p);for(const v of p){const [x,y]=f(v);ctx.fillRect(x,y,1.5,1.5)}}
function draw(e,n){ctx.fillStyle='#08121f';ctx.fillRect(0,0,W,H);ctx.fillStyle='#79d4ff';ctx.strokeStyle='#79d4ff';ctx.lineWidth=1.4;let p=[];
 if(e.kind==='koch'||e.kind==='snow'){p=koch(e.kind==='snow'?[[0,0],[1,0],[.5,-Math.sqrt(3)/2],[0,0]]:[[0,0],[1,0]],n);path(p.map(fit(p)));return}
 if(e.kind==='cantor'){let a=[[0,1]];for(let j=0;j<=n;j++){for(const [x,l] of a)ctx.fillRect(24+x*(W-48),24+j*(H-48)/Math.max(1,n+1),Math.max(1,l*(W-48)),5);a=a.flatMap(([x,l])=>[[x,l/3],[x+2*l/3,l/3]])}return}
 if(e.kind==='grid'){let a=[[0,0]],s=1;for(let j=0;j<n;j++){s/=3;a=a.flatMap(([x,y])=>e.cells.map(([i,k])=>[x+i*s,y+k*s]))}let L=H-44;for(const [x,y] of a)ctx.fillRect((W-L)/2+x*L,22+y*L,Math.max(1,s*L),Math.max(1,s*L));return}
 if(e.kind==='gasket'){let a=[[0,0]],s=1;for(let j=0;j<n;j++){s/=2;a=a.flatMap(([x,y])=>[[x,y],[x+s,y],[x+s/2,y+s*Math.sqrt(3)/2]])}let L=H-48;for(const [x,y] of a){const X=(W-L)/2+x*L,Y=H-32-y*L;ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X+s*L,Y);ctx.lineTo(X+s*L/2,Y-s*L*Math.sqrt(3)/2);ctx.fill()}return}
 if(e.kind==='menger'||e.kind==='tetra'){let a=[[0,0,0]],s=1,b=e.kind==='menger'?3:2,c=e.cells||[[0,0,0],[1,1,0],[1,0,1],[0,1,1]];for(let j=0;j<n;j++){s/=b;a=a.flatMap(([x,y,z])=>c.map(([i,k,l])=>[x+i*s,y+k*s,z+l*s]))}const proj=([x,y,z])=>[x-y,(x+y)*.44+z];const corners=[[0,0,0],[0,0,1],[0,1,0],[0,1,1],[1,0,0],[1,0,1],[1,1,0],[1,1,1]].map(proj),f=fit(corners);a.sort((u,v)=>u[0]+u[1]-v[0]-v[1]);for(const q of a){const [x,y]=f(proj(q));ctx.fillRect(x,y,Math.max(1,s*180),Math.max(1,s*180))}return}
 if(e.kind==='dragon'){p=[[0,0],[1,0]];for(let j=0;j<n;j++){let old=p;p=old.map(([x,y])=>[(x-y)/2,(x+y)/2]).concat(old.slice(0,-1).reverse().map(([x,y])=>[1-(x+y)/2,(x-y)/2]))}path(p.map(fit(p)));return}
 if(e.kind==='hilbert'){let word='A';for(let j=0;j<n;j++)word=word.replace(/[AB]/g,x=>x==='A'?'+BF-AFA-FB+':'-AF+BFB+FA-');let x=0,y=0,d=0;p=[[x,y]];for(const c of word){if(c==='+')d=(d+1)%4;else if(c==='-')d=(d+3)%4;else if(c==='F'){x+=[1,0,-1,0][d];y+=[0,1,0,-1][d];p.push([x,y])}}if(n===0){ctx.fillRect(W/2,H/2,2,2);return}path(p.map(fit(p)));return}
 if(e.kind==='fern'){let x=0,y=0,r=rand(12);for(let j=0;j<5000*(n+1);j++){let t=r(),u=x,v=y;if(t<.01){x=0;y=.16*v}else if(t<.86){x=.85*u+.04*v;y=-.04*u+.85*v+1.6}else if(t<.93){x=.2*u-.26*v;y=.23*u+.22*v+1.6}else{x=-.15*u+.28*v;y=.26*u+.24*v+.44}if(j>30)p.push([x,y])}pointsDraw(p);return}
 if(e.kind==='logistic'){let x=.5,r=3.569945672,steps=2**(n+7);for(let j=0;j<2048+steps;j++){x=r*x*(1-x);if(j>=2048)ctx.fillRect(24+x*(W-48),H/2-25,1,50)}return}
 const image=ctx.createImageData(W,H),data=image.data,limit=12+18*n,parameter=['mandel','cubic','ship','tricorn'].includes(e.kind);
 let center=e.kind==='mandel'?-.5:e.kind==='ship'?-.45:0,cy=e.kind==='ship'?-.45:0,span=parameter?3.8:3.5;
 for(let iy=0;iy<H;iy++)for(let ix=0;ix<W;ix++){let a=center+(ix/W-.5)*span,b=cy-(iy/H-.5)*span*H/W,x=parameter?0:a,y=parameter?0:b,c=parameter?a:e.kind==='basilica'?-1:e.kind==='interval'?-2:e.kind==='rabbit'?-.122561166876:0,d=parameter?b:e.kind==='rabbit'?.74486176662:0,k=0,root=-1;
  if(e.kind==='newton'){for(;k<limit;k++){let r2=x*x+y*y;if(r2<1e-20)break;let xx=(2*x+(x*x-y*y)/(r2*r2))/3,yy=(2*y-2*x*y/(r2*r2))/3;x=xx;y=yy;for(let j=0;j<3;j++)if(Math.hypot(x-Math.cos(TAU*j/3),y-Math.sin(TAU*j/3))<.0001){root=j;break}if(root>=0)break}}
  else for(;k<limit&&x*x+y*y<=16;k++){let u=x,v=y;if(e.kind==='ship'){u=Math.abs(u);v=Math.abs(v)}if(e.kind==='tricorn')v=-v;if(e.kind==='cubic'){x=u*(u*u-3*v*v)+c;y=v*(3*u*u-v*v)+d}else{x=u*u-v*v+c;y=2*u*v+d}}
  let i=4*(iy*W+ix),q=Math.min(1,k/limit);
  if(e.kind==='newton'){const col=[[77,192,240],[241,135,151],[111,225,161]][root]||[9,19,32],f=.45+.55*(1-q);data[i]=col[0]*f;data[i+1]=col[1]*f;data[i+2]=col[2]*f}
  else if(k===limit){data[i]=5;data[i+1]=12;data[i+2]=24}else{data[i]=15+100*q;data[i+1]=35+180*q;data[i+2]=65+180*q}data[i+3]=255;
 }ctx.putImageData(image,0,0);
}
return draw;
}
return {draw:(canvas,entry,level)=>painter(canvas)({...entry.render,...entry},level??entry.render.depth)};
})();

/* Finite-time directional portrait. Coordinates are probes, not a conformal chart. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DirectionalEvolution=api;})(globalThis,function(){
'use strict';
const lo=-2,hi=.25, min=2**-18,max=2**-3, probe=2**-10;
function orbit(re,im,n){
 let x=0,y=0,dx=0,dy=0,score=0;
 for(let j=0;j<n;j++){
  const a=2*(x*dx-y*dy)+1,b=2*(x*dy+y*dx);
  const X=x*x-y*y+re,Y=2*x*y+im;
  score+=Math.log(Math.max(1e-12,2*Math.hypot(x,y)));
  x=X;y=Y;dx=a;dy=b;
  if(x*x+y*y>4)return {escaped:j+1,sensitivity:Math.log1p(Math.hypot(dx,dy)),score:10+(n-j)/n};
 }
 return {escaped:0,sensitivity:Math.log1p(Math.hypot(dx,dy)),score:score/n};
}
// Both candidates have the same imaginary offset; their real components oppose.
// Choose lower finite-time Lyapunov proxy at a fixed calibration scale.
function direction(x){
 const a=orbit(x+probe*Math.SQRT1_2,probe*Math.SQRT1_2,64).score;
 const b=orbit(x-probe*Math.SQRT1_2,probe*Math.SQRT1_2,64).score;
 return a<=b?1:-1;
}
function parameter(x,r,side,d){return [x+side*d*r*Math.SQRT1_2,r*Math.SQRT1_2];}
function distance(f){return min*(max/min)**f;}
let active=false,cache=null,last=null;
function activate(){active=true;}
function deactivate(){active=false;cache=null;last=null;}
function status(){return {active, ...last};}
function draw(g,c,W,H,dpr){
 if(!active)return false;
 const n=c.iter||1,w=320,h=72,key=n;
 if(!cache||cache.key!==key){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=2*h;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,2*h);let sum=0;
  for(let i=0;i<w;i++){
   const x=lo+(hi-lo)*i/(w-1),d=direction(x);
   for(let j=0;j<h;j++){
    const r=distance(j/(h-1)),a=orbit(...parameter(x,r,1,d),n),b=orbit(...parameter(x,r,-1,d),n);
    sum+=Math.abs(a.sensitivity-b.sensitivity);
    for(const [o,row] of [[a,h-1-j],[b,h+j]]){
     const v=Math.min(1,o.sensitivity/12),k=4*(row*w+i);
     // Same palette and fixed normalization on both sides.
     img.data[k]=Math.round(12+220*v);img.data[k+1]=Math.round(18+185*v);img.data[k+2]=Math.round(35+100*v);img.data[k+3]=255;
     if(o.escaped){img.data[k]=Math.round(25+90*v);img.data[k+1]=Math.round(28+100*v);img.data[k+2]=Math.round(55+180*v);}
    }
   }
  }
  ctx.putImageData(img,0,0);cache={key,canvas};last={iterations:n,meanDifference:sum/(w*h)};
 }
 g.save();g.fillStyle='#080d18';g.fillRect(0,0,W,H);g.scale(dpr,dpr);
 const width=W/dpr,height=H/dpr,left=32,top=45,bottom=48,pw=Math.max(1,width-left-12),ph=Math.max(1,height-top-bottom);
 g.imageSmoothingEnabled=false;g.drawImage(cache.canvas,left,top,pw,ph);
 g.strokeStyle='#fff';g.beginPath();g.moveTo(left,top+ph/2);g.lineTo(left+pw,top+ph/2);g.stroke();
 g.fillStyle='#fff';g.font='12px system-ui';g.fillText('D+ · lower calibration score',left,17);g.fillText('D− · higher calibration score',left,height-30);
 g.font='10px system-ui';g.fillText('N = '+n+' · mean |Δ sensitivity| '+last.meanDifference.toFixed(3),left,32);
 g.fillText('−2',left,height-12);g.fillText('0.25',left+pw-25,height-12);g.fillText('real c',left+pw/2-15,height-12);
 g.fillText('2⁻³',2,top+9);g.fillText('2⁻¹⁸',2,top+ph/2);g.fillText('2⁻³',2,top+ph-3);g.restore();return true;
}
return {orbit,direction,parameter,distance,activate,deactivate,status,draw};
});

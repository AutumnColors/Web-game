'use strict';
/* Optional vector overlay. Never computes unless enabled. */
const vectorOverlay = {
 enabled:false, source:'potential', sign:-1, density:12,
 draw(){
  if(!this.enabled || cfg.clean || cfg.bottcher || cmp())return;
  if(cfg.polar){if(cfg.logPolar)this.drawLog();return;}
  const L=base||home;if(!L || L.left>0)return;
  const W=L.W,H=L.H,cos=Math.cos(L.a),sin=Math.sin(L.a),step=L.sx;
  const value=i=>{
   if(i<0||i>=L.T.length||L.T[i]===NO)return NaN;
   if(this.source==='sens'||this.source==='valley')return L.S?L.S[i]:NaN;
   if(this.source==='potential')return cfg.stopMode==='outward'&&L.pw>1?Math.log(Math.LN2)+(1-L.F[i]-L.T[i])*Math.log(L.pw):NaN;
   return L.T[i]+L.F[i];
  };
  const width=Wd/DPR,height=Hd/DPR,spacing=width/this.density;
  ctx.save();ctx.scale(DPR,DPR);ctx.strokeStyle='white';ctx.lineWidth=1.7;ctx.shadowColor='black';ctx.shadowBlur=3;
  for(let y=spacing/2;y<height;y+=spacing)for(let x=spacing/2;x<width;x+=spacing){
   const [wx,wy]=toWorld(x*DPR,y*DPR),dx=wx-L.cx,dy=wy-L.cy;
   const ix=Math.round((dx*cos+dy*sin)/step+W/2-.5),iy=Math.round((dx*sin-dy*cos)/step+H/2-.5);
   if(ix<1||iy<1||ix>=W-1||iy>=H-1)continue;
   const i=iy*W+ix, left=value(i-1),right=value(i+1),up=value(i-W),down=value(i+W);
   if(![left,right,up,down].every(Number.isFinite))continue;
   let a=(right-left)/2,b=(down-up)/2;
   if(this.source==='valley'){const v=valleyDirection(scalarJet(L,L.S,ix,iy));if(!v)continue;[a,b]=[v.tangent[0],-v.tangent[1]];}
   const fx=this.sign*(a*cos+b*sin),fy=this.sign*(a*sin-b*cos),m=Math.hypot(fx,fy);
   if(m<1e-12)continue;
   // vx = rightward, vy = upward on screen (the canvas y axis points down, hence y − vy below)
   const c=Math.cos(view.a),s=Math.sin(view.a),vx=(fx*c+fy*s)/m,vy=(-fx*s+fy*c)/m;
   const len=Math.min(20,spacing*.45),ex=x+vx*len/2,ey=y-vy*len/2;
   ctx.beginPath();ctx.moveTo(x-vx*len/2,y+vy*len/2);ctx.lineTo(ex,ey);
   if(this.source!=='valley'){ctx.moveTo(ex-5*vx-3*vy,ey+5*vy-3*vx);ctx.lineTo(ex,ey);
   ctx.lineTo(ex-5*vx+3*vy,ey+5*vy+3*vx);}ctx.stroke();
  }
  ctx.restore();
 },
 drawLog(){
  const L=base;if(!L||L.left>0||!L.ring||!L.logPolar||L.bottcher)return;
  const {W,H}=L,span=L.logAngleSpan||TAU,depth=L.logSpan;
  const S=this.source==='sens'||this.source==='valley'?L.S:this.source==='escape'?scalarField(L,'escape'):L.g?.vectorPotential||(()=>{const a=Float64Array.from(L.T,(t,i)=>t===NO?NaN:greenLogAt(L,i));(L.g||(L.g={})).vectorPotential=a;return a;})();
  if(!S)return;
  const width=Wd/DPR,height=Hd/DPR,spacing=width/this.density;let count=0;
  ctx.save();ctx.scale(DPR,DPR);ctx.strokeStyle=this.source==='valley'?'#f5d36d':'#ffffff';ctx.lineWidth=1.5;ctx.shadowColor='black';ctx.shadowBlur=3;
  for(let y=spacing/2;y<height;y+=spacing)for(let x=spacing/2;x<width;x+=spacing){
   // A fixed screen lattice can miss every thin branch. Search within
   // each local tile and draw only at the actual resolved sample.
   let best=null;
   for(const [ox,oy] of [[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25],[-.25,-.25],[.25,-.25],[-.25,.25],[.25,.25],[-.4,0],[.4,0],[0,-.4],[0,.4]]){
    const px=x+ox*spacing,py=y+oy*spacing,z=toWorld(px*DPR,py*DPR),dx=z[0]-L.cx,dy=z[1]-L.cy,r=Math.hypot(dx,dy);if(!(r>0))continue;
    const theta=Math.atan2(dy,dx),ix=Math.round((wrap(theta-L.a)/span+.5)*W-.5),iy=Math.round((L.logOuter-Math.log(r))/depth*H-.5);
    if(ix<0||ix>=W||iy<1||iy>=H-1)continue;
    const j=scalarJet(L,S,ix,iy);if(!j)continue;
    let a=j.gx*this.sign,b=j.gy*this.sign;
    if(this.source==='valley'){const v=valleyDirection(j);if(!v||v.confidence<.2)continue;[a,b]=v.tangent;}
    if(Math.hypot(a,b)<=1e-12)continue;
    best={px,py,z,r,theta,a,b};break;
   }
   if(!best)continue;
   const {px,py,z,r,theta}=best;let {a,b}=best;
   const n=Math.hypot(a,b);if(!(n>1e-12))continue;a/=n;b/=n;
   // Push the chart tangent to the current presentation, including circular view.
   const eps=1e-5,rr=r*Math.exp(-eps*b),tt=theta+eps*a,p=toScreen(L.cx+rr*Math.cos(tt),L.cy+rr*Math.sin(tt)),q=toScreen(...z);
   let vx=p[0]-q[0],vy=p[1]-q[1];if(Math.abs(vx)>Wd*.5)continue;
   const m=Math.hypot(vx,vy);if(!(m>0&&Number.isFinite(m)))continue;vx/=m;vy/=m;
   const len=Math.min(20,spacing*.45),ex=px+vx*len/2,ey=py+vy*len/2;
   ctx.beginPath();ctx.moveTo(px-vx*len/2,py-vy*len/2);ctx.lineTo(ex,ey);
   if(this.source!=='valley'){ctx.moveTo(ex-5*vx-3*vy,ey-5*vy+3*vx);ctx.lineTo(ex,ey);ctx.lineTo(ex-5*vx+3*vy,ey-5*vy-3*vx);}ctx.stroke();count++;
  }
  ctx.restore();this.lastLogCount=count;
 }
};

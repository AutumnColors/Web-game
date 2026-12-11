/* Fermat landing candidates: high-precision parabolic solves, numerically associated with rays. */
(function(root){
'use strict';
const points=[[3,-0.75,0,-0.5,0],[5,-0.15472460551192518,1.031047227748952,-0.15358579250301413,1.0296112089529],[17,0.4511602620488261,0.40653627081799615,0.45119393496935684,0.4065451527869037],[257,0.3627397765764299,0.07748647716660631,0.3627371355089537,0.07748767696868308],[65537,0.2848631780657006,0.011272876035536292,0.2848630508869473,0.011271420222221083]].map(([den,cr,ci,zr,zi])=>Object.freeze({den,cr,ci,zr,zi,gap:Math.hypot(zr-cr,zi-ci)}));
function stage(index){return Number.isInteger(index)&&index>=0&&index<points.length?points[index]:null}
function link(index,plane,layer='escape',zoom=1){
 const p=stage(index);if(!p||!['julia','mandelbrot'].includes(plane))throw Error('Invalid Fermat stage');
 const julia=plane==='julia',w=p.gap*4*zoom;
 return './?fermat='+index+'#f='+plane+'&jp=2&c='+p.cr+','+p.ci+'&x='+(julia?(p.cr+p.zr)/2:p.cr)+'&y='+(julia?(p.ci+p.zi)/2:p.ci)+'&w='+w+'&m='+layer+'&it=1024';
}
function draw(ctx,cfg,spots){
 const raw=new URLSearchParams(location.search).get('fermat');if(raw===null||!/^\d+$/.test(raw))return;
 const p=stage(Number(raw));if(!p||cfg.bottcher||cfg.polar||cfg.logPolar||cfg.expCoord||cfg.returnMap)return;
 const julia=cfg.fractal==='julia'&&cfg.juliaPower===2&&Math.hypot(cfg.seed.re-p.cr,cfg.seed.im-p.ci)<1e-13;
 if(!julia&&cfg.fractal!=='mandelbrot')return;
 const a=spots(p.cr,p.ci),b=julia?spots(p.zr,p.zi):[];
 function mark(pt,label,color){if(pt.x<pt.x0||pt.x>pt.x0+pt.w||pt.y<pt.y0||pt.y>pt.y0+pt.h)return;ctx.fillStyle=color;ctx.strokeStyle='#07121f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(pt.x,pt.y,5,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.font='bold 12px system-ui';ctx.fillText(label,pt.x+8,pt.y-8)}
 a.forEach((pt,i)=>{ctx.save();ctx.beginPath();ctx.rect(pt.x0,pt.y0,pt.w,pt.h);ctx.clip();if(julia){ctx.strokeStyle='#f6e2a3';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(pt.x,pt.y);ctx.lineTo(b[i].x,b[i].y);ctx.stroke()}mark(pt,'c','#f59e0b');if(julia)mark(b[i],'z','#60a5fa');ctx.restore()});
}
const api={points,stage,link,draw};if(typeof module==='object')module.exports=api;else root.FermatLandings=api;
})(typeof globalThis!=='undefined'?globalThis:this);

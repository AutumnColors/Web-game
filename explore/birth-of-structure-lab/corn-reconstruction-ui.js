/* View-only mathematical observer on the existing Corn Valley checkpoints.
 * Does not mutate the Julia map, camera, saved layer preferences, or the engine clock. */
(()=>{
'use strict';
const M=window.CornReconstruction,F=window.FractalLab,base=document.getElementById('c');
const canvas=document.createElement('canvas');canvas.id='corn-reconstruction-view';
canvas.style.cssText='position:fixed;z-index:3;pointer-events:none;display:none';
document.body.append(canvas);
const ctx=canvas.getContext('2d');let data=null,key='',paintKey='',error='';
const colors=['#30d5ad','#30d5ad','#bca3fa','#bca3fa'];
const names={anchor:'1 · Locate the reference ray',families:'2 · Reveal four preimage families',unwrap:'3 · Unwrap along Green potential',connect:'4 · Match actual quadratic images',emergence:'5 · Connected complex device'};
const coord=(z,o,a)=>{const x=z[0]-o[0],y=z[1]-o[1];return [x*Math.cos(a)+y*Math.sin(a),-x*Math.sin(a)+y*Math.cos(a)]};
function poly(points,color,width=1,opacity=1,dash=[]){
 if(points.length<2)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();
 for(let i=0;i<points.length;i++){const [x,y]=points[i];if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.stroke();ctx.restore();
}
function dot(p,color,r=2){ctx.fillStyle=color;ctx.beginPath();ctx.arc(p[0],p[1],r,0,2*Math.PI);ctx.fill()}
function label(t,x,y,size=11,align='left',color='#d7e6e8',maxWidth){ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(t,x,y,Math.max(1,maxWidth??(align==='center'?2*Math.min(x,layoutWidth-x):align==='right'?x-3:layoutWidth-x-3)))}
let layoutWidth=1;
function box(x,y,w,h){ctx.strokeStyle='#8da9ac55';ctx.strokeRect(x,y,w,h)}
function plane(o,scale,x,y,w,h){
 const s=Math.min(w,h)/(2*scale),cx=x+w/2,cy=y+h/2;
 return z=>[cx+(z[0]-o[0])*s,cy-(z[1]-o[1])*s];
}
function field(c,o,scale,x,y,w,h){
 const size=144,tmp=document.createElement('canvas');tmp.width=tmp.height=size;
 const g=tmp.getContext('2d'),im=g.createImageData(size,size);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  let a=o[0]+scale*(2*(i+.5)/size-1),b=o[1]+scale*(1-2*(j+.5)/size),n=0;
  for(;n<384&&a*a+b*b<256;n++){const q=a*a-b*b+c;b=2*a*b;a=q}
  const p=4*(j*size+i);if(n===384){im.data[p]=4;im.data[p+1]=9;im.data[p+2]=14;}else{
   const logG=Math.log2(Math.log(Math.hypot(a,b)))-n,frac=logG/4-Math.floor(logG/4),line=frac<.09||frac>.91?1:0;
   im.data[p]=7+line*10;im.data[p+1]=27+line*49;im.data[p+2]=32+line*36;
  }im.data[p+3]=255;
 }g.putImageData(im,0,0);const s=Math.min(w,h);ctx.drawImage(tmp,x+(w-s)/2,y+(h-s)/2,s,s);
}
function raw(d,stage,w,h){
 const margin=10,y=42,H=Math.max(1,h-79),scale=d.width/2,proj=plane([0,0],scale,margin,y,w-2*margin,H);
 field(d.c,[0,0],scale,margin,y,w-2*margin,H);
 const p=proj([0,0]);poly([[p[0],y],[p[0],y+H]],'#75989b',.7,.45,[4,4]);poly([[margin,p[1]],[w-margin,p[1]]],'#75989b',.7,.45,[4,4]);
 const u=proj([scale*Math.cos(d.angle),scale*Math.sin(d.angle)]);poly([p,u],'#f3da8b',1,.8,[4,4]);dot(p,'#f3da8b',3);
 for(const row of d.rows){if(stage==='anchor'&&row.j!==Math.floor(d.count/2))continue;poly(row.source.map(proj),colors[row.g],row.j===Math.floor(d.count/2)?1.6:.9,.86,row.g%2?[3,2]:[])}
 if(stage==='families')for(let g=0;g<4;g++)for(let i=0;i<=d.N;i+=8)poly(d.rows.filter(r=>r.g===g).map(r=>proj(r.source[i])),'#6bc6a0',.7,.46);
 label('0',p[0]+5,p[1]-5,10);label('Reference direction '+(d.angle*180/Math.PI).toFixed(2)+'°',w/2,h-29,11,'center');
}
function unwrapped(d,stage,w,h){
 const x0=12,x1=w-12,y0=51,y1=Math.max(61,h-54),mid=(x0+x1)/2,center=(y0+y1)/2,fold=stage==='emergence',origin=fold?[d.c,0]:[0,0],ang=fold?2*d.angle:d.angle;
 const values=d.rows.flatMap(r=>[...r[fold?'folded':'source'],...(fold?r.dest:[])].map(z=>coord(z,origin,ang)[1]));
 const extent=Math.max(...values.map(Math.abs),1e-15),yp=v=>center-v/extent*(y1-y0)*.45;
 const point=(z,t,side)=>[fold?(side?mid+(x1-mid)*t:x0+(mid-x0)*t):x0+(x1-x0)*t,yp(coord(z,origin,ang)[1])];
 box(x0,y0,x1-x0,y1-y0);poly([[x0,center],[x1,center]],'#b4cccb',.8,.4,[4,4]);
 if(fold)poly([[mid,y0],[mid,y1]],'#e8e6c5',1,.65,[4,4]);
 for(let g=0;g<4;g++)for(let i=0;i<=d.N;i+=8){const rows=d.rows.filter(r=>r.g===g);poly(rows.map(r=>point(r[fold?'folded':'source'][i],i/d.N,0)),'#5b9d88',.75,.4);if(fold)poly(rows.map(r=>point(r.dest[i],i/d.N,1)),'#5b9d88',.75,.4)}
 for(const row of d.rows){poly(row[fold?'folded':'source'].map((z,i)=>point(z,i/d.N,0)),colors[row.g],row.j===Math.floor(d.count/2)?1.8:.9,.72,fold?[]:row.g%2?[3,2]:[]);if(fold){poly(row.dest.map((z,i)=>point(z,i/d.N,1)),colors[row.g],1,.72);dot(point(row.dest[0],0,1),colors[row.g],1.5)}}
 label('Increasing Green potential →',w/2,h-35,10,'center');
 if(fold){label('Folded input',x0,y0-9,10,'left',undefined,mid-x0-4);label('Output rays',x1,y0-9,10,'right',undefined,x1-mid-4);label('Exact address seam',mid,h-22,10,'center')}
 else label('Distance across stem',w/2,h-22,10,'center');
}
function connections(d,w,h){
 const gap=14,y=50,H=Math.max(1,h-91),W=(w-gap-20)/2,sl=d.width/2;
 const sr=Math.max(...d.rows.flatMap(r=>r.dest.map(z=>Math.hypot(z[0]-d.c,z[1]))))*1.1;
 const l=plane([0,0],sl,8,y,W,H),r=plane([d.c,0],sr,w-W-8,y,W,H);
 field(d.c,[0,0],sl,8,y,W,H);field(d.c,[d.c,0],sr,w-W-8,y,W,H);
 label('Around z = 0',8+W/2,44,10,'center',undefined,W-4);label('Around f(0) = c',w-8-W/2,44,10,'center',undefined,W-4);
 for(const row of d.rows){poly(row.source.map(l),colors[row.g],1,.8,row.g%2?[3,2]:[]);poly(row.dest.map(r),colors[row.g],1,.8);if(row.j%4===0){const a=l(row.source[d.N]),b=r(row.dest[0]);poly([a,b],colors[row.g],.75,.3,[3,3]);dot(a,colors[row.g]);dot(b,colors[row.g])}}
 label('Opposite sheets → same image',w/2,h-25,10,'center');
}
function render(stage,w,h){
 layoutWidth=w;
 label(names[stage],w/2,16,Math.min(14,w/20),'center','#e1f3ef');
 if(error||!data){label(error||'No resolved ray data',w/2,h/2,12,'center');return}
 const d=data;label('c = '+d.c.toFixed(8)+' · G = 2^−'+d.k,w/2,31,10,'center','#adc3c5');
 if(stage==='anchor'||stage==='families')raw(d,stage,w,h);else if(stage==='connect')connections(d,w,h);else unwrapped(d,stage,w,h);
 label('68 rays · '+(stage==='emergence'?'seam error '+d.relativeError.toExponential(1):'conjugate output families'),w/2,h-8,10,'center','#91adac');
}
function tick(){
 const s=window.birthExpeditionStatus?.(),stage=s?.actionStage,on=s?.mode==='corn-valley-reconstruction'&&M.stages.includes(stage)&&!s.stepPending&&!document.getElementById('cfg')?.classList.contains('on');
 document.body.classList.toggle('corn-reconstruction-observer',!!on);canvas.style.display=on?'block':'none';if(!on){paintKey='';requestAnimationFrame(tick);return}
 const f=s.cornFrame,b=base.getBoundingClientRect(),w=Math.max(1,Math.round(b.width)),h=Math.max(1,Math.round(b.height)),dpr=Math.min(2,window.devicePixelRatio||1);
 const nextKey=[f.parameter.re,f.camera.w].join(':');
 if(nextKey!==key){key=nextKey;paintKey='';error='';data=null;try{data=M.build(f.parameter.re,f.camera.w)}catch(e){error=e.message}}
 // Keep the original full-width Julia canvas unchanged. The observer
 // reserves only the space occupied by real controls in the workspace.
 const clean=document.body.classList.contains('clean-view');canvas.style.zIndex=clean?'2301':'3';
 const toolbar=document.getElementById('tools'),tr=toolbar?.getBoundingClientRect(),end=document.getElementById('birth-end-expedition'),er=end?.getBoundingClientRect(),desktop=document.getElementById('desktop-expedition-actions'),dr=desktop?.getBoundingClientRect();
 const visible=el=>el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().width>0;
 const left=clean?8:Math.max(8,visible(toolbar)?Math.ceil(tr.right-b.left)+8:0,visible(end)?Math.ceil(er.right-b.left)+8:0);
 const top=clean?8:Math.max(8,visible(desktop)?Math.ceil(dr.bottom-b.top)+8:0);
 const pw=Math.max(1,w-left-8),ph=Math.max(1,h-top-8);
 const p=[key,stage,w,h,dpr,left,top].join(':');
 canvas.style.left=b.left+'px';canvas.style.top=b.top+'px';canvas.style.width=w+'px';canvas.style.height=h+'px';
 canvas.dataset.plotBounds=JSON.stringify({left:b.left+left,top:b.top+top,right:b.left+left+pw,bottom:b.top+top+ph});
 canvas.dataset.stage=stage;canvas.dataset.resolved=String(!!data&&!error);
 if(p!==paintKey){paintKey=p;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#071319';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(left,top);ctx.beginPath();ctx.rect(0,0,pw,ph);ctx.clip();if(ph>=95&&pw>=120)render(stage,pw,ph);else{layoutWidth=pw;label('Rotate for more room',pw/2,ph/2,11,'center')}ctx.restore()}
 requestAnimationFrame(tick);
}requestAnimationFrame(tick);
})();
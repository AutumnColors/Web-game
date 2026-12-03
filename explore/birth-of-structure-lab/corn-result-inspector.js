/* Independent reconstruction inspection: all view changes are display-only;
 * selected correspondences are explicit hypotheses, never inferred from a seam. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CornResultInspector=api;})(globalThis,function(){
'use strict';
function geometry(D,frames,placements,split,parity){
 return frames.map((f,i)=>{const p=placements[i];return {f,p,side:i,half:split?1:0,parity:split?(i===0?!parity:parity):(i===1&&parity),offset:[0,0]};});
}
function forward(D,s,q){
 const v=D.forward(s.f,...q,s.parity);if(!v||(s.half&&v.t< -1e-10))return null;
 return [(s.side?1:-1)*(v.d*s.p.scale+s.p.gap/2)+s.offset[0],v.t+s.p.shift+s.offset[1]];
}
function inverse(D,s,x,y){return D.displayToSource(s.f,s.p,x-s.offset[0],y-s.offset[1],s.parity,s.half);}
function bounds(sides){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(const s of sides){const p=s.p,x=(s.side?1:-1)*p.gap/2+s.offset[0],u=x+(s.side?1:-1)*p.length,y=p.shift+s.offset[1];x0=Math.min(x0,x,u);x1=Math.max(x1,x,u);y0=Math.min(y0,y-(s.half?0:s.f.width));y1=Math.max(y1,y+s.f.width);}
 return {x0,x1,y0,y1};
}
function alignPair(D,sides,pair){
 if(!pair[0]||!pair[1])return false;
 const a=forward(D,sides[0],pair[0]),b=forward(D,sides[1],pair[1]);if(!a||!b)return false;
 // Keep left fixed; translate right. The equality is by construction.
 sides[1].offset[0]+=a[0]-b[0];sides[1].offset[1]+=a[1]-b[1];return true;
}
function open(opts){
 const {D,M,data:d,frames,placements,split,parity,potential,calibration}=opts,sides=geometry(D,frames,placements,split,parity);
 const dialog=document.createElement('dialog');dialog.id='corn-result-inspector';dialog.style.cssText='box-sizing:border-box;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:8px;border:0;background:#09171d;color:#dcebe8;font:13px system-ui;overflow:hidden';
 dialog.innerHTML='<div style="display:flex;height:100%;min-height:0;flex-direction:column;gap:6px"><div style="display:flex;align-items:center;justify-content:space-between"><b>Reconstruction viewer</b><button data-act="close">Close</button></div><div data-toolbar style="display:flex;gap:5px;flex-wrap:wrap"><button data-act="fit">Fit</button><button data-act="detail">Detail</button><button data-act="minus" aria-label="Zoom out">−</button><button data-act="plus" aria-label="Zoom in">+</button><button data-act="layers">Layers</button><button data-act="mark">Mark pair</button><button data-act="align" disabled>Align pair</button><button data-act="reset">Reset join</button></div><div data-layers hidden style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px"><label>Field <select data-field><option value="sensitivity">Sensitivity</option><option value="potential">Green potential</option><option value="none">None</option></select></label><label><input type="checkbox" data-layer="contours">Circles / levels</label><label><input type="checkbox" data-layer="rays">Rays</label><label><input type="checkbox" data-layer="stems">Stems</label><label><input type="checkbox" data-layer="axes" checked>Axes</label><label><input type="checkbox" data-layer="dots" checked>Dots</label><label><input type="checkbox" data-layer="left" checked>Left</label><label><input type="checkbox" data-layer="right" checked>Right</label></div><canvas data-view style="width:100%;flex:1;min-height:0;touch-action:none;display:block;background:#071319;border:1px solid #32474f;border-radius:8px"></canvas><div data-status style="min-height:34px;font-size:12px;line-height:1.3"></div><small>Drag / pinch to inspect. Overlapping regions alternate in tiles, never average. Hide either family in Layers.</small></div>';
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s),canvas=q('[data-view]'),ctx=canvas.getContext('2d'),status=q('[data-status]'),layers=q('[data-layers]'),field=q('[data-field]'),pair=opts.state?.pair?.slice()??[null,null];field.value=opts.state?.field??opts.field??'sensitivity';layers.style.display='none';
 for(const el of dialog.querySelectorAll('button'))el.style.cssText='color:inherit;background:#14242d;border:1px solid #78909a;border-radius:20px;padding:7px 11px;font-size:12px;min-height:34px';
 let detail=opts.state?.detail??true,zoom=opts.state?.zoom??1,pan=opts.state?.pan?.slice()??[0,0],mark=-1,aligned=!!opts.state?.aligned,queued=false,closed=false,cal=null,view=null;
 if(opts.state?.offsets)sides.forEach((s,i)=>s.offset=opts.state.offsets[i].slice());for(const el of dialog.querySelectorAll('[data-layer]'))if(opts.state?.layers&&el.dataset.layer in opts.state.layers)el.checked=opts.state.layers[el.dataset.layer];
 const colors=['#60a5fa','#c084fc'],enabled=k=>q('[data-layer="'+k+'"]').checked;
 const images={};for(const [k,img] of [['sensitivity',d.image],['potential',potential?.image]])if(img)images[k]={W:img.width,H:img.height,rgba:img.getContext('2d').getImageData(0,0,img.width,img.height).data};
 function schedule(){if(!queued&&!closed){queued=true;requestAnimationFrame(draw);}}
 function makeView(w,h){const b=bounds(sides),dx=Math.max(1e-9,b.x1-b.x0),dy=Math.max(1e-9,b.y1-b.y0),sx=Math.min((w-22)/dx,(h-22)/dy),sy=detail?Math.max(sx,(h-28)/dy):sx;return {w,h,sx:sx*zoom,sy:sy*zoom,cx:(b.x0+b.x1)/2,cy:(b.y0+b.y1)/2};}
 function screen(x,y){return [view.w/2+pan[0]+(x-view.cx)*view.sx,view.h/2+pan[1]-(y-view.cy)*view.sy];}
 function world(x,y){return [(x-view.w/2-pan[0])/view.sx+view.cx,-(y-view.h/2-pan[1])/view.sy+view.cy];}
 function path(a,b,col,width=1){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
 function dot(p,col,r=4){ctx.fillStyle=col;ctx.beginPath();ctx.arc(...p,r,0,2*Math.PI);ctx.fill();}
 function sourceLine(s,a,b,col){const x=forward(D,s,a),y=forward(D,s,b);if(x&&y)path(screen(...x),screen(...y),col);}
 function draw(){
  queued=false;if(closed)return;
  const rect=canvas.getBoundingClientRect(),w=Math.max(32,rect.width),h=Math.max(32,rect.height),scale=Math.min(1.5,window.devicePixelRatio||1,760/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));view=makeView(w,h);
  const W=canvas.width,H=canvas.height,im=ctx.createImageData(W,H),image=images[field.value],vis=sides.filter(s=>enabled(s.side?'right':'left'));
  if(image)for(let j=0;j<H;j++)for(let i=0;i<W;i++){const [x,y]=world((i+.5)*w/W,(j+.5)*h/H);let col=null;for(const s of vis){const p=inverse(D,s,x,y);if(!p)continue;const k=4*(Math.min(image.W-1,Math.floor(p[0]*image.W))+Math.min(image.H-1,Math.floor(p[1]*image.H))*image.W),c=image.rgba.subarray(k,k+4);if(!col||((Math.floor(i/5)+Math.floor(j/5))%2===1))col=c;}if(col)im.data.set(col,4*(j*W+i));}
  ctx.putImageData(im,0,0);ctx.setTransform(W/w,0,0,H/h,0,0);
  if((enabled('contours')||enabled('rays'))&&!cal&&calibration)cal=calibration();
  for(const s of vis){
   if(enabled('contours')&&cal)for(const c of cal.contours)for(const [a,b] of c.segments)sourceLine(s,a,b,'#79e9a6');
   if(enabled('rays')&&cal)for(const ray of cal.rays)for(const part of ray.paths)for(let j=1;j<part.length;j++)sourceLine(s,part[j-1],part[j],'#ffc66c');
   if(enabled('stems')){const r=d.ridge;for(const [i,j] of r.edges){const a=[(i%r.W+.5)/r.W,(Math.floor(i/r.W)+.5)/r.H],b=[(j%r.W+.5)/r.W,(Math.floor(j/r.W)+.5)/r.H];sourceLine(s,a,b,colors[s.side]);}}
   if(enabled('axes')){const a=forward(D,s,[s.f.start.x,s.f.start.y]),b=forward(D,s,[s.f.end.x,s.f.end.y]);if(a&&b)path(screen(...a),screen(...b),colors[s.side],2);}
   if(enabled('dots')){for(const p of [s.f.start,s.f.end,...(opts.anchors??[])]){const a=forward(D,s,[p.x,p.y]);if(a)dot(screen(...a),colors[s.side],3);}if(enabled('stems'))for(const n of d.ridge.nodes){if(n.degree===2)continue;const a=forward(D,s,[n.x,n.y]);if(a)dot(screen(...a),colors[s.side],1.6);}}
  }
  const a=pair[0]&&forward(D,sides[0],pair[0]),b=pair[1]&&forward(D,sides[1],pair[1]);if(enabled('dots')){if(a&&b){ctx.setLineDash([4,4]);path(screen(...a),screen(...b),'#fbbf24',1.5);ctx.setLineDash([]);}if(a&&enabled('left'))dot(screen(...a),'#60a5fa',6);if(b&&enabled('right')){const p=screen(...b);ctx.strokeStyle='#e0b2ff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(...p,7,0,2*Math.PI);ctx.stroke();}}
  const fmt=x=>Number.isFinite(x)?x.toExponential(3):'—';
  let info=detail?'Detail: display-only vertical stretch':'Fit: equal chart units';info+=' · zoom '+zoom.toFixed(1)+'×';
  if(mark>=0)info+=' · tap '+(mark?'RIGHT':'LEFT')+' family';
  else if(a&&b){const A=M.chartToZ(d,...pair[0]),B=M.chartToZ(d,...pair[1]),gap=Math.hypot(A[0]-B[0],A[1]-B[1]);let best=null;for(const n of [1,2,4,8,16,32,64,128])for(const [u,v] of [[A,B],[B,A]]){const z=M.returnOrbit(u,d.c,n);if(z){const e=Math.hypot(z[0]-v[0],z[1]-v[1]);if(!best||e<best.e)best={n,e};}}info+=' · source gap '+fmt(gap)+(best?' · best sampled return '+best.n+': '+fmt(best.e):'')+(aligned?' · display aligned (hypothesis)':'');}
  else info+=split?' · shared cut tip is not a measured connection':' · no correspondence selected';
  status.textContent=info;dialog.dataset.zoom=String(zoom);dialog.dataset.mark=String(mark);dialog.dataset.aligned=String(aligned);dialog.dataset.pair=String(pair.filter(Boolean).length);
  q('[data-act="align"]').disabled=!a||!b;
 }
 function zoomAt(f,x,y){if(!view)return;const z=Math.max(.25,Math.min(64,zoom*f)),k=z/zoom;pan=[x-view.w/2-(x-view.w/2-pan[0])*k,y-view.h/2-(y-view.h/2-pan[1])*k];zoom=z;schedule();}
 const pointers=new Map();let moved=false;
 const local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,local(e));if(pointers.size===1)moved=false;else moved=true;};
 canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),p=local(e);if(pointers.size===1){if(Math.hypot(p[0]-old[0],p[1]-old[1])>1)moved=true;if(mark<0){pan[0]+=p[0]-old[0];pan[1]+=p[1]-old[1];schedule();}}else if(pointers.size===2){const other=[...pointers].find(([id])=>id!==e.pointerId)[1],a=Math.hypot(old[0]-other[0],old[1]-other[1]),b=Math.hypot(p[0]-other[0],p[1]-other[1]);if(a>2)zoomAt(b/a,(p[0]+other[0])/2,(p[1]+other[1])/2);moved=true;}pointers.set(e.pointerId,p);};
 canvas.onpointerup=e=>{if(mark>=0&&!moved&&pointers.size===1&&view){const xy=world(...local(e)),v=inverse(D,sides[mark],...xy);if(v){pair[mark]=v;mark=mark===0?1:-1;aligned=false;schedule();}}pointers.delete(e.pointerId);};canvas.onpointercancel=e=>pointers.delete(e.pointerId);
 canvas.onwheel=e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.002),...local(e));};
 const act=(k,fn)=>q('[data-act="'+k+'"]').onclick=fn,fit=()=>{zoom=1;pan=[0,0];schedule();};
 act('close',()=>dialog.close());act('fit',()=>{detail=false;fit()});act('detail',()=>{detail=true;fit()});act('plus',()=>{if(view)zoomAt(1.5,view.w/2,view.h/2)});act('minus',()=>{if(view)zoomAt(1/1.5,view.w/2,view.h/2)});act('layers',()=>{layers.hidden=!layers.hidden;layers.style.display=layers.hidden?'none':'flex';schedule()});act('mark',()=>{mark=mark>=0?-1:0;pair[0]=pair[1]=null;schedule()});act('align',()=>{if(alignPair(D,sides,pair)){aligned=true;fit();}});act('reset',()=>{sides.forEach(s=>s.offset=[0,0]);pair[0]=pair[1]=null;mark=-1;aligned=false;fit()});
 field.onchange=schedule;for(const el of dialog.querySelectorAll('[data-layer]'))el.onchange=schedule;
 const ro=new ResizeObserver(schedule);ro.observe(canvas);dialog.addEventListener('close',()=>{closed=true;ro.disconnect();if(opts.state)Object.assign(opts.state,{pair:pair.slice(),offsets:sides.map(s=>s.offset.slice()),aligned,detail,zoom,pan:pan.slice(),field:field.value,layers:Object.fromEntries([...dialog.querySelectorAll('[data-layer]')].map(el=>[el.dataset.layer,el.checked]))});dialog.remove();},{once:true});dialog.showModal();schedule();return dialog;
}
return {geometry,forward,inverse,bounds,alignPair,open};
});

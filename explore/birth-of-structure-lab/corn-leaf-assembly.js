/* Corn leaf assembly: transport actual sampled chart strips; no symmetry fitting. */
(function(root,factory){const C=factory();if(typeof module==='object'&&module.exports)module.exports=C;else{root.CornLeafAssembly=C;C.mount();}})(globalThis,function(){
'use strict';
const names=['Source / traces','Match tips','Reflect at P','Conjugate / swap','Merge inner stems','Join seed at P','Inspect seam'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function trace(p){return p.slice().filter(q=>q.every(Number.isFinite)&&q.every(v=>v>=0&&v<=1)).sort((a,b)=>a[1]-b[1]).filter((q,i,a)=>i===a.length-1||q[1]!==a[i+1][1]);}
function at(p,y){if(p.length<2||y<p[0][1]-1e-9||y>p.at(-1)[1]+1e-9)return null;for(let i=1;i<p.length;i++)if(y<=p[i][1]){const a=p[i-1],b=p[i];return a[0]+(b[0]-a[0])*clamp((y-a[1])/(b[1]-a[1]),0,1);}return p.at(-1)[0];}
function forward(q,p,P,stage,seedTip,side,opening=0){
 const x=at(p,q[1]);if(x===null)return null;
 const end=p.at(-1),seed=side===0;
 if(stage===0||seed)return q.slice();
 const dx=q[0]-x,stem=x-end[0],dy=q[1]-end[1];
 let u=P[0]+stem+dx,v=P[1]+dy;
 if(stage>=2)v=P[1]-dy;
 if(stage>=3)u=P[0]-stem-dx;
 if(stage>=4)u=P[0]-dx;
 if(stage>=5){u+=seedTip[0]-P[0];v+=seedTip[1]-P[1];}
 // A reversible transverse dilation, not a fabricated bridge. Axis stays fixed.
 if(stage===6){const a=Math.exp(-Math.abs(dy)*18);u=seedTip[0]-dx*(1+opening*a);}
 return [u,v];
}
const presets=()=>({traces:[[[.66,.49],[.62,.62],[.58,.72]],[[.65,.49],[.53,.63],[.41,.83]],[[.65,.49],[.68,.65],[.67,.85]]],P:[.58,.87],width:[.065,.13,.13],stage:0,opening:0,visible:[true,true,true],axes:true,field:true});
let saved=null,lastKey='';
function open(d){
 if(document.getElementById('corn-leaf-assembly'))return;
 const key=[d.c,d.a,d.logOuter,d.logSpan,d.W,d.H].join(':');if(key!==lastKey){saved=presets();lastKey=key;}
 const s=saved,dlg=document.createElement('dialog');dlg.id='corn-leaf-assembly';
 dlg.style.cssText='width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:0;box-sizing:border-box;padding:8px;background:#09171d;color:#e2f0e8;font:13px system-ui;overflow:hidden';
 dlg.innerHTML='<div style="height:100%;display:flex;flex-direction:column;gap:6px;min-height:0"><div style="display:flex;justify-content:space-between;align-items:center"><b>Leaf assembly</b><button data-act="close">Close</button></div><div data-title style="font-weight:600"></div><div data-tools style="display:flex;gap:4px;flex-wrap:wrap"><button data-act="back">← Back</button><button data-act="next">Next →</button><button data-act="fit">Fit</button><button data-act="minus">−</button><button data-act="plus">+</button><button data-act="layers">Layers</button></div><div data-edit style="display:flex;gap:4px;flex-wrap:wrap"><select data-target aria-label="Trace"><option value="0">Seed stem</option><option value="1">Blue stem</option><option value="2">Pink stem</option><option value="3">Matching P</option></select><button data-act="clear">Clear trace</button><button data-act="undo">Undo</button><button data-act="preset">Reference guides</button><label style="width:100%">Strip width <input data-width type="range" min=".01" max=".35" step=".005" style="width:65%"></label></div><div data-layers hidden><label><input type="checkbox" data-vis="0" checked> Seed</label> <label><input type="checkbox" data-vis="1" checked> Blue</label> <label><input type="checkbox" data-vis="2" checked> Pink</label> <label><input type="checkbox" data-axes checked> Stems</label> <label><input type="checkbox" data-field checked> Field</label></div><canvas data-view style="width:100%;flex:1;min-height:0;touch-action:none;background:#06120f;border-radius:8px"></canvas><label data-seam hidden>Local seam dilation <input type="range" min="0" max="1" step=".02" data-opening style="width:65%"></label><div data-status style="font-size:12px;min-height:30px"></div></div>';
 document.body.append(dlg);const q=x=>dlg.querySelector(x),cv=q('[data-view]'),ctx=cv.getContext('2d'),target=q('[data-target]'),colors=['#7ee2a1','#69b5ff','#f3a1d2'];
 for(const b of dlg.querySelectorAll('button,select'))b.style.cssText='background:#14262c;color:inherit;border:1px solid #557078;border-radius:14px;padding:7px 9px;font:12px system-ui';
 const rasters=colors.map((_,k)=>{const c=document.createElement('canvas');c.width=d.W;c.height=d.H;const g=c.getContext('2d'),im=g.createImageData(d.W,d.H);for(let i=0;i<d.rgba.length;i+=4){const v=Math.max(d.rgba[i],d.rgba[i+1],d.rgba[i+2]);im.data[i]=k===0?d.rgba[i]:Math.round(v*(k===1?.33:1));im.data[i+1]=k===0?d.rgba[i+1]:Math.round(v*(k===1?.72:.43));im.data[i+2]=k===0?d.rgba[i+2]:Math.round(v*(k===1?1:.78));im.data[i+3]=255;}g.putImageData(im,0,0);return c;});
 let zoom=1,pan=[0,0],view=null,queued=false,closed=false,history=[],pointers=new Map(),moved=false;
 const remember=()=>history.push(JSON.stringify(s));
 const ready=()=>s.traces.every(t=>trace(t).length>=2)&&s.P;
 const fit=()=>{zoom=1;pan=[0,0];schedule()};
 function schedule(){if(!queued&&!closed){queued=true;requestAnimationFrame(draw)}}
 function draw(){queued=false;if(closed)return;const r=cv.getBoundingClientRect(),w=Math.max(10,r.width),h=Math.max(10,r.height),ratio=Math.min(1.5,devicePixelRatio||1);cv.width=Math.round(w*ratio);cv.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#06120f';ctx.fillRect(0,0,w,h);
 const st=s.stage,tr=s.traces.map(trace),tip=tr[0].at(-1),P=s.P,pts=[];
 function map(q,k){return forward(q,tr[k],P,st,tip,k,s.opening);}
 if(st===0)pts.push([0,0],[1,1]);else for(let k=0;k<3;k++){if(!s.visible[k])continue;for(const [x,y] of tr[k])for(const dx of k===0?[-s.width[k],s.width[k]]:k===1?[-s.width[k],0]:[0,s.width[k]]){const z=map([x+dx,y],k);if(z)pts.push(z);}}
 if(!pts.length)pts.push([0,0],[1,1]);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),a=d.W/d.H;
 const k=Math.min((w-24)/Math.max(.01,(x1-x0)*a),(h-24)/Math.max(.01,y1-y0))*zoom;
 view={x:(x0+x1)/2,y:(y0+y1)/2,k,a,w,h};
 const screen=([x,y])=>[w/2+pan[0]+(x-view.x)*k*a,h/2+pan[1]+(y-view.y)*k];
 const line=(p,col,width=1)=>{if(!p.length)return;ctx.strokeStyle=col;ctx.lineWidth=width;ctx.beginPath();p.forEach((z,i)=>i?ctx.lineTo(...screen(z)):ctx.moveTo(...screen(z)));ctx.stroke();};
 const dot=(p,col,r=4)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(...screen(p),r,0,2*Math.PI);ctx.fill();};
 if(st===0&&s.field){const a=screen([0,0]),b=screen([1,1]);ctx.drawImage(rasters[0],a[0],a[1],b[0]-a[0],b[1]-a[1]);}
 for(let i=0;i<3;i++){const t=tr[i];if(!s.visible[i]||t.length<2)continue;
 if(st>0&&s.field){const ya=Math.max(0,Math.floor(t[0][1]*d.H)),yb=Math.min(d.H,Math.ceil(t.at(-1)[1]*d.H));
 // Each row transports its original samples; left/right strips use only one side of their stem.
 for(let j=ya;j<yb;j++){const y=(j+.5)/d.H,x=at(t,y);if(x===null)continue;
 const l=clamp(x-(i===2?0:s.width[i]),0,1),r=clamp(x+(i===1?0:s.width[i]),0,1);if(r<=l)continue;
 const A=screen(map([l,y],i)),B=screen(map([r,y],i)),hh=Math.max(.65,k/d.H+.25);
 ctx.save();ctx.translate(A[0],A[1]-hh/2);if(B[0]<A[0])ctx.scale(-1,1);ctx.drawImage(rasters[i],l*d.W,j,(r-l)*d.W,1,0,0,Math.abs(B[0]-A[0]),hh);ctx.restore();
 }}
 if(s.axes){line(t.map(p=>map(p,i)),colors[i],2);for(const p of t)dot(map(p,i),colors[i],st===0?4:2);}
 if(st===0){ctx.setLineDash([4,4]);for(const dx of i===0?[-s.width[i],s.width[i]]:i===1?[-s.width[i]]:[s.width[i]])line(t.map(([x,y])=>[clamp(x+dx,0,1),y]),colors[i]);ctx.setLineDash([]);}
 }
 if(P){const p=st>=5?tip:P;if(p){dot(p,'#f9c75c',5);const v=screen(p);ctx.fillStyle='#f9c75c';ctx.font='12px system-ui';ctx.fillText('P',v[0]+8,v[1]-5);}}
 q('[data-title]').textContent=(st+1)+' / '+names.length+' · '+names[st];q('[data-edit]').style.display=st===0?'flex':'none';q('[data-seam]').hidden=st!==6;q('[data-act="back"]').disabled=st===0;q('[data-act="next"]').disabled=st===6||!ready();q('[data-width]').disabled=+target.value===3;q('[data-width]').value=s.width[+target.value]??.1;q('[data-opening]').value=s.opening;
 q('[data-status]').textContent=['Reference guides are approximate. Clear a stem and tap its actual inner line, root to tip. P is a selected matching point, not a certified accumulation point.','Translate both complete side strips to P. No bending.','Reflect only side strips across the horizontal through P.','Exchange sides by vertical chart reflection. Pink left, blue right.','Transport the inner stems onto one line; keep the unequal outward branches.','Move the joined side strips to the seed tip. The seed is unchanged; no inferred seam equality.','Optional transverse dilation of sampled side strips near P; no invented bridge or forced symmetry.'][st];
 dlg.dataset.stage=String(st);
 }
 const loc=e=>{const b=cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 function zoomAt(f,p){if(!view)return;const z=clamp(zoom*f,.25,40),m=z/zoom;pan=[p[0]-view.w/2-(p[0]-view.w/2-pan[0])*m,p[1]-view.h/2-(p[1]-view.h/2-pan[1])*m];zoom=z;schedule();}
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,loc(e));if(pointers.size===1)moved=false;else moved=true;};
 cv.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),p=loc(e);if(pointers.size===2){const o=[...pointers].find(([id])=>id!==e.pointerId)[1],a=Math.hypot(old[0]-o[0],old[1]-o[1]),b=Math.hypot(p[0]-o[0],p[1]-o[1]);if(a>2)zoomAt(b/a,[(p[0]+o[0])/2,(p[1]+o[1])/2]);moved=true;}else if(Math.hypot(p[0]-old[0],p[1]-old[1])>2||moved){moved=true;pan[0]+=p[0]-old[0];pan[1]+=p[1]-old[1];schedule();}pointers.set(e.pointerId,p);};
 cv.onpointerup=e=>{if(!moved&&pointers.size===1&&s.stage===0&&view){const p=loc(e),v=[view.x+(p[0]-view.w/2-pan[0])/(view.k*view.a),view.y+(p[1]-view.h/2-pan[1])/view.k];if(v.every(x=>x>=0&&x<=1)){remember();const i=+target.value;if(i===3)s.P=v;else{s.traces[i].push(v);s.traces[i]=trace(s.traces[i]);}schedule();}}pointers.delete(e.pointerId);};cv.onpointercancel=e=>pointers.delete(e.pointerId);cv.onwheel=e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.002),loc(e));};
 const act=(k,fn)=>q('[data-act="'+k+'"]').onclick=fn;
 act('close',()=>dlg.close());act('back',()=>{s.stage=Math.max(0,s.stage-1);fit()});act('next',()=>{if(ready()){s.stage=Math.min(6,s.stage+1);fit()}});act('fit',fit);act('plus',()=>view&&zoomAt(1.4,[view.w/2,view.h/2]));act('minus',()=>view&&zoomAt(1/1.4,[view.w/2,view.h/2]));act('layers',()=>{q('[data-layers]').hidden=!q('[data-layers]').hidden;});act('clear',()=>{remember();const i=+target.value;if(i===3)s.P=null;else s.traces[i]=[];schedule()});act('undo',()=>{if(history.length){Object.assign(s,JSON.parse(history.pop()));schedule()}});act('preset',()=>{remember();Object.assign(s,presets());sync();fit()});
 function sync(){for(const e of dlg.querySelectorAll('[data-vis]'))e.checked=s.visible[+e.dataset.vis];q('[data-axes]').checked=s.axes;q('[data-field]').checked=s.field;}
 sync();target.onchange=schedule;q('[data-width]').oninput=e=>{s.width[+target.value]=+e.target.value;schedule()};q('[data-opening]').oninput=e=>{s.opening=+e.target.value;schedule()};for(const e of dlg.querySelectorAll('[data-vis]'))e.onchange=()=>{s.visible[+e.dataset.vis]=e.checked;schedule()};q('[data-axes]').onchange=e=>{s.axes=e.target.checked;schedule()};q('[data-field]').onchange=e=>{s.field=e.target.checked;schedule()};
 const ro=new ResizeObserver(schedule);ro.observe(cv);dlg.addEventListener('close',()=>{closed=true;ro.disconnect();dlg.remove()},{once:true});dlg.showModal();schedule();
}
function mount(){function launch(legacy=false){const F=window.FractalLab;try{if(!F.settled()||!base||base.job!==cur.id||!base.imgs?.[0]||!base.logPolar||!base.ring||base.bottcher||F.cfg.logDomain==='circular'||F.cfg.fractal!=='julia'||F.cfg.mode!=='sens')throw Error('Use a settled rectangular log-polar Julia sensitivity view');if(!legacy&&window.CornLRAssembly){const snapshot=window.birthCornLRSource?.();if(snapshot){window.CornLRAssembly.open(snapshot);return;}}const b=base,c=document.createElement('canvas');c.width=b.W;c.height=b.H;const g=c.getContext('2d');g.drawImage(b.imgs[0],0,0,b.W,b.H);const snapshot={W:b.W,H:b.H,rgba:g.getImageData(0,0,b.W,b.H).data,T:b.T?.slice(),S:b.S?.slice(),c:F.cfg.seed.re,a:b.a,angleSpan:b.logAngleSpan,logOuter:b.logOuter,logSpan:b.logSpan,maxIt:b.maxIt};if(!legacy&&window.CornLRAssembly)window.CornLRAssembly.open(snapshot);else open(snapshot);}catch(e){F?.toast(e.message,4500);}}
 for(const id of ['corn-valley-info','corn-reconstruction-controls']){const host=document.getElementById(id);if(!host)continue;const b=document.createElement('button');b.type='button';b.className='pill small';b.textContent='Leaf assembly';b.style.cssText='font-size:11px;padding:5px 8px;min-height:33px';b.onclick=()=>launch(false);host.append(b);if(id==='corn-valley-info'){const old=b.cloneNode(true);old.textContent='Point assembly (old)';old.onclick=()=>launch(true);host.append(old);}}
}
return {trace,at,forward,presets,mount,open,names};
});

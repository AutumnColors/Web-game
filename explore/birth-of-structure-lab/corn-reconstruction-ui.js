/* Reconstruction observer: preserves the live renderer's sampled field, then
 * changes coordinates on that field. No invented branch paths or forced seam. */
(()=>{
'use strict';
const M=window.CornReconstruction,F=window.FractalLab,viewer=document.getElementById('c');
if(M?.version!==3){F.toast('Reconstruction update: reload the page to synchronize scripts');return;}
const Leaf=window.CornLeafProjection;let leafState=null,leafRect=null;
const calibration=window.CornPotentialCalibration;let calData=null,calSource=null,calMode='off',calOverride=false;
const canvas=document.createElement('canvas');canvas.id='corn-reconstruction-view';
canvas.style.cssText='position:fixed;z-index:3;pointer-events:none;display:none';document.body.append(canvas);
const controls=document.createElement('div');controls.id='corn-reconstruction-controls';
controls.style.cssText='position:fixed;z-index:10;display:none;gap:4px;align-items:center;justify-content:center;flex-wrap:wrap;color:white;font:11px system-ui;box-sizing:border-box';
controls.innerHTML='<button class="pill small" type="button" data-recon-view>Field + stems</button><button class="pill small" type="button" data-recon-side>Both sides</button><button class="pill small" type="button" data-recon-transform>Reflect + conjugate</button><button class="pill small" type="button" data-recon-links>Return matches</button><button class="pill small" type="button" data-recon-layout>Joined</button><button class="pill small" type="button" data-recon-clear>Clear anchors</button><label data-recon-axis style="display:flex;align-items:center;gap:4px">Axis <input aria-label="Valley axis offset" type="range" min="-35" max="35" step="1" value="0" style="width:86px"></label><label data-recon-filter style="display:flex;align-items:center;gap:4px">Filter <input aria-label="Stem filter strength" type="range" min="55" max="92" step="1" value="74" style="width:86px"></label>';
const calBtn=document.createElement('button');calBtn.className='pill small';calBtn.type='button';calBtn.textContent='Calibration: off';calBtn.hidden=true;controls.append(calBtn);calBtn.onclick=()=>{const modes=['off','both','circles','rays'];calMode=modes[(modes.indexOf(calMode)+1)%4];calOverride=true;dirty();};
const leafButtons={};for(const [id,title] of [['slot','Leaf A'],['candidate','Next candidate'],['manual','Trace manually'],['clear','Clear leaf'],['field','Sensitivity on']]){const b=document.createElement('button');b.className='pill small';b.type='button';b.textContent=title;b.dataset.leafControl=id;b.hidden=true;controls.append(b);leafButtons[id]=b;}
document.body.append(controls);
const viewBtn=controls.querySelector('[data-recon-view]'),sideBtn=controls.querySelector('[data-recon-side]'),trBtn=controls.querySelector('[data-recon-transform]'),linksBtn=controls.querySelector('[data-recon-links]'),layoutBtn=controls.querySelector('[data-recon-layout]'),clearBtn=controls.querySelector('[data-recon-clear]'),axisLabel=controls.querySelector('[data-recon-axis]'),filterLabel=controls.querySelector('[data-recon-filter]'),axisInput=axisLabel.querySelector('input'),filterInput=filterLabel.querySelector('input');
for(const b of controls.querySelectorAll('button'))b.style.cssText='font-size:11px;padding:5px 8px;min-height:33px;white-space:nowrap';
const ctx=canvas.getContext('2d');let source=null,data=null,matches=null,delta=null,gamma=null,key='',paintKey='',error='',revision=0,layoutWidth=1,activeStage='',view='both',side='both',transformOverride=null,showLinks=true,offset=0,strength=.74,pins=[],comparisonOverlay=false,rawRect=null;
const color=['#45e2ae','#c0a5ff'],labels=M.labels;
const modes=['both','field','stems'],sides=['both','left','right'],transforms=['none','reflect','conjugate','both'];
function syncControls(stage=activeStage){viewBtn.textContent={both:'Field + stems',field:'Full field',stems:'Stems only'}[view];sideBtn.textContent={both:'Both sides',left:'Left only',right:'Right only'}[side];linksBtn.textContent=showLinks?'Return matches':'Links off';layoutBtn.textContent=comparisonOverlay?'Overlay':'Joined';clearBtn.disabled=pins.length===0;
  const o=options(stage);trBtn.textContent=o.reflect?(o.conjugate?'Reflect + conjugate':'Reflect only'):(o.conjugate?'Conjugate only':'No transform');}
function dirty(){revision++;paintKey='';syncControls();canvas.dataset.pendingRevision=String(revision)}
viewBtn.onclick=()=>{view=modes[(modes.indexOf(view)+1)%modes.length];dirty()};
sideBtn.onclick=()=>{side=sides[(sides.indexOf(side)+1)%sides.length];dirty()};
trBtn.onclick=()=>{const v=transformOverride??(activeStage==='reflect'?'reflect':activeStage==='conjugate'||['normalize','connect','residual','gamma'].includes(activeStage)?'both':'none');transformOverride=transforms[(transforms.indexOf(v)+1)%transforms.length];dirty()};
linksBtn.onclick=()=>{showLinks=!showLinks;dirty()};
layoutBtn.onclick=()=>{comparisonOverlay=!comparisonOverlay;dirty()};
clearBtn.onclick=()=>{pins=[];rebuild()};
canvas.addEventListener('pointerdown',e=>{if(activeStage!=='anchor'||!rawRect||!data||document.body.classList.contains('clean-view'))return;const b=canvas.getBoundingClientRect(),p=rawRect,x=(e.clientX-b.left-p.x)/p.w,y=(e.clientY-b.top-p.y)/p.h;if(x<0||x>1||y<0||y>1)return;e.preventDefault();pins=pins.filter(q=>Math.abs(q.y-y)>.035);pins.push({x,y});pins.sort((a,b)=>a.y-b.y);rebuild()});
axisInput.oninput=()=>{offset=Number(axisInput.value)/100;rebuild()};
filterInput.oninput=()=>{strength=Number(filterInput.value)/100;rebuild()};
function capture(alphaMagnitude){
 if(!F.settled()||typeof base==='undefined'||!base||base.job!==cur.id||!base.T||!base.imgs?.[0])throw Error('Waiting for the settled native Julia field');
 const L=base,cfg=F.cfg;
 if(!L.logPolar||!L.ring||L.bottcher||cfg.logDomain==='circular'||cfg.juliaPower!==2||cfg.seed.im!==0||Math.hypot(L.cx,L.cy)>1e-12)throw Error('Use rectangular log-polar coordinates around zero');
 const copy=document.createElement('canvas');copy.width=L.W;copy.height=L.H;const g=copy.getContext('2d');g.drawImage(L.imgs[0],0,0,L.W,L.H);
 return {W:L.W,H:L.H,T:L.T.slice(),F:L.F?.slice(),S:L.S?.slice(),rgba:g.getImageData(0,0,L.W,L.H).data,image:copy,a:L.a,angleSpan:L.logAngleSpan,logOuter:L.logOuter,logSpan:L.logSpan,alphaMagnitude,c:cfg.seed.re,maxIt:L.maxIt,mode:cfg.mode,sourceName:L.S?'Orbit sensitivity':'Smooth escape index',contours:!!cfg.contours};
}
function rebuild(){
 if(!source)return;error='';try{data=M.build(source,{offset,strength,pins});matches=null;delta=null;gamma=null}catch(e){error=e.message;data=null}dirty();
}
function reset(){leafState=leafRect=null;calData=calSource=null;calMode='off';calOverride=false;source=data=matches=delta=gamma=null;key=paintKey=error='';offset=0;strength=.74;pins=[];comparisonOverlay=false;rawRect=null;view='both';side='both';transformOverride=null;showLinks=true;axisInput.value='0';filterInput.value='74';}
function label(t,x,y,size=12,align='center',ink='#dcebe8',maxWidth){
 ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=ink;ctx.fillText(t,x,y,Math.max(1,maxWidth??(align==='center'?2*Math.min(x,layoutWidth-x):align==='right'?x-3:layoutWidth-x-3)));
}
function line(a,b,ink,width=1,opacity=1,dash=[]){ctx.save();ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.restore()}
function path(points,ink,width=1,opacity=1,dash=[]){if(points.length<2)return;ctx.save();ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();ctx.restore()}
function dot(p,ink,r=2){ctx.fillStyle=ink;ctx.beginPath();ctx.arc(p[0],p[1],r,0,2*Math.PI);ctx.fill()}
function box(x,y,w,h){ctx.strokeStyle='#9ab8b34d';ctx.strokeRect(x,y,w,h)}
function options(stage,overlay=false){
 const def=stage==='reflect'?'reflect':['conjugate','normalize','connect','residual','gamma'].includes(stage)?'both':'none',tr=transformOverride??def;
 return {reflect:tr==='reflect'||tr==='both',conjugate:tr==='conjugate'||tr==='both',normalize:['normalize','connect','residual','gamma'].includes(stage),overlay};
}
function allow(s){return side==='both'||(side==='left'?s===0:s===1)}
function stNode(d,n){return M.toST(d,n.x,n.y)}
function nodeSide(p){return p.t<0?0:1}
function drawRidges(d,project,bothColors=true){
 if(view==='field')return;const {nodes,edges}=d.ridge,points=new Map();
 for(const n of nodes){const st=stNode(d,n),s=nodeSide(st);if(allow(s))points.set(n.i,{p:project(st,s),s})}
 ctx.save();ctx.lineWidth=1.1;ctx.globalAlpha=view==='stems'?.9:.85;
 for(let s=0;s<2;s++){ctx.strokeStyle=bothColors?color[s]:'#f3e6a2';ctx.beginPath();for(const [i,j] of edges){const a=points.get(i),b=points.get(j);if(!a||!b||a.s!==s||b.s!==s)continue;ctx.moveTo(...a.p);ctx.lineTo(...b.p)}ctx.stroke()}
 ctx.restore();
}
// Inverse-map the original field at display resolution. Missing source points
// are transparent, never synthesized from the other family.
function raster(d,rect,sample,overlay=false,residual=false){
 const [x,y,w,h]=rect,W=Math.max(1,Math.min(1100,Math.round(w*1.5))),H=Math.max(1,Math.min(1200,Math.round(h*1.5)));
 const tmp=document.createElement('canvas');tmp.width=W;tmp.height=H;const g=tmp.getContext('2d'),im=g.createImageData(W,H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const vals=sample((i+.5)/W,(j+.5)/H),p=4*(j*W+i);let a=-1,b=-1;
  for(const v of vals){if(!residual&&!allow(v.side))continue;const k=M.at(d,...v.xy);if(k<0)continue;if(v.side===0)a=k;else b=k}
  if(residual){if(a<0||b<0)continue;const u=M.scalar(d,a),v=M.scalar(d,b),m=(d.T[a]===65535)!==(d.T[b]===65535),e=m?1:Math.abs(u-v)/Math.max(Math.hypot(u,v),1e-12);im.data.set([Math.round(30+220*e),Math.round(165-110*e),Math.round(135-65*e),255],p);continue}
  if(a<0&&b<0)continue;
  if(overlay){
   const brightness=k=>k<0?0:(.2126*d.rgba[k*4]+.7152*d.rgba[k*4+1]+.0722*d.rgba[k*4+2])/255;
   const A=brightness(a),B=brightness(b);im.data.set([Math.round(40*A+175*B),Math.round(215*A+75*B),Math.round(160*A+225*B),255],p);
  }else{
   const k=a>=0?a:b;im.data.set(d.rgba.subarray(4*k,4*k+4),p);
  }
 }
 g.putImageData(im,0,0);ctx.save();ctx.globalAlpha=(view==='both'&&!residual)?(overlay?.68:.82):1;ctx.imageSmoothingEnabled=true;ctx.drawImage(tmp,x,y,w,h);ctx.restore();
}
function drawCalibration(d,project,rect){
 if(!window.cornPotentialMode||!calibration||calMode==='off')return;
 if(calSource!==source){calData=calibration.build(d,M.chartToZ,M.zToChart,typeof bottcherInverse==='function'?bottcherInverse:null);calSource=source;}
 if(!calData)return;const [x,y,w,h]=rect;
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 const convert=p=>{const st=M.toST(d,...p),s=nodeSide(st);return allow(s)?{p:project(p,st,s),s}:null;};
 const draw=(a,b,ink)=>{const p=convert(a),q=convert(b);if(p&&q&&p.s===q.s)line(p.p,q.p,ink,1,.85);};
 if(calMode!=='rays')for(const contour of calData.contours)for(const [a,b] of contour.segments)draw(a,b,'#72f087');
 if(calMode!=='circles')for(const ray of calData.rays)for(const part of ray.paths)for(let i=1;i<part.length;i++)draw(part[i-1],part[i],'#ffcf76');
 ctx.restore();
 label('G = 2^k · '+calData.contours.length+' levels · '+calData.rays.length+'/'+calData.attempted+' rays visible',x+w/2,y+13,10,'center','#e4f3d8');
}
function original(d,w,h){
 const x=5,y=40,W=w-10,H=h-75;
 ctx.drawImage(d.image,x,y,W,H);box(x,y,W,H);drawCalibration(d,p=>[x+p[0]*W,y+p[1]*H],[x,y,W,H]);
 const pts=Array.from(d.axis,(a,j)=>[x+a*W,y+(j+.5)/d.axis.length*H]);
 path(pts,'#f8d56c',2,1,[5,3]);for(let j=0;j<pts.length;j+=32)dot(pts[j],'#f8d56c',2.2);
 for(const p of pins)dot([x+p.x*W,y+p.y*H],'#ffb44d',4);
 if(d.alphaGuided){const xx=x+d.alphaColumn*W;line([xx,y],[xx,y+H],'#5ee8d7',1,.65,[3,5]);label('α recurrence · '+((d.a+d.angleSpan*(d.alphaColumn-.5))*180/Math.PI).toFixed(1)+'° candidate',w/2,h-31,10);}
 label('Tap to refine the axis · '+pins.length+' anchors',w/2,h-15,11);
}
function unfolded(d,stage,w,h){
 const rect=[5,40,w-10,h-75],[x,y,W,H]=rect,T=d.angleSpan*Math.max(...Array.from(d.axis,a=>Math.max(a,1-a))),S=d.logSpan,gap=stage==='families'?.045:0;
 const project=p=>[x+W*(.5+(p.t/T)*(1-gap*2)/2+Math.sign(p.t)*gap),y+H*p.s/S];
 if(view!=='stems')raster(d,rect,(u,v)=>{const t=(u-.5-Math.sign(u-.5)*gap)/(1-gap*2)*2*T;if(gap&&Math.abs(u-.5)<gap)return [];return [{side:t<0?0:1,xy:M.fromST(d,v*S,t)}]});
 if(stage==='families')drawRidges(d,project);drawCalibration(d,(p,st)=>project(st),rect);
 line([x+W/2,y],[x+W/2,y+H],'#f8d56c',1,.9,[4,4]);box(x,y,W,H);
 label(stage==='families'?'Left family   |   Right family':'Straightened valley · original scalar field',w/2,h-18,11);
}
function joinedView(d,stage,w,h){
 const overlay=stage==='residual'||(stage==='connect'&&comparisonOverlay),o=options(stage,overlay),rect=[8,49,w-16,h-91],[x,y,W,H]=rect;
 const n=d.normalization,sp=d.logSpan,scale=o.normalize&&n.valid?n.ratio:{s:1,t:1};
 const extS=Math.max(sp,sp*scale.s),extT=d.angleSpan*Math.max(1,scale.t),isReflect=o.reflect&&!overlay;
 const s0=isReflect?-extS:-extS,s1=isReflect?extS:Math.max(.06*extS,sp-n.seam),t0=overlay||o.conjugate?0:-extT,t1=extT;
 const p2=(p,s)=>{const q=M.joined(d,p,s,o);return [x+W*(q.s-s0)/(s1-s0),y+H*(t1-q.t)/(t1-t0)]};
 if(view!=='stems'||stage==='residual')raster(d,rect,(u,v)=>{
  const p={s:s0+(s1-s0)*u,t:t1-(t1-t0)*v},vals=[];
  for(let s=0;s<2;s++){const q=M.inverseJoined(d,p,s,o);if(nodeSide(q)!==s)continue;vals.push({side:s,xy:M.fromST(d,q.s,q.t)})}return vals;
 },!isReflect&&o.conjugate,stage==='residual');
 if(stage!=='residual'){drawRidges(d,p2);drawCalibration(d,(p,st,s)=>p2(st,s),rect);}
 const seamX=x+W*(0-s0)/(s1-s0);if(seamX>=x&&seamX<=x+W)line([seamX,y],[seamX,y+H],'#e9d78f',1,.8,[4,4]);
 const axisY=y+H*t1/(t1-t0);if(axisY>=y&&axisY<=y+H)line([x,axisY],[x+W,axisY],'#c8d7cd',1,.45,[4,4]);
 if(stage==='connect'&&showLinks){
  matches??=M.correspondence(d);for(const h of matches.hits.slice(0,48)){const a=stNode(d,h.from),b=stNode(d,h.to),l=nodeSide(a),r=nodeSide(b);if(!allow(l)||!allow(r))continue;const p=p2(a,l),q=p2(b,r);line(p,q,'#f3da84',.85,.34,[3,3]);dot(p,color[l],1.7);dot(q,color[r],1.7)}
 }
 box(x,y,W,H);
 label(isReflect?'Right family ← seam → Left family':'Common inward cascade coordinate',w/2,40,11);
 if(stage==='connect'){matches??=M.correspondence(d);label(matches.hits.length+' return candidates · '+matches.checked+' nodes checked',w/2,h-24,11);label('Dashed links: image within 2.1 ridge-grid pixels',w/2,h-10,10)}
 else if(stage==='residual'){delta??=M.residual(d);label('RMS '+(delta.rms===null?'unresolved':(100*delta.rms).toFixed(1)+'%')+' · coverage '+Math.round(delta.coverage*100)+'%',w/2,h-24,11);label('Green = close · red = different · dark = unavailable',w/2,h-10,10)}
 else if(stage==='normalize')label(n.valid?'Measured scales: along '+n.ratio.s.toFixed(3)+' · across '+n.ratio.t.toFixed(3):'Insufficient structure for normalization',w/2,h-16,11);
 else label(stage==='conjugate'?'Conjugation uses the conjugate stem frame':'Cascade reflection reverses the depth coordinate',w/2,h-16,11);
}
function gammaView(d,w,h){
 gamma??=M.gamma(d.c);delta??=M.residual(d);
 label('Successive normalized return-map residuals',w/2,42,12);
 const rowH=Math.min(48,(h-126)/Math.max(1,gamma.length));
 for(let i=0;i<gamma.length;i++){const g=gamma[i],yy=68+i*rowH;label('Return '+g.n+' → '+2*g.n,9,yy,11,'left');label(g.ratio===null?'unresolved':g.ratio.toFixed(5),w-9,yy,12,'right');label('Shape residual '+(g.shapeError===null?'—':(100*g.shapeError).toFixed(1)+'%')+' · coverage '+Math.round(100*g.coverage)+'%',9,yy+15,10,'left','#97afad')}
 label('Exploratory ratios; no gamma fitted to the stems.',w/2,h-36,11);
 label('Not an eigenvalue identification or geometric proof.',w/2,h-20,10,'center','#a6b8b6');
}
function leafSession(d){
 if(!leafState){leafState={slot:0,leaves:[null,null],candidates:[],candidateIndex:-1,manual:false,field:true,cache:new Map(),data:d};}
 const l=leafState;if(l.data!==d||!l.candidatesInitialized){l.data=d;l.candidates=Leaf.candidateRegions(d.ridge);l.candidatesInitialized=true;l.cache.clear();}
 return l;
}
function leafUpdate(){if(leafState)leafState.cache.clear();dirty();}
function leafChoose(l,i){if(!l.candidates.length)return;l.candidateIndex=(i+l.candidates.length)%l.candidates.length;l.leaves[l.slot]=l.candidates[l.candidateIndex];l.manual=false;leafUpdate();}
leafButtons.slot.onclick=()=>{if(!leafState)return;leafState.slot=1-leafState.slot;leafState.manual=false;dirty();};
leafButtons.candidate.onclick=()=>{if(leafState)leafChoose(leafState,leafState.candidateIndex+1);};
leafButtons.manual.onclick=()=>{if(!leafState)return;leafState.manual=!leafState.manual;if(leafState.manual){leafState.leaves[leafState.slot]=null;}leafUpdate();};
leafButtons.clear.onclick=()=>{if(leafState){leafState.leaves[leafState.slot]=null;leafUpdate();}};
leafButtons.field.onclick=()=>{if(leafState){leafState.field=!leafState.field;dirty();}};
canvas.addEventListener('pointerdown',e=>{
 if(!window.cornPotentialMode||!Leaf?.stages.includes(activeStage)||!leafRect||!data||document.body.classList.contains('clean-view'))return;
 const b=canvas.getBoundingClientRect(),r=leafRect,p=[(e.clientX-b.left-r.x)/r.w,(e.clientY-b.top-r.y)/r.h];if(p.some(v=>v<0||v>1))return;e.preventDefault();
 const l=leafSession(data),old=l.leaves[l.slot];if(l.manual){l.leaves[l.slot]=old?Leaf.manual(old.root,[...old.boundary,p]):Leaf.manual(p,[]);}
 else if(l.candidates.length){let best=-1,dist=Infinity;for(let i=0;i<l.candidates.length;i++){const c=l.candidates[i],v=Math.min(...[c.root,...c.points].map(q=>Math.hypot(q[0]-p[0],q[1]-p[1])));if(v<dist){dist=v;best=i;}}if(best>=0&&dist<.07)leafChoose(l,best);else{l.manual=true;l.leaves[l.slot]=Leaf.manual(p,[]);}}
 else{l.manual=true;l.leaves[l.slot]=Leaf.manual(p,[]);}leafUpdate();
});
const leafColors=['#57ead0','#f0b66d'];
function leafObservation(d,l,slot,scale=1){const leaf=l.leaves[slot];if(!leaf)return null;const key=slot+':'+scale;if(!l.cache.has(key))l.cache.set(key,Leaf.observe(leaf,(x,y)=>M.chartToZ(d,x,y),d.c,scale));return l.cache.get(key);}
function leafNative(d,l,rect,stage){
 const [x,y,w,h]=rect,project=p=>[x+w*p[0],y+h*p[1]];if(l.field)ctx.drawImage(d.image,x,y,w,h);
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 if(stage==='leaf-discover'||stage==='leaf-seed')for(const c of l.candidates){for(const p of c.boundary)dot(project(p),'#83baa8',.8);dot(project(c.root),'#d5ebad',2);}
 for(let k=0;k<2;k++){const c=l.leaves[k];if(!c)continue;const col=leafColors[k];for(const p of c.points)dot(project(p),col,1.1);if(c.kind==='manual'){const p=c.boundary.map(project);if(p.length>=3)p.push(p[0]);path(p,col,1.5);}else for(const p of c.boundary)dot(project(p),col,1.4);const q=project(c.root);dot(q,'#ffe99a',4);label((k?'B':'A')+' root?',q[0],q[1]-7,10,'center',col);}
 if(stage==='leaf-holders'&&calibration&&calMode!=='off'){if(calSource!==source){calData=calibration.build(d,M.chartToZ,M.zToChart,null);calSource=source;}if(calData){ctx.strokeStyle='#68d981';ctx.globalAlpha=.42;ctx.lineWidth=.8;for(const c of calData.contours.filter((_,i)=>i%3===0)){ctx.beginPath();for(const [a,b] of c.segments){ctx.moveTo(...project(a));ctx.lineTo(...project(b));}ctx.stroke();}ctx.globalAlpha=1;}}
 ctx.restore();box(x,y,w,h);
}
function leafStrip(d,l,rect,stage){
 const [x,y,w,h]=rect,items=[];for(let k=0;k<2;k++){const q=leafObservation(d,l,k);if(q)items.push({q,k,reflect:stage==='leaf-reflect'&&k===1});}
 if(stage==='leaf-alpha'){const q=leafObservation(d,l,l.slot,d.alphaMagnitude||2.5029);if(q)items.push({q,k:l.slot,alpha:true});}
 if(!items.length){label('Select a leaf on the earlier checkpoint',x+w/2,y+h/2,12);return;}
 const bits=(v,item)=>item.reflect?Leaf.reflectBits(v.bits):v.bits;
 const samples=items.flatMap(item=>item.q.valid.map(q=>({q,item,b:bits(q.v,item)})));
 if(!samples.length){label('No exterior coordinates resolved',x+w/2,y+h/2,12);return;}
 const p=Leaf.prefix(samples.map(s=>s.b)),anchor=p.length? p.slice(0,-1):'',plot=samples.map(s=>({...s,a:Leaf.angleInterval(s.b,anchor)})).filter(s=>s.a);
 if(!plot.length){label('External angle intervals unresolved at this scale',x+w/2,y+h/2,11);return;}
 let min=Math.min(...plot.map(s=>s.q.v.u)),max=Math.max(...plot.map(s=>s.q.v.u));if(max-min<1){min-=.5;max+=.5;}const left=x+33,right=x+w-9,top=y+25,bottom=y+h-26,px=a=>left+(right-left)*a,py=u=>top+(bottom-top)*(max-u)/(max-min);
 const step=Math.max(1,Math.ceil((max-min)/6));
 for(let k=Math.ceil(min/step)*step;k<=max;k+=step){line([left,py(k)],[right,py(k)],'#70da88',.8,.55);label(String(k),left-4,py(k)+3,9,'right','#89d49a');}
 for(let i=0;i<=8;i++){const a=i/8;line([px(a),top],[px(a),bottom],'#e7c773',.8,.44);if(i%2===0)label(a.toFixed(2),px(a),bottom+13,9);}
 for(const s of plot){const {q,item,a}=s,col=item.alpha?'#bda4ff':leafColors[item.k],yy=py(q.v.u),xx=px(a.mid);if(a.width>.0625){line([px(a.lo),yy],[px(a.hi),yy],col,1,.25);continue;}const isRoot=q===item.q.root,isBoundary=item.q.boundary.includes(q),reliable=q.v.potentialReliable;line([px(a.lo),yy],[px(a.hi),yy],col,isRoot?2:1,reliable?(isBoundary?.8:.35):.25);if(isRoot){line([left,yy],[right,yy],col,1,.45,[4,4]);line([xx,top],[xx,bottom],col,1,.45,[4,4]);}if(reliable)dot([xx,yy],isRoot?'#ffe99a':col,isRoot?3.5:isBoundary?1.6:.8);else if(isRoot||isBoundary){ctx.strokeStyle=col;ctx.globalAlpha=.5;ctx.beginPath();ctx.arc(xx,yy,isRoot?3.5:1.5,0,2*Math.PI);ctx.stroke();ctx.globalAlpha=1;}}
 box(left,top,right-left,bottom-top);label('log₂ G ↑ · external-angle suffix →',x+w/2,y+10,10);label('Prefix: '+(anchor?anchor.length+' bits':'none')+' · hollow = uncertain G',x+w/2,y+h-2,9);
}
function leafRender(d,w,h,stage){
 const l=leafSession(d),projected=['leaf-project','leaf-holders','leaf-reflect','leaf-alpha'].includes(stage),native=['leaf-discover','leaf-seed','leaf-outline','leaf-holders'].includes(stage);
 const gap=7,top=47,footer=44,avail=Math.max(60,h-top-footer);
 if(native){const nh=stage==='leaf-holders'?avail*.43:avail;leafNative(d,l,[5,top,w-10,nh],stage);leafRect={x:5,y:top,w:w-10,h:nh};if(stage==='leaf-holders')leafStrip(d,l,[5,top+nh+gap,w-10,Math.max(30,avail-nh-gap)],stage);}
 else{leafRect=null;if(projected)leafStrip(d,l,[5,top,w-10,avail],stage);}
 label(Leaf.labels[stage],w/2,16,14);label('No global cut · '+l.candidates.length+' enclosed sensitivity candidates',w/2,32,10,'center','#9bb7b5');
 const selected=l.leaves[l.slot],obs=projected?leafObservation(d,l,l.slot):null;
 const note=stage==='leaf-discover'?'Keep the whole field; select a candidate or trace manually.':stage==='leaf-seed'||stage==='leaf-outline'?(l.manual?(selected?'Tap boundary points around the leaf':'Tap a root / holder first'):'Tap a candidate or use Next candidate') :stage==='leaf-reflect'?'B reflected by θ → 1−θ · no shape fitting':stage==='leaf-alpha'?'Purple = sampled z / |α|, not verified leaf identity':'Grid: fixed potential levels and local ray angles';
 label(note,w/2,h-25,10);
 label(obs?'Exterior '+Math.round(100*obs.coverage)+'% · reliable G '+Math.round(100*obs.reliableCoverage)+'% · root '+(obs.root.v?.potentialReliable?'sampled':obs.root.v?'estimate':'unresolved'):'A / B are independently selected; roots are candidates',w/2,h-10,10,'center','#a6c6be');
 canvas.dataset.leafCandidates=String(l.candidates.length);canvas.dataset.leafSelected=String(l.leaves.filter(Boolean).length);canvas.dataset.leafManual=String(l.manual);canvas.dataset.leafCoverage=String(obs?.coverage??0);canvas.dataset.leafProjection=String(projected);
}
function render(stage,w,h){
 layoutWidth=w;if(window.cornPotentialMode&&Leaf?.stages.includes(stage)&&data&&!error){leafRender(data,w,h,stage);return;}label(labels[stage],w/2,17,14,'center','#f1f4ed');
 if(!data||error){label(error||'Field not ready',w/2,49,11);label('Original Julia view retained',w/2,65,10);return}
 const d=data;
 label(d.sourceName+' · '+d.W+' × '+d.H+' · '+d.maxIt+' it',w/2,32,10,'center','#a8bfba');
 ctx.save();ctx.beginPath();ctx.rect(0,35,w,Math.max(1,h-35));ctx.clip();
 if(stage==='anchor')original(d,w,h);else if(stage==='unwrap'||stage==='families')unfolded(d,stage,w,h);else if(stage==='gamma')gammaView(d,w,h);else joinedView(d,stage,w,h);
 ctx.restore();
 if(!d.resolved&&stage!=='gamma')label('Weak axis contrast — guide at Find axis',w/2,48,10,'center','#f8d56c');
}
function tick(){
 const status=window.birthExpeditionStatus?.(),stage=status?.actionStage,active=status?.mode==='corn-valley-reconstruction',on=active&&(window.cornPotentialMode?Leaf?.stages.includes(stage):M.stages.includes(stage))&&!status.stepPending&&!document.getElementById('cfg')?.classList.contains('on');
 if(!active){if(source||key)reset();activeStage=''}if(!on)leafRect=null;
 document.body.classList.toggle('corn-reconstruction-observer',!!on);
 canvas.style.display=on?'block':'none';if(!on)controls.style.display='none';
 if(!on){paintKey='';requestAnimationFrame(tick);return}
 if(activeStage!==stage){activeStage=stage;transformOverride=null;if(window.cornPotentialMode&&!calOverride)calMode=stage==='anchor'?'off':'both';dirty()}
 const leafNativeStage=window.cornPotentialMode&&['leaf-discover','leaf-seed','leaf-outline','leaf-holders'].includes(stage);canvas.style.pointerEvents=(stage==='anchor'||leafNativeStage)&&!document.body.classList.contains('clean-view')?'auto':'none';canvas.style.touchAction=stage==='anchor'||leafNativeStage?'none':'auto';
 const f=status.cornFrame,b=viewer.getBoundingClientRect(),w=Math.max(1,Math.round(b.width)),h=Math.max(1,Math.round(b.height)),dpr=Math.min(2,window.devicePixelRatio||1),cfg=F.cfg;
 const nextKey=[f.parameter.re,f.camera.w,window.cornPotentialMode?base?.a:0,window.cornPotentialMode?base?.logOuter:0,window.cornPotentialMode?base?.logSpan:0,cfg.mode,cfg.palette,cfg.logDomain,cfg.polar,cfg.logPolar,cfg.bottcher,cfg.iter,cfg.radius,cfg.contours,cfg.contourLevels,cfg.contourOpacity,cfg.contourColor].join(':');
 if(nextKey!==key){try{source=capture(f.alphaMagnitude);key=nextKey;rebuild()}catch(e){error=e.message;data=null;paintKey='';if(!F.settled()||e.message.startsWith('Waiting for')){requestAnimationFrame(tick);return}key=nextKey}}
 const clean=document.body.classList.contains('clean-view');canvas.style.zIndex=clean?'2301':'3';
 const toolbar=document.getElementById('tools'),tr=toolbar?.getBoundingClientRect(),end=document.getElementById('birth-end-expedition'),er=end?.getBoundingClientRect(),desktop=document.getElementById('desktop-expedition-actions'),dr=desktop?.getBoundingClientRect();
 const visible=el=>el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().width>0;
 const left=clean?8:Math.max(8,visible(toolbar)?Math.ceil(tr.right-b.left)+8:0,visible(end)?Math.ceil(er.right-b.left)+8:0);
 let top=clean?8:Math.max(8,visible(desktop)?Math.ceil(dr.bottom-b.top)+8:0);
 const pw=Math.max(1,w-left-8);
 if(clean)controls.style.display='none';
 if(!clean){
  viewBtn.hidden=!['families','reflect','conjugate','normalize','connect'].includes(stage);sideBtn.hidden=!['families','reflect','conjugate','normalize','connect'].includes(stage);trBtn.hidden=!['reflect','conjugate','normalize','connect'].includes(stage);linksBtn.hidden=stage!=='connect';layoutBtn.hidden=stage!=='connect';clearBtn.hidden=stage!=='anchor';axisLabel.hidden=stage!=='anchor';filterLabel.hidden=stage!=='families';
  syncControls(stage);calBtn.hidden=true;calBtn.textContent='Calibration: '+calMode;for(const el of Object.values(leafButtons))el.hidden=!window.cornPotentialMode;if(window.cornPotentialMode&&data){const l=leafSession(data);for(const k of ['candidate','manual','clear','field'])leafButtons[k].hidden=!leafNativeStage;leafButtons.slot.textContent='Leaf '+(l.slot?'B':'A');leafButtons.candidate.disabled=!l.candidates.length;leafButtons.manual.textContent=l.manual?'Finish trace':'Trace manually';leafButtons.field.textContent=l.field?'Sensitivity on':'Sensitivity off';} 
  for(const el of controls.children)el.style.display=el.hidden?'none':el.tagName==='LABEL'?'flex':'';
  if([...controls.children].some(el=>!el.hidden)){
   controls.style.display='flex';controls.style.left=b.left+left+'px';controls.style.top=b.top+top+'px';controls.style.width=pw+'px';top+=Math.ceil(controls.getBoundingClientRect().height)+5;
  }else controls.style.display='none';
 }
 const ph=Math.max(1,h-top-8),p=[key,stage,w,h,dpr,left,top,revision].join(':');
 canvas.style.left=b.left+'px';canvas.style.top=b.top+'px';canvas.style.width=w+'px';canvas.style.height=h+'px';
 canvas.dataset.plotBounds=JSON.stringify({left:b.left+left,top:b.top+top,right:b.left+left+pw,bottom:b.top+top+ph});
 rawRect=stage==='anchor'?{x:left+5,y:top+40,w:pw-10,h:ph-75}:null;canvas.dataset.pins=String(pins.length);
 canvas.dataset.stage=stage;canvas.dataset.resolved=String(!!data&&!error);canvas.dataset.axisResolved=String(!!data?.resolved);canvas.dataset.sourceWidth=String(source?.W??0);canvas.dataset.sourceHeight=String(source?.H??0);canvas.dataset.ridgeNodes=String(data?.ridge.nodes.length??0);canvas.dataset.axisConfidence=String(data?.confidence??0);canvas.dataset.alphaGuided=String(!!data?.alphaGuided);canvas.dataset.alphaMagnitude=String(source?.alphaMagnitude??0);
 if(p!==paintKey){paintKey=p;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);if(data&&!error){ctx.fillStyle='#071319';ctx.fillRect(0,0,w,h)}else{ctx.fillStyle='#071319e8';ctx.fillRect(left,top,pw,Math.min(ph,78));}ctx.save();ctx.translate(left,top);ctx.beginPath();ctx.rect(0,0,pw,ph);ctx.clip();if(ph>=120&&pw>=120)render(stage,pw,ph);else{layoutWidth=pw;label('Rotate for more room',pw/2,ph/2,11)}ctx.restore();if(window.cornPotentialMode&&leafRect){leafRect={...leafRect,x:leafRect.x+left,y:leafRect.y+top};}canvas.dataset.renderedRevision=String(revision);canvas.dataset.renderedStage=stage;canvas.dataset.renderedView=view;canvas.dataset.renderedSide=side;canvas.dataset.renderedLayout=comparisonOverlay?'overlay':'joined';const o=options(stage);canvas.dataset.renderedTransform=o.reflect?(o.conjugate?'both':'reflect'):(o.conjugate?'conjugate':'none');}
 requestAnimationFrame(tick);
}requestAnimationFrame(tick);
})();
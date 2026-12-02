/* Reconstruction observer: preserves the live renderer's sampled field, then
 * changes coordinates on that field. No invented branch paths or forced seam. */
(()=>{
'use strict';
const M=window.CornReconstruction,F=window.FractalLab,viewer=document.getElementById('c');
if(M?.version!==4){F.toast('Reconstruction update: reload the page to synchronize scripts');return;}
const canvas=document.createElement('canvas');canvas.id='corn-reconstruction-view';
canvas.style.cssText='position:fixed;z-index:3;pointer-events:none;display:none';document.body.append(canvas);
const controls=document.createElement('div');controls.id='corn-reconstruction-controls';
controls.style.cssText='position:fixed;z-index:10;display:none;gap:4px;align-items:center;justify-content:center;flex-wrap:wrap;color:white;font:11px system-ui;box-sizing:border-box';
controls.innerHTML='<button class="pill small" type="button" data-recon-view>Field + stems</button><button class="pill small" type="button" data-recon-side>Both sides</button><button class="pill small" type="button" data-recon-transform>Reflect + conjugate</button><button class="pill small" type="button" data-recon-links>Return matches</button><button class="pill small" type="button" data-recon-layout>Joined</button><button class="pill small" type="button" data-recon-clear>Clear anchors</button><button class="pill small" type="button" data-recon-reference>Connected</button><button class="pill small" type="button" data-recon-diagnostic>Aligned</button><label data-recon-axis style="display:flex;align-items:center;gap:4px">Axis <input aria-label="Valley axis offset" type="range" min="-35" max="35" step="1" value="0" style="width:86px"></label><label data-recon-filter style="display:flex;align-items:center;gap:4px">Filter <input aria-label="Stem filter strength" type="range" min="55" max="92" step="1" value="74" style="width:86px"></label>';
document.body.append(controls);
const viewBtn=controls.querySelector('[data-recon-view]'),sideBtn=controls.querySelector('[data-recon-side]'),trBtn=controls.querySelector('[data-recon-transform]'),linksBtn=controls.querySelector('[data-recon-links]'),layoutBtn=controls.querySelector('[data-recon-layout]'),clearBtn=controls.querySelector('[data-recon-clear]'),referenceBtn=controls.querySelector('[data-recon-reference]'),diagnosticBtn=controls.querySelector('[data-recon-diagnostic]'),axisLabel=controls.querySelector('[data-recon-axis]'),filterLabel=controls.querySelector('[data-recon-filter]'),axisInput=axisLabel.querySelector('input'),filterInput=filterLabel.querySelector('input');
for(const b of controls.querySelectorAll('button'))b.style.cssText='font-size:11px;padding:5px 8px;min-height:33px;white-space:nowrap';
const ctx=canvas.getContext('2d');let source=null,data=null,matches=null,delta=null,gamma=null,key='',paintKey='',error='',revision=0,layoutWidth=1,activeStage='',view='both',side='both',transformOverride=null,showLinks=false,offset=0,strength=.74,pins=[],comparisonOverlay=false,rawRect=null,referenceMode='connected',diagnostic='aligned',realReference=null;
const color=['#45e2ae','#c0a5ff'],labels=M.labels;
const modes=['both','field','stems'],sides=['both','left','right'],transforms=['none','reflect','conjugate','both'];
function syncControls(stage=activeStage){viewBtn.textContent={both:'Field + stems',field:'Full field',stems:'Stems only'}[view];sideBtn.textContent={both:'Both sides',left:'Left only',right:'Right only'}[side];linksBtn.textContent=showLinks?'Return matches':'Links off';layoutBtn.textContent=comparisonOverlay?'Overlay':'Joined';clearBtn.disabled=pins.length===0;referenceBtn.textContent={connected:'Connected',original:'Original',separated:'Separated'}[referenceMode];diagnosticBtn.textContent={aligned:'Aligned',residual:'Residual',gamma:'Gamma',logistic:'Logistic reference'}[diagnostic];
  const o=options(stage);trBtn.textContent=o.reflect?(o.conjugate?'Reflect + conjugate':'Reflect only'):(o.conjugate?'Conjugate only':'No transform');}
referenceBtn.onclick=()=>{const a=['connected','original','separated'];referenceMode=a[(a.indexOf(referenceMode)+1)%a.length];dirty()};
diagnosticBtn.onclick=()=>{const a=['aligned','residual','gamma','logistic'];diagnostic=a[(a.indexOf(diagnostic)+1)%a.length];dirty()};
function dirty(){revision++;paintKey='';syncControls();canvas.dataset.pendingRevision=String(revision)}
viewBtn.onclick=()=>{view=modes[(modes.indexOf(view)+1)%modes.length];dirty()};
sideBtn.onclick=()=>{side=sides[(sides.indexOf(side)+1)%sides.length];dirty()};
trBtn.onclick=()=>{const v=transformOverride??(['reflect','normalize','connect'].includes(activeStage)?'both':activeStage==='conjugate'?'conjugate':'none');transformOverride=transforms[(transforms.indexOf(v)+1)%transforms.length];dirty()};
linksBtn.onclick=()=>{showLinks=!showLinks;dirty()};
layoutBtn.onclick=()=>{comparisonOverlay=!comparisonOverlay;dirty()};
clearBtn.onclick=()=>{pins=[];rebuild()};
canvas.addEventListener('pointerdown',e=>{if(activeStage!=='anchor'||!rawRect||!data||document.body.classList.contains('clean-view'))return;const b=canvas.getBoundingClientRect(),p=rawRect,x=(e.clientX-b.left-p.x)/p.w,y=(e.clientY-b.top-p.y)/p.h;if(x<0||x>1||y<0||y>1)return;e.preventDefault();pins=pins.filter(q=>Math.abs(q.y-y)>.035);pins.push({x,y});pins.sort((a,b)=>a.y-b.y);rebuild()});
axisInput.oninput=()=>{offset=Number(axisInput.value)/100;rebuild()};
filterInput.oninput=()=>{strength=Number(filterInput.value)/100;rebuild()};
function capture(alphaMagnitude){
 if(!F.settled()||typeof base==='undefined'||!base||base.job!==cur.id||!base.T||!base.S||!base.imgs?.[0])throw Error('Waiting for the settled native Julia field');
 const L=base,cfg=F.cfg;
 if(!L.logPolar||!L.ring||L.bottcher||cfg.logDomain==='circular'||cfg.juliaPower!==2||cfg.seed.im!==0||Math.hypot(L.cx,L.cy)>1e-12)throw Error('Use rectangular log-polar coordinates around zero');
 const copy=document.createElement('canvas');copy.width=L.W;copy.height=L.H;const g=copy.getContext('2d');const sensitivity=paint(L,'sens'),potential=paint(L,'potential');if(!sensitivity||!potential)throw Error('Sensitivity and potential fields required');g.drawImage(sensitivity,0,0,L.W,L.H);const pc=potential.getContext('2d');
 return {W:L.W,H:L.H,T:L.T.slice(),F:L.F?.slice(),S:L.S?.slice(),rgba:g.getImageData(0,0,L.W,L.H).data,image:copy,potentialImage:potential,potentialRGBA:pc.getImageData(0,0,L.W,L.H).data,a:L.a,angleSpan:L.logAngleSpan,logOuter:L.logOuter,logSpan:L.logSpan,alphaMagnitude,c:cfg.seed.re,maxIt:L.maxIt,mode:cfg.mode,sourceName:'Orbit sensitivity',contours:!!cfg.contours};
}
function rebuild(){
 if(!source)return;error='';try{data=M.build(source,{offset,strength,pins});matches=null;delta=null;gamma=null}catch(e){error=e.message;data=null}dirty();
}
function reset(){source=data=matches=delta=gamma=null;key=paintKey=error='';offset=0;strength=.74;pins=[];comparisonOverlay=false;rawRect=null;referenceMode='connected';diagnostic='aligned';view='both';side='both';transformOverride=null;showLinks=true;axisInput.value='0';filterInput.value='74';}
function label(t,x,y,size=12,align='center',ink='#dcebe8',maxWidth){
 ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=ink;ctx.fillText(t,x,y,Math.max(1,maxWidth??(align==='center'?2*Math.min(x,layoutWidth-x):align==='right'?x-3:layoutWidth-x-3)));
}
function line(a,b,ink,width=1,opacity=1,dash=[]){ctx.save();ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.restore()}
function path(points,ink,width=1,opacity=1,dash=[]){if(points.length<2)return;ctx.save();ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();ctx.restore()}
function dot(p,ink,r=2){ctx.fillStyle=ink;ctx.beginPath();ctx.arc(p[0],p[1],r,0,2*Math.PI);ctx.fill()}
function box(x,y,w,h){ctx.strokeStyle='#9ab8b34d';ctx.strokeRect(x,y,w,h)}
function options(stage,overlay=false){
 const def=['reflect','normalize','connect','residual','gamma'].includes(stage)?'both':stage==='conjugate'?'conjugate':'none',tr=transformOverride??def;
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
  if(residual){if(a<0||b<0)continue;const u=M.greenLog2(d,a),v=M.greenLog2(d,b),m=(d.T[a]===65535)!==(d.T[b]===65535);if(!m&&(!Number.isFinite(u)||!Number.isFinite(v)))continue;const e=m?1:Math.min(1,Math.abs(u-v)/8);im.data.set([Math.round(30+220*e),Math.round(165-110*e),Math.round(135-65*e),255],p);continue}
  if(a<0&&b<0)continue;
  if(overlay){
   const brightness=k=>k<0?0:(.2126*d.potentialRGBA[k*4]+.7152*d.potentialRGBA[k*4+1]+.0722*d.potentialRGBA[k*4+2])/255;
   const A=brightness(a),B=brightness(b);im.data.set([Math.round(40*A+175*B),Math.round(215*A+75*B),Math.round(160*A+225*B),255],p);
  }else{
   const k=a>=0?a:b;im.data.set(d.potentialRGBA.subarray(4*k,4*k+4),p);
  }
 }
 g.putImageData(im,0,0);ctx.save();ctx.globalAlpha=(view==='both'&&!residual)?(overlay?.68:.82):1;ctx.imageSmoothingEnabled=true;ctx.drawImage(tmp,x,y,w,h);ctx.restore();
}
function original(d,w,h,stage='anchor'){
 const x=5,y=40,W=w-10,H=h-75;
 ctx.drawImage(stage==='potential'?d.potentialImage:d.image,x,y,W,H);box(x,y,W,H);
 const pts=Array.from(d.axis,(a,j)=>[x+a*W,y+(j+.5)/d.axis.length*H]);
 path(pts,'#f8d56c',2,1,[5,3]);for(let j=0;j<pts.length;j+=32)dot(pts[j],'#f8d56c',2.2);
 for(const p of pins)dot([x+p.x*W,y+p.y*H],'#ffb44d',4);
 if(d.alphaGuided){const xx=x+d.alphaColumn*W;line([xx,y],[xx,y+H],'#5ee8d7',1,.65,[3,5]);label('α recurrence · '+((d.a+d.angleSpan*(d.alphaColumn-.5))*180/Math.PI).toFixed(1)+'° candidate',w/2,h-31,10);}
 label(stage==='potential'?'Same frozen axis · native Green-potential approximation':'Tap to refine the axis · '+pins.length+' anchors',w/2,h-15,11);
}
function unfolded(d,stage,w,h){
 const rect=[5,40,w-10,h-75],[x,y,W,H]=rect,T=d.angleSpan*Math.max(...Array.from(d.axis,a=>Math.max(a,1-a))),S=d.logSpan,gap=stage==='families'?.045:0;
 const project=p=>[x+W*(.5+(p.t/T)*(1-gap*2)/2+Math.sign(p.t)*gap),y+H*p.s/S];
 if(view!=='stems')raster(d,rect,(u,v)=>{const t=(u-.5-Math.sign(u-.5)*gap)/(1-gap*2)*2*T;if(gap&&Math.abs(u-.5)<gap)return [];return [{side:t<0?0:1,xy:M.fromST(d,v*S,t)}]});
 if(stage==='families')drawRidges(d,project);
 line([x+W/2,y],[x+W/2,y+H],'#f8d56c',1,.9,[4,4]);box(x,y,W,H);
 label(stage==='families'?'Left family   |   Right family':'Straightened valley · original scalar field',w/2,h-18,11);
}
function joinedView(d,stage,w,h){
 const overlay=stage==='residual'||(stage==='connect'&&comparisonOverlay),o=options(stage,overlay),rect=[8,49,w-16,h-91],[x,y,W,H]=rect;
 const n=d.registration,sp=d.logSpan,isReflect=o.reflect&&!overlay;
 const corners=[];for(let side=0;side<2;side++)for(const y of [0,1])for(const t of [0,side===0?-Math.max(...d.axis)*d.angleSpan:(1-Math.min(...d.axis))*d.angleSpan])corners.push(M.aligned(d,{s:y*sp,t},side,o));
 const s0=Math.min(...corners.map(p=>p.s)),s1=Math.max(...corners.map(p=>p.s)),t0=Math.min(...corners.map(p=>p.t)),t1=Math.max(...corners.map(p=>p.t));
 const p2=(p,s)=>{const q=M.aligned(d,p,s,o);return [x+W*(q.s-s0)/(s1-s0),y+H*(t1-q.t)/(t1-t0)]};
 if(view!=='stems'||stage==='residual')raster(d,rect,(u,v)=>{
  const p={s:s0+(s1-s0)*u,t:t1-(t1-t0)*v},vals=[];
  for(let s=0;s<2;s++){const q=M.inverseAligned(d,p,s,o);if(nodeSide(q)!==s)continue;vals.push({side:s,xy:M.fromST(d,q.s,q.t)})}return vals;
 },!isReflect&&o.conjugate,stage==='residual');
 if(stage!=='residual')drawRidges(d,p2);
 const seamX=x+W*(0-s0)/(s1-s0);if(seamX>=x&&seamX<=x+W)line([seamX,y],[seamX,y+H],'#e9d78f',1,.8,[4,4]);
 const axisY=y+H*t1/(t1-t0);if(axisY>=y&&axisY<=y+H)line([x,axisY],[x+W,axisY],'#c8d7cd',1,.45,[4,4]);
 if(stage==='connect'&&showLinks){
  matches??=M.correspondence(d);for(const h of matches.hits.slice(0,48)){const a=stNode(d,h.from),b=stNode(d,h.to),l=nodeSide(a),r=nodeSide(b);if(!allow(l)||!allow(r))continue;const p=p2(a,l),q=p2(b,r);line(p,q,'#f3da84',.85,.34,[3,3]);dot(p,color[l],1.7);dot(q,color[r],1.7)}
 }
 box(x,y,W,H);
 label(isReflect?'Right family ← seam → Left family':'Common inward cascade coordinate',w/2,40,11);
 if(stage==='connect'){if(showLinks){matches??=M.correspondence(d);label(matches.hits.length+' candidate return links · not proven identities',w/2,h-10,10);}label('Independent families · α shift '+n.k+' · no width fit',w/2,h-24,11);}
 else if(stage==='residual'){delta??=M.greenResidual(d);label('RMS log₂ G difference '+(delta.rms===null?'unresolved':delta.rms.toFixed(2))+' · coverage '+Math.round(delta.coverage*100)+'%',w/2,h-24,11);label('Green = close · red = different · dark = unavailable',w/2,h-10,10)}
 else if(stage==='normalize')label('α shift: '+n.k+' generations · overlap '+Math.round(n.coverage*100)+'%',w/2,h-16,11);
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

function referenceView(w,h){
 realReference??=M.logisticReference();const d=realReference,joined=referenceMode==='connected',split=referenceMode==='separated',x0=12,x1=w-12,mid=(x0+x1)/2,y0=48,y1=h-47;
 const lo=joined?.65:.30,hi=.92,Y=v=>y1-(v-lo)/(hi-lo)*(y1-y0),T=r=>Math.log((d.limit-3)/(d.limit-r))/Math.log((d.limit-3)/(d.limit-d.star));
 ctx.save();ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();
 for(const rows of d.stages){const N=rows[0].v.length;
  for(let j=0;j<N;j++){
   if(!joined&&!split){path(rows.map(q=>[x0+(x1-x0)*T(q.r),Y(q.v[j])]),color[j%2],1,.8);continue;}
   const side=j%2,pts=rows.map(q=>{const x=x0+(mid-x0)*T(q.r),v=joined&&side===0?d.f(q.v[j],d.star):q.v[j];return [side===0?x:x1-(x-x0),Y(v)]});path(pts,color[side],1,.82);
  }
 }
 if(joined||split)line([mid,y0],[mid,y1],'#e9d78f',1,.65,[4,4]);
 ctx.restore();box(x0,y0,x1-x0,y1-y0);
 label(joined?'Fixed logistic fold · opposite time parities':split?'Complementary even / odd orbit families':'Actual stable period-doubling curves',w/2,34,11);
 label(joined?'64 pairs · exact terminal fold · no chaotic continuation':split?'Independent sides, before normalization':'2 → 4 → 8 → 16 → 32 → 64 → 128',w/2,h-23,11);
}
function conjugateView(d,w,h){
 const x=6,y=48,W=(w-18)/2,H=h-86;
 ctx.drawImage(d.potentialImage,x,y,W,H);ctx.save();ctx.translate(x+2*W+6,y);ctx.scale(-1,1);ctx.drawImage(d.potentialImage,0,0,W,H);ctx.restore();
 for(const [offset,flip] of [[x,false],[x+W+6,true]]){box(offset,y,W,H);path(Array.from(d.axis,(a,i)=>[offset+(flip?1-a:a)*W,y+(i+.5)/d.axis.length*H]),'#f8d56c',1.7,1,[4,3]);}
 label('z · original wedge',x+W/2,41,10);label('z̄ · conjugate wedge',x+W+6+W/2,41,10);
 label('Exact real-c symmetry: G(z̄) = G(z)',w/2,h-22,11);
 label('This identifies redundant regions, not two identical local sides.',w/2,h-8,10);
}

function render(stage,w,h){
 layoutWidth=w;label(stage==='connect'&&diagnostic!=='aligned'?{residual:'Green potential residual',gamma:'Gamma diagnostic',logistic:'Logistic reference'}[diagnostic]:labels[stage],w/2,17,14,'center','#f1f4ed');
 if(stage==='reference'||stage==='connect'&&diagnostic==='logistic'){referenceView(w,h);return;}
 if(!data||error){label(error||'Field not ready',w/2,49,11);label('Original Julia view retained',w/2,65,10);return}
 const d=data;
 label((stage==='anchor'?'Orbit sensitivity':'Green potential · finite escape')+' · '+d.W+' × '+d.H+' · '+d.maxIt+' it',w/2,32,10,'center','#a8bfba');
 ctx.save();ctx.beginPath();ctx.rect(0,35,w,Math.max(1,h-35));ctx.clip();
 if(stage==='anchor'||stage==='potential')original(d,w,h,stage);else if(stage==='unwrap'||stage==='families')unfolded(d,stage,w,h);else if(stage==='conjugate')conjugateView(d,w,h);else if(stage==='connect'&&diagnostic==='gamma')gammaView(d,w,h);else if(stage==='connect'&&diagnostic==='residual')joinedView(d,'residual',w,h);else joinedView(d,stage,w,h);
 ctx.restore();
 if(!d.resolved&&stage!=='gamma')label('Weak axis contrast — guide at Find axis',w/2,48,10,'center','#f8d56c');
}
function tick(){
 const status=window.birthExpeditionStatus?.(),stage=status?.actionStage,active=status?.mode==='corn-valley-reconstruction',on=active&&M.stages.includes(stage)&&!status.stepPending&&!document.getElementById('cfg')?.classList.contains('on');
 if(!active){if(source||key)reset();activeStage=''}
 document.body.classList.toggle('corn-reconstruction-observer',!!on);
 canvas.style.display=on?'block':'none';if(!on)controls.style.display='none';
 if(!on){paintKey='';requestAnimationFrame(tick);return}
 if(activeStage!==stage){activeStage=stage;transformOverride=null;diagnostic='aligned';if(stage==='connect'){view='field';side='both';showLinks=false;comparisonOverlay=false;}dirty()}
 canvas.style.pointerEvents=stage==='anchor'&&!document.body.classList.contains('clean-view')?'auto':'none';canvas.style.touchAction=stage==='anchor'?'none':'auto';
 const f=status.cornFrame,b=viewer.getBoundingClientRect(),w=Math.max(1,Math.round(b.width)),h=Math.max(1,Math.round(b.height)),dpr=Math.min(2,window.devicePixelRatio||1),cfg=F.cfg;
 const nextKey=[f.parameter.re,f.camera.w,cfg.logDomain,cfg.polar,cfg.logPolar,cfg.bottcher,cfg.iter,cfg.radius].join(':');
 if(stage!=='reference'&&nextKey!==key){try{source=capture(f.alphaMagnitude);key=nextKey;rebuild()}catch(e){error=e.message;data=null;paintKey='';if(!F.settled()||e.message.startsWith('Waiting for')){requestAnimationFrame(tick);return}key=nextKey}}
 const clean=document.body.classList.contains('clean-view');canvas.style.zIndex=clean?'2301':'3';
 const toolbar=document.getElementById('tools'),tr=toolbar?.getBoundingClientRect(),end=document.getElementById('birth-end-expedition'),er=end?.getBoundingClientRect(),desktop=document.getElementById('desktop-expedition-actions'),dr=desktop?.getBoundingClientRect();
 const visible=el=>el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().width>0;
 const left=clean?8:Math.max(8,visible(toolbar)?Math.ceil(tr.right-b.left)+8:0,visible(end)?Math.ceil(er.right-b.left)+8:0);
 let top=clean?8:Math.max(8,visible(desktop)?Math.ceil(dr.bottom-b.top)+8:0);
 const pw=Math.max(1,w-left-8);
 if(clean)controls.style.display='none';
 if(!clean){
  const compare=stage==='connect'&&diagnostic==='aligned';viewBtn.hidden=!(['families','reflect','normalize'].includes(stage)||compare);sideBtn.hidden=viewBtn.hidden;trBtn.hidden=!(['reflect','normalize'].includes(stage)||compare);linksBtn.hidden=!compare;layoutBtn.hidden=!compare;referenceBtn.hidden=!(stage==='reference'||stage==='connect'&&diagnostic==='logistic');diagnosticBtn.hidden=stage!=='connect';clearBtn.hidden=stage!=='anchor';axisLabel.hidden=stage!=='anchor';filterLabel.hidden=stage!=='families';
  syncControls(stage);
  for(const el of controls.children)el.style.display=el.hidden?'none':el.tagName==='LABEL'?'flex':'';
  if([...controls.children].some(el=>!el.hidden)){
   controls.style.display='flex';controls.style.left=b.left+left+'px';controls.style.top=b.top+top+'px';controls.style.width=pw+'px';top+=Math.ceil(controls.getBoundingClientRect().height)+5;
  }else controls.style.display='none';
 }
 const ph=Math.max(1,h-top-8),p=[key,stage,w,h,dpr,left,top,revision].join(':');
 canvas.style.left=b.left+'px';canvas.style.top=b.top+'px';canvas.style.width=w+'px';canvas.style.height=h+'px';
 canvas.dataset.plotBounds=JSON.stringify({left:b.left+left,top:b.top+top,right:b.left+left+pw,bottom:b.top+top+ph});
 rawRect=stage==='anchor'?{x:left+5,y:top+40,w:pw-10,h:ph-75}:null;canvas.dataset.pins=String(pins.length);
 canvas.dataset.stage=stage;canvas.dataset.resolved=String(stage==='reference'||!!data&&!error);canvas.dataset.field=stage==='anchor'?'sensitivity':stage==='reference'?'logistic':'green';canvas.dataset.axisSignature=data?Array.from(data.axis).map(x=>x.toFixed(6)).join(','):'';canvas.dataset.diagnostic=diagnostic;canvas.dataset.axisResolved=String(!!data?.resolved);canvas.dataset.sourceWidth=String(source?.W??0);canvas.dataset.sourceHeight=String(source?.H??0);canvas.dataset.ridgeNodes=String(data?.ridge.nodes.length??0);canvas.dataset.axisConfidence=String(data?.confidence??0);canvas.dataset.alphaGuided=String(!!data?.alphaGuided);canvas.dataset.alphaMagnitude=String(source?.alphaMagnitude??0);
 if(p!==paintKey){paintKey=p;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);if(stage==='reference'||data&&!error){ctx.fillStyle='#071319';ctx.fillRect(0,0,w,h)}else{ctx.fillStyle='#071319e8';ctx.fillRect(left,top,pw,Math.min(ph,78));}ctx.save();ctx.translate(left,top);ctx.beginPath();ctx.rect(0,0,pw,ph);ctx.clip();if(ph>=120&&pw>=120)render(stage,pw,ph);else{layoutWidth=pw;label('Rotate for more room',pw/2,ph/2,11)}ctx.restore();canvas.dataset.renderedRevision=String(revision);canvas.dataset.renderedStage=stage;canvas.dataset.renderedDiagnostic=diagnostic;canvas.dataset.renderedReference=referenceMode;canvas.dataset.renderedView=view;canvas.dataset.renderedSide=side;canvas.dataset.renderedLayout=comparisonOverlay?'overlay':'joined';const o=options(stage);canvas.dataset.renderedTransform=o.reflect?(o.conjugate?'both':'reflect'):(o.conjugate?'conjugate':'none');}
 requestAnimationFrame(tick);
}requestAnimationFrame(tick);
})();
/* Live outer-edge reconstruction observer. Runs on the ordinary expedition
 * timeline and evaluates the numerical Julia field in inverse chart coordinates. */
(()=>{
'use strict';
const C=window.CornOuterFunction;if(!C)return;
const panel=document.createElement('section');panel.id='corn-outer-function-view';
panel.style.cssText='position:fixed;display:none;z-index:4;background:#06120f;color:#dcebe2;box-sizing:border-box;flex-direction:column;gap:5px;padding:5px;font:12px system-ui;overflow:hidden';
panel.innerHTML='<div data-title style="font-weight:650;font-size:14px;text-align:center"></div><div data-tools style="display:flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap"><span data-anchors><button data-anchor="T">T</button><button data-anchor="L">L</button><button data-anchor="R">R</button><button data-anchor="U">U</button></span><button data-act="reset">Reset points</button><button data-act="fit">Fit</button><button data-act="minus">−</button><button data-act="plus">+</button><select aria-label="Reconstruction field"><option value="sens">Sensitivity</option><option value="potential">Potential</option><option value="escape">Escape</option><option value="pieces">Regions</option></select><button data-act="guides">Lines</button><button data-act="export">Save function</button></div><label data-width style="display:flex;gap:5px;align-items:center">Search width <input type="range" aria-label="Trace search width" min="5" max="30" step="1" value="13" style="flex:1;min-width:60px"></label><canvas style="width:100%;flex:1;min-height:0;touch-action:none;display:block;cursor:crosshair"></canvas><output style="min-height:32px;font-size:11px;line-height:1.35"></output>';
document.body.append(panel);const q=x=>panel.querySelector(x),cv=q('canvas'),ctx=cv.getContext('2d'),status=q('output'),colors=['#69b5ff','#f3a1d2','#eec96b'],names=['Blue','Pink','Seed'];
for(const el of panel.querySelectorAll('button,select'))el.style.cssText='font:12px system-ui;color:#e6f0e7;background:#172c25;border:1px solid #527567;border-radius:11px;padding:6px 8px;margin:1px';
let d=null,key='',A=null,stage=0,model=null,error='',dirty=true,scheduled=false,visible=false,active='T',width=.13,field='sens',guides=true,zoom=1,pan=[0,0],view=null,clean=false,drag=null,maxS=1,geometry='';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),to=p=>[p[0]*d.angleSpan,p[1]*d.logSpan],from=p=>[p[0]/d.angleSpan,p[1]/d.logSpan];
function resetView(){zoom=1;pan=[0,0];}
function invalidate(){model=null;error='';dirty=true;schedule();}
function schedule(){if(!visible||scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;if(visible&&dirty){dirty=false;draw();}})}
function ensure(){if(model||error)return;try{model=C.build(d,C.paths(d,A,width));}catch(e){error=e.message;}}
function rgb(v,i){if(field==='pieces')return [[62,129,191],[180,83,145],[67,143,88]][i]||[35,68,49];if(!v.escaped)return [0,0,0];if(field==='potential'){if(!Number.isFinite(v.log2Potential))return [0,0,0];const b=.20+.60*(.5+.5*Math.cos(2*Math.PI*v.log2Potential));return [Math.round(74*b),Math.round(255*b),Math.round(137*b)];}const t=field==='escape'?Math.sqrt(clamp(v.iterations/d.maxIt,0,1)):Math.sqrt(clamp(v.sensitivity/maxS,0,1));return [Math.round(145*t),Math.round(245*t),Math.round(175*t)];}
function sourceValue(p){const x=Math.floor(p[0]*d.W),y=Math.floor(p[1]*d.H);if(x<0||x>=d.W||y<0||y>=d.H)return null;const k=y*d.W+x;if(field==='potential')return C.orbit(C.chartToZ(d,p),d.c,d.maxIt,d.radius||2);return {escaped:d.T[k]!==65535,iterations:d.T[k],sensitivity:d.S[k]};}
function draw(){
 if(!d||!d.S||!d.T){status.textContent='Waiting for numerical orbit sensitivity';return;}
 if(stage>=1)ensure();const usable=!!model&&stage>=2,source=!usable,edit=stage<=1||!model;
 q('[data-title]').textContent=C.labels[stage];q('[data-tools]').style.display=clean?'none':'flex';q('[data-width]').style.display=edit&&!clean?'flex':'none';q('[data-anchors]').style.display=edit?'inline-flex':'none';q('[data-act="reset"]').style.display=edit?'':'none';q('[data-act="export"]').disabled=!model||stage<8;
 for(const b of panel.querySelectorAll('[data-anchor]')){b.style.borderColor=b.dataset.anchor===active?'#f5cf69':'#527567';b.style.color=b.dataset.anchor===active?'#f5cf69':'#e6f0e7';}
 const r=cv.getBoundingClientRect(),w=Math.max(32,r.width),h=Math.max(32,r.height),ratio=Math.min(1.5,440/Math.max(w,h)),W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));cv.width=W;cv.height=H;
 let bounds=source?[0,0,d.angleSpan,d.logSpan]:model.bounds(stage);const [x0,y0,x1,y1]=bounds;
 let sx,sy;if(source){const k=Math.min((w-22)/d.W,(h-22)/d.H)*zoom;sx=k*d.W/d.angleSpan;sy=k*d.H/d.logSpan;}else sx=sy=Math.min((w-22)/Math.max(1e-8,x1-x0),(h-22)/Math.max(1e-8,y1-y0))*zoom;
 sx=Math.max(1e-8,sx);sy=Math.max(1e-8,sy);const cx=(x0+x1)/2,cy=(y0+y1)/2;view={w,h,sx,sy,cx,cy,source};
 const scr=p=>[w/2+pan[0]+(p[0]-cx)*sx,h/2+pan[1]+(p[1]-cy)*sy],world=p=>[cx+(p[0]-w/2-pan[0])/sx,cy+(p[1]-h/2-pan[1])/sy];
 const im=ctx.createImageData(W,H);let overlap=0,unresolved=0,hits=0;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const v=world([(i+.5)*w/W,(j+.5)*h/H]);let col=[0,0,0];if(source){const p=from(v),a=sourceValue(p);if(a)col=rgb(a,model?.region(p));}else{const a=model.lookup(v,stage);if(a.length){hits++;if(a.length>1)overlap++;const p=a[(i+j)%a.length];const result=C.orbit(p.z,d.c,d.maxIt,d.radius||2);if(!result.escaped)unresolved++;col=rgb(result,p.region);}}const k=4*(j*W+i);im.data[k]=col[0];im.data[k+1]=col[1];im.data[k+2]=col[2];im.data[k+3]=255;}
 ctx.putImageData(im,0,0);ctx.setTransform(W/w,0,0,H/h,0,0);
 function line(ps,c,lw=1.5,dash=[]){if(ps.length<2)return;ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.setLineDash(dash);ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(...scr(p)):ctx.moveTo(...scr(p)));ctx.stroke();ctx.setLineDash([])}
 function point(p,k,c='#f5cf69'){const [x,y]=scr(p);ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();ctx.font='bold 11px system-ui';ctx.fillText(k,clamp(x+7,3,w-35),clamp(y-7,12,h-4));}
 if(guides&&!clean){if(source){for(const [k,p] of Object.entries(A))point(to(model?.A[k]||p),k);if(model&&stage>=1){for(const [k,c] of [['U','#88e6ac'],['L',colors[0]],['R',colors[1]]])line(model.C[k].map(to),c,2);line([model.A.L,model.A.R].map(to),colors[2],2);const {top,bottom}=model;line([[0,top],[1,top],[1,bottom],[0,bottom],[0,top]].map(to),'#eec96b',1,[4,3]);}}
 else{for(let z=0;z<3;z++){const p=model.polys[z];line([...p,p[0]].map(v=>model.map(z,v,stage)),colors[z],1);if(z===2){line([model.A.L,model.A.R].map(v=>model.map(z,v,stage)),colors[2],2);for(const k of ['L','T','R'])point(model.map(z,model.A[k],stage),k,colors[2]);}else{const x=z===0?0:1;line([[x,model.top],[x,model.bottom]].map(v=>model.map(z,v,stage)),'#f2f5e0',1.5,[4,3]);}}
 if(stage>=4){const x=(model.A.L[0]+model.A.R[0])/2;line([model.map(1,[x,model.bottom],stage),model.map(0,[x,model.bottom],stage)],'#eec96b',2,[4,3]);}}}
 const descriptions=['Tap T, L, R, U on the live field. U sets the finite top of the critical rectangle.','Trace three paths through nonzero sensitivity only; black is excluded. The LR chord closes the seed.','Three disjoint regions. The seed is set aside unchanged; the rectangle retains the entire view below U.','Translate pink left and blue right without reflection. Original outside edges face each other.','Join original exterior edges at the same radial level. No inner-stem shear.','Reflect the combined structure across its bottom horizontal edge.','One uniform scale: |LR| / angular chart width = '+(model?.scale.toPrecision(5)||'—')+'. Seed is unchanged.','Align the scaled reference interval with LR. Any missing or mismatched geometry is retained.','Direct orbit evaluation at inverse coordinates. Black may mean no escape within the iteration limit or no source coordinate.'];
 const seam=stage===8&&model?C.seamReport(model):null;
 status.textContent=error&&stage>=1?error+' · Adjust T/L/R/U, then retry.':descriptions[stage]+(usable?' · '+hits+' sampled locations; '+overlap+' overlaps; '+unresolved+' non-escapes.':'')+(seam?' Outer seam: '+seam.bothBlack+'/'+seam.count+' both unresolved; '+seam.mismatch+' mask disagreements; escaped sensitivity RMS '+(seam.rms==null?'—':seam.rms.toPrecision(3))+'.':'');panel.dataset.stage=String(stage);panel.dataset.resolved=String(!!model);panel.dataset.source='numerical';panel.dataset.scale=String(model?.scale??'');
}
function show(next,k,rect,isClean){const st=C.keys.indexOf(k);if(st<0){hide();return;}visible=true;panel.style.display='flex';panel.style.zIndex=isClean?'2301':'4';const geo=[next.c,next.a,next.angleSpan,next.logOuter,next.logSpan].join(':');const id=[geo,next.W,next.H,next.maxIt].join(':');
 if(geo!==geometry){geometry=geo;A=C.defaults(next);active='T';resetView();model=null;error='';}
 if(id!==key||d!==next){d=next;key=id;model=null;error='';maxS=1;for(let i=0;i<d.S?.length;i+=Math.max(1,Math.floor(d.S.length/10000)))if(d.T[i]!==65535&&Number.isFinite(d.S[i]))maxS=Math.max(maxS,d.S[i]);dirty=true;}
 if(st!==stage){stage=st;resetView();dirty=true;}if(clean!==isClean){clean=isClean;dirty=true;}const layout=[rect.x,rect.y,rect.w,rect.h].join(':');if(panel.dataset.layout!==layout){panel.dataset.layout=layout;Object.assign(panel.style,{left:rect.x+'px',top:rect.y+'px',width:rect.w+'px',height:rect.h+'px'});dirty=true;}schedule();}
function hide(){visible=false;panel.style.display='none';}
function clear(){hide();d=null;A=null;model=null;error='';geometry=key='';dirty=true;stage=0;resetView();}
function change(){dirty=true;schedule()}
function zoomAt(f){zoom=clamp(zoom*f,.3,30);change()}
for(const b of panel.querySelectorAll('[data-anchor]'))b.onclick=()=>{active=b.dataset.anchor;change()};
q('[data-act="fit"]').onclick=()=>{resetView();change()};q('[data-act="minus"]').onclick=()=>zoomAt(1/1.35);q('[data-act="plus"]').onclick=()=>zoomAt(1.35);q('[data-act="guides"]').onclick=()=>{guides=!guides;change()};q('[data-act="reset"]').onclick=()=>{A=C.defaults(d);invalidate()};q('select').onchange=e=>{field=e.target.value;change()};q('input').oninput=e=>{width=+e.target.value/100;invalidate()};
q('[data-act="export"]').onclick=()=>{if(!model)return;const url=URL.createObjectURL(new Blob([JSON.stringify(model.recipe,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='corn-outer-function.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
const loc=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag={id:e.pointerId,start:loc(e),last:loc(e),moved:false}};
cv.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const p=loc(e);if(drag.moved||Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])>4){drag.moved=true;pan[0]+=p[0]-drag.last[0];pan[1]+=p[1]-drag.last[1];change();}drag.last=p;};
cv.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&view&&(stage<=1||!model)){const p=loc(e),v=from([view.cx+(p[0]-view.w/2-pan[0])/view.sx,view.cy+(p[1]-view.h/2-pan[1])/view.sy]);if(v.every(x=>x>=0&&x<=1)){A[active]=v;invalidate();}}drag=null};
cv.onpointercancel=()=>{drag=null};cv.onwheel=e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.002))};
window.CornOuterViewer={show,hide,clear,recipe:()=>model?.recipe??null,evaluate:q=>model?C.evaluate(model,q):[],iterate:q=>model?C.iterate(model,q):[]};
})();

/* Physical anchor overlay for the live Julia map. The fit chart is independent
of later navigation. Trace computation uses raw orbit data in a worker. */
(()=>{
'use strict';
const C=window.CornOuterFunction,F=window.FractalLab,main=F.canvas;
const overlay=document.createElement('canvas');overlay.id='corn-physical-anchors';overlay.style.cssText='position:fixed;pointer-events:none;z-index:4;display:none';document.body.append(overlay);
const tools=document.createElement('div');tools.id='corn-physical-controls';tools.style.cssText='position:fixed;z-index:12;display:none;gap:4px;flex-wrap:wrap;justify-content:center;background:#10241ee8;padding:5px;border-radius:10px;color:white;font:12px system-ui;box-sizing:border-box;pointer-events:none';
tools.innerHTML='<button data-k="T">T</button><button data-k="L">L</button><button data-k="R">R</button><button data-k="U">U</button><button data-act="trace">Trace</button><button data-act="alpha">α guides</button><button data-act="reset">Reset</button><select aria-label="Trace detail"><option value="1">Native detail</option><option value="1.5">Fine detail</option></select><span data-note style="flex-basis:100%;text-align:center;font-size:11px"></span>';document.body.append(tools);
for(const b of tools.querySelectorAll('button,select'))b.style.cssText='background:#172c25;color:#e6f0e7;border:1px solid #527567;border-radius:11px;padding:5px 8px;font:12px system-ui;pointer-events:auto';
const q=s=>tools.querySelector(s),g=overlay.getContext('2d'),col={T:'#ffd36f',L:'#69b5ff',R:'#efa0ce',U:'#80dda3'};
let fit=null,Z=null,model=null,report=null,partial=null,worker=null,armed=null,visible=false,quality=1,alphaOn=false,msg='',revision=0,dirty=true,last='',stage='',tracePending=false,attempted=false;
function reset(){if(worker)worker.terminate();worker=null;fit=Z=model=report=partial=null;armed=null;visible=false;alphaOn=false;msg='';tracePending=false;attempted=false;revision++;hide();}
function hide(){visible=false;overlay.style.display=tools.style.display='none';armed=null;}
function capture(status){if(fit)return;const c=F.cfg,v=F.view;if(!c.logPolar||c.bottcher||c.logDomain==='circular'||c.juliaPower!==2||Math.hypot(v.cx,v.cy)>1e-12)return;
 const f=status.cornFrame;fit={c:c.seed.re,a:v.a,angleSpan:c.logAngleSpan,logOuter:c.logOuter,logSpan:c.logSpan,maxIt:typeof base!=='undefined'&&base?.maxIt||c.iter||724,radius:c.radius||2,W:typeof base!=='undefined'&&base?.W||main.width,H:typeof base!=='undefined'&&base?.H||main.height,alphaMagnitude:f?.alphaMagnitude||2.502907875};
 Z=C.physicalAnchors(fit,C.defaults(fit));if(Math.abs(fit.c-(-1.401146897940076))<1e-12)Z={T:[.0016410950918101367,.002593919276201131],U:[.005751439054466932,.009291390399202121],L:[.0008605745387794257,.000662021547301948],R:[.0005147470150097166,.0008957942248898967]};dirty=true;
}
function invalidate(){if(worker)worker.terminate();worker=null;model=report=partial=null;tracePending=false;attempted=false;revision++;dirty=true;msg='Points set. Trace when ready.';}
function trace(){if(!fit||!Z)return;invalidate();attempted=true;let d;try{d=C.tracingChart(fit,Z,quality);}catch(e){msg=e.message;return;}tracePending=true;msg='Calculating Hessian valley field · '+d.W+' × '+d.H;worker=new Worker('corn-outer-worker.js?v=3');const id=revision;
 worker.onmessage=e=>{if(e.data.id!==revision)return;if(e.data.progress){msg='Tracing valleys · '+e.data.progress+' checked';dirty=true;return;}tracePending=false;if(e.data.partial)partial={...e.data.partial,chart:d};if(e.data.error){msg=Object.values(partial?.diagnostics||{}).filter(v=>v.accepted).length+'/3 matched · '+e.data.error;}else{model=C.fromRecipe(e.data.recipe);model.recipe.physicalAnchors=JSON.parse(JSON.stringify(Z));model.recipe.traceResolution=[d.W,d.H];model.recipe.alphaReference=C.alphaAxis(Z,fit.alphaMagnitude);report=e.data.report;const uncertainty=Object.values(partial?.diagnostics||{}).reduce((n,v)=>n+(v.missingRows||0)+(v.terminalSteps||0),0);model.recipe.traceDiagnostics=partial?.diagnostics;model.recipe.traceMethod=partial?.method;msg='3/3 valley continuations · '+(uncertainty?'tip uncertainty: '+uncertainty+' sample rows · ':'')+'verify before splitting.';}worker.terminate();worker=null;dirty=true;};
 worker.onerror=()=>{tracePending=false;msg='Trace worker failed. Try Native detail.';worker?.terminate();worker=null;dirty=true;};worker.postMessage({id,kind:'trace',d,Z,width:.13});}
function screen(z){if(F.cfg.bottcher)return null;const p=toScreen(...z);return p.every(Number.isFinite)?[p[0]*overlay.width/Wd,p[1]*overlay.height/Hd]:null;}
function path(ps,color,dash=[]){g.strokeStyle=color;g.lineWidth=2*(devicePixelRatio||1);g.setLineDash(dash);g.beginPath();let prev=null;for(const z of ps){const p=screen(z);if(!p){prev=null;continue;}if(!prev||Math.abs(p[0]-prev[0])>overlay.width*.55)g.moveTo(...p);else g.lineTo(...p);prev=p;}g.stroke();g.setLineDash([]);}
function draw(){const b=main.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(b.width*dpr)),h=Math.max(1,Math.round(b.height*dpr));if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h;}
 Object.assign(overlay.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});g.clearRect(0,0,w,h);
 if(!Z)return;const r=model?.recipe.source,chart=r?{...r,a:r.angleCenter}:null;
 const traceChart=chart||partial?.chart,curves=model?.C||partial?.curves||{};if(traceChart)for(const k of ['L','R','U'])if(curves[k]){const ps=curves[k],diag=partial?.diagnostics?.[k],n=diag?.terminalSteps||0;path(ps.slice(0,n?ps.length-n:ps.length).map(p=>C.chartToZ(traceChart,p)),col[k],diag&&!diag.accepted?[6,4]:[]);if(n)path(ps.slice(Math.max(0,ps.length-n-1)).map(p=>C.chartToZ(traceChart,p)),col[k],[3,3]);}
 // LR is straight in the fixed log-polar chart, not necessarily in Cartesian view.
 function chord(a,b){const x=C.toChart(fit,a),y=C.toChart(fit,b);return Array.from({length:81},(_,i)=>C.chartToZ(fit,[x[0]+(y[0]-x[0])*i/80,x[1]+(y[1]-x[1])*i/80]));}
 const actual=model?C.physicalAnchors(chart,model.A):Z;path(chord(actual.L,actual.R),'#ffd36f',[5,3]);
 if(alphaOn){const a=C.alphaAxis(actual,fit.alphaMagnitude);if(a)for(const p of a.points.slice(1))path(chord(p.L,p.R),'#eacb76',[4,5]);}
 if(traceChart)for(const [k,z] of Object.entries(model?actual:C.physicalAnchors(traceChart,partial.anchors))){const p=screen(z);if(!p)continue;g.strokeStyle=col[k];g.lineWidth=dpr;g.beginPath();g.arc(...p,8*dpr,0,Math.PI*2);g.stroke();}
 for(const [k,z] of Object.entries(Z)){const p=screen(z);if(!p||p[0]<0||p[0]>w||p[1]<0||p[1]>h)continue;g.fillStyle=col[k];g.beginPath();g.arc(...p,5*dpr,0,Math.PI*2);g.fill();g.font='bold '+12*dpr+'px system-ui';g.fillText(k,p[0]+8*dpr,p[1]-7*dpr);}
 for(const b of tools.querySelectorAll('[data-k]'))b.style.borderColor=b.dataset.k===armed?'#ffd36f':'#527567';
 q('[data-note]').textContent=F.cfg.bottcher?'Anchors retained; Böttcher forward projection not available.':armed?'Tap to set '+armed+' · drag or pinch to navigate':msg||'Select a point, then tap the map. Pan or zoom normally.';
 const u=screen(Z.U);if(u&&u[1]<0){g.fillStyle=col.U;g.font='bold '+12*dpr+'px system-ui';g.fillText('↑ U (above view)',Math.max(5,Math.min(w-135*dpr,u[0]-35*dpr)),20*dpr);}
 q('[data-act="trace"]').disabled=tracePending; q('[data-act="alpha"]').style.color=alphaOn?'#ffd36f':'#e6f0e7';
}
function show(status,rect,clean){capture(status);if(!fit)return;visible=true;stage=status.actionStage;overlay.style.display='block';tools.style.display=clean?'none':'flex';const b=main.getBoundingClientRect(),dock=document.getElementById('birth-step-preview')?.getBoundingClientRect(),bottom=Math.min(b.bottom,rect.y+rect.h,dock?.height?dock.top:b.bottom);Object.assign(tools.style,{left:rect.x+'px',top:'auto',bottom:Math.max(0,window.innerHeight-bottom+6)+'px',width:Math.max(100,rect.w-10)+'px'});if(clean)armed=null;
 if(stage==='unwrap'&&!model&&!worker&&!attempted)trace();
 const k=JSON.stringify([F.view,F.cfg.polar,F.cfg.logPolar,F.cfg.logDomain,F.cfg.logOuter,F.cfg.logSpan,F.cfg.logAngleSpan,F.cfg.bottcher,rect,main.width,main.height,revision,armed,msg,alphaOn]);if(dirty||last!==k){last=k;dirty=false;draw();}}
for(const b of tools.querySelectorAll('[data-k]'))b.onclick=()=>{armed=armed===b.dataset.k?null:b.dataset.k;dirty=true;};
q('[data-act="trace"]').onclick=trace;q('[data-act="alpha"]').onclick=()=>{alphaOn=!alphaOn;dirty=true;};q('[data-act="reset"]').onclick=()=>{Z=C.physicalAnchors(fit,C.defaults(fit));invalidate();};q('select').onchange=e=>{quality=+e.target.value;invalidate();};
// Called only by the main viewer's confirmed single-tap handler. A drag or
// pinch, even when an anchor is armed, never changes a physical coordinate.
function placeTap(px,py){if(!visible||!armed||F.cfg.bottcher||F.cfg.mode==='compare')return false;
 const z=toWorld(px,py);if(z.every(Number.isFinite)&&Math.hypot(...z)>0){Z[armed]=z.slice();armed=null;invalidate();}else{msg='No resolved coordinate at this point';dirty=true;}return true;}
function lockedIterations(){const st=window.birthExpeditionStatus?.();return window.cornOuterMode&&st?.mode==='corn-valley-reconstruction'&&['radial-fit',...C.keys].includes(st.actionStage)?fit?.maxIt||0:0;}
window.CornPhysicalAnchors={show,hide,reset,capture,model:()=>model,recipe:()=>model?.recipe??null,report:()=>report,anchors:()=>Z?JSON.parse(JSON.stringify(Z)):null,trace,pending:()=>tracePending,revision:()=>revision,message:()=>msg,fit:()=>fit,partial:()=>partial,placeTap,lockedIterations};
})();

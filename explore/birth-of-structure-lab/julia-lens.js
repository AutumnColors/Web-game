/* Julia Lens: independent, bounded dynamical-plane preview of a parameter plane's selected point.
   Polynomial (Mandelbrot z² + c and Multibrot zᵈ + c), exponential λe^z and every kernel family with a parameter plane. */
(function(){
'use strict';
const panel=viewerLens('julia-lens','Julia Lens');
document.body.append(panel);
const style=document.createElement('style');style.textContent='body.clean #julia-lens,body.clean-view #julia-lens,body:has(#cfg.on) #julia-lens,#julia-lens[hidden]{display:none!important}';document.head.append(style);
const canvas=panel.querySelector('canvas'),g=canvas.getContext('2d'),readout=panel.lastElementChild;
let live=false,selected=null,frame=0,lastZoom=null,compact=false,orbitVisible=true;
const orbitControls=document.createElement('div');orbitControls.id='julia-lens-orbit-controls';orbitControls.hidden=true;
const orbitLabel=document.createElement('label');orbitLabel.style.cssText='display:flex;align-items:center;gap:6px;padding:5px 0 2px;min-height:30px;color:#ffe08a';
const orbitToggle=document.createElement('input');orbitToggle.type='checkbox';orbitToggle.id='julia-lens-critical-orbit';orbitToggle.checked=true;orbitLabel.append(orbitToggle,document.createTextNode('Critical orbit · 0'));
const orbitReadout=document.createElement('div');orbitReadout.id='julia-lens-orbit-fate';orbitReadout.setAttribute('aria-live','polite');orbitReadout.style.cssText='font-size:11px;line-height:1.3;color:#e4edf5;overflow-wrap:anywhere';
orbitControls.append(orbitLabel,orbitReadout);panel.append(orbitControls);
orbitToggle.onchange=()=>{orbitVisible=orbitToggle.checked;if(selected)show(selected,lastZoom,{compact});};
const fullJulia=document.createElement('button');fullJulia.type='button';fullJulia.textContent='Open full Julia →';fullJulia.hidden=true;fullJulia.style.cssText='width:100%;margin-top:5px;min-height:34px;background:#294953;color:#fff;border:0;border-radius:8px';fullJulia.onclick=()=>window.QuadraticPair?.openJulia(selected);
const polynomialPlane=()=>cfg.fractal==='mandelbrot'||cfg.fractal==='multibrot';
const degree=()=>cfg.fractal==='multibrot'?cfg.power:2;panel.append(fullJulia);
const lensFractal=()=>polynomialPlane()||cfg.fractal==='expparam'||!!window.FamilyUI?.lensSpace();
// exponential parameter plane: the lens shows the Julia set of z → λe^z (λ = e^c in the additive coordinate)
const lambdaOf=p=>cfg.expParamCoord==='additive'?{re:Math.exp(p.re)*Math.cos(p.im),im:Math.exp(p.re)*Math.sin(p.im)}:{re:p.re,im:p.im};
function clear(){selected=null;lastZoom=null;panel.hidden=true;orbitControls.hidden=true;cancelAnimationFrame(frame);frame=0;}
function sync(){fullJulia.hidden=!polynomialPlane();orbitControls.hidden=!polynomialPlane()||compact;if(!lensFractal())clear();}
function show(p,zoom=null,options={}){
 if(!lensFractal()||!p||!Number.isFinite(p.re)||!Number.isFinite(p.im))return;
 selected={re:p.re,im:p.im};lastZoom=zoom;compact=!!options.compact||!!zoom;panel.hidden=false;fullJulia.hidden=!polynomialPlane();
 orbitControls.hidden=!polynomialPlane()||compact;orbitToggle.checked=orbitVisible;
 // Keep the generic family and path previews compact; give the manually
 // opened polynomial lens more room to make the trajectory legible.
 panel.style.width=polynomialPlane()&&!compact?'min(62vw,300px)':'min(42vw,240px)';
 panel.style.maxHeight=polynomialPlane()&&!compact?'calc(100dvh - 115px - env(safe-area-inset-bottom) - var(--step-preview-reserve,0px))':'';panel.style.overflowY=polynomialPlane()&&!compact?'auto':'';
 const size=polynomialPlane()&&!compact?300:180;
 canvas.setAttribute('aria-label',polynomialPlane()&&!compact?'Julia preview · blue: no escape detected in 128 steps · yellow: critical orbit':'Finite escape-time Julia preview');
 if(canvas.width!==size){canvas.width=size;canvas.height=size;}
 orbitReadout.textContent='';
 // kernel families: the dynamical plane of the probed parameter, drawn by the family's own preview (FamilyUI)
 if(window.FamilyUI?.lensSpace()){cancelAnimationFrame(frame);g.clearRect(0,0,canvas.width,canvas.height);readout.textContent=FamilyUI.lensText(selected);frame=requestAnimationFrame(()=>{frame=0;if(selected&&lensFractal())FamilyUI.lensDraw(g,canvas.width,selected,readout);});return;}
 {const l=cfg.fractal==='expparam'?lambdaOf(p):p,name=cfg.fractal==='expparam'?'λ':'c';readout.textContent=name+' = '+l.re.toPrecision(12)+(l.im<0?' − ':' + ')+Math.abs(l.im).toPrecision(12)+'i'+(cfg.fractal==='expparam'?' · z → λe^z':cfg.fractal==='multibrot'?' · z → z'+'⁰¹²³⁴⁵⁶⁷⁸⁹'[degree()]+' + c':'');}
 cancelAnimationFrame(frame);g.clearRect(0,0,canvas.width,canvas.height);
 frame=requestAnimationFrame(()=>{frame=0;if(!selected||!lensFractal())return;
 if(cfg.fractal==='expparam'){ const X=ExponentialMath,l=lambdaOf(selected),P=X.workerParams({family:'classical',lambda:l},{maxIt:90}),N=canvas.width,img=g.createImageData(N,N),col=[[0,0,0],[255,214,120],[240,150,60],[70,140,255],[60,210,200],[120,120,128],[150,90,170],[150,30,95]];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const q=X.sampleExponential(1+(2*(x+.5)/N-1)*6,(1-2*(y+.5)/N)*6,P),k=col[q[3]]||col[6],f=q[3]===2?Math.max(.3,1-.08*q[0]):1,i=4*(y*N+x);img.data[i]=k[0]*f;img.data[i+1]=k[1]*f;img.data[i+2]=k[2]*f;img.data[i+3]=255;}
  g.putImageData(img,0,0);return; }
 const {re,im}=selected,N=canvas.width,M=128,d=degree(),R=Math.max(2,Math.pow(Math.hypot(re,im),1/(d-1))+1),extent=d===2&&!compact?Math.max(1.35,(1+Math.sqrt(1+4*Math.hypot(re,im)))*.56):R*1.08,img=g.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 let a=(2*(x+.5)/N-1)*extent,b=(1-2*(y+.5)/N)*extent,k=0;
 if(zoom){
  const norm=zoom.re**2+zoom.im**2;
  [a,b]=[(a*zoom.re+b*zoom.im)/norm,(b*zoom.re-a*zoom.im)/norm];
 }
 if(d===2)while(k<M&&a*a+b*b<=R*R){const t=a*a-b*b+re;b=2*a*b+im;a=t;k++;}
 else while(k<M&&a*a+b*b<=R*R){let pr=a,pi=b;for(let j=1;j<d;j++){const t=pr*a-pi*b;pi=pr*b+pi*a;pr=t;}a=pr+re;b=pi+im;k++;}
 const i=4*(y*N+x),v=k===M?0:Math.min(1,Math.log1p(k)/Math.log(25));
 // The filled region is intentionally visible, not black; the thin
 // escape bands keep the Julia boundary legible against the orbit.
 if(compact){img.data[i]=k===M?4:15+85*v;img.data[i+1]=k===M?8:30+160*v;img.data[i+2]=k===M?13:48+170*v;}
 else {img.data[i]=k===M?39:14+91*v;img.data[i+1]=k===M?106:18+50*v;img.data[i+2]=k===M?153:34+77*v;}img.data[i+3]=255;
 }g.putImageData(img,0,0);
 const project=(x,y)=>{if(zoom)[x,y]=[x*zoom.re-y*zoom.im,x*zoom.im+y*zoom.re];return {x:N*(.5+x/(2*extent)),y:N*(.5-y/(2*extent))};};
 if(d===2)window.ChaoticBandOverlay?.draw(g,{fractal:"julia",juliaPower:2,seed:selected},(x,y)=>[{...project(x,y),x0:0,y0:0,w:N,h:N}],{mini:true});
 if(compact)return; // Path Finder's embedded preview keeps its original footprint.
 const trace=window.PinOrbit?.trace({fractal:'julia',juliaPower:d,seed:selected,R2:R*R},0,0,120);
 // Exactly the same cycle solver used by the parameter-plane fields.
 const measured=d===2&&typeof mandelProbe==='function'?mandelProbe(re,im,1200,'period','none','none',true):null;
 // The shared higher-degree point-probe solver provides the same
 // cycle geometry on Multibrot; use a bounded budget for the preview.
 const other=d!==2&&trace?.stop!=='escape'&&typeof classifyPolynomialProbe==='function'?classifyPolynomialProbe(re,im,{kind:0,pw:d,R2:R*R},1200):null;
 const generic=other?.kind==='inside'?other.cycle:null;
 const cycle=measured?.[5]||(generic?{period:generic.period,radius:generic.lam,points:generic.points.flat()}:null);
 orbitReadout.textContent=cycle?'Attracting period '+cycle.period+' · |μ| '+Number(cycle.radius.toPrecision(4)):
  measured?.[0]===1||other?.kind==='escape'||trace?.stop==='escape'?'Critical orbit escapes to ∞':
  'No attracting cycle detected · unresolved';
 if(orbitVisible&&trace?.supported)drawCriticalOrbit(g,trace.points,cycle?.points,project,N);
 });
}
function drawCriticalOrbit(g,points,cycle,project,N){
 const P=[];for(let i=0;i+1<points.length;i+=2){const p=project(points[i],points[i+1]);if(!Number.isFinite(p.x+p.y))break;P.push(p);}
 if(!P.length)return;
 const unit=N/240;g.save();g.beginPath();g.rect(0,0,N,N);g.clip();g.lineJoin='round';g.lineCap='round';
 g.beginPath();P.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));
 g.lineWidth=4*unit;g.strokeStyle='#121725';g.stroke();g.lineWidth=1.8*unit;g.strokeStyle='#ffe08a';g.stroke();
 g.fillStyle='#ffe08a';for(const p of P){g.beginPath();g.arc(p.x,p.y,2.2*unit,0,2*Math.PI);g.fill();}
 // Arrowheads on the first few resolvable segments show iteration direction.
 for(let i=1;i<Math.min(P.length,7);i++){
  const a=P[i-1],b=P[i],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy);if(l<18*unit)continue;
  const x=a.x+dx*.58,y=a.y+dy*.58,ux=dx/l,uy=dy/l,s=4*unit;
  g.beginPath();g.moveTo(x+ux*s,y+uy*s);g.lineTo(x-ux*s-uy*s,y-uy*s+ux*s);g.lineTo(x-ux*s+uy*s,y-uy*s-ux*s);g.closePath();g.fill();
 }
 if(cycle){g.lineWidth=1.8*unit;g.strokeStyle='#efffff';for(let i=0;i+1<cycle.length;i+=2){const p=project(cycle[i],cycle[i+1]);g.beginPath();g.arc(p.x,p.y,5*unit,0,2*Math.PI);g.stroke();}}
 const start=P[0];g.fillStyle='#fff';g.strokeStyle='#152234';g.lineWidth=1.3*unit;g.beginPath();g.arc(start.x,start.y,3.4*unit,0,Math.PI*2);g.fill();g.stroke();
 g.font='600 '+11*unit+'px system-ui';g.strokeStyle='#101624';g.lineWidth=3*unit;g.strokeText('0',start.x+7*unit,start.y-6*unit);g.fillText('0',start.x+7*unit,start.y-6*unit);g.restore();
}
function picked(p){if(!lensFractal())return;if(live||!panel.hidden)show(p);}
function toggle(){if(!lensFractal())return;live=!live;if(live&&pin)show(pin);needDraw=true;}
panel.querySelector('button').onclick=()=>{clear();needDraw=true;};
window.JuliaLens={get live(){return live;},get open(){return !panel.hidden;},buttonBox:null,available:lensFractal,show,picked,clear,sync,toggle};
})();


function viewerLens(id,title){
const panel=document.createElement('section');
panel.id=id;panel.hidden=true;panel.setAttribute('aria-label',title);
panel.style.cssText='position:fixed;right:12px;bottom:calc(50px + env(safe-area-inset-bottom) + var(--step-preview-reserve,0px));z-index:8;width:min(42vw,240px);box-sizing:border-box;background:#101624;color:#eef6ff;border:1px solid #ffffff55;border-radius:12px;padding:7px;font:12px system-ui;box-shadow:0 3px 12px #0005';
panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><strong>Julia Lens</strong><button type="button" aria-label="Close Julia Lens" style="min-width:34px;min-height:34px;background:transparent;border:0;color:inherit;font-size:23px">×</button></div><canvas width="180" height="180" aria-label="Finite escape-time Julia preview" style="display:block;width:100%;aspect-ratio:1; border-radius:6px"></canvas><div style="overflow-wrap:anywhere;margin-top:5px"></div>';
panel.querySelector('strong').textContent=title;
panel.querySelector('button').setAttribute('aria-label','Close '+title);
return panel;
}

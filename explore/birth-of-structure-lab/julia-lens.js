/* Julia Lens: independent, bounded dynamical-plane preview of a parameter plane's selected point.
   Polynomial (Mandelbrot z² + c and Multibrot zᵈ + c), exponential λe^z and every kernel family with a parameter plane. */
(function(){
'use strict';
const panel=viewerLens('julia-lens','Julia Lens');
document.body.append(panel);
const style=document.createElement('style');style.textContent='body.clean #julia-lens,body.clean-view #julia-lens,body:has(#cfg.on) #julia-lens,#julia-lens[hidden]{display:none!important}';document.head.append(style);
const canvas=panel.querySelector('canvas'),g=canvas.getContext('2d'),readout=panel.lastElementChild;
let live=false,selected=null,frame=0;
const fullJulia=document.createElement('button');fullJulia.type='button';fullJulia.textContent='Open full Julia →';fullJulia.hidden=true;fullJulia.style.cssText='width:100%;margin-top:5px;min-height:34px;background:#294953;color:#fff;border:0;border-radius:8px';fullJulia.onclick=()=>window.QuadraticPair?.openJulia(selected);
const polynomialPlane=()=>cfg.fractal==='mandelbrot'||cfg.fractal==='multibrot';
const degree=()=>cfg.fractal==='multibrot'?cfg.power:2;panel.append(fullJulia);
const lensFractal=()=>polynomialPlane()||cfg.fractal==='expparam'||!!window.FamilyUI?.lensSpace();
// exponential parameter plane: the lens shows the Julia set of z → λe^z (λ = e^c in the additive coordinate)
const lambdaOf=p=>cfg.expParamCoord==='additive'?{re:Math.exp(p.re)*Math.cos(p.im),im:Math.exp(p.re)*Math.sin(p.im)}:{re:p.re,im:p.im};
function clear(){selected=null;panel.hidden=true;cancelAnimationFrame(frame);frame=0;}
function sync(){fullJulia.hidden=!polynomialPlane();if(!lensFractal())clear();}
function show(p,zoom=null){
 if(!lensFractal()||!p||!Number.isFinite(p.re)||!Number.isFinite(p.im))return;
 selected={re:p.re,im:p.im};panel.hidden=false;fullJulia.hidden=!polynomialPlane();
 // kernel families: the dynamical plane of the probed parameter, drawn by the family's own preview (FamilyUI)
 if(window.FamilyUI?.lensSpace()){cancelAnimationFrame(frame);g.clearRect(0,0,canvas.width,canvas.height);readout.textContent=FamilyUI.lensText(selected);frame=requestAnimationFrame(()=>{frame=0;if(selected&&lensFractal())FamilyUI.lensDraw(g,canvas.width,selected,readout);});return;}
 {const l=cfg.fractal==='expparam'?lambdaOf(p):p,name=cfg.fractal==='expparam'?'λ':'c';readout.textContent=name+' = '+l.re.toPrecision(12)+(l.im<0?' − ':' + ')+Math.abs(l.im).toPrecision(12)+'i'+(cfg.fractal==='expparam'?' · z → λe^z':cfg.fractal==='multibrot'?' · z → z'+'⁰¹²³⁴⁵⁶⁷⁸⁹'[degree()]+' + c':'');}
 cancelAnimationFrame(frame);g.clearRect(0,0,canvas.width,canvas.height);
 frame=requestAnimationFrame(()=>{frame=0;if(!selected||!lensFractal())return;
 if(cfg.fractal==='expparam'){ const X=ExponentialMath,l=lambdaOf(selected),P=X.workerParams({family:'classical',lambda:l},{maxIt:90}),N=canvas.width,img=g.createImageData(N,N),col=[[0,0,0],[255,214,120],[240,150,60],[70,140,255],[60,210,200],[120,120,128],[150,90,170],[150,30,95]];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const q=X.sampleExponential(1+(2*(x+.5)/N-1)*6,(1-2*(y+.5)/N)*6,P),k=col[q[3]]||col[6],f=q[3]===2?Math.max(.3,1-.08*q[0]):1,i=4*(y*N+x);img.data[i]=k[0]*f;img.data[i+1]=k[1]*f;img.data[i+2]=k[2]*f;img.data[i+3]=255;}
  g.putImageData(img,0,0);return; }
 const {re,im}=selected,N=canvas.width,M=128,d=degree(),R=Math.max(2,Math.pow(Math.hypot(re,im),1/(d-1))+1),extent=R*1.08,img=g.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 let a=(2*(x+.5)/N-1)*extent,b=(1-2*(y+.5)/N)*extent,k=0;
 if(zoom){
  const norm=zoom.re**2+zoom.im**2;
  [a,b]=[(a*zoom.re+b*zoom.im)/norm,(b*zoom.re-a*zoom.im)/norm];
 }
 if(d===2)while(k<M&&a*a+b*b<=R*R){const t=a*a-b*b+re;b=2*a*b+im;a=t;k++;}
 else while(k<M&&a*a+b*b<=R*R){let pr=a,pi=b;for(let j=1;j<d;j++){const t=pr*a-pi*b;pi=pr*b+pi*a;pr=t;}a=pr+re;b=pi+im;k++;}
 const i=4*(y*N+x),v=k===M?0:Math.min(1,Math.log1p(k)/Math.log(25));
 img.data[i]=k===M?4:15+85*v;img.data[i+1]=k===M?8:30+160*v;img.data[i+2]=k===M?13:48+170*v;img.data[i+3]=255;
 }g.putImageData(img,0,0);
 if(polynomialPlane()&&d===2)window.ChaoticBandOverlay?.draw(g,{fractal:"julia",juliaPower:2,seed:selected},(x,y)=>{if(zoom)[x,y]=[x*zoom.re-y*zoom.im,x*zoom.im+y*zoom.re];return [{x:N*(.5+x/(2*extent)),y:N*(.5-y/(2*extent)),x0:0,y0:0,w:N,h:N}];},{mini:true});
 });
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

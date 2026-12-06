/* Julia Lens: independent, bounded quadratic dynamical-plane preview. */
(function(){
'use strict';
const panel=document.createElement('section');
panel.id='julia-lens';panel.hidden=true;panel.setAttribute('aria-label','Julia Lens');
panel.style.cssText='position:fixed;right:12px;bottom:calc(50px + env(safe-area-inset-bottom) + var(--step-preview-reserve,0px));z-index:8;width:min(42vw,240px);box-sizing:border-box;background:#101624;color:#eef6ff;border:1px solid #ffffff55;border-radius:12px;padding:7px;font:12px system-ui;box-shadow:0 3px 12px #0005';
panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><strong>Julia Lens</strong><button type="button" aria-label="Close Julia Lens" style="min-width:34px;min-height:34px;background:transparent;border:0;color:inherit;font-size:23px">×</button></div><canvas width="180" height="180" aria-label="Finite escape-time Julia preview" style="display:block;width:100%;aspect-ratio:1; border-radius:6px"></canvas><div style="overflow-wrap:anywhere;margin-top:5px"></div>';
document.body.append(panel);
const style=document.createElement('style');style.textContent='body.clean #julia-lens,body.clean-view #julia-lens,body:has(#cfg.on) #julia-lens,#julia-lens[hidden]{display:none!important}';document.head.append(style);
const canvas=panel.querySelector('canvas'),g=canvas.getContext('2d'),readout=panel.lastElementChild;
let live=false,selected=null,frame=0;
function clear(){selected=null;panel.hidden=true;cancelAnimationFrame(frame);frame=0;}
function sync(){if(cfg.fractal!=='mandelbrot')clear();}
function show(p){
 if(cfg.fractal!=='mandelbrot'||!p||!Number.isFinite(p.re)||!Number.isFinite(p.im))return;
 selected={re:p.re,im:p.im};panel.hidden=false;readout.textContent='c = '+p.re.toPrecision(12)+(p.im<0?' − ':' + ')+Math.abs(p.im).toPrecision(12)+'i';
 cancelAnimationFrame(frame);g.clearRect(0,0,canvas.width,canvas.height);
 frame=requestAnimationFrame(()=>{frame=0;if(!selected||cfg.fractal!=='mandelbrot')return;
 const {re,im}=selected,N=canvas.width,M=128,R=Math.max(2,Math.sqrt(Math.hypot(re,im))+1),extent=R*1.08,img=g.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 let a=(2*(x+.5)/N-1)*extent,b=(1-2*(y+.5)/N)*extent,k=0;
 while(k<M&&a*a+b*b<=R*R){const t=a*a-b*b+re;b=2*a*b+im;a=t;k++;}
 const i=4*(y*N+x),v=k===M?0:Math.min(1,Math.log1p(k)/Math.log(25));
 img.data[i]=k===M?4:15+85*v;img.data[i+1]=k===M?8:30+160*v;img.data[i+2]=k===M?13:48+170*v;img.data[i+3]=255;
 }g.putImageData(img,0,0);
 });
}
function picked(p){if(cfg.fractal!=='mandelbrot')return;if(live||!panel.hidden)show(p);}
function toggle(){if(cfg.fractal!=='mandelbrot')return;live=!live;if(live&&pin)show(pin);needDraw=true;}
panel.querySelector('button').onclick=()=>{clear();needDraw=true;};
window.JuliaLens={get live(){return live;},buttonBox:null,show,picked,clear,sync,toggle};
})();


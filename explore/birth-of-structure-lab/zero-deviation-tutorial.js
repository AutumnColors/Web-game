/* Standalone zero/deviation tutorial; owns its canvas and controls. */
(()=>{
'use strict';
const A=window.ZeroDeviationMath,canvas=document.getElementById("zero-canvas");
let Wd=0,Hd=0,DPR=1;
function redraw(){DPR=Math.min(2,window.devicePixelRatio||1);Wd=canvas.width=Math.max(1,Math.round(canvas.clientWidth*DPR));Hd=canvas.height=Math.max(1,Math.round(canvas.clientHeight*DPR));draw(canvas.getContext("2d"));}
const stages=[
 ['Absolute zero','A zero-preserving rule sends 0 to 0. A constant zero field carries no spatial distinction. In this panel we display the difference from a reference orbit, not the orbit itself.',0],
 ['The first deviation','Start with ε(x+iy) around the critical point. Under z²−1 the reference goes 0 → −1 → 0; the exact difference obeys d′=2zd+d². Two steps contract small deviations.',2],
 ['A direction that amplifies','Use the positive repelling fixed point p=(1+√(1−4c))/2 instead. The same deviation now grows locally by |2p| per step. The view reports displacement divided by its initial amplitude.',4],
 ['The whole plane evolves','Each pixel is an independent initial condition. The first escape time under z²+c produces a finite approximation to the filled Julia set. This is not emergence from a uniform infinitesimal field.',8],
 ['Recover the geometry backwards','Start at εe^(iθ), and apply both inverse branches ±√(z−c). Each step doubles the number of preimages counted with multiplicity. Their distribution approaches the Julia set for nonexceptional seeds.',8],
 ['Try to break the destination','Use the exact same inverse machine with different c and seeds. c=0 with nonzero seed gives a circle, c=−2 gives a line segment, c=−1 gives the Basilica. c=0 with seed zero is exceptional and stays zero.',12]
];
const dock=document.createElement('section');dock.id='zero-deviation-dock';dock.hidden=true;
dock.innerHTML='<details open><summary></summary><p data-why></p><p data-read aria-live="polite"></p></details><div class="uni-actions"><button data-back>← Back</button><button data-reset>Restore step</button><button data-next>Next →</button><button data-stop>Stop</button></div><details><summary>Explore · controls</summary><label>Evolution rule <select data-c><option value="-1">c = −1 · Basilica</option><option value="0">c = 0 · circle</option><option value="-2">c = −2 · interval</option><option value="-0.75">c = −0.75 · parabolic</option></select></label><label>Seed log₁₀ ε <input data-eps type="range" min="-14" max="-1" step="1"></label><label><input type="checkbox" data-zero> Exact zero seed</label><label>Seed angle <input data-angle type="range" min="0" max="360" step="15"></label><label>Generation <input data-n type="range" min="0" max="14" step="1"><output data-count></output></label><label>Zoom <input data-zoom type="range" min="1" max="8" step=".25"></label></details>';
document.body.append(dock);
const q=s=>dock.querySelector(s),lesson=dock.querySelector('details');
let active=false,stage=0,c=-1,eps=1e-6,zero=true,angle=0,n=0,zoom=1,points=[],field=null,span=1,caption='';
function restore(){c=-1;eps=1e-6;zero=stage===0;angle=0;n=stages[stage][2];zoom=1;refresh()}
function setStage(i){if(i<0||i>=stages.length)return;stage=i;restore()}
function start(){active=true;dock.hidden=false;lesson.open=true;setStage(0)}
function stop(){if(window.parent!==window){window.parent.postMessage({type:'close-lab-tutorial'},location.origin);}else location.href='./';}
function compute(){points=[];field=null;span=1;const e=zero?0:eps,t=angle*Math.PI/180,seed=[e*Math.cos(t),e*Math.sin(t)];
 if(stage<=2){const ref=stage===2?A.repeller(c):[0,0];let max=0;for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++){const x=i/8,y=j/8,d=[e*(x*Math.cos(t)-y*Math.sin(t)),e*(x*Math.sin(t)+y*Math.cos(t))],h=A.deviation(c,ref,d,n);max=Math.max(max,A.abs(h));if(h.every(Number.isFinite))points.push(A.scale(h,1/eps));}span=Math.max(1.5,max/eps*1.1);caption='Reference '+(stage===2?'repelling fixed point':'critical point')+' · max |Δ| = '+max.toExponential(3)+' · max |Δ|/ε = '+(max/eps).toExponential(3)+'. Axes show Δ/ε; view auto-fits.';}
 else if(stage===3){span=2.2;const m=180;field=document.createElement('canvas');field.width=field.height=m;const g=field.getContext('2d'),im=g.createImageData(m,m);let bounded=0;for(let j=0;j<m;j++)for(let i=0;i<m;i++){const k=A.escape(c,[(i+.5)/m*2*span-span,span-(j+.5)/m*2*span],n),p=4*(j*m+i);if(k<0){im.data[p]=20;im.data[p+1]=36;im.data[p+2]=50;bounded++}else{im.data[p]=Math.min(255,35+k*13);im.data[p+1]=Math.min(255,90+k*9);im.data[p+2]=Math.min(255,130+k*7)}im.data[p+3]=255;}g.putImageData(im,0,0);caption='Full-plane grid: '+m+' × '+m+' · '+(100*bounded/m**2).toFixed(1)+'% not escaped by step '+n+' (finite estimate). Seed controls do not apply.';}
 else{span=2.2;points=A.preimages(c,seed,n);caption='Inverse depth '+n+' · '+points.length+' branches with multiplicity · seed |z| = '+e.toExponential(2)+'. '+(c===0&&e===0?'Exceptional seed: all branches remain zero.':'Finite preimage cloud; not a convergence proof.');}
}
function refresh(){if(!active)return;compute();jump(stage);lesson.querySelector('summary').textContent=(stage+1)+' / '+stages.length+' · '+stages[stage][0];q('[data-why]').textContent=stages[stage][1];q('[data-read]').textContent=caption;q('[data-back]').disabled=stage===0;q('[data-next]').disabled=stage===stages.length-1;q('[data-c]').value=c;q('[data-eps]').value=Math.log10(eps);q('[data-zero]').checked=zero;q('[data-angle]').value=angle;q('[data-n]').value=n;q('[data-count]').textContent=n;q('[data-zoom]').value=zoom;action(n===14?'Reset generation':'Advance one generation',()=>{n=n===14?0:n+1;refresh()});redraw()}
function draw(g){if(!active)return;const w=Wd,h=Hd,d=DPR;g.save();g.setTransform(1,0,0,1,0,0);g.fillStyle='#0c1520';g.fillRect(0,0,w,h);const s=Math.min(w,h)*.45/span*zoom,X=x=>w/2+x*s,Y=y=>h/2-y*s;
 if(field){g.imageSmoothingEnabled=false;g.drawImage(field,X(-span),Y(span),span*2*s,span*2*s);}
 else{g.strokeStyle='#46576b';g.lineWidth=d;g.beginPath();g.moveTo(0,Y(0));g.lineTo(w,Y(0));g.moveTo(X(0),0);g.lineTo(X(0),h);g.stroke();g.fillStyle=stage<=2?'#ffcb75':'#73e2d0';const r=points.length>2000?1*d:points.length>100?1.6*d:3*d;for(const [x,y] of points){const a=X(x),b=Y(y);if(a<0||b<0||a>w||b>h)continue;g.fillRect(a-r,b-r,r*2,r*2)}}
 g.fillStyle='#e3edf5';g.font=12*d+'px system-ui';g.fillText(stage<=2?'Displacement / ε':'Complex plane',12*d,20*d);g.fillText('c = '+c+' · n = '+n,12*d,36*d);g.fillText('Scale: '+(span/zoom).toPrecision(3)+' per half-frame',12*d,h-12*d);g.restore()}
q('[data-back]').onclick=()=>setStage(stage-1);q('[data-next]').onclick=()=>setStage(stage+1);q('[data-reset]').onclick=restore;q('[data-stop]').onclick=stop;
for(const [key,set] of Object.entries({c:v=>c=+v,eps:v=>eps=10**+v,angle:v=>angle=+v,n:v=>n=+v,zoom:v=>zoom=+v})){q('[data-'+key+']').oninput=e=>{set(e.target.value);refresh()}}
q('[data-zero]').onchange=e=>{zero=e.target.checked;refresh()};
const select=document.createElement('select');select.setAttribute('aria-label','Jump to section');stages.forEach((x,i)=>select.add(new Option((i+1)+' · '+x[0],i)));select.onchange=()=>setStage(Number(select.value));dock.prepend(select);
const jump=i=>select.value=String(i);
const advance=document.createElement('button');advance.type='button';lesson.append(advance);
const action=(label,fn)=>{advance.textContent=label;advance.onclick=fn;};
new ResizeObserver(()=>{if(active)redraw();}).observe(canvas);
q('[data-stop]').textContent='Finish tutorial';start();
})();

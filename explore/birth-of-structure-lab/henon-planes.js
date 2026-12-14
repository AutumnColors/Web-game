/* Two conditional slices of a single state in C². The worker and palette are
 * the same as the native Hénon family; no independent clock or renderer model. */
(()=>{
'use strict';
const F=window.FractalLab,K=FamilyKernels.kernel;
const active=()=>cfg.fractal==='henon'&&!cfg.polar&&!cfg.bottcher;
const z=()=>cfg.henonZ||{re:0,im:0};
const w=()=>cfg.fk.henon.w;
const mode=()=>cfg.henonView||'both';
const time=()=>cfg.henonTime||0;
const state=()=>[z().re,z().im,w().re,w().im];
const params=()=>{const p=cfg.fk.henon;return [[p.c.re,p.c.im],p.memory];};
let history=[],historyKey='',jobs={},rects=[],layoutKey='',uiKey='';
const bar=document.createElement('section');
bar.id='henon-planes-controls';bar.hidden=true;
bar.setAttribute('aria-label','Hénon synchronized planes');
bar.innerHTML='<div class="henon-modes"><button data-plane="both">Both</button><button data-plane="present">Present</button><button data-plane="memory">Memory</button></div><div class="henon-clock"><button id="henon-back" aria-label="Previous Hénon orbit step">−1</button><output id="henon-time"></output><button id="henon-next" aria-label="Next Hénon orbit step">+1</button></div><output id="henon-probe" aria-live="polite"></output>';
const style=document.createElement('style');
style.textContent='#henon-planes-controls{position:fixed;top:calc(var(--viewer-top,0px) + 52px);left:56px;right:8px;max-width:530px;z-index:11;display:flex;flex-wrap:wrap;gap:4px 8px;padding:6px;background:#101624ed;border:1px solid #73869c;border-radius:8px;color:#eef5fb;font:12px system-ui}#henon-planes-controls[hidden],body:has(#cfg.on) #henon-planes-controls{display:none!important}#henon-planes-controls button{min-height:32px;padding:4px 9px;color:inherit;background:#26354a;border:1px solid #68798c;border-radius:5px;font:inherit}#henon-planes-controls button[aria-pressed=true]{background:#256861;border-color:#7ce4d7}#henon-planes-controls button:disabled{opacity:.4}#henon-planes-controls .henon-modes,#henon-planes-controls .henon-clock{display:flex;align-items:center;gap:3px}#henon-probe{flex-basis:100%;font-size:11px;line-height:1.35;overflow-wrap:anywhere}';
document.head.append(style);document.body.append(bar);
const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(5)).toString():'unavailable';
const complex=p=>fmt(p.re)+(p.im<0?' − ':' + ')+fmt(Math.abs(p.im))+'i';
const locked=()=>{
 const s=window.birthExpeditionStatus?.();
 return !!window.birthRecordingActive?.()||!!window.birthExpeditionActive?.()&&(!s?.manualStep||s.stepPending);
};
function controls(){
 const show=active()&&!cfg.clean&&!window.birthFullCleanView?.()&&!document.getElementById('cfg').classList.contains('on');
 bar.hidden=!show;if(!show)return;
 const [c,a]=params(),s=state(),limit=itFor(view.w);
 const key=JSON.stringify([mode(),time(),s,c,a,limit,locked(),history.length]);
 if(key===uiKey)return;uiKey=key;
 for(const b of bar.querySelectorAll('[data-plane]'))b.setAttribute('aria-pressed',String(b.dataset.plane===mode()));
 const prior=history.at(-1);
 bar.querySelector('#henon-back').disabled=locked()||(a===0&&!prior);
 bar.querySelector('#henon-next').disabled=locked();
 bar.querySelector('#henon-time').textContent='t = '+time();
 const f=K.henonGreen(s,c,a,false,limit),b=K.henonGreen(s,c,a,true,limit),d=f-K.henonGreen(s,c,0,false,limit);
 bar.querySelector('#henon-probe').textContent='z = '+complex(z())+' · w = '+complex(w())+' | G+ '+fmt(f)+' · G− '+fmt(b)+' · G+G− '+fmt(b===null?null:f*b)+' · ΔG+ '+fmt(d);
}
function update(s,t){
 const next=F.clone(cfg);next.henonZ={re:s[0],im:s[1]};next.fk.henon.w={re:s[2],im:s[3]};next.henonTime=t;
 F.apply(next,{...view});historyKey=JSON.stringify([state(),time(),params()]);controls();
}
function select(plane,p){
 if(!active()||locked()||!['present','memory'].includes(plane)||!p.every(Number.isFinite))return false;
 const s=state();s.splice(plane==='present'?0:2,2,...p);history=[];update(s,0);return true;
}
function step(dir){
 if(!active()||locked()||![1,-1].includes(dir))return false;
 const s=state(),[c,a]=params(),t=time();let next;
 if(dir===-1&&history.length){next=history.pop();}
 else if(dir===-1&&a===0)return false;
 else next=K.henonStep(s,c,a,dir===-1);
 if(!Number.isSafeInteger(t+dir)||!next.every(Number.isFinite)||Math.max(...next.map(Math.abs))>1e12){F.toast('Orbit left the supported coordinate range');return false;}
 if(dir===1){history.push(s);if(history.length>4096)history.shift();}
 update(next,t+dir);return true;
}
bar.querySelector('#henon-back').onclick=()=>step(-1);
bar.querySelector('#henon-next').onclick=()=>step(1);
for(const b of bar.querySelectorAll('[data-plane]'))b.onclick=()=>{
 if(!active())return;
 // Presentation only: do not restart the selected orbit or parameter.
 cfg.henonView=b.dataset.plane;F.writeHash();needDraw=true;sync();
};
function layout(){
 const clean=cfg.clean||window.birthFullCleanView?.()||window.birthRecordingActive?.();
 const r=cv.getBoundingClientRect(),dock=document.getElementById('birth-step-preview'),dr=dock?.getBoundingClientRect();
 const bottom=!clean&&dock&&!dock.hidden&&dr.height>0?Math.min(Hd,Math.max(0,(dr.top-r.top)*DPR)):Hd;
 // Reserve the actual controls height, and the native toolbar's left column.
 const top=clean?0:Math.min(bottom*.35,Math.max(48*DPR,(bar.getBoundingClientRect().bottom-r.top+6)*DPR));
 const left=clean?0:Math.min(54*DPR,Wd*.16),right=Wd-4*DPR;
 const width=Math.max(2,right-left),height=Math.max(2,bottom-top-4*DPR),gap=4*DPR;
 const make=(plane,x,y,ww,hh)=>({plane,x,y,w:Math.max(2,ww),h:Math.max(2,hh)});
 if(mode()!=='both')return [make(mode(),left,top,width,height)];
 if(Wd/DPR>=700&&width>height*.95){const half=(width-gap)/2;return [make('present',left,top,half,height),make('memory',left+half+gap,top,half,height)];}
 const half=(height-gap)/2;return [make('present',left,top,width,half),make('memory',left,top+half+gap,width,half)];
}
function hit(x,y){return rects.find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)||null;}
function map(x,y,r){return r?[Wd/2+(x-r.x-r.w/2)*Wd/r.w,Hd/2+(y-r.y-r.h/2)*Wd/r.w]:[x,y];}
function sync(){
 if(!active()){
  bar.hidden=true;for(const j of Object.values(jobs))cancel(j.id);jobs={};rects=[];layoutKey='';history=[];historyKey='';return;
 }
 const hk=JSON.stringify([state(),time(),params()]);
 if(hk!==historyKey){history=[];historyKey=hk;}
 controls();const next=layout(),lk=JSON.stringify(next);
 if(lk!==layoutKey){layoutKey=lk;rects=next;needDraw=true;}
 const [c,a]=params(),s=state(),iterations=itFor(view.w);
 const budget=window.birthPreviewQuality?Math.min(iterations,window.birthPreviewQuality.iterations):iterations;
 for(const plane of ['present','memory']){
  const r=rects.find(r=>r.plane===plane),old=jobs[plane];
  if(!r){if(old)cancel(old.id);delete jobs[plane];continue;}
  const divisor=window.birthPreviewQuality?.divisor||1,scale=Math.min(1/divisor,900/Math.max(r.w,r.h));
  const W=Math.max(2,Math.round(r.w*scale)),H=Math.max(2,Math.round(r.h*scale));
  const fixed=plane==='present'?s.slice(2):s.slice(0,2);
  const key=JSON.stringify([c,a,fixed,view.cx,view.cy,view.w,view.a,W,H,budget,cfg.mode,cfg.palette]);
  if(old?.key===key)continue;
  if(old)cancel(old.id);
  const j=jobs[plane]={key,id:0,img:null};
  const e=plane==='memory'?{...eng,henonFixedZ:fixed}:eng;
  j.id=render('henon-'+plane,{...view},W,H,budget,e,true,L=>{
   if(jobs[plane]!==j||!active())return;
   j.img=paintFamily(L,cfg.mode);needDraw=true;
  });
  needDraw=true;
 }
}
function ready(){return active()&&rects.length>0&&rects.every(r=>jobs[r.plane]?.img);}
function draw(g,overlays){
 if(!active())return false;
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#080c14';g.fillRect(0,0,Wd,Hd);
 for(const r of rects){
  const j=jobs[r.plane],p=r.plane==='present'?z():w(),other=r.plane==='present'?w():z(),color=r.plane==='present'?'#72e5e8':'#ffbd75';
  g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();
  if(j?.img)g.drawImage(j.img,r.x,r.y,r.w,r.h);
  else{g.fillStyle='#141e2b';g.fillRect(r.x,r.y,r.w,r.h);}
  g.strokeStyle=color;g.lineWidth=DPR;g.strokeRect(r.x+.5*DPR,r.y+.5*DPR,r.w-DPR,r.h-DPR);
  const [px,py]=toScreen(p.re,p.im),x=r.x+r.w/2+(px-Wd/2)*r.w/Wd,y=r.y+r.h/2+(py-Hd/2)*r.w/Wd;
  g.beginPath();g.arc(x,y,6*DPR,0,Math.PI*2);g.strokeStyle='#000';g.lineWidth=4*DPR;g.stroke();g.strokeStyle=color;g.lineWidth=2*DPR;g.stroke();
  g.fillStyle='#101624e8';g.fillRect(r.x,r.y,r.w,39*DPR);
  g.fillStyle=color;g.font='600 '+12*DPR+'px system-ui';g.fillText(r.plane==='present'?'Present · z plane':'Memory · w plane',r.x+7*DPR,r.y+15*DPR,r.w-14*DPR);
  g.font=11*DPR+'px system-ui';g.fillStyle='#e1e7f0';g.fillText((r.plane==='present'?'fixed w = ':'fixed z = ')+complex(other)+' · t = '+time(),r.x+7*DPR,r.y+31*DPR,r.w-14*DPR);
  if(!j?.img){g.fillStyle='#fff';g.fillText('Computing…',r.x+8*DPR,r.y+55*DPR);}
  g.restore();
 }
 return true;
}
window.HenonPlanes={active,ready,sync,draw,hit,map,select,step,status:()=>({active:active(),layout:mode(),time:time(),state:state(),rects:rects.map(r=>({...r})),ready:!!ready()})};
})();

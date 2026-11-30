/* Shared post-expedition raster unfolding. No orbit or boundary reconstruction. */
(()=>{
'use strict';
const F=window.FractalLab, supported=m=>m==='accumulation'||m==='delta';
const names=['Fundamental view','Locate midpoint · h/2','Reflect upper half across x = 0','Reflect upper-right across y = h/2','Keep lower stripe'];
let completed=null,source=null,step=0,restore=null,token=0;
const trigger=document.createElement('button');trigger.className='pill';trigger.type='button';trigger.textContent='Unfold boundary';trigger.hidden=true;trigger.style.cssText='display:none;position:fixed;z-index:16;left:50%;transform:translateX(-50%);top:calc(var(--viewer-top,60px) + 58px);white-space:nowrap';document.body.append(trigger);
const dialog=document.createElement('dialog');dialog.style.cssText='box-sizing:border-box;width:min(96vw,1100px);max-height:94dvh;background:#101624;color:white;border:1px solid #ffffff40;border-radius:12px;padding:12px;overflow:auto';
dialog.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>Boundary unfolding</strong><button class="pill small" data-close>Close</button></div><p data-label aria-live="polite"></p><div style="display:grid;place-items:center;background:#252b35;min-height:50px"><canvas style="display:block;max-width:100%;max-height:57dvh;object-fit:contain;image-rendering:pixelated"></canvas></div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center"><button class="pill small" data-prev>← Back</button><button class="pill small" data-next>Next →</button><button class="pill small" data-reset>Rewind</button><label><input type="checkbox" data-guides checked> Guides</label><button class="pill small" data-save>Save frame</button></div>';
document.body.append(dialog);
const q=s=>dialog.querySelector(s),out=q('canvas'),label=q('[data-label]'),prev=q('[data-prev]'),next=q('[data-next]'),reset=q('[data-reset]'),guides=q('[data-guides]'),save=q('[data-save]');
function enable(on){prev.disabled=!on||step===0;next.disabled=!on||step===4;reset.disabled=!on||step===0;save.disabled=!on;guides.disabled=!on;}
function copy(ctx,s,sx,sy,w,h,dx,dy,flipX=false,flipY=false){ctx.save();ctx.translate(dx+(flipX?w:0),dy+(flipY?h:0));ctx.scale(flipX?-1:1,flipY?-1:1);ctx.drawImage(s,sx,sy,w,h,0,0,w,h);ctx.restore();}
function paint(){if(!source)return;const w=source.width,h=source.height/2,wide=step>=2,final=step===4;out.width=wide?2*w:w;out.height=final?h:2*h;const ctx=out.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,out.width,out.height);
 if(final){copy(ctx,source,0,h,w,h,0,0);copy(ctx,source,0,0,w,h,w,0,true,true);}
 else{ctx.drawImage(source,0,0);if(step===2)copy(ctx,source,0,0,w,h,w,0,true,false);if(step===3)copy(ctx,source,0,0,w,h,w,h,true,true);}
 if(guides.checked&&step>0&&!final){ctx.save();ctx.strokeStyle='#ffbd55';ctx.lineWidth=Math.max(1,Math.round(w/500));ctx.setLineDash([Math.max(4,w/70),Math.max(3,w/110)]);ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(out.width,h);if(wide){ctx.moveTo(w,0);ctx.lineTo(w,2*h);}ctx.stroke();ctx.restore();}
 label.textContent=(step+1)+' / 5 · '+names[step];enable(true);
}
function waitForFrame(id){return new Promise((resolve,reject)=>{const start=performance.now();function check(){if(id!==token){reject(Error('Unfolding closed'));return;}if(F.settled()){F.draw(false);resolve();return;}if(performance.now()-start>30000){reject(Error('Fundamental view is not ready; try again'));return;}requestAnimationFrame(check);}requestAnimationFrame(check);});}
function close(){token++;source=null;if(restore){const r=restore;restore=null;F.apply(r.config,r.camera);}if(dialog.open)dialog.close();}
dialog.addEventListener('cancel',e=>{e.preventDefault();close();});q('[data-close]').onclick=close;
prev.onclick=()=>{if(step>0){step--;paint();}};next.onclick=()=>{if(step<4){step++;paint();}};reset.onclick=()=>{step=0;paint();};guides.onchange=paint;
save.onclick=()=>{out.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='unfolding-'+step+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');};
window.birthUnfoldReady=mode=>{completed=supported(mode)?mode:null;};
window.birthUnfoldClear=()=>{completed=null;};
trigger.onclick=async()=>{if(dialog.open)return;const status=window.birthExpeditionStatus?.();if(!F.settled()||status?.stepPending)return;const id=++token;source=null;step=0;restore={config:F.clone(F.cfg),camera:{...F.view}};dialog.showModal();out.width=out.height=1;label.textContent='Preparing fundamental view…';enable(false);try{
 const c=F.clone(F.cfg);if(c.fractal!=='julia')throw Error('Unfolding requires a Julia image');if(!['escape','binary','potential','sens','ridges','waves','flat'].includes(c.mode))c.mode='escape';
 const span=logFundamentalSpan(c);if(!(span<2*Math.PI))throw Error('No supported fundamental domain for this polynomial');
 if(!zeroLog(c)||c.logDomain!=='fundamental'||Math.abs(c.logAngleSpan-span)>1e-9){if(!setCoord(c,'logpolar'))throw Error('Could not enter log-polar coordinates');c.logDomain='fundamental';c.logAngleSpan=span;F.apply(c,{...F.view,cx:0,cy:0,a:span/2});}
 await waitForFrame(id);if(id!==token)return;
 const cv=F.canvas;source=document.createElement('canvas');source.width=cv.width;source.height=cv.height+(cv.height%2);const ctx=source.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(cv,0,0);if(cv.height%2)ctx.drawImage(cv,0,cv.height-1,cv.width,1,0,cv.height,cv.width,1);paint();F.draw();
 }catch(e){if(id!==token)return;label.textContent=e.message;enable(false);}
};
function sync(){const s=window.birthExpeditionStatus?.(),active=s?.stage==='running'||s?.stage==='paused',cfgOpen=document.getElementById('cfg')?.classList.contains('on');if(active||s?.stage==='preparing')completed=null;const ready=(supported(s?.mode)&&s.limitReached&&!s.recording&&!s.stepPending)||(!active&&!!completed);if(cfgOpen)completed=null;const show=ready&&!cfgOpen&&!dialog.open&&!document.body.classList.contains('clean');trigger.hidden=!show;trigger.style.display=show?'':'none';trigger.disabled=!F.settled();requestAnimationFrame(sync);}sync();
})();

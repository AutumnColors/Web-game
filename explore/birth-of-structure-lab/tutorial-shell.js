/* Shared tutorial shell: one measured viewport, one active tutorial, no separate renderer. */
(()=>{
'use strict';
const entries=new Map(),root=document.documentElement,canvas=window.FractalLab.canvas;
let current=null,frame=0,lastSize='';
const style=document.createElement('style');style.textContent=
'body.tutorial-running:not(.clean-view):not(:has(#cfg.on)) #c{height:var(--tutorial-canvas-height,calc(100dvh - var(--viewer-top,0px)))}'+
'.tutorial-dock{position:fixed;bottom:0;left:0;right:0;z-index:2203;max-height:42dvh;overflow:auto;overscroll-behavior:contain;background:#101624;color:white;border-top:1px solid #ffffff35;padding:6px 10px calc(6px + env(safe-area-inset-bottom));font:13px system-ui;touch-action:pan-y}'+
'.tutorial-dock[hidden],body.clean-view .tutorial-dock,body:has(#cfg.on) .tutorial-dock{display:none!important}.tutorial-dock summary{cursor:pointer;font-weight:650;padding:4px 0}.tutorial-dock p{margin:4px 0 7px;line-height:1.35;color:#c8d4df}'+
'.tutorial-dock button,.tutorial-dock select,.tutorial-dock input[type=number]{font:inherit;color:white;background:#223047;border:1px solid #506176;border-radius:7px;padding:6px;min-height:36px}.tutorial-dock button:disabled{opacity:.4}.tutorial-dock .tutorial-actions{display:flex;gap:5px;justify-content:center}.tutorial-actions button{flex:1;max-width:155px}.tutorial-dock label{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:3px 0}.tutorial-dock [hidden]{display:none!important}'+
'.tutorial-dock .tutorial-experiment{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0}.tutorial-experiment button{border-color:#5ec9b7;color:#e1fff8}.tutorial-dock .tutorial-jump{max-width:100%;width:100%;margin:4px 0}.tutorial-dock .tutorial-jump[hidden]{display:none!important}'+
'@media(max-height:500px){.tutorial-dock{max-height:44dvh;padding-top:3px;padding-bottom:3px}.tutorial-dock p{font-size:12px;margin:2px 0}.tutorial-dock button{min-height:30px}}';
document.head.append(style);
function sync(){
 const dock=current?.dock,visible=!!dock&&!dock.hidden&&getComputedStyle(dock).display!=='none';
 const bounds=window.birthSyncViewerWorkspace?.();
 if(visible&&bounds)root.style.setProperty('--tutorial-canvas-height',Math.max(2,bounds.bottom-canvas.getBoundingClientRect().top)+'px');
 else root.style.removeProperty('--tutorial-canvas-height');
 const size=canvas.clientWidth+':'+canvas.clientHeight;
 if(size!==lastSize){lastSize=size;resize();}
}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;sync();});}
// Explicit mode transitions can replace a tall dock with a short one. Commit the
// canvas layout and backing dimensions together before accepting the next tap.
function flush(){if(frame){cancelAnimationFrame(frame);frame=0;}sync();}
const observer=new ResizeObserver(schedule);observer.observe(canvas);
const header=document.getElementById('site-common-chrome');if(header)observer.observe(header);
new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
const cfg=document.getElementById('cfg');if(cfg)new MutationObserver(schedule).observe(cfg,{attributes:true,attributeFilter:['class']});
window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
function register(id,dock,stop){dock.classList.add('tutorial-dock');for(const el of dock.querySelectorAll('.basilica-actions,.inf-actions,.uni-actions'))el.classList.add('tutorial-actions');entries.set(id,{id,dock,stop});observer.observe(dock);}
function activate(id){const entry=entries.get(id);if(!entry)throw Error('Unknown tutorial '+id);if(current&&current!==entry)current.stop();current=entry;document.body.classList.add('tutorial-running');schedule();}
function deactivate(id){if(current?.id!==id)return;current=null;document.body.classList.remove('tutorial-running');root.style.removeProperty('--tutorial-canvas-height');schedule();}
function navigation(dock,titles,onSelect){const select=document.createElement('select');select.className='tutorial-jump';select.setAttribute('aria-label','Jump to lesson');titles.forEach((title,i)=>select.add(new Option((i+1)+' · '+title,i)));select.onchange=()=>onSelect(Number(select.value));const controls=dock.querySelector('details:nth-of-type(2)');controls.insertBefore(select,controls.children[1]||null);return i=>{select.value=String(i);};}
function experiment(lesson,label,action){const box=document.createElement('div');box.className='tutorial-experiment';const button=document.createElement('button');button.type='button';box.append(button);lesson.append(box);return (text,fn)=>{box.hidden=!text;button.textContent=text||label;button.onclick=fn||action||null;};}
window.TutorialShell={register,activate,deactivate,sync:schedule,flush,navigation,experiment,stopActive:()=>current?.stop(),activeDock:()=>current?.dock??null};
})();
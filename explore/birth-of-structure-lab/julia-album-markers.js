'use strict';
// Known quadratic centers and personal (browser-local JSON) landmarks.
const JuliaAlbumMarkers=(()=>{
 const key='universal-lab-mandelbrot-pins-v1';
 const realCenters=[0,-1,-1.3107026413368328,-1.3815474844320615,-1.3969453597045606,-1.4002530812147828];
 const known=realCenters.map((re,i)=>({re,im:0,period:2**i}));
 known.push({re:FeigenbaumDirections.center,im:0,accumulation:true});
 let enabled=true,points=known,inFlight=null,attempted=false,saved=[];
 const valid=p=>p&&Number.isFinite(p.re)&&Number.isFinite(p.im);
 const equals=(a,b)=>a.re===b.re&&a.im===b.im;
 try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(data))saved=data.filter(valid).map(({re,im})=>({re,im}));}catch(_){}
 function load(){
  if(attempted)return inFlight||Promise.resolve(points);
  attempted=true;
  inFlight=fetch('../julia-album/combinatorial.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{
   if(!Array.isArray(data.records))throw Error('Invalid center dictionary');
   const catalog=data.records.filter(r=>r.degree===2&&valid(r.c)).map(r=>({...r.c,period:r.period}));
   // Use dictionary coordinates when available and retain the deeper real cascade.
   points=[...catalog,...known.filter(p=>p.accumulation||!catalog.some(c=>equals(c,p)))];
   return points;
  }).catch(()=>points).finally(()=>{inFlight=null;needDraw=true;});
  return inFlight;
 }
 function isSaved(p){return valid(p)&&saved.some(q=>equals(q,p));}
 function toggle(p){
  if(!valid(p))return false;
  const old=isSaved(p),next=old?saved.filter(q=>!equals(q,p)):[...saved,{re:p.re,im:p.im}];
  try{localStorage.setItem(key,JSON.stringify(next));}catch(_){toast('Could not save pin: browser storage unavailable');return old;}
  saved=next;needDraw=true;syncSelected();return !old;
 }
 function mount(root){
  const label=document.createElement('label'),input=document.createElement('input');
  label.style.cssText='display:flex;align-items:center;gap:9px;padding:8px 0';
  input.type='checkbox';input.id='juliaAlbumMarkers';input.checked=enabled;
  label.append(input,document.createTextNode('◇ Known centers + Feigenbaum'));
  root.append(label);
  input.onchange=()=>{enabled=input.checked;needDraw=true;if(enabled)load();};
  mountViewerPins(root,'personalMandelbrotPins',()=>saved,toggle,p=>{applyConfig({...clone(cfg),polar:false,logPolar:false,bottcher:false},{...view,cx:p.re,cy:p.im});setMandelbrotPin(p);});
  if(enabled)load();
 }
 function snap(x,y,config,project,radius=16){
  if(config.fractal!=='mandelbrot'||config.bottcher||config.clean)return null;
  let best=null,distance=radius;
  for(const c of [...saved,...(enabled?points:[])])for(const p of project(c.re,c.im)){
   if(!visible(p)||x<p.x0||y<p.y0||x>p.x0+p.w||y>p.y0+p.h)continue;
   const d=Math.hypot(p.x-x,p.y-y);if(d<distance){distance=d;best=c;}
  }
  return best;
 }
 function visible(p){return Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=p.x0&&p.y>=p.y0&&p.x<=p.x0+p.w&&p.y<=p.y0+p.h;}
 const control=viewerPinButton('mandelbrot-pin-toggle');
 control.onclick=()=>{if(pin&&cfg.fractal==='mandelbrot')toggle(pin);};
 document.body.append(control);
 function syncSelected(){
  control.hidden=cfg.fractal!=='mandelbrot'||!pin||cfg.clean||document.getElementById('cfg').classList.contains('on')||document.body.classList.contains('clean-view');
  if(!control.hidden){const t=isSaved(pin)?'Unpin point':'Pin point';if(control.textContent!==t)control.textContent=t;}
 }
 function draw(g,config,project){
  if(config.fractal!=='mandelbrot'||config.bottcher)return;
  if(enabled&&!attempted)load();
  g.save();g.strokeStyle='#251b14';g.lineWidth=1.25;
  const occupied=[];
  const list=[...(enabled?points.filter(p=>!isSaved(p)):[]),...saved.map(p=>({...p,personal:true}))];
  for(const c of list)for(const p of project(c.re,c.im)){
   if(!visible(p))continue;
   const {x,y}=p,r=c.personal?5:c.accumulation?6:4;
   g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();
   g.fillStyle=c.personal?'#66e0ff':c.accumulation?'#ff9f43':'#ffe5a3';
   g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fill();g.stroke();
   const label=c.personal?'Pin':c.accumulation?'Feigenbaum ∞':c.period?'P'+c.period:'';
   // Avoid a cloud of overlapping labels at overview scale. Feigenbaum gets priority.
   if(label&&(c.personal||c.accumulation||!occupied.some(q=>Math.hypot(x-q.x,y-q.y)<35))){
    g.font='bold 11px system-ui';g.strokeStyle='#101624';g.lineWidth=3;g.strokeText(label,x+8,y-8);g.fillText(label,x+8,y-8);occupied.push({x,y});
   }
   g.restore();
  }
  g.restore();
 }
 // The point selection control is independent of canvas repaint and disappears on landing/clean view.
 function sync(){syncSelected();setTimeout(sync,150);}
 document.addEventListener('DOMContentLoaded',sync);
 return {mount,draw,snap,isSaved,toggle,load};
})();

function mountViewerPins(root,id,get,toggle,jump){
  const list=document.createElement('details');list.id=id;
  function render(){
   const saved=get();list.replaceChildren();const summary=document.createElement('summary');summary.textContent='My pins ('+saved.length+')';list.append(summary);
   if(!saved.length){const note=document.createElement('small');note.textContent='Select a point on the map, then Pin point.';list.append(note);}
   for(const p of saved){
    const row=document.createElement('div');row.style.cssText='display:flex;gap:5px;margin:5px 0';
    const go=document.createElement('button');go.type='button';go.className='opt';go.style.cssText='flex:1;min-width:0;overflow-wrap:anywhere';go.textContent=p.re.toPrecision(16)+' '+(p.im<0?'−':'+')+' '+Math.abs(p.im).toPrecision(16)+'i';
    go.onclick=()=>jump(p);
    const remove=document.createElement('button');remove.type='button';remove.textContent='Unpin';remove.onclick=()=>{toggle(p);render();};row.append(go,remove);list.append(row);
   }
  }
  render();root.append(list);
}
function viewerPinButton(id){
 const control=document.createElement('button');control.id=id;control.type='button';control.className='glass';control.hidden=true;
 control.style.cssText='position:fixed;right:calc(12px + env(safe-area-inset-right));bottom:calc(80px + env(safe-area-inset-bottom) + var(--step-preview-reserve,0px));z-index:12;padding:8px 12px;border-radius:15px;font-size:13px';
 return control;
}

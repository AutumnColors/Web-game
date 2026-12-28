/* First entry into the union of numerical real chaotic bands.
 * Native f iterations, including on normalized return-map displays.
 * An independent one-dimensional overlay, never a complex-plane basin. */
(()=>{
'use strict';
const M=ChaoticBands,Z=UniversalityReturnField.complex;
const COLORS={'0':'#42dfae','1':'#fff38a','2':'#ffbd56','3–4':'#ff873d','5–8':'#f95c69','9–16':'#d879ed','17–32':'#9164e7','33+':'#5675ed',escaped:'#8793a4',unresolved:'#ffffff'};
let enabled=false,horizon=128,cache=null,prepared=null;
function state(c){
 if(!ChaoticBandOverlay.available(c))return {reason:'Quadratic Cartesian Julia views only.'};
 if(c.seed.im!==0)return {reason:'Real parameters only; complex phase samples are not interval bands.'};
 const r=ChaoticBandOverlay.result(c);
 if(r.status!=='intervals')return {reason:r.reason||'No real bands resolved.'};
 if(prepared?.r!==r||prepared.horizon!==horizon)prepared={r,horizon,classifier:M.entryClassifier(c.seed.re,r,horizon)};
 return prepared;
}
function native(c,z){return c.returnMap?Z.mul(z,c.returnMap.scale):z;}
function display(c,x){return c.returnMap?Z.div(Z.C(x),c.returnMap.scale):Z.C(x);}
function projected(c,x,project){const q=display(c,x);return project(q.re,q.im);}
// Parameterize the projected physical real line near the camera, not from
// a remote origin: this avoids unnecessary cancellation at deep zoom.
function spans(c,project=spots){
 const center=native(c,Z.C(view.cx,view.cy)).re,step=view.w*(c.returnMap?Z.abs(c.returnMap.scale):1);
 const a=center-step/2,b=center+step/2;
 if(!(b>a)||!Number.isFinite(a)||!Number.isFinite(b))return [];
 const A=projected(c,a,project),B=projected(c,b,project),out=[];
 for(let i=0;i<A.length;i++){
  const p=A[i],q=B[i],dx=q.x-p.x,dy=q.y-p.y;
  if(![p.x,p.y,dx,dy].every(Number.isFinite)||(!dx&&!dy))continue;
  let lo=-Infinity,hi=Infinity;
  for(const [v,d,min,max] of [[p.x,dx,p.x0,p.x0+p.w],[p.y,dy,p.y0,p.y0+p.h]]){
   if(!d){if(v<min||v>max){lo=1;hi=0;break;}continue;}
   const t=(min-v)/d,u=(max-v)/d;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  }
  if(!(hi>lo)||!Number.isFinite(lo)||!Number.isFinite(hi))continue;
  const lerp=t=>({x:p.x+dx*t,y:p.y+dy*t});
  const xlo=a+(b-a)*lo,xhi=a+(b-a)*hi;
  if(!(xhi>xlo))continue;
  out.push({lo:xlo,hi:xhi,start:lerp(lo),end:lerp(hi),pane:p});
 }
 return out;
}
function sampled(c,s,classifier){
 const key=[c.seed.re,horizon,s.lo,s.hi].join('|');
 if(cache?.key===key)return cache.data;
 const data=classifier.sample(s.lo,s.hi,512);cache={key,data};return data;
}
function observation(c,project=spots){
 if(!enabled)return {reason:'Off'};
 const st=state(c);if(!st.classifier)return {reason:st.reason};
 const list=spans(c,project);
 if(!list.length)return {...st,reason:'Physical real axis is outside the view or below coordinate precision.'};
 return {...st,span:list[0],sample:sampled(c,list[0],st.classifier),list};
}
function draw(g,c,project){
 if(!enabled)return;
 const o=observation(c,project);if(!o.sample)return;
 g.save();
 for(const s of o.list){
  const data=sampled(c,s,o.classifier);if(!data)continue;
  const p=s.pane,dx=s.end.x-s.start.x,dy=s.end.y-s.start.y;
  g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();g.lineCap='butt';
  g.beginPath();g.moveTo(s.start.x,s.start.y);g.lineTo(s.end.x,s.end.y);g.strokeStyle='#0b1422';g.lineWidth=19;g.stroke();
  // Consolidate equal neighbors into contiguous segments. The band phase
  // overlay is drawn on top, leaving entry colors visible on both sides.
  for(let i=0;i<data.count;){
   let j=i+1;while(j<data.count&&data.values[j]===data.values[i])j++;
   g.beginPath();g.moveTo(s.start.x+dx*i/data.count,s.start.y+dy*i/data.count);g.lineTo(s.start.x+dx*j/data.count,s.start.y+dy*j/data.count);
   g.strokeStyle=COLORS[data.values[i]];g.lineWidth=15;g.stroke();i=j;
  }
  if(s===o.list[0]){
   const label='First entry · '+horizon+' steps · white = unresolved';
   g.font='bold 11px system-ui';g.textAlign='left';g.textBaseline='alphabetic';g.strokeStyle='#0c1724';g.fillStyle='#f8fafc';g.lineWidth=3;
   g.strokeText(label,p.x0+10,p.y0+32);g.fillText(label,p.x0+10,p.y0+32);
  }
  g.restore();
 }
 g.restore();
}
function lines(p,c){
 if(!enabled||!p)return [];
 const z=native(c,p);if(z.im!==0)return [];
 const st=state(c);if(!st.classifier)return [];
 const r=st.classifier.classify(z.re);
 return [r.kind==='entered'?'Band entry: '+r.n+' step'+(r.n===1?'':'s')+' · B'+(r.phase+1):r.kind==='escaped'?'Band entry: escaped · step '+r.n:'Band entry: unresolved after '+horizon];
}
function toggle(v){enabled=!!v;cache=null;needDraw=true;}
function mount(root){
 if(cfg.fractal!=='julia'||cfg.juliaPower!==2)return;
 const label=document.createElement('label'),input=document.createElement('input'),details=document.createElement('div'),hint=document.createElement('small'),stats=document.createElement('small'),legend=document.createElement('div'),bar=document.createElement('div'),limit=document.createElement('select'),focus=document.createElement('button');
 input.type='checkbox';input.id='band-entry-toggle';input.checked=enabled;label.append(input,' First Band Entry');
 details.style.cssText='display:grid;gap:6px;';hint.id='band-entry-status';hint.setAttribute('role','status');
 stats.id='band-entry-distribution';stats.style.cssText='white-space:normal;line-height:1.5';
 limit.id='band-entry-horizon';limit.setAttribute('aria-label','Band entry iteration horizon');
 for(const n of [16,32,64,128,256,512,1024])limit.add(new Option(n+' native steps',String(n)));
 limit.value=String(horizon);
 legend.style.cssText='display:flex;flex-wrap:wrap;gap:4px 9px;font-size:11px';
 const labels={'0':'0 · in band',escaped:'escaped',unresolved:'unresolved'};
 for(const k of M.ENTRY_BUCKETS){const l=document.createElement('span'),dot=document.createElement('span');dot.style.cssText='display:inline-block;width:9px;height:9px;margin-right:3px;border-radius:2px;background:'+COLORS[k];l.append(dot,labels[k]||k);legend.append(l);}
 focus.type='button';focus.id='band-entry-focus';focus.textContent='Focus largest internal band gap';
 bar.id='band-entry-histogram';bar.setAttribute('aria-label','Distribution of entry times among sampled points outside the bands');bar.style.cssText='display:flex;height:9px;border-radius:3px;overflow:hidden;background:#263044;';
 details.append(hint,limit,legend,bar,stats,focus);root.append(label,details);
 const largest=r=>{const sorted=r.bands.slice().sort((a,b)=>a.lo-b.lo);return sorted.slice(1).map((b,i)=>[sorted[i].hi,b.lo]).sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];};
 let previous='';
 function refresh(){
  details.style.display=enabled?'grid':'none';if(!enabled){previous='';return;}
  const o=observation(cfg),signature=JSON.stringify([cfg.seed.re,cfg.seed.im,horizon,o.reason,o.sample?.lo,o.sample?.hi,o.sample?.counts]);
  if(signature===previous)return;previous=signature;
  hint.textContent=o.reason||o.r.period+' real band'+(o.r.period===1?'':'s')+' · first entry, native iterations · numerical';
  focus.disabled=!o.r||o.r.period<2;
  limit.disabled=!o.classifier;
  legend.style.display=o.classifier?'flex':'none';
  bar.replaceChildren();bar.hidden=!o.sample;
  if(!o.sample){bar.style.display='none';stats.textContent='';return;}
  const {counts,count,lo,hi}=o.sample,inside=counts['0'],outside=count-inside,entered=outside-counts.escaped-counts.unresolved;
  for(const k of M.ENTRY_BUCKETS.slice(1)){if(!counts[k])continue;const segment=document.createElement('span');segment.style.cssText='flex:'+counts[k]+';background:'+COLORS[k];segment.title=k+': '+counts[k]+' / '+outside;bar.append(segment);}
  bar.style.display=outside?'flex':'none';
  stats.textContent=count+' uniform samples on visible real axis ['+lo.toPrecision(5)+', '+hi.toPrecision(5)+'] · '+inside+' already inside. Outside: '+entered+' entered, '+counts.escaped+' escaped, '+counts.unresolved+' unresolved. '+M.ENTRY_BUCKETS.slice(1,8).map(k=>k+': '+counts[k]).join(' · ');
 }
 input.onchange=()=>{toggle(input.checked);refresh();};
 limit.onchange=()=>{horizon=+limit.value;cache=null;needDraw=true;refresh();};
 focus.onclick=()=>{
  const st=state(cfg);if(!st.r||st.r.period<2)return;
  const [a,b]=largest(st.r),mid=display(cfg,(a+b)/2),w=(b-a)/(cfg.returnMap?Z.abs(cfg.returnMap.scale):1);
  window.closeViewerPanel();cancelSpatialCameraMotion();applyConfig(clone(cfg),{...view,cx:mid.re,cy:mid.im,w:1.2*w});
 };
 function sync(){if(!details.isConnected)return;refresh();birthSchedulePassiveUI(sync);}
 refresh();birthSchedulePassiveUI(sync);
}
window.BandEntryOverlay={draw,mount,lines,toggle,enabled:()=>enabled,observation,spans};
})();

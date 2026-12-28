/* First entry into numerical real bands or the bounded real axis.
 * Off-axis inverse curves carry their first axis-arrival time plus the
 * real landing entry time. Native f iterations, never an epsilon basin. */
(()=>{
'use strict';
const M=ChaoticBands,Z=UniversalityReturnField.complex;
const COLORS={'0':'#42dfae','1':'#fff38a','2':'#ffbd56','3–4':'#ff873d','5–8':'#f95c69','9–16':'#d879ed','17–32':'#9164e7','33+':'#5675ed',escaped:'#8793a4',unresolved:'#ffffff'};
let enabled=false,horizon=128,depth=7,targetMode='auto',cache=null,prepared=null,geometryCache=null,screenCache=null;
function state(c){
 if(!ChaoticBandOverlay.available(c))return {reason:'Quadratic Cartesian Julia views only.'};
 if(c.seed.im!==0)return {reason:'Real parameters only; complex phase samples are not interval bands.'};
 const bounded=M.boundedRealTarget(c.seed.re);
 if(!bounded)return {reason:'No invariant bounded real interval for this parameter.'};
 const detected=ChaoticBandOverlay.result(c),axis=targetMode==='axis'||detected.status!=='intervals',r=axis?bounded:detected;
 const key=[c.seed.re,horizon,targetMode,axis,detected.status,detected.reason].join('|');
 if(prepared?.key!==key||!axis&&prepared.r!==r)prepared={key,r,bounded,axis,detected,horizon,classifier:M.entryClassifier(c.seed.re,r,horizon)};
 return prepared;
}
function native(c,z){return c.returnMap?Z.mul(z,c.returnMap.scale):z;}
function displayZ(c,z){return c.returnMap?Z.div(z,c.returnMap.scale):z;}
function display(c,x){return displayZ(c,Z.C(x));}
function projected(c,x,project){const q=display(c,x);return project(q.re,q.im);}
function projectedZ(c,z,project){const q=displayZ(c,z);return project(q.re,q.im);}
function geometry(c){
 const key=c.seed.re+'|'+depth;
 if(geometryCache?.key!==key)geometryCache={key,data:M.landingGeometry(c.seed.re,{depth})};
 return geometryCache.data;
}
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
 const key=[c.seed.re,horizon,targetMode,prepared?.axis,s.lo,s.hi].join('|');
 if(cache?.key===key)return cache.data;
 const data=classifier.sample(s.lo,s.hi,512);cache={key,data};return data;
}
function boundedSpan(s,beta){
 const lo=Math.max(-beta,s.lo),hi=Math.min(beta,s.hi);
 if(!(hi>lo))return null;
 const point=x=>{const t=(x-s.lo)/(s.hi-s.lo);return {x:s.start.x+(s.end.x-s.start.x)*t,y:s.start.y+(s.end.y-s.start.y)*t};};
 return {...s,lo,hi,start:point(lo),end:point(hi)};
}
function observation(c,project=spots){
 if(!enabled)return {reason:'Off'};
 const st=state(c);if(!st.classifier)return {reason:st.reason};
 const g=geometry(c),list=spans(c,project).map(s=>boundedSpan(s,st.bounded.beta)).filter(Boolean);
 if(!list.length)return {...st,geometry:g,list,reason:'Bounded real axis is outside the view or below coordinate precision.'};
 return {...st,geometry:g,span:list[0],sample:sampled(c,list[0],st.classifier),list};
}
function intersects(points,p,pad=3){
 const xx=points.map(q=>q.x),yy=points.map(q=>q.y);
 return xx.every(Number.isFinite)&&yy.every(Number.isFinite)&&Math.max(...xx)>=p.x0-pad&&Math.min(...xx)<=p.x0+p.w+pad&&Math.max(...yy)>=p.y0-pad&&Math.min(...yy)<=p.y0+p.h+pad;
}
// Adaptive screen-space polylines evaluate the inverse branch itself, not
// interpolated complex orbits. All colors come from its real landing.
function curvePaths(c,o,project){
 const panes=project(0,0),scale=c.returnMap?.scale;
 const key=JSON.stringify([o.key,depth,view.cx,view.cy,view.w,view.a,scale,panes]);
 if(screenCache?.key===key)return screenCache.paths;
 const paths=panes.map(p=>({p,buckets:Object.fromEntries(M.ENTRY_BUCKETS.filter(k=>k!=='0'&&k!=='escaped').map(k=>[k,[]]))}));
 const geo=o.geometry;if(!geo?.curves.length){screenCache={key,paths};return paths;}
 const n=geo.segments,dy=geo.radius/n,nativeC=c.seed.re;
 // A bounded work budget limits adaptive subdivision, not the number of
 // inverse branches. Coarse segments remain numerical approximations.
 let refinements=0;
 const classifications=new Map();
 function bucket(y,d){
  let r=classifications.get(y);
  if(!r){r=o.classifier.classify(nativeC-y*y);if(classifications.size<8192)classifications.set(y,r);}
  return M.entryBucket(M.landingEntry(nativeC,o.classifier,y,d,r));
 }
 for(const curve of geo.curves){
  const b=curve.bounds,h=b.pad,projectedBox=[Z.C(b.minRe-h,b.minIm-h),Z.C(b.minRe-h,b.maxIm+h),Z.C(b.maxRe+h,b.minIm-h),Z.C(b.maxRe+h,b.maxIm+h)].map(z=>projectedZ(c,z,project));
  const visible=paths.map((path,i)=>intersects(projectedBox.map(ps=>ps[i]),path.p));
  if(!visible.some(Boolean))continue;
  const points=curve.points.map(z=>projectedZ(c,z,project));
  function segment(y0,y1,a,b,level){
   const relevant=paths.map((path,i)=>{
    if(!visible[i])return false;
    const length=Math.hypot(a[i].x-b[i].x,a[i].y-b[i].y);
    return intersects([a[i],b[i]],path.p,Math.max(3,length));
   });
   if(!relevant.some(Boolean))return;
   const ym=(y0+y1)/2;
   if(level<9&&refinements<60000&&relevant.some((ok,i)=>ok&&Math.hypot(a[i].x-b[i].x,a[i].y-b[i].y)>2.5)){
    const mid=projectedZ(c,M.landingPoint(nativeC,ym,curve.word),project);
    refinements++;segment(y0,ym,a,mid,level+1);segment(ym,y1,mid,b,level+1);return;
   }
   const k=bucket(ym,curve.depth);
   for(let i=0;i<paths.length;i++)if(relevant[i]&&intersects([a[i],b[i]],paths[i].p)){
    paths[i].buckets[k].push(a[i].x,a[i].y,b[i].x,b[i].y);
   }
  }
  for(let j=0;j<n;j++)segment(dy*j,dy*(j+1),points[j],points[j+1],0);
 }
 screenCache={key,paths};return paths;
}
function draw(g,c,project){
 if(!enabled)return;
 const o=observation(c,project);if(!o.classifier)return;
 g.save();
 // The off-axis curves are first-arrival preimages of the bounded real
 // interval. They never use an escape-time pixel mask or band thickness.
 for(const path of curvePaths(c,o,project)){
  const p=path.p;g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();g.lineCap='round';
  for(const k of M.ENTRY_BUCKETS.slice().reverse()){
   const a=path.buckets[k];if(!a?.length)continue;
   g.beginPath();for(let j=0;j<a.length;j+=4){g.moveTo(a[j],a[j+1]);g.lineTo(a[j+2],a[j+3]);}
   g.strokeStyle='#0b1422';g.lineWidth=5.5;g.stroke();
   g.strokeStyle=COLORS[k];g.lineWidth=3;g.stroke();
  }
  g.restore();
 }
 for(const s of o.list){
  const data=sampled(c,s,o.classifier);if(!data)continue;
  const p=s.pane,dx=s.end.x-s.start.x,dy=s.end.y-s.start.y;
  g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();g.lineCap='butt';
  // Never color an escaping interval, even if finite observation has not
  // yet witnessed escape. The sample span is clipped to [-beta,beta].
  g.beginPath();g.moveTo(s.start.x,s.start.y);g.lineTo(s.end.x,s.end.y);g.strokeStyle='#0b1422';g.lineWidth=19;g.stroke();
  for(let i=0;i<data.count;){
   let j=i+1;while(j<data.count&&data.values[j]===data.values[i])j++;
   if(data.values[i]!=='escaped'){
    g.beginPath();g.moveTo(s.start.x+dx*i/data.count,s.start.y+dy*i/data.count);g.lineTo(s.start.x+dx*j/data.count,s.start.y+dy*j/data.count);
    g.strokeStyle=COLORS[data.values[i]];g.lineWidth=15;g.stroke();
   }
   i=j;
  }
  g.restore();
 }
 const p=project(0,0)[0];
 if(p){const label=(o.axis?'Real-axis arrival':'Band entry')+' · '+depth+' inverse gen · white unresolved';
  g.font='bold 11px system-ui';g.textAlign='left';g.textBaseline='alphabetic';g.strokeStyle='#0c1724';g.fillStyle='#f8fafc';g.lineWidth=3;g.strokeText(label,p.x0+10,p.y0+32);g.fillText(label,p.x0+10,p.y0+32);}
 g.restore();
}
function lines(p,c){
 if(!enabled||!p)return [];
 const st=state(c);if(!st.classifier)return [];
 const z=native(c,p),r=M.complexEntry(c.seed.re,st.classifier,z);
 // Arbitrary off-axis pins without exact observed entry are not assigned
 // a curve label. Analytically generated curves do not require this probe.
 if(r.kind==='escaped'||r.kind==='outside'||r.axisSteps===undefined)return [];
 const label=st.axis?'Real-axis arrival':'Band entry';
 return [r.kind==='entered'?label+': '+r.n+' step'+(r.n===1?'':'s')+(st.axis?'':' · B'+(r.phase+1))+(r.axisSteps?' · axis +'+r.axisSteps:''):label+': unresolved after '+horizon];
}
function toggle(v){enabled=!!v;cache=null;screenCache=null;needDraw=true;}
function mount(root){
 if(cfg.fractal!=='julia'||cfg.juliaPower!==2)return;
 const label=document.createElement('label'),input=document.createElement('input'),body=document.createElement('div'),details=document.createElement('details'),summary=document.createElement('summary'),hint=document.createElement('small'),stats=document.createElement('small'),legend=document.createElement('div'),bar=document.createElement('div'),limit=document.createElement('select'),levels=document.createElement('select'),target=document.createElement('select'),focus=document.createElement('button');
 input.type='checkbox';input.id='band-entry-toggle';input.checked=enabled;label.append(input,' First Band Entry');
 body.style.cssText='display:grid;gap:6px';hint.id='band-entry-status';hint.setAttribute('role','status');
 details.id='band-entry-settings';summary.textContent='Entry settings & distribution';details.append(summary);
 stats.id='band-entry-distribution';stats.style.cssText='white-space:normal;line-height:1.5';
 limit.id='band-entry-horizon';limit.setAttribute('aria-label','Band entry iteration horizon');
 for(const n of [16,32,64,128,256,512,1024])limit.add(new Option(n+' native steps',String(n)));
 limit.value=String(horizon);
 levels.id='band-entry-depth';levels.setAttribute('aria-label','Inverse-image generations');
 for(const n of [0,1,2,4,6,7,8,9,10])levels.add(new Option(n===0?'Real axis only':n+' inverse generations',String(n)));
 levels.value=String(depth);
 target.id='band-entry-target';target.setAttribute('aria-label','Entry target');
 target.add(new Option('Auto · bands or real axis','auto'));target.add(new Option('Bounded real axis','axis'));target.value=targetMode;
 legend.style.cssText='display:flex;flex-wrap:wrap;gap:4px 9px;font-size:11px';
 const labels={'0':'0 · in target',unresolved:'unresolved'};
 for(const k of M.ENTRY_BUCKETS.filter(k=>k!=='escaped')){const l=document.createElement('span'),dot=document.createElement('span');dot.style.cssText='display:inline-block;width:9px;height:9px;margin-right:3px;border-radius:2px;background:'+COLORS[k];l.append(dot,labels[k]||k);legend.append(l);}
 focus.type='button';focus.id='band-entry-focus';focus.textContent='Focus largest internal band gap';
 bar.id='band-entry-histogram';bar.setAttribute('aria-label','Distribution of entry times among sampled points outside the target');bar.style.cssText='display:flex;height:9px;border-radius:3px;overflow:hidden;background:#263044';
 const controls=document.createElement('div');controls.style.cssText='display:grid;gap:6px;padding-top:6px';controls.append(target,levels,limit,legend,bar,stats,focus);details.append(controls);body.append(hint,details);root.append(label,body);
 const largest=r=>{const sorted=r.bands.slice().sort((a,b)=>a.lo-b.lo);return sorted.slice(1).map((b,i)=>[sorted[i].hi,b.lo]).sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];};
 let previous='';
 function refresh(){
  body.style.display=enabled?'grid':'none';if(!enabled){previous='';return;}
  const o=observation(cfg),signature=JSON.stringify([o.key,depth,o.reason,o.sample?.lo,o.sample?.hi,o.sample?.counts]);
  if(signature===previous)return;previous=signature;
  const mode=o.axis?(targetMode==='axis'?'Bounded real-axis arrival':(o.detected.reason||'No bands resolved')+' · bounded real-axis arrival'):o.r?o.r.period+' real band'+(o.r.period===1?'':'s'):'';
  hint.textContent=o.classifier?mode+' · '+(o.geometry?.curves.length||0)+' inverse curves · native iterations (numerical)'+(o.reason?' · '+o.reason:''):o.reason;
  focus.disabled=!o.r||o.axis||o.r.period<2;
  limit.disabled=levels.disabled=target.disabled=!o.classifier;
  legend.style.display=o.classifier?'flex':'none';
  bar.replaceChildren();bar.hidden=!o.sample;
  if(!o.sample){bar.style.display='none';stats.textContent='';return;}
  const {counts,count,lo,hi}=o.sample,inside=counts['0'],outside=count-inside,entered=outside-counts.escaped-counts.unresolved;
  for(const k of M.ENTRY_BUCKETS.slice(1)){if(!counts[k])continue;const segment=document.createElement('span');segment.style.cssText='flex:'+counts[k]+';background:'+COLORS[k];segment.title=k+': '+counts[k]+' / '+outside;bar.append(segment);}
  bar.style.display=outside?'flex':'none';
  stats.textContent=count+' uniform samples on visible bounded real axis ['+lo.toPrecision(5)+', '+hi.toPrecision(5)+'] · '+inside+' already inside. Outside: '+entered+' entered, '+counts.unresolved+' unresolved. '+M.ENTRY_BUCKETS.slice(1,8).map(k=>k+': '+counts[k]).join(' · ');
 }
 function invalidate(){cache=null;screenCache=null;needDraw=true;refresh();}
 input.onchange=()=>{toggle(input.checked);refresh();};
 limit.onchange=()=>{horizon=+limit.value;invalidate();};
 levels.onchange=()=>{depth=+levels.value;invalidate();};
 target.onchange=()=>{targetMode=target.value;invalidate();};
 focus.onclick=()=>{
  const st=state(cfg);if(!st.r||st.axis||st.r.period<2)return;
  const [a,b]=largest(st.r),mid=display(cfg,(a+b)/2),w=(b-a)/(cfg.returnMap?Z.abs(cfg.returnMap.scale):1);
  window.closeViewerPanel();cancelSpatialCameraMotion();applyConfig(clone(cfg),{...view,cx:mid.re,cy:mid.im,w:1.2*w});
 };
 function sync(){if(!body.isConnected)return;refresh();birthSchedulePassiveUI(sync);}
 refresh();birthSchedulePassiveUI(sync);
}
window.BandEntryOverlay={draw,mount,lines,toggle,enabled:()=>enabled,observation,spans,curvePaths};
})();

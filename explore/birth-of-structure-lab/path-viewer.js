// The same fixed fine window convention as Four Views. Never move its
// endpoints under the user's finger.
function fineWindow(value,width,min,max){
 const span=Math.min(max-min,width);
 return {span,start:Math.max(min,Math.min(max-span,value-span/2))};
}
window.PathViewer=(()=>{
 const P=CascadePath,Z=UniversalityReturnField.complex;
 const colors={center:'#66ebbf',fork:'#ffb464',limit:'#ce98ff',beyond:'#bdc8da'};
 let session=null,library;
 function degree(){
  if(!started||window.modularViewer||cfg.polar||cfg.logPolar||cfg.bottcher||cfg.expCoord||cfg.clean||cmp()||
     window.birthExpeditionActive?.()||window.birthRecordingActive?.())return 0;
  if(session?.julia&&cfg.fractal==='julia'&&cfg.juliaPower===session.d)return session.d;
  return cfg.fractal==='mandelbrot'?2:cfg.fractal==='multibrot'?cfg.power:0;
 }
 function stop(){
  if(!session)return;
  clearInterval(session.timer);
  if(session.preview)JuliaLens.clear();
  session=null;needDraw=true;
 }
 function draw(g,spots){
  if(session?.julia||!session?.path||session.d!==degree())return;
  const {path,current}=session,project=c=>spots(c.re,c.im)[0];
  const dots=path.points.map(p=>project(p.c));
  g.save();g.lineWidth=2;g.shadowColor='#000';g.shadowBlur=3;
  for(let i=1;i<dots.length;i++){
   const a=dots[i-1],b=dots[i];
   g.setLineDash(i>path.limit?[5,5]:[]);
   g.strokeStyle=i>path.limit?colors.beyond:'#94d9e5';
   g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
  }
  g.setLineDash([]);
  function dot(p,r,color,ring=false){
   g.beginPath();g.arc(p.x,p.y,r,0,2*Math.PI);
   g.strokeStyle=ring?color:'#101924';g.fillStyle=color;
   if(!ring)g.fill();
   g.stroke();
  }
  dots.forEach((p,i)=>dot(p,i===path.limit?6:4,i?colors[path.points[i].kind]:'#fff'));
  dot(project(current.c),10,'#4eb8ff',true);g.restore();
 }
 async function mount(root){
  const s=session={d:degree()},q=id=>root.querySelector('[data-'+id+']');
  root.textContent='Reading saved cascades…';
  try{
   library??=Promise.all(['classes','cascade-estimates'].map(name=>
    fetch('../../shared/universality/'+name+'.json').then(r=>r.json())));
   const [saved,extra]=await library;
   const options=P.choices(saved,s.d,extra.paths);
   if(session!==s)return;
   if(!options.length){
    root.textContent='No saved α and δ pair for degree '+s.d+'. Try degree 2, 4 or 6.';
    return;
   }
   root.innerHTML=`
    <label>Cascade<select data-route></select></label>
    <label>Start<select data-start></select></label>
    <button data-build>Calculate path</button>
    <small>Saved α and δ · Experimental values are finite estimates. Straight segments between landmarks may leave the set.</small>`;
   const route=q('route'),start=q('start');
   for(const k of options)route.add(new Option(k.centers?'×'+k.repetition+' · Experimental d='+s.d:k.repetition===2?'×2 · Real doubling':'×3 · '+(k.specimens[0].c.value.im>0?'Upper':'Lower')+' tripling',k.id));
   if(options.length===1){const missing=new Option('×3 · No saved pair','missing');missing.disabled=true;route.add(missing);}
   const selected=()=>options.find(k=>k.id===route.value);
   route.onchange=()=>{
    start.replaceChildren(new Option('Main component','0'));
    const k=selected();
    for(let i=1;i<=k.levels.max;i++)start.add(new Option('Period '+k.repetition**i+' center',i));
   };
   route.onchange();
   q('build').onclick=()=>{
    try{viewPath(root,s,P.build(selected(),Number(start.value)),q);}
    catch(e){stop();root.textContent=e.message;}
   };
  }catch(e){library=null;if(session===s)root.textContent='Could not load the saved constants. Reopen to retry.';}
 }
 function viewPath(root,s,path,q){
  s.path=path;
  const {points,limit,cls}=path,end=points.length-1,total=points[end].length;
  root.innerHTML=`
   <div class="path-row"><button data-back>‹ Paths</button><button data-jump>Accumulation</button></div>
   <div class="path-row"><button data-plane>Open Julia player</button><button data-fold hidden>Expand</button></div>
   <select aria-label="Path landmark" data-landmark></select>
   <button data-copy title="Copy complex coordinate"></button>
   <label>Journey<input data-global type="range" min="0" step="any"></label>
   <label>Fine · <span data-span></span><input data-fine type="range" min="0" max="10000"></label>
   <div class="path-row"><button data-prev aria-label="Previous landmark">‹</button><button data-reverse aria-label="Reverse playback" aria-pressed="false">→</button><button data-play>Play</button><button data-next aria-label="Next landmark">›</button>
   <button data-out aria-label="Widen path range">−</button><button data-in aria-label="Narrow path range">+</button></div>
   <div class="path-row"><label><input type="checkbox" data-follow> Follow</label>
   <label><input type="checkbox" data-alpha> α zoom</label></div>
   <small><span style="color:#66ebbf">Centers</span> · <span style="color:#ffb464">Bifurcations</span> · <span style="color:#ce98ff">Limit</span> · Dashed extension</small>`;
  const parameter=clone(cfg);
  let camera={...view},juliaCamera={cx:0,cy:0,w:3.4,a:0};
  function compact(on){
   for(const child of [q('back').parentElement,landmark,q('copy'),q('alpha').parentElement.parentElement,root.querySelector('small')])child.hidden=on;
   q('fold').textContent=on?'Expand':'Compact';
  }
  q('fold').onclick=()=>compact(!landmark.hidden);
  function plane(){
   if(!s.julia){
    camera={...view};s.julia=true;JuliaLens.clear();
    applyConfig({...clone(parameter),fractal:'julia',mode:'escape',juliaPower:s.d,seed:{...s.current.c}},juliaCamera);
   }else{
    juliaCamera={...view};s.julia=false;
    applyConfig(clone(parameter),camera);
   }
   q('plane').textContent=s.julia?'Return to parameter map':'Open Julia player';
   q('follow').parentElement.hidden=s.julia;
   q('fold').hidden=!s.julia;
   compact(s.julia);
  }
  q('plane').onclick=()=>{pause();plane();move(t);};
  const global=q('global'),fine=q('fine'),landmark=q('landmark');
  points.forEach((p,i)=>landmark.add(new Option(p.label,i)));
  landmark.add(new Option('Between landmarks','moving'));landmark.lastChild.disabled=true;
  global.max=end;
  let direction=1,t=0,mag=1,width,range;
  function resetFine(){
   width=view.w;
   const local=total/Z.abs(cls.delta.value)**(Math.min(s.current.n,points[limit].n)-points[0].n);
   range=fineWindow(s.current.length,Math.max(1e-13,Math.min(width/3,local)/mag),0,total);
   fine.value=10000*(s.current.length-range.start)/range.span;
   q('span').textContent='Δc '+range.span.toPrecision(3);
   q('out').disabled=mag===1;q('in').disabled=range.span<=1e-13;
  }
  function move(x,keep=false){
   t=Math.max(0,Math.min(end,x));
   const a=s.current=P.sample(path,t),c=a.c;
   global.value=t;landmark.value=Number.isInteger(t)?String(t):'moving';
   q('prev').disabled=!t;q('next').disabled=t===end;
   const label=c.re.toPrecision(14)+(c.im<0?' − ':' + ')+Math.abs(c.im).toPrecision(14)+'i';
   q('copy').textContent=label;
   for(const el of [global,fine])el.setAttribute('aria-valuetext',a.label+' '+label);
   if(!s.julia&&q('follow').checked){
    cancelSpatialCameraMotion();view.cx=c.re;view.cy=c.im;
    view.w=3.2/Z.abs(cls.delta.value)**Math.min(a.n,points[limit].n);
    clampView();dirty=true;
   }
   if(!keep)resetFine();
   if(s.julia){
    const level=Math.min(a.n,cls.levels.max);
    const cam=q('alpha').checked?{cx:0,cy:0,w:3.4/Z.abs(cls.alpha.value)**level,a:-level*Z.arg(cls.alpha.value)}:{...view};
    applyConfig({...clone(cfg),seed:{...c}},cam);
    return;
   }
   s.preview=true;
   JuliaLens.show(c,q('alpha').checked?Z.powInt(cls.alpha.value,Math.min(Math.floor(a.n),cls.levels.max)):null);
   needDraw=true;
  }
  function pause(){clearInterval(s.timer);s.timer=null;q('play').textContent='Play';}
  function seek(x,keep){pause();move(x,keep);}
  q('back').onclick=()=>{if(s.julia)plane();stop();mount(root);};
  q('copy').onclick=()=>copyText(s.current.c.re+' '+s.current.c.im,'Copied parameter');
  q('jump').onclick=()=>seek(limit);
  landmark.onchange=()=>seek(+landmark.value);
  q('prev').onclick=()=>seek(Math.ceil(t)-1);
  q('next').onclick=()=>seek(Math.floor(t)+1);
  q('follow').onchange=()=>seek(t);
  q('alpha').onchange=()=>{
   if(s.julia){
    if(q('alpha').checked)juliaCamera={...view};
    else applyConfig(clone(cfg),juliaCamera);
   }
   seek(t);
  };
  q('in').onclick=()=>{mag*=10;resetFine();};
  q('out').onclick=()=>{mag=Math.max(1,mag/10);resetFine();};
  global.oninput=()=>{
   const x=+global.value;
   seek(Math.abs(x-Math.round(x))<.13?Math.round(x):x);
  };
  fine.oninput=()=>{
   const length=range.start+range.span*fine.value/10000;
   const nearest=P.position(path,'length',length),i=Math.round(nearest);
   seek(Math.abs(points[i].length-length)<range.span*.005?i:nearest,true);
  };
  fine.onchange=resetFine;
  q('reverse').onclick=()=>{
   direction*=-1;q('reverse').textContent=direction===1?'→':'←';
   q('reverse').setAttribute('aria-pressed',String(direction===-1));
  };
  q('play').onclick=()=>{
   if(s.timer)return pause();
   if(!s.julia){plane();move(t);}
   if(direction>0&&t>=limit)move(0);
   if(direction<0&&!t)move(end);
   q('play').textContent='Pause';
   s.timer=setInterval(()=>{
    const next=Math.round((t+direction*.04)*100)/100;
    move(direction>0?Math.min(limit,next):Math.max(0,next));
    if(direction>0?t>=limit:t<=0)pause();
   },60);
  };
  s.sync=()=>{if(!s.timer&&view.w!==width&&!fine.matches(':active'))resetFine();};
  move(0);
 }
 function sync(){
  if(session&&session.d!==degree())window.closeViewerPanel();
  session?.sync?.();
 }
 return {mount,stop,degree,draw,sync};
})();

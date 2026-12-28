// The same fixed fine window convention as Four Views. Never move its
// endpoints under the user's finger.
function fineWindow(value,width,min,max){
 const span=Math.min(max-min,width);
 return {span,start:Math.max(min,Math.min(max-span,value-span/2))};
}
window.PathViewer=(()=>{
 const P=CascadePath,Z=UniversalityReturnField.complex;
 const colors={center:'#66ebbf',fork:'#ffb464',limit:'#ce98ff',tip:'#66ebbf',band:'#22d3ee',merger:'#ffb464'};
 let session=null,library;
 function degree(){
  if(!started||window.modularViewer||cfg.polar||cfg.logPolar||cfg.bottcher||cfg.expCoord||cfg.clean||cmp()||
     window.birthExpeditionActive?.()||window.birthRecordingActive?.())return 0;
  if(session?.julia&&cfg.fractal==='julia'&&cfg.juliaPower===session.d)return session.d;
  return cfg.fractal==='mandelbrot'?2:cfg.fractal==='multibrot'?cfg.power:0;
 }
 function stop(){
  window.AttachmentViewer?.stop();
  if(!session)return;
  clearInterval(session.timer);AttachmentClient.cancel();JuliaAlbumMarkers.setComputed(null);
  if(session.preview)JuliaLens.clear();
  session=null;needDraw=true;
 }
 function draw(g,spots){
  if(session?.julia||!session?.path||session.d!==degree())return;
  const {path,current}=session,project=c=>spots(c.re,c.im)[0];
  const dots=path.points.map(p=>project(p.c));
  g.save();g.lineWidth=2;g.shadowColor='#000';g.shadowBlur=3;
  for(let i=1;i<dots.length;i++){
   const a=dots[i-1],b=dots[i],track=path.points[i].track;
   g.setLineDash([]);
   g.strokeStyle='#94d9e5';
   g.beginPath();g.moveTo(a.x,a.y);
   if(track?.length>2&&Math.hypot(a.x-b.x,a.y-b.y)>3)for(const q of track.slice(1,-1)){const p=project(q.c);g.lineTo(p.x,p.y);}
   g.lineTo(b.x,b.y);g.stroke();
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
 // The component under the selected point; without a selection, the main component.
 // `key` identifies the selection and the family: a component is usable only while its key is the current one.
 function startInput(d){
  const family=cfg.fractal+':'+degree()+':';
  if(!pin)return {key:family+'main',main:true,input:{degree:d,center:{re:0,im:0},period:1}};
  const c={re:pin.re,im:pin.im};
  return {key:family+c.re+','+c.im,input:{degree:d,parameter:c,...(pin.r?.kind==='inside'?{period:pin.r.period}:{})}};
 }
 const coordinate=(c,n=8)=>c.re.toPrecision(n)+(Math.abs(c.im)<1e-15?'':(c.im<0?' − ':' + ')+Math.abs(c.im).toPrecision(n)+'i');
 function parseMultiplier(text){const m=Number(text);return Number.isInteger(m)&&m>=2&&m<=4096?m:null;}
 const current=s=>session===s&&degree()===s.d&&!!s.component&&s.component.key===startInput(s.d).key;
 async function resolveStart(s,show){
  const {key,input,main}=startInput(s.d);
  if(s.startKey===key)return;
  s.startKey=key;s.component=null;show('Reading the selected component…');
  const k=await AttachmentClient.run('component',input);
  if(session!==s||s.startKey!==key)return;                       // a newer selection or panel took over
  if(k.status==='cancelled'){s.startKey=null;return;}             // the next sync reads it again
  if(startInput(s.d).key!==key)return;                           // the selection moved and sync has not run yet
  if(k.status==='verified'){s.component={...k,key};show('Start: period '+k.period+' · c = '+coordinate(k.center)+(main?' (main component). Tap a bulb to start there.':''));}
  else show(k.reason+' Tap inside a bulb.');
 }
 async function mount(root,{finder=false}={}){
  const s=session={d:degree()},q=id=>root.querySelector('[data-'+id+']');
  if(finder){window.AttachmentViewer.mount(root,s.d,()=>{window.AttachmentViewer.stop();mount(root);});return;}
  root.innerHTML=`
   <small data-start-info role="status"></small>
   <label>Path rule<select data-rule aria-label="Path rule"><option value="multiply">Period multiplication</option><option value="fibonacci">Fibonacci · additive returns</option><option value="golden">Golden rotation · Fibonacci rays</option><option value="chaotic">Chaotic side · band splitting (×2)</option></select></label>
   <small data-chaotic-help hidden>Find the selected bulb’s doubling limit, then solve landmarks from its chaotic-side tip toward that same limit. Real parameters show bands; complex parameters show finite postcritical phases. Chords are navigation only.</small>
   <small data-golden-help hidden>Follow Fibonacci rotation numbers on the boundary of the selected component, not successive child bulbs.</small>
   <div data-fib-seeds hidden><small>Tap one bulb on the real axis. Choose the first return-time interval Δ; the finder locates the next bulb.</small>
   <label data-fib-gap-row>Initial interval Δ<input data-fib-gap aria-label="Initial interval" type="number" inputmode="numeric" min="1" max="511" step="1"></label>
   <small data-fib-preview role="status"></small>
   <button data-fib-default>Start from main cardioid (1 → 2)</button>
   <details data-fib-advanced><summary>Choose both centers manually</summary>
   <div class="path-row"><button data-fib-a>Use selection as A</button><button data-fib-b>Use selection as B</button></div>
   <small data-fib-pair></small></details></div>
   <label data-multiplier-row>Period multiplication<input data-multiplier type="number" inputmode="numeric" min="2" max="4096" step="1" value="2"></label>
   <div class="path-row" data-presets></div>
   <div class="path-row"><button data-find disabled>Find path</button><button data-cancel hidden>Cancel</button></div>
   <small data-status role="status"></small>
   <button data-attachments>Attachment Finder</button>
   <details data-saved><summary>Saved cascades</summary><div class="unified-actions" data-saved-body><small>Reading saved cascades…</small></div></details>`;
  const input=q('multiplier'),status=t=>{q('status').textContent=t;};
  input.value=PathViewer.multiplier;
  for(const m of [2,3,4,5,6]){const b=document.createElement('button');b.type='button';b.textContent='×'+m;b.onclick=()=>{if(!input.disabled)input.value=m;};q('presets').append(b);}
  let options=[],fibReference=null;
  const isFib=()=>q('rule').value==='fibonacci',isGolden=()=>q('rule').value==='golden',isChaotic=()=>q('rule').value==='chaotic',additive=()=>isFib()||isGolden()||isChaotic();
  const pair=[null,null],gap=q('fib-gap'),advanced=q('fib-advanced');
  const isReal=k=>!!k&&Math.abs(k.center.im)<=1e-12;
  const validGap=p=>Number.isInteger(+gap.value)&&+gap.value>=1&&p+ +gap.value<=512;
  const pairValid=()=>pair.every(isReal)&&pair[0].period<pair[1].period;
  let gapKey=null;
  const refresh=()=>{
   const valid=current(s),k=valid?s.component:null,real=isReal(k),manual=advanced.open;
   if(real&&k.key!==gapKey){gapKey=k.key;gap.value=String(k.period);gap.max=String(512-k.period);}
   q('find').disabled=s.searching||!(isFib()?(manual?pairValid():real&&validGap(k.period)):valid);
   gap.disabled=s.searching||!real||manual;advanced.querySelector('summary').setAttribute('aria-disabled',String(s.searching));
   for(const name of ['fib-a','fib-b'])q(name).disabled=s.searching||!real;
   q('fib-gap-row').hidden=manual;q('fib-preview').hidden=manual;
   const p=k?.period,d=+gap.value;
   q('fib-preview').textContent=!valid?'Select a bulb to begin.':!real?'This is a non-real bulb. Complex Fibonacci tuning is not supported yet. Select a real-axis bulb.':!validGap(p)?'Enter a positive interval with p + Δ ≤ 512.':[
    p,p+d,2*p+d,3*p+2*d,5*p+3*d].join(' → ')+' → …'+(p===d?' · first step: doubling attachment.':' · search for a compatible second center.');
   q('fib-pair').textContent=pair.map((v,i)=>(i?'B':'A')+': '+(v?'period '+v.period+' · '+coordinate(v.center):'not selected')).join(' | ')+(pair.every(Boolean)&&!pairValid()?' · B must have a larger period.':'');
  },showStart=t=>{q('start-info').textContent=t;refresh();};
  // Follow a new selection while this form is open, replacing a reading still in progress. A running search keeps its start.
  q('rule').querySelector('[value=chaotic]').disabled=q('rule').querySelector('[value=fibonacci]').disabled=q('rule').querySelector('[value=golden]').disabled=s.d!==2;q('rule').parentElement.hidden=s.d!==2;
  q('rule').onchange=()=>{
   q('fib-seeds').hidden=!isFib();q('golden-help').hidden=!isGolden();q('chaotic-help').hidden=!isChaotic();q('multiplier-row').hidden=q('presets').hidden=additive();q('saved').hidden=additive()||!options.length;
   status('');refresh();
  };
  gap.oninput=()=>{status('');refresh();};
  advanced.ontoggle=()=>{if(session===s&&advanced.isConnected&&!s.searching)refresh();};
  advanced.querySelector('summary').onclick=e=>{if(s.searching)e.preventDefault();};
  q('fib-default').onclick=()=>{advanced.open=false;gapKey=null;setMandelbrotPin({re:0,im:0});s.sync();};
  for(const [i,name] of ['fib-a','fib-b'].entries())q(name).onclick=()=>{if(current(s)&&isReal(s.component)){pair[i]={...s.component};refresh();}};
  s.sync=()=>{if(s.searching||degree()!==s.d)return;resolveStart(s,showStart);refresh();};
  s.sync();
  function searching(on){s.searching=on;gap.disabled=on;q('find').hidden=on;q('cancel').hidden=!on;input.disabled=q('rule').disabled=q('fib-default').disabled=q('fib-a').disabled=q('fib-b').disabled=on;if(!on)s.sync();}
  q('attachments').onclick=()=>{const m=parseMultiplier(input.value);if(m)PathViewer.multiplier=m;stop();mount(root,{finder:true});};
  q('cancel').onclick=()=>AttachmentClient.cancel();
  q('find').onclick=async()=>{
   if(isChaotic()){
    if(!current(s))return;
    searching(true);status('Finding the periodic-side limit of the selected bulb…');
    const result=await AttachmentClient.run('chaotic',{degree:s.d,center:s.component.center,period:s.component.period},{onProgress:p=>{
     if(session!==s)return;
     if(p.side==='chaotic')status('Verified repelling landing · P'+p.period);
     else if(p.stage==='generation')status('Finding limit · period '+p.period);
    }});
    if(session!==s)return;
    if(degree()!==s.d){s.searching=false;window.closeViewerPanel();return;}
    if(result.status==='verified'){viewPath(root,s,P.fromChaotic(result,options),q);return;}
    searching(false);status(result.reason||'Chaotic-side path unresolved.');return;
   }
   if(isGolden()){
    if(!current(s))return;
    searching(true);status('Solving golden multiplier and Fibonacci attachments…');
    const result=await AttachmentClient.run('golden',{degree:s.d,center:s.component.center,period:s.component.period},{onProgress:r=>{if(session===s)status('Rotation '+r.numerator+'/'+r.denominator);}});
    if(session!==s)return;
    if(degree()!==s.d){s.searching=false;window.closeViewerPanel();return;}
    if(result.status==='verified'){viewPath(root,s,P.fromGolden(result),q);return;}
    searching(false);status(result.reason||'Golden limit unresolved.');return;
   }
   if(isFib()){
    const manual=advanced.open,k=s.component;
    if(manual?!pairValid():!current(s)||!isReal(k)||!validGap(k.period))return;
    const request=manual?{a:pair[0],b:pair[1]}:{start:k,gap:+gap.value};
    searching(true);status(manual?'Checking the two starting centers…':'Finding the next compatible center…');
    let seen=[];
    const result=await AttachmentClient.run('fibonacci',{degree:s.d,...request},{onProgress:p=>{
     if(session!==s)return;
     if(p.stage==='seeds')seen=p.periods.slice();
     else if(p.stage==='generation')seen.push(p.period);
     status('Checking '+seen.join(' → '));
    }});
    if(session!==s)return;
    if(degree()!==s.d){s.searching=false;window.closeViewerPanel();return;}
    if(result.centers?.length>2){
     if(!fibReference&&library)try{const [data]=await library;fibReference=data.mandelbrotPoints?.find(x=>x.id==='fibonacci');}catch(e){}
     if(session!==s)return;
     viewPath(root,s,P.fromFibonacci(result,fibReference),q);return;
    }
    searching(false);status(result.status==='cancelled'?'Cancelled.':result.stop?.reason||result.reason||'No continuation resolved.');return;
   }
   const m=parseMultiplier(input.value);
   if(!m){status('Enter a whole number from 2 to 4096.');return;}
   if(!current(s)){s.sync();status('The selection changed. Reading it first.');return;}
   PathViewer.multiplier=m;
   const component=s.component,saved=P.savedRoute(options,component,m);
   if(saved){try{viewPath(root,s,P.build(saved.cls,saved.start),q);}catch(e){status(e.message);}return;}
   searching(true);status('Searching…');
   const seen=[component.period];
   const result=await AttachmentClient.run('cascade',{degree:s.d,center:component.center,period:component.period,multiplier:m},{onProgress:p=>{
    if(session!==s||p.stage!=='generation')return;
    seen.push(p.period);status('Generation '+p.generation+' · '+seen.join(' → '));
   }});
   if(session!==s)return;
   if(degree()!==s.d){s.searching=false;window.closeViewerPanel();return;}   // the family changed: this result belongs to another map
   if(result.steps?.length&&result.status!=='cancelled'){viewPath(root,s,{...P.fromDiscovery(result,options),result},q);return;}
   searching(false);                                              // back to the form, which reads a selection made meanwhile
   if(result.status==='cancelled'){status('Cancelled.');return;}
   status('From period '+component.period+' × '+m+': '+((result.stop?.status||result.status)==='ambiguous'?'Ambiguous: '+(result.stop?.reason||result.reason):result.stop?.reason||result.reason));
  };
  try{
   library??=Promise.all(['classes','cascade-estimates'].map(name=>
    fetch('../../shared/universality/'+name+'.json').then(r=>r.json())));
   const [saved,extra]=await library;
   if(session!==s||!q('saved'))return;
   options=P.choices(saved,s.d,extra.paths);fibReference=saved.mandelbrotPoints?.find(x=>x.id==='fibonacci');
  }catch(e){library=null;if(session===s&&q('saved-body'))q('saved-body').textContent='Could not load the saved cascades. Reopen to retry.';return;}
  if(!options.length){q('saved').hidden=true;return;}if(additive())q('saved').hidden=true;
  q('saved-body').innerHTML=`
    <label>Cascade<select data-route></select></label>
    <label>Start<select data-start></select></label>
    <button data-build>Calculate path</button>
    <small>Saved α and δ · Experimental values are finite estimates. Straight segments between landmarks may leave the set.</small>`;
  const route=q('route'),start=q('start');
  for(const k of options)route.add(new Option(k.centers?'×'+k.repetition+' · Experimental d='+s.d:k.repetition===2?'×2 · Real doubling':'×3 · '+(k.specimens[0].c.value.im>0?'Upper':'Lower')+' tripling',k.id));
  const selected=()=>options.find(k=>k.id===route.value);
  route.onchange=()=>{
   start.replaceChildren(new Option('Main component','0'));
   const k=selected();
   for(let i=1;i<=k.levels.max;i++)start.add(new Option('Period '+k.repetition**i+' center',i));
  };
  route.onchange();
  q('build').onclick=()=>{
   AttachmentClient.cancel();
   try{viewPath(root,s,P.build(selected(),Number(start.value)),q);}
   catch(e){stop();root.textContent=e.message;}
  };
 }
 function summary(path){
  if(path.chaotic){
   const r=path.result,d=r.mergers.at(-1)?.delta,counts=r.mergers.map(q=>q.N).join(' → ');
   return 'Chaotic side · '+counts+' → … · '+(r.realAxis?'band counts at resolved interior checkpoints; merger landmarks':'complex postcritical phases (not interval bands)')+'. δ from mergers: '+(d?coordinate(d,7):'not yet available')+'. '+r.stop+' Endpoint: '+path.points.at(-1).label+'. Navigation chords are not verified chaotic parameters.';
  }
  if(path.golden)return 'Golden rotation · '+path.result.rows.map(r=>r.numerator+'/'+r.denominator).join(' → ')+' → ω. Period '+path.golden.p+' parent; limit solved independently (numerical). Chords are navigation, not external rays.';
  if(path.source==='fibonacci')return 'Fibonacci · '+path.result.periods.join(' → ')+'. '+path.result.stop.reason+' '+(path.limit===null?'No accumulation estimate.':path.fibonacci.limitSource==='library'?'Matched the saved Fibonacci accumulation point.':'Accumulation is a numerical extrapolation (uncertainty ≈ '+path.fibonacci.uncertainty.toExponential(1)+', not certified).')+' No constant α or δ. Segments connect centers, not attachment rays.';
  if(path.source==='library')return 'Saved cascade · α and δ from the library.';
  const {alpha,delta}=path.constants,say=(name,x)=>name+' '+(x.source==='library'?'from the library':x.source);
  const constants=alpha.source===delta.source?'α and δ '+(alpha.source==='library'?'from the library':alpha.source):say('α',alpha)+(alpha.reason?' ('+alpha.reason+')':'')+', '+say('δ',delta);
  const {result}=path;
  return 'Discovered · '+result.periods.join(' → ')+'. '+result.steps.length+' verified generation'+(result.steps.length>1?'s':'')+', standard (binary64) precision. Stopped: '+result.stop.reason+' '+
   (path.limit===null?'No accumulation estimate: '+result.accumulation.reason:'Accumulation is a numerical estimate.')+' Scaling: '+constants+(alpha.value?'.':'; α zoom is off.');
 }
 function viewPath(root,s,path,q){
  AttachmentClient.cancel();s.startKey=null;s.path=path;s.searching=false;   // the form is gone: nothing may still write to it
  const {points,limit,stop:end,cls}=path,total=points[end].length;
  const baseWidth=path.width||3.2,unitScale=path.juliaUnit||{re:1,im:0};
  root.innerHTML=`
   <div class="path-row"><button data-back>‹ Paths</button><button data-jump>Accumulation</button></div>
   <small data-summary></small><button data-renormalize hidden>Renormalize accumulation</button><small data-chaotic-detail hidden></small>
   <div class="path-row"><button data-plane>Open Julia player</button><button data-fold hidden>Expand</button></div>
   <select aria-label="Path landmark" data-landmark></select>
   <button data-copy title="Copy complex coordinate"></button><small data-golden-rays hidden></small><button data-draw-rays hidden>Draw external ray pair</button><button data-save-limit hidden>Pin golden limit</button>
   <label>Journey<input data-global type="range" min="0" step="any"></label>
   <label>Fine · <span data-span></span><input data-fine type="range" min="0" max="10000"></label>
   <div class="path-row"><button data-prev aria-label="Previous landmark">‹</button><button data-reverse aria-label="Reverse playback" aria-pressed="false">→</button><button data-play>Play</button><button data-next aria-label="Next landmark">›</button>
   <button data-out aria-label="Widen path range">−</button><button data-in aria-label="Narrow path range">+</button></div>
   <div class="path-row"><label><input type="checkbox" data-follow> Follow</label>
   <label><input type="checkbox" data-alpha> α zoom</label></div>
   <small data-legend><span style="color:#66ebbf">Centers</span> · <span style="color:#ffb464">Bifurcations</span> · <span style="color:#ce98ff">Limit</span></small>`;
  q('summary').textContent=summary(path);
  if(limit===null){q('jump').disabled=true;q('jump').title='No reliable accumulation estimate';}
  q('renormalize').hidden=!(path.chaotic||path.golden&&path.golden.p<=2048||path.fibonacci?.maxLevel>=1)||limit===null;
  if(path.chaotic){q('legend').textContent='Cyan: band / phase sample · orange: merger · purple: limit';q('renormalize').textContent='Renormalize selected parameter';q('chaotic-detail').hidden=false;for(const pt of points)window.ChaoticBandOverlay?.remember(pt);}
  q('save-limit').hidden=!(path.golden||path.chaotic);
  if(path.chaotic)q('save-limit').textContent='Pin accumulation';
  q('save-limit').onclick=()=>{if(!s.julia&&!JuliaAlbumMarkers.isSaved(points[limit].c))JuliaAlbumMarkers.toggle(points[limit].c);q('save-limit').textContent=path.chaotic?'Accumulation pinned':'Golden limit pinned';};
  if(path.golden)q('save-limit').onclick();
  q('alpha').disabled=!path.constants.alpha.value;q('alpha').parentElement.title=path.constants.alpha.value?'α '+path.constants.alpha.source:'α unavailable';
  JuliaAlbumMarkers.setComputed(path.chaotic?points.map(p=>({...p.c,label:p.label,kind:p.kind==='limit'?'accumulation':p.landing?'misiurewicz':'landmark',accumulation:p.kind==='limit'})):path.golden?points.map(p=>({...p.c,label:p.label,...(p.kind==='limit'?{accumulation:true,kind:'accumulation'}:{kind:p.kind==='fork'?'bifurcation':'superstable'})})):(path.source==='discovered'||path.source==='fibonacci')?points.filter(p=>p.kind==='center'||p.kind==='fork').map(p=>({...p.c,kind:p.kind==='fork'?'bifurcation':'superstable',label:p.kind==='fork'?p.label.split(' attach')[0]:'P'+path.rows[p.n].N})):null);
  const parameter=clone(cfg);
  // Saved paths retain earlier rows even when the first visible center is a child.
  const p=path.rows[points[0].n].N,m=cls.repetition,fib=path.fibonacci,golden=path.golden,chaotic=path.chaotic,variable=!!(fib||golden||chaotic);
  const rotations=chaotic?Array(path.result.mergers.length).fill(1):path.result?.steps?.map(step=>step.rotation.k)||[];
  function juliaFrame(base,c){
   return {...clone(base),fractal:'julia',juliaPower:s.d,seed:{...c},returnMap:null,
    pathClock:golden?(golden.p<=2048&&c.re===points[limit].c.re&&c.im===points[limit].c.im?{rule:'golden',degree:2,p:golden.p,z:golden.z,re:c.re,im:c.im,level:0,member:'raw'}:null):fib?(limit!==null&&fib.maxLevel>=1&&c.re===points[limit].c.re&&c.im===points[limit].c.im?{rule:'fibonacci',p:fib.p,q:fib.q,maxLevel:fib.maxLevel,degree:s.d,re:c.re,im:c.im}:null):{p,m,rotations,degree:s.d,re:c.re,im:c.im}};
  }
  let camera={...view},juliaCamera={cx:0,cy:0,w:3.4,a:0};
  function compact(on){
   for(const child of [q('back').parentElement,q('summary'),landmark,q('copy'),q('alpha').parentElement.parentElement,root.querySelector('small')])child.hidden=on;
   q('fold').textContent=on?'Expand':'Compact';
  }
  q('fold').onclick=()=>compact(!landmark.hidden);
  function plane(){
   if(!s.julia){
    window.LabPlaces?.leave(s.current.c);opened=t;camera={...view};s.julia=true;JuliaLens.clear();
    applyConfig({...juliaFrame(parameter,s.current.c),mode:'escape'},juliaCamera);
   }else{
    juliaCamera={...view};s.julia=false;window.LabPlaces?.returned();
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
  let direction=1,t=0,opened=0,mag=1,width,range;
  function gapAt(n){
   const i=Math.max(0,Math.min(points.length-2,Math.floor(n)));
   return Math.max(1e-14,points[i+1].length-points[i].length);
  }
  function resetFine(){
   width=view.w;
   const local=variable?gapAt(chaotic?t:s.current.n):total/Z.abs(cls.delta.value)**(Math.min(s.current.n,points[end].n)-points[0].n);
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
   if(chaotic){
    const detail=q('chaotic-detail');
    detail.textContent=a.kind==='limit'?'Accumulation estimate · no finite band count':a.kind==='band'?(path.result.realAxis?a.N+' resolved bands · return f^'+a.N:a.N+' postcritical phases · return f^'+a.N):a.landing?'Repelling landing: preperiod '+a.landing.preperiod+' · primitive period '+a.landing.period+(a.delta?' · measured δ '+coordinate(a.delta,7):''):'Between landmarks · may be outside the chaotic regime';
    q('save-limit').hidden=s.julia;
   }
   if(golden){
    const ext=a.external,angles=ext?.angles;
    q('golden-rays').hidden=s.julia;q('golden-rays').textContent=angles?'External rays: '+angles.join(' and ')+(angles.every(x=>Number(x.split('/')[1])<=1e6)?'':' · exact address; beyond native ray tracer precision'):ext?.reason||(a.kind==='limit'?'Golden irrational limit · rotation ω':'Select a rational attachment for its ray pair.');
    q('draw-rays').hidden=s.julia||!angles?.every(x=>Number(x.split('/')[1])<=1e6);
    q('save-limit').hidden=s.julia;
    q('draw-rays').onclick=()=>{if(angles){if(ParameterRays.results().length+angles.filter(x=>!ParameterRays.results().some(r=>r.label===x)).length>12){notify('Remove existing rays in the ray tool first (maximum 12).');return;}for(const x of angles)ParameterRays.send(x);needDraw=true;}};
   }
   for(const el of [global,fine])el.setAttribute('aria-valuetext',a.label+' '+label);
   if(!s.julia&&q('follow').checked){
    cancelSpatialCameraMotion();view.cx=c.re;view.cy=c.im;
    view.w=variable?Math.min(3.2,6*gapAt(chaotic?t:a.n)):baseWidth/Z.abs(cls.delta.value)**Math.min(a.n,points[end].n);
    clampView();dirty=true;
   }
   if(!keep)resetFine();
   if(s.julia){
    const level=Math.min(chaotic?Math.floor(a.n):a.n,cls.levels.max);
    const cam=q('alpha').checked?{cx:0,cy:0,w:3.4*Z.abs(unitScale)/Z.abs(cls.alpha.value)**level,a:-level*Z.arg(cls.alpha.value)+Z.arg(unitScale)}:{...view};
    applyConfig(juliaFrame(cfg,c),cam);
    return;
   }
   s.preview=true;
   JuliaLens.show(c,q('alpha').checked?Z.div(Z.powInt(cls.alpha.value,Math.min(Math.floor(a.n),cls.levels.max)),unitScale):null);
   needDraw=true;
  }
  function pause(){clearInterval(s.timer);s.timer=null;q('play').textContent='Play';}
  s.leaveJulia=()=>{if(!s.julia)return false;pause();t=opened;plane();move(t);return true;};
  function seek(x,keep){pause();move(x,keep);}
  q('back').onclick=()=>{if(s.julia)plane();stop();mount(root);};
  q('copy').onclick=()=>copyText(s.current.c.re+' '+s.current.c.im,'Copied parameter');
  q('jump').onclick=()=>seek(limit);
  q('renormalize').onclick=()=>{
   if(limit===null||!chaotic&&!golden&&(!fib||fib.maxLevel<1))return;
   const target=chaotic?t:limit,landmark=points[target];
   seek(target);if(!s.julia)plane();move(target);
   // A resolved band sample has natural clock p·2^n. At other frames open the existing controls without asserting a band count.
   window.closeViewerPanel();
   if(chaotic&&landmark?.kind==='band'){const note=window.RenormalizationPanel?.set({n:Math.round(Math.log2(landmark.N/p)),raw:false});if(note&&note!=='blocked')notify(note);}
   document.querySelector('#tools [aria-label="Renormalization"]')?.click();
  };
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
   if(direction>0&&t>=end)move(0);
   if(direction<0&&!t)move(end);
   q('play').textContent='Pause';
   s.timer=setInterval(()=>{
    const next=chaotic?(direction>0?Math.floor(t)+1:Math.ceil(t)-1):Math.round((t+direction*.04)*100)/100;
    move(direction>0?Math.min(end,next):Math.max(0,next));
    if(direction>0?t>=end:t<=0)pause();
   },chaotic?550:60);
  };
  s.sync=()=>{if(!s.timer&&view.w!==width&&!fine.matches(':active'))resetFine();};
  move(0);
 }
 function sync(){
  if(session&&session.d!==degree())window.closeViewerPanel();
  session?.sync?.();window.AttachmentViewer?.sync();
 }
 return {mount,stop,leaveJulia:()=>!!session?.leaveJulia?.(),degree,draw,sync,multiplier:2,startInput,parseMultiplier,coordinate};
})();

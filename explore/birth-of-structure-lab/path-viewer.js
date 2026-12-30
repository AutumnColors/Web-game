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
 function family(){
  if(cfg.fractal==='joukowskiparam'||session?.julia&&cfg.fractal==='joukowski')return (cfg.fk?.joukowski?.n||1)===1?'joukowski':null;
  if(cfg.fractal==='multibrot')return 'polynomial:'+cfg.power;
  if(cfg.fractal==='mandelbrot')return 'quadratic';
  if(session?.julia&&cfg.fractal==='julia'&&cfg.juliaPower===session.d&&session.family!=='joukowski')return session.family;
  return null;
 }
 function same(s){return s.d===degree()&&s.family===family();}
 function degree(){
  if(!started||window.modularViewer||cfg.polar||cfg.logPolar||cfg.bottcher||cfg.expCoord||cfg.clean||cmp()||
     window.birthExpeditionActive?.()||window.birthRecordingActive?.())return 0;
  if(session?.julia&&cfg.fractal==='julia'&&cfg.juliaPower===session.d&&session.family!=='joukowski')return session.d;
  if(cfg.fractal==='joukowskiparam'||session?.julia&&session.family==='joukowski'&&cfg.fractal==='joukowski')return (cfg.fk?.joukowski?.n||1)===1?2:0;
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
  if(session?.satellite&&!session.julia&&same(session)){drawSatellites(g,spots,session.satellite);return;}
  if(session?.julia||!session?.path||!session.current||!same(session))return;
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
  const keyPrefix=cfg.fractal+':'+degree()+':';
  if(cfg.fractal==='joukowskiparam'){
   const choice=session?.criticalChoice||'auto',critical=choice==='auto'?null:{re:Number(choice),im:0};
   if(!pin){const u=critical||{re:1,im:0};return {key:keyPrefix+'main:'+choice,main:true,input:{family:'joukowski',center:{re:-u.re,im:0},period:1,critical:u}};}
   const parameter={re:pin.re,im:pin.im};return {key:keyPrefix+parameter.re+','+parameter.im+':'+choice,input:{family:'joukowski',parameter,...(critical?{critical}:{})}};
  }
  if(!pin)return {key:keyPrefix+'main',main:true,input:{degree:d,center:{re:0,im:0},period:1}};
  const c={re:pin.re,im:pin.im};
  return {key:keyPrefix+c.re+','+c.im,input:{degree:d,parameter:c,...(pin.r?.kind==='inside'?{period:pin.r.period}:{})}};
 }
 const coordinate=(c,n=8)=>c.re.toPrecision(n)+(Math.abs(c.im)<1e-15?'':(c.im<0?' − ':' + ')+Math.abs(c.im).toPrecision(n)+'i');
 function parseMultiplier(text){const m=Number(text);return Number.isInteger(m)&&m>=2&&m<=4096?m:null;}
 const current=s=>session===s&&same(s)&&!!s.component&&s.component.key===startInput(s.d).key;
 async function resolveStart(s,show){
  const {key,input,main}=startInput(s.d);
  if(s.startKey===key)return;
  s.startKey=key;s.component=null;show('Reading the selected component…');
  const k=await AttachmentClient.run(s.family==='joukowski'?'multiplier-component':'component',input);
  if(session!==s||s.startKey!==key)return;                       // a newer selection or panel took over
  if(k.status==='cancelled'){s.startKey=null;return;}             // the next sync reads it again
  if(startInput(s.d).key!==key)return;                           // the selection moved and sync has not run yet
  if(k.status==='verified'){s.component={...k,key};show('Start: period '+k.period+' · c = '+coordinate(k.center)+(k.critical?' · critical '+coordinate(k.critical,2):'')+(main?' (main component). Tap a bulb to start there.':''));}
  else show(k.reason+' Tap inside a bulb.');
 }
 async function mount(root,{finder=false}={}){
  const s=session={d:degree(),family:family(),criticalChoice:'auto'},q=id=>root.querySelector('[data-'+id+']');
  if(finder&&s.family!=='joukowski'){window.AttachmentViewer.mount(root,s.d,()=>{window.AttachmentViewer.stop();mount(root);});return;}
  root.innerHTML=`
   <small data-start-info role="status"></small>
   <label>Path rule<select data-rule aria-label="Path rule"><option value="multiply">Period multiplication</option><option value="multiplier">Multiplier doubling · λ from 0 to −1</option><option value="fibonacci">Fibonacci · additive returns</option><option value="golden">Golden rotation · Fibonacci rays</option><option value="chaotic">Chaotic side · band splitting (×2)</option><option value="satellites">Satellite sequence · normalized geometry</option></select></label>
   <label data-critical-row hidden>Critical orbit<select data-critical aria-label="Critical orbit"><option value="auto">Auto</option><option value="1">+1</option><option value="-1">−1</option></select></label>
   <div data-satellite-input hidden>
   <small>Visit siblings of the selected parent, then double inside each. No Fibonacci assumption.</small>
   <label>Sequence<select data-satellite-sequence><option value="integers">Consecutive 2–13</option><option value="fibonacci">Fibonacci 2–89</option><option value="custom">Custom denominators</option></select></label>
   <label data-satellite-custom-row hidden>Denominators<input data-satellite-custom value="2, 3, 4, 5" aria-label="Satellite denominators"></label>
   <label>Direction<select data-satellite-side aria-label="Satellite direction"><option value="1">Positive rotation · 1/n</option><option value="-1">Negative rotation · (n−1)/n</option></select></label></div>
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
  const isMultiplier=()=>q('rule').value==='multiplier',isFib=()=>q('rule').value==='fibonacci',isGolden=()=>q('rule').value==='golden',isChaotic=()=>q('rule').value==='chaotic',isSatellite=()=>q('rule').value==='satellites',additive=()=>isMultiplier()||isFib()||isGolden()||isChaotic()||isSatellite();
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
  q('rule').querySelector('[value=satellites]').disabled=q('rule').querySelector('[value=chaotic]').disabled=q('rule').querySelector('[value=fibonacci]').disabled=q('rule').querySelector('[value=golden]').disabled=s.d!==2;q('rule').parentElement.hidden=s.d!==2;
  const jouk=s.family==='joukowski';
  if(jouk){
   q('rule').replaceChildren(new Option('Multiplier doubling · λ from 0 to −1','multiplier'));
   q('critical-row').hidden=false;q('attachments').hidden=true;
  }else if(s.d!==2)q('rule').querySelector('[value=multiplier]').disabled=true;
  q('critical').onchange=()=>{s.criticalChoice=q('critical').value;s.sync();};
  q('rule').onchange=()=>{
   q('satellite-input').hidden=!isSatellite();q('fib-seeds').hidden=!isFib();q('golden-help').hidden=!isGolden();q('chaotic-help').hidden=!isChaotic();q('multiplier-row').hidden=q('presets').hidden=additive();q('saved').hidden=additive()||!options.length;
   status('');refresh();
  };
  q('satellite-sequence').onchange=()=>{q('satellite-custom-row').hidden=q('satellite-sequence').value!=='custom';};
  gap.oninput=()=>{status('');refresh();};
  advanced.ontoggle=()=>{if(session===s&&advanced.isConnected&&!s.searching)refresh();};
  advanced.querySelector('summary').onclick=e=>{if(s.searching)e.preventDefault();};
  q('fib-default').onclick=()=>{advanced.open=false;gapKey=null;setMandelbrotPin({re:0,im:0});s.sync();};
  for(const [i,name] of ['fib-a','fib-b'].entries())q(name).onclick=()=>{if(current(s)&&isReal(s.component)){pair[i]={...s.component};refresh();}};
  s.sync=()=>{if(s.searching||!same(s))return;resolveStart(s,showStart);refresh();};
  q('rule').onchange();s.sync();
  function searching(on){s.searching=on;gap.disabled=on;q('critical').disabled=on;q('find').hidden=on;q('cancel').hidden=!on;q('satellite-input').querySelectorAll('input,select').forEach(el=>el.disabled=on);input.disabled=q('rule').disabled=q('fib-default').disabled=q('fib-a').disabled=q('fib-b').disabled=on;if(!on)s.sync();}
  q('attachments').onclick=()=>{const m=parseMultiplier(input.value);if(m)PathViewer.multiplier=m;stop();mount(root,{finder:true});};
  q('cancel').onclick=()=>AttachmentClient.cancel();
  q('find').onclick=async()=>{
   if(isMultiplier()){
    if(!current(s))return;
    const k=s.component,seen=[k.period];
    searching(true);status('Following λ = 0 → −1…');
    const result=await AttachmentClient.run('multiplier-doubling',{family:jouk?'joukowski':'quadratic',center:k.center,period:k.period,critical:k.critical},{onProgress:p=>{
     if(session===s){seen.push(p.period);status('Verified '+seen.join(' → '));}
    }});
    if(session!==s)return;
    if(!same(s)){window.closeViewerPanel();return;}
    if(result.steps?.length&&result.status!=='cancelled'){viewPath(root,s,P.fromMultiplier(result),q);return;}
    searching(false);status(result.status==='cancelled'?'Cancelled.':result.stop?.reason||result.reason||'No verified doubling.');return;
   }
   if(isSatellite()){
    if(!current(s))return;
    const choice=q('satellite-sequence').value,denominators=choice==='integers'?Array.from({length:12},(_,i)=>i+2):choice==='fibonacci'?[2,3,5,8,13,21,34,55,89]:q('satellite-custom').value.trim().split(/[\s,]+/).map(Number);
    if(!denominators.length||denominators.length>32||new Set(denominators).size!==denominators.length||denominators.some(n=>!Number.isInteger(n)||n<2||n>128)){status('Enter up to 32 distinct integer denominators from 2 to 128.');return;}
    const side=+q('satellite-side').value,k=s.component;
    searching(true);status('Finding sibling attachments and their doubling cascades…');
    const result=await AttachmentClient.run('satellites',{degree:2,center:k.center,period:k.period,denominators,side},{onProgress:p=>{if(session===s)status('Satellite '+p.n+' · '+p.done+' / '+p.total);}});
    if(session!==s)return;
    if(!same(s)){s.searching=false;window.closeViewerPanel();return;}
    if(result.rows?.some(r=>r.status==='verified')){viewSatellites(root,s,result);return;}
    searching(false);status(result.reason||result.rows?.map(r=>r.n+': '+r.reason).join(' · ')||'No verified satellites.');return;
   }
   if(isChaotic()){
    if(!current(s))return;
    searching(true);status('Finding the periodic-side limit of the selected bulb…');
    const result=await AttachmentClient.run('chaotic',{degree:s.d,center:s.component.center,period:s.component.period},{onProgress:p=>{
     if(session!==s)return;
     if(p.side==='chaotic')status('Verified repelling landing · P'+p.period);
     else if(p.stage==='generation')status('Finding limit · period '+p.period);
    }});
    if(session!==s)return;
    if(!same(s)){s.searching=false;window.closeViewerPanel();return;}
    if(result.status==='verified'){viewPath(root,s,P.fromChaotic(result,options),q);return;}
    searching(false);status(result.reason||'Chaotic-side path unresolved.');return;
   }
   if(isGolden()){
    if(!current(s))return;
    searching(true);status('Solving golden multiplier and Fibonacci attachments…');
    const result=await AttachmentClient.run('golden',{degree:s.d,center:s.component.center,period:s.component.period},{onProgress:r=>{if(session===s)status('Rotation '+r.numerator+'/'+r.denominator);}});
    if(session!==s)return;
    if(!same(s)){s.searching=false;window.closeViewerPanel();return;}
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
    if(!same(s)){s.searching=false;window.closeViewerPanel();return;}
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
   if(!same(s)){s.searching=false;window.closeViewerPanel();return;}   // the family changed: this result belongs to another map
   if(result.steps?.length&&result.status!=='cancelled'){viewPath(root,s,{...P.fromDiscovery(result,options),result},q);return;}
   searching(false);                                              // back to the form, which reads a selection made meanwhile
   if(result.status==='cancelled'){status('Cancelled.');return;}
   status('From period '+component.period+' × '+m+': '+((result.stop?.status||result.status)==='ambiguous'?'Ambiguous: '+(result.stop?.reason||result.reason):result.stop?.reason||result.reason));
  };
  if(jouk)return;
  try{
   library??=Promise.all(['classes','cascade-estimates'].map(name=>
    fetch('../../shared/universality/'+name+'.json').then(r=>r.json())));
   const [saved,extra]=await library;
   if(session!==s||!q('saved'))return;
   options=P.choices(saved,s.d,extra.paths);fibReference=saved.mandelbrotPoints?.find(x=>x.id==='fibonacci');
  }catch(e){library=null;if(session===s&&q('saved-body'))q('saved-body').textContent='Could not load the saved cascades. Reopen to retry.';return;}
  if(!options.length){q('saved').hidden=true;return;}q('saved').hidden=additive();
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

 /* Native-world camera remains in c coordinates. This session's chart is an
    affine presentation of the same renderer; all world-space pins/rays stay valid. */
 function drawSatellites(g,spots,v){
  const r=v.row,T=v.chart;if(!r||!T)return;
  const project=c=>spots(c.re,c.im)[0],p=w=>project(T.toParameter(w));
  g.save();g.lineWidth=1.4;g.font='11px system-ui';g.textBaseline='bottom';g.textAlign='left';
  const line=(a,b,color,pattern=[])=>{g.strokeStyle=color;g.setLineDash(pattern);g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();};
  const dot=(c,label,color,sz=4)=>{if(!c)return;const a=project(c);g.setLineDash([]);g.fillStyle=color;g.strokeStyle='#101924';g.beginPath();g.arc(a.x,a.y,sz,0,2*Math.PI);g.fill();g.stroke();g.fillText(label,a.x+7,a.y-5);};
  if(v.normalized){
   const center=T.toNormalized(Z.C(view.cx,view.cy)),span=view.w/Z.abs(T.scale),ext=2*span*Math.max(1,Hd/Wd)+2;
   line(p(Z.C(center.re-ext,0)),p(Z.C(center.re+ext,0)),'#74dcd1');
   line(p(Z.C(0,center.im-ext)),p(Z.C(0,center.im+ext)),'#ad9af5');
   if(span<30){const tick=span<.8?span<.08?.01:.1:1;
    const start=Math.max(-1000,Math.ceil((center.re-span)/tick)),end=Math.min(1000,Math.floor((center.re+span)/tick));
    if(end-start<100)for(let i=start;i<=end;i++){const x=i*tick,a=p(Z.C(x,0));line(p(Z.C(x,-span*.008)),p(Z.C(x,span*.008)),'#74dcd1');g.fillStyle='#b7f5eb';g.fillText(String(+x.toPrecision(5)),a.x+2,a.y+15);}
   }
  }
  const contour=(data,color,dash)=>{if(!data?.points?.length)return;g.strokeStyle=color;g.setLineDash(dash);g.beginPath();data.points.forEach((w,i)=>{const a=p(w);i?g.lineTo(a.x,a.y):g.moveTo(a.x,a.y);});g.closePath();g.stroke();};
  if(v.normalized&&v.overlay)contour(v.previous?.contour,'#ac94ff',[5,4]);
  if(v.normalized)contour(r.contour,'#74dcd1',[]);
  dot(r.root,v.normalized?'0 · root':'Root','#fff');
  dot(r.center,v.normalized?'1 · center':'P'+r.period,'#66ebbf');
  dot(r.bifurcation,'First doubling','#ffb464');
  dot(r.accumulation,v.normalized?'A '+coordinate(r.normalized,5):'Accumulation estimate','#ce98ff',5);
  if(v.selected)dot(v.selected,'Selected','#4eb8ff',6);
  g.restore();
 }
 function viewSatellites(root,s,result){
  AttachmentClient.cancel();s.searching=false;s.startKey=null;
  const q=id=>root.querySelector('[data-'+id+']'),rows=result.rows.filter(r=>r.status==='verified'),parameter=clone(cfg),initialCamera={...view};
  const v=s.satellite={rows,normalized:true,overlay:false,index:0,generation:0,locked:false};
  let juliaCamera={cx:0,cy:0,w:3.4,a:0},parameterCamera={...view};
  root.innerHTML=`
   <div class="path-row"><button data-back>‹ Paths</button><button data-plane>Open Julia player</button></div>
   <small data-satellite-summary role="status"></small>
   <label>Satellite <span data-satellite-label></span><input data-satellite-period aria-label="Satellite period" type="range" min="0" max="${rows.length-1}" step="1" value="0"></label>
   <label>Doubling generation <span data-generation-label></span><input data-satellite-generation aria-label="Doubling generation" type="range" min="0" step="1" value="0"></label>
   <button data-satellite-lock aria-pressed="false">Accumulation</button>
   <details class="satellite-options" data-satellite-view><summary>View &amp; actions</summary><div>
   <div class="path-row" data-chart-controls><label><input type="checkbox" data-satellite-normalized checked> Normalized plane</label><label><input type="checkbox" data-satellite-overlay> Previous contour</label><button data-satellite-reset>Fit bulb</button></div>
   <button data-satellite-pin>Pin accumulation</button><button data-satellite-renormalize>Renormalize accumulation</button>
   </div></details>
   <details class="satellite-options" data-satellite-details><summary>Measurements &amp; export</summary><div>
   <small data-satellite-coordinate></small><small data-satellite-camera></small><small data-satellite-metrics></small>
   <div class="path-row"><button data-copy>Copy parameter</button><button data-copy-normalized>Copy normalized w</button></div>
   <small data-satellite-evidence></small><button data-satellite-export>Export comparison JSON</button>
   </div></details>`;
  window.PeriodicCyclesOverlay?.mount(root,{path:true});
  const missing=result.requested.filter(n=>!rows.some(r=>r.n===n));
  q('satellite-export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:'satellite-geometry-v1',...result},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='satellite-geometry.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  q('satellite-summary').textContent=rows.length+' / '+result.requested.length+' verified sibling bulbs · parent P'+result.parent.period+(missing.length?' · unresolved: '+missing.map(n=>n+' ('+(result.rows.find(r=>r.n===n)?.reason||'not reached')+')').join('; '):'');
  function chartCamera(){
   const T=v.chart,c=T.toParameter(Z.C(1.35,0));return {cx:c.re,cy:c.im,w:3.5*Z.abs(T.scale),a:v.normalized?Z.arg(T.scale):0};
  }
  function fit(){cancelSpatialCameraMotion();Object.assign(view,chartCamera());clampView();dirty=true;needDraw=true;}
  function carryCamera(old){
   const c=old.toNormalized(Z.C(view.cx,view.cy)),w=view.w/Z.abs(old.scale),a=view.a-Z.arg(old.scale);
   const p=v.chart.toParameter(c);cancelSpatialCameraMotion();Object.assign(view,{cx:p.re,cy:p.im,w:w*Z.abs(v.chart.scale),a:a+Z.arg(v.chart.scale)});clampView();dirty=true;needDraw=true;
  }
  function cameraInfo(){
   let text=s.julia?'Dynamical plane · native z coordinates':'Original parameter coordinates';
   if(!s.julia&&v.normalized){const c=v.chart.toNormalized(Z.C(view.cx,view.cy));text='Normalized camera w = '+coordinate(c,5)+' · width '+(view.w/Z.abs(v.chart.scale)).toPrecision(4);}
   if(q('satellite-camera').textContent!==text)q('satellite-camera').textContent=text;
  }
  function juliaFrame(c){
   const r=v.row;return {...clone(parameter),fractal:'julia',juliaPower:2,mode:'escape',seed:{...c},returnMap:null,
    pathClock:{p:r.period,m:2,rotations:r.steps.map(()=>1),degree:2,re:c.re,im:c.im}};
  }
  function move({fitCamera=false,carry=false}={}){
   const old=v.chart,r=v.row=rows[v.index];v.previous=rows[v.index-1];
   v.chart=AttachmentFinder.satelliteTransform(r.root,r.center);
   q('satellite-period').value=v.index;q('satellite-label').textContent=r.numerator+'/'+r.n+' · P'+r.period;
   v.generation=Math.min(v.generation,r.centers.length-1);
   q('satellite-generation').max=r.centers.length-1;q('satellite-generation').value=v.generation;
   // Do not silently replace a missing accumulation with a center.
   if(v.locked&&!r.accumulation)v.locked=false;
   q('satellite-lock').disabled=!r.accumulation;q('satellite-lock').setAttribute('aria-pressed',String(v.locked));
   q('satellite-lock').textContent=v.locked?'Accumulation locked':'Accumulation';
   q('satellite-generation').disabled=v.locked;
   q('satellite-pin').disabled=s.julia||!r.accumulation;q('satellite-renormalize').disabled=!r.accumulation;
   q('satellite-overlay').disabled=!v.normalized||!v.previous?.contour;
   const c=v.selected=v.locked?r.accumulation:r.centers[v.generation];
   q('generation-label').textContent=v.locked?'Accumulation estimate':'P'+r.period*2**v.generation;
   q('satellite-coordinate').textContent='Selected '+(v.normalized?('w = '+coordinate(v.chart.toNormalized(c),7)+' · '):'')+'c = '+coordinate(c,12);
   q('satellite-metrics').textContent=(r.normalized?'A = '+coordinate(r.normalized,7)+' · uncertainty ≈ '+r.normalizedUncertainty.toExponential(1):'Accumulation unresolved')+(r.contour?' · area '+r.contour.area.toFixed(5)+' (|λ|=.995, 48 samples)':'')+(r.difference?' · Δ vs 1/'+r.difference.from+' = '+r.difference.max.toPrecision(5):'');
   q('satellite-evidence').textContent='Finite binary64 estimates; sampled interior contour, not a certified boundary. '+(r.stop?.reason||'')+(r.contourReason?' Contour: '+r.contourReason:'');
   if(s.julia){applyConfig(juliaFrame(c),{...view});window.PeriodicCyclesOverlay?.sync();return;}
   window.PeriodicCyclesOverlay?.sync();
   if(fitCamera)fit();else if(carry&&old&&v.normalized)carryCamera(old);
   JuliaAlbumMarkers.setComputed([{...r.root,label:'Root · P'+r.period,kind:'bifurcation'},{...r.center,label:'P'+r.period,kind:'superstable'},...(r.bifurcation?[{...r.bifurcation,label:'First doubling',kind:'bifurcation'}]:[]),...(r.accumulation?[{...r.accumulation,label:'Numerical accumulation',kind:'accumulation',accumulation:true}]:[])]);
   s.preview=true;JuliaLens.show(c,null);cameraInfo();needDraw=true;
  }
  function plane(){
   if(!s.julia){
    parameterCamera={...view};window.LabPlaces?.leave(v.selected);s.julia=true;JuliaLens.clear();JuliaAlbumMarkers.setComputed(null);
    applyConfig(juliaFrame(v.selected),juliaCamera);
   }else{
    juliaCamera={...view};s.julia=false;window.LabPlaces?.returned();applyConfig(clone(parameter),parameterCamera);
   }
   q('plane').textContent=s.julia?'Return to parameter map':'Open Julia player';q('chart-controls').hidden=s.julia;
   move({fitCamera:!s.julia});cameraInfo();
  }
  q('satellite-period').oninput=()=>{v.index=+q('satellite-period').value;move({fitCamera:!v.normalized&&!s.julia,carry:true});};
  q('satellite-generation').oninput=()=>{v.generation=+q('satellite-generation').value;move();};
  q('satellite-lock').onclick=()=>{v.locked=!v.locked;move();};
  q('satellite-pin').onclick=()=>{if(v.row.accumulation&&!JuliaAlbumMarkers.isSaved(v.row.accumulation))JuliaAlbumMarkers.toggle(v.row.accumulation);};
  q('satellite-normalized').onchange=()=>{v.normalized=q('satellite-normalized').checked;move({fitCamera:true});};
  q('satellite-overlay').onchange=()=>{v.overlay=q('satellite-overlay').checked;needDraw=true;};
  q('satellite-reset').onclick=()=>{fit();cameraInfo();};
  q('copy').onclick=()=>copyText(v.selected.re+' '+v.selected.im,'Copied native parameter');
  q('copy-normalized').onclick=()=>{const w=v.chart.toNormalized(v.selected);copyText(w.re+' '+w.im,'Copied normalized parameter');};
  q('satellite-renormalize').onclick=()=>{if(!v.row.accumulation)return;v.locked=true;move();if(!s.julia)plane();window.closeViewerPanel();document.querySelector('#tools [aria-label="Renormalization"]')?.click();};
  q('plane').onclick=plane;s.leaveJulia=()=>{if(!s.julia)return false;plane();return true;};
  q('back').onclick=()=>{if(s.julia)plane();applyConfig(clone(parameter),initialCamera);stop();mount(root);};
  s.sync=()=>{if(session===s)cameraInfo();};
  move({fitCamera:true});
 }
 function summary(path){
  if(path.chaotic){
   const r=path.result,d=r.mergers.at(-1)?.delta,counts=r.mergers.map(q=>q.N).join(' → ');
   return 'Chaotic side · '+counts+' → … · '+(r.realAxis?'band counts at resolved interior checkpoints; merger landmarks':'complex postcritical phases (not interval bands)')+'. δ from mergers: '+(d?coordinate(d,7):'not yet available')+'. '+r.stop+' Endpoint: '+path.points.at(-1).label+'. Navigation chords are not verified chaotic parameters.';
  }
  if(path.golden)return 'Golden rotation · '+path.result.rows.map(r=>r.numerator+'/'+r.denominator).join(' → ')+' → ω. Period '+path.golden.p+' parent; limit solved independently (numerical). Chords are navigation, not external rays.';
  if(path.source==='fibonacci')return 'Fibonacci · '+path.result.periods.join(' → ')+'. '+path.result.stop.reason+' '+(path.limit===null?'No accumulation estimate.':path.fibonacci.limitSource==='library'?'Matched the saved Fibonacci accumulation point.':'Accumulation is a numerical extrapolation (uncertainty ≈ '+path.fibonacci.uncertainty.toExponential(1)+', not certified).')+' No constant α or δ. Segments connect centers, not attachment rays.';
  if(path.source==='multiplier'){
   const r=path.result,e=r.accumulation;
   return 'Multiplier doubling · '+r.periods.join(' → ')+'. '+(r.family==='joukowski'?'Critical orbit '+coordinate(r.critical,2)+'. ':'')+r.stop.reason+' '+(e.status==='estimated'?'Numerical accumulation (successive-estimate change ≈ '+e.uncertainty.toExponential(1)+'). δ ≈ '+coordinate(e.delta,9)+(e.alpha?' · α ≈ '+coordinate(e.alpha,7):'')+'. No stored constants.':'No accumulation estimate: '+e.reason);
  }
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
  window.PeriodicCyclesOverlay?.mount(root,{path:true});
  q('summary').textContent=summary(path);
  if(limit===null){q('jump').disabled=true;q('jump').title='No reliable accumulation estimate';}
  q('renormalize').hidden=!(path.source==='multiplier'||path.chaotic||path.golden&&path.golden.p<=2048||path.fibonacci?.maxLevel>=1)||limit===null;
  if(path.chaotic){q('legend').textContent='Cyan: band / phase sample · orange: merger · purple: limit';q('renormalize').textContent='Renormalize selected parameter';q('chaotic-detail').hidden=false;for(const pt of points)window.ChaoticBandOverlay?.remember(pt);}
  q('save-limit').hidden=!(path.golden||path.chaotic);
  if(path.chaotic)q('save-limit').textContent='Pin accumulation';
  q('save-limit').onclick=()=>{if(!s.julia&&!JuliaAlbumMarkers.isSaved(points[limit].c))JuliaAlbumMarkers.toggle(points[limit].c);q('save-limit').textContent=path.chaotic?'Accumulation pinned':'Golden limit pinned';};
  if(path.golden)q('save-limit').onclick();
  q('alpha').disabled=path.source==='multiplier'||!path.constants.alpha.value;q('alpha').parentElement.title=path.source==='multiplier'?'Measured scaling; use native renormalization controls':path.constants.alpha.value?'α '+path.constants.alpha.source:'α unavailable';
  JuliaAlbumMarkers.setComputed(path.chaotic?points.map(p=>({...p.c,label:p.label,kind:p.kind==='limit'?'accumulation':p.landing?'misiurewicz':'landmark',accumulation:p.kind==='limit'})):path.golden?points.map(p=>({...p.c,label:p.label,...(p.kind==='limit'?{accumulation:true,kind:'accumulation'}:{kind:p.kind==='fork'?'bifurcation':'superstable'})})):(path.source==='discovered'||path.source==='fibonacci'||path.source==='multiplier'&&s.family!=='joukowski')?points.filter(p=>p.kind==='center'||p.kind==='fork').map(p=>({...p.c,kind:p.kind==='fork'?'bifurcation':'superstable',label:p.kind==='fork'?p.label.split(' attach')[0]:'P'+path.rows[p.n].N})):null);
  const parameter=clone(cfg);
  // Saved paths retain earlier rows even when the first visible center is a child.
  const p=path.rows[points[0].n].N,m=cls.repetition,fib=path.fibonacci,golden=path.golden,chaotic=path.chaotic,variable=!!(fib||golden||chaotic||path.source==='multiplier');
  const rotations=chaotic?Array(path.result.mergers.length).fill(1):path.result?.steps?.map(step=>step.rotation.k)||[];
  function juliaFrame(base,c){
   if(s.family==='joukowski'){
    const d=FamilyKernels.dynamicalConfig(parameter,c);
    return {...clone(base),fractal:d.fractal,fk:d.fk,mode:d.mode,returnMap:null,pathClock:null};
   }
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
    const frame=juliaFrame(parameter,s.current.c);applyConfig(s.family==='joukowski'?frame:{...frame,mode:'escape'},juliaCamera);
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
   const local=variable?gapAt(chaotic||path.source==='multiplier'?t:s.current.n):total/Z.abs(cls.delta.value)**(Math.min(s.current.n,points[end].n)-points[0].n);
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
    view.w=variable?Math.min(3.2,6*gapAt(chaotic||path.source==='multiplier'?t:a.n)):baseWidth/Z.abs(cls.delta.value)**Math.min(a.n,points[end].n);
    clampView();dirty=true;
   }
   if(!keep)resetFine();
   if(s.julia){
    const level=Math.min(chaotic?Math.floor(a.n):a.n,cls.levels.max);
    const cam=q('alpha').checked?{cx:0,cy:0,w:3.4*Z.abs(unitScale)/Z.abs(cls.alpha.value)**level,a:-level*Z.arg(cls.alpha.value)+Z.arg(unitScale)}:{...view};
    applyConfig(juliaFrame(cfg,c),cam);window.PeriodicCyclesOverlay?.sync();
    return;
   }
   window.PeriodicCyclesOverlay?.sync();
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
   if(limit===null||path.source!=='multiplier'&&!chaotic&&!golden&&(!fib||fib.maxLevel<1))return;
   const target=chaotic?t:limit,landmark=points[target];
   seek(target);if(!s.julia)plane();move(target);
   // A resolved band sample has natural clock p·2^n. At other frames open the existing controls without asserting a band count.
   window.closeViewerPanel();
   if(chaotic&&landmark?.kind==='band'){const note=window.RenormalizationPanel?.set({n:Math.round(Math.log2(landmark.N/p)),raw:false});if(note&&note!=='blocked')notify(note);}
   document.querySelector('#tools [aria-label="Renormalization"]')?.click();
   if(path.source==='multiplier'&&s.family==='joukowski'){
    const note=window.RenormalizationPanel?.set({center:path.result.critical.re>0?'c0':'c1',p,m:2,n:0,raw:true});
    if(note&&note!=='blocked')notify(note);
   }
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
  if(path.source==='multiplier')q('follow').checked=true;
  move(0);
 }
 function sync(){
  if(session&&!same(session))window.closeViewerPanel();
  session?.sync?.();window.AttachmentViewer?.sync();
 }
 return {mount,stop,leaveJulia:()=>!!session?.leaveJulia?.(),degree,family,draw,sync,satelliteState:()=>session?.satellite||null,activeSatelliteChart:()=>session?.satellite?.normalized&&!session.julia&&degree()===2?session.satellite.chart:null,multiplier:2,startInput,parseMultiplier,coordinate};
})();

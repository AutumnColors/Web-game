'use strict';
/* A lossless presentation of the existing renderer IDs. No synthesized
   combinations: each selectable tuple has a real, eligible renderer. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.LabInstruments=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  const GROUPS=[['stability','Expansion & stability'],['sensitivity','Sensitivity'],['fate','Orbit Fate'],['rotation','Rotation'],['exterior','Exterior Geometry'],['recurrence','Recurrence'],['singularities','Singularities'],['family','Family-specific'],['none','None — overlays only']];
  const LEGACY=new Set(['vdiv','vcurl','jointmag','jointphase','sgrad','sdiv','scurl','shess','scalar','maskdiff','flat','fftle','mandelLayers']);
  const groupOf={};
  const put=(g,ids)=>ids.split(' ').forEach(id=>groupOf[id]=g);
  put('sensitivity','sens waves ridges ridgephase ridgemagnitude fradius fregions fcalibrated fsph fratsph fjoukeucl fjouksph fftle phase fmajor fminor freal fimag faniso faxis forbit1 forbit2 forbit3 udmag udphase ugeometry fparity');
  put('stability','frate mandelMultiplier');
  put('fate','mandelPeriod escape binary fcycle fbasin fperiod fspeed froot fgroot fmoon fstate fdisagree xperiodic xclass xbasin hbasin htime ufpoutcome orbitDestination orbitTime orbitJourney');
  put('rotation','coherence normphase stablephase xexplore');
  put('exterior','potential coordStretch coordRotation coordField coordBalance distance externalRays');
  put('recurrence','firstReturn xdrift dld');
  put('singularities','fpole froute fjoukbasin fexcursion fessentialphase xchannel');
  put('none','none');
  const AXES=[
    ['observable','Measurement'],['metric','Metric'],['representation','Representation'],
    ['encoding','Color encoding'],['normalization','Normalization'],['mask','Mask'],
    ['time','Time policy'],['derivative','Derivative'],['orbit','Orbit'],['variant','Native measurement']
  ];
  const total={observable:'Accumulated sensitivity',metric:'Euclidean',representation:'Full field',encoding:'Magnitude',normalization:'Automatic',mask:'Full field',time:'Native stopping condition',derivative:'Native derivative',orbit:'Default orbit'};
  const S={};
  function sens(id,patch={}){S[id]={...total,...patch};}
  sens('sens',{mask:'Escape mask'});sens('waves');
  sens('ridges',{representation:'Ridges',encoding:'Monochrome',normalization:'Fixed prominence'});
  sens('ridgephase',{representation:'Ridges',encoding:'Phase',normalization:'Fixed prominence'});
  sens('ridgemagnitude',{representation:'Ridges',normalization:'Ridge range / locked range'});
  sens('phase',{encoding:'Phase',normalization:'Cyclic angle'});
  sens('fcalibrated',{normalization:'Fixed range 0–40'});
  sens('fradius',{observable:'Linear-response radius',encoding:'Log radius',normalization:'Native scale'});
  sens('fregions',{observable:'Linear-response radius',representation:'Contour bands',encoding:'Log radius',normalization:'Fixed decades'});
  sens('fftle',{observable:'Finite-time response rate',encoding:'Signed log rate'});
  sens('fsph',{metric:'Spherical'});
  sens('fratsph',{observable:'Signed log response',metric:'Spherical',time:'Fixed iteration count',normalization:'Fixed contrast'});
  sens('fjoukeucl',{observable:'Signed log response',time:'Fixed iteration count',normalization:'Fixed contrast',variant:'Joukowsky response'});
  sens('fjouksph',{observable:'Signed log response',metric:'Spherical',time:'Fixed iteration count',normalization:'Fixed contrast',variant:'Joukowsky response'});
  for(const [id,derivative] of [['fmajor','Maximum sensitivity'],['fminor','Minimum sensitivity'],['freal','Real-direction sensitivity'],['fimag','Imaginary-direction sensitivity']])sens(id,{derivative});
  sens('faniso',{observable:'Anisotropy',derivative:'Jacobian singular values',encoding:'Log ratio'});
  sens('faxis',{observable:'Principal sensitivity angle',derivative:'Principal input axis',encoding:'Angle modulo 180°'});
  sens('fparity',{observable:'Parity contrast',derivative:'Maximum sensitivity',time:'Fixed even / odd pair',mask:'Escape mask',encoding:'Signed contrast'});
  for(let i=1;i<=3;i++)sens('forbit'+i,{orbit:'Distinguished orbit '+i});
  sens('udmag',{observable:'Fixed-time log derivative',time:'Fixed iteration count'});
  sens('udphase',{observable:'Fixed-time log derivative',time:'Fixed iteration count',encoding:'Phase'});
  sens('ugeometry',{observable:'Fixed-time log derivative',time:'Fixed iteration count',mask:'Model guard'});
  const labels=Object.fromEntries(GROUPS);
  function describe(mode){
    const id=typeof mode==='string'?mode:mode.v, title=typeof mode==='string'?mode:mode.t;
    const group=LEGACY.has(id)?'legacy':groupOf[id]||'family';
    return {id,group,title,...(S[id]||{})};
  }
  function catalog(modes,allowed){return modes.filter(m=>allowed(m.v)).map(describe);}
  // A short list of actual, capability-eligible base measurements, rather than
  // a second mode state. The entire instrument catalogue remains available below.
  function primary(rows,c){
    const f=c.fractal||'', ids=rows.map(r=>r.id), has=id=>ids.includes(id);
    let order;
    if(f==='mandelbrot')order=['escape','frate','mandelMultiplier','mandelPeriod','waves','potential'];
    else if(f==='julia'||f==='multibrot')order=['escape','frate','waves','potential','coherence','ridges'];
    else if(/^newton|^feignewton/.test(f))order=['froot','fgroot','fbasin','frate','fspeed','waves'];
    else if(/^feigenbaum.*fp$|^gskfp$/.test(f))order=['ufpoutcome','ufpdomain','ufpfmag','frate','waves','ufpzeros'];
    else if(f==='universality')order=['hbasin','htime','escape','frate','waves','fstate'];
    else if(/^henon/.test(f))order=['fhenonplus','fhenonminus','fstate','waves','escape','frate'];
    else if(['koch','tree','carpet','gasket','dust'].includes(f))order=['construction','binary','distance','sgrad'];
    else if(/^exp(param|onential)$/.test(f))order=['xperiodic','xclass','xbasin','escape','waves','xexplore'];
    else if(['joukowski','joukowskiparam','laurent','laurentparam','mcmullen','mcmparam','rational','ratparam'].includes(f))order=['fstate','fcycle','fbasin','frate','fpole','froute','waves'];
    else order=['fcycle','froot','fbasin','escape','frate','waves','fstate','fperiod'];
    const selected=order.filter(has).slice(0,5);
    // Include a family's native default when it is more specialised (e.g. direct function phase).
    const native=rows.find(r=>r.id===c.defaultLayer);
    if(native&&!selected.includes(native.id))selected.splice(0,0,native.id);
    if(!selected.length)selected.push(...rows.filter(r=>!['legacy','none'].includes(r.group)).slice(0,5).map(r=>r.id));
    return selected.slice(0,6).map(id=>rows.find(r=>r.id===id));
  }
  const SHORT={frate:'Expansion / contraction',escape:'Escape time',waves:'Sensitivity',potential:'Green potential',mandelMultiplier:'Cycle multiplier',mandelPeriod:'Attracting period',fstate:'Orbit fate',fcycle:'Attracting cycles',froot:'Roots',fbasin:'Basins',fpole:'Pole proximity',coherence:'Rotation',ufpoutcome:'Orbit outcome'};
  function groups(rows){return [...GROUPS,['legacy','Advanced / legacy']].filter(([id])=>rows.some(r=>r.group===id));}
  function axes(rows){return AXES.filter(([k])=>new Set(rows.map(r=>r[k]||'Native')).size>1);}
  function candidates(rows,selection,key,value){
    const matching=rows.filter(r=>(r[key]||'Native')===value);
    // Preserve every other compatible setting, in axis order. Never make
    // a fake combination: the returned row is an existing renderer.
    return matching.reduce((best,r)=>{
      const score=x=>AXES.reduce((n,[k],i)=>n+(k!==key&&x[k]===selection[k]?2**(AXES.length-i):0),0);
      return !best||score(r)>score(best)?r:best;
    },null);
  }
  function summary(r){return r.group==='sensitivity'?[labels[r.group],r.observable,r.metric,r.representation,r.encoding==='Magnitude'?null:r.encoding,r.time==='Fixed iteration count'?'Fixed time':null].filter(Boolean).join(' · '):[labels[r.group]||'Legacy',r.group==='none'?null:r.title].filter(Boolean).join(' · ');}
  function mount(root,{modes,config,allowed,apply,prefix=''}){
    const doc=root.ownerDocument, el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
    const panel=el('details');panel.id=prefix+'instrument-panel';panel.open=true;
    const heading=el('summary'), controls=el('div'), status=el('small');
    controls.className='instrument-controls';status.setAttribute('role','status');panel.append(heading,controls,status);root.append(panel);
    try{panel.open=localStorage.getItem('lab.'+prefix+'instrument.collapsed')!=='1';}catch{}
    panel.ontoggle=()=>{try{localStorage.setItem('lab.'+prefix+'instrument.collapsed',panel.open?'0':'1');}catch{}};
    let active=config().mode, remembered={};
    try{remembered=JSON.parse(sessionStorage.getItem('lab.'+prefix+'instrument.memory')||'{}')||{};}catch{}
    const remember=r=>{remembered[r.group]=r.id;try{sessionStorage.setItem('lab.'+prefix+'instrument.memory',JSON.stringify(remembered));}catch{}};
    const choose=r=>{if(!r)return;if(r.id!==config().mode){apply(r.id);if(config().mode!==r.id){status.textContent='This measurement is unavailable in the current chart.';render();return;}}active=config().mode;remember(r);status.textContent='';render();};
    function select(parent,name,id,options,value,change){
      const label=el('label',name), sel=el('select');sel.id=prefix+id;sel.setAttribute('aria-label',name);
      for(const [v,t] of options){const opt=el('option',t);opt.value=v;sel.append(opt);}
      sel.value=value;sel.onchange=()=>change(sel.value);label.append(sel);parent.append(label);return sel;
    }
    function render(){
      const rows=catalog(modes,allowed), current=rows.find(r=>r.id===config().mode)||describe(modes.find(m=>m.v===config().mode)||config().mode);
      active=current.id;heading.textContent=summary(current);controls.replaceChildren();
      const picks=primary(rows,config());
      if(picks.length){
        const label=el('small','Principal layers'), quick=el('div');quick.className='principal-layer-grid';quick.id=prefix+'principal-layers';
        for(const r of picks){const b=el('button',SHORT[r.id]||r.title);b.type='button';b.className='opt';b.dataset.layer=r.id;b.setAttribute('aria-pressed',String(active===r.id));b.onclick=()=>choose(r);quick.append(b);}
        controls.append(label,quick);
      }
      const listed=groups(rows), group=current.group;remember(current);
      const categories=listed.filter(([id])=>id!=='legacy');
      if(group==='legacy')categories.push(['legacy','Advanced / legacy']);
      select(controls,'Instrument','instrument-category',categories,group,g=>{
        const list=rows.filter(r=>r.group===g), preferred={stability:['frate','mandelMultiplier'],sensitivity:['sens','waves'],fate:['escape','fcycle','fbasin'],exterior:['potential','distance'],rotation:['coherence'],recurrence:['firstReturn','dld'],singularities:['fpole']}[g]||[], target=list.find(r=>r.id===remembered[g])||preferred.map(id=>list.find(r=>r.id===id)).find(Boolean)||list[0];choose(target);
      });
      const list=rows.filter(r=>r.group===group);
      if(group==='sensitivity'){
        const advanced=el('details');advanced.append(el('summary','Advanced measurement settings'));
        const settings=el('div');settings.className='instrument-controls';advanced.append(settings);
        for(const [index,[k,label]] of AXES.entries()){
          const pool=list.filter(r=>AXES.slice(0,index).every(([prev])=>(r[prev]||'Native')===(current[prev]||'Native')));
          const opts=[...new Set(pool.map(r=>r[k]||'Native'))].map(v=>[v,v]);if(opts.length<2)continue;
          const parent=['observable','metric','representation','encoding'].includes(k)?controls:settings;
          select(parent,label,'instrument-'+k,opts,current[k]||'Native',v=>{const target=candidates(pool,current,k,v);choose(target);if(target&&config().mode===target.id){const changed=AXES.filter(([a])=>a!==k&&target[a]!==current[a]).map(([a,label])=>label+': '+(target[a]||'Native'));if(changed.length)status.textContent='Compatible settings: '+changed.join(' · ');}});
        }
        if(settings.childElementCount)controls.append(advanced);
      }else if(list.length>1)select(controls,'Observable','instrument-observable',list.map(r=>[r.id,r.title]),active,id=>choose(list.find(r=>r.id===id)));
      // Explicit native ID is a lossless escape hatch for any identical-looking
      // tuple or family-specific implementation; no duplicate top-level layers.
      if(group==='sensitivity'){
        const same=list.filter(r=>AXES.every(([k])=>(current[k]||'Native')===(r[k]||'Native')));
        if(same.length>1)select(controls,'Native measurement','instrument-native',same.map(r=>[r.id,r.title]),active,id=>choose(same.find(r=>r.id===id)));
      }
      const def=modes.find(m=>m.v===active);
      if(def&&def.s){const formula=el('details'), sum=el('summary','Formula / measurement'), note=el('small',def.s);formula.append(sum,note);controls.append(formula);}
      const legacy=rows.filter(r=>r.group==='legacy');
      if(legacy.length&&group!=='legacy'){
        const hidden=el('details');hidden.id=prefix+'legacy-layer-controls';hidden.append(el('summary','Advanced / legacy'));
        select(hidden,'Legacy measurement','instrument-legacy',[['','Choose…'],...legacy.map(r=>[r.id,r.title])],'',id=>choose(legacy.find(r=>r.id===id)));controls.append(hidden);
      }
    }
    render();return {render,panel,sync:()=>{if(panel.isConnected&&active!==config().mode)render();}};
  }
  return {GROUPS,LEGACY,AXES,describe,catalog,primary,groups,axes,candidates,summary,mount};
});

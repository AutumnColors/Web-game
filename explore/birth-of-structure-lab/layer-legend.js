'use strict';
/* A single legend for the currently painted base layer. Descriptors contain
   the visual encoding, not UI state; a renderer can provide a descriptor
   without creating another panel. Unregistered legacy encodings retain their
   measurement description rather than inventing a misleading color scale. */
(function(scope){
  const css=n=>'#'+[n&255,(n>>>8)&255,(n>>>16)&255].map(v=>v.toString(16).padStart(2,'0')).join('');
  const rgb=(r,g,b)=>'rgb('+r+','+g+','+b+')';
  const labels=(a,b)=>[a,b].map(v=>typeof v==='number'?(v===0?'0':Number.isFinite(v)?Number(v.toPrecision(3)).toString():'—'):v);
  function gradient(lut,ends,caption){
    return {colors:Array.from({length:17},(_,i)=>css(lut[Math.round(i*(lut.length-1)/16)])),ends:labels(...ends),caption};
  }
  function describe({mode,definition,layer,config,palette,override,palettes,history,budget,firstReturn,firstReturnColors,states,stateColors,panels,ridgeColors,balancePalette}){
    const d={title:definition.tag||definition.t,note:definition.s||'',entries:[],ramps:[]};
    const q=palette.seq,cyc=palette.cyc,r=layer?.rng?.[mode];
    const hasRange=Array.isArray(r)&&r.length===2&&r.every(Number.isFinite);
    const range=hasRange?r:['Low','High'];
    const entry=(color,label)=>d.entries.push([color,label]);
    const ramp=(lut,ends,caption)=>d.ramps.push(gradient(lut,ends,caption));
    if(mode==='none')return d;
    if(mode==='compare'){d.note='Four panel measurements: '+(panels||[]).join(' · ');return d;}
    if(history&&scope.OrbitHistory.isMode(mode)){
      const O=scope.OrbitHistory,limit=budget;
      if(mode==='orbitDestination'){
        d.entries=O.destinationEntries(history);
        d.note='Infinity = entry into a certified escape region or exact pole output. Finite cycles are numerically identified; other orbits remain unresolved after '+limit+' steps.';
      }else if(mode==='orbitJourney'){
        d.entries=O.JOURNEY.filter((_,i)=>history.pole||[0,1,3,4,5,8].includes(i));entry(O.DEST[3][0],O.DEST[3][1]);
        d.note='Ordered visits through the decision or '+limit+' steps. Critical distance ≤ 0.15'+(history.pole?'; pole distance ≤ 0.2':'')+'; distant radius ≥ '+Number(history.far.toPrecision(3))+'. Consecutive visits to the same landmark share a category.';
      }else{
        ramp(q,[0,limit],'Native steps · logarithmic scale');
        entry(...O.DEST[0]);entry(...O.DEST[3]);
        d.note='Time until destination evidence, including seed at step 0. Not time to reach infinity.';
      }
      d.note+=' Native double precision; thresholds are diagnostic, not basin boundaries.';
      return d;
    }
    if(mode==='firstReturn'&&firstReturn){
      const s=firstReturn;
      for(const [kind,label] of [['previous',s.p+' steps'],['current',s.q+' steps'],['other','Other'],['escaped','Escaped'],['unresolved','No return ≤ '+s.limit],['outside','Outside disk']])entry(firstReturnColors[kind],label);
      return d;
    }
    if(mode==='binary'||mode==='externalRays'){
      entry('#ffffff',layer?.geometry?'Member':'Escape detected');entry('#000000',layer?.geometry?'Outside':'No escape detected');return d;
    }
    if(mode==='fjoukportrait'){
      for(const [c,t] of [[rgb(50,100,190),'Both approach infinity'],[rgb(255,154,67),'c + 2 finite · c − 2 infinity'],[rgb(83,220,185),'c + 2 infinity · c − 2 finite'],[rgb(155,105,225),'Both finite'],[rgb(221,80,156),'Pole hit'],[rgb(100,111,128),'Unresolved']])entry(c,t);
      return d;
    }
    if(mode==='fjoukbasin'){
      entry(rgb(255,155,69),'Finite cycle');entry(rgb(60,145,255),'Infinity · brighter = earlier entry');entry(rgb(221,80,156),'Pole hit');entry(rgb(90,96,108),'Unresolved');return d;
    }
    if(mode==='fdisagree'&&config?.fractal==='mcmparam'&&config.fk?.mcmullen?.slice==='c'){
      entry(rgb(90,200,120),'All sampled critical orbits agree');entry(rgb(240,190,80),'Different numerical outcomes');
      d.note='Compares state, detected period and escape step across free critical orbits. Agreement does not imply a shared cycle.';return d;
    }
    if(mode==='fstate'&&states&&stateColors){states.forEach((t,i)=>{if(t)entry(rgb(...stateColors[i]),t);});return d;}
    if(['fjoukeucl','fjouksph','fratsph'].includes(mode)){
      // Same tanh contrast and channel mapping as FamilyKernels.colorize,
      // with actual sample values used for the labeled stops.
      const vals=[-64,-32,-16,-8,0,8,16,32,64];
      const colors=vals.map(a=>{const v=.5+.5*Math.tanh(a/16);return rgb(Math.round(255*Math.min(1,v*2)),Math.round(220*Math.max(0,1-Math.abs(v-.55)*2)),Math.round(255*Math.max(0,1-v*2)));});
      d.ramps.push({colors,ends:['−∞','+∞'],caption:'Signed log derivative · fixed tanh contrast'});
      if(mode==='fjoukeucl')entry('#ff00ff','Pole output');entry('#000000','Invalid');return d;
    }
    if(mode==='fpole'){ramp(Array.from(q).reverse(),range,'log₁₀ minimum pole distance');entry('#ff46aa','Pole hit');return d;}
    if(mode==='frate'){
      const native=['julia','mandelbrot','multibrot'].includes(config?.fractal), parameter=config?.fractal==='mandelbrot'||config?.fractal==='multibrot';
      d.ramps.push({colors:['#2355c8','#1e1e23','#f57d2d'],ends:['−0.693','+0.693'],caption:'Fixed log rate · half / unchanged (0) / double per step; clipped'});
      entry('#000000','Unavailable · no valid iterate');
      d.note=(native?(parameter?'Spatial derivative averaged along the postcritical orbit, starting at the critical value.':'Spatial derivative along the initial-point orbit.'):(scope.FamilyKernels?.SPACES[config?.fractal]?.kind==='parameter'?'Parameter derivative response rate, not a spatial Lyapunov exponent.':'Spatial response along the native orbit.'))+' Native stopping step; not a proof of hyperbolicity.';
      return d;
    }
    if(mode==='mandelMultiplier'){
      ramp(Array.from(q).slice(100),[0,1],'Detected attracting cycle · |μ|');entry('#666666','Unresolved');entry('#000000','Escaped');return d;
    }
    if(mode==='mandelPeriod'){
      ramp(cyc,['',''],'Hue identifies detected period (not a continuous scale)');entry('#666666','Unresolved');entry('#000000','Escaped');return d;
    }
    if(mode==='fregions'){ramp(q,[-20,3],'log₁₀ response radius · decade bands');return d;}
    if(mode==='fcalibrated'){ramp(q,[0,40],'ln(1 + |D|)');return d;}
    if(mode==='escape'&&!layer?.geometry){ramp(cyc,['Earlier','Later'],'Repeating smooth escape bands');entry('#000000','No escape detected');return d;}
    if(['phase','normphase','stablephase','jointphase'].includes(mode)&&!layer?.fam){
      ramp(override?cyc:palettes.hue.cyc,['−π','π'],'Derivative angle');entry('#000000','Undefined');return d;
    }
    if(mode==='coherence'){ramp(override?q:palettes.gray.seq,[0,1],'Mean resultant length');entry('#000000','Undefined / zero');return d;}
    if(mode==='ridges'){entry('#ffffff','Ridge');entry('#000000','Not a ridge');return d;}
    if(mode==='ridgephase'&&ridgeColors){ramp(ridgeColors.phase,['0','2π'],'Derivative phase');entry('#b0b0b0','Phase undefined');entry('#000000','Not a ridge');return d;}
    if(mode==='ridgemagnitude'&&ridgeColors){ramp(ridgeColors.magnitude,range,'Ridge sensitivity');entry('#000000','Not a ridge');return d;}
    if(mode==='coordStretch'){ramp(Array.from(q).slice(Math.round(.12*(q.length-1))),range,'Relative stretching');return d;}
    if(mode==='coordRotation'){ramp(cyc,['0','2π'],'Coordinate angle');entry('#000000','Undefined');return d;}
    if(mode==='coordBalance'&&balancePalette){ramp(balancePalette,[-1,1],'Signed projection');entry('#000000','Undefined');return d;}
    if(['fradius','fsph','forbit1','forbit2','forbit3','fmajor','faniso','freal','fimag','fminor'].includes(mode)||mode==='waves'&&layer?.fam){
      ramp(q,range,['waves','fsph','forbit1','forbit2','forbit3'].includes(mode)?'Logarithmic display':'Displayed range');return d;
    }
    if(['potential','sens','waves','flat','scalar','distance','gradt','gradmu','jointmag','maskdiff','sgrad','shess'].includes(mode)&&!layer?.fam&&!layer?.expparam&&!layer?.geometry&&(!layer?.logPolar||!['sgrad','shess'].includes(mode))){
      ramp(q,range,hasRange?'Displayed range (clipped)':'Low to high');return d;
    }
    // Bespoke multivariate or categorical legacy modes already describe their
    // encoding in the layer registry. No guessed swatches or numeric labels.
    return d;
  }
  function update(root,descriptor){
    if(!root)return;
    const signature=JSON.stringify(descriptor);
    if(root._legendSignature===signature)return;
    root._legendSignature=signature;
    root.querySelector('[data-legend-title]').textContent=descriptor.title;
    const body=root.querySelector('[data-legend-body]'),doc=root.ownerDocument;
    body.replaceChildren();
    if(descriptor.instrument){const instrument=doc.createElement('small');instrument.textContent=descriptor.instrument;body.append(instrument);}
    if(descriptor.policy){const policy=doc.createElement('small');policy.textContent=descriptor.policy;body.append(policy);}
    for(const r of descriptor.ramps){
      const box=doc.createElement('div'),caption=doc.createElement('small'),bar=doc.createElement('div'),ends=doc.createElement('div');
      caption.textContent=r.caption;bar.className='legend-ramp';bar.style.background='linear-gradient(to right,'+r.colors.join(',')+')';
      ends.className='legend-ends';for(const t of r.ends){const x=doc.createElement('span');x.textContent=t;ends.append(x);}box.append(caption,bar,ends);body.append(box);
    }
    for(const [color,label] of descriptor.entries){const row=doc.createElement('div'),swatch=doc.createElement('i');row.className='legend-entry';swatch.style.background=color;row.append(swatch,doc.createTextNode(label));body.append(row);}
    for(const {color,label,shape} of descriptor.landmarks||[]){const row=doc.createElement('div'),swatch=doc.createElement('i');row.className='legend-entry';swatch.style.cssText='border:2px solid '+color+';background:'+(shape==='filled'?color:'transparent')+';border-radius:'+(['filled','circle'].includes(shape)?'50%':'0')+(shape==='diamond'?';transform:rotate(45deg)':'');row.append(swatch,doc.createTextNode(label));body.append(row);}
    if(descriptor.overlays?.length){const overlays=doc.createElement('small');overlays.textContent='Overlays: '+descriptor.overlays.join(' · ');body.append(overlays);}
    if(descriptor.note){const note=doc.createElement('small');note.className='legend-note';note.textContent=descriptor.note;body.append(note);}
  }
  scope.LayerLegend={describe,update,css};
})(typeof self!=='undefined'?self:globalThis);
if(typeof module!=='undefined')module.exports=globalThis.LayerLegend;

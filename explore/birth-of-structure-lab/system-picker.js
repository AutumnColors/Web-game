'use strict';
/* Optional catalog and property filters, plus a parameter schema. New families
   register their own descriptor; the picker never interprets the mathematics. */
(()=>{
 const descriptors={
   polynomial:{catalog:'polynomial',match:s=>s.reps.original&&!s.reps.original.unavailable,filters:[['degree','Degree'],['period','Cycle length']],fields:[
     {key:'juliaPower',label:'Degree',options:()=>JULIA_EXPONENTS.map(v=>[v,juliaPowerLabel(v)]),parse:Number},
     {key:'seed',label:'Parameter c',format:v=>cText(v.re,v.im,15).replace(/−/g,'-'),parse:parseC}]},
   exponential:{catalog:'exponential',filters:[],fields:[
     {key:'expFamily',label:'Map',options:()=>Object.entries(ExponentialMath.FAMILIES).map(([v,f])=>[v,f.name]),parse:String},
     {key:'expLambda',label:'Parameter λ',format:v=>cText(v.re,v.im,15).replace(/−/g,'-'),parse:parseC},
     {key:'expN',label:'Bridge degree',options:()=>[2,3,4,6,8,12,16,32,64,128,512,4096].map(v=>[v,v]),parse:Number,show:c=>c.expFamily==='bridge'}]},
   multibrot:{fields:[{key:'power',label:'Degree',options:()=>[3,4,5,6,7,8].map(v=>[v,v]),parse:Number}]}
 };
 // Kernel families (family-kernels.js) describe their own fields; nested values use get/set.
 if(window.FamilyUI) for(const f of Object.values(FamilyKernels.FAMILIES)) for(const kind of Object.keys(f.spaces)) descriptors['kernel:'+f.id+':'+kind]=FamilyUI.descriptor(f.id,kind);
 const getV=(def,state)=>def.get?def.get(state):state[def.key], setV=(def,state,v)=>def.set?def.set(state,v):state[def.key]=v;
 const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 const btn=(label,fn)=>{const x=el('button',label);x.type='button';x.className='opt';x.onclick=fn;return x;};
 let catalogPromise;
 const load=()=>catalogPromise||=Atlas.ready().then(a=>a.picker()).catch(e=>{catalogPromise=null;throw e;});
 // Personal Atlas objects of this family, first in the list.
 async function mine(catalog){
   await AtlasStore.open().catch(()=>{});
   const id=AtlasSpaces.fromLab(catalog)?.id||catalog;
   return AtlasStore.list().filter(o=>!o.invalid&&o.space===id&&o.kind!=='point').flatMap(o=>{
     const l=AtlasLinks.links(o).find(x=>x.id==='dyn'&&x.hash);
     if(!l)return [];
     const key=catalog==='polynomial'?'original':'dyn';
     return [{ref:o.id,objectId:o.id,name:'★ '+o.title,family:catalog,degree:o.degree,period:o.period,classification:'Saved by you',record:{params:AtlasLinks.params(o)},reps:{[key]:{label:l.label,hash:l.hash}},defaultRep:key}];
   });
 }
 function universalGallery(section,launch){
   const F=FamilyKernels;
   const mode=el('select');
   mode.setAttribute('aria-label','Dynamics');
   mode.add(new Option('Native · g(z)','native'));
   mode.add(new Option('Scaled · g(z/α)','scaled'));
   const grid=el('div');grid.className='universal-grid';
   section.append(mode,grid);
   for(const m of F.UFP_MODELS){
     const card=btn('',()=>launch(m.family,null,F.hashFor(m.family,{mode:mode.value})));
     card.dataset.fixed=m.family;
     const img=el('img');img.src='family-thumbs/'+m.family+'.png';img.alt='';
     card.append(img,el('b',m.repetition===2?'Degree '+m.criticalDegree:'Tripling · GSK'),
       el('small',m.evaluation==='continuation'?'Analytic continuation':m.repetition===3?'Degree 2 · complex':'Extended polynomial'));
     grid.append(card);
   }
   const short=el('details');
   short.append(el('summary','Short polynomials · native'));
   for(const m of F.UNIVERSAL_MODELS){
     short.append(btn(m.name+' →',()=>launch('universality',null,F.hashFor('universality',{model:m.id},{iterations:m.n}))));
   }
   section.append(short,el('small','Previews show native dynamics. Use Navigation to compare models at the same zoom.'));
 }
 function show(id,root,launch){
   const space=SPACE_REGISTRY[id], descriptor=descriptors[space?.picker];if(!descriptor){launch(id);return;}
   const section=el('section');section.id='systemPicker';section.className='family-row';
   const title=el('b','Choose '+(space.kernel?space.catalogTitle:space.title));section.append(title);
   const back=btn('← Back',()=>{section.remove();root.hidden=false;});section.append(back);
   if(id==='universality'){
     title.textContent='Universality · Period doubling & tripling';
     universalGallery(section,launch);
     root.before(section);root.hidden=true;
     section.scrollIntoView({block:'start'});
     return;
   }
   section.append(btn('Open default →',()=>launch(id)));
   if(id==='julia')window.QuadraticPair.mount(section,launch);   // collapsed: optional, not the main way to choose a Julia set
   root.before(section);root.hidden=true;
   const body=el('div');body.className='picker-body';section.append(body);
   if(FamilyKernels.isUfp(space.family)){   // universal fixed point: the dynamical mode is the only choice (no catalog, no parameters)
     const m=FamilyKernels.ufpModel(space.family);for(const [mode,label] of m.modes)body.append(btn(label+' →',()=>launch(id,null,FamilyKernels.hashFor(id,{mode}))));
     const note=el('small',(m.label?m.label+' · ':'')+m.normalization+' · '+m.precision);body.append(note);return;}
   const custom=el('details');custom.append(el('summary','Custom parameters'));
   if(descriptor.create){const a=el('a','Create a polynomial in the Atlas →');a.className='opt';a.id='createInAtlas';a.href=descriptor.create;section.append(a);}   // coefficients are defined only there
   else section.append(custom);
   const form=el('form'), state=clone(DEFAULTS);form.className='picker-body';custom.append(form);
   const fields=[];
   function syncFields(){for(const f of fields)f.row.hidden=!!f.def.show&&!f.def.show(state);}
   for(const def of descriptor.fields){
     const row=el('label',def.label),input=el(def.options?'select':'input');input.setAttribute('aria-label',def.label);
     if(def.options){for(const [v,t] of def.options()){const o=el('option',t);o.value=String(v);input.append(o);}input.value=String(getV(def,state));}
     else{input.type='text';input.value=def.format(getV(def,state));}
     input.onchange=()=>{const v=def.parse(input.value);if(v!==null)setV(def,state,v);syncFields();};
     row.append(input);form.append(row);fields.push({def,row,input});
   }
   syncFields();const submit=el('button','Open custom →');submit.className='opt';submit.type='submit';form.append(submit);
   const error=el('small');error.setAttribute('role','status');form.append(error);
   form.onsubmit=e=>{e.preventDefault();for(const {def,input,row} of fields){if(row.hidden)continue;const v=def.parse(input.value);if(v===null||v===undefined||typeof v==='number'&&!Number.isFinite(v)){error.textContent='Invalid '+def.label;return;}setV(def,state,v);}const bad=descriptor.validate?.(state);if(bad){error.textContent=bad;return;}launch(id,state);};
   if(descriptor.planePresets){   // a parameter plane: family settings used by album entries (derived, never listed by hand)
     body.textContent='Loading the Atlas…';
     Promise.all([load(),mine(space.family)]).then(([all,personal])=>{if(!section.isConnected)return;const presets=descriptor.planePresets([...personal,...all]);body.replaceChildren();if(!presets.length){custom.open=true;return;}
       body.append(el('b','Mathematical presets · Atlas'));const sel=el('select');sel.setAttribute('aria-label','Family preset');presets.forEach((p,i)=>{const o=el('option',p.label);o.value=String(i);sel.append(o);});body.append(sel);
       body.append(btn('Open preset →',()=>{const st=clone(DEFAULTS);presets[+sel.value].apply(st);launch(id,st);}));
     }).catch(()=>{body.textContent='The Atlas could not be loaded. You can still open a default or custom system.';custom.open=true;});
     return;
   }
   if(!descriptor.catalog){custom.open=true;return;}
   body.textContent='Loading the Atlas…';
   Promise.all([load(),mine(descriptor.catalog)]).then(([all,personal])=>{
     if(!section.isConnected)return;
     const list=[...personal,...all.filter(s=>s.family===descriptor.catalog&&(!descriptor.match||descriptor.match(s)))];
     body.replaceChildren();if(!list.length){custom.open=true;return;}
     body.append(el('b','Named sets · Atlas'));
     const query=el('input');query.type='search';query.placeholder='Search named sets';query.setAttribute('aria-label','Search named sets');body.append(query);
     const filters=(descriptor.filters||[]).filter(([key])=>list.some(s=>s[key]!=null)).map(([key,label])=>{
       const select=el('select');select.setAttribute('aria-label',label+' filter');const any=el('option','All '+label.toLowerCase()+'s');any.value='';select.append(any);
       for(const value of [...new Set(list.map(s=>s[key]).filter(v=>v!=null))].sort((a,b)=>a-b)){const o=el('option',value);o.value=value;select.append(o);}
       body.append(select);return {key,select};
     });
     const choices=el('select');choices.setAttribute('aria-label','Named Julia set');choices.size=1;body.append(choices);
     const info=el('small'),img=el('img');img.className='picker-preview';img.hidden=true;img.alt='';body.append(img,info);
     const rep=el('select');rep.setAttribute('aria-label','System representation');body.append(rep);
     const open=btn('Open selected →',()=>{const sys=list.find(s=>s.ref===choices.value),r=sys?.reps[rep.value];if(r?.hash)launch(id,null,r.hash);});body.append(open);
     function details(){const sys=list.find(s=>s.ref===choices.value);rep.replaceChildren();img.hidden=!sys?.image;if(sys?.image)img.src='../julia-album/'+sys.image;info.textContent=sys?.classification||'No matching systems';open.disabled=!sys;
       if(sys)for(const [key,r] of Object.entries(sys.reps)){if(!r.hash||r.unavailable)continue;const o=el('option',r.label);o.value=key;rep.append(o);}if(sys)rep.value=sys.defaultRep;rep.hidden=rep.options.length<=1;}
     function refresh(){const keep=choices.value,q=query.value.trim().toLowerCase();choices.replaceChildren();for(const s of list){if(q&&!s.name.toLowerCase().includes(q))continue;if(filters.some(({key,select})=>select.value&&String(s[key])!==select.value))continue;const o=el('option',s.name);o.value=s.ref;choices.append(o);}if([...choices.options].some(o=>o.value===keep))choices.value=keep;details();}
     query.oninput=refresh;filters.forEach(({select})=>select.onchange=refresh);choices.onchange=details;refresh();
     const album=el('a','Browse the Mathematical Atlas →');album.href=descriptor.albumLink||'../mathematical-atlas/#space='+AtlasSpaces.fromLab(space.family)?.id;body.append(album);
   }).catch(()=>{body.textContent='The Atlas could not be loaded. You can still open a default or custom system.';custom.open=true;});
 }
 window.SystemPicker={show,descriptors};
})();

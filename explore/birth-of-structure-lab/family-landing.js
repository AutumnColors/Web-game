'use strict';
/* Landing is a launcher, not a second viewer. Existing configuration remains
   available only on request from the viewer or when preparing an expedition. */
(()=>{
 const root=$('familyLanding'), advanced=$('advancedSetup'), bar=$('useCfg').parentElement;
 const style=document.createElement('style');
 style.textContent=`
 #cfg .landing-section {border-bottom:1px solid #ffffff20;padding:12px 0}
 #cfg .landing-section summary {cursor:pointer;font-size:16px;font-weight:600}
 #familyLanding {display:grid;gap:12px;margin:20px 0}
 #familyLanding[hidden],#systemPicker [hidden]{display:none!important}
 #systemPicker,.picker-body {display:grid;gap:10px;margin:12px 0}
 #systemPicker .opt {width:100%;min-height:48px}
 #systemPicker .universal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #systemPicker .universal-grid button{display:grid;text-align:left;gap:4px;padding:8px}
 #systemPicker .universal-grid img{display:block;width:100%;height:92px;object-fit:contain;background:#080912;border-radius:6px}
 #systemPicker .universal-grid small{font-size:12px;opacity:.8}
 #systemPicker label {display:grid;gap:6px;margin:6px 0}
 #systemPicker input,#systemPicker select {width:100%;min-width:0;padding:10px;color:inherit;background:#181818;border:1px solid #555;border-radius:8px;font:inherit}
 #systemPicker .picker-preview {width:100%;max-height:140px;object-fit:contain;background:#000;border-radius:8px}
 #familyLanding canvas, #familyLanding .modular-thumb {width:100%;aspect-ratio:4/3;display:block;object-fit:contain;background:#000;border-radius:6px;margin-bottom:6px}
 #familyLanding h2 {margin:8px 0 0}
 #familyLanding .family-row {border:1px solid #ffffff25;border-radius:12px;padding:12px;display:grid;gap:10px}
 #familyLanding .family-heading {display:flex;justify-content:space-between;align-items:center;gap:8px}
 #familyLanding .family-heading small {opacity:.7}
 #familyLanding .family-pair {display:grid;grid-template-columns:1fr 1fr;gap:8px}
 #familyLanding .opt {min-height:48px;text-align:left;width:100%}
 #familyLanding .family-pair > div {display:grid;align-content:start;gap:6px;min-width:0}
 #landingExplore {font-size:20px;font-weight:650;padding:18px}
 #familyLanding a, #advancedSetup a {display:block;color:inherit;text-decoration:none}
 #advancedSetup > summary{cursor:pointer;font-weight:650;padding:14px 0;border-top:1px solid #ffffff25}
 #advancedSetup[hidden],#cfg .bar[hidden] {display:none!important}
 `;
 document.head.append(style);
 function setup(open){advanced.open=false;advanced.hidden=!open;bar.hidden=!open;}   // Advanced setup only while preparing an expedition or reconfiguring from the viewer
 advanced.addEventListener("toggle",()=>{if(advanced.open)bar.hidden=false;});
 function launch(id,state,hash){
   const saved=hash?readHash(hash):null;
   const next=saved?.c||clone(state||DEFAULTS), space=SPACE_REGISTRY[id];
   if(!saved){next.fractal=id;next.mode=space?.defaultLayer||(isGeometry(id)?'construction':'escape');}
   window.chooseGeometryExplore?.();
   draft=next;
   window.FractalCycle?.resetSetup?.();
   syncCfg();$('systemPicker')?.remove();root.hidden=false;$('useCfg').click();
   if(saved?.cam&&!$('cfg').classList.contains('on')){applyConfig(next,saved.cam);if(saved.selected)setMandelbrotPin(saved.selected);}
 }
 function button(label,fn){const b=document.createElement('button');b.type='button';b.className='opt';b.textContent=label;b.onclick=fn;return b;}
 function card(label,id){
   const b=button(label,()=>SPACE_REGISTRY[id]?.picker?SystemPicker.show(id,root,launch):launch(id));b.dataset.space=id;
   const canvas=document.createElement('canvas');canvas.width=160;canvas.height=120;canvas.setAttribute('aria-hidden','true');b.prepend(canvas);
   if(SPACE_REGISTRY[id]?.thumbnail)window.FamilyUI?.thumbnail(id,canvas,true);   // precomputed picture, loaded when the card is visible
   else{const source=FR.find(f=>f.v===id)?.cv;if(source?.dataset.ready){canvas.getContext('2d').drawImage(source,0,0);canvas.dataset.ready='true';}}
   return b;
 }
 window.FamilyLanding={preview(id,img){if(SPACE_REGISTRY[id]?.thumbnail)return;const c=root.querySelector('[data-space="'+id+'"] canvas');if(c){c.getContext('2d').drawImage(img,0,0);c.dataset.ready='true';}}};
 // Categories after the ordinary families: each heading appears once, before its first family.
 const CATEGORY_HEADINGS={experiment:['experiments-heading','Experiments']};
 function heading(label){const h=document.createElement('h2');h.textContent=label;return h;}
 const explore=button('Explore →',()=>launch(DEFAULTS.fractal));explore.id='landingExplore';root.append(explore);
 const physics=document.createElement('a');physics.id='physics-dynamics-entry';physics.className='opt';physics.href='physics-dynamics.html';physics.textContent='Physics Dynamics →';root.append(physics,heading('Families'));
 // Keep display order independent of the orbit kernel registry.
 const featured=['polynomial','universality'];
 const ordered=[...featured.map(id=>DYNAMICAL_FAMILIES.find(f=>f.id===id)),
   ...DYNAMICAL_FAMILIES.filter(f=>!featured.includes(f.id)&&!FamilyKernels.isUfp(f.id))];
 function modularRow(){
   const row=document.createElement('section');
   row.className='family-row';row.dataset.family='modular';
   row.innerHTML='<div class="family-heading"><b>Modular Worlds</b><small>Λ = ℤ + τℤ</small></div>';
   const pair=document.createElement('div');pair.className='family-pair';
   for(const [id,kind,title,thumb] of [['modular','Parameter space','Modular Worlds','map'],['lattice','Lattice space','Lattice','lattice']]){
     const column=document.createElement('div'),label=document.createElement('small');
     label.textContent=kind;
     const card=button(title,()=>window.openModularWorlds(id));
     card.id=id+'-entry';card.dataset.space=id;
     const img=document.createElement('img');
     img.className='modular-thumb';img.alt='';img.src='modular-'+thumb+'.webp';
     card.prepend(img);column.append(label,card);pair.append(column);
   }
   row.append(pair);return row;
 }
 for(const family of ordered){
   const category=CATEGORY_HEADINGS[family.category];
   if(category&&!root.querySelector('#'+category[0])){const h=heading(category[1]);h.id=category[0];root.append(h);}
   const row=document.createElement('section');row.className='family-row';row.dataset.family=family.id;
   const title=document.createElement('div');title.className='family-heading';
   const name=document.createElement('b');name.textContent=family.title;const rule=document.createElement('small');rule.textContent=family.id==='universality'?'Doubling · Tripling':family.rule;title.append(name,rule);
   const pair=document.createElement('div');pair.className='family-pair';
   for(const kind of ['parameter','dynamical'].filter(k=>family.spaces.some(s=>s.space===k))){
     const column=document.createElement('div');
     const label=document.createElement('small');label.textContent=kind==='parameter'?'Parameter space':'Dynamical space';column.append(label);
     for(const space of family.spaces.filter(s=>s.space===kind)){
       column.append(card(space.title,space.id));
     }
     pair.append(column);
   }
   row.append(title,pair);if(family.id==='polynomial')window.QuadraticPair.mount(row,launch);root.append(row);
   if(family.id==='universality')root.append(modularRow());
 }
 const album=document.createElement('a');album.className='opt';album.href='../julia-album/';album.textContent='Julia Album →';
 const universal=document.createElement('a');universal.className='opt';universal.href='../julia-album/?view=universality';universal.textContent='Universal polynomials →';
 const links=document.createElement('div');links.id='landing-album-links';links.className='family-pair';links.append(album,universal);root.append(heading('Julia Album'),links);
 root.append(heading('Other fractals'));
 const other=document.createElement('div');other.className='family-pair';
 for(const f of FRACTALS.filter(f=>!SPACE_REGISTRY[f.v])){other.append(card(f.t,f.v));}
 root.append(other);
 const process=document.createElement('details');
 process.id='landing-renormalization';
 process.className='landing-section';
 const summary=document.createElement('summary');
 summary.textContent='The Renormalization Process';
 process.append(summary);
 function processCard(id,label,detail,hash){
   const b=button('',()=>launch(id,null,hash));
   const title=document.createElement('b'),note=document.createElement('small');
   title.textContent=label;note.textContent=detail;
   b.style.cssText='display:grid;text-align:left;width:100%;margin-top:8px';
   b.append(title,note);process.append(b);
 }
 const FK=window.FamilyKernels;
 processCard('feigenbaumfp','g* · Universal function','Degree 2 · period doubling',
   FK.hashFor('feigenbaumfp',{mode:'native'}));
 processCard('universality','H · Unstable eigenfunction','Degree-12 H(1) = 1 · Blue → 0 · Orange → 1.24581 · Black escapes · Gray undecided',
   FK.hashFor('universality',{model:'unstable-h'},{layer:'hbasin',iterations:64,view:{cx:0,cy:0,w:4.6}}));
 root.before(process);
 // Keep preparation separate from ordinary launcher navigation.
 $('entryChoices').addEventListener('click',e=>{const b=e.target.closest('[data-expedition]');if(b){setup(true);if(b.dataset.expedition!=="birth")advanced.open=true;}});
 const originalOpen=openCfg;
 openCfg=function(){originalOpen();setup(true);};
 $('bSetup').onclick=openCfg;
 window.openFamilyLanding=()=>{originalOpen();$('systemPicker')?.remove();root.hidden=false;setup(false);for(const section of document.querySelectorAll('#cfg .landing-section'))section.open=false;};
 setup(false);
})();

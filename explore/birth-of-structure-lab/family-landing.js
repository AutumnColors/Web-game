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
 #familyLanding h2 {margin:8px 0 0}
 #familyLanding .family-row {border:1px solid #ffffff25;border-radius:12px;padding:12px;display:grid;gap:10px}
 #familyLanding .family-heading {display:flex;justify-content:space-between;align-items:center;gap:8px}
 #familyLanding .family-heading small {opacity:.7}
 #familyLanding .family-pair {display:grid;grid-template-columns:1fr 1fr;gap:8px}
 #familyLanding .opt {min-height:48px;text-align:left;width:100%}
 #familyLanding .family-pair > div {display:grid;align-content:start;gap:6px;min-width:0}
 #landingExplore {font-size:20px;font-weight:650;padding:18px}
 #familyLanding a {display:block;color:inherit;text-decoration:none}
 #advancedSetup[hidden],#cfg .bar[hidden] {display:none!important}
 `;
 document.head.append(style);
 function setup(open){advanced.hidden=!open;bar.hidden=!open;}
 function launch(id){
   const next=clone(DEFAULTS), space=SPACE_REGISTRY[id];
   next.fractal=id;next.mode=space?.defaultLayer||(isGeometry(id)?'construction':'escape');
   window.chooseGeometryExplore?.();
   draft=next;
   window.FractalCycle?.resetSetup?.();
   syncCfg();$('useCfg').click();
 }
 function button(label,fn){const b=document.createElement('button');b.type='button';b.className='opt';b.textContent=label;b.onclick=fn;return b;}
 function heading(label){const h=document.createElement('h2');h.textContent=label;return h;}
 const explore=button('Explore →',()=>launch(DEFAULTS.fractal));explore.id='landingExplore';root.append(explore,heading('Families'));
 for(const family of DYNAMICAL_FAMILIES){
   const row=document.createElement('section');row.className='family-row';row.dataset.family=family.id;
   const title=document.createElement('div');title.className='family-heading';
   const name=document.createElement('b');name.textContent=family.title;const rule=document.createElement('small');rule.textContent=family.rule;title.append(name,rule);
   const pair=document.createElement('div');pair.className='family-pair';
   for(const kind of ['parameter','dynamical']){
     const column=document.createElement('div');
     const label=document.createElement('small');label.textContent=kind==='parameter'?'Parameter space':'Dynamical space';column.append(label);
     for(const space of family.spaces.filter(s=>s.space===kind)){
       const b=button(space.title,()=>launch(space.id));b.dataset.space=space.id;column.append(b);
     }
     pair.append(column);
   }
   row.append(title,pair);root.append(row);
 }
 const album=document.createElement('a');album.className='opt';album.href='../julia-album/';album.textContent='Julia Album →';root.append(album);
 root.append(heading('Other fractals'));
 const other=document.createElement('div');other.className='family-pair';
 for(const f of FRACTALS.filter(f=>!SPACE_REGISTRY[f.v])){const b=button(f.t,()=>launch(f.v));b.dataset.space=f.v;other.append(b);}
 root.append(other);
 // Keep preparation separate from ordinary launcher navigation.
 $('entryChoices').addEventListener('click',e=>{const b=e.target.closest('[data-expedition]');if(b)setup(true);});
 const originalOpen=openCfg;
 openCfg=function(){originalOpen();setup(true);};
 $('bSetup').onclick=openCfg;
 window.openFamilyLanding=()=>{originalOpen();setup(false);for(const section of document.querySelectorAll('#cfg .landing-section'))section.open=false;};
 setup(false);
})();

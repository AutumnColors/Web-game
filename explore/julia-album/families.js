/* Family selector: Polynomial keeps the existing collections; Exponential and Bridge list the computed catalog. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const tabs={poly:$('famPoly'),exp:$('famExp'),bridge:$('famBridge')};
let shown={};
let family=function(f){
  for(const [k,b] of Object.entries(tabs)) b.setAttribute('aria-pressed',String(k===f));
  $('polyTabs').hidden=f!=='poly';
  if(f!=='poly') $('specCollection').hidden=true;
  if(f==='poly'){ $('expCollection').hidden=true; $('bridgeCollection').hidden=true; const comb=$('combTab').getAttribute('aria-pressed')==='true'; $('accCollection').hidden=comb; $('combCollection').hidden=!comb; }
  else{ $('accCollection').hidden=true; $('combCollection').hidden=true; $('expCollection').hidden=f!=='exp'; $('bridgeCollection').hidden=f!=='bridge';
    if(!shown[f]){ shown[f]=true; AlbumSelect.renderFamily($(f==='exp'?'expGrid':'bridgeGrid'),f==='exp'?'exponential':'bridge'); } }
  const url=new URL(location.href); if(f==='poly') url.searchParams.delete('family'); else url.searchParams.set('family',f); history.replaceState(null,'',url);
};
const specTab=$('specTab'); let specShown=false;
specTab.onclick=()=>{ $('accCollection').hidden=true; $('combCollection').hidden=true; $('specCollection').hidden=false; for(const id of ['accTab','combTab']) $(id).setAttribute('aria-pressed','false'); specTab.setAttribute('aria-pressed','true'); if(!specShown){ specShown=true; AlbumSelect.renderFamily($('specGrid'),'special'); } };
for(const id of ['accTab','combTab']) $(id).addEventListener('click',()=>{ $('specCollection').hidden=true; specTab.setAttribute('aria-pressed','false'); });
// Kernel families: one tab and one collection each, generated from the registry (entries come from family-presets.json).
const nav=tabs.poly.parentElement, kernel={};
for(const F of Object.values(window.FamilyKernels?.FAMILIES||{})){
  if(F.id==='universality'||F.id==='zeta'||F.category==='universal-fixed-point')continue; // dedicated atlas tab or parameter-free explorers without album presets
  const b=document.createElement('button'); b.id='fam-'+F.id; b.setAttribute('aria-pressed','false'); b.textContent=F.title; nav.append(b); tabs[F.id]=b;
  const sec=document.createElement('section'); sec.id='col-'+F.id; sec.hidden=true; const p=document.createElement('p'); p.textContent=F.rule+' — distinguished orbits: '+F.distinguished+'. Status labels say what is proven, certified or only numerical.'; const grid=document.createElement('div'); grid.id='grid-'+F.id; sec.append(p,grid);
  $('bridgeCollection').after(sec); kernel[F.id]={sec,grid}; b.onclick=()=>family(F.id);
}
const baseFamily=family;
family=function(f){
  if(!kernel[f]){ for(const k of Object.values(kernel)) k.sec.hidden=true; return baseFamily(f); }
  for(const [k,b] of Object.entries(tabs)) b.setAttribute('aria-pressed',String(k===f));
  for(const id of ['polyTabs','specCollection','accCollection','combCollection','expCollection','bridgeCollection']) $(id).hidden=true;
  for(const [k,v] of Object.entries(kernel)) v.sec.hidden=k!==f;
  if(!shown[f]){ shown[f]=true; AlbumSelect.renderFamily(kernel[f].grid,f); }
  const url=new URL(location.href); url.searchParams.set('family',f); history.replaceState(null,'',url);
};
tabs.poly.onclick=()=>family('poly'); tabs.exp.onclick=()=>family('exp'); tabs.bridge.onclick=()=>family('bridge');
const f=new URLSearchParams(location.search).get('family'); if(f==='exp'||f==='bridge'||kernel[f]) family(f);
})();

/* Family selector: Polynomial keeps the existing collections; Exponential and Bridge list the computed catalog. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const tabs={poly:$('famPoly'),exp:$('famExp'),bridge:$('famBridge')};
let shown={};
function family(f){
  for(const [k,b] of Object.entries(tabs)) b.setAttribute('aria-pressed',String(k===f));
  $('polyTabs').hidden=f!=='poly';
  if(f==='poly'){ $('expCollection').hidden=true; $('bridgeCollection').hidden=true; const comb=$('combTab').getAttribute('aria-pressed')==='true'; $('accCollection').hidden=comb; $('combCollection').hidden=!comb; }
  else{ $('accCollection').hidden=true; $('combCollection').hidden=true; $('expCollection').hidden=f!=='exp'; $('bridgeCollection').hidden=f!=='bridge';
    if(!shown[f]){ shown[f]=true; AlbumSelect.renderFamily($(f==='exp'?'expGrid':'bridgeGrid'),f==='exp'?'exponential':'bridge'); } }
  const url=new URL(location.href); if(f==='poly') url.searchParams.delete('family'); else url.searchParams.set('family',f); history.replaceState(null,'',url);
}
tabs.poly.onclick=()=>family('poly'); tabs.exp.onclick=()=>family('exp'); tabs.bridge.onclick=()=>family('bridge');
const f=new URLSearchParams(location.search).get('family'); if(f==='exp'||f==='bridge') family(f);
})();

/* Independent paired-map diagnostics, rendered by the native return-map viewer. */
window.SiegelPanel=(()=>{
'use strict';
function mount(root){
 const k=pathClockFor(cfg),rows=SiegelPair.levels(k),box=document.createElement('section');
 box.id='renormalization-panel';root.append(box);
 box.innerHTML='<strong>Golden Siegel · paired returns</strong><small>Experimental global return maps, not certified Siegel renormalization. Both maps use the same complex critical-displacement scale; no return domains or universal α are assumed.</small><small data-pair-info role="status"></small><div class="renorm-row"><label>Active return<select aria-label="Active Siegel return"><option value="A">Map A</option><option value="B">Map B</option></select></label></div><div id="renorm-controls"><button id="renorm-undo">← Previous</button><button id="renorm-step">Next level →</button><button id="renorm-reset">Reset to f</button><button data-show>Show pair</button></div><small data-scale></small>';
 const q=s=>box.querySelector(s),select=q('select'),info=q('[data-pair-info]'),scale=q('[data-scale]');
 let n=Math.min(k.level,Math.max(0,rows.length-1)),member=k.member==='B'?'B':'A';
 const fmt=z=>RenormalizationMath.format(z,8);
 function render(){
  const r=rows[n];select.value=member;
  info.textContent=r?'Level '+n+' · A = f^'+r.a+' · B = f^'+r.b+' · base period '+k.p:'No reliable paired returns at this precision.';
  scale.textContent=r?'Shared scale Dₐ = '+fmt(r.scale)+'; Dᵦ/Dₐ = '+fmt(r.ratio)+' (|s| = '+Math.hypot(r.ratio.re,r.ratio.im).toPrecision(5)+', angle '+(Math.atan2(r.ratio.im,r.ratio.re)*180/Math.PI).toFixed(2)+'°).':'';
  q('#renorm-undo').disabled=!n;q('#renorm-step').disabled=n>=rows.length-1;q('[data-show]').disabled=!r;select.disabled=!r;
 }
 function show(raw=false){
  if(!box.isConnected||!pathClockFor(cfg)||pathClockFor(cfg).rule!=='golden'||!raw&&!rows[n])return;
  const next={...clone(cfg),pathClock:{...k,level:n,member:raw?'raw':member},returnMap:raw?null:SiegelPair.map(k,rows[n],member),renorm:null,polar:false,logPolar:false,bottcher:false,stopMode:'outward'};
  if(!allowedFor(next,next.mode))next.mode='escape';
  const cam=raw?{cx:0,cy:0,w:3.4,a:0}:cfg.returnMap?{...view}:{cx:0,cy:0,w:4,a:0};
  applyConfig(next,cam);render();
 }
 select.onchange=()=>{member=select.value;show();};
 q('[data-show]').onclick=()=>show();
 q('#renorm-step').onclick=()=>{if(n<rows.length-1){n++;show();}};
 q('#renorm-undo').onclick=()=>{if(n>0){n--;show();}};
 q('#renorm-reset').onclick=()=>{n=0;member='A';show(true);};
 render();
}
return {mount};
})();

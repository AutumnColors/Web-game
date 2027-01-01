'use strict';
/* Fractal Universe Lab, part 2: what is drawn over the numbers - the map itself, scale, compass, pin and cross-sections.
   The universe (engine, worker, numbers, colour) is in engine.js, loaded first; gestures and panels are in lab.js. */

/* ---------- drawing ---------- */
let needDraw=true;
// Observer state is deliberately independent of expedition checkpoints and parameter changes.
const alphaGridState={enabled:false,magnitude:2.5,reference:true,phase:0,opacity:.5,mode:'manual',baseReturn:1};
let alphaOrbitCache=null;
function alphaGridCurrent(){
 const ref=window.birthAlphaGridReference?.(),mag=ref?Math.hypot(...[].concat(ref.alpha)):null;
 let orbit=null;if(alphaGridState.mode!=='manual'&&cfg.fractal==='julia'){const key=JSON.stringify([cfg.juliaPower,cfg.seed,mag,alphaGridState.baseReturn]);if(alphaOrbitCache?.key!==key)alphaOrbitCache={key,result:ExpeditionActions.alphaOrbitAnchor(cfg,mag,alphaGridState.baseReturn)};orbit=alphaOrbitCache.result;}
 return {...alphaGridState,magnitude:alphaGridState.reference?mag:alphaGridState.magnitude,referenceMagnitude:mag,source:ref?.source??null,provisional:!!ref?.experimentalReference||ref?.branch==='reference'||ref?.branch==='experimental',orbit};
}
window.birthAlphaGridState=alphaGridCurrent;
window.birthSetAlphaGrid=patch=>{
 if('magnitude' in patch&&(!Number.isFinite(patch.magnitude)||patch.magnitude<=1))return false;
 if('phase' in patch&&(!Number.isFinite(patch.phase)||patch.phase<0||patch.phase>1))return false;
 if('opacity' in patch&&(!Number.isFinite(patch.opacity)||patch.opacity<0||patch.opacity>1))return false;
 if('mode' in patch&&!['manual','orbit','normalized'].includes(patch.mode))return false;
 if('baseReturn' in patch&&(!Number.isSafeInteger(patch.baseReturn)||patch.baseReturn<1||patch.baseReturn>64))return false;
 for(const k of ['enabled','magnitude','reference','phase','opacity','mode','baseReturn'])if(k in patch)alphaGridState[k]=patch[k];
 needDraw=true;return true;
};
function drawAlphaGrid(four){
 if(!alphaGridState.enabled||!zeroLog())return;
 const g=alphaGridCurrent();
 if(g.mode==='normalized'&&!g.orbit?.anchor)return;
 if(g.mode!=='orbit'&&!g.magnitude)return;
 const w=Wd/(four?2:1),h=Hd/(four?2:1),lines=g.mode==='orbit'?ExpeditionActions.alphaOrbitGridLines(cfg.logOuter,cfg.logSpan,g.orbit?.returns??[]):ExpeditionActions.alphaGridLines(cfg.logOuter,cfg.logSpan,g.magnitude,g.mode==='manual'?g.phase:0,6*DPR/h,g.mode==='normalized'?g.orbit.logAnchor:0);
 ctx.save();ctx.globalAlpha=g.opacity;ctx.strokeStyle='#ffd479';ctx.lineWidth=Math.max(1,DPR*.85);ctx.setLineDash([5*DPR,4*DPR]);
 for(let k=0;k<(four?4:1);k++){
  ctx.save();ctx.translate((k&1)*w,(k>>1)*h);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
  const circle=circularLog(),bounds=circle?circularLogBounds(w,h):null;
  for(const q of lines){
   ctx.beginPath();
   if(circle){ctx.arc(w/2,h/2,bounds.outer-(bounds.outer-bounds.inner)*q.t,0,TAU);}
   else{ctx.moveTo(0,q.t*h);ctx.lineTo(w,q.t*h);}
   ctx.stroke();
  }
  ctx.restore();
 }
 ctx.restore();
}

const frameFallback=document.createElement('canvas');
const frameFallbackCtx=frameFallback.getContext('2d');
let hasFallback=false, fbView=null, fbRing=false;
// The last composited map (without UI overlays) is kept with the camera it was drawn with, and drawn beneath the layers
// moved to the current camera, so areas no layer covers yet show the old picture in the right place instead of black.
const ringView=()=>!!(cfg.polar||cfg.bottcher);
function place(img,L,sw,sh,sx0,sy0,dw,dh){   // draw a layer (or the kept frame) where its camera puts it on the current screen
  if(L.ring){   // polar / Böttcher: the whole layer is the screen; a change of angle is a horizontal shift that wraps around
    const dx=((-wrap(view.a-L.a)/TAU*Wd)%Wd+Wd)%Wd;
    if(!!L.logPolar!==!!cfg.logPolar||!!L.bottcher!==!!cfg.bottcher)return;
    if(cfg.bottcher){const span=Math.log(cfg.bottcherGMax/cfg.bottcherGMin),h=Hd*Math.log(L.bottcherGMax/L.bottcherGMin)/span,y=Hd*Math.log(cfg.bottcherGMax/L.bottcherGMax)/span;for(const x of [dx-Wd,dx])ctx.drawImage(img,sx0,sy0,sw,sh,x,y,Wd,h);return;}
    const h=cfg.logPolar?Hd*L.logSpan/cfg.logSpan:Hd,y=cfg.logPolar?Hd*(cfg.logOuter-L.logOuter)/cfg.logSpan:0;
    if(cfg.logPolar){const span=cfg.logAngleSpan||TAU,oldSpan=L.logAngleSpan||TAU,w=Wd*oldSpan/span,period=Wd*TAU/span,left=Wd/2+Wd*wrap(L.a-view.a)/span-w/2;for(const x of [left-period,left,left+period])if(x<Wd&&x+w>0)ctx.drawImage(img,sx0,sy0,sw,sh,x,y,w,h);return;}
    for(const x of [dx-Wd,dx]) ctx.drawImage(img,sx0,sy0,sw,sh,x,y,Wd,h);
    return;
  }
  const [sx,sy]=toScreen(L.cx,L.cy), s=L.sx/(view.w/Wd);
  ctx.save(); ctx.translate(sx,sy); ctx.rotate(view.a-L.a); ctx.scale(s,s); ctx.drawImage(img,sx0,sy0,sw,sh,-dw/2,-dh/2,dw,dh); ctx.restore();
}
function blit(L,k){
  const img=L.imgs[k]; if(!img || L.ring!==ringView()) return;
  place(img,L,L.W,L.H,0,0,L.W,L.H);
}
function blitFallback(k,four){
  if(!hasFallback || !fbView || fbRing!==ringView() || frameFallback.width!==Wd || frameFallback.height!==Hd) return;
  const ox=four?(k&1)*Wd/2:0, oy=four?(k>>1)*Hd/2:0, sw=four?Wd/2:Wd, sh=four?Hd/2:Hd;
  place(frameFallback,{...fbView,ring:fbRing,sx:fbView.w/Wd},sw,sh,ox,oy,Wd,Hd);
}
// Reproject the composed rectangular field, not the dynamics. The fallback
// remains rectangular so successive renders cannot compound the distortion.
let circleMap=null,circleMapKey='',circleImage=null;
function projectCircularLog(four){
  const key=Wd+'x'+Hd+':'+four;
  if(circleMapKey!==key){
    circleMap=new Int32Array(Wd*Hd).fill(-1);
    const n=four?4:1;
    for(let k=0;k<n;k++){
      const x0=four?Math.floor((k&1)*Wd/2):0,y0=four?Math.floor((k>>1)*Hd/2):0;
      const w=four?Math.floor(((k&1)+1)*Wd/2)-x0:Wd,h=four?Math.floor(((k>>1)+1)*Hd/2)-y0:Hd;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const {u,t}=circularLogUV(x+.5,y+.5,w,h);
        if(t<0||t>1)continue;
        const sx=Math.min(w-1,Math.floor(u*w)),sy=Math.min(h-1,Math.floor(t*h));
        circleMap[(y+y0)*Wd+x+x0]=(sy+y0)*Wd+sx+x0;
      }
    }
    circleImage=ctx.createImageData(Wd,Hd);circleMapKey=key;
  }
  const input=new Uint32Array(frameFallbackCtx.getImageData(0,0,Wd,Hd).data.buffer);
  const output=new Uint32Array(circleImage.data.buffer);
  for(let i=0;i<output.length;i++){const j=circleMap[i];output[i]=j<0?0xff000000:input[j];}
  ctx.putImageData(circleImage,0,0);
}
function draw(overlays=!cfg.clean){
  if(window.GroupViewer?.active()){GroupViewer.draw(ctx);return;}
  needDraw=false;
  if(window.DegreeGrid?.draw(ctx,overlays))return;
  if(window.HenonPlanes?.draw(ctx,overlays))return;
  ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle='#000'; ctx.fillRect(0,0,Wd,Hd);
  ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  if(!base){ under=null; hasFallback=false; }   // a new universe: nothing of the old one may show through
  const four=cmp(), n=four?4:1;
  const spatial=!!window.birthPreviewQuality?.spatial && !!base && !ringView();
  // The whole-universe backdrop only while it is still reasonably sharp: magnified far, its square edges showed as strips.
  const timeActive=!!window.labTime?.state();
  const backdrop=!timeActive && home && !ringView() && home.sx/(view.w/Wd)<40;
  for(let k=0;k<n;k++){
    ctx.save();
    if(four){ const ox=(k&1)*Wd/2, oy=(k>>1)*Hd/2; ctx.beginPath(); ctx.rect(ox,oy,Wd/2,Hd/2); ctx.clip(); ctx.translate(ox,oy); ctx.scale(.5,.5); }
    if(backdrop) blit(home,k);
    if(!timeActive&&cfg.mode!=='none')blitFallback(k,four);
    if(under && under!==base) blit(under,k);
    if(base){if(timeActive&&(!cur||base.job!==cur.id))ctx.globalAlpha=.45;blit(base,k);ctx.globalAlpha=1;}
    ctx.restore();
  }
  // Keep the composited map for the next frame, before annotations so the compass and labels never ghost.
  if(!spatial || frameFallback.width!==Wd || frameFallback.height!==Hd || !hasFallback){
  if(frameFallback.width!==Wd || frameFallback.height!==Hd){ frameFallback.width=Wd; frameFallback.height=Hd; }
  frameFallbackCtx.globalCompositeOperation='copy'; frameFallbackCtx.drawImage(cv,0,0); frameFallbackCtx.globalCompositeOperation='source-over';
  hasFallback=true; fbView={cx:view.cx,cy:view.cy,w:view.w,a:view.a,bottcher:!!cfg.bottcher,bottcherGMin:cfg.bottcherGMin,bottcherGMax:cfg.bottcherGMax,logPolar:!!cfg.logPolar,logAngleSpan:cfg.logAngleSpan||TAU,logOuter:cfg.logOuter,logSpan:cfg.logSpan}; fbRing=ringView();
  }
  if(circularLog())projectCircularLog(four);
  drawAlphaGrid(four);
  if(overlays&&!four)window.RenormalizationPanel?.draw();
  if(four){ ctx.fillStyle='rgba(255,255,255,.55)'; ctx.fillRect(Wd/2-DPR/2,0,DPR,Hd); ctx.fillRect(0,Hd/2-DPR/2,Wd,DPR); }
  if(!four && typeof vectorOverlay!=='undefined' && vectorOverlay.enabled) vectorOverlay.draw();
  if(overlays&&!four)window.ReturnContourOverlay?.draw();
  if(overlays&&!four)try{window.YoccozPuzzle?.draw();}catch(e){console.warn('Yoccoz puzzle:',e);}
  window.BasilicaTutorial?.draw(ctx);
  window.InfiniteTutorial?.draw(ctx);
  window.UniversalityTutorial?.draw(ctx);
  window.BasilicaLogisticTutorial?.draw(ctx);
  window.MandelbrotSpatial?.draw(ctx);
  window.RipplesGeometry?.draw(ctx);
  if(window.BasilicaLogisticTutorial?.graphActive()||window.InfiniteTutorial?.graphActive()||window.UniversalityTutorial?.graphActive())return;
  tagBoxes=[]; labelBox=null; if(window.JuliaLens)window.JuliaLens.buttonBox=null;
  // The paired scenario is part of the image, including clean recordings.
  if(window.CompositionClocks?.draw(ctx,cfg,Wd,Hd,DPR))return;
  if(window.Regeneration?.draw(ctx,cfg,Wd,Hd,DPR))return;
  if(window.DirectionalEvolution?.draw(ctx,cfg,Wd,Hd,DPR))return;
  window.RealSignature?.draw(ctx);
  window.TwoSidedCascade?.draw(ctx,cfg,Wd,Hd,DPR);
  if(!overlays) return;
  ctx.save(); ctx.scale(DPR,DPR);
  if(cfg.bottcher){drawBottcherAxes();if(!window.birthHideScale)drawCoordinateScale('G '+sci(cfg.bottcherGMin,3)+' – '+sci(cfg.bottcherGMax,3));ctx.restore();return;}
  if(cfg.logPolar&&cfg.fractal==='julia'){if(circularLog()){if(!four)drawCircularLogAxes();}else drawLogAxes();window.LabMeasure?.draw();if(!window.birthHideScale)drawCoordinateScale('r '+sci(Math.exp(cfg.logOuter-cfg.logSpan),3)+' – '+sci(Math.exp(cfg.logOuter),3));ctx.restore();return;}
  window.ParameterRays?.draw(ctx,cfg,spots); window.FermatLandings?.draw(ctx,cfg,spots); JuliaAlbumMarkers.draw(ctx,cfg,spots); window.BandEntryOverlay?.draw(ctx,cfg,spots); window.ChaoticBandOverlay?.draw(ctx,cfg,spots); window.PeriodicCyclesOverlay?.draw(ctx,cfg,spots); window.FeigenbaumDirections?.draw(ctx,cfg,spots); window.GoldenBridge?.draw(ctx,cfg,spots); window.FamilyUI?.draw(ctx,spots); window.PinOrbit?.draw(ctx,spots); drawSections(); drawPin(); window.PathViewer?.draw(ctx,spots); window.AttachmentViewer?.draw(ctx,spots); window.LabMeasure?.draw(); window.AddingClockOverlay?.draw(ctx,cfg,spots); if(four) drawTags(); if(!window.birthHideCompass) drawCompass(); if(!window.birthHideScale) drawScale();
  ctx.restore();
}
// where a point of the plane appears, in CSS pixels: once, or once per panel in the comparison
function spots(wx,wy){
  const [sx,sy]=toScreen(wx,wy), x=sx/DPR, y=sy/DPR, cw=Wd/DPR, ch=Hd/DPR;
  if(!cmp()) return [{x,y,x0:0,y0:0,w:cw,h:ch}];
  return [0,1,2,3].map(k=>({x:(k&1)*cw/2+x/2, y:(k>>1)*ch/2+y/2, x0:(k&1)*cw/2, y0:(k>>1)*ch/2, w:cw/2, h:ch/2}));
}
const inBox=p=>p.x>=p.x0-10&&p.y>=p.y0-10&&p.x<=p.x0+p.w+10&&p.y<=p.y0+p.h+10;
function clipTo(p){ ctx.beginPath(); ctx.rect(p.x0,p.y0,p.w,p.h); ctx.clip(); }

/* ---------- number formatting ---------- */
const minus=s=>s.replace(/^-/,'−');
function digitsFor(pix){ return Math.max(2,Math.min(17,Math.ceil(-Math.log10(pix))+1)); }
function fixed(x,d){ return minus((x<0||Object.is(x,-0)?'-':'')+Math.abs(x).toFixed(d)); }
function sci(x,sig=2){
  if(x===0) return '0'; if(!isFinite(x)) return '–';
  const k=Math.floor(Math.log10(Math.abs(x))), m=x/Math.pow(10,k);
  if(k>=-3 && k<=4) return minus(String(+x.toPrecision(sig)));
  const ms=String(+m.toPrecision(sig));
  return minus((ms==='1'?'':ms+' × ')+'10'+sup(k));
}
const trim=(x,d)=>String(+Math.abs(x).toFixed(d));
const cText=(re,im,d)=>minus((re<0?'-':'')+trim(re,d))+' '+(im<0?'−':'+')+' '+trim(im,d)+'i';
const cFixed=(re,im,d)=>fixed(re,d)+' '+(im<0?'−':'+')+' '+Math.abs(im).toFixed(d)+' i';
const num=n=>n.toLocaleString('en-US');
const r3=r=>isFinite(r)?minus(r.toFixed(3)):'–';

/* ---------- scale bar and depth (bottom right) ---------- */
function niceLen(target){ const k=Math.floor(Math.log10(target)), b=Math.pow(10,k); for(const m of [5,2,1]) if(m*b<=target) return m*b; return b; }
function line(a,b,c,d,g=ctx){ g.beginPath(); g.moveTo(a,b); g.lineTo(c,d); g.stroke(); }
function textShadow(t,x,y,font,align,col='#fff'){
  ctx.font=font; ctx.textAlign=align; ctx.textBaseline='alphabetic';
  ctx.lineJoin='round'; ctx.lineWidth=3.5; ctx.strokeStyle='rgba(0,0,0,.65)'; ctx.strokeText(t,x,y); ctx.fillStyle=col; ctx.fillText(t,x,y);
}
function drawBottcherAxes(){const w=Wd/DPR,h=Hd/DPR,span=Math.log(cfg.bottcherGMax/cfg.bottcherGMin);ctx.save();ctx.lineWidth=.65;ctx.setLineDash([3,5]);for(let j=0;j<360;j+=90){const x=(wrap(j*Math.PI/180-view.a)/TAU+.5)*w;ctx.strokeStyle='rgba(255,255,255,.22)';line(x,0,x,h);textShadow(j+'°',Math.min(w-20,Math.max(20,x)),Math.max(64,SA.t+60),'11px system-ui','center');}ctx.setLineDash([]);for(let j=0;j<3;j++){const y=h*(.15+j*.35);textShadow('G = '+(cfg.bottcherGMax*Math.exp(-span*y/h)).toExponential(2),w-12,y,'11px system-ui','right');}ctx.restore();}
function drawCircularLogAxes(){
  const w=Wd/DPR,h=Hd/DPR,{inner,outer}=circularLogBounds(w,h);
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=.65;ctx.setLineDash([3,5]);
  for(const t of [.15,.5,.85]){
    const r=outer-(outer-inner)*t;ctx.beginPath();ctx.arc(w/2,h/2,r,0,TAU);ctx.stroke();
  }
  for(let j=0;j<360;j+=90){
    const u=(wrap(j*Math.PI/180-view.a)/TAU+.5+1)%1;
    const p=circularLogXY(u,0,w,h),q=circularLogXY(u,1,w,h);line(...p,...q);
    const label=circularLogXY(u,.08,w,h);
    textShadow(j+'°',label[0],label[1]+4,'11px system-ui','center');
  }
  ctx.setLineDash([]);for(const t of [.15,.5,.85]){
    const p=circularLogXY(.875,t,w,h);textShadow('r = '+Math.exp(cfg.logOuter-cfg.logSpan*t).toExponential(2),p[0],p[1],'11px system-ui','right');
  }ctx.restore();
}
function drawLogAxes(){const w=Wd/DPR,h=Hd/DPR;ctx.save();ctx.lineWidth=.65;ctx.setLineDash([3,5]);const span=cfg.logAngleSpan||TAU,step=[1,2,5,10,15,30,45,90].find(d=>d*Math.PI/180>=span/6)||90;for(let j=0;j<360;j+=step){const a=j*Math.PI/180,x=(wrap(a-view.a)/span+.5)*w;if(x<-.01||x>w+.01)continue;ctx.strokeStyle='rgba(255,255,255,.22)';line(x,0,x,h);textShadow(j+'°',Math.min(w-21,Math.max(19,x)),Math.max(64,SA.t+60),'11px system-ui','center');}ctx.setLineDash([]);for(let j=0;j<3;j++){const y=h*(.15+j*.35);textShadow('r = '+Math.exp(cfg.logOuter-cfg.logSpan*y/h).toExponential(2),w-12,y,'11px system-ui','right');}ctx.restore();}
function depthText(){ const D=depthOf(view.w); return 'depth '+minus((Math.abs(D)<0.05?0:D).toFixed(1))+(cfg.depth?' / '+cfg.depth:''); }
function drawCoordinateScale(t){textShadow(t,Wd/DPR-16-SA.r,Hd/DPR-18-SA.b,'12px system-ui','right');}
function drawScale(){
  if(cfg.polar){drawCoordinateScale('Radial span ' + sci(view.w/2,3));return;}
  const chart=window.PathViewer?.activeSatelliteChart(),width=chart?view.w/Math.hypot(chart.scale.re,chart.scale.im):view.w;
  const cssW=Wd/DPR, perPx=width/cssW*(cmp()?2:1), L=niceLen(perPx*(cmp()?90:130)), len=L/perPx;
  const right=cssW-16-SA.r, bottom=Hd/DPR-20-SA.b, left=right-len;
  ctx.lineCap='round';
  ctx.strokeStyle='rgba(0,0,0,.55)'; ctx.lineWidth=5; line(left,bottom,right,bottom); line(left,bottom-7,left,bottom+1); line(right,bottom-7,right,bottom+1);
  ctx.strokeStyle='#fff'; ctx.lineWidth=2; line(left,bottom,right,bottom); line(left,bottom-7,left,bottom+1); line(right,bottom-7,right,bottom+1);
  textShadow(sci(L,1), right, bottom-12, '600 13px system-ui,sans-serif','right');
  textShadow((chart?'Width w ':'Width ')+sci(width,3)+' · '+sci(perPx,2)+'/px', right, bottom+14, '11px system-ui,sans-serif','right','rgba(255,255,255,.9)');
  const d=digitsFor(perPx),center=chart?chart.toNormalized({re:view.cx,im:view.cy}):{re:view.cx,im:view.cy};textShadow((chart?'Center w ':'Center ')+cFixed(center.re,center.im,d),right,bottom-30,'11px ui-monospace,monospace','right');
}

/* ---------- compass (top right): the needle points to +i ---------- */
const COMPASS_R=25;
function compassPos(){ return [Wd/DPR-16-SA.r-COMPASS_R, 16+SA.t+COMPASS_R]; }
function drawCompass(){
  const chart=window.PathViewer?.activeSatelliteChart();
  const [x,y]=compassPos(), R=COMPASS_R, a=view.a-(chart?Math.atan2(chart.scale.im,chart.scale.re):0);
  ctx.save(); ctx.translate(x,y);
  ctx.beginPath(); ctx.arc(0,0,R,0,TAU); ctx.fillStyle='rgba(0,0,0,.45)'; ctx.fill(); ctx.lineWidth=1.5; ctx.strokeStyle='rgba(255,255,255,.6)'; ctx.stroke();
  ctx.rotate(a); ctx.strokeStyle='rgba(255,255,255,.45)'; ctx.lineWidth=1;
  for(let i=0;i<8;i++){ const t=i*TAU/8, r0=i%2?R-4:R-6; line(Math.sin(t)*r0,-Math.cos(t)*r0,Math.sin(t)*(R-1.5),-Math.cos(t)*(R-1.5)); }
  ctx.beginPath(); ctx.moveTo(0,-R+7); ctx.lineTo(5,0); ctx.lineTo(-5,0); ctx.closePath(); ctx.fillStyle='#ff4a3d'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0,R-7); ctx.lineTo(5,0); ctx.lineTo(-5,0); ctx.closePath(); ctx.fillStyle='#e8e8e8'; ctx.fill();
  ctx.beginPath(); ctx.arc(0,0,2,0,TAU); ctx.fillStyle='#000'; ctx.fill();
  ctx.save(); ctx.translate(0,-R-9); ctx.rotate(-a); textShadow('+i',0,4,'700 11px system-ui,sans-serif','center'); ctx.restore();
  ctx.restore();
  const deg=Math.round(-(chart?Math.atan2(Math.sin(a),Math.cos(a)):a)*180/Math.PI);
  if(deg!==0) textShadow((deg>0?'+':'−')+Math.abs(deg)+'°', x, y+R+17, '600 11px system-ui,sans-serif','center');
}

/* ---------- panel tags in the comparison: tap one to change what that panel measures ---------- */
let tagBoxes=[];
function drawTags(){
  const cw=Wd/DPR, ch=Hd/DPR;
  cfg.panels.forEach((m,k)=>{
    const t=modeOf(m).tag+'  ▾'; ctx.font='600 11.5px system-ui,sans-serif';
    const w=ctx.measureText(t).width+16, x=(k&1)*cw/2+8+(k&1?0:SA.l), y=(k>>1)*ch/2+8+(k>>1?0:SA.t);
    ctx.fillStyle='rgba(0,0,0,.62)'; roundRect(x,y,w,24,12); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.3)'; ctx.lineWidth=1; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.fillText(t,x+8,y+12.5);
    tagBoxes.push({x,y,w,h:24,k});
  });
}
function roundRect(x,y,w,h,r,g=ctx){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }

/* ---------- pin: tap a point, read its coordinates and what its orbit does ---------- */
let pin=null, labelBox=null;
const PIN_LIMIT=200000, PIN_PMAX=1024;
// escape, inside (an attracting cycle of period p, multiplier |λ| < 1) or undecided. Independent of the zoom and of the frame's limit.
// Numerically refine the candidate return, then verify its primitive period.
function refineProbeCycle(zr,zi,cr,ci,pw,p){
  function iterate(x,y,k){
    let a=1,b=0;
    for(let j=0;j<k;j++){
      let u=1,v=0;
      for(let h=1;h<pw;h++){const t=u*x-v*y;v=u*y+v*x;u=t;}
      const t=pw*(a*u-b*v);b=pw*(a*v+b*u);a=t;
      const q=u*x-v*y+cr;y=u*y+v*x+ci;x=q;
    }
    return {x,y,a,b};
  }
  for(let i=0;i<20;i++){
    const r=iterate(zr,zi,p),u=r.x-zr,v=r.y-zi;
    if(Math.hypot(u,v)<1e-13*(1+Math.hypot(zr,zi)))break;
    const a=r.a-1,b=r.b,d=a*a+b*b;
    if(!Number.isFinite(d)||d<1e-24)return null;
    zr-=(u*a+v*b)/d;zi-=(v*a-u*b)/d;
  }
  const tol=1e-12*(1+Math.hypot(zr,zi));
  for(let k=1;k<=p;k++){
    if(p%k)continue;
    const r=iterate(zr,zi,k),lam=Math.hypot(r.a,r.b);
    if(Math.hypot(r.x-zr,r.y-zi)>tol)continue;
    if(!(lam<1-1e-10))return null;
    const points=[];let x=zr,y=zi;
    for(let j=0;j<k;j++){points.push([x,y]);const q=iterate(x,y,1);x=q.x;y=q.y;}
    const first=points.reduce((best,q,j)=>q[0]<points[best][0]?j:best,0);points.push(...points.splice(0,first));
    return {period:k,lam,mu:{re:r.a,im:r.b},gamma:lam===0?Infinity:-Math.log(lam)/k,theta:lam===0?null:Math.atan2(r.b,r.a)*180/Math.PI,points};
  }
  return null;
}
// One bounded cache shared by markers and probes, including unresolved searches.
// Exact numeric degree and parameter are the key; never share cycles between worlds.
const probeCycleCache=new Map(), PROBE_CACHE_SIZE=16;
const polynomialProbeDegree=pw=>Number.isInteger(pw)&&pw>=2&&pw<=256;
function isJuliaAccumulation(pw,cr,ci){return pw===2&&ci===0&&Math.abs(cr-FeigenbaumDirections.center)<=2*Number.EPSILON;}
function cacheProbeCycle(key,cycle){
  probeCycleCache.delete(key);probeCycleCache.set(key,cycle);
  if(probeCycleCache.size>PROBE_CACHE_SIZE)probeCycleCache.delete(probeCycleCache.keys().next().value);
  return cycle;
}
function juliaAttractingCycle(pw,cr,ci){
  if(!polynomialProbeDegree(pw)||!Number.isFinite(cr)||!Number.isFinite(ci)||isJuliaAccumulation(pw,cr,ci))return null;
  const key=[pw,cr,ci].join(',');
  if(probeCycleCache.has(key))return cacheProbeCycle(key,probeCycleCache.get(key));
  const result=classifyPolynomialProbe(cr,ci,{kind:0,pw,R2:Math.max(4,(Math.hypot(cr,ci)+1)**2)},Math.min(PIN_LIMIT,Math.floor(1000000/pw)));
  return cacheProbeCycle(key,result.kind==='inside'?result.cycle:null);
}
function classify(pr,pq,e){
  if(OrbitHistory.isMode(cfg.mode)){
    const spec=OrbitHistory.forConfig(cfg);
    if(spec){const limit=base?.OH&&base.job===cur?.id?base.maxIt:itFor(view.w),q=OrbitHistory.inspect(spec,pr,pq,limit);return {kind:'family',n:q.step,text:OrbitHistory.describe(q)};}
  }
  if(e.firstReturn){const q=FibonacciReturn.sample(pr,pq,e.firstReturn);return {kind:'first-return',n:q,text:FibonacciReturn.text(q,e.firstReturn)};}
  if(e.even||e.angle){const q=orbit(pr,pq,itFor(view.w),e);return {kind:q.esc?'escape':'open',n:q.n};}
  if(e.fam) return FamilyKernels.classifyPoint(cfg,pr,pq,FamilyKernels.isHMap(cfg)?itFor(view.w):Math.max(4000,itFor(view.w)))||{kind:'open',n:0};
  if(e.expCoord){[pr,pq]=ExponentialMath.exponentialLift(pr,pq);if(!Number.isFinite(pr))return {kind:'exp-origin'};}
  if(e.expparam){ const P={...ExponentialMath.parameterParams({coord:e.expparam.coord}),maxIt:16384}, q=ExponentialMath.sampleExponentialParameter(pr,pq,P);
    return {kind:'expparam',state:q[3],n:q[0]===65535?P.maxIt:q[0],period:q[4]||null,mu:q[3]===3?{re:q[5],im:q[6]}:null}; }
  if(e.returnMap){   // point inspection uses the standalone evaluator (return-map.js), with the same escape rule as the renderer
    const R=ReturnMap.create(e.returnMap.c,e.returnMap.period,e.returnMap.scale,returnMapDegree(e.returnMap)), q=R.inspect({re:pr,im:pq},{limit:Math.max(1,PIN_LIMIT/e.returnMap.period|0)});
    return q.kind==='escape'?{kind:'escape',n:q.n,returns:true}:q.kind==='inside'?{kind:'inside',period:q.period,lam:q.lam,n:q.n,returns:true}:{kind:'open',n:q.n,returns:true};
  }
  if(e.expo){ if(e.explore){const P={...expoParams(e),maxIt:itFor(view.w)},q=ExponentialMath.sampleExponential(pr,pq,P);return {kind:'explore',n:P.maxIt,c:q[5]};} if(e.field) return {kind:'field',n:0}; const P={...ExponentialMath.workerParams(expoSystem(cfg),{escRe:cfg.expEsc,anchors:[cfg.expAnchor.re,cfg.expAnchor.im]}),maxIt:20000}; const q=ExponentialMath.sampleExponential(pr,pq,P);
    return {kind:'expo',state:q[3],n:q[0]===65535?P.maxIt:q[0],period:q[4]||null}; }
  if(e.geometry){const q=geometrySample(e.geometry,pr,pq,e.geometryDepth,e.geometryParams);return {kind:q[0]?'geometry-member':'geometry-outside',n:q[1]};}
  if(cfg.stopMode==='fixed') return {kind:'fixed',n:itFor(view.w)};
  if(cfg.stopMode==='inward'){
    let zr=e.kind?pr:0, zi=e.kind?pq:0, cr=e.kind?e.kr:pr, ci=e.kind?e.ki:pq;
    const max=itFor(view.w), threshold=cfg.radius*cfg.radius;
    for(let n=0;n<=max;n++){
      if(zr*zr+zi*zi<threshold)return {kind:'converged',n};
      if(n===max)break;
      const wr=zr,wi=zi; let ar=zr,ai=zi;
      for(let k=2;k<e.pw;k++){const t=ar*wr-ai*wi;ai=ar*wi+ai*wr;ar=t;}
      const nextR=ar*wr-ai*wi+cr,nextI=ar*wi+ai*wr+ci;zr=nextR;zi=nextI;
      if(!Number.isFinite(zr*zi))break;
    }
    return {kind:'not-converged',n:max};
  }
  if(!polynomialProbeDegree(e.pw)){const q=orbit(pr,pq,itFor(view.w),e);return {kind:q.esc?'escape':'open',n:q.n};}
  return classifyPolynomialProbe(pr,pq,e);
}
function classifyPolynomialProbe(pr,pq,e,limit=PIN_LIMIT){
  let zr,zi,cr,ci,n=0;const pw=e.pw;
  if(e.kind){zr=pr;zi=pq;cr=e.kr;ci=e.ki;}else{cr=pr;ci=pq;zr=0;zi=0;}
  const atLimit=isJuliaAccumulation(pw,cr,ci),key=[pw,cr,ci].join(',');
  const R2=certifiedEscapeR2(e.R2,e.kind,pw,cr,ci);
  const step=()=>{let wr=1,wi=0;for(let k=1;k<pw;k++){const t=wr*zr-wi*zi;wi=wr*zi+wi*zr;wr=t;}
    const t=wr*zr-wi*zi+cr;zi=wr*zi+wi*zr+ci;zr=t;n++;return zr*zr+zi*zi>R2;};
  if(zr*zr+zi*zi>R2)return {kind:'escape',n:0};
  if(!polynomialProbeDegree(pw))return {kind:'open',n:0};
  // Discover from the critical orbit first; the marker layer calls the same helper.
  const known=e.kind&&!atLimit?juliaAttractingCycle(pw,cr,ci):null;
  if(known){
    // Find the nearby cycle phase, then check the same phase on two successive
    // full returns. Proximity once is not evidence of convergence. This is
    // numerical evidence, not a certified trapping-neighborhood test.
    let candidate=null;
    const stride=Math.max(1,Math.ceil(known.period/16));
    for(;;){
      if(candidate&&n===candidate.next){
        const [x,y]=known.points[candidate.index],distance=Math.hypot(zr-x,zi-y);
        if(distance<=1e-9&&distance<=Math.max(1e-12,candidate.distance*1.1)){
          if(++candidate.returns===2)return {kind:'inside',...known,n,distance,phase:candidate.phase,cycle:known};
          candidate.distance=distance;candidate.next+=known.period;
        }else candidate=null;
      }
      if(!candidate&&n%stride===0){
        let distance=Infinity,index=0;
        for(let i=0;i<known.points.length;i++){
          const [x,y]=known.points[i],d=Math.hypot(zr-x,zi-y);
          if(d<distance){distance=d;index=i;}
        }
        if(distance<=1e-9)candidate={index,distance,next:n+known.period,returns:0,phase:(index-n%known.period+known.period)%known.period};
      }
      if(n>=limit)return {kind:'open',n,knownPeriod:known.period};
      if(step())return {kind:'escape',n};
      if(!Number.isFinite(zr)||!Number.isFinite(zi))return {kind:'open',n,knownPeriod:known.period};
    }
  }
  // No globally resolved cycle: retain the independent primitive-period test.
  // Never interpret a finite-precision return at the known accumulation as a cycle.
  while(n<limit){
    for(let k=0;k<1000&&n<limit;k++)if(step())return {kind:'escape',n};
    if(atLimit)continue;
    const ar=zr,ai=zi;
    for(let p=1;p<=PIN_PMAX&&n<limit;p++){
      if(step())return {kind:'escape',n};
      if(Math.abs(zr-ar)+Math.abs(zi-ai)<1e-10){
        const cycle=refineProbeCycle(zr,zi,cr,ci,pw,p);
        if(cycle){
          const distance=Math.min(...cycle.points.map(([x,y])=>Math.hypot(zr-x,zi-y)));
          if(distance<1e-9){
            if(e.kind)cacheProbeCycle(key,cycle);
            return {kind:'inside',...cycle,n,distance,cycle};
          }
        }
        break;
      }
    }
  }
  return {kind:'open',n};
}
// record: the library entry the pin stands on; its coordinates are then copied as the stored doubles
function setMandelbrotPin(p,record=null){
  if(!JuliaAlbumMarkers.linksPin(cfg)||!p||!Number.isFinite(p.re)||!Number.isFinite(p.im))return;
  pin={re:p.re,im:p.im,d:15,stored:!!record||!!ImportantParameters.at(cfg,p),r:classify(p.re,p.im,eng)};window.JuliaLens?.picked(pin);needDraw=true;writeHash();
}
function placePin(px,py){
  if(window.GroupViewer?.active()){GroupViewer.pick(px,py);return;}
  if(cfg.bottcher){toast('Point probes in Böttcher view need inverse screen projection; use Cartesian for probes.',3200);return;}
  if(pin){ const [sx,sy]=toScreen(pin.re,pin.im); if(Math.hypot(sx-px,sy-py)<26*DPR*(cmp()?2:1)){ pin=null; window.JuliaLens?.clear(); needDraw=true; if(JuliaAlbumMarkers.linksPin(cfg))writeHash(); return; } }
  const project=(re,im)=>{const [x,y]=toScreen(re,im);return [{x:x/DPR,y:y/DPR,x0:0,y0:0,w:Wd/DPR,h:Hd/DPR}];};
  const radius=16*(cmp()?2:1);
  const legacy=JuliaAlbumMarkers.snap(px/DPR,py/DPR,cfg,project,radius);
  const family=window.FamilyUI?.snap(px/DPR,py/DPR,project,radius);
  const distance=q=>q?Math.hypot(...toScreen(q.re,q.im).map((v,i)=>v-[px,py][i])):Infinity;
  const same=legacy&&family&&Math.hypot(legacy.re-family.re,legacy.im-family.im)*Wd/view.w/DPR<.25;
  const snapped=same?{...legacy,label:family.label||legacy.label}:family&&distance(family)<distance(legacy)?family:legacy;
  const geometric=snapped?null:window.ParameterRays?.pickFirst(()=>window.ParameterRays.pick(px/DPR,py/DPR,cfg,project),()=>pickGreenContour(px,py));
  const world=toWorld(px,py),pix=view.w/Wd*DPR*(cmp()?2:1);
  const axis=snapped||geometric?null:JuliaAlbumMarkers.snapAxes(world[0],world[1],cfg,1/pix);
  const hit=snapped||geometric||axis;
  const [re,im]=hit?[hit.re,hit.im]:world;
  pin={re,im,d:snapped||axis?15:digitsFor(pix),stored:!!snapped?.record,r:classify(re,im,eng),overlayLabel:geometric?.label,landmarkLabel:snapped&&(snapped.label||JuliaAlbumMarkers.labelOf(snapped))};if(geometric)toast(geometric.label,3200); window.JuliaLens?.picked(pin); needDraw=true; if(JuliaAlbumMarkers.linksPin(cfg))writeHash();
}
function orbitText(r){
  if(r.kind==='first-return')return r.text;
  if(r.kind==='family')return r.text;
  if(r.kind==='exp-origin')return 'u = 0: no finite logarithm';
  if(r.kind==='expparam') return r.state===3?'attracting period '+r.period+' · |μ| '+Math.hypot(r.mu.re,r.mu.im).toFixed(Math.hypot(r.mu.re,r.mu.im)<0.995?3:5):r.state===2?'numerical overflow after '+num(r.n)+' steps (not proven escape)':r.state===7?'precision lost':'unresolved after '+num(r.n)+' steps';
  if(r.kind==='explore')return Number.isFinite(r.c)?'rotation coherence '+r.c.toFixed(5)+' · '+num(r.n)+' steps':'observation interrupted (not proven escape)';
  if(r.kind==='field')return 'derived field value (not an orbit)';
  if(r.kind==='expo')return EXPO_STATES[r.state]+(r.period?' · period '+r.period:'')+(r.state===1||r.state===2?' · step '+num(r.n):' · '+num(r.n)+' steps');
  if(r.kind==='geometry-member'||r.kind==='geometry-outside')return (r.kind==='geometry-member'?'Construction member':'Outside construction')+' · generation '+r.n;
  if(r.kind==='fixed')return 'fixed observation · '+num(r.n)+' steps';
  if(r.kind==='converged')return 'reaches inner threshold after '+num(r.n)+' steps';
  if(r.kind==='not-converged')return 'inner threshold not reached within limit';
  if(r.returns&&r.kind==='escape') return 'escapes after '+num(r.n)+' returns';
  if(r.returns&&r.kind==='inside') return 'cycle of the return map · period '+r.period+' · |multiplier| '+(r.lam<0.995?r.lam.toFixed(2):r.lam.toFixed(4));
  if(r.kind==='escape') return 'escapes after '+num(r.n)+' steps';
  if(r.kind==='inside') return 'inside · period-'+r.period+' · |λ| '+(r.lam<0.995?r.lam.toFixed(3):r.lam.toFixed(5));
  return 'undecided after '+num(r.n)+' steps'+(r.knownPeriod?' · P'+r.knownPeriod+' not reached':'');
}
function cross(x,y){
  ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,.6)';
  ctx.beginPath(); ctx.arc(x,y,7,0,TAU); ctx.stroke(); line(x-13,y,x-9,y); line(x+9,y,x+13,y); line(x,y-13,x,y-9); line(x,y+9,x,y+13);
  ctx.lineWidth=1.6; ctx.strokeStyle='#fff';
  ctx.beginPath(); ctx.arc(x,y,7,0,TAU); ctx.stroke(); line(x-13,y,x-9,y); line(x+9,y,x+13,y); line(x,y-13,x,y-9); line(x,y+9,x,y+13);
  ctx.beginPath(); ctx.arc(x,y,1.6,0,TAU); ctx.fillStyle='#fff'; ctx.fill();
}
function drawPin(){
  if(!pin) return;
  const S=spots(pin.re,pin.im), cw=Wd/DPR;
  S.forEach(p=>{ if(inBox(p)){ ctx.save(); clipTo(p); cross(p.x,p.y); ctx.restore(); } });
  const p=S.find(inBox); if(!p){ if(!cmp()) drawOffscreen(S[0].x,S[0].y); return; }
  const lensOK=!!window.JuliaLens?.available();
  if(lensOK&&window.JuliaLens?.live)return;
  const lens=lensOK&&!!window.JuliaLens;
  const f1='600 13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace', f2='11px system-ui,sans-serif';
  const t1=(cfg.expCoord?'u = ':'')+fixed(pin.re,pin.d), t2=(pin.im<0?'− ':'+ ')+Math.abs(pin.im).toFixed(pin.d)+' i', t3=pin.overlayLabel||orbitText(pin.r);
  ctx.font=f1; const w1=Math.max(ctx.measureText(t1).width, ctx.measureText(t2).width);
  const known=pin.stored?ImportantParameters.at(cfg,pin):null;
  const chart=window.PathViewer?.activeSatelliteChart(),w=chart?.toNormalized(pin);
  const extra=[...(pin.landmarkLabel?[pin.landmarkLabel]:[]),...(w?['Normalized w = '+cFixed(w.re,w.im,6)]:[]),...(known?['Stored point: '+ImportantParameters.precision(known).text]:[]),...(pin.r.cycle?['θ '+(pin.r.theta==null?'—':pin.r.theta.toFixed(1)+'°')+' · γ '+pin.r.gamma.toPrecision(3),...(cfg.fractal==='julia'?['Checked at '+num(pin.r.n)+' steps'+(pin.r.phase==null?'':' · phase '+pin.r.phase)]:[])]:[]),...(window.PinOrbit?.lines()||[]),...(window.BandEntryOverlay?.lines(pin,cfg)||[])];
  const shift=extra.length*15;
  ctx.font=f2; const w2=Math.max(ctx.measureText(t3).width,...extra.map(s=>ctx.measureText(s).width)), bw=Math.max(w1,w2,lens?100:0)+20, bh=(lens?96:62)+shift;
  let bx=p.x+16, by=p.y-bh-10;
  if(bx+bw>cw-8) bx=p.x-16-bw; if(bx<8) bx=Math.max(8,Math.min(cw-8-bw,p.x-bw/2));
  const cr=$('chip').getBoundingClientRect();
  if(by<8+SA.t || (cr.width && by<cr.bottom+6 && bx<cr.right && bx+bw>cr.left)) by=p.y+18;
  if(lens||extra.length)by=Math.max(8,Math.min(Hd/DPR-bh-8,by));
  ctx.fillStyle='rgba(0,0,0,.7)'; roundRect(bx,by,bw,bh,9); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.25)'; ctx.lineWidth=1; ctx.stroke();
  ctx.textAlign='left'; ctx.textBaseline='alphabetic'; ctx.fillStyle='#fff';
  ctx.font=f1; ctx.fillText(t1,bx+10,by+20); ctx.fillText(t2,bx+10,by+37);
  ctx.font=f2; ctx.fillStyle='rgba(255,255,255,.7)'; ctx.fillText(t3,bx+10,by+53); extra.forEach((s,i)=>ctx.fillText(s,bx+10,by+68+i*15));
  if(lens){
    ctx.fillStyle='#294953';roundRect(bx+5,by+61+shift,bw-10,30,6);ctx.fill();
    ctx.fillStyle='#fff';ctx.font='600 12px system-ui';ctx.fillText('Show Julia',bx+12,by+80+shift);
    window.JuliaLens.buttonBox={x:bx+5,y:by+61+shift,w:bw-10,h:30};
  }
  labelBox={x:bx,y:by,w:bw,h:bh};
}
function drawOffscreen(x,y){
  const cw=Wd/DPR, ch=Hd/DPR, cx=cw/2, cy=ch/2, ang=Math.atan2(y-cy,x-cx);
  const m=26, t=Math.min(Math.abs((cw/2-m)/Math.cos(ang)||1e9), Math.abs((ch/2-m)/Math.sin(ang)||1e9));
  ctx.save(); ctx.translate(cx+Math.cos(ang)*t,cy+Math.sin(ang)*t); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(-6,-7); ctx.lineTo(-6,7); ctx.closePath();
  ctx.fillStyle='#fff'; ctx.strokeStyle='rgba(0,0,0,.6)'; ctx.lineWidth=3; ctx.stroke(); ctx.fill(); ctx.restore();
}
function copyText(s,msg){ const ok=()=>toast(msg); if(navigator.clipboard) navigator.clipboard.writeText(s).then(ok,()=>toast(s)); else toast(s); }
function copyPin(){ if(pin.stored){const z=pin.re+' '+(pin.im<0?'-':'+')+' '+Math.abs(pin.im)+'i';copyText(z,'Copied  '+z);return;} copyText(pin.re.toFixed(pin.d)+' '+(pin.im<0?'-':'+')+' '+Math.abs(pin.im).toFixed(pin.d)+'i','Copied  '+cFixed(pin.re,pin.im,pin.d)); }
let toastT=0;
function toast(t,ms=1900){ const el=$('toast'); el.textContent=t; el.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),ms); }

/* ---------- cross-sections: a line A → B, sampled directly (not from the pixel grid) ---------- */
let sections=[], secTool=false, secA=null, secSel=-1, secOpen=false;
const SEC_COL=['#ffd25a','#7fe0ff','#ff8fb1','#a8f08c','#c9a6ff','#ffab6b'];
function median(a){ if(!a.length) return NaN; const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length%2?s[m]:(s[m-1]+s[m])/2; }
function pearson(a,b){ let n=0,sa=0,sb=0,saa=0,sbb=0,sab=0; for(let i=0;i<a.length;i++){ const x=a[i],y=b[i]; if(!(isFinite(x)&&isFinite(y))) continue; n++; sa+=x; sb+=y; saa+=x*x; sbb+=y*y; sab+=x*y; } return corr(n,sa,sb,saa,sbb,sab); }
// local maxima that stand at least minProm above the higher of the two valleys beside them
function peaks(v,minProm,step=1){
  const xs=[]; for(let i=0;i<v.length;i+=step) xs.push(i);
  const out=[];
  for(let j=1;j<xs.length-1;j++){
    const a=v[xs[j]]; if(!(a>v[xs[j-1]] && a>=v[xs[j+1]])) continue;
    let lm=a, k=j-1; while(k>=0 && v[xs[k]]<=a){ if(v[xs[k]]<lm) lm=v[xs[k]]; k--; }
    let rm=a; k=j+1; while(k<xs.length && v[xs[k]]<=a){ if(v[xs[k]]<rm) rm=v[xs[k]]; k++; }
    if(a-Math.max(lm,rm)>=minProm) out.push(xs[j]);
  }
  return out;
}
function computeSection(s){
  const N=s.n, maxIt=itFor(view.w), e=eng, dx=s.b[0]-s.a[0], dy=s.b[1]-s.a[1], len=Math.hypot(dx,dy), ds=len/(N-1);
  const T=new Int32Array(N), mu=new Float64Array(N), aD=new Float64Array(N), S=new Float64Array(N), an=new Float64Array(N), fd=new Float64Array(N).fill(NaN), rate=new Float64Array(N);
  let esc=0, late=0;
  for(let k=0;k<N;k++){
    const t=k/(N-1), o=orbit(s.a[0]+dx*t, s.a[1]+dy*t, maxIt, e);
    if(o.esc){ esc++; T[k]=o.n; mu[k]=o.mu; aD[k]=o.absD; S[k]=o.S; an[k]=o.an; rate[k]=o.n?o.S/o.n:NaN; }
    else { T[k]=-1; mu[k]=aD[k]=S[k]=an[k]=rate[k]=NaN; if(!o.cycle && orbit(s.a[0]+dx*t, s.a[1]+dy*t, maxIt*4, e).esc) late++; }
  }
  let jumps=0, pairs=0;
  for(let k=0;k<N;k++){
    if(k>0 && T[k]>=0 && T[k-1]>=0){ pairs++; if(Math.abs(T[k]-T[k-1])>1) jumps++; }
    if(k>0 && k<N-1 && T[k-1]>=0 && T[k+1]>=0 && T[k]>=0) fd[k]=Math.abs(mu[k+1]-mu[k-1])/(2*ds);
  }
  // peaks of the escape time along the line (a sample that never escapes counts as the highest value)
  let lo=Infinity, hi=-Infinity; for(let k=0;k<N;k++) if(T[k]>=0){ if(mu[k]<lo) lo=mu[k]; if(mu[k]>hi) hi=mu[k]; }
  if(!(hi>=lo)){ lo=0; hi=1; }
  const top=hi+(hi-lo)*0.5+1, v=Float64Array.from(mu,(x,k)=>T[k]<0?top:x);
  const prom=Math.max(0.5,(hi-lo)*0.08), pk=peaks(v,prom), pk2=peaks(v,prom,2);
  const gaps=pk.slice(1).map((p,i)=>(p-pk[i])*ds), ratios=gaps.slice(1).map((g,i)=>g/gaps[i]);
  const gm=gaps.reduce((a,b)=>a+b,0)/(gaps.length||1), cvGap=gaps.length>1?Math.sqrt(gaps.reduce((a,b)=>a+(b-gm)*(b-gm),0)/gaps.length)/gm:NaN;
  const rm=median(ratios), rspread=ratios.length>1?median(ratios.map(r=>Math.abs(r-rm)))/rm:NaN;
  let verdict;
  if(pk.length<4) verdict='too few peaks to test spacing';
  else if(pk.length!==pk2.length) verdict='more peaks appear at finer sampling ('+pk2.length+' at half, '+pk.length+' here): the line is not resolved, so no spacing pattern can be read from it yet';
  else if(cvGap<0.15) verdict='even spacing (periodic-like)';
  else if(rspread<0.15 && Math.abs(rm-1)>0.1) verdict='spacing changes by a steady factor ≈ '+rm.toFixed(2)+' (self-similar scaling, not a fixed period)';
  else verdict='no regular spacing found';
  const lnfd=Float64Array.from(fd,x=>x>0?Math.log(x):NaN), lnan=Float64Array.from(an,x=>x>0?Math.log(x):NaN);
  Object.assign(s,{len,ds,maxIt,T,mu,aD,S,an,fd,rate,esc,late,jumps:pairs?jumps/pairs:0,pk,pk2:pk2.length,gm,cvGap,rm,rspread,verdict,
    rMuS:pearson(mu,S), rTR:pearson(Float64Array.from(T,t=>t<0?NaN:t),rate), rSfd:pearson(S,lnfd), rAnFd:pearson(lnan,lnfd), key:secKey()});
}
const secKey=()=>[cfg.fractal,cfg.power,cfg.seed.re,cfg.seed.im,cfg.radius,itFor(view.w)].join();
function addSection(a,b){
  if(sections.length>=6){ toast('Six lines at most. Delete one first.'); return; }
  const s={a,b,n:+$('secN').value}; computeSection(s); sections.push(s); secSel=sections.length-1; setSecTool(false); openSec();
}
function sectionTap(px,py){
  const p=toWorld(px,py);
  if(!secA){ secA=p; needDraw=true; toast('Point A set. Tap point B.'); }
  else { const a=secA; secA=null; if(Math.hypot(p[0]-a[0],p[1]-a[1])>view.w/Wd*4) addSection(a,p); needDraw=true; }
}
function setSecTool(on){ if(on&&window.LabMeasure?.tool) window.LabMeasure.setTool(false); secTool=on; secA=null; $('bSec').classList.toggle('on',on); cv.classList.toggle('aim',on); needDraw=true;
  if(on) toast(sections.length?'Tap two points for another line':'Tap two points to draw a line across the branches',2600); }
function drawSections(){
  const dot=(p,c,t)=>{ ctx.beginPath(); ctx.arc(p.x,p.y,4.5,0,TAU); ctx.fillStyle=c; ctx.fill(); ctx.lineWidth=1.5; ctx.strokeStyle='rgba(0,0,0,.7)'; ctx.stroke();
    if(t) textShadow(t,p.x+8,p.y-7,'700 12px system-ui,sans-serif','left',c); };
  sections.forEach((s,i)=>{
    const A=spots(s.a[0],s.a[1]), B=spots(s.b[0],s.b[1]), c=SEC_COL[i%6];
    A.forEach((p,k)=>{ const q=B[k]; ctx.save(); clipTo(p);
      ctx.lineCap='round'; ctx.strokeStyle='rgba(0,0,0,.6)'; ctx.lineWidth=i===secSel?5:4; line(p.x,p.y,q.x,q.y);
      ctx.strokeStyle=c; ctx.lineWidth=i===secSel?2.4:1.4; line(p.x,p.y,q.x,q.y);
      dot(p,c,(i+1)+'A'); dot(q,c,'B'); ctx.restore(); });
  });
  if(secA) spots(secA[0],secA[1]).forEach(p=>{ ctx.save(); clipTo(p); dot(p,'#fff','A'); ctx.restore(); });
}
function openSec(){ secOpen=true; $('sec').classList.add('on'); fillSec(); }
function closeSec(){ secOpen=false; $('sec').classList.remove('on'); }
function fillSec(){
  const tabs=$('secTabs'); tabs.replaceChildren();
  sections.forEach((s,i)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=i+1; b.style.borderColor=SEC_COL[i%6]; b.classList.toggle('on',i===secSel);
    b.onclick=()=>{ secSel=i; fillSec(); needDraw=true; }; tabs.append(b); });
  const s=sections[secSel], T=$('secT');
  if(!s){ T.innerHTML=''; $('secNote').textContent='No lines yet. Close this panel and tap two points on the map.'; drawPlot(); return; }
  if(fillSec.resample){ s.n=+$('secN').value; computeSection(s); }
  else if(s.key!==secKey()) computeSection(s);      // the fractal, radius or iteration limit changed since this line was sampled
  fillSec.resample=false; $('secN').value=String(s.n);
  const d=digitsFor(s.ds), pct=x=>(100*x).toFixed(x<0.1?1:0)+' %';
  const rows=[
    ['Line '+(secSel+1), 'A '+cFixed(s.a[0],s.a[1],d)+'<br>B '+cFixed(s.b[0],s.b[1],d)],
    ['Length · step', sci(s.len,3)+' · '+sci(s.ds,2)+' <i>('+num(s.n)+' samples)</i>'],
    ['Escaped', num(s.esc)+' of '+num(s.n)+' <i>at '+num(s.maxIt)+' iterations</i>'+(s.esc<s.n?'<br>'+num(s.late)+' more escape at '+num(s.maxIt*4)+' <i>(the rest: no escape detected)</i>':'')],
    ['Under-sampled', pct(s.jumps)+' <i>of steps skip a whole escape band</i>'],
    ['Peaks of μ', s.pk.length+' <i>at this resolution</i> · '+s.pk2+' <i>at half</i>'],
    ['Peak spacing', s.pk.length>1 ? sci(s.gm,2)+' <i>mean · variation</i> '+(isFinite(s.cvGap)?pct(s.cvGap):'–') : '–'],
    ['Spacing ratio', isFinite(s.rm) ? s.rm.toFixed(3)+' <i>median of consecutive gaps · spread</i> '+(isFinite(s.rspread)?pct(s.rspread):'–') : '–'],
    ['Spacing test', '<i>'+s.verdict+'</i>'],
    ['r(μ, S)', r3(s.rMuS)+' <i>escape time vs sensitivity</i>'],
    ['r(T, S/T)', r3(s.rTR)+' <i>escape time vs stretch per step</i>'],
    ['r(S, ln|dμ/ds|)', r3(s.rSfd)+' <i>sensitivity vs measured slope</i>'],
    ['r(chain rule, measured)', r3(s.rAnFd)+' <i>ln of |D|/(|z| ln|z| ln p) vs ln|dμ/ds|; below 1 where the line is under-sampled</i>']
  ];
  T.innerHTML=rows.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td></tr>').join('');
  $('secNote').textContent='All of these are descriptive numbers for this line, this sample count and this iteration limit. They change with any of the three; a correlation is not a cause.';
  drawPlot();
}
function drawPlot(){
  const c=$('plot'), r=c.getBoundingClientRect(), D=Math.min(window.devicePixelRatio||1,2); if(!r.width) return;
  c.width=Math.round(r.width*D); c.height=Math.round(r.height*D);
  const g=c.getContext('2d'); g.scale(D,D); g.clearRect(0,0,r.width,r.height);
  const s=sections[secSel]; if(!s) return;
  const col=SEC_COL[secSel%6], x0=8, x1=r.width-8, ph=(r.height-22)/3, X=k=>x0+(x1-x0)*k/(s.n-1);
  const panel=(row,title,series)=>{
    const top=row*ph+15, bot=(row+1)*ph-3; let lo=Infinity, hi=-Infinity;
    series.forEach(q=>{ for(const v of q.v) if(isFinite(v)){ if(v<lo) lo=v; if(v>hi) hi=v; } });
    if(!(hi>lo)){ hi=lo+1; }
    const Y=v=>bot-(bot-top)*(v-lo)/(hi-lo);
    g.strokeStyle='rgba(255,255,255,.12)'; g.lineWidth=1; line(x0,bot+.5,x1,bot+.5,g);
    series.forEach(q=>{ g.strokeStyle=q.c; g.lineWidth=q.w||1.2; g.beginPath(); let pen=false;
      for(let k=0;k<s.n;k++){ const v=q.v[k]; if(!isFinite(v)){ pen=false; continue; } const x=X(k), y=Y(v); if(pen) g.lineTo(x,y); else { g.moveTo(x,y); pen=true; } }
      g.stroke(); });
    g.font='600 11px system-ui,sans-serif'; g.textAlign='left'; g.textBaseline='alphabetic'; g.fillStyle='#fff'; g.fillText(title,x0,top-4);
    g.font='10px ui-monospace,Menlo,monospace'; g.textAlign='right'; g.fillStyle='rgba(255,255,255,.6)'; g.fillText(sci(lo,3)+' … '+sci(hi,3),x1,top-4);
    return {top,bot,Y};
  };
  const p1=panel(0,'Escape time  μ (smooth), T (steps, grey)',[{v:Float64Array.from(s.T,t=>t<0?NaN:t),c:'rgba(255,255,255,.35)',w:1},{v:s.mu,c:col,w:1.4}]);
  g.fillStyle='#fff'; s.pk.forEach(k=>{ if(isFinite(s.mu[k])){ g.beginPath(); g.arc(X(k),p1.Y(s.mu[k]),2.4,0,TAU); g.fill(); } });
  panel(1,'Sensitivity  S = ln(1 + |D|)',[{v:s.S,c:col,w:1.3}]);
  panel(2,'Slope  ln|dμ/ds| measured (colour), chain rule (white)',[{v:Float64Array.from(s.an,x=>x>0?Math.log(x):NaN),c:'rgba(255,255,255,.75)',w:1},{v:Float64Array.from(s.fd,x=>x>0?Math.log(x):NaN),c:col,w:1.2}]);
  g.font='10px ui-monospace,Menlo,monospace'; g.fillStyle='rgba(255,255,255,.6)'; g.textBaseline='alphabetic';
  g.textAlign='left'; g.fillText('A  0',x0,r.height-3); g.textAlign='right'; g.fillText(sci(s.len,3)+'  B',x1,r.height-3);
}
function csvOf(list){
  const p=x=>isFinite(x)?x.toPrecision(17):'', q=x=>isFinite(x)?x.toPrecision(10):'';
  const head=['# Fractal Universe Lab cross-section export','# '+eng.name+'  '+asciiRule()+(cfg.fractal==='julia'?'  c = '+cfg.seed.re+' '+(cfg.seed.im<0?'-':'+')+' '+Math.abs(cfg.seed.im)+'i':''),
    '# escape radius '+Math.sqrt(eng.R2)+', iteration limit '+list[0].maxIt+', D = '+(eng.kind?'dz_n/dz_0':'dz_n/dc'),
    '# mu = n + 1 - log_p(log_2|z_n|); S = ln(1 + |D_n|); stretch_rate = S / T; dmu_ds_measured: central difference along the line;',
    '# grad_mu_chain_rule = |D_n| / (|z_n| ln|z_n| ln p); escaped = 0 means no escape detected within the limit (not a proof of membership)',
    ...list.map(s=>'# line '+(sections.indexOf(s)+1)+': A = '+s.a[0].toPrecision(17)+' , '+s.a[1].toPrecision(17)+'  B = '+s.b[0].toPrecision(17)+' , '+s.b[1].toPrecision(17)+'  samples = '+s.n),
    'line,index,distance,re,im,escaped,T,mu,abs_D,S,stretch_rate,dmu_ds_measured,grad_mu_chain_rule'];
  const out=[head.join('\n')];
  list.forEach(s=>{ const id=sections.indexOf(s)+1, dx=s.b[0]-s.a[0], dy=s.b[1]-s.a[1];
    for(let k=0;k<s.n;k++){ const t=k/(s.n-1), e=s.T[k]>=0;
      out.push([id,k,q(k*s.ds),p(s.a[0]+dx*t),p(s.a[1]+dy*t),e?1:0,e?s.T[k]:'',p(s.mu[k]),q(s.aD[k]),q(s.S[k]),q(s.rate[k]),q(s.fd[k]),q(s.an[k])].join(',')); } });
  return out.join('\n')+'\n';
}
function stamp(){ const t=new Date(), p=n=>String(n).padStart(2,'0'); return `${t.getFullYear()}-${p(t.getMonth()+1)}-${p(t.getDate())}-${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}`; }
function download(blob,name){ const u=URL.createObjectURL(blob), a=document.createElement('a'); a.href=u; a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000); }
$('secCsv').onclick=()=>{ const s=sections[secSel]; if(s) download(new Blob([csvOf([s])],{type:'text/csv'}),`section-${secSel+1}-${stamp()}.csv`); };
$('secAll').onclick=()=>{ if(sections.length) download(new Blob([csvOf(sections)],{type:'text/csv'}),`sections-${stamp()}.csv`); };
$('secDel').onclick=()=>{ if(secSel<0) return; sections.splice(secSel,1); secSel=Math.min(secSel,sections.length-1); needDraw=true; fillSec(); };
$('secAdd').onclick=()=>{ closeSec(); setSecTool(true); };
$('secN').onchange=()=>{ fillSec.resample=true; fillSec(); };
$('secX').onclick=closeSec;
$('bSec').onclick=()=>{ closePop(); if(secOpen){ closeSec(); return; } if(secTool){ setSecTool(false); if(sections.length) openSec(); } else setSecTool(true); };



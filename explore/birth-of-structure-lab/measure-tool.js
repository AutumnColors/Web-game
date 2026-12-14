/* ---------- Measure: the distance between two points of the main coordinate plane ----------
   Points are read through toWorld(), so every view (Cartesian, rotated, polar, log-polar, circular,
   comparison panels) measures in the same plane coordinates as the pin. In polar views the straight
   segment of the plane is drawn as the curve it becomes on screen.
   Each point keeps the size of one screen pixel at the zoom where it was placed: that is the
   resolution of the measurement, shown as ±. The ratio to the scale bar follows the current zoom.
   Phone: Tools → Measure, then tap two points. Desktop: right-click two points (no tool needed), or M. */
(()=>{
let tool=false, A=null, B=null, hover=null, box=null, closeBox=null;
const finite=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const button=()=>document.getElementById('bMeasure');
const unavailable=()=>cfg.bottcher?'Measure is unavailable in Böttcher coordinates. Switch to Cartesian or polar to measure.':'';

// one screen pixel (CSS) in plane units at this place and this zoom; in the comparison a finger moves twice as far
function pixelAt(x,y){
  const k=DPR*(cmp()?2:1), p=toWorld(x,y);
  const floor=2.2e-16*Math.max(1,Math.abs(p[0]),Math.abs(p[1]));
  if(circularLog()){
    // At the annulus edge an adjacent screen pixel may have no inverse.
    // Bound the change in log-radius and angle over a one-pixel disk instead.
    const {inner,outer}=circularLogBounds(Wd,Hd);
    const rho=Math.hypot(x-Wd/2,y-Hd/2), r=Math.hypot(p[0]-view.cx,p[1]-view.cy);
    const dr=k*cfg.logSpan/(outer-inner);
    const da=k<rho?Math.asin(k/rho):Math.PI;
    // |exp(a+ib)-1| <= exp(|a|) hypot(a,b), for |a|<=dr, |b|<=da.
    return Math.max(floor,r*Math.exp(dr)*Math.hypot(dr,da));
  }
  const ds=[[k,0],[-k,0],[0,k],[0,-k]].map(([dx,dy])=>toWorld(x+dx,y+dy))
    .filter(finite).map(q=>Math.hypot(q[0]-p[0],q[1]-p[1]));
  return Math.max(floor,...ds);
}
function pointAt(x,y){ const p=toWorld(x,y); return finite(p)?{re:p[0],im:p[1],pix:pixelAt(x,y)}:null; }

// a value written to the last digit that the resolution supports
function measured(x,unc){
  if(!Number.isFinite(x)) return '–';
  if(x===0) return '0';
  const e=Math.floor(Math.log10(unc>0?unc:Math.abs(x)*1e-15)), a=Math.abs(x);
  if(a>=1e-3&&a<1e5&&e>=-17) return minus(x.toFixed(Math.max(0,-e)));
  const k=Math.floor(Math.log10(a)), sig=Math.max(1,Math.min(16,k-e+1)), m=x/Math.pow(10,k);
  return minus(m.toFixed(sig-1)+' × 10'+sup(k));
}
function result(a=A,b=B){
  if(!a||!b) return null;
  const dx=b.re-a.re, dy=b.im-a.im, d=Math.hypot(dx,dy), unc=a.pix+b.pix;
  const deg=Math.atan2(dy,dx)*180/Math.PI;
  const cssW=Wd/DPR, perPx=view.w/cssW*(cmp()?2:1), bar=niceLen(perPx*(cmp()?90:130));
  const cartesian=!cfg.polar&&!cfg.bottcher&&!circularLog();
  return {a:{re:a.re,im:a.im},b:{re:b.re,im:b.im},dx,dy,distance:d,uncertainty:unc,angle:deg,
    bar:cartesian?bar:null, bars:cartesian?d/bar:null, screen:cartesian?d/perPx:null, coord:cfg.expCoord?'u':'plane'};
}
function rows(r){
  const u=r.uncertainty, pre=r.coord==='u'?'u ':'';
  return [
    pre+'|AB| = '+measured(r.distance,u),
    'Δ = '+measured(r.dx,u)+' '+(r.dy<0?'−':'+')+' '+measured(Math.abs(r.dy),u)+' i',
    '± '+sci(u,1)+' (pixel) · arg '+minus(r.angle.toFixed(1))+'°',
    ...(r.bars!=null?[minus(r.bars.toPrecision(r.bars<10?3:4))+' × scale bar ('+sci(r.bar,1)+') · '+Math.round(r.screen)+' px']:['measured in the plane, not along the screen'])
  ];
}
function text(r){
  return 'A = '+r.a.re+' '+(r.a.im<0?'-':'+')+' '+Math.abs(r.a.im)+'i\nB = '+r.b.re+' '+(r.b.im<0?'-':'+')+' '+Math.abs(r.b.im)+'i\n'+
    '|AB| = '+r.distance+'\nΔ = '+r.dx+' '+(r.dy<0?'-':'+')+' '+Math.abs(r.dy)+'i\nresolution ± '+r.uncertainty+'\narg = '+r.angle+'°';
}

function setTool(on){
  on=!!on;
  if(on&&unavailable()){ toast(unavailable(),3200); on=false; }
  if(on&&typeof secTool!=='undefined'&&secTool) setSecTool(false);
  // A tap queued before changing tools must not turn into a pin or a zoom.
  if(tool!==on){ clearTimeout(pinTimer); tapT=0; }
  tool=on; if(!on) clear();
  const b=button(); if(b){ b.classList.toggle('on',on); b.setAttribute('aria-label',on?'Stop measuring':'Measure'); b.title=on?'Stop measuring (M)':'Measure (M · right-click on desktop)'; }
  cv.classList.toggle('aim',on||(typeof secTool!=='undefined'&&secTool));
  if(on) toast('Tap point A, then point B. Distances are in the plane coordinates.',2800);
  needDraw=true;
}
function tap(x,y,how='tap'){
  if(unavailable()){ toast(unavailable(),3200); return false; }
  const p=pointAt(x,y); if(!p) return false;
  if(!A||B){ clear(); A=p; toast(how==='right'?'Point A set. Right-click point B.':'Point A set. Tap point B.',1800); }
  else { B=p; hover=null; }
  needDraw=true; return true;
}
function clear(){ A=B=hover=null; box=closeBox=null; needDraw=true; }

/* ---------- drawing (CSS pixels, inside the overlay transform) ---------- */
function samples(a,b){
  const curved=cfg.polar||circularLog(), n=curved?96:2, out=[];   // an even count: path[n/2] is the midpoint
  for(let k=0;k<=n;k++){ const t=k/n; out.push(spots(a.re+(b.re-a.re)*t,a.im+(b.im-a.im)*t)); }
  return out;
}
function stroke(path,k,dashed){
  const go=(w,c)=>{ ctx.lineWidth=w; ctx.strokeStyle=c; ctx.beginPath(); let pen=false;
    let prev=null;
    for(const s of path){ const p=s[k]; if(!Number.isFinite(p.x)||!Number.isFinite(p.y)){ pen=false; prev=null; continue; }
      if(prev&&cfg.polar&&!circularLog()&&Math.abs(p.x-prev.x)>p.w/2) pen=false;      // the polar angle wraps around: lift the pen at the seam
      if(pen) ctx.lineTo(p.x,p.y); else { ctx.moveTo(p.x,p.y); pen=true; } prev=p; }
    ctx.stroke(); };
  ctx.lineCap='round'; ctx.lineJoin='round'; ctx.setLineDash(dashed?[6,5]:[]);
  go(4.5,'rgba(0,0,0,.6)'); go(1.8,'#7cf2c4'); ctx.setLineDash([]);
}
function end(p,q,t){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y)) return;
  let ux=q&&Number.isFinite(q.x)?q.x-p.x:1, uy=q&&Number.isFinite(q.y)?q.y-p.y:0; const L=Math.hypot(ux,uy)||1; ux/=L; uy/=L;
  ctx.lineCap='round';
  for(const [w,c] of [[4.5,'rgba(0,0,0,.6)'],[1.8,'#7cf2c4']]){ ctx.lineWidth=w; ctx.strokeStyle=c; line(p.x+uy*8,p.y-ux*8,p.x-uy*8,p.y+ux*8); }
  ctx.beginPath(); ctx.arc(p.x,p.y,2.6,0,TAU); ctx.fillStyle='#fff'; ctx.fill();
  textShadow(t,p.x-ux*10-uy*10,p.y-uy*10+ux*10+4,'700 12px system-ui,sans-serif','center','#7cf2c4');
}
function label(path,r,k){
  const mid=path[path.length>>1][k], first=path[0][k], last=path[path.length-1][k];
  if(!Number.isFinite(mid.x)||!Number.isFinite(mid.y)) return;
  const L=rows(r), f1='600 12.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace', f2='11px system-ui,sans-serif';
  ctx.font=f1; let w=Math.max(ctx.measureText(L[0]).width,ctx.measureText(L[1]).width);
  ctx.font=f2; for(const s of L.slice(2)) w=Math.max(w,ctx.measureText(s).width);
  const bw=w+40, bh=20+L.length*16, cw=Wd/DPR, ch=Hd/DPR;
  let nx=-(last.y-first.y), ny=last.x-first.x; const n=Math.hypot(nx,ny); if(n>1){ nx/=n; ny/=n; } else { nx=0; ny=-1; }
  if(ny>0){ nx=-nx; ny=-ny; }               // the label goes to the upper side of the ruler
  // the label sits beside the ruler, on its upper side, with its nearest corner next to the midpoint
  let bx=nx>0.2?mid.x+nx*18:nx<-0.2?mid.x+nx*18-bw:mid.x-bw/2, by=mid.y+ny*18-bh;
  bx=Math.max(8+(SA.l||0),Math.min(cw-8-bw-(SA.r||0),bx)); by=Math.max(8+(SA.t||0),Math.min(ch-8-bh-(SA.b||0),by));
  ctx.fillStyle='rgba(0,0,0,.74)'; roundRect(bx,by,bw,bh,9); ctx.fill(); ctx.strokeStyle='rgba(124,242,196,.55)'; ctx.lineWidth=1; ctx.stroke();
  ctx.textAlign='left'; ctx.textBaseline='alphabetic';
  ctx.font=f1; ctx.fillStyle='#fff'; ctx.fillText(L[0],bx+10,by+19); ctx.fillText(L[1],bx+10,by+35);
  ctx.font=f2; ctx.fillStyle='rgba(255,255,255,.72)'; L.slice(2).forEach((s,i)=>ctx.fillText(s,bx+10,by+51+i*16));
  ctx.font='600 15px system-ui'; ctx.textAlign='center'; ctx.fillStyle='rgba(255,255,255,.8)'; ctx.fillText('×',bx+bw-13,by+18);
  box={x:bx,y:by,w:bw,h:bh}; closeBox={x:bx+bw-28,y:by,w:28,h:28};
}
function draw(){
  box=closeBox=null;
  if(!A||cfg.bottcher) return;
  const b=B||hover;
  const show=(path,k)=>{ const p=path[0][k]; ctx.save(); clipTo(p); return p; };
  if(!b){ spots(A.re,A.im).forEach(p=>{ if(inBox(p)){ ctx.save(); clipTo(p); end(p,null,'A'); ctx.restore(); } }); return; }
  const path=samples(A,b), r=result(A,b), K=path[0].length;
  for(let k=0;k<K;k++){ show(path,k); stroke(path,k,!B); end(path[0][k],path[1][k],'A'); end(path[path.length-1][k],path[path.length-2][k],'B'); ctx.restore(); }
  const k=path[path.length>>1].findIndex(inBox); if(k>=0) label(path,r,k);
}
const inside=(b,px,py)=>{ const x=px/DPR, y=py/DPR; return !!b&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h; };
// a tap on the label: × ends measuring, anywhere else copies the full-precision numbers
function hitLabel(px,py){
  // The preview label must not intercept the click that sets B.
  if(!B||cfg.bottcher||cfg.clean) return false;
  if(inside(closeBox,px,py)){ setTool(false); return true; }
  if(inside(box,px,py)){ const r=result(); if(r) copyText(text(r),'Copied measurement  |AB| = '+measured(r.distance,r.uncertainty)); return true; }
  return false;
}

// desktop: after point A, the ruler follows the mouse until point B
cv.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!A||B||ptrs.size||cfg.clean) return;
  const rx=(e.clientX-cv.getBoundingClientRect().left)*DPR, ry=(e.clientY-cv.getBoundingClientRect().top)*DPR, [x,y]=mapPt(rx,ry,panelOf(rx,ry)), p=pointAt(x,y);
  hover=p; needDraw=true;
});
cv.addEventListener('pointerleave',()=>{ if(hover){ hover=null; needDraw=true; } });

button()?.addEventListener('click',()=>{ closePop(); setTool(!tool); });

window.LabMeasure={
  get tool(){ return tool; },
  setTool, toggle:()=>setTool(!tool), tap, clear, draw, hitLabel,
  state:()=>({tool,A:A&&{...A},B:B&&{...B},result:result()}),
  format:measured
};
})();

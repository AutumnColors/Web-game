'use strict';
/* Small pictures for the Atlas. Stored pictures first; otherwise a quick finite sample. Kernel families use the Lab's own tile
   renderer. One picture is drawn per idle moment and only when its card is on screen. */
const AtlasPreview=(()=>{
const LAB='../birth-of-structure-lab/', cache=new Map(), queue=[]; let running=false;
const io=new IntersectionObserver(es=>{ for(const e of es)if(e.isIntersecting){ io.unobserve(e.target); queue.push(e.target); } if(queue.length&&!running){ running=true; setTimeout(step,0); } },{rootMargin:'200px'});
function step(){ const c=queue.shift(); if(!c){ running=false; return; } if(c.isConnected)try{ paint(c,c._object); }catch(e){ c.dataset.failed=e.message; } setTimeout(step,8); }
const INK=[4,4,10], RAMP=[[16,12,64],[42,20,104],[150,40,96],[240,110,70],[255,214,140]];
const colour=(out,p,t)=>{ if(t<0){ out[p]=INK[0];out[p+1]=INK[1];out[p+2]=INK[2]; } else { const u=Math.min(3.999,t*4), i=u|0, f=u-i; for(let j=0;j<3;j++)out[p+j]=RAMP[i][j]+(RAMP[i+1][j]-RAMP[i][j])*f; } out[p+3]=255; };
// escape-time sample of z → f(z) with an integer power or a coefficient list
function escape(W,view,start,power,coeff,limit){
  const out=new Uint8ClampedArray(W*W*4), px=view.w/W, R=coeff?Math.max(4,radius(coeff)):4, R2=R*R;
  for(let y=0;y<W;y++)for(let x=0;x<W;x++){
    const a=view.cx+(x+.5-W/2)*px, b=view.cy-(y+.5-W/2)*px, julia=!!start; let zr=julia?a:0, zi=julia?b:0, k=0; const cr=julia?start.re:a, ci=julia?start.im:b;
    for(;k<limit&&zr*zr+zi*zi<=R2;k++){
      let r,i; if(coeff){ r=0;i=0; for(let j=coeff.length-1;j>=0;j--){ const t=r*zr-i*zi+coeff[j][0]; i=r*zi+i*zr+coeff[j][1]; r=t; } }
      else { r=zr;i=zi; for(let j=1;j<power;j++){ const t=r*zr-i*zi; i=r*zi+i*zr; r=t; } r+=cr; i+=ci; }
      zr=r; zi=i; }
    colour(out,4*(y*W+x),k===limit?-1:Math.min(1,Math.log2(1+k)/6)**1.3);
  }
  return new ImageData(out,W,W);
}
function radius(a){ const n=a.length-1, L=Math.hypot(...a[n]); let s=2; for(let j=0;j<n;j++)s+=Math.hypot(...a[j]); return Math.max(1,(s/L)**(1/Math.max(1,n-1))); }
function expo(W,c,view){
  const out=new Uint8ClampedArray(W*W*4), px=view.w/W, l=c.lambda;
  for(let y=0;y<W;y++)for(let x=0;x<W;x++){ let zr=view.cx+(x+.5-W/2)*px, zi=view.cy-(y+.5-W/2)*px, k=0; const lim=48;
    for(;k<lim;k++){ if(c.map==='poly'){ const a=c.a||{re:1,im:0},qr=zr*zr-zi*zi,qi=2*zr*zi,r=l.re*zr-l.im*zi+a.re*qr-a.im*qi, i=l.re*zi+l.im*zr+a.re*qi+a.im*qr; zr=r; zi=i; if(zr*zr+zi*zi>64)break; continue; }
      let er,ei; if(c.map==='bridge'){ let ar=1+zr/c.n, ai=zi/c.n; const m=c.n*Math.log(Math.hypot(ar,ai)), t=c.n*Math.atan2(ai,ar); if(m>30)break; er=Math.exp(m)*Math.cos(t)-1; ei=Math.exp(m)*Math.sin(t); } else { if(zr>30)break; const m=Math.exp(zr), s=c.map==='centered'?1:0; er=m*Math.cos(zi)-s; ei=m*Math.sin(zi); }
      zr=l.re*er-l.im*ei; zi=l.re*ei+l.im*er; }
    colour(out,4*(y*W+x),k===lim?-1:Math.min(1,k/16)); }
  return new ImageData(out,W,W);
}
function tile(canvas,id,params,view,layer){
  const F=FamilyKernels, W=canvas.width, fam=F.SPACES[id].family, fk=F.defaults(); fk[fam]=F.normalized(fam,params);
  const v=view||F.homeView(id,fk), mode=layer&&F.SPACES[id].layers.includes(layer)?layer:F.SPACES[id].defaultLayer;
  const px=F.renderTile(id,fk,{cx:v.cx,cy:v.cy,w:v.w,a:0},W,W,mode,Math.min(160,F.iterations(id,1,1,fk))).colors.o;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer,px.byteOffset,W*W*4),W,W),0,0);
}
function picture(canvas,src){ const img=new Image(); img.onload=()=>{ const g=canvas.getContext('2d'),W=canvas.width,s=Math.max(W/img.naturalWidth,W/img.naturalHeight); g.drawImage(img,(W-img.naturalWidth*s)/2,(W-img.naturalHeight*s)/2,img.naturalWidth*s,img.naturalHeight*s); canvas.dataset.ready='true'; }; img.src=src; }
function paint(canvas,o){
  const W=canvas.width, g=canvas.getContext('2d'), key=o.id+'|'+W, hit=cache.get(key); if(hit){ g.drawImage(hit,0,0); canvas.dataset.ready='true'; return; }
  const c=o.coords, F=FamilyKernels;
  if(o.kind==='family'&&Atlas.Spaces.byId[o.space].scalar){
    const kind=Atlas.Spaces.byId[o.space].scalar, data=g.createImageData(W,W);
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){const r=Math.hypot(2*(x+.5)/W-1,2*(y+.5)/W-1),v=r>0&&r<=1?ScaleInvariance.value(kind,-Math.log(r)):NaN;const pos=4*(y*W+x);data.data.set(ScaleInvariance.rgb(v),pos);data.data[pos+3]=255;}
    g.putImageData(data,0,0);
  }
  else if(o.kind==='family'){ const f=F.FAMILIES[Atlas.Spaces.byId[o.space].lab]; if(o.space==='unicritical')g.putImageData(escape(W,{cx:-.6,cy:0,w:3},null,2,null,90),0,0); else if(o.space==='exponential')g.putImageData(expo(W,{map:'centered',lambda:{re:0,im:1}},{cx:0,cy:0,w:12}),0,0); else if(o.space==='modular')return picture(canvas,LAB+'modular-map.webp'); else if(o.space==='geometry')return fractal(canvas,'gasket'); else return picture(canvas,LAB+(f.spaces.parameter||f.spaces.dynamical).thumbnail); }
  else if(o.image)return picture(canvas,'../julia-album/'+o.image);
  else if(o.kind==='fractal')return o.sources[0].path==='entries'?fractal(canvas,o.sources[0].id):tree(g,W);
  else if(o.kind==='function')return picture(canvas,LAB+'family-thumbs/'+(o.lab.space)+'.png');
  else if(o.space==='unicritical'&&c)g.putImageData(escape(W,{cx:0,cy:0,w:c.d===2?3.6:2.8},c.c,c.d,null,120),0,0);
  else if(o.space==='exponential'&&c)g.putImageData(expo(W,c,{cx:0,cy:0,w:c.map==='poly'?4:12}),0,0);
  else if(o.space==='general'&&c){ if(c.coeff.length<3)return; g.putImageData(escape(W,{cx:0,cy:0,w:o.view?.w||F.homeView('general',{general:AtlasLinks.params(o)}).w},{re:0,im:0},0,c.coeff,60),0,0); }
  else if(c&&F.FAMILIES[o.space])tile(canvas,F.FAMILIES[o.space].spaces.dynamical.id,AtlasLinks.params(o),o.view,o.layer);
  canvas.dataset.ready='true'; if(cache.size<400){ const k=document.createElement('canvas'); k.width=k.height=W; k.getContext('2d').drawImage(canvas,0,0); cache.set(key,k); }
}
let entries=null;
function fractal(canvas,id){ (entries||=fetch('../../shared/atlas/sources/fractals.json').then(r=>r.json())).then(d=>{ const e=d.entries.find(x=>x.id===id), t=document.createElement('canvas'); t.width=300;t.height=200; FractalRender.draw(t,e,e.render.depth); const g=canvas.getContext('2d'),W=canvas.width; g.fillStyle='#08121f'; g.fillRect(0,0,W,W); const flat=['cantor','logistic'].includes(e.render.kind); if(flat)g.drawImage(t,0,W/6,W,W*2/3); else g.drawImage(t,50,0,200,200,0,0,W,W); canvas.dataset.ready='true'; }).catch(()=>{ entries=null; }); }
function tree(g,W){ g.fillStyle='#08121f'; g.fillRect(0,0,W,W); g.strokeStyle='#79d4ff'; g.translate(W/2,W*.95); (function b(len,n){ g.lineWidth=Math.max(.6,len*.045); g.beginPath(); g.moveTo(0,0); g.lineTo(0,-len); g.stroke(); if(!n)return; for(const s of [-1,1]){ g.save(); g.translate(0,-len); g.rotate(s*32*Math.PI/180); b(len*.65,n-1); g.restore(); } })(W*.33,8); g.setTransform(1,0,0,1,0,0); g.canvas.dataset.ready='true'; }
const TEXT=o=>['class','constant','cascade'].includes(o.kind);
/* A canvas (or a text tile for constants and classes) that fills itself when it becomes visible. */
function create(o,size){
  if(o.kind==='point'&&o.context?.returnMap){const d=document.createElement('div');d.className='glyph';d.textContent='w';d.setAttribute('aria-label','Normalized return plane; open in Lab to view');return d;}
  if(o.kind==='arithmetic'){const d=document.createElement('div');d.className='glyph';d.textContent='↻';d.setAttribute('aria-hidden','true');return d;}
  if(o.kind==='group'){ const d=document.createElement('div');d.className='glyph';d.textContent=o.title.split(' · ')[0];d.setAttribute('aria-hidden','true');return d; }
  if(TEXT(o)){ const d=document.createElement('div'); d.className='glyph'; d.textContent=o.kind==='constant'?o.title[0]:o.kind==='class'?'𝒰':'↦'; d.setAttribute('aria-hidden','true'); return d; }
  const c=document.createElement('canvas'); c.width=c.height=size; c._object=o; c.setAttribute('aria-hidden','true'); io.observe(c); return c;
}
return {create,paint};
})();

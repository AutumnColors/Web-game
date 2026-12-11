'use strict';
// Read the shared quadratic-center catalog only when requested. This is an
// annotation layer, independent of the pixel measurement and the Julia lens.
const JuliaAlbumMarkers=(()=>{
 let enabled=false,points=null,inFlight=null;
 function load(){
  if(points)return Promise.resolve(points);
  if(!inFlight)inFlight=fetch('../julia-album/combinatorial.json').then(r=>{
   if(!r.ok)throw Error('HTTP '+r.status);
   return r.json();
  }).then(data=>{
   if(!Array.isArray(data.records))throw Error('Invalid center dictionary');
   points=data.records.filter(r=>r.degree===2&&Number.isFinite(r.c?.re)&&Number.isFinite(r.c?.im)).map(r=>r.c);
   if(!points.length)throw Error('Empty center dictionary');
   points.push({re:FeigenbaumDirections.center,im:0,accumulation:true});
   return points;
  }).finally(()=>{inFlight=null;});
  return inFlight;
 }
 function mount(root){
  const label=document.createElement('label'),input=document.createElement('input');
  label.style.cssText='display:flex;align-items:center;gap:9px;padding:8px 0';
  input.type='checkbox';input.id='juliaAlbumMarkers';input.checked=enabled;
  label.append(input,document.createTextNode('◇ Julia Album centers + Feigenbaum'));
  root.append(label);
  input.onchange=async()=>{
   enabled=input.checked;needDraw=true;
   if(!enabled)return;
   try{await load();needDraw=true;}
   catch(e){enabled=false;input.checked=false;const current=document.getElementById('juliaAlbumMarkers');if(current)current.checked=false;needDraw=true;toast('Julia Album centers unavailable: '+e.message);}
  };
 }
 function snap(x,y,config,project,radius=16){
  if(!enabled||!points||config.fractal!=='mandelbrot'||config.bottcher||config.clean)return null;
  let best=null,distance=radius;
  for(const c of points)for(const p of project(c.re,c.im)){
   if(!visible(p)||x<p.x0||y<p.y0||x>p.x0+p.w||y>p.y0+p.h)continue;
   const d=Math.hypot(p.x-x,p.y-y);if(d<distance){distance=d;best=c;}
  }
  return best;
 }
 function visible(p){return Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=p.x0&&p.y>=p.y0&&p.x<=p.x0+p.w&&p.y<=p.y0+p.h;}
 function draw(g,config,project){
  if(!enabled||!points||config.fractal!=='mandelbrot'||config.bottcher)return;
  g.save();
  g.fillStyle='#ffe5a3';g.strokeStyle='#251b14';g.lineWidth=1.25;
  for(const c of points)for(const p of project(c.re,c.im)){
   if(!visible(p))continue;
   const {x,y}=p,r=c.accumulation?6:4;
   g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();
   if(c.accumulation){g.fillStyle='#ff9f43';g.font='bold 11px system-ui';g.fillText('Feigenbaum ∞',x+8,y-8);}else g.fillStyle='#ffe5a3';
   g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fill();g.stroke();g.restore();
  }
  g.restore();
 }
 return {mount,draw,snap};
})();

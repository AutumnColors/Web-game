/* Regeneration: a discrete parameter-space walk, not renormalization.
 * The critical orbit supplies a fixed finite-time Lyapunov proxy; the
 * selected point on the local circle becomes the next parameter.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Regeneration=api;})(globalThis,function(){
'use strict';
const rules=['contraction','expansion','neutral'],colors=['#f4ab53','#54bafa','#b9a5ff'];
const horizon=128,burn=32,initialRadius=.25,shrink=.75,directions=64;
function score(re,im){
 let x=0,y=0,sum=0;
 for(let i=0;i<horizon;i++){
  if(i>=burn)sum+=Math.log(Math.max(1e-12,2*Math.hypot(x,y)));
  const a=x*x-y*y+re; y=2*x*y+im;x=a;
  if(x*x+y*y>4)return {escaped:true,value:2+(horizon-i)/horizon};
 }
 return {escaped:false,value:sum/(horizon-burn)};
}
function choose(c,r,rule){
 if(!rules.includes(rule))throw Error('Unknown regeneration rule');
 let best=null;
 for(let i=0;i<directions;i++){
  const angle=2*Math.PI*i/directions,eta=[r*Math.cos(angle),r*Math.sin(angle)],next=[c[0]+eta[0],c[1]+eta[1]],s=score(...next);
  const objective=rule==='contraction'?s.value:rule==='expansion'?-s.value:s.escaped?100+s.value:Math.abs(s.value);
  if(!best||objective<best.objective)best={next,eta,angle,score:s.value,escaped:s.escaped,objective};
 }
 return best;
}
function frames(start=[-1,0],count=11){
 let points=rules.map(()=>start.slice());const result=[];
 for(let g=0;g<count;g++){
  const radius=initialRadius*shrink**g;
  const tracks=rules.map((rule,i)=>({rule,c:points[i].slice(),...choose(points[i],radius,rule)}));
  result.push({generation:g,radius,horizon,tracks,at:tracks[0].c.slice(),fixed:[0,0],width:4.2,iterations:horizon,label:'Regeneration '+g});
  points=tracks.map(t=>t.next);
 }
 return result;
}
let active=false,cache=null,overview=null,last=null;
function activate(){active=true;}
function deactivate(){active=false;cache=null;last=null;}
function status(){return {active,generation:last?.generation??null,tracks:last?.tracks??null};}
function raster(w,h,pixel){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const color=pixel(x,y);im.data.set([...color,255],4*(y*w+x));}
 ctx.putImageData(im,0,0);return canvas;
}
function escape(x,y,re,im){
 for(let i=0;i<horizon;i++){const a=x*x-y*y+re;y=2*x*y+im;x=a;if(x*x+y*y>4)return i+1;}
 return 0;
}
function escapeColor(n){return n?[14+Math.min(110,n*3),24+Math.min(155,n*4),48+Math.min(190,n*5)]:[7,11,21];}
function fieldColor(s){
 if(s.escaped)return [23,54,102];
 const v=Math.tanh(s.value*2);
 return v<0?[Math.round(90-160*v),Math.round(88-85*v),48]:[Math.round(90-48*v),Math.round(88+70*v),Math.round(90+150*v)];
}
function build(frame){
 if(!overview)overview=raster(180,140,(x,y)=>escapeColor(escape(0,0,-2.4+3.4*x/179,1.4-2.8*y/139)));
 return frame.tracks.map(t=>({
  local:raster(80,80,(x,y)=>fieldColor(score(t.c[0]+frame.radius*(2*x/79-1),t.c[1]+frame.radius*(1-2*y/79)))),
  julia:raster(110,110,(x,y)=>escapeColor(escape(4.2*(x/109-.5),4.2*(.5-y/109),...t.c)))
 }));
}
function draw(g,c,W,H,dpr){
 if(!active||c.fractal!=='julia')return false;
 const scene=globalThis.ScenarioEngine.scenarios.find(s=>s.regeneration);
 const frame=scene.frames.find(f=>f.at[0]===c.seed.re&&f.at[1]===c.seed.im);
 if(!frame)return false;
 if(!cache||cache.generation!==frame.generation)cache={generation:frame.generation,images:build(frame)};
 last=frame;
 g.save();g.fillStyle='#080d18';g.fillRect(0,0,W,H);g.scale(dpr,dpr);
 const w=W/dpr,h=H/dpr,margin=8,top=48,footer=22,rowH=(h-top-footer)/3,col=(w-2*margin-12)/3;
 if(rowH<35||col<20){g.restore();return true;}
 g.fillStyle='#fff';g.font='bold 13px system-ui';g.fillText('Regeneration '+frame.generation+' · radius '+frame.radius.toPrecision(3),margin,16);
 g.font='10px system-ui';g.fillText('Fixed orbit horizon '+horizon+' · 64 candidate directions',margin,31);
 const labels=['Mandelbrot path','Local probe','Julia at c'];labels.forEach((v,i)=>g.fillText(v,margin+i*(col+6),44,col));
 frame.tracks.forEach((t,i)=>{
  const y=top+i*rowH,s=Math.max(1,Math.min(col,rowH-35)),x0=margin,x1=margin+col+6,x2=margin+2*(col+6),cy=y+17;
  g.font='bold 11px system-ui';g.fillStyle=colors[i];g.fillText(t.rule+' · '+(t.escaped?'next escapes':'score '+t.score.toFixed(3)),margin,y+12,w-16);
  g.drawImage(overview,x0,cy,s,s);
  const map=([re,im])=>[x0+s*(re+2.4)/3.4,cy+s*(1.4-im)/2.8];
  g.save();g.beginPath();g.rect(x0,cy,s,s);g.clip();g.strokeStyle=colors[i];g.lineWidth=1.5;g.beginPath();
  scene.frames.slice(0,frame.generation+1).forEach((f,j)=>{const [a,b]=map(f.tracks[i].c);j?g.lineTo(a,b):g.moveTo(a,b);});const next=map(t.next);g.lineTo(...next);g.stroke();
  g.fillStyle='#fff';g.beginPath();g.arc(...map(t.c),2.5,0,2*Math.PI);g.fill();g.restore();
  g.drawImage(cache.images[i].local,x1,cy,s,s);g.drawImage(cache.images[i].julia,x2,cy,s,s);
  g.strokeStyle='#ffffffaa';g.beginPath();g.arc(x1+s/2,cy+s/2,s/2-1,0,2*Math.PI);g.stroke();
  const px=x1+s/2+t.eta[0]/frame.radius*s/2,py=cy+s/2-t.eta[1]/frame.radius*s/2;
  g.strokeStyle='#fff';g.beginPath();g.moveTo(x1+s/2,cy+s/2);g.lineTo(px,py);g.stroke();g.fillStyle=colors[i];g.beginPath();g.arc(px,py,3,0,2*Math.PI);g.fill();
  g.font='10px monospace';g.fillStyle='#dce5f1';g.fillText('c = '+t.c[0].toFixed(5)+(t.c[1]<0?'':' +')+t.c[1].toFixed(5)+'i',margin,cy+s+12,w-16);
 });
 g.font='10px system-ui';g.fillStyle='#c6d1e0';g.fillText('Local probe: warm = contraction · blue = expansion / escape',margin,h-7,w-16);
 g.restore();return true;
}
return {score,choose,frames,rules,activate,deactivate,status,draw};
});

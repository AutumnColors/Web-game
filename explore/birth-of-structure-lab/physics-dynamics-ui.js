'use strict';
(()=>{
 const D=PhysicsDynamics,$=id=>document.getElementById(id),canvas=$('surface'),ctx=canvas.getContext('2d'),W=canvas.width;
 const configs={
 henon:{rule:'zₜ₊₁ = zₜ² + c − a zₜ₋₁',title:'Complex slice · previous state w = 0',legend:'Cyan: forward escape · orange: backward escape · white: both · pink: projected probe. Black means unresolved at the horizon.',notes:'The full state is (z,w) ∈ ℂ². This image is only a slice with w = 0, not the entire Julia set. G± are finite-horizon approximations; their product is conserved in exact dynamics. At a = 0 the backward map is undefined. |a| = 1 preserves four-dimensional real volume.'},
 standard:{rule:'p′ = p + K sin(q),  q′ = q + p′  (mod 2π)',title:'Canonical phase space (q,p)',legend:'Each cyan point is a distinct initial condition; orange paints the history. Tap to place a single probe.',notes:'Area preserving symplectic map of a torus. The plot represents phase space rather than physical space-time.'},
 baker:{rule:'(q,p) → (2q − b, (p+b)/2),  b = ⌊2q⌋',title:'Classical baker · phase space',legend:'Cyan: current ensemble · orange: history. Tap to place a single probe.',notes:'The map stretches and contracts by reciprocal factors, with a binary branch and an invertible map away from the identified boundary.'},
 'quantum-baker':{rule:'U = Fₙ† blockdiag(Fₙ/₂, Fₙ/₂)',title:'Quantum baker · position probability through time',legend:'Horizontal: position basis · vertical: time (recent rows) · brightness: probability. Tap to move the initial basis state.',notes:'Saraceno half-integer Fourier convention. Finite-dimensional unitary map; norm is conserved. This is a quantum-chaos model, not relativistic space-time.'},
 walk:{rule:'ψ(t+1) = shift · R(θ) ψ(t)',title:'Quantum walk · probability through space and time',legend:'Horizontal: lattice position · vertical: time (recent rows) · brightness: probability. Tap to shift initial position.',notes:'Two complex components per site, unitary coin rotation and conditional nearest-neighbor shift. Central seed with bounded horizon avoids ring wraparound; the maximum propagation speed is one site per step. A suitable continuum scaling recovers Dirac-type dynamics.'}
 };
 const params={a:.12,cr:-1,ci:0,width:3.5,k:.971635,theta:.785398,n:64,layer:'both'};
 let family='henon',t=0,state,initial,history=[],timer=null,background=null,classicalProbe=null,seed=[.2,0,0,0],quantumIndex=null;
 const fmt=x=>x==null?'—':Number.isFinite(x)?(Math.abs(x)>999||Math.abs(x)>0&&Math.abs(x)<.001?x.toExponential(3):x.toFixed(5)):'overflow';
 function control(name,key,min,max,step){
  const l=document.createElement('label');l.textContent=name;const i=document.createElement('input');i.type='number';i.id=key;i.min=min;i.max=max;i.step=step;i.value=params[key];l.append(i);i.onchange=()=>{let x=i.valueAsNumber;if(!Number.isFinite(x))x=params[key];params[key]=Math.max(min,Math.min(max,x));i.value=params[key];reset();};$('controls').append(l);
 }
 function option(name,key,values){const l=document.createElement('label');l.textContent=name;const s=document.createElement('select');s.id=key;for(const [v,label] of values){const o=document.createElement('option');o.value=v;o.textContent=label;s.append(o);}s.value=params[key];s.onchange=()=>{params[key]=key==='n'?Number(s.value):s.value;reset();};l.append(s);$('controls').append(l);}
 function choose(id){
  stop();family=id;$('family').value=id;const cfg=configs[id];$('rule').textContent=cfg.rule;$('plotTitle').textContent=cfg.title;$('legend').textContent=cfg.legend;$('notes').textContent=cfg.notes;$('controls').replaceChildren();quantumIndex=null;classicalProbe=null;seed=[.2,0,0,0];
  if(id==='henon'){control('Memory a','a',-1,1,.01);control('c real','cr',-2,1,.01);control('c imaginary','ci',-1.5,1.5,.01);control('Slice width','width',.2,6,.1);option('Layer','layer',[['both','Both potentials'],['forward','Forward G+'],['backward','Backward G−']]);}
  if(id==='standard')control('Kick K','k',0,10,.01);
  if(id==='quantum-baker')option('Hilbert dimension','n',[[32,'32'],[64,'64'],[128,'128']]);
  if(id==='walk')control('Coin angle θ','theta',0,Math.PI/2,.01);
  const url=new URL(location.href);url.searchParams.set('family',id);historyReplace(url);reset();
 }
 function historyReplace(url){window.history.replaceState(null,'',url);}
 function drawHenon(){
  const side=240,img=ctx.createImageData(side,side),c=[params.cr,params.ci],a=params.a;
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   const s=[(x/(side-1)-.5)*params.width,(.5-y/(side-1))*params.width,0,0];
   const v=params.layer==='backward'?0:D.green(s,c,a),b=params.layer==='forward'?0:D.green(s,c,a,true)||0;
   const intensity=q=>Math.min(1,Math.log1p(40*q)/3);
   const f=intensity(v),g=intensity(b),i=(y*side+x)*4;
   img.data[i]=Math.min(255,15+240*g+60*f);img.data[i+1]=Math.min(255,13+210*f+110*g);img.data[i+2]=Math.min(255,24+230*f+35*g);img.data[i+3]=255;
  }
  const scratch=document.createElement('canvas');scratch.width=scratch.height=side;scratch.getContext('2d').putImageData(img,0,0);background=scratch;
 }
 function isQuantum(){return family==='walk'||family==='quantum-baker';}
 function reset(probe=null){
  stop();t=0;history=[];background=null;
  if(family==='henon'){state=seed.slice();drawHenon();}
  else if(isQuantum()){
   const n=family==='walk'?257:params.n,stride=family==='walk'?4:2;state=new Float64Array(n*stride);
   const i=family==='walk'?Math.max(96,Math.min(160,quantumIndex??128)):Math.max(0,Math.min(n-1,quantumIndex??Math.floor(n*.3)));
   if(family==='walk'){state[stride*i]=Math.SQRT1_2;state[stride*i+3]=Math.SQRT1_2;}else state[stride*i]=1;
  }else{
   const m=family==='standard'?D.TAU:1;if(probe)classicalProbe=probe;state=classicalProbe?[classicalProbe]:Array.from({length:576},(_,i)=>[((i%24+.36)/24)*m,((Math.floor(i/24)+.31)/24)*m]);
  }
  initial=state;remember();draw();
 }
 function remember(){if(family==='henon')return;if(history.length>96)history.shift();history.push(isQuantum()?D.probabilities(state,family==='walk'?4:2):state);}
 function advance(back=false){
  if(back&&(isQuantum()?t===0:t<=-96))return;
  if(family==='henon'){
   if(back&&params.a===0)return;
   const next=D.henon(state,[params.cr,params.ci],params.a,back);if(!next.every(Number.isFinite)){stop();$('clock').textContent='t = '+t+' · numerical escape limit';return;}state=next;
  }else if(family==='standard')state=state.map(s=>D.standard(s,params.k,back));
  else if(family==='baker')state=state.map(s=>D.baker(s,back));
  else if(family==='quantum-baker')state=D.quantumBaker(state,back);
  else state=D.walk(state,params.theta,back);
  t+=back?-1:1;if(back&&isQuantum()){history.pop();if(history.length===0)remember();}else remember();draw();
  if(t>=96)stop();
 }
 function stat(label,value){const d=document.createElement('div');d.className='stat';d.textContent=label;const o=document.createElement('output');o.textContent=value;d.append(o);$('stats').append(d);}
 function draw(){
  $('clock').textContent='t = '+t;$('back').disabled=(isQuantum()?t===0:t<=-96)||(family==='henon'&&params.a===0);$('next').disabled=t>=96;$('play').disabled=t>=96;$('stats').replaceChildren();ctx.fillStyle='#080e1b';ctx.fillRect(0,0,W,W);
  if(family==='henon'){
   ctx.drawImage(background,0,0,W,W);const [x,y]=state;ctx.fillStyle='#ffb8ed';if(Math.abs(x)<=params.width/2&&Math.abs(y)<=params.width/2){ctx.beginPath();ctx.arc(W*(x/params.width+.5),W*(.5-y/params.width),3,0,D.TAU);ctx.fill();}
   const c=[params.cr,params.ci],g=D.green(state,c,params.a),b=D.green(state,c,params.a,true);stat('G+ estimate',fmt(g));stat('G− estimate',b===null?'undefined':fmt(b));stat('G+ × G−',b===null?'undefined':fmt(g*b));stat('Volume factor',fmt(params.a*params.a));stat('z',fmt(x)+' , '+fmt(y));
  }else if(isQuantum()){
   const rows=history,dy=W/97;for(let i=0;i<rows.length;i++){const row=rows[i],dx=W/row.length;for(let j=0;j<row.length;j++){const v=Math.min(1,Math.sqrt(row[j]));ctx.fillStyle='rgb('+Math.round(9+80*v)+','+Math.round(15+235*v)+','+Math.round(26+220*v)+')';ctx.fillRect(j*dx,i*dy,Math.ceil(dx),Math.ceil(dy));}}
   if(family==='walk'){const origin=D.probabilities(initial,4).findIndex(x=>x>0);ctx.strokeStyle='#e9ad62';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo((origin+.5)*W/257,0);ctx.lineTo((origin+.5-t)*W/257,t*dy);ctx.moveTo((origin+.5)*W/257,0);ctx.lineTo((origin+.5+t)*W/257,t*dy);ctx.stroke();ctx.setLineDash([]);}
   stat('Total probability',fmt(D.norm(state)));stat('Norm defect',fmt(Math.abs(D.norm(state)-1)));stat('State dimension',state.length/2);
  }else{
   const max=family==='standard'?D.TAU:1;ctx.fillStyle='#e9ad6260';for(const row of history.slice(-30,-1))for(const p of row)ctx.fillRect(p[0]/max*W,(1-p[1]/max)*W,1,1);
   ctx.fillStyle='#68e3e4';for(const p of state)ctx.fillRect(p[0]/max*W,(1-p[1]/max)*W,state.length===1?5:2,state.length===1?5:2);
   stat('Area factor','1');stat('Probes',String(state.length));stat('q, p',state[0].map(fmt).join(', '));
  }
 }
 function stop(){if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='Play';}
 $('family').onchange=()=>choose($('family').value);$('reset').onclick=()=>reset();$('next').onclick=()=>advance();$('back').onclick=()=>advance(true);
 $('play').onclick=()=>{if(timer!==null){stop();return;}$('play').textContent='Pause';timer=setInterval(()=>advance(),100);};
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=Math.max(0,Math.min(.99999,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(.99999,(e.clientY-r.top)/r.height));
  if(family==='henon'){seed=[(x-.5)*params.width,(.5-y)*params.width,0,0];reset();}
  else if(isQuantum()){quantumIndex=Math.floor(x*(family==='walk'?257:params.n));reset();}
  else{const m=family==='standard'?D.TAU:1;reset([x*m,(1-y)*m]);}
 };
 const id=new URLSearchParams(location.search).get('family');choose(Object.hasOwn(configs,id)?id:'henon');
})();

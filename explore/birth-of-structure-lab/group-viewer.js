'use strict';
/* Group object adapter for the existing Lab canvas, camera, gestures and legend.
   It never enters the iteration engine: group multiplication is not a map family. */
window.GroupViewer=(()=>{
 const q=new URLSearchParams(location.hash.slice(1));
 // Group data is optional for the dynamical Lab, including offline use.
 if(!q.has('group')||!window.AtlasGroups||!window.GroupMath)return {active:()=>false};
 const meta=Object.hasOwn(AtlasGroups.byId,q.get('group'))?AtlasGroups.byId[q.get('group')]:null;
 if(!meta)return {active:()=>false};
 const modes=AtlasGroups.instruments(meta), names={geometry:'Geometry',generators:'Generators',characters:'Characters',orders:'Element orders',action:'Action'};
 let n=AtlasGroups.nOf(meta,q.get('gn')), mode=modes.includes(q.get('gi'))?q.get('gi'):modes[0], model,table=null,loadError='',points=[],edges=[],selection=null,probe=[.71,.22],landmarks=q.get('gl')!=='0',axes=q.get('ga')!=='0',readout,controls,groupName;
 const colors=['#8ab4ff','#f9b86b','#60d6b1','#c3a1f5','#f48c9c','#a4da73'];
 const fmt=x=>Number(x.toPrecision(7)).toString(), info=p=>p?.label||'', pnt=(xy,label,color=colors[0],extra={})=>({xy,label,color,...extra});
 const active=()=>true;
 const symbol=()=>meta.parameter?meta.sym[0]+String(n).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]):meta.sym;
 const title=()=>symbol()+' · Order '+AtlasGroups.order(meta,n);
 function setHome(){const b=points.reduce((a,p)=>Math.max(a,Math.abs(p.xy[0]),Math.abs(p.xy[1])),1);const span=b*2.5;Object.assign(HOME,{cx:0,cy:0,a:0,w:span*Math.max(1,Wd/Hd)}); }
 function graph(){
  const gs=model.closure(model.generators), by=new Map();
  gs.forEach((g,i)=>{const xy=GroupMath.angle(i,gs.length);by.set(g,xy);points.push(pnt(xy,g===model.e?'Identity e':'Element '+i+' · order '+model.order(g),g===model.e?colors[1]:colors[0]));});
  gs.forEach(g=>model.generators.forEach((s,k)=>edges.push({a:by.get(g),b:by.get(model.mul(g,s)),color:colors[(k+2)%colors.length],arrow:true})));
 }
 function rebuild(reset=true){
  selection=null;points=[];edges=[];
  if(meta.interactive)model=GroupMath.build(meta.id,n);
  if(mode==='geometry'){
   if(model.dimension===4){
    // Orthographic projection of the eight signed coordinate axes in R^4.
    const u=[.5,.5,.5,.5],v=[-.65,-.28,.28,.65],len=Math.hypot(...v);
    points=model.gs.map(g=>pnt([g.sign*u[g.axis],g.sign*v[g.axis]/len],(g.sign<0?'−':'')+['1','i','j','k'][g.axis],g.axis===0?colors[1]:colors[0]));
   }else{
    points=model.vertices.map((v,i)=>pnt(GroupMath.rotateProjection(v),'Vertex '+(i+1)+' · stabilizer order '+model.gs.length/model.vertices.length));
    edges=model.edges.map(([a,b])=>({a:points[a].xy,b:points[b].xy,color:colors[0]}));
    points.push(pnt([0,0],'Origin · fixed by all '+model.gs.length+' elements',colors[1]));
    if(meta.id==='dn'||meta.id==='v4'){
      const count=meta.id==='v4'?2:n;
      for(let j=0;j<count;j++){const a=GroupMath.angle(j,2*count);edges.push({a:a.map(x=>-1.3*x),b:a.map(x=>1.3*x),color:colors[2],dash:true});}
    }
   }
  }else if(mode==='generators')graph();
  else if(mode==='characters'){
   const values=meta.interactive?GroupMath.characters(meta.id,n):table?GroupMath.imported(table):[];
   points=values.map(p=>pnt(p.xy,'χ = '+(p.labels?.join(' / ')||fmt(p.xy[0])+(Math.abs(p.xy[1])>1e-9?' '+(p.xy[1]>0?'+ ':'− ')+fmt(Math.abs(p.xy[1]))+'i':''))+' · '+p.entries.length+' table entries: '+p.entries.slice(0,5).map(e=>'χ'+e.representation+' / '+e.class).join(', ')+(p.entries.length>5?' …':''),colors[0]));
  }else if(mode==='orders'){
   if(model){const groups=new Map();for(const g of model.gs){const k=model.order(g);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(g);}
    [...groups].sort((a,b)=>a[0]-b[0]).forEach(([k,gs],i)=>gs.forEach((g,j)=>{const xy=k===1?[0,0]:GroupMath.angle(j,gs.length).map(x=>x*(i+.5));points.push(pnt(xy,'Order '+k+' · '+gs.length+' elements',colors[i%colors.length]));}));
   }else if(table){points=GroupMath.importedOrders(table).map(([k,c])=>{const s=c.toString(),y=s.length-1+Math.log10(Number(s.slice(0,12))/10**(Math.min(s.length,12)-1));return pnt([k,y],'Order '+k+' · '+s+' elements',colors[0]);});}
  }else if(mode==='action'){
   const p=model.dimension===3?[...probe,0]:probe, orbit=GroupMath.action(model,p), from=GroupMath.rotateProjection(p);
   points=orbit.points.map(v=>pnt(GroupMath.rotateProjection(v),'Orbit point · '+orbit.points.length+' distinct points · stabilizer order '+orbit.stabilizer));
   points.push(pnt(from,'Selected point · orbit '+orbit.points.length+' · stabilizer '+orbit.stabilizer,colors[1]));
   edges=points.slice(0,-1).map(p=>({a:from,b:p.xy,color:'#49668c'}));
  }
  setHome();if(reset)Object.assign(view,HOME);
  dirty=false;needDraw=true;refresh();writeHash();
 }
 function legend(){
  const entries=mode==='generators'?[[colors[1],'Identity'],...model.generators.map((_,i)=>[colors[(i+2)%colors.length],'Right multiplication by generator '+(i+1)])]:mode==='geometry'?[[colors[0],model.dimension===4?'Projected quaternion units':'Vertices and edges'],[colors[1],model.dimension===4?'±1':'Symmetry center'],...(meta.id==='dn'||meta.id==='v4'?[[colors[2],'Reflection axes']]:[])]:mode==='characters'?[[colors[0],'Distinct character values']]:mode==='action'?[[colors[1],'Selected point'],[colors[0],'Orbit images']]:model?[...new Set(points.map(p=>p.label))].map((s,i)=>[colors[i%colors.length],s]):[[colors[0],'x = element order; y = log₁₀(count)']];
  LayerLegend.update($('layerLegend'),{title:names[mode],instrument:'Group · '+symbol(),entries,ramps:[],overlays:[axes?'Coordinate axes':null,landmarks?'Magnetic landmarks':null].filter(Boolean),note:mode==='generators'?'Circular layout is a display convention; directed edges encode actual multiplication.':mode==='geometry'&&model.dimension>2?'Orthographic 2D projection of a higher-dimensional representation.':mode==='characters'?'Complex character coordinates; imported algebraic values are numerical approximations. Tap a value to inspect its table entries.':mode==='action'&&model.dimension===3?'Tap a point: use (x,y,0) in the original 3D action, then project the resulting orbit.':mode==='orders'&&model?'Rings are display coordinates, not intrinsic group invariants.':undefined});
 }
 function refresh(){
  $('chipT').textContent=title();$('chipS').textContent=meta.feature+' · '+names[mode];
  document.title=symbol()+' · Universal Lab';
  if(groupName?.isConnected)groupName.textContent=title();
  if(readout?.isConnected)readout.textContent=selection?info(selection):loadError||(!meta.interactive&&!table?'Loading character table…':mode==='action'?'Tap the plane to select an orbit seed.':'Tap a landmark to inspect it.');
  legend();
 }
 function draw(g){
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#0a111c';g.fillRect(0,0,Wd,Hd);
  const line=(a,b,color,dash=false,arrow=false)=>{const [x,y]=toScreen(...a),[X,Y]=toScreen(...b);g.strokeStyle=color;g.lineWidth=DPR;g.setLineDash(dash?[5*DPR,4*DPR]:[]);g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();if(arrow){const t=Math.atan2(Y-y,X-x),h=5*DPR,px=X-5*DPR*Math.cos(t),py=Y-5*DPR*Math.sin(t);g.beginPath();g.moveTo(px-h*Math.cos(t-.5),py-h*Math.sin(t-.5));g.lineTo(px,py);g.lineTo(px-h*Math.cos(t+.5),py-h*Math.sin(t+.5));g.stroke();}};
  if(axes){const m=Math.abs(view.cx)+Math.abs(view.cy)+view.w*(1+Hd/Wd);line([-m,0],[m,0],'#37465c');line([0,-m],[0,m],'#37465c');}
  for(const e of edges)line(e.a,e.b,e.color,e.dash,e.arrow);
  g.setLineDash([]);if(landmarks||mode!=='geometry')for(const p of points){const [x,y]=toScreen(...p.xy);if(x<-10||x>Wd+10||y<-10||y>Hd+10)continue;g.beginPath();g.fillStyle=p.color;g.arc(x,y,(p===selection?6:3.5)*DPR,0,TAU);g.fill();if(p===selection){g.strokeStyle='#fff';g.lineWidth=DPR;g.stroke();}}
  needDraw=false;
 }
 function pick(px,py){
  if(mode==='action'){probe=toWorld(px,py);rebuild(false);selection=points.at(-1);}
  else{let best=16*DPR;selection=null;if(landmarks||mode!=='geometry')for(const p of points){const [x,y]=toScreen(...p.xy),d=Math.hypot(x-px,y-py);if(d<best){best=d;selection=p;}}}
  refresh();needDraw=true;if(selection&&(!readout?.isConnected||readout.closest('#unified-panel')?.hidden))toast(info(selection));
 }
 function snap(){if(!landmarks)return;let best=8*DPR,hit=null;for(const p of points){const d=Math.hypot(p.xy[0]-view.cx,p.xy[1]-view.cy)*Wd/view.w;if(d<best){best=d;hit=p;}}if(hit){selection=hit;[view.cx,view.cy]=selection.xy;refresh();needDraw=true;}}
 function hash(){const h=new URLSearchParams({group:meta.id,gi:mode,x:view.cx,y:view.cy,w:view.w,r:view.a,gl:+landmarks,ga:+axes});if(meta.parameter)h.set('gn',n);return '#'+h;}
 function setMode(value){if(!modes.includes(value))return;mode=value;rebuild();if(controls?.isConnected)controls.value=mode;}
 function back(){if(history.state?.labFromAtlas===true)history.back();else location.href='../mathematical-atlas/#cat=groups';}
 function picture(){
  draw(ctx);
  cv.toBlob(blob=>{if(!blob){toast('Could not capture picture');return;}const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=meta.id+(meta.parameter?'-'+n:'')+'-'+mode+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);},'image/png');
 }
 function mount(k,actions,action,close,mountCoordinateJump){
  const node=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  if(k==='layers'){
   groupName=node('strong',title());actions.append(groupName);
   const label=node('label','Layer');controls=node('select');controls.id='group-instrument';controls.setAttribute('aria-label','Group layer');
   for(const m of modes){const opt=node('option',names[m]);opt.value=m;controls.append(opt);}
   controls.value=mode;controls.onchange=()=>setMode(controls.value);label.append(controls);actions.append(label);
   if(meta.parameter){const l=node('label','Group parameter n'),input=node('input');input.type='number';input.min=2;input.max=32;input.step=1;input.value=n;input.setAttribute('aria-label','Group parameter n');input.onchange=()=>{n=AtlasGroups.nOf(meta,input.value);input.value=n;rebuild();};l.append(input);actions.append(l);}
   const overlays=node('details');overlays.open=true;overlays.append(node('summary','Independent overlays'));
   for(const [label,value,fn] of [['Axes',axes,v=>axes=v],['Landmarks',landmarks,v=>landmarks=v]]){const l=node('label'),c=node('input');c.type='checkbox';c.checked=value;c.onchange=()=>{fn(c.checked);needDraw=true;refresh();writeHash();};l.append(c,label);overlays.append(l);}
   actions.append(overlays);
   const desc=node('small',[meta.feature,meta.relations,meta.note].filter(Boolean).join(' · '));actions.append(desc);
   readout=node('small');readout.id='group-readout';readout.setAttribute('role','status');actions.append(readout);refresh();
  }
  if(k==='navigation'){
   mountCoordinateJump(actions,{value:view.cx+', '+view.cy,help:'Cartesian coordinates in the group representation.',go:(coordinate,width)=>{const p=parseC(coordinate),w=width.trim()===''?view.w:Number(width);if(!p||!Number.isFinite(w)||w<=0)return 'Enter a valid complex coordinate and positive width.';Object.assign(view,{cx:p.re,cy:p.im,w,a:0});clampView();needDraw=true;writeHash();return null;}});
   action('Reset view',()=>{Object.assign(view,HOME);needDraw=true;writeHash();close();});
   action('Copy link',()=>navigator.clipboard.writeText(new URL(hash(),location.href).href).then(()=>toast('Copied link')).catch(()=>toast('Could not copy link')));
   action('Back to Atlas',()=>{close();back();});
   action('☆ Favorite group',async()=>{try{const id='group:'+meta.id;await AtlasStore.setFavorite(id,!AtlasStore.favorite(id));syncStar();}catch(e){toast(e.message);}});
   const star=actions.lastElementChild;star.setAttribute('aria-label','Favorite group');
   const syncStar=()=>{const on=AtlasStore.favorite('group:'+meta.id);star.textContent=on?'★ Favorite group':'☆ Favorite group';star.setAttribute('aria-pressed',String(on));};
   if(window.AtlasStore)AtlasStore.open().then(syncStar).catch(()=>{star.disabled=true;});else star.disabled=true;
  }
 }
 function boot(){
  document.body.classList.add('group-object');$('cfg').classList.remove('on');started=true;cfg.clean=false;
  const style=document.createElement('style');style.textContent='body.group-object #cfg,body.group-object #experiment,body.group-object #pop,body.group-object #zoomLimitMarker{display:none!important}';document.head.append(style);
  new ResizeObserver(()=>{if(Math.round(cv.clientWidth*DPR)!==Wd||Math.round(cv.clientHeight*DPR)!==Hd)resize();}).observe(cv);
  rebuild();resize();setHome();Object.assign(view,HOME);
  if(meta.interactive&&['x','y','w'].every(k=>q.has(k)&&Number.isFinite(+q.get(k)))&&+q.get('w')>0){Object.assign(view,{cx:+q.get('x'),cy:+q.get('y'),w:+q.get('w'),a:Number.isFinite(+q.get('r'))?+q.get('r'):0});clampView();}
  needDraw=true;
  if(!meta.interactive)fetch('../simple-groups/chartables/'+meta.table+'.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(t=>{table=t;rebuild();if(q.has('w')&&Number.isFinite(+q.get('w'))&&+q.get('w')>0&&Number.isFinite(+q.get('x'))&&Number.isFinite(+q.get('y'))){Object.assign(view,{cx:+q.get('x'),cy:+q.get('y'),w:+q.get('w'),a:Number.isFinite(+q.get('r'))?+q.get('r'):0});clampView();needDraw=true;}}).catch(e=>{loadError='Character table unavailable: '+e.message;refresh();});
 }
 return {active,boot,mount,picture,back,draw,pick,snap,hash,legend,setHome,meta,get mode(){return mode;},get points(){return points;},get model(){return model;}};
})();

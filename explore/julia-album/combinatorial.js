'use strict';
(() => {
 const $=id=>document.getElementById(id);
 const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e;};
 const link=(label,href)=>{const a=el('a',label);a.href=href;return a;};
 const fmt=z=>z.re+(z.im<0?' − ':' + ')+Math.abs(z.im)+'i';
 const labLink=r=>'../birth-of-structure-lab/#f=julia&jp=2&c='+r.c.re+','+r.c.im+'&m=escape&x=0&y=0&w='+r.view.w+'&r=0&it='+r.iterations+'&R='+r.escapeRadius;
 const image=r=>{const img=el('img');img.src=r.image;img.alt=r.title+' Julia set';img.loading='lazy';return img;};
 let records=[],loaded=false;
 function switchCollection(comb){
  $('accCollection').hidden=comb;$('combCollection').hidden=!comb;
  $('accTab').setAttribute('aria-pressed',String(!comb));$('combTab').setAttribute('aria-pressed',String(comb));
  const url=new URL(location.href);if(comb)url.searchParams.set('collection','combinatorics');else url.searchParams.delete('collection');history.replaceState(null,'',url);
  if(comb&&!loaded)load();
 }
 $('accTab').onclick=()=>switchCollection(false);$('combTab').onclick=()=>switchCollection(true);
 $('combClose').onclick=()=>$('combDetail').close();
 $('combGrouping').onchange=render;
 function treeDiagram(h){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 320 190');svg.setAttribute('class','comb-tree');svg.setAttribute('role','img');svg.setAttribute('aria-label','Abstract Hubbard tree; numbered vertices are critical orbit points');
  const add=(tag,attrs,label)=>{const e=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(label!==undefined)e.textContent=label;svg.append(e);return e;};
  const root=h.vertices.reduce((a,b)=>b.valency>a.valency?b:a).id, pos=new Map(), children=(i,parent)=>h.edges.filter(e=>e.includes(i)).map(e=>e.find(v=>v!==i)).filter(v=>v!==parent);
  let leaf=0,maxDepth=0;
  function visit(i,parent,depth){maxDepth=Math.max(depth,maxDepth);const kids=children(i,parent),x=kids.length?kids.map(k=>visit(k,i,depth+1)).reduce((a,b)=>a+b,0)/kids.length:leaf++;pos.set(i,[x,depth]);return x;}
  visit(root,-1,0);
  for(const [id,[x,y]] of pos)pos.set(id,[leaf===1?160:30+x*260/(leaf-1),maxDepth===0?95:24+y*132/maxDepth]);
  for(const [i,j] of h.edges){const [x1,y1]=pos.get(i),[x2,y2]=pos.get(j);add('line',{x1,y1,x2,y2});}
  for(const v of h.vertices){const [x,y]=pos.get(v.id);add('circle',{cx:x,cy:y,r:12,class:v.criticalIndex!==null?'critical':''});add('text',{x,y:y+4,'text-anchor':'middle'},v.criticalIndex===null?'B'+(v.id-h.vertices.filter(q=>q.criticalIndex!==null).length+1):String(v.criticalIndex));}
  return svg;
 }
 function rotationDiagram(cycle,vertex,names){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 220 210');svg.setAttribute('class','comb-tree');svg.setAttribute('role','img');svg.setAttribute('aria-label','Counterclockwise branch order and return rotation '+cycle.rotation);
  function add(tag,attrs,label){const e=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(label!==undefined)e.textContent=label;svg.append(e);}
  const n=vertex.cyclicOrder.length,step=Number(cycle.rotation.split('/')[0]),point=(i,r)=>[110+r*Math.cos(Math.PI/2+2*Math.PI*i/n),96-r*Math.sin(Math.PI/2+2*Math.PI*i/n)];
  for(let i=0;i<n;i++){const [x,y]=point(i,61);add('line',{x1:110,y1:96,x2:x,y2:y});add('circle',{cx:x,cy:y,r:11});add('text',{x,y:y+4,'text-anchor':'middle'},names(vertex.cyclicOrder[i]));}
  add('circle',{cx:110,cy:96,r:12});add('text',{x:110,y:100,'text-anchor':'middle'},names(vertex.vertex));
  const [x1,y1]=point(0,82),[x2,y2]=point(step,82);add('path',{d:'M '+x1+' '+y1+' A 82 82 0 '+(step>n/2?1:0)+' 0 '+x2+' '+y2,fill:'none',stroke:'#e6b777','stroke-width':2.5});
  const a=Math.PI/2+2*Math.PI*step/n,dx=-Math.sin(a),dy=-Math.cos(a);add('path',{d:'M '+(x2-9*dx+5*dy)+' '+(y2-9*dy-5*dx)+' L '+x2+' '+y2+' L '+(x2-9*dx-5*dy)+' '+(y2-9*dy+5*dx),stroke:'#e6b777','stroke-width':2.5,fill:'none'});
  add('text',{x:110,y:196,'text-anchor':'middle'},vertex.preperiod?'Preperiod '+vertex.preperiod+' · inherited order':'Return rotation '+cycle.rotation);return svg;
 }
 function detail(group){
  $('combDetailTitle').textContent=group.length===1?group[0].title:group.length+' specimens · period '+group[0].period;
  const body=$('combDetailBody');body.replaceChildren();
  for(const r of group){
   const a=el('article'),dl=el('dl');a.append(el('h3',r.title),image(r));
   const fields=[['Parameter c',fmt(r.c)],['Exact period',r.period],['Characteristic rays',r.period===1?'0 (main cardioid root)':r.characteristicRays.numerators.map(n=>n+'/'+r.characteristicRays.denominator).join(', ')],['Binary words',r.binaryWords.join(', ')],['Kneading',r.kneading],['Reflection family',r.reflectionId],['Abstract family',r.abstractFamily],['Planar family',r.planarFamily],['Branch return rotation',r.branchCycles.map(b=>b.rotation+' (period '+b.period+')').join(', ')||'None'],['Branch valencies',r.tree.branchValencies.join(', ')||'None'],['Ancestry route',r.ancestryRoute],['Tuning',r.ancestry.length?r.ancestry.map(a=>'period '+a.parentPeriod+' · '+(a.rotation||'primitive factor '+a.factorId)).join(' → '):'Primitive / main center'],['Return residual',r.residual.toExponential(2)]];
   for(const [k,v] of fields)dl.append(el('dt',k),el('dd',String(v)));
   if(window.AlbumSelect)a.append(AlbumSelect.button('comb:'+r.id));
   a.append(dl,AlbumSelect.bindLink(link('Open in Universal Lab ↗',labLink(r)),'comb:'+r.id),el('h3','Abstract Hubbard tree'),treeDiagram(r.tree),el('p','Orange: numbered orbit vertices (0 is critical point). B: branch vertices. Edges are combinatorial, not straight segments in the Julia set. Planar cyclic order is not drawn.','comb-note'));
   const names=i=>r.tree.vertices[i].criticalIndex===null?'B'+(i-r.period+1):String(i);
   a.append(el('p','Vertex action: '+r.tree.vertices.map(v=>names(v.id)+' → '+names(v.image)).join(' · '),'comb-note'));
   for(const cycle of r.branchCycles)for(const v of cycle.vertices)a.append(...(v.preperiod?[]:[rotationDiagram(cycle,v,names)]),el('p',names(v.vertex)+' · counterclockwise arms: '+v.cyclicOrder.map(names).join(' → ')+(v.preperiod?' · enters periodic branch orbit after '+v.preperiod+' iterations':' · return rotation '+cycle.rotation),'comb-note'));
   const orbit=el('details');orbit.append(el('summary','Critical orbit coordinates'),el('pre',r.orbit.map((z,i)=>i+': '+fmt(z)).join('\n')));a.append(orbit);body.append(a);
  }
  $('combDetail').showModal();
 }
 function render(){
  if(!loaded)return;
  const grid=$('combGrid');grid.replaceChildren();let total=0;
  for(const p of [...new Set(records.map(r=>r.period))]){
   const groups=new Map(),mode=$('combGrouping').value;
   for(const r of records.filter(r=>r.period===p)){const k=mode==='topologicalShape'||mode==='branchValencies'?JSON.stringify(r.tree[mode]):r[mode];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
   total+=groups.size;grid.append(el('h2','Period '+p+' · '+groups.size+' '+(groups.size===1?'group':'groups')));
   const row=el('div',undefined,'comb-grid');for(const members of groups.values()){
    const r=members[0],card=el('div',undefined,'comb-card'),button=el('button');button.type='button';button.onclick=()=>detail(members);button.append(image(r),el('span',r.title+(members.length>1?' + '+(members.length-1):'')+' · '+r.kneading,'comb-label'));card.append(button,AlbumSelect.bindLink(link('Universal Lab ↗',labLink(r)),'comb:'+r.id));if(window.AlbumSelect&&members.length===1)card.append(AlbumSelect.button('comb:'+r.id));row.append(card);
   }grid.append(row);
  }
  $('combStatus').textContent=records.length+' specimens · '+total+' groups within periods';
 }
 async function load(){try{const res=await fetch('combinatorial.json');if(!res.ok)throw Error('HTTP '+res.status);const data=await res.json();records=data.records;loaded=true;render();}catch(e){$('combStatus').textContent='Dictionary unavailable: '+e.message;}}
 if(new URLSearchParams(location.search).get('collection')==='combinatorics')switchCollection(true);
})();

import {loadGallery,replaySystem} from '../../shared/universality/polynomial-gallery.mjs';
const $=id=>document.getElementById(id),RF=window.UniversalityReturnFamily,R=window.FieldRaster;
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const link=(text,href,cls)=>{const e=element('a',text,cls);e.href=href;return e;};
function portrait(canvas,entry){
 const model=RF.make(replaySystem(entry)),N=120,values=new Float32Array(N*N);
 canvas.width=canvas.height=N;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const [re,im]=R.coordinates({cx:0,cy:0,w:entry.width},N,N,x,y);
  values[y*N+x]=model.step({re,im}).v.re;
 }
 R.paint(canvas,values,{style:'signed',gain:.4});
}
function card(entry){
 const article=element('article');article.dataset.polynomial=entry.id;
 const canvas=element('canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Signed real field of '+entry.title);portrait(canvas,entry);
 const body=element('div',undefined,'body');
 body.append(element('h3',entry.title),element('div',entry.formula,'formula'),element('div','Degree '+entry.degree+' · width '+entry.width+' · '+(entry.normalization==='return'?'measured return':'fixed scale'),'meta'),element('p',entry.description));
 const details=element('details');details.append(element('summary','Coefficients'),element('pre',entry.coefficients.map(([r,i])=>i?r+':'+i:String(r)).join(', ')));body.append(details);
 const address=new URLSearchParams({renorm:JSON.stringify(replaySystem(entry))});
 const actions=element('div',undefined,'actions');
 const native=window.FamilyKernels.hashFor('general',{coeff:entry.coefficients,active:entry.active},{view:{cx:0,cy:0,w:entry.width},layer:'escape'});
 actions.append(link('Renormalize & edit ↗','../birth-of-structure-lab/?'+address),link('Open Julia geometry ↗','../birth-of-structure-lab/#'+native,'secondary'));
 body.append(actions);article.append(canvas,body);return article;
}
try{
 const entries=await loadGallery(),root=$('gallery'),groups=new Map();
 for(const e of entries){
  let group=groups.get(e.group);
  if(!group){
   const section=element('section'),grid=element('div',undefined,'grid');section.append(element('h2',e.group),grid);root.append(section);
   group={section,grid};groups.set(e.group,group);$('collection').add(new Option(e.group,e.group));
  }
  group.grid.append(card(e));
 }
 function filter(){
  const q=$('search').value.trim().toLowerCase(),collection=$('collection').value;let count=0;
  for(const [name,{section,grid}] of groups){
   let visible=0;
   for(const article of grid.children){
    const e=entries.find(x=>x.id===article.dataset.polynomial);
    article.hidden=!!collection&&collection!==name||!!q&&!(e.title+' '+e.formula+' '+e.description).toLowerCase().includes(q);
    if(!article.hidden)visible++;
   }
   section.hidden=visible===0;count+=visible;
  }
  $('status').textContent=count+' of '+entries.length+' polynomials';
 }
 $('collection').onchange=$('search').oninput=filter;filter();
}catch(e){$('status').textContent='Could not load polynomial gallery: '+e.message;}

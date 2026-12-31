(()=>{
'use strict';
const F=ExperimentFormat,main=document.getElementById('main');
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(label,action)=>{const b=make('button',label);b.type='button';b.onclick=action;return b;};
let catalog,serial=0;
function route(){const p=new URLSearchParams(location.search);return {id:p.get('id'),step:Number(p.get('step')||1)-1};}
function url(id,step=0){return '?'+new URLSearchParams({id,step:String(step+1)});}
function go(id,step){history.pushState(null,'',url(id,step));render();}
function fail(message){main.replaceChildren(make('h1','Experiment unavailable'),make('p',message,'error'));}
function render(){
 const token=++serial, r=route();
 main.replaceChildren();
 if(!r.id){
  document.title='Experiments · Universal Lab';
  main.append(make('h1','Experiments'),make('p','Quick mathematical tests and guided investigations using the existing viewers.'));
  const list=make('div',undefined,'catalog');
  for(const e of catalog.experiments){
   const a=make('a',undefined,'card');a.href=url(e.id);
   a.append(make('h2',e.title),make('p',e.question),make('small',e.steps.length===1?'One step':e.steps.length+' steps'));list.append(a);
  }
  main.append(list);return;
 }
 const e=catalog.experiments.find(x=>x.id===r.id);
 if(!e||!Number.isSafeInteger(r.step)||r.step<0||r.step>=e.steps.length)return fail('Unknown experiment or step. Return to Experiments to choose an available investigation.');
 const s=e.steps[r.step];document.title=e.title+' · Experiments';
 main.append(make('h1',e.title));
 const nav=make('nav',undefined,'nav');nav.setAttribute('aria-label','Tutorial steps');
 nav.append(make('span','Step '+(r.step+1)+' / '+e.steps.length,'count'));
 const prev=button('Previous',()=>go(e.id,r.step-1)),next=button('Next',()=>go(e.id,r.step+1));
 prev.disabled=r.step===0;next.disabled=r.step===e.steps.length-1;
 nav.append(prev,next,button('Reset step',()=>render()));main.append(nav,make('h2',s.title),make('p',s.instruction,'instruction'));
 if(s.missing)main.append(make('p','Missing capability: '+s.missing,'error'));
 const slots=new Map(), grid=make('div',undefined,'views'),count=(s.views||[]).length;
 grid.style.setProperty('--count',count||1);grid.dataset.count=count;
 let syncControl=()=>{};
 for(const v of s.views||[]){
  const card=make('section',undefined,'view'),title=make('div',undefined,'view-head'),a=make('a','Open viewer ↗');
  a.href=F.viewerURL(v).replace('?embed=1&experiment=1','');a.target='_blank';a.rel='noopener';
  title.append(make('strong',v.title),a);card.append(title);
  const status=make('p','Loading native viewer…','status');status.setAttribute('role','status');card.append(status);
  const frame=make('iframe');frame.title=v.title;frame.allowFullscreen=true;
  const slot={v,frame,status,ready:false};slots.set(v.id,slot);
  const error=message=>{slot.ready=false;status.textContent=message;status.classList.add('error');frame.hidden=true;syncControl();};
  const timer=setTimeout(()=>{if(token===serial&&!slot.ready)error('Native viewer did not become ready. Use Open viewer to inspect it directly.');},20000);
  frame.addEventListener('load',()=>{
   if(token!==serial)return;
   clearTimeout(timer);
   try{
    if(v.engine==='native'){
     if(v.requires?.length)return error('No capability resolver is exposed for this native viewer: '+v.requires.join(', ')+'.');
     if(frame.contentWindow.location.pathname!==new URL(v.url,location.origin).pathname)return error('Native viewer redirected away from its configured route.');
     if(!frame.contentDocument||/^(404|Error response)/i.test(frame.contentDocument.title))return error('Native viewer route was not found.');
    }else{
     const bridge=frame.contentWindow.ExperimentViewer;
     if(!bridge)return error('The native Lab did not expose its experiment adapter.');
     const problems=bridge.check('#'+v.hash.replace(/^#/,''),v.requires||[]);
     if(problems.length)return error(problems.join(' '));
    }
    slot.ready=true;frame.hidden=false;status.textContent='';status.classList.remove('error');syncControl();
   }catch(err){error('Viewer could not initialize: '+err.message);}
  });
  frame.src=F.viewerURL(v);card.append(frame);grid.append(card);
 }
 if(s.control){
  const c=s.control,box=make('div',undefined,'control'),lab=make('label',c.label),val=make('output'),range=make('input'),status=make('p','Waiting for native viewer…','status');
  range.id='experiment-slider';range.type='range';range.min=c.min;range.max=c.max;range.step=c.step;range.value=c.initial;range.disabled=true;lab.htmlFor=range.id;
  val.htmlFor=range.id;status.setAttribute('role','status');
  let zero=false,ready=false;
  const display=()=>{const value=F.controlValue(c,Number(range.value),zero);val.textContent=Number(value.toPrecision(6)).toString();};
  const sameValue=(a,b)=>{if(a===null||b===null)return false;const A=a.split(',').map(Number),B=b.split(',').map(Number);return A.length===B.length&&A.every((x,i)=>Number.isFinite(x)&&Math.abs(x-B[i])<=1e-12*Math.max(Math.abs(x),Math.abs(B[i]),1e-12));};
  const change=()=>{
   if(!ready)return;
   try{
    const value=F.controlValue(c,Number(range.value),zero),pending=[];
    for(const t of c.targets){
     const slot=slots.get(t.view),api=slot.frame.contentWindow.ExperimentViewer;
     const current=api.hash(),expected=new URLSearchParams(slot.v.hash.replace(/^#/,'')).get('f');
     if(new URLSearchParams(current.slice(1).replace(/\+/g,'%2B')).get('f')!==expected)throw Error('Target viewer changed family; reset the step to restore the experiment.');
     const hash=F.parameterHash(current,t,value);
     api.prepare(hash,slot.v.requires||[]);pending.push({api,hash,slot,t});
    }
    for(const {api,hash,slot,t} of pending){
     const actual=api.apply(hash,slot.v.requires||[]),key=t.key;
     if(!sameValue(new URLSearchParams(actual.slice(1).replace(/\+/g,'%2B')).get(key),new URLSearchParams(hash.slice(1)).get(key)))throw Error('Native viewer did not accept parameter '+key+' at this value.');
    }
    status.textContent='';status.classList.remove('error');
   }catch(err){status.textContent=err.message;status.classList.add('error');}
  };
  const z=c.zero?button('Exact zero',()=>{zero=!zero;range.disabled=zero||!ready;z.textContent=zero?'Restore value':'Exact zero';z.setAttribute('aria-pressed',String(zero));display();change();}):null;
  if(z){z.disabled=true;z.setAttribute('aria-pressed','false');}
  range.oninput=display;range.onchange=change;display();
  box.append(lab,val,range);if(z)box.append(z);box.append(status);main.append(box);
  syncControl=()=>{
   const wasReady=ready;
   ready=c.targets.every(t=>slots.get(t.view)?.ready);
   range.disabled=!ready||zero;if(z)z.disabled=!ready;
   status.textContent=ready?'':'Waiting for supported native viewers.';
   if(ready&&!wasReady)change();
  };
 }
 main.append(grid);
 if(s.observe){const detail=make('details');detail.append(make('summary','What to look for'),make('p',s.observe));main.append(detail);}
 syncControl();
}
window.addEventListener('popstate',()=>{if(catalog)render();});
fetch('catalog.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Catalog request failed ('+r.status+')');return r.json();}).then(raw=>{catalog=F.validateCatalog(raw);render();}).catch(e=>fail(e.message));
})();

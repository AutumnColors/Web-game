/* Thin UI adapter for embedded experiments. Calls the Lab's own link parser,
   capability service, and public add-on facade. Never changes an engine. */
(()=>{
'use strict';
if(window.parent===window||new URLSearchParams(location.search).get('experiment')!=='1')return;
const params=h=>new URLSearchParams(h.replace(/^#/,'').replace(/\+/g,'%2B'));
function assess(hash,requires=[]){
 const p=params(hash);
 if(p.has('group')){
  const meta=Object.hasOwn(AtlasGroups.byId,p.get('group'))&&AtlasGroups.byId[p.get('group')];
  if(!meta||!window.GroupViewer?.active())return ['Unknown or unavailable group '+p.get('group')+'.'];
  const problems=[];
  if(p.has('gi')&&!AtlasGroups.instruments(meta).includes(p.get('gi')))problems.push('Instrument '+p.get('gi')+' is unavailable for this group.');
  if(p.has('gn')&&String(AtlasGroups.nOf(meta,p.get('gn')))!==p.get('gn'))problems.push('Group size is not supported.');
  if(requires.length)problems.push('Group views use their own instrument registry, not Lab layer/overlay/tool IDs.');
  return problems;
 }
 const decoded=readHash(hash);
 if(!decoded)return ['Unknown Lab family '+p.get('f')+'.'];
 const c=decoded.c, problems=[];
 const requested=[...new Set([...(p.has('m')?['layer:'+p.get('m')]:[]),...requires])];
 for(const id of requested){
  const check=Capabilities.resolve(c,id,{started:true,modular:false,expedition:false,recording:false,reference:window.YoccozPuzzleMath?.C});
  if(check.status==='unavailable')problems.push(id+': '+check.reason);
 }
 if(p.has('m')&&c.mode!==p.get('m'))problems.push('Requested layer '+p.get('m')+' was normalized to '+c.mode+' by the viewer.');
 return problems;
}
function check(hash,requires){
 const errors=assess(hash,requires);
 const p=params(hash);
 if(p.has('f')&&!errors.length&&(!window.FractalLab||FractalLab.cfg.fractal!==p.get('f')||p.has('m')&&FractalLab.cfg.mode!==p.get('m')))errors.push('Viewer did not restore the requested family/layer.');
 return errors;
}
function prepare(hash,requires){
 const errors=assess(hash,requires);
 if(errors.length)throw Error(errors.join(' '));
 return readHash(hash);
}
function apply(hash,requires){
 const next=prepare(hash,requires);
 if(!next)throw Error('Only dynamical Lab configurations support parameter sliders.');
 const camera={...FractalLab.view};
 FractalLab.apply(next.c,camera);
 const errors=check(hash,requires);
 if(errors.length)throw Error(errors.join(' '));
 return currentLinkHash();
}
window.ExperimentViewer=Object.freeze({check,prepare,apply,hash:()=>currentLinkHash()});
})();

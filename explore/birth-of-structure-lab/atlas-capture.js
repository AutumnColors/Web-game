'use strict';
/* Picture panel → Save to Atlas: the object on screen (or the family, when no point is selected), this exact view and its picture. */
(()=>{
 const button=document.getElementById('capAtlasSave'),open=document.getElementById('capAtlasOpen');let current=null,point=null,config=null,name='';
 const label='Save to Atlas';
 window.AtlasCapture={sync(value){if(value!==current){current=value;point=pin?{re:pin.re,im:pin.im}:null;config=clone(cfg);name=eng.name;button.textContent=label;button.disabled=false;open.hidden=true;}}};
 async function owner(){
  const from=AtlasLinks.fromConfig(config,point),catalog=await Atlas.ready().catch(()=>null);
  if(from.coords){
   const builtin=catalog?.builtin(from.space,from.coords,from.text);
   const sameView=builtin&&(from.space!=='general'||(builtin.active??builtin.coords.coeff.length-1)===from.active)&&(from.space!=='moonshine'||JSON.stringify(Atlas.cleanContext(from.space,builtin.context))===JSON.stringify(from.context));
   const known=(sameView?builtin:null)||AtlasStore.find(from.space,from.coords,null,{text:from.text,context:from.context,active:from.active});if(known)return known.id;
   const saved=await AtlasStore.save({kind:from.space==='general'?'polynomial':'system',space:from.space,coords:from.coords,active:from.active,text:from.text,context:from.context,title:(Atlas.Spaces.byId[from.space].formula+' · '+Atlas.coordsText(from,8)).slice(0,200)});return saved.id;
  }
  if(from.lab){   // functions and constructions are built-in objects of their own
   const p=from.lab.params||{},alias={universality:p.imported?null:p.model==='unstable-h'?'poly:h':'model:'+p.model,koch:'dict:snow',tree:'lab:tree'}[from.lab.space]||(FamilyKernels.isUfp(from.lab.space)?'ufp:':'dict:')+from.lab.space,known=catalog?.get(alias);if(known)return known.id;
  }
  return from.space?'space:'+from.space:null;
 }
 button.onclick=async()=>{
  const hash=String(current?.labHash||currentLinkHash()).replace(/^#/,'');if(!config||!shots?.clean)return;
  button.disabled=true;button.textContent='Saving…';
  try{
   await AtlasStore.open();const object=await owner();
   await AtlasStore.saveView({object,title:name+' · '+(MODES.find(m=>m.v===config.mode)?.t||config.mode),hash,layer:config.mode},shots.clean);
   button.textContent='Saved ✓';open.hidden=false;open.href='../mathematical-atlas/#'+(object?new URLSearchParams({id:object}):'cat=mine');
  }catch(e){button.textContent=label;button.disabled=false;toast('Could not save: '+e.message,5000);}
 };
})();

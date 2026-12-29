'use strict';
// Use on every entry launch, including after reload; never assume a top-three slot.
async function openExpedition(page, selector) {
 const section=page.locator('#landing-expeditions');
 if(!await section.evaluate(e=>e.open))await section.locator(':scope > summary').click();
 const entry=section.locator(selector);
 await entry.waitFor({state:'attached'});
 if(!await entry.isVisible()){
  const more=page.locator('#expedition-more');
  if(await more.getAttribute('aria-expanded')!=='true')await more.click();
 }
 await entry.click();
}
// The launcher keeps its families in one collapsed list.
async function openFamilies(page){
 const list=page.locator('#all-families');
 if(!await list.evaluate(e=>e.open))await list.locator(':scope > summary').click();
}
// Coordinate gestures must be based on the displayed canvas, not a stale
// bounding box captured while a tutorial dock/header is changing size.
async function stableCanvasPoint(page,fx=.5,fy=.5){
 const handle=await page.waitForFunction(async({fx,fy})=>{
  const sample=()=>{
   const c=document.getElementById('c'),r=c.getBoundingClientRect();
   const x=r.left+r.width*fx,y=r.top+r.height*fy;
   if(!r.width||!r.height||Math.abs(r.width*DPR-Wd)>1||Math.abs(r.height*DPR-Hd)>1||
      document.elementFromPoint(x,y)!==c)return null;
   return {x,y,rect:[r.left,r.top,r.width,r.height],buffer:[Wd,Hd,DPR]};
  };
  const a=sample();
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  const b=sample();
  return a&&b&&JSON.stringify(a)===JSON.stringify(b)?b:false;
 },{fx,fy},{timeout:9000,polling:'raf'});
 try{return await handle.jsonValue();}finally{await handle.dispose();}
}
// Read the same catalog metadata and allocator as the viewer. No fixed ranks in CI.
const {readFileSync,readdirSync}=require('node:fs');
const path=require('node:path');
const {allocate}=require('./expedition-index.js');
function latestExpeditions(){
 const catalog=readFileSync(path.join(__dirname,'index.html'),'utf8').split('id="entryChoices"')[1].split('</div>')[0];
 const entries=[...catalog.matchAll(/<(?:a|button)\b[^>]*>/g)].map(([tag])=>({
  id:tag.match(/\b(?:data-expedition|id)="([^"]+)"/)?.[1],
  preferred:Number(tag.match(/data-preferred-index="(\d+)"/)?.[1]),
  added:tag.match(/data-added-at="([^"]+)"/)?.[1]
 })).filter(e=>e.id&&e.id!=='birth');
 return allocate(entries).slice(0,3).map(e=>e.id);
}
function expeditionTest(ids,name,fn){
 const selected=process.env.EXPEDITION_REGRESSION!=='latest'||ids.some(id=>latestExpeditions().includes(id));
 return require('node:test').test(process.env.EXPEDITION_REGRESSION==='latest'&&selected?'PR smoke: '+name:name,{skip:!selected},fn);
}
// Include latest tests even when normal path routing would omit their suite.
// Missing coverage fails explicitly rather than silently skipping a new expedition.
function latestSuites(){
 const ids=latestExpeditions(), covered=new Set(), suites=[];
 for(const file of readdirSync(__dirname).filter(f=>f.endsWith('.browser.test.cjs'))){
  const src=readFileSync(path.join(__dirname,file),'utf8');
  let selected=false;
  for(const [,list] of src.matchAll(/\bexpeditionTest\((\[[^\]\n]*\]),/g)){
   for(const id of JSON.parse(list))if(ids.includes(id)){covered.add(id);selected=true;}
  }
  if(selected)suites.push('explore/birth-of-structure-lab/'+file);
 }
 for(const id of ids)if(!covered.has(id))throw Error('Missing latest expedition browser test: '+id);
 return suites;
}
if(require.main===module)console.log(latestSuites().join(' '));
module.exports={openExpedition,openFamilies,stableCanvasPoint,expeditionTest,latestExpeditions,latestSuites};

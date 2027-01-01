'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), {chromium}=require('playwright');
const BASE=(process.env.ATLAS_ORIGIN||'http://127.0.0.1:8765')+'/explore/mathematical-atlas/';
async function phone(fn,options={}){
  const browser=await chromium.launch({headless:true});
  try{ const ctx=await browser.newContext({viewport:{width:360,height:780},isMobile:true,hasTouch:true,acceptDownloads:true,...options}), page=await ctx.newPage(), errors=[]; ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message))); page.on('pageerror',e=>errors.push(e.message)); await fn(page,ctx); assert.deepEqual(errors,[]); }finally{ await browser.close(); }
}
const open=async(page,hash='')=>{ await page.goto('about:blank'); await page.goto(BASE+hash,{waitUntil:'load'}); await page.waitForFunction(()=>window.AtlasApp?.ready); };
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const lab=page=>page.waitForFunction(()=>window.FractalLab?.cfg&&window.FractalLab.layers().length>0,null,{timeout:60000});

test('find Basilica, open its Julia set and its place in the Mandelbrot set',()=>phone(async page=>{
  await open(page); assert.ok(await fits(page));
  await page.locator('#q').fill('basilica'); await page.waitForFunction(()=>/^1\d objects/.test(document.getElementById('count').textContent));
  await page.locator('[data-id="system:unicritical:p2-1-2"]').click(); assert.equal(await page.locator('#page h1').innerText(),'Basilica'); assert.ok(await fits(page));
  assert.match(await page.locator('#page').innerText(),/Exact by formula/);
  // Back keeps the search
  await page.getByRole('button',{name:'← Atlas'}).click(); await page.locator('#browse').waitFor({state:'visible'}); assert.equal(await page.locator('#q').inputValue(),'basilica');
  await page.locator('[data-id="system:unicritical:p2-1-2"]').click(); await page.locator('[data-open=dyn]').click(); await lab(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.juliaPower,cfg.seed.re,cfg.seed.im]),['julia',2,-1,0]);
  await open(page,'#id=comb:p2-1-2'); await page.locator('[data-open=param]').click(); await lab(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,pin.re,pin.im]),['mandelbrot',-1,0]);
}));

test('g*, H and a construction open in the right instrument',()=>phone(async page=>{
  await open(page,'#id=poly:h'); const h=await page.locator('[data-open=model]').evaluateAll(a=>a.map(x=>x.href)); assert.ok(h.some(x=>/ku=unstable-h/.test(x)));
  await open(page,'#id=ufp:feigenbaumfp'); await page.locator('[data-open=dyn]').click(); await lab(page); assert.equal(await page.evaluate(()=>cfg.fractal),'feigenbaumfp');
  await open(page,'#cat=fractals'); await page.locator('[data-id="fractal:menger"]').click(); await page.locator('[data-open=dict]').click(); await page.waitForFunction(()=>document.getElementById('name')?.textContent==='Menger sponge');
  assert.match(await page.locator('#metrics').innerText(),/2\.726/); assert.equal(await page.locator('#count').innerText(),'22 / 22 entries');
}));

test('create a polynomial, explore it unsaved, save it, reload it, vary it, delete it',()=>phone(async page=>{
  await open(page,'#new=1&space=general'); await page.getByLabel('Paste coefficients').fill('-1, 0, 1, 0.1'); await page.getByLabel('Paste coefficients').blur();
  assert.match(await page.locator('.live').innerText(),/0\.1z³ \+ z² − 1/); assert.ok(await fits(page));
  const href=await page.locator('#explore').getAttribute('href'); assert.equal(await page.evaluate(()=>AtlasStore.list().length),0,'nothing is stored before Save');
  await page.getByLabel('Name',{exact:true}).fill('Cubic perturbation'); await page.locator('#save').click(); await page.waitForFunction(()=>document.querySelector('#page h1')?.textContent==='Cubic perturbation');
  const id=await page.evaluate(()=>new URLSearchParams(location.hash.slice(1)).get('id')); await open(page,'#id='+encodeURIComponent(id)); assert.equal(await page.locator('#page h1').innerText(),'Cubic perturbation');
  assert.equal(await page.locator('[data-open=dyn]').getAttribute('href'),href); await page.locator('[data-open=dyn]').click(); await lab(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.fk.general.coeff]),['general',[[-1,0],[0,0],[1,0],[.1,0]]]);
  await open(page,'#new=1&from='+encodeURIComponent(id)); await page.getByLabel('Coefficient a3').fill('0.2i'); await page.locator('#save').click(); await page.waitForFunction(()=>AtlasStore.list().length===2);
  assert.deepEqual(await page.evaluate(i=>AtlasStore.get(i).coords.coeff[3],id),[.1,0],'the original is untouched');
  await page.waitForFunction(()=>[...document.querySelectorAll('#page button')].some(b=>b.textContent==='Delete')); await page.getByRole('button',{name:'Delete'}).click(); await page.locator('dialog').getByRole('button',{name:'Delete'}).click(); await page.waitForFunction(()=>AtlasStore.list().length===1);
}));

test('typed digits are kept, invalid input is explained, and duplicates are pointed out',()=>phone(async page=>{
  await open(page,'#new=1&space=unicritical'); const c=page.getByLabel('Parameter c (complex)');
  await c.fill('hello'); assert.match(await page.locator('.err').innerText(),/write a number/); assert.equal(await page.locator('#save').count(),0);
  await c.fill('-1'); assert.match(await page.locator('.live').innerText(),/Already in the Atlas: Basilica/);
  await c.fill('-1.40115518909205060052'); await page.locator('#save').click(); await page.waitForFunction(()=>/−1\.40115518909205060052/.test(document.getElementById('page').innerText));
  // the built-in record is never replaced
  assert.equal(await page.evaluate(()=>AtlasApp.atlas.get('acc:d2-p2').origin),undefined);
  const href=await page.locator('[data-open=dyn]').getAttribute('href');assert.match(href, /c=-1\.40115518909205060052,0&fo=1/);
  await open(page,'#new=1&space=unicritical');await page.getByLabel('Parameter c (complex)').fill('-1.40115518909205060053');assert.doesNotMatch(await page.locator('.live').innerText(),/Already in the Atlas/);
  await page.locator('#save').click();await page.waitForFunction(()=>AtlasStore.list().length===2);
}));

test('backup: export, import into another browser, import twice, reject bad records',()=>phone(async(page,ctx)=>{
  await open(page); const data=await page.evaluate(async()=>{ const o=await AtlasStore.save({kind:'system',space:'sine',coords:{lambda:{re:1.25,im:.5}},title:'<img src=x onerror=alert(1)>'}); const c=document.createElement('canvas');c.width=c.height=4; const blob=await new Promise(r=>c.toBlob(r,'image/png')); await AtlasStore.saveView({object:o.id,title:'V',hash:'f=sine&kp=1.25,0.5'},blob); await AtlasStore.setFavorite('system:unicritical:p2-1-2',true); return AtlasStore.exportData(); });
  assert.equal(Object.keys(data.images).length,1);
  await phone(async p2=>{ await open(p2,'#cat=mine'); data.objects.push({id:'user:bad',kind:'system',space:'sine',coords:{lambda:{re:'x',im:0}}});
    await p2.locator('#mine input[type=file]').setInputFiles({name:'b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))}); await p2.getByRole('button',{name:'Add them'}).waitFor(); assert.match(await p2.locator('#mine .note').innerText(),/1 objects, 1 views and 1 favorites.*1 cannot be read/s); await p2.getByRole('button',{name:'Add them'}).click(); await p2.waitForFunction(()=>AtlasStore.list().length===1);
    assert.equal(await p2.locator('#list img[src=x]').count(),0,'names are text'); const again=await p2.evaluate(async d=>[await AtlasStore.importData(d),(await AtlasStore.image(d.views[0].id)).size>0,AtlasStore.favorite('system:unicritical:p2-1-2')],data); assert.equal(again[0].objects,0); assert.equal(again[0].existing,2); assert.deepEqual(again.slice(1),[true,true]);
    await p2.locator('#mine input[type=file]').setInputFiles({name:'x.json',mimeType:'application/json',buffer:Buffer.from('nope')}); await p2.waitForFunction(()=>/not an Atlas backup/.test(document.getElementById('toast').textContent));
  });
}));

test('without browser storage the Atlas still browses and explores',()=>phone(async page=>{
  await page.addInitScript(()=>{ Object.defineProperty(window,'indexedDB',{value:undefined}); }); await open(page); assert.ok(await page.locator('.card').count()>10);
  await page.evaluate(()=>{ location.hash='#new=1'; }); await page.locator('#explore').waitFor(); assert.ok(await page.locator('#save').isDisabled());
}));

test('when the catalogue cannot be loaded the page says so and retries',()=>phone(async page=>{
  await page.route('**/data/catalog.json',r=>r.abort()); await page.goto(BASE); await page.getByRole('button',{name:'Try again'}).waitFor(); await page.unroute('**/data/catalog.json'); await page.getByRole('button',{name:'Try again'}).click(); await page.waitForFunction(()=>window.AtlasApp?.ready);
}));

test('compare two objects side by side',()=>phone(async page=>{
  await open(page,'#id=comb:p2-1-2'); await page.getByRole('button',{name:'Compare with another'}).click(); await page.evaluate(()=>{ location.hash='#id=comb:p3-1-2'; }); await page.waitForFunction(()=>document.querySelector('#page h1').textContent==='Rabbit'); await page.getByRole('button',{name:'Compare with another'}).click();
  await page.locator('#compare-open').click(); await page.waitForFunction(()=>{ const f=[...document.querySelectorAll('iframe')]; return f.length===2&&f.every(x=>x.contentWindow.FractalLab?.cfg); },null,{timeout:60000});
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>f.contentWindow.FractalLab.cfg.seed.im>0)),[false,true]);
}));

test('landmarks and tables: nothing overflows, desktop too',async()=>{ for(const width of [360,1200])await phone(async page=>{
  await open(page,'#space=mcmullen'); assert.ok(await page.getByRole('button',{name:/computed points/}).count()); await page.getByRole('button',{name:/^\+ 3\d\d computed points/}).click(); await page.waitForFunction(()=>parseInt(document.getElementById('count').textContent)>380); await page.locator('#mode').click(); assert.ok(await page.locator('tbody tr').count()===60); assert.ok(await fits(page)); await page.locator('#more').click(); assert.equal(await page.locator('tbody tr').count(),120);
  await page.locator('tbody tr').nth(70).click(); await page.locator('#source summary').first().click(); await page.waitForFunction(()=>/verified|exact/.test(document.getElementById('source').innerText)); assert.ok(await fits(page));
},{viewport:{width,height:800},isMobile:width<600,hasTouch:width<600}); });

test('polynomial builder: start from g*, sweep, combine with H, and open exactly that polynomial',()=>phone(async page=>{
  await open(page,'#new=1&space=general'); await page.getByLabel('Start from',{exact:true}).selectOption('polynomial:g-star'); assert.equal(await page.getByLabel('Coefficient a0').inputValue(),'1');
  const g=await page.evaluate(()=>AtlasApp.atlas.get('poly:g-star').coords.coeff), h=await page.evaluate(()=>AtlasApp.atlas.get('poly:h').coords.coeff);
  await page.locator('#combine summary').click(); await page.getByLabel('Second polynomial').selectOption('polynomial:h'); await page.getByLabel('Amount').fill('0.01');
  const opened=()=>page.locator('#explore').evaluate(a=>JSON.parse(new URLSearchParams(a.href.split('#')[1]).get('kpoly'))[1]);
  let c=await opened(); assert.equal(c.length,Math.max(g.length,h.length)); for(let k=0;k<c.length;k++)assert.ok(Math.abs(c[k][0]-((g[k]?.[0]||0)+.01*(h[k]?.[0]||0)))<1e-15,'a'+k);
  // changing the amount starts again from the same polynomial; it does not pile up
  await page.getByLabel('Amount').fill('0'); c=await opened(); assert.deepEqual(c.slice(0,g.length),g);
  await page.locator('#sweep summary').click(); await page.getByLabel('Varied coefficient').selectOption('2'); await page.getByLabel('Sweep coefficient').evaluate(e=>{ e.value='500'; e.dispatchEvent(new Event('input',{bubbles:true})); });
  c=await opened(); assert.ok(Math.abs(c[2][0]-(g[2][0]+.5*Math.abs(g[2][0])))<1e-11); assert.ok(await fits(page));
  assert.match(await page.locator('[data-open=param]').innerText(),/a2/); await page.locator('#explore').click(); await lab(page); assert.equal(await page.evaluate(()=>cfg.fk.general.coeff[2][0]),c[2][0]);
}));

test('a polynomial page opens its renormalization replay',()=>phone(async page=>{
  await open(page,'#id=poly:sin-7'); await page.locator('[data-open=renorm]').click(); await page.waitForFunction(()=>window.RenormalizationStages?.status().ready); const s=await page.evaluate(()=>RenormalizationStages.status().system); assert.equal(s.d,7); assert.equal(s.normalization,'fixed'); assert.equal(s.title,'Sine · degree 7');
}));


test('Joukowsky Atlas systems open in both native planes',()=>phone(async page=>{
  await open(page,'#space=joukowski'); assert.ok(await fits(page));
  await page.locator('[data-id="system:joukowski:joukowski-plus"]').click();
  await page.locator('[data-open=dyn]').click(); await lab(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.fk.joukowski.c.re,cfg.mode]),['joukowski',-1,'fjoukbasin']);
  await open(page,'#id=fk:joukowski-plus'); await page.locator('[data-open=param]').click(); await lab(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,pin.re,pin.im,cfg.mode]),['joukowskiparam',-1,0,'fjoukportrait']);
  assert.match(await page.evaluate(()=>FamilyKernels.classifyPoint(cfg,-1,0).text),/\+1: finite attracting cycle · −1: approaches parabolic infinity/);
}));

test('Mandelbrot and Joukowsky family pages share the mobile degree launcher layout',()=>phone(async page=>{
  for(const [space,ids] of [
    ['unicritical',['param','param3','param4','param5','param6','param7','param8','dyn']],
    ['joukowski',['param','param4','param6','param8','param10','dyn']]
  ]){
    await open(page,'#id=space:'+space);
    const links=page.locator('#page .opens [data-open]');
    assert.deepEqual(await links.evaluateAll(es=>es.map(a=>a.dataset.open)),ids);
    assert.equal(await page.locator('#page .opens .primary').getAttribute('data-open'),'param');
    assert.match(await page.locator('#page [data-open=dyn]').innerText(),/^Julia set/);
    const layout=await links.evaluateAll(es=>es.map(a=>{const r=a.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width};}));
    assert.ok(layout[0].w>layout[1].w&&layout.at(-1).w>layout[1].w);
    assert.equal(layout[1].y,layout[2].y);
    assert.ok(await fits(page));
  }
  await page.locator('#page [data-open=param8]').click();await lab(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.fk.joukowski.n,cfg.mode]),['joukowskiparam',4,'fjoukportrait']);
}));

test('Featured families are removable favorites that survive reload',()=>phone(async page=>{
  const id='space:expinversion';
  await open(page,'#cat=favorites');
  await page.locator('[data-id="'+id+'"]').waitFor();
  assert.equal(await page.evaluate(()=>AtlasStore.favorite('space:joukowski')),true);
  await page.locator('[data-id="'+id+'"]').click();
  assert.match(await page.locator('[data-open=param]').getAttribute('href'),/f=expinvparam/);
  assert.match(await page.locator('[data-open=dyn]').getAttribute('href'),/f=expinversion/);
  await page.getByRole('button',{name:'★ Favorite',exact:true}).click();
  await page.waitForFunction(id=>!AtlasStore.favorite(id),id);
  await open(page,'#cat=favorites');
  assert.equal(await page.locator('[data-id="'+id+'"]').count(),0);
  await open(page,'#id='+id);
  await page.getByRole('button',{name:'☆ Favorite',exact:true}).click();
  await page.waitForFunction(id=>AtlasStore.favorite(id),id);
  await open(page,'#cat=favorites');
  await page.locator('[data-id="'+id+'"]').waitFor();
}));

test('groups open directly on the Universal Lab canvas, with shared controls and one-step return',()=>phone(async page=>{
  await open(page,'#cat=groups');
  assert.equal(await page.locator('#cats [data-cat=groups]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-id^="group:"]').count(),34);
  await page.locator('[data-id="group:a5"]').click();
  await page.getByRole('button',{name:'Layers',exact:true}).waitFor({state:'visible'});
  assert.equal(await page.locator('#cfg').isVisible(),false);
  assert.equal(await page.locator('#c').count(),1);
  assert.equal(await page.locator('#group-panel').count(),0);
  assert.equal(await page.getByRole('button',{name:'Picture',exact:true}).isVisible(),true);
  assert.equal(await page.getByRole('button',{name:'Navigation',exact:true}).isVisible(),true);
  assert.equal(await page.getByRole('button',{name:'Path Finder',exact:true}).isVisible(),false);
  assert.equal(await page.evaluate(()=>GroupViewer.model.gs.length),60);
  await page.getByRole('button',{name:'Layers',exact:true}).click();
  assert.equal(await page.locator('#group-instrument').inputValue(),'geometry');
  await page.locator('#group-instrument').selectOption('characters');
  assert.equal(await page.evaluate(()=>GroupViewer.points.length),8);
  await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('gi')==='characters');
  await page.reload();
  await page.getByRole('button',{name:'Layers',exact:true}).click();
  assert.equal(await page.locator('#group-instrument').inputValue(),'characters');
  await page.locator('#birth-end-expedition').click();
  await page.waitForFunction(()=>window.AtlasApp?.ready);
  assert.equal(await page.locator('[data-id="group:a5"]').count(),1);
  const n=page.getByLabel('Dihedral groups parameter n');
  await n.fill('5');await n.blur();
  assert.match(await page.locator('[data-id="group:dn"]').getAttribute('href'),/gn=5/);
  await page.locator('[data-id="group:dn"]').click();
  await page.getByRole('button',{name:'Layers',exact:true}).click();
  assert.equal(await page.evaluate(()=>GroupViewer.model.gs.length),10);
  assert.equal(await page.getByLabel('Group parameter n',{exact:true}).inputValue(),'5');
  await page.getByLabel('Group parameter n',{exact:true}).fill('6');await page.getByLabel('Group parameter n',{exact:true}).blur();
  assert.equal(await page.evaluate(()=>GroupViewer.model.gs.length),12);
  await page.locator('#group-instrument').selectOption('action');
  assert.equal(await page.evaluate(()=>GroupViewer.points.length),13);
  await page.getByRole('button',{name:'Navigation',exact:true}).click();
  await page.getByRole('button',{name:'Reset view',exact:true}).click();
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'Picture',exact:true}).click();
  assert.equal((await downloaded).suggestedFilename(),'dn-6-action.png');
}));

test('scalar fields open their own native geometry and comparison',()=>phone(async page=>{
  for(const [id,kind] of [['log-wave','invariant'],['log-chirp','changing']]){
    await open(page,'#id=space:'+id); await page.locator('#page .hero canvas[data-ready=true]').waitFor();
    await page.locator('[data-open=field]').click(); await page.waitForURL('**/scale-invariance.html?**');
    assert.equal(await page.locator('#field').inputValue(),kind); assert.equal(await page.locator('#projection').inputValue(),'cartesian');
    assert.equal(await page.locator('.specimen:visible').count(),1); await page.locator('#field').selectOption('both');
    assert.equal(await page.locator('.specimen:visible').count(),2); assert.ok(await fits(page));
    await page.locator('#back-link').click(); await page.waitForURL('**/mathematical-atlas/#id=space:'+id);
  }
}));

test('Non-renormalizable functions category: five additions, three references, visible landmarks and native links',()=>phone(async page=>{
  const ids=['logarithm','logsquared','logsine','logchirp','competinglogs','breathingchirp','inversechirp','exponentialchirp','scalecollision','expinversion'];
  await open(page,'#cat=non-renormalizable');
  assert.equal(await page.locator('[data-cat=non-renormalizable]').getAttribute('aria-pressed'),'true');
  assert.deepEqual(await page.locator('#list [data-id]').evaluateAll(es=>es.map(e=>e.dataset.id)),ids.map(id=>'space:'+id));
  assert.ok(await fits(page));
  for(const id of ids.slice(4,9)){
    await page.locator('[data-id="space:'+id+'"]').click();
    assert.match(await page.locator('[data-open=param]').getAttribute('href'),new RegExp('f='+id+'param'));
    assert.match(await page.locator('[data-open=dyn]').getAttribute('href'),new RegExp('f='+id+'(?:&|$)'));
    assert.equal(await page.locator('#page [data-id^="system:'+id+':"]').count(),4);
    await page.getByRole('link',{name:'Browse Non-renormalizable functions'}).click();
    await page.locator('#browse').waitFor({state:'visible'});
  }
  await page.locator('[data-id="space:competinglogs"]').click();
  await page.locator('[data-open=dyn]').click();await lab(page);
  assert.equal(await page.evaluate(()=>cfg.fractal),'competinglogs');
}));

test('Arithmetic Dynamics: one clock drives digits, Cantor, tree and quadratic on mobile',()=>phone(async page=>{
  await open(page,'#cat=arithmetic-dynamics');
  assert.equal(await page.locator('#cats [data-cat=arithmetic-dynamics]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-id="arithmetic:adding-machine"]').count(),1);
  await page.locator('[data-id="arithmetic:adding-machine"]').click();
  assert.equal(await page.locator('#page h1').innerText(),'Adding Machine');
  assert.equal(await page.locator('#am-digits').getAttribute('data-address'),'0000');
  await page.locator('#am-step').click();await page.locator('#am-jump').click();
  assert.equal(await page.locator('#am-digits').getAttribute('data-address'),'0011');
  await page.locator('#am-view').selectOption('tree');
  assert.equal(await page.locator('#am-geometry').getAttribute('data-address'),'0011');
  await page.locator('#am-step').click();
  assert.equal(await page.locator('#am-digits').getAttribute('data-address'),'0100');
  await page.locator('#am-view').selectOption('quadratic');
  assert.equal(await page.locator('#am-geometry').getAttribute('data-view'),'quadratic');
  assert.match(await page.locator('#am-note').innerText(),/Finite numerical orbit/);
  await page.locator('#am-base').selectOption('3');
  assert.equal(await page.locator('#am-view').inputValue(),'cantor');
  assert.equal(await page.locator('#am-digits').getAttribute('data-address'),'0011');
  assert.equal(await page.locator('#am-view option[value=quadratic]').isDisabled(),true);
  await page.locator('#am-depth').selectOption('5');
  assert.equal(await page.locator('#am-digits').getAttribute('data-address'),'00011');
  await page.locator('#am-back').click();
  assert.equal(await page.locator('#am-time').innerText(),'3');
  await page.locator('#am-play').click();
  await page.waitForFunction(()=>Number(document.getElementById('am-time').textContent)>3);
  await page.locator('#am-play').click();await page.locator('#am-reset').click();
  assert.equal(await page.locator('#am-digits').getAttribute('data-address'),'00000');
  assert.ok(await fits(page));
  await page.getByRole('button',{name:'← Atlas'}).click();
  assert.equal(await page.locator('#cats [data-cat=arithmetic-dynamics]').getAttribute('aria-pressed'),'true');
}));

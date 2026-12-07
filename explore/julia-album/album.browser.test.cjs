const test = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
test('mobile album opens a Julia set, saves an image and restores the capture', {timeout:120000}, async()=>{
  let options={headless:true};
  if(process.env.ALBUM_TEST_SPARTICUZ){
    const binary=require('@sparticuz/chromium').default;
    options={...options,executablePath:await binary.executablePath(),args:binary.args};
  }
  const browser=await chromium.launch(options);
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8765/explore/julia-album/');
    await page.waitForSelector('.cell');
    assert.equal(await page.locator('.cell').count(),18);
    assert.equal(await page.locator('.cover img').count(),7);
    await page.getByRole('button',{name:'Degree 2, cycle 4, center example',exact:true}).click();
    assert.match(await page.locator('#detailBody').innerText(),/Exact period 4 center/);
    await page.locator('#close').click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:'/tmp/julia-album.png',fullPage:true});
    await page.getByRole('button',{name:'Degree 2, cycle 3, 1 records',exact:true}).click();
    assert.match(await page.locator('#detailBody').innerText(),/Period tripling/);
    await page.locator('#detailBody a').first().click();
    await page.waitForFunction(()=>window.FractalLab?.cfg?.fractal==='julia'&&window.FractalLab.cfg.seed.im>0.7);
    const original=await page.evaluate(()=>({seed:FractalLab.cfg.seed,power:FractalLab.cfg.juliaPower,view:{...FractalLab.view}}));
    assert.equal(original.power,2);
    assert.equal(original.seed.im,0.7836606508052);
    await page.waitForFunction(()=>window.FractalLab?.layers().length>0,{},{timeout:60000});
    await page.getByRole('button',{name:'Picture',exact:true}).click();
    await page.waitForSelector('#cap.on',{timeout:60000});
    assert.equal(await page.locator('#capAlbum').isVisible(),true);
    assert.equal(await page.locator('#capAlbumPeriod').inputValue(),'3');
    await page.locator('#capAlbumSave').click();
    await page.waitForFunction(()=>document.getElementById('capAlbumSave').textContent==='Saved ✓');
    await page.locator('#capAlbum a').click();
    await page.waitForFunction(()=>document.getElementById('status').textContent.includes('1 personal captures'));
    await page.getByRole('button',{name:'Degree 2, cycle 3, 2 records',exact:true}).click();
    assert.equal(await page.locator('#detailBody article').count(),2);
    await page.locator('#detailBody a').first().click();
    await page.waitForFunction(()=>window.FractalLab?.cfg?.seed?.im>0.7);
    const restored=await page.evaluate(()=>({seed:FractalLab.cfg.seed,power:FractalLab.cfg.juliaPower,view:{...FractalLab.view}}));
    assert.deepEqual(restored.seed,original.seed);assert.equal(restored.power,original.power);assert.equal(restored.view.w,original.view.w);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Airplane direct link and Prepare honor the Renormalized checkbox', {timeout:120000}, async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await page.goto('http://127.0.0.1:8765/explore/julia-album/?collection=combinatorics');
    await page.evaluate(()=>AlbumSelect.ready);
    await page.evaluate(()=>AlbumSelect.select('comb:p3-3-4'));
    const checkbox=page.locator('.tray .slot.A input');
    const card=page.locator('.comb-card').filter({has:page.locator('.pick[data-ref="comb:p3-3-4"]')});
    const direct=card.locator('a');
    await checkbox.uncheck();
    assert.doesNotMatch(await direct.getAttribute('href'),/rk=/);
    await checkbox.check();
    assert.match(await direct.getAttribute('href'),/c=-1\.7798180758349913,0/);
    assert.doesNotMatch(await direct.getAttribute('href'),/rk=/);
    const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('.prepare').click()]);
    await popup.waitForFunction(()=>Math.abs(document.querySelector('iframe')?.contentWindow?.FractalLab?.cfg?.seed?.re+1.7798180758349913)<1e-13);
    assert.ok(!await popup.evaluate(()=>document.querySelector('iframe').contentWindow.FractalLab.cfg.returnMap));
    await direct.click();
    await page.waitForFunction(()=>Math.abs(window.FractalLab?.cfg?.seed?.re+1.7798180758349913)<1e-13);
    assert.ok(!await page.evaluate(()=>FractalLab.cfg.returnMap));
  }finally{await browser.close();}
});

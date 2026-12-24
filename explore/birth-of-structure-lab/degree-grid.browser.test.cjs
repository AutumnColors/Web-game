const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const assert=require('node:assert/strict'),{chromium}=require('playwright');
expeditionTest(["degree-grid-entry"],'Independent sliders change only the expected panels and preserve the camera',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.setDefaultTimeout(9000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/');
  await openExpedition(page,'#degree-grid-entry');
  const dock=page.locator('#degree-grid'),mag=dock.getByLabel('Magnitude'),angle=dock.getByLabel('Angle');
  const pixels=async()=>{
    await page.waitForFunction(()=>DegreeGrid.ready()&&!needDraw);
    return page.evaluate(()=>[0,1,2,3].map(i=>{
      const bytes=ctx.getImageData((i%2)*Wd/2,Math.floor(i/2)*Hd/2,Wd/2,Hd/2).data;
      return bytes.reduce((h,v)=>Math.imul(31,h)+v|0,0);
    }));
  };
  const initial=await pixels();
  assert.equal(new Set(initial).size,4);
  await mag.fill('2.7');
  const bottom=await pixels();
  assert.deepEqual(bottom.map((v,i)=>v!==initial[i]),[false,false,true,true]);
  await angle.fill('3.1');
  const right=await pixels();
  assert.deepEqual(right.map((v,i)=>v!==bottom[i]),[false,true,false,true]);
  await dock.getByLabel('Link sliders').check();
  await angle.fill('2.6');
  assert.equal(await mag.inputValue(),'2.6');
  await page.evaluate(()=>applyConfig(cfg,{...view,w:1.7}));
  const box=await page.locator('#c').boundingBox();
  await page.touchscreen.tap(box.x+box.width*.75,box.y+box.height*.25);
  assert.deepEqual(await page.evaluate(()=>[eng.pw,eng.angle,view.w]),[2,2.6,1.7]);
  await dock.getByText('All four').click();
  assert.deepEqual(await page.evaluate(()=>[DegreeGrid.active(),view.w]),[true,1.7]);
  const link=await page.evaluate(()=>location.pathname+currentLinkHash());
  await page.goto("about:blank");
  await page.goto("http://127.0.0.1:8765"+link);
  assert.deepEqual(await page.evaluate(()=>[DegreeGrid.active(),...cfg.degreeGrid,view.w]),[true,2.6,2.6,1,-1,1.7]);
  await mag.fill("2.8");assert.equal(await angle.inputValue(),"2.8");
  await mag.fill("2.6");assert.equal(await angle.inputValue(),"2.6");
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

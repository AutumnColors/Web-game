const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Directional approach changes and reverses native viewer probes',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/feigenbaum-directions.html',{waitUntil:'domcontentloaded'});
 assert.match(await page.locator('#metrics').textContent(),/return time 8/);
 await page.locator('#next').click();assert.match(await page.locator('#metrics').textContent(),/return time 16/);
 await page.locator('#prev').click();assert.match(await page.locator('#metrics').textContent(),/return time 8/);
 await page.locator('#opposite').click();assert.equal(await page.locator('#angle-value').textContent(),'225°');
 await page.locator('#center').click();assert.match(await page.locator('#comparison').textContent(),/Center-reference RMS: 0.0000e\+0/);
 assert.match(await page.locator('#j').getAttribute('src'),/#f=julia/);
 assert.match(await page.locator('#m').getAttribute('src'),/#f=mandelbrot/);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

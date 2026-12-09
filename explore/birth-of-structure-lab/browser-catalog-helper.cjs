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
module.exports={openExpedition};

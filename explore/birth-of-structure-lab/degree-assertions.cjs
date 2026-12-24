const assert=require('node:assert/strict');
const accumulation=require('./continuous-degree.js');

async function expectedAccumulation(page,degree){
  // Fractional powers can round differently in Chromium and Node. Keep the
  // browser state checks exact and bound only the cross-runtime discrepancy.
  const browser=await page.evaluate(d=>degreeAccumulation(d),degree);
  const reference=accumulation(degree);
  assert.ok(Math.abs(browser-reference)<=1e-12,
    `Accumulation at ${degree} differs between Chromium (${browser}) and Node (${reference})`);
  return browser;
}
module.exports={expectedAccumulation};

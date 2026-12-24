const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
require("node:test").test(
  "Independent lattice labs and π crossings on mobile",
  async () => {
    let b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
    try {
      let p = await b.newPage({
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
      });
      p.setDefaultTimeout(4500);
      let errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto("http://127.0.0.1:8765/#laboratory");
      for (let path of ["lattice-to-moonshine", "lattice-pendulum"])
        await p.locator('a[href="explore/' + path + '/"]').waitFor();
      await p.locator('a[href="explore/lattice-pendulum/"]').click();
      await p.waitForSelector("#map circle");

      await p.getByRole("button", { name: "90°", exact: true }).click();
      assert.equal(await p.innerText("#shape"), "Square lattice");
      await p.click("#play");
      await p.waitForFunction(
        () => document.getElementById("shape").textContent !== "Square lattice",
      );
      await p.click("#play");
      assert.notEqual(await p.innerText("#shape"), "Square lattice");
      await p.selectOption("#mode", { index: 1 });
      await p.selectOption("#step", "1");
      await p.click("#search");
      assert.equal(await p.locator("#roots button").count(), 2);
      await p.click("#touch");
      assert.equal(await p.locator("#roots button").count(), 1);
      await p.click("#narrow");
      assert.equal(await p.locator("#roots button").count(), 0);
      await p.click("#two");
      await p.locator("#roots button").first().click();
      await p.click("#plus");
      await p.click("#series");
      await p.click("summary");
      await p.click("#construct");
      await p.focus("#terms");
      await p.keyboard.press("End");
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
      assert.match(await p.innerText("#compare"), /Series 3.141592653589/);
      await p.locator("nav a").last().click();
      await p.waitForSelector("#chapter");
      assert.deepEqual(errors, []);
    } finally {
      await b.close();
    }
  },
);

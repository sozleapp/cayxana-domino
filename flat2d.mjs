// 2D view check: toggle views mid-match, play with taps in 2D, compare with
// the 3D state, and capture desktop and phone views. Usage: npm run build && node flat2d.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
let b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  for (let [name, w, h, mobile] of [
    ["desktop", 1280, 800, false],
    ["phone", 390, 844, true],
    ["phone-land", 844, 390, true],
  ]) {
    let ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile }),
      p = await ctx.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(new URL("./Çayxana.html", import.meta.url).href);
    await p.waitForTimeout(1800);
    await p.click("#view");
    assert.equal(await p.locator("#flat").isVisible(), true);
    assert.equal(await p.locator("canvas").isVisible(), false, "3D hidden");
    let plays = 0,
      draws = 0;
    for (let k = 0; k < 60 && plays < 6; k++) {
      await p.waitForTimeout(300);
      if ((await p.locator("#status").innerText()) !== "Sənin növbən") continue;
      let ok = p.locator(".f-tile.ok");
      if (await ok.count()) {
        await ok.first().click();
        await p.waitForTimeout(80);
        let choice = p.locator(".f-actions button");
        if ((await choice.count()) && (await p.locator(".f-tile.picked").count())) await choice.first().click();
        plays++;
        if (plays === 2) {
          await p.waitForTimeout(260); // mid-flight, just before the slam
          await p.screenshot({ path: `flat-${name}-slam.jpg`, quality: 75 });
        }
      } else {
        await p.locator(".f-actions button").click();
        draws++;
      }
      // toggle to 3D and back mid-match: nothing may change
      if (plays === 3 && !draws) {
        let before = await p.locator(".f-hand .f-tile").count();
        await p.click("#view");
        await p.waitForTimeout(300);
        assert.equal(await p.locator("canvas").isVisible(), true);
        await p.click("#view");
        assert.equal(await p.locator(".f-hand .f-tile").count(), before);
      }
    }
    await p.waitForTimeout(1500);
    let tiles = await p.locator(".f-svg .tile").count();
    console.log(name, "plays", plays, "draws", draws, "board tiles", tiles, "errors", errors);
    await p.screenshot({ path: `flat-${name}.jpg`, quality: 75 });
    assert.ok(plays >= 1); // a deal can force many draws
    assert.ok(tiles > 0); // a round may end mid-test and clear the board
    // the choice persists across reloads
    await p.reload();
    await p.waitForTimeout(1200);
    assert.equal(await p.locator("#flat").isVisible(), true, "2D remembered");
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  console.log("2D view checks passed");
} finally {
  await b.close();
}

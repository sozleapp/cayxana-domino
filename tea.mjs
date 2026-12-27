// Tea check: sip through the button, capture each phase, refill when empty,
// interrupt a sip with a tile move, switch views mid-sip, and check sounds
// fire once. Usage: npm run build && node tea.mjs   (writes tea-*.jpg)
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
let b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
try {
  let ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }),
    p = await ctx.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  // count oscillators started (glass rings) to see each cue fire once
  await ctx.addInitScript(() => {
    let A = window.AudioContext;
    window.rings = 0;
    window.AudioContext = class extends A {
      createOscillator() {
        let o = super.createOscillator(), s = o.start.bind(o);
        o.start = (...a) => (window.rings++, s(...a));
        return o;
      }
    };
  });
  await p.goto(new URL("./Çayxana.html", import.meta.url).href);
  await p.waitForTimeout(1800);
  await p.mouse.click(640, 60); // start audio
  await p.waitForFunction(() => document.querySelector("#status").innerText === "Sənin növbən", null, { timeout: 15000 });
  let r0 = await p.evaluate(() => rings);
  await p.click("#tea", { force: true });
  let t0 = Date.now();
  for (let [ms, name] of [[600, "reach"], [1450, "lift"], [2400, "sip"], [3900, "lower"], [5600, "done"]]) {
    await p.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
    await p.screenshot({ path: `tea-${name}.jpg`, quality: 70 });
    if (name === "done") break;
  }
  let r1 = await p.evaluate(() => rings);
  console.log("glass ring oscillators in one sip:", r1 - r0);
  // lift (3) + set (3) partials; room clinks may add a few
  assert.ok(r1 - r0 >= 6 && r1 - r0 <= 14, "lift and set cues fired once");
  // two more sips empty the glass; the button then offers a refill
  for (let i = 0; i < 2; i++) {
    await p.click("#tea", { force: true });
    await p.waitForTimeout(5600);
  }
  assert.equal(await p.getAttribute("#tea", "aria-label"), "Çay təzələ");
  await p.screenshot({ path: "tea-empty.jpg", quality: 70 });
  await p.click("#tea", { force: true });
  await p.waitForTimeout(1500);
  assert.equal(await p.getAttribute("#tea", "aria-label"), "Çay iç");
  // rapid taps: one sip only, then interrupt it by playing a tile
  for (let i = 0; i < 5; i++) await p.click("#tea", { force: true });
  await p.waitForTimeout(700);
  let played = false;
  for (let x = 480; x <= 800 && !played; x += 16) {
    await p.mouse.move(x, 575);
    if (await p.locator("canvas").evaluate((c) => c.style.cursor === "pointer")) {
      await p.mouse.click(x, 575);
      await p.waitForTimeout(150);
      let c = p.locator("#choices button");
      if (await c.count()) await c.first().click({ force: true });
      played = true;
    }
  }
  await p.waitForTimeout(400);
  await p.screenshot({ path: "tea-interrupt.jpg", quality: 70 });
  console.log("tile played during a sip:", played, "status:", await p.locator("#status").innerText());
  // switch to 2D mid-sip and back: the glass must be home
  await p.waitForTimeout(5000);
  await p.click("#tea", { force: true });
  await p.waitForTimeout(1200);
  await p.click("#view");
  assert.equal(await p.locator(".f-tea").count(), 1, "2D tea indicator");
  await p.click(".f-tea");
  await p.waitForTimeout(400);
  await p.click("#view");
  await p.waitForTimeout(600);
  await p.screenshot({ path: "tea-after-2d.jpg", quality: 70 });
  console.log("errors", errors);
  assert.deepEqual(errors, []);
  console.log("tea checks passed");
} finally {
  await b.close();
}

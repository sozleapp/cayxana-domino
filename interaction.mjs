import { chromium } from "playwright-core";
import assert from "node:assert/strict";
let b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  let p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  let errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(new URL("./Çayxana.html", import.meta.url).href);
  await p.waitForTimeout(2050);
  await p.screenshot({ path: "view.jpg" });
  let m = p.mouse,
    found = false;
  for (let x of [541, 574, 607, 640, 673, 706, 739]) {
    await m.move(x, 575);
    if (
      await p.locator("canvas").evaluate((a) => a.style.cursor === "pointer")
    ) {
      found = true;
      await m.down();
      await m.move(645, 464, { steps: 4 });
      await m.up();
      break;
    }
  }
  assert(found);
  await p.waitForTimeout(1220);
  console.log(await p.locator("#status").innerText());
  await p.waitForTimeout(2280);
  console.log(await p.locator("#status").innerText());
  await p.keyboard.press("Space");
  await p.waitForTimeout(1700);
  await p.screenshot({ path: "lean.jpg" });
  console.log(errors);
  assert(!errors.length);
} finally {
  await b.close();
}

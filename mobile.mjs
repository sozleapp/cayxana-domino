// Phone-sized captures with touch emulation: portrait and landscape.
// Usage: npm run build && node mobile.mjs   (writes mobile-*.jpg)
import { chromium } from "playwright-core";
let b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  for (let [name, w, h] of [
    ["portrait", 390, 844],
    ["landscape", 844, 390],
    ["small", 360, 640],
  ]) {
    let ctx = await b.newContext({
        viewport: { width: w, height: h },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      }),
      p = await ctx.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(new URL("./Çayxana.html", import.meta.url).href);
    await p.waitForTimeout(2600);
    await p.screenshot({ path: `mobile-${name}.jpg`, quality: 70 });
    // tap targets smaller than 40 px
    let small = await p.evaluate(() =>
      [...document.querySelectorAll("button")]
        .filter((e) => e.offsetParent && !e.closest("dialog"))
        .map((e) => [e.id || e.textContent.trim(), ...(({ width, height }) => [Math.round(width), Math.round(height)])(e.getBoundingClientRect())])
        .filter(([, w, h]) => w < 40 || h < 40),
    );
    console.log(name, "small targets:", JSON.stringify(small), "errors:", errors);
    await ctx.close();
  }
} finally {
  await b.close();
}

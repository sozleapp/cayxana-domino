import { chromium } from "playwright-core";
let browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
let page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", console.log);
page.on("console", (m) => console.log(m.text().slice(0, 300)));
await page.goto(new URL("./Çayxana.html", import.meta.url).href);
await page.waitForTimeout(2050);
await page.screenshot({ path: "view.jpg" });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
await page.screenshot({ path: "phone.jpg" });
await browser.close();

// Browser check of the audio mixer, opponent picker and Hard worker in the
// shipped build. Gains are read by wrapping AudioContext before the page
// loads; the game itself exposes nothing. Usage: node audio.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
let b = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
try {
  let ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }),
    p = await ctx.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await ctx.addInitScript(() => {
    let W = window.Worker;
    window.workerReplies = 0;
    window.Worker = class extends W {
      constructor(...a) {
        super(...a);
        this.addEventListener("message", () => window.workerReplies++);
      }
    };
    let A = window.AudioContext;
    window.AudioContext = class extends A {
      constructor() {
        super();
        (window.audioLog ??= { contexts: 0, gains: [], sources: 0 }).contexts++;
        window.audioCtx = this;
      }
      createGain() {
        let g = super.createGain();
        window.audioLog.gains.push(g);
        return g;
      }
      createBufferSource() {
        window.audioLog.sources++;
        return super.createBufferSource();
      }
    };
  });
  let url = new URL("./Çayxana.html", import.meta.url).href;
  await p.goto(url);
  await p.waitForTimeout(1500);
  let gains = () =>
    p.evaluate(() => window.audioLog.gains.slice(0, 3).map((g) => +g.gain.value.toFixed(3)));
  await p.mouse.click(640, 120); // pointerdown starts audio
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => window.audioLog.contexts), 1);
  assert.deepEqual(await gains(), [1, 1, 0.5], "master, fx, room");

  // open the sound panel and turn the room off: effects stay on
  await p.click("#sound");
  assert.equal(await p.locator("dialog .pick").count(), 3);
  await p.click('dialog .pick[data-k="room"]');
  await p.waitForTimeout(700);
  assert.deepEqual(await gains(), [1, 1, 0], "room muted, effects audible");

  // master off is instant even for already scheduled sounds
  await p.click('dialog .pick[data-k="master"]');
  assert.equal((await gains())[0], 0);
  assert.equal(await p.getAttribute("#sound", "aria-label"), "Səs ayarları");
  await p.click("dialog button.gold");

  // settings survive a reload
  await p.reload();
  await p.waitForTimeout(1500);
  assert.deepEqual(
    JSON.parse(await p.evaluate(() => localStorage.getItem("cayxana.audio"))),
    { master: false, fx: true, room: false },
  );
  await p.mouse.click(640, 120);
  await p.waitForTimeout(200);
  assert.deepEqual(await gains(), [0, 1, 0]);

  // background and resume: suspends, resumes, no second context or bed
  let before = await p.evaluate(() => window.audioLog.sources);
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => audioCtx.state), "suspended");
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.mouse.click(640, 120);
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => audioCtx.state), "running");
  assert.equal(await p.evaluate(() => window.audioLog.contexts), 1);
  let after = await p.evaluate(() => window.audioLog.sources);
  assert.ok(after - before < 3, "no duplicated ambience loops (" + (after - before) + ")");

  // restore sound, room on again
  await p.click("#sound");
  await p.click('dialog .pick[data-k="master"]');
  await p.click('dialog .pick[data-k="room"]');
  await p.waitForTimeout(700);
  assert.deepEqual(await gains(), [1, 1, 0.5]);
  await p.click("dialog button.gold");

  // opponent picker: level chip, dialog, saved choice
  assert.equal(await p.locator("#lvl").innerText(), "ORTA");
  await p.click("#lvl");
  assert.equal(await p.locator("dialog .pick").count(), 3);
  await p.click('dialog .pick[data-level="hard"]');
  await p.click("dialog button.gold");
  assert.equal(await p.evaluate(() => localStorage.getItem("cayxana.level")), "hard");
  await p.screenshot({ path: "levels.jpg" });

  // play a few turns against Hard through the worker
  let turns = 0;
  for (let k = 0; k < 40 && turns < 4; k++) {
    await p.waitForTimeout(400);
    let status = await p.locator("#status").innerText();
    if (status !== "Sənin növbən") continue;
    let draw = p.locator("#draw");
    if (await draw.isEnabled()) {
      await draw.click({ force: true }); // it drifts with the camera sway
      continue;
    }
    // click each rack tile until one plays
    for (let x of [480, 520, 560, 600, 640, 680, 720, 760, 800]) {
      await p.mouse.click(x, 575);
      await p.waitForTimeout(150);
      let choice = p.locator("#choices button");
      if (await choice.count()) await choice.first().click({ force: true }); // pinned to the board, drifts with the camera
      if ((await p.locator("#status").innerText()) !== "Sənin növbən") break;
    }
    turns++;
  }
  console.log("turns played vs hard:", turns, await p.locator("#score").innerText());
  assert.ok(turns >= 2);
  let replies = await p.evaluate(() => window.workerReplies);
  console.log("hard decisions answered by the worker:", replies);
  assert.ok(replies >= 2);
  console.log("page errors:", errors);
  assert.deepEqual(errors, []);
  console.log("audio, picker and worker checks passed");
} finally {
  await b.close();
}

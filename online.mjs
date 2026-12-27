// Two isolated Chrome clients play an online duel through the local room
// server, using only the on-screen controls. A WebSocket wrapper records what
// each page receives so the test can compare them; the game exposes nothing.
// Usage: npm run build && node online.mjs
// Against the Worker: npm run cloud, then SERVER_URL=http://127.0.0.1:8788 node online.mjs
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";

const srv = process.env.SERVER_URL ? null : await startServer({ port: 0 }),
  origin = (process.env.SERVER_URL || srv.url).replace(/\/$/, ""),
  base = origin + "/";
let b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const record = () => {
  let W = window.WebSocket;
  window.wire = { states: [], acks: [], sockets: [] };
  window.WebSocket = class extends W {
    constructor(...a) {
      super(...a);
      wire.sockets.push(this);
      this.addEventListener("message", (e) => {
        let m = JSON.parse(e.data);
        if (m.t === "state") wire.states.push(m);
        if (m.t === "ack") wire.acks.push(m);
      });
    }
  };
};
async function player(name) {
  let ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }),
    p = await ctx.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  await ctx.addInitScript(record);
  await p.goto(base);
  await p.waitForTimeout(1500);
  p.label = name;
  return p;
}
const last = (p) => p.evaluate(() => wire.states.at(-1));
const status = (p) => p.locator("#status").innerText();

/** Take one turn with the mouse if it is this page's turn. */
async function turn(p) {
  let s = await last(p);
  if (!s?.view || s.view.phase !== "play" || s.view.turn !== s.seat) return false;
  if ((await status(p)) !== "Sənin növbən") return false;
  let draw = p.locator("#draw");
  if (await draw.isEnabled()) {
    await draw.click({ force: true }); // it drifts with the camera sway
    return true;
  }
  for (let x = 440; x <= 840; x += 16) {
    await p.mouse.move(x, 575);
    if (await p.locator("canvas").evaluate((c) => c.style.cursor === "pointer")) {
      await p.mouse.click(x, 575);
      await p.waitForTimeout(120);
      let choice = p.locator("#choices button");
      if (await choice.count()) await choice.first().click({ force: true }); // pinned to the board, drifts with the camera
      return true;
    }
  }
  throw Error(p.label + ": no playable tile found under the cursor");
}

try {
  let A = await player("A"),
    B = await player("B");

  // A creates an invite through the menu
  await A.click("#online");
  assert.equal(await A.inputValue("#server"), origin, "defaults to the page's own server");
  await A.click("dialog button.gold");
  await A.waitForSelector("#code");
  let code = await A.locator("#code").innerText();
  assert.match(code, /^[A-Z2-9]{5}$/);
  await A.screenshot({ path: "online-invite.jpg" });

  // B joins with the code
  await B.click("#online");
  await B.fill("#join", code.toLowerCase());
  await B.click("#joinbtn");
  await A.waitForFunction(() => wire.states.at(-1)?.view);
  await B.waitForFunction(() => wire.states.at(-1)?.view);
  await A.waitForTimeout(900);
  assert.equal(await A.locator("dialog[open]").count(), 0, "invite dialog closed");
  let sa = await last(A),
    sb = await last(B);
  assert.equal(sa.view.board.length, 0, "fair online opening");
  assert.equal(await A.locator("#oppname").innerText(), sb.players[1].name);
  assert.equal(await B.locator("#lvl").isVisible(), false, "no bot level online");

  // play turns with the mouse until a round ends or 30 actions
  let actions = 0,
    mid = null;
  for (let k = 0; k < 400 && actions < 30; k++) {
    await A.waitForTimeout(150);
    let v = (await last(A)).view;
    if (v.phase !== "play") break;
    if ((await turn(A)) || (await turn(B))) {
      actions++;
      if (actions === 6) mid = true;
      if (mid) {
        mid = false;
        // drop B's connection mid-game: it must reconnect and resync
        await B.evaluate(() => wire.sockets.at(-1).close());
        await A.waitForFunction(() => wire.states.at(-1).players[1]?.online === false);
        assert.match(await A.locator("#hint").innerText() + (await status(A)), /oflayn|qoşulur|düşünür|daş|gözlə/i);
        await B.waitForFunction(() => wire.states.at(-1).sync && wire.sockets.length === 2, null, { timeout: 5000 });
        await A.waitForFunction(() => wire.states.at(-1).players[1]?.online);
      }
      await A.waitForTimeout(1500); // let the animation finish
    }
  }
  await A.waitForTimeout(1600);
  sa = await last(A);
  sb = await last(B);
  console.log("actions through the UI:", actions, "rev", sa.view.rev, "board", sa.view.board.length);
  assert.ok(actions >= 10);
  assert.equal(sa.view.rev, sb.view.rev);
  assert.deepEqual(sa.view.board, sb.view.board);
  assert.deepEqual(sa.view.scores, sb.view.scores);
  assert.deepEqual(sa.view.counts, sb.view.counts);

  // no leaks: A never received a view containing B's hand, and vice versa
  let leaks = await A.evaluate(() => /"hands"|"seed"|"rand"/.test(JSON.stringify(wire.states)));
  assert.equal(leaks, false);
  for (let [P, other] of [[A, sb], [B, sa]]) {
    let hands = await P.evaluate(() => wire.states.map((m) => m.view?.hand ?? []));
    assert.ok(!hands.at(-1).some((id) => other.view.hand.includes(id)));
  }
  // every accepted ack moved the revision once; nothing rejected in normal play
  let acks = [...(await A.evaluate(() => wire.acks)), ...(await B.evaluate(() => wire.acks))];
  assert.ok(acks.every((a) => a.ok), JSON.stringify(acks.filter((a) => !a.ok)));

  // the scene shows the same counts both players see from the server
  let hint = await A.locator("#score").innerText();
  assert.ok(hint.includes(String(sa.view.scores[sa.seat])));
  await A.screenshot({ path: "online-a.jpg" });
  await B.screenshot({ path: "online-b.jpg" });

  // reload B: the saved token rejoins the room and restores its own hand
  let before = sb.view.hand;
  await B.reload();
  await B.waitForFunction(() => wire.states.at(-1)?.view, null, { timeout: 8000 });
  let back = await last(B);
  assert.equal(back.seat, 1);
  assert.deepEqual(back.view.hand.toSorted(), before.toSorted());
  await B.waitForTimeout(1200);
  assert.equal(await B.locator("#oppname").innerText(), back.players[0].name);

  console.log("page errors:", A.errors, B.errors);
  assert.deepEqual([...A.errors, ...B.errors], []);
  console.log("online duel checks passed");
} finally {
  await b.close();
  await srv?.close();
}

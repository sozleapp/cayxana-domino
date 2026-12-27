import { chromium } from "playwright-core";
import fs from "node:fs";
import { build } from "esbuild";
let src =
  fs.readFileSync("main.js", "utf8") +
  "\n" +
  fs.readFileSync("rounds.js", "utf8") +
  `
window.probe={view:()=>({board:board.length,turn,busy,over,level,rev:game.rev,can:can(),hand:hands[0].map(t=>[...screen(...pieces.get(t).position.toArray()),options(t,board).length,t]),selected}),setLevel(l){level=l},simulate(n){
game=createMatch({seed:1});while(game.board.length<n&&game.phase==="play")game=apply(game,decide(view(game,game.turn),"medium")).state
queue=[];busy=false;deliver(view(game,me),true)
}}
`;
let {
  outputFiles: [{ text }],
} = await build({
  stdin: { contents: src, resolveDir: process.cwd() },
  bundle: true,
  loader: { ".glb": "binary", ".jpg": "dataurl" },
  write: false,
  minify: true,
});
fs.writeFileSync(
  "probe.html",
  fs
    .readFileSync("index.html", "utf8")

    .replace("GAME", () => text),
);
let browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
let page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.on("pageerror", console.log);
await page.goto(new URL("probe.html", import.meta.url).href);
await page.waitForTimeout(1900);
// either side may open now: let real timers finish the opening move first
await page.waitForFunction(() => { let v = probe.view(); return v.turn === 0 && !v.busy; }, null, { timeout: 15000 });
try {
  for (let l of ["easy", "medium", "hard"]) {
    const result = await page.evaluate((l) => {
      probe.setLevel(l);
      return runRounds();
    }, l);
    console.log(l, result);
    if (result.matches !== 20) throw Error("Expected 20 completed matches");
  }
} finally {
  await browser.close();
}

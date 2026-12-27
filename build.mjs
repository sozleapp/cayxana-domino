import { build } from "esbuild";
import fs from "node:fs";
// The bot worker is bundled first and embedded as text, so the game stays a
// single offline file.
let {
  outputFiles: [{ text: worker }],
} = await build({
  entryPoints: ["bot-worker.mjs"],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
});
let {
  outputFiles: [{ text }],
} = await build({
  entryPoints: ["main.js"],
  bundle: true,
  loader: { ".glb": "binary", ".jpg": "dataurl", ".mp3": "dataurl" },
  define: { BOT_WORKER: JSON.stringify(worker) },
  write: false,
  minify: true,
  legalComments: "inline",
});
fs.writeFileSync(
  "./Çayxana.html",
  fs
    .readFileSync("index.html", "utf8")

    .replace("GAME", () => text.replaceAll("</script", "<\\/script")),
);
fs.appendFileSync(
  "./Çayxana.html",
  "\n<!-- Three.js\n" +
    fs.readFileSync("node_modules/three/LICENSE", "utf8") +
    "-->",
);
// The Cloudflare Worker serves dist/ as static files (see wrangler.jsonc).
fs.mkdirSync("dist", { recursive: true });
fs.copyFileSync("./Çayxana.html", "dist/index.html");

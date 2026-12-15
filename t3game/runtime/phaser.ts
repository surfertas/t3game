// oxlint-disable effecttsgo/node-builtin-import -- Native workflow helpers run outside the monorepo with only Node and the workflow host's injected globals.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const phaser = NodePath.dirname(NodeURL.fileURLToPath(import.meta.resolve("phaser/package.json")));

export const digest = (html: string) => NodeCrypto.createHash("sha256").update(html).digest("hex");

export async function readSource(directory: string, name: string) {
  if (!(await NodeFSP.lstat(directory)).isDirectory()) throw new Error("Expected a game folder");
  const file = NodePath.join(directory, name);
  const stat = await NodeFSP.lstat(file);
  if (!stat.isFile() || !stat.size || stat.size > 12 * 1024 * 1024)
    throw new Error(`Expected a regular, nonempty ${name} of at most 12 MiB`);
  return NodeFSP.readFile(file, "utf8");
}

export async function bundle(source: string, title: string) {
  const [engine, license] = await Promise.all([
    NodeFSP.readFile(NodePath.join(phaser, "dist/phaser.min.js"), "utf8"),
    NodeFSP.readFile(NodePath.join(phaser, "LICENSE.md"), "utf8"),
  ]);
  if (/<\/script/i.test(source)) throw new Error("Escape closing script tags in game.js");
  const code = `${engine}
;(() => {
"use strict";
${source}
const game = new Phaser.Game({
  type: Phaser.CANVAS, width: 960, height: 540, parent: "game",
  backgroundColor: "#10192e", banner: false, scene: [GameScene],
  scale: {mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH}
});
game.registry.events.on("changedata", (_game, key, value) => {
  if (key === "phase") document.body.dataset.phase = value;
});
game.registry.events.on("setdata", (_game, key, value) => {
  if (key === "phase") document.body.dataset.phase = value;
});
})();
`.replaceAll(/\r\n?/g, "\n");
  const hash = NodeCrypto.createHash("sha256").update(code).digest("base64");
  const safeTitle = title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title><style>html,body,main{width:100%;height:100%;margin:0;background:#0c1424;overflow:hidden}canvas{display:block;touch-action:none}</style>
</head><body><main id="game" aria-label="Game"></main>
<!-- ${license} -->
<script>${code}</script></body></html>`;
}

export async function saveBuild(directory: string, html: string) {
  if (!(await NodeFSP.lstat(directory)).isDirectory()) throw new Error("Expected a game folder");
  const temp = NodePath.join(directory, `.game-${NodeCrypto.randomUUID()}.tmp`);
  await NodeFSP.writeFile(temp, html, { flag: "wx" });
  await NodeFSP.rename(temp, NodePath.join(directory, "index.html"));
}

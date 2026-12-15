import { expect, it } from "vite-plus/test";

import { bundle } from "./phaser.ts";
import { playtest } from "./playtest.ts";

const plan = { keys: ["Space"], taps: [{ x: 15, y: 15 }], restart: { x: 10, y: 10 } };

it("rejects a game that announces success without changing a pixel", async () => {
  const html = await bundle(
    `class GameScene extends Phaser.Scene {
    create() {
      this.registry.set("phase","ready");
      this.input.keyboard.on("keydown",()=>this.registry.set("phase","won"));
    }
  }`,
    "No visible change",
  );
  await expect(playtest(html, plan)).rejects.toThrow("No visible change");
});

it("rejects a page error even if the player can win and restart", async () => {
  const html = await bundle(
    `class GameScene extends Phaser.Scene {
    create(){
      this.registry.set("phase","ready");
      this.input.keyboard.on("keydown",e=>{
        const reset=e.code==="KeyR";
        this.cameras.main.setBackgroundColor(reset ? "#10192e":"#88bbff");
        this.registry.set("phase",reset?"ready":"won");
        if (!reset) queueMicrotask(()=>{throw new Error("save failed")});
      });
    }
  }`,
    "Broken save",
  );
  await expect(playtest(html, plan)).rejects.toThrow("save failed");
});

it("does not let game text close the script element", async () => {
  await expect(bundle("</ScRiPt><script>", "bad")).rejects.toThrow("Escape closing script");
});

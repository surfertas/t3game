import { expect, it } from "vite-plus/test";
import { bundle, readSource } from "./phaser.ts";
import { launchBrowser } from "./playtest.ts";

it("carries spare hours across visits, keeps pet saves separate and revives without losing progress", async () => {
  const html = await bundle(await readSource("t3game/examples/bell-grove", "game.js"), "Grove");
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({ offline: true });
    const url = "https://grove.invalid/";
    await context.route(url, (route) => route.fulfill({ contentType: "text/html", body: html }));
    const visit = async (hours: number) => {
      const page = await context.newPage();
      await page.clock.setFixedTime(1800000000000 + hours * 3600000);
      await page.goto(url);
      await page.locator('body[data-phase="ready"] canvas').waitFor({ timeout: 5000 });
      return page;
    };
    let page = await visit(0);
    const state = () =>
      page.evaluate(() =>
        JSON.parse(
          localStorage.getItem("grove." + localStorage.getItem("grove.current")) ?? "null",
        ),
      );
    const play = async (...keys: string[]) => {
      for (const key of keys) await page.keyboard.press(key);
    };
    const reopen = async (hour: number) => {
      await page.close();
      page = await visit(hour);
    };
    await play("ArrowRight", "ArrowRight", "Space");
    expect(await state()).toMatchObject({ hp: 12, wins: 1, tier: 0 });
    await play("Space", ...Array<string>(7).fill("ArrowLeft"), "Space");
    expect(await state()).toMatchObject({ hp: 15, wins: 2, tier: 1 });
    await play("p");
    expect(await state()).toMatchObject({ hp: 7, wins: 0 });
    await reopen(7);
    expect(await state()).toMatchObject({ hp: 7 });
    await reopen(8);
    expect(await state()).toMatchObject({ hp: 6 });
    await reopen(8);
    expect(await state()).toMatchObject({ hp: 6 });
    await reopen(1);
    await reopen(16);
    expect(await state()).toMatchObject({ hp: 5 });
    await play("p", "p");
    expect(await state()).toMatchObject({ hp: 13, wins: 2, tier: 1 });
    await reopen(300);
    expect(await state()).toMatchObject({ hp: 0, wins: 2, tier: 1, remainder: 0 });
    await play("ArrowRight", "ArrowRight", "Space");
    expect(await state()).toMatchObject({ hp: 4, wins: 3, tier: 1 });
    await play("Space", "Space");
    expect(await state()).toMatchObject({ hp: 4, misses: 1 });
    await play("Space");
    expect(await state()).toMatchObject({ hp: 3, misses: 2 });
  } finally {
    await browser.close();
  }
});

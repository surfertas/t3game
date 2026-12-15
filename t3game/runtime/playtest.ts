import { chromium, type Browser } from "playwright-core";

type Tap = { readonly x: number; readonly y: number };
type Plan = {
  readonly keys: readonly string[];
  readonly taps: readonly Tap[];
  readonly restart: Tap;
};

async function run(browser: Browser, html: string, plan: Plan, touch: boolean) {
  const viewport = touch ? { width: 800, height: 450 } : { width: 960, height: 540 };
  const context = await browser.newContext({
    viewport,
    hasTouch: touch,
    offline: true,
    serviceWorkers: "block",
    acceptDownloads: false,
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const failures: string[] = [];
    const url = "https://t3game.invalid/";
    let served = false;
    await context.route("**/*", async (route) => {
      if (!served && route.request().url() === url) {
        served = true;
        await route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
      } else {
        failures.push("Unexpected network request or navigation");
        await route.abort();
      }
    });
    page.on("pageerror", (error) => failures.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") failures.push(msg.text());
    });
    page.on("popup", () => failures.push("Unexpected popup"));
    page.on("download", () => failures.push("Unexpected download"));
    const waitFor = async (phase: string) => {
      try {
        await page
          .locator(`body[data-phase="${phase}"] #game canvas`)
          .waitFor({ state: "visible" });
      } catch {
        throw new Error(
          failures[0] ?? `Game never reached ${phase} using ${touch ? "touch" : "keyboard"}`,
        );
      }
    };
    await page.goto(url);
    await waitFor("ready");
    const canvas = page.locator("#game canvas");
    const initial = await canvas.screenshot();
    const tap = async ({ x, y }: Tap) => {
      const box = await canvas.boundingBox();
      if (!box) throw new Error("Game canvas missing");
      await page.touchscreen.tap(box.x + (box.width * x) / 960, box.y + (box.height * y) / 540);
    };
    if (touch) {
      for (const target of plan.taps) await tap(target);
    } else {
      for (const key of plan.keys) await page.keyboard.press(key);
    }
    await waitFor("won");
    const won = await canvas.screenshot();
    if (won.equals(initial)) throw new Error("No visible change after winning");
    if (touch) await tap(plan.restart);
    else await page.keyboard.press("r");
    await waitFor("ready");
    if ((await canvas.screenshot()).equals(won))
      throw new Error("Restart left the win screen visible");
    if (failures.length) throw new Error(failures[0]?.slice(0, 500));
    return won;
  } finally {
    await context.close();
  }
}

export async function playtest(html: string, plan: Plan, signal?: AbortSignal) {
  const browser = await launchBrowser();
  const abort = () => {
    void browser.close().catch(() => undefined);
  };
  signal?.addEventListener("abort", abort, { once: true });
  try {
    signal?.throwIfAborted();
    const keyboard = await run(browser, html, plan, false);
    const touch = await run(browser, html, plan, true);
    return { keyboard, touch };
  } finally {
    signal?.removeEventListener("abort", abort);
    await browser.close();
  }
}

// Ubuntu runners grant sandbox namespaces to system Chrome via AppArmor.
export function launchBrowser() {
  return chromium.launch({
    ...(process.env.T3GAME_BROWSER === "chrome" ? { channel: "chrome" } : {}),
    chromiumSandbox: true,
    timeout: 15_000,
  });
}

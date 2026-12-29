const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4321/";

(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    for (const [width, height] of [
      [1099, 589],
      [390, 844],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        serviceWorkers: "block",
      });
      const start = new Date("2025-01-01T00:00:00Z");
      await page.clock.install({ time: start });
      await page.clock.pauseAt(new Date(+start + 1000));
      await page.goto(base);
      await page.keyboard.press("Escape");
      await page.clock.runFor(100);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll(".wall img")].map((img) =>
            img.decode(),
          ),
        );
      });
      // Exclude the independently animated logo and navigation from the measurement.
      await page.addStyleTag({
        content:
          "header,footer,.track,.rail,.scene:not(.room){visibility:hidden!important}",
      });
      const frame = async () =>
        sharp(await page.screenshot())
          .greyscale()
          .raw()
          .toBuffer();
      const walls = page.locator(".wall");
      const count = await walls.count();
      assert.ok(count > 1);
      for (let i = 1; i <= count; i++) {
        await page
          .locator("#arrival")
          .dispatchEvent("keydown", { key: "ArrowRight" });
        // Stop just short of the 1200 ms dissolve, then advance past settle().
        await page.clock.runFor(1197);
        const opacity = await walls
          .nth(i % count)
          .evaluate((w) => +w.style.opacity);
        assert.ok(
          opacity > 0.998 && opacity < 1,
          "Expected the final fade frame",
        );
        const moving = await frame();
        await page.clock.runFor(45);
        assert.equal(await page.locator(".camera.tracking").count(), 0);
        const still = await frame();
        const difference =
          still.reduce((sum, v, j) => sum + Math.abs(v - moving[j]), 0) /
          still.length;
        console.log(
          width,
          "fade",
          i,
          "mean brightness change",
          difference.toFixed(3),
        );
        assert.ok(difference < 1, "Lighting changed when the transition ended");
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
